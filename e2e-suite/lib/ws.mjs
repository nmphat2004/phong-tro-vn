import { CONFIG, toWsUrl } from './config.mjs';

function parseNspPayload(body, namespace) {
  if (body === namespace) return '';
  if (body.startsWith(`${namespace},`)) return body.slice(namespace.length + 1);
  return null;
}

function tryParseFrameJson(raw) {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch (error) {
    return { ok: false, error };
  }
}

function parseEventFrame(rest) {
  const arrIdx = rest.indexOf('[');
  if (arrIdx < 0) return null;
  const parsed = tryParseFrameJson(rest.slice(arrIdx));
  if (!parsed.ok) return { malformed: true, error: parsed.error };
  if (!Array.isArray(parsed.value) || parsed.value.length === 0) return null;
  return { event: parsed.value[0], args: parsed.value.slice(1) };
}

function parseAckFrame(rest) {
  const arrIdx = rest.indexOf('[');
  if (arrIdx <= 0) return null;
  const ackId = Number.parseInt(rest.slice(0, arrIdx), 10);
  if (!Number.isFinite(ackId)) return null;
  const parsed = tryParseFrameJson(rest.slice(arrIdx));
  if (!parsed.ok) return { malformed: true, error: parsed.error };
  return { ackId, args: Array.isArray(parsed.value) ? parsed.value : [parsed.value] };
}

function makeEmitter(ws, namespace, state, defaultTimeoutMs) {
  function emit(event, payload) {
    if (state.isDisconnected || ws.readyState !== WebSocket.OPEN) {
      throw new Error(`Cannot emit "${event}": WebSocket is not open`);
    }
    const data = payload === undefined ? [event] : [event, payload];
    ws.send(`42${namespace},${JSON.stringify(data)}`);
  }

  function emitWithAck(event, payload, timeoutMs = defaultTimeoutMs) {
    if (state.isDisconnected || ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error(`Cannot emit "${event}": WebSocket is not open`));
    }
    const ackId = state.nextAckId++;
    const data = payload === undefined ? [event] : [event, payload];
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        state.ackWaiters.delete(ackId);
        reject(new Error(`Timed out waiting for ack of "${event}" (${timeoutMs}ms)`));
      }, timeoutMs);
      state.ackWaiters.set(ackId, { resolve, reject, timer });
      ws.send(`42${namespace},${ackId}${JSON.stringify(data)}`);
    });
  }

  return { emit, emitWithAck };
}

function makeWaiters(ws, state, defaultTimeoutMs) {
  function waitForEvent(event, timeoutMs = defaultTimeoutMs) {
    const idx = state.bufferedEvents.findIndex((item) => item.event === event);
    if (idx >= 0) {
      const [hit] = state.bufferedEvents.splice(idx, 1);
      return Promise.resolve(hit.args.length <= 1 ? hit.args[0] : hit.args);
    }
    if (state.isDisconnected) {
      return Promise.reject(new Error(`Socket disconnected before event "${event}"`));
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const pos = state.eventWaiters.findIndex((w) => w.timer === timer);
        if (pos >= 0) state.eventWaiters.splice(pos, 1);
        reject(new Error(`Timed out waiting for event "${event}" (${timeoutMs}ms)`));
      }, timeoutMs);
      state.eventWaiters.push({ event, resolve, reject, timer });
    });
  }

  function waitForDisconnect(timeoutMs = defaultTimeoutMs) {
    if (state.isDisconnected || ws.readyState === WebSocket.CLOSED) {
      return Promise.resolve({ disconnected: true, reason: state.disconnectReason || 'closed' });
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const pos = state.disconnectWaiters.findIndex((w) => w.timer === timer);
        if (pos >= 0) state.disconnectWaiters.splice(pos, 1);
        reject(new Error(`Timed out waiting for disconnect (${timeoutMs}ms)`));
      }, timeoutMs);
      state.disconnectWaiters.push({ resolve, reject, timer });
    });
  }

  return { waitForEvent, waitForDisconnect };
}

function createSocketControls(ws, state, namespace, defaultTimeoutMs) {
  const { emit, emitWithAck } = makeEmitter(ws, namespace, state, defaultTimeoutMs);
  const { waitForEvent, waitForDisconnect } = makeWaiters(ws, state, defaultTimeoutMs);

  function close() {
    state.markDisconnected('client_close');
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(`41${namespace}`);
      } catch {
        // ignore send errors during teardown
      }
    }
    if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
      ws.close();
    }
  }

  return { emit, emitWithAck, waitForEvent, waitForDisconnect, close };
}

function createState() {
  const state = {
    sid: null,
    nextAckId: 0,
    isDisconnected: false,
    disconnectReason: null,
    bufferedEvents: [],
    eventWaiters: [],
    ackWaiters: new Map(),
    disconnectWaiters: [],
    dispatchEvent(event, args) {
      const idx = state.eventWaiters.findIndex((w) => w.event === event);
      if (idx >= 0) {
        const [waiter] = state.eventWaiters.splice(idx, 1);
        clearTimeout(waiter.timer);
        waiter.resolve(args.length <= 1 ? args[0] : args);
        return;
      }
      state.bufferedEvents.push({ event, args });
    },
    resolveAck(ackId, args) {
      const waiter = state.ackWaiters.get(ackId);
      if (!waiter) return;
      state.ackWaiters.delete(ackId);
      clearTimeout(waiter.timer);
      waiter.resolve(args.length <= 1 ? args[0] : args);
    },
    markDisconnected(reason) {
      if (state.isDisconnected) return;
      state.isDisconnected = true;
      state.disconnectReason = reason;
      for (const w of state.disconnectWaiters.splice(0)) {
        clearTimeout(w.timer);
        w.resolve({ disconnected: true, reason });
      }
      for (const w of state.eventWaiters.splice(0)) {
        clearTimeout(w.timer);
        w.reject(new Error(`Socket disconnected (${reason}) while waiting for "${w.event}"`));
      }
      for (const [id, w] of state.ackWaiters.entries()) {
        clearTimeout(w.timer);
        w.reject(new Error(`Socket disconnected (${reason}) before ack ${id}`));
      }
      state.ackWaiters.clear();
    },
  };
  return state;
}

function parseNspJsonObject(body, ctx, label) {
  if (!body) return {};
  const parsed = tryParseFrameJson(body);
  if (parsed.ok && parsed.value && typeof parsed.value === 'object') return parsed.value;
  ctx.onConnectError(new Error(`Malformed Socket.io ${label} frame for ${ctx.namespace}`));
  ctx.state.markDisconnected('malformed_frame');
  return null;
}

function handleSioMessage(sioBody, ctx) {
  const { namespace, state, onConnect, onConnectError } = ctx;
  const sioType = sioBody[0];
  const rest = sioBody.slice(1);

  if (sioType === '0') {
    const body = parseNspPayload(rest, namespace);
    if (body === null) return;
    const data = parseNspJsonObject(body, ctx, 'connect');
    if (!data) return;
    state.sid = data.sid || null;
    onConnect();
    return;
  }
  if (sioType === '1' && (rest === namespace || rest.startsWith(`${namespace},`))) {
    state.markDisconnected('server_namespace_disconnect');
    return;
  }
  if (sioType === '4') {
    const body = parseNspPayload(rest, namespace);
    if (body === null) return;
    const errData = parseNspJsonObject(body, ctx, 'error');
    if (!errData) return;
    onConnectError(new Error(errData.message || 'Socket.io connect_error'));
    state.markDisconnected('connect_error');
    return;
  }
  if (sioType === '2' || sioType === '3') {
    const body = parseNspPayload(rest, namespace);
    if (!body) return;
    const frame = sioType === '2' ? parseEventFrame(body) : parseAckFrame(body);
    if (frame?.malformed) {
      onConnectError(new Error(`Malformed Socket.io frame for ${namespace}`));
      state.markDisconnected('malformed_frame');
      return;
    }
    if (sioType === '2' && frame) state.dispatchEvent(frame.event, frame.args);
    if (sioType === '3' && frame) state.resolveAck(frame.ackId, frame.args);
  }
}

function attachWsListeners(ws, opts) {
  const { namespace, token, url, state, onConnect, onConnectError } = opts;
  ws.addEventListener('message', (event) => {
    const raw = String(event.data ?? '');
    if (!raw) return;
    if (raw[0] === '0') {
      const authSuffix = token ? JSON.stringify({ token }) : '';
      ws.send(`40${namespace},${authSuffix}`);
      return;
    }
    if (raw === '2') {
      ws.send('3');
      return;
    }
    if (raw[0] === '4') {
      handleSioMessage(raw.slice(1), { namespace, state, onConnect, onConnectError });
    }
  });
  ws.addEventListener('error', () => {
    onConnectError(new Error(`WebSocket connection error at ${url}`));
  });
  ws.addEventListener('close', (evt) => {
    state.markDisconnected(`ws_close_${evt.code}`);
    onConnectError(new Error(`WebSocket closed before ${namespace} connect (code ${evt.code})`));
  });
}

/**
 * Connects to Socket.io v4 /chat namespace over native Node WebSocket (Engine.IO v4).
 */
export function connectChatSocket(token, opts = {}) {
  const baseUrl = opts.baseUrl || CONFIG.baseUrl;
  const timeoutMs = opts.timeoutMs ?? CONFIG.wsTimeoutMs;
  const namespace = opts.namespace || '/chat';
  const url = toWsUrl(baseUrl);
  const useHeader = Boolean(token) && opts.sendAuthHeader !== false;
  const ws = useHeader
    ? new WebSocket(url, { headers: { Authorization: `Bearer ${token}` } })
    : new WebSocket(url);

  const state = createState();
  const controls = createSocketControls(ws, state, namespace, timeoutMs);

  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      controls.close();
      reject(new Error(`Timed out connecting to ${namespace} at ${url} (${timeoutMs}ms)`));
    }, timeoutMs);

    const onConnect = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ socket: ws, get sid() { return state.sid; }, ...controls });
    };

    const onConnectError = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    };

    attachWsListeners(ws, { namespace, token, url, state, onConnect, onConnectError });
  });
}
