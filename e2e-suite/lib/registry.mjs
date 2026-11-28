import fs from 'node:fs';
import path from 'node:path';

export const DEFERRED_FEATURES = Object.freeze(['FR-MONEY-006']);

export const TIER_THRESHOLDS = Object.freeze({
  tier1: 160,
  tier2: 160,
  tier3: 32,
  tier4: 16,
  total: 368,
});

const feat = (id, area, matchers) => ({ id, area, matchers });

export const FEATURE_INVENTORY = Object.freeze([
  feat('auth', 'Auth', [/^FR-AUTH-/, /^AC-AUTH-/, /^BR-USER-/, /^API-00[89]$/]),
  feat('users', 'Users', [/^FR-USER-/, /^AC-USER-/, /^BR-DATA-00[137]$/, /^LC-001$/]),
  feat('rooms', 'Rooms', [
    /^FR-ROOM-0(?:0\d|10)$/, /^AC-ROOM-/, /^LC-011$/, /^API-00[57]$/, /^ENG-01[01]$/,
  ]),
  feat('reviews', 'Reviews', [
    /^FR-REVIEW-0(?:0\d|10)$/, /^AC-REVIEW-/, /^BR-REVIEW-0(?:0\d|1[01])$/,
  ]),
  feat('chat', 'Chat', [/^FR-CHAT-/, /^AC-CHAT-/, /^BR-CHAT-/]),
  feat('notifications', 'Notifications', [/^FR-NOTIF-/, /^AC-NOTIF-/, /^API-002$/]),
  feat('upload', 'Upload', [/^FR-UPLOAD-00[1-6]$/, /^AC-UPLOAD-/]),
  feat('fraud', 'Fraud', [/^FR-FRAUD-/, /^AC-FRAUD-/, /^ENG-01[5-7]$/]),
  feat('analytics', 'Analytics', [/^FR-ANALYTICS-/, /^AC-ANALYTICS-/, /^BR-PRICE-004$/]),
  feat('recommendation', 'Recommendation', [/^FR-REC-00[1-6]$/, /^AC-REC-/]),
  feat('admin', 'Admin', [/^FR-ADMIN-/, /^AC-ADMIN-/, /^BR-ADMIN-00[1-6]$/]),
  feat('FR-TRUST-002', 'Wave 1 Stay Verification', [
    /^FR-TRUST-002$/, /^LC-007$/, /^BR-TRUST-00[1-3]$/,
  ]),
  feat('FR-TRUST-001', 'Wave 1 Disputes & Retention', [
    /^FR-TRUST-001$/, /^LC-010$/, /^BR-TRUST-00[7-9]$/,
  ]),
  feat('FR-TRUST-003', 'Wave 1 Landlord Trust', [/^FR-TRUST-003$/, /^BR-TRUST-00[4-6]$/]),
  feat('FR-UPLOAD-007', 'Wave 1 EXIF & Hash Dedup', [
    /^FR-UPLOAD-007$/, /^BR-FRAUD-01[01]$/, /^BR-UPLOAD-001$/,
  ]),
  feat('FR-ROOM-011', 'Wave 1 Listing Quota', [/^FR-ROOM-011$/, /^LC-009$/, /^BR-ROOM-012$/]),
  feat('FR-MONEY-001', 'Wave 2 Total Cost', [/^FR-MONEY-001$/, /^LC-006$/, /^BR-MONEY-00[1-8]$/]),
  feat('FR-PRICE-004', 'Wave 2 Fair Price', [
    /^FR-PRICE-004$/, /^LC-012$/, /^BR-PRICE-0(?:09|10)$/,
  ]),
  feat('FR-MONEY-002', 'Wave 2 Price Watch', [/^FR-MONEY-002$/, /^BR-MONEY-0(?:09|10)$/]),
  feat('FR-MONEY-003', 'Wave 2 Utility Benchmark', [
    /^FR-MONEY-003$/, /^BR-MONEY-011$/, /^BR-DATA-009$/,
  ]),
  feat('FR-LEASE-001', 'Wave 3 Lease Contract', [/^FR-LEASE-001$/, /^BR-LEASE-00[1-8]$/]),
  feat('FR-LEASE-002', 'Wave 3 Move-In Inspection', [/^FR-LEASE-002$/, /^BR-LEASE-00[59]$/]),
  feat('FR-LEASE-003', 'Wave 3 Meter & Invoices', [
    /^FR-LEASE-003$/, /^BR-LEASE-010$/, /^BR-MONEY-00[46]$/,
  ]),
  feat('FR-LEASE-004', 'Wave 3 Maintenance Tickets', [/^FR-LEASE-004$/, /^BR-LEASE-01[12]$/]),
  feat('FR-LEASE-005', 'Wave 3 Checkout Settlement', [
    /^FR-LEASE-005$/, /^BR-LEASE-0(?:0[39]|13)$/,
  ]),
  feat('FR-SEARCH-001', 'Wave 4 Commute Search', [
    /^FR-SEARCH-001$/, /^LC-003$/, /^BR-SEARCH-00[12]$/,
  ]),
  feat('FR-SEARCH-002', 'Wave 4 Near School', [/^FR-SEARCH-002$/, /^BR-SEARCH-003$/]),
  feat('FR-REC-007', 'Wave 4 Roommate Match', [
    /^FR-REC-007$/, /^BR-REC-00[12]$/, /^BR-DATA-010$/,
  ]),
  feat('FR-REC-008', 'Wave 4 Saved Searches', [/^FR-REC-008$/, /^BR-REC-00[34]$/]),
  feat('FR-REC-009', 'Wave 4 Room Compare', [/^FR-REC-009$/, /^BR-REC-005$/]),
  feat('FR-REVIEW-011', 'Wave 4 Review Q&A', [
    /^FR-REVIEW-011$/, /^BR-REVIEW-01[23]$/, /^BR-ADMIN-007$/,
  ]),
  feat('FR-ROOM-012', 'Wave 4 AI Draft', [
    /^FR-ROOM-012$/, /^BR-ROOM-01[34]$/, /^BR-DATA-011$/,
  ]),
]);

const TRACE_ID_RE = /\b(?:AC|BR|FR|LC|API|ENG)-(?:[A-Z0-9]+-)?\d+\b/g;

function extractTestTitles(source) {
  const titles = [];
  const callRe = /\b(?:test|it)\s*\(/g;
  const litRe = /^\s*(['"`])((?:\\.|(?!\1)[\s\S])*?)\1/;
  for (const callMatch of source.matchAll(callRe)) {
    let cursor = callMatch.index + callMatch[0].length;
    const first = litRe.exec(source.slice(cursor));
    if (!first) continue;
    let combined = first[2];
    cursor += first[0].length;
    while (true) {
      const plus = /^\s*\+/.exec(source.slice(cursor));
      if (!plus) break;
      const next = litRe.exec(source.slice(cursor + plus[0].length));
      if (!next) break;
      combined += next[2];
      cursor += plus[0].length + next[0].length;
    }
    titles.push(combined.replace(/\$\{[^}]*\}/g, 'X').trim());
  }
  return titles;
}

function listTierTestFiles(tierDir) {
  if (!fs.existsSync(tierDir)) return [];
  return fs
    .readdirSync(tierDir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.test.mjs'))
    .map((d) => path.join(tierDir, d.name))
    .sort();
}

function initCounters() {
  const byFeature = {};
  for (const feat of FEATURE_INVENTORY) {
    byFeature[feat.id] = { tier1: 0, tier2: 0, tier3: 0, tier4: 0, total: 0 };
  }
  return { tiers: { 1: 0, 2: 0, 3: 0, 4: 0 }, total: 0, byFeature, files: [], violations: [] };
}

function attributeTitleToFeatures(title, tierKey, byFeature) {
  const ids = title.match(TRACE_ID_RE) || [];
  const matched = new Set();
  for (const id of ids) {
    for (const feat of FEATURE_INVENTORY) {
      if (feat.matchers.some((re) => re.test(id))) matched.add(feat.id);
    }
  }
  for (const featId of matched) {
    byFeature[featId][tierKey] += 1;
    byFeature[featId].total += 1;
  }
}

/**
 * Scans tests/tier{1,2,3,4}/*.test.mjs for test() / it() calls, validates [T1..T4] prefix
 * and traceability IDs, and counts tests per tier and feature.
 */
export function scanAndValidateTests(e2eRoot) {
  const result = initCounters();
  for (const tier of [1, 2, 3, 4]) {
    const tierKey = `tier${tier}`;
    const expectedPrefix = `[T${tier}]`;
    const tierFiles = listTierTestFiles(path.join(e2eRoot, 'tests', tierKey));
    for (const filePath of tierFiles) {
      const source = fs.readFileSync(filePath, 'utf8');
      const titles = extractTestTitles(source);
      result.files.push({ filePath, tier, count: titles.length });
      for (const title of titles) {
        if (!title.startsWith(expectedPrefix)) {
          result.violations.push({ file: filePath, title, reason: `Missing ${expectedPrefix} prefix` });
        }
        if (!TRACE_ID_RE.test(title)) {
          result.violations.push({ file: filePath, title, reason: 'Missing traceability ID' });
        }
        TRACE_ID_RE.lastIndex = 0;
        result.tiers[tier] += 1;
        result.total += 1;
        attributeTitleToFeatures(title, tierKey, result.byFeature);
      }
    }
  }
  return result;
}

/**
 * Validates structural test violations (always) and full coverage thresholds (when strict: true).
 */
export function assertCoverageThresholds(scanResult, { strict = false } = {}) {
  if (scanResult.violations.length > 0) {
    const lines = scanResult.violations.map((v) => `- ${v.file}: "${v.title}" (${v.reason})`);
    throw new Error(`Test naming/traceability violations:\n${lines.join('\n')}`);
  }
  if (!strict) return;

  const errors = [];
  const { tiers, total, byFeature } = scanResult;
  const checks = [
    [tiers[1], TIER_THRESHOLDS.tier1, 'Tier 1'],
    [tiers[2], TIER_THRESHOLDS.tier2, 'Tier 2'],
    [tiers[3], TIER_THRESHOLDS.tier3, 'Tier 3'],
    [tiers[4], TIER_THRESHOLDS.tier4, 'Tier 4'],
    [total, TIER_THRESHOLDS.total, 'Total'],
  ];
  for (const [actual, minReq, label] of checks) {
    if (actual < minReq) errors.push(`${label}: ${actual} < ${minReq}`);
  }
  for (const feat of FEATURE_INVENTORY) {
    const counts = byFeature[feat.id];
    if (counts.tier1 < 5) errors.push(`${feat.id} Tier 1: ${counts.tier1} < 5`);
    if (counts.tier2 < 5) errors.push(`${feat.id} Tier 2: ${counts.tier2} < 5`);
  }
  if (errors.length > 0) {
    throw new Error(`Strict coverage threshold check failed:\n- ${errors.join('\n- ')}`);
  }
}
