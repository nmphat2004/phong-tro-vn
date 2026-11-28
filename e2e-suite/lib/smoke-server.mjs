import crypto from 'node:crypto';
import http from 'node:http';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
  'eyJzdWIiOiJ1LXNtb2tlLTEiLCJlbWFpbCI6InNtb2tlQGV4YW1wbGUudGVzdCIsInJvbGUiOiJMQU5ETE9SRCJ9.' +
  'c2lnbmF0dXJl';

function encodeWsFrame(opcode, payload) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload), 'utf8');
  const len = data.length;
  let hdr;
  if (len < 126) {
    hdr = Buffer.from([0x80 | opcode, len]);
  } else if (len < 65536) {
    hdr = Buffer.alloc(4);
    hdr[0] = 0x80 | opcode;
    hdr[1] = 126;
    hdr.writeUInt16BE(len, 2);
  } else {
    hdr = Buffer.alloc(10);
    hdr[0] = 0x80 | opcode;
    hdr[1] = 127;
    hdr.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([hdr, data]);
}

function tryReadOneFrame(buf) {
  if (buf.length < 2) return null;
  const opcode = buf[0] & 0x0f;
  const masked = (buf[1] & 0x80) !== 0;
  let len = buf[1] & 0x7f;
  let offset = 2;
  if (len === 126) {
    if (buf.length < 4) return null;
    len = buf.readUInt16BE(2);
    offset = 4;
  } else if (len === 127) {
    if (buf.length < 10) return null;
    len = Number(buf.readBigUInt64BE(2));
    offset = 10;
  }
  const maskLen = masked ? 4 : 0;
  if (buf.length < offset + maskLen + len) return null;
  const mask = masked ? buf.subarray(offset, offset + 4) : null;
  const payload = Buffer.from(buf.subarray(offset + maskLen, offset + maskLen + len));
  if (mask) {
    for (let i = 0; i < payload.length; i += 1) payload[i] ^= mask[i % 4];
  }
  return { opcode, payload, remaining: buf.subarray(offset + maskLen + len) };
}

function sendWsText(socket, text) {
  if (!socket.destroyed) socket.write(encodeWsFrame(0x1, text));
}

function handleEioText(text, socket, stats) {
  if (text === '3') {
    stats.pongsReceived += 1;
    return;
  }
  if (text.startsWith('40/chat,')) {
    const rawAuth = text.slice('40/chat,'.length);
    const auth = rawAuth ? JSON.parse(rawAuth) : {};
    if (!auth.token || auth.token === 'invalid-token') {
      sendWsText(socket, '40/chat,{"sid":"s-bad"}');
      sendWsText(socket, '41/chat');
      socket.write(encodeWsFrame(0x8, Buffer.alloc(0)));
      socket.end();
      return;
    }
    sendWsText(socket, '40/chat,{"sid":"s-ok"}');
    sendWsText(socket, '42/chat,["online_users",["u-smoke-1"]]');
    sendWsText(
      socket,
      '42/chat,["unread_summary",{"chatUnreadCount":0,"notificationUnreadCount":0,"totalUnreadCount":0}]',
    );
    sendWsText(socket, '2');
    return;
  }
  if (text.startsWith('42/chat,')) {
    const rest = text.slice('42/chat,'.length);
    const arrIdx = rest.indexOf('[');
    if (arrIdx < 0) return;
    const ackId = rest.slice(0, arrIdx);
    const [event, payload] = JSON.parse(rest.slice(arrIdx));
    if (event === 'join_conversation') {
      sendWsText(socket, `43/chat,${ackId}[{"success":true}]`);
    } else if (event === 'send_message') {
      const msg = {
        id: 'msg-smoke-1',
        content: payload?.content || '',
        createdAt: new Date().toISOString(),
      };
      sendWsText(socket, `43/chat,${ackId}[{"success":true,"message":${JSON.stringify(msg)}}]`);
      sendWsText(socket, `42/chat,${JSON.stringify(['new_message', msg])}`);
    }
  }
}

function handleWsUpgrade(req, socket, sockets, stats) {
  if (!String(req.url || '').startsWith('/socket.io/')) {
    socket.destroy();
    return;
  }
  sockets.add(socket);
  socket.on('close', () => sockets.delete(socket));

  const key = req.headers['sec-websocket-key'] || '';
  const accept = crypto.createHash('sha1').update(`${key}${WS_GUID}`).digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
  );

  sendWsText(
    socket,
    '0{"sid":"eio-smoke","upgrades":[],"pingInterval":25000,"pingTimeout":20000,"maxPayload":1000000}',
  );

  let acc = Buffer.alloc(0);
  socket.on('data', (chunk) => {
    acc = Buffer.concat([acc, chunk]);
    let frame;
    while ((frame = tryReadOneFrame(acc)) !== null) {
      acc = frame.remaining;
      if (frame.opcode === 0x8) {
        socket.write(encodeWsFrame(0x8, Buffer.alloc(0)));
        socket.end();
      } else if (frame.opcode === 0x9) {
        socket.write(encodeWsFrame(0x0a, frame.payload));
      } else if (frame.opcode === 0x1) {
        handleEioText(frame.payload.toString('utf8'), socket, stats);
      }
    }
  });
}

function collectRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseMultipartFiles(rawBody, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentType || '');
  if (!m) return [];
  const boundary = Buffer.from(`--${m[1] || m[2]}`);
  const files = [];
  let pos = rawBody.indexOf(boundary);
  while (pos >= 0) {
    const next = rawBody.indexOf(boundary, pos + boundary.length);
    if (next < 0) break;
    const part = rawBody.subarray(pos + boundary.length + 2, next - 2);
    const hdrEnd = part.indexOf('\r\n\r\n');
    if (hdrEnd >= 0) {
      const hdr = part.subarray(0, hdrEnd).toString('latin1');
      if (hdr.includes('filename=')) {
        const data = part.subarray(hdrEnd + 4);
        const ct = /content-type:\s*([^\r\n]+)/i.exec(hdr)?.[1]?.trim() || 'application/octet-stream';
        const hash = crypto.createHash('sha256').update(data).digest('hex');
        files.push({ hash, size: data.length, mime: ct });
      }
    }
    pos = next;
  }
  return files;
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(payload);
}

async function handleHttpRequest(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  const rawBody = await collectRawBody(req);

  if (req.method === 'GET' && urlPath === '/rooms/amenities') {
    return sendJson(res, 200, [{ id: 'am-1', name: 'Wifi' }]);
  }
  if (req.method === 'POST' && urlPath === '/auth/register') {
    const body = JSON.parse(rawBody.toString('utf8'));
    return sendJson(res, 201, {
      user: { id: 'u-1', email: body.email, role: body.role || 'RENTER', capabilities: ['ROOM_READ', 'ROOM_CREATE'] },
      accessToken: SAMPLE_JWT,
      refreshToken: 'ref-1',
    });
  }
  if (req.method === 'POST' && urlPath === '/auth/login') {
    const body = JSON.parse(rawBody.toString('utf8'));
    return sendJson(res, 200, {
      user: { id: 'u-admin', email: body.email, role: 'ADMIN', capabilities: ['ADMIN_ALL'] },
      accessToken: SAMPLE_JWT,
      refreshToken: 'ref-admin',
    });
  }
  if (req.method === 'POST' && urlPath === '/rooms') {
    const body = JSON.parse(rawBody.toString('utf8'));
    return sendJson(res, 201, { id: 'room-1', ...body, status: 'AVAILABLE', createdAt: new Date().toISOString() });
  }
  if (req.method === 'GET' && urlPath === '/rooms/missing-id') {
    return sendJson(res, 404, { statusCode: 404, message: 'Room not found', error: 'Not Found' });
  }
  if (req.method === 'POST' && urlPath === '/upload/images') {
    const files = parseMultipartFiles(rawBody, req.headers['content-type']);
    return sendJson(res, 201, {
      urls: files.map((f, i) => `https://smoke.local/uploads/${i}-${f.hash.slice(0, 12)}`),
      hashes: files.map((f) => f.hash),
    });
  }
  if (req.method === 'GET' && urlPath === '/binary-sample') {
    res.writeHead(200, { 'Content-Type': 'application/pdf' });
    return res.end(Buffer.from('%PDF-1.4\n'));
  }
  if (req.method === 'GET' && urlPath === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end('<!doctype html><html><body>Phòng Trọ VN</body></html>');
  }
  return sendJson(res, 404, { statusCode: 404, message: 'Not Found' });
}

/**
 * Starts an ephemeral in-process HTTP + RFC 6455 EIO v4 / SIO v4 /chat mock server for --smoke.
 */
export async function startSmokeServer() {
  const stats = { pongsReceived: 0 };
  const sockets = new Set();
  const server = http.createServer((req, res) => {
    handleHttpRequest(req, res).catch((err) => {
      sendJson(res, 500, { message: err.message });
    });
  });
  server.on('upgrade', (req, socket) => handleWsUpgrade(req, socket, sockets, stats));

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    port,
    baseUrl,
    webUrl: baseUrl,
    stats,
    async close() {
      for (const s of sockets) s.destroy();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
