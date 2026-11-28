import assert from 'node:assert/strict';

const DEFAULT_FORBIDDEN_KEYS = Object.freeze([
  'passwordHash',
  'googleId',
  'ipAddress',
  'password',
  'resetCode',
]);

function parseScaledDecimal(str, label) {
  assert.equal(typeof str, 'string', `${label} must be a decimal string, got ${typeof str}`);
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(str.trim());
  assert.ok(match, `${label} must be a valid decimal string, got ${JSON.stringify(str)}`);
  const sign = match[1] === '-' ? -1n : 1n;
  const intPart = match[2];
  const fracPart = match[3] || '';
  return { sign, intPart, fracPart };
}

/**
 * Asserts a money/numeric field is serialized as a decimal string and equals expectedDecimalStr
 * using exact BigInt scaling (zero floating-point arithmetic).
 */
export function assertDecimalString(value, expectedDecimalStr, label = 'decimal') {
  const actual = parseScaledDecimal(value, label);
  if (expectedDecimalStr === undefined || expectedDecimalStr === null) return;

  const expected = parseScaledDecimal(String(expectedDecimalStr), `${label} expected`);
  const scale = Math.max(actual.fracPart.length, expected.fracPart.length);
  const toScaled = (p) => p.sign * BigInt(p.intPart + p.fracPart.padEnd(scale, '0'));
  assert.equal(
    toScaled(actual),
    toScaled(expected),
    `${label}: expected decimal ${expectedDecimalStr}, got ${value}`,
  );
}

/**
 * Asserts value is a valid UTC ISO-8601 timestamp ending in Z.
 */
export function assertUtcIso(value, label = 'timestamp') {
  assert.equal(typeof value, 'string', `${label} must be an ISO string`);
  const isoUtcRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;
  assert.match(value, isoUtcRegex, `${label} must be UTC ISO-8601 ending in Z, got ${value}`);
  const parsedMs = Date.parse(value);
  assert.ok(!Number.isNaN(parsedMs), `${label} is not a valid date: ${value}`);
  const canonical = new Date(parsedMs).toISOString();
  assert.ok(
    canonical.startsWith(value.slice(0, 19)),
    `${label} must be a valid calendar date (no rollover): ${value}`,
  );
}

/**
 * Asserts HTTP error status and optional substring/regex in error message.
 */
export function assertErrorStatus(res, expected, messageIncludes) {
  assert.ok(res && typeof res.status === 'number', 'Response object with numeric status required');
  const allowed = Array.isArray(expected) ? expected : [expected];
  assert.ok(
    allowed.includes(res.status),
    `Expected HTTP status ${allowed.join(' or ')}, got ${res.status}: ${res.rawText}`,
  );
  if (!messageIncludes) return;

  const msgField = Array.isArray(res.data?.message)
    ? res.data.message.join('; ')
    : res.data?.message;
  const text = String(msgField || res.data?.error || res.rawText || '');
  if (messageIncludes instanceof RegExp) {
    assert.match(text, messageIncludes, `Error message mismatch: ${text}`);
    return;
  }
  assert.ok(
    text.toLowerCase().includes(String(messageIncludes).toLowerCase()),
    `Expected error message to include "${messageIncludes}", got "${text}"`,
  );
}

/**
 * Recursively asserts no sensitive/secret keys appear anywhere in an API payload.
 */
export function assertNoSecretLeak(obj, opts = {}) {
  const forbidden = new Set(opts.forbiddenKeys || DEFAULT_FORBIDDEN_KEYS);
  for (const extra of opts.extraForbiddenKeys || []) forbidden.add(extra);
  const seen = new Set();

  function walk(node, path) {
    if (!node || typeof node !== 'object') return;
    if (seen.has(node)) return;
    seen.add(node);

    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    for (const key of Object.keys(node)) {
      assert.ok(!forbidden.has(key), `Secret/PII key leaked at ${path}.${key}`);
      walk(node[key], `${path}.${key}`);
    }
  }

  walk(obj, '$');
}

/**
 * Asserts a user payload exposes all expected capability strings.
 */
export function assertCapabilities(user, expectedCaps) {
  assert.ok(user && typeof user === 'object', 'User object is required');
  assert.ok(Array.isArray(user.capabilities), 'User.capabilities must be an array');
  const required = Array.isArray(expectedCaps) ? expectedCaps : [expectedCaps];
  for (const cap of required) {
    assert.ok(
      user.capabilities.includes(cap),
      `Missing capability "${cap}" in [${user.capabilities.join(', ')}]`,
    );
  }
}

/**
 * Asserts pagination metadata shape (supports both totalPages and legacy totalPage).
 */
export function assertPagedMeta(meta) {
  assert.ok(meta && typeof meta === 'object', 'Pagination meta object is required');
  assert.equal(typeof meta.total, 'number', 'meta.total must be a number');
  assert.ok(meta.total >= 0, 'meta.total must be >= 0');
  assert.equal(typeof meta.page, 'number', 'meta.page must be a number');
  assert.ok(meta.page >= 1, 'meta.page must be >= 1');
  assert.equal(typeof meta.limit, 'number', 'meta.limit must be a number');
  assert.ok(meta.limit >= 1, 'meta.limit must be >= 1');
  const pages = meta.totalPages ?? meta.totalPage;
  assert.equal(typeof pages, 'number', 'meta.totalPages (or totalPage) must be a number');
  assert.ok(pages >= 0, 'meta.totalPages must be >= 0');
}

/**
 * Decodes the JSON payload of a JWT without verifying its signature.
 */
export function decodeJwtPayload(token) {
  assert.equal(typeof token, 'string', 'JWT token must be a string');
  const parts = token.split('.');
  assert.equal(parts.length, 3, 'JWT must have 3 dot-separated segments');
  const json = Buffer.from(parts[1], 'base64url').toString('utf8');
  return JSON.parse(json);
}
