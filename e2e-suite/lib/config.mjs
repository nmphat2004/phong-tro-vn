function parsePositiveInt(raw, fallback) {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function stripTrailingSlash(url) {
  return String(url || '').replace(/\/+$/, '');
}

/**
 * Runtime configuration for the opaque-box E2E suite.
 * Uses dynamic getters so CLI modes like --smoke can override process.env safely.
 */
export const CONFIG = {
  get baseUrl() {
    return stripTrailingSlash(process.env.E2E_BASE_URL || 'http://localhost:8080');
  },
  get webUrl() {
    return stripTrailingSlash(process.env.E2E_WEB_URL || 'http://localhost:3000');
  },
  get adminEmail() {
    return process.env.E2E_ADMIN_EMAIL || '';
  },
  get adminPassword() {
    return process.env.E2E_ADMIN_PASSWORD || '';
  },
  get timeoutMs() {
    return parsePositiveInt(process.env.E2E_TIMEOUT_MS, 15000);
  },
  get wsTimeoutMs() {
    return parsePositiveInt(process.env.E2E_WS_TIMEOUT_MS, 8000);
  },
  get includeWeb() {
    const val = process.env.E2E_INCLUDE_WEB;
    return val === '1' || val === 'true';
  },
  healthPath: '/rooms/amenities',
  vnBounds: Object.freeze({
    minLat: 8,
    maxLat: 24,
    minLng: 102,
    maxLng: 110,
  }),
  money: Object.freeze({
    currency: 'VND',
    scale: 2,
  }),
};

/**
 * Converts an HTTP(S) base URL to the Engine.IO v4 WebSocket endpoint URL.
 */
export function toWsUrl(baseUrl = CONFIG.baseUrl) {
  const clean = stripTrailingSlash(baseUrl);
  const wsBase = clean.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
  return `${wsBase}/socket.io/?EIO=4&transport=websocket`;
}
