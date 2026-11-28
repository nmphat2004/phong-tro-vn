import { CONFIG } from './config.mjs';

function buildUrl(baseUrl, path, query) {
  const cleanBase = String(baseUrl || CONFIG.baseUrl).replace(/\/+$/, '');
  const rel = String(path || '').startsWith('/') ? path : `/${path}`;
  const url = new URL(`${cleanBase}${rel}`);
  if (!query || typeof query !== 'object') return url.toString();

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null) url.searchParams.append(key, String(item));
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function prepareRequestInit(opts) {
  const method = (opts.method || 'GET').toUpperCase();
  const headers = { ...(opts.headers || {}) };
  if (opts.token && !headers.Authorization && !headers.authorization) {
    headers.Authorization = `Bearer ${opts.token}`;
  }

  let body = opts.body;
  if (body instanceof FormData) {
    delete headers['Content-Type'];
    delete headers['content-type'];
  } else if (body !== undefined && typeof body !== 'string' && !(body instanceof Uint8Array)) {
    body = JSON.stringify(body);
    if (!headers['Content-Type'] && !headers['content-type']) {
      headers['Content-Type'] = 'application/json';
    }
  }

  const timeoutMs = opts.timeoutMs ?? CONFIG.timeoutMs;
  return {
    method,
    headers,
    body,
    signal: AbortSignal.timeout(timeoutMs),
  };
}

function tryParseJson(rawText, contentType = '') {
  if (!rawText) return null;
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  const isJsonHeader = String(contentType).toLowerCase().includes('application/json');
  if (!isJsonHeader && !trimmed.startsWith('{') && !trimmed.startsWith('[')) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

/**
 * Executes an HTTP request against the API (never throws on 4xx/5xx; throws on transport errors).
 */
export async function apiRequest(path, opts = {}) {
  const url = buildUrl(opts.baseUrl || CONFIG.baseUrl, path, opts.query);
  const init = prepareRequestInit(opts);
  const res = await fetch(url, init);

  if (opts.binary) {
    const ab = await res.arrayBuffer();
    return {
      status: res.status,
      headers: res.headers,
      data: null,
      rawText: '',
      rawBuffer: Buffer.from(ab),
    };
  }

  const rawText = await res.text();
  const contentType = res.headers.get('content-type') || '';
  return {
    status: res.status,
    headers: res.headers,
    data: tryParseJson(rawText, contentType),
    rawText,
    rawBuffer: null,
  };
}

/**
 * Convenience wrapper for JSON API requests.
 */
export async function apiJson(path, opts = {}) {
  const headers = { Accept: 'application/json', ...(opts.headers || {}) };
  return apiRequest(path, { ...opts, headers, binary: false });
}

/**
 * Sends a multipart/form-data request with optional Bearer token.
 */
export async function apiMultipart(path, formData, token, opts = {}) {
  return apiRequest(path, {
    method: 'POST',
    ...opts,
    body: formData,
    token,
  });
}

/**
 * Fetches a frontend Next.js route from CONFIG.webUrl without throwing on 4xx/5xx.
 */
export async function webFetch(path, opts = {}) {
  return apiRequest(path, {
    ...opts,
    baseUrl: opts.baseUrl || CONFIG.webUrl,
  });
}

/**
 * Checks API server availability via GET /rooms/amenities; throws fast when offline or 5xx.
 */
export async function checkServerHealth(timeoutMs = 3000, baseUrl = CONFIG.baseUrl) {
  let res;
  try {
    res = await apiRequest(CONFIG.healthPath, { method: 'GET', timeoutMs, baseUrl });
  } catch (err) {
    const target = `${baseUrl}${CONFIG.healthPath}`;
    throw new Error(`Server offline or unreachable at ${target}: ${err.message}`, {
      cause: err,
    });
  }
  if (res.status < 200 || res.status >= 400) {
    throw new Error(
      `Server health check failed: GET ${baseUrl}${CONFIG.healthPath} returned ${res.status}`,
    );
  }
  return { ok: true, status: res.status, baseUrl, data: res.data };
}
