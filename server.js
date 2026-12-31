import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { DatabaseSync } from "node:sqlite";
import { FORTUNE_NAMES } from "./shared/fortunes.js";

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "0.0.0.0";
const ENV_ADMIN_TOKEN = process.env.SSQ_ADMIN_TOKEN || "";
const DB_PATH = resolve(process.env.SSQ_DB_PATH || join(ROOT, "data", "analytics.sqlite"));

// 页面展示用的起始数据：默认抽签 685 人、分享 536 人，可在后台修改或关闭。
const DEFAULT_DRAW_BASE = 685;
const DEFAULT_SHARE_BASE = 536;
const DEFAULT_ADMIN_PASSCODE = "qianmi2027";

const EVENT_RATE_LIMIT_PER_MINUTE = 45; // 同一匿名访客每分钟最多事件数
const EVENT_IP_RATE_LIMIT_PER_MINUTE = 600; // 同一 IP 每分钟最多事件数（网关后多用户共享出口时更宽松）
const ADMIN_FAIL_LIMIT = 5; // 后台口令每分钟最多失败次数
const ADMIN_FAIL_WINDOW_MS = 60_000;
const STATS_CACHE_MS = 2000;
const ACTIVITY_CACHE_MS = 1200;

const ALLOWED_ROOT_FILES = new Set([
  "index.html",
  "admin.html",
  "admin.css",
  "admin.js",
  "dashboard.html",
  "dashboard.css",
  "dashboard.js",
  "poster.html",
  "poster.css",
  "poster.js",
  "app.js",
  "styles.css",
  "visual-refresh.css",
  "sw.js",
  "manifest.webmanifest",
]);

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
  "Permissions-Policy": "geolocation=(), camera=(), microphone=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 3000;
  PRAGMA synchronous = NORMAL;
  CREATE TABLE IF NOT EXISTS visitors (
    client_id TEXT PRIMARY KEY,
    first_seen_ms INTEGER NOT NULL,
    last_seen_ms INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    fortune_id TEXT,
    fortune_name TEXT,
    channel TEXT,
    created_at_ms INTEGER NOT NULL,
    event_key TEXT
  );
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS admin_audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    detail TEXT,
    created_at_ms INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS daily_stats (
    day TEXT NOT NULL,
    event_type TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, event_type)
  );
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at_ms INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_events_type_time
    ON events(event_type, created_at_ms);
  CREATE INDEX IF NOT EXISTS idx_events_client_type
    ON events(client_id, event_type);
  CREATE INDEX IF NOT EXISTS idx_events_type_client
    ON events(event_type, client_id);
`);

// 旧库升级：先补齐 events.event_key 列与唯一索引，后面的 statements.prepare 才能引用它
(function ensureEventKeySchema() {
  const columns = db.prepare("PRAGMA table_info(events)").all().map((row) => row.name);
  if (!columns.includes("event_key")) db.exec("ALTER TABLE events ADD COLUMN event_key TEXT");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_events_event_key ON events(event_key) WHERE event_key IS NOT NULL;");
})();

const statements = {
  visitor: db.prepare(`
    INSERT INTO visitors(client_id, first_seen_ms, last_seen_ms)
    VALUES (?, ?, ?)
    ON CONFLICT(client_id) DO UPDATE SET last_seen_ms = excluded.last_seen_ms
  `),
  event: db.prepare(`
    INSERT OR IGNORE INTO events(client_id, event_type, fortune_id, fortune_name, channel, created_at_ms, event_key)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `),
  bumpDaily: db.prepare(`
    INSERT INTO daily_stats(day, event_type, count) VALUES (?, ?, 1)
    ON CONFLICT(day, event_type) DO UPDATE SET count = count + 1
  `),
  getSetting: db.prepare("SELECT value FROM settings WHERE key = ?"),
  seedSetting: db.prepare("INSERT OR IGNORE INTO settings(key, value) VALUES (?, ?)"),
  setSetting: db.prepare(`
    INSERT INTO settings(key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `),
  auditEvent: db.prepare("INSERT INTO admin_audit(action, detail, created_at_ms) VALUES (?, ?, ?)"),
  totalVisitors: db.prepare("SELECT COUNT(*) AS count FROM visitors"),
  totalDraws: db.prepare("SELECT COUNT(*) AS count FROM events WHERE event_type = 'draw'"),
  totalDrawers: db.prepare(
    "SELECT COUNT(DISTINCT client_id) AS count FROM events WHERE event_type = 'draw'",
  ),
  totalSharers: db.prepare(
    "SELECT COUNT(DISTINCT client_id) AS count FROM events WHERE event_type IN ('share', 'copy')",
  ),
  totalShareCues: db.prepare("SELECT COUNT(*) AS count FROM events WHERE event_type = 'share_cue'"),
  todayShareCues: db.prepare(
    "SELECT COUNT(*) AS count FROM events WHERE event_type = 'share_cue' AND created_at_ms >= ?",
  ),
  todayVisitors: db.prepare("SELECT COUNT(*) AS count FROM visitors WHERE last_seen_ms >= ?"),
  todayDraws: db.prepare("SELECT COUNT(*) AS count FROM events WHERE event_type = 'draw' AND created_at_ms >= ?"),
  shareActions: db.prepare("SELECT COUNT(*) AS count FROM events WHERE event_type IN ('share', 'copy')"),
  todayShareActions: db.prepare(
    "SELECT COUNT(*) AS count FROM events WHERE event_type IN ('share', 'copy') AND created_at_ms >= ?",
  ),
  repeatDrawers: db.prepare(`
    SELECT COUNT(*) AS count FROM (
      SELECT client_id
      FROM events
      WHERE event_type = 'draw'
      GROUP BY client_id
      HAVING COUNT(*) > 1
    )
  `),
  distribution: db.prepare(`
    SELECT fortune_id, fortune_name, COUNT(*) AS count
    FROM events
    WHERE event_type = 'draw' AND fortune_name IS NOT NULL
    GROUP BY fortune_id, fortune_name
    ORDER BY count DESC, fortune_id ASC
    LIMIT 10
  `),
  recentDraws: db.prepare(`
    SELECT fortune_name, created_at_ms
    FROM events
    WHERE event_type = 'draw' AND fortune_name IS NOT NULL
    ORDER BY id DESC
    LIMIT ?
  `),
  recentEvents: db.prepare(`
    SELECT id, event_type, fortune_id, fortune_name, channel, client_id, created_at_ms
    FROM events
    ORDER BY id DESC
    LIMIT ?
  `),
};

// 只在缺失时写入默认值，重启不再覆盖后台改过的起始数据与口令
for (const [key, value] of [
  ["draw_base", String(DEFAULT_DRAW_BASE)],
  ["share_base", String(DEFAULT_SHARE_BASE)],
  ["baseline_enabled", "1"],
  ["admin_passcode", DEFAULT_ADMIN_PASSCODE],
  ["schema_version", "2"],
]) {
  statements.seedSetting.run(key, value);
}

/* ---------- migrations (schema v3: event_key 幂等键 + daily_stats 日汇总) ---------- */

function localDayKey(ms) {
  const date = new Date(ms);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all().map((row) => row.name);
  if (!columns.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

function runMigrations() {
  ensureColumn("events", "event_key", "TEXT");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_events_event_key ON events(event_key) WHERE event_key IS NOT NULL;");
  const current = db.prepare("SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations").get().version;
  if (current < 3) {
    const existing = db.prepare("SELECT COUNT(*) AS count FROM daily_stats").get().count;
    if (existing === 0) {
      const rows = db.prepare("SELECT event_type, created_at_ms FROM events").all();
      const dayCounts = new Map();
      for (const row of rows) {
        const key = `${localDayKey(row.created_at_ms)}|${row.event_type}`;
        dayCounts.set(key, (dayCounts.get(key) || 0) + 1);
      }
      const insert = db.prepare(
        "INSERT INTO daily_stats(day, event_type, count) VALUES (?, ?, ?) ON CONFLICT(day, event_type) DO UPDATE SET count = excluded.count",
      );
      for (const [key, count] of dayCounts) {
        const [day, type] = key.split("|");
        insert.run(day, type, count);
      }
    }
    db.prepare("INSERT OR IGNORE INTO schema_migrations(version, applied_at_ms) VALUES (3, ?)").run(Date.now());
    statements.setSetting.run("schema_version", "3");
  }
}

runMigrations();

// 签文名称统一来自 shared/fortunes.js（单一数据源）

const EVENT_TYPES = new Set(["visit", "draw", "share", "copy", "share_cue"]);
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".ttf": "font/ttf",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};
const COMPRESSIBLE_EXTENSIONS = new Set([".html", ".css", ".js", ".svg", ".json", ".webmanifest"]);

function sendJson(response, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    ...SECURITY_HEADERS,
    ...extraHeaders,
  });
  response.end(body);
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 8192) throw new Error("request_too_large");
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function validClientId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{16,80}$/.test(value);
}

function validFortuneId(value) {
  return typeof value === "string" && /^(0[1-9]|[12]\d|3[0-6])$/.test(value);
}

/* ---------- settings / baseline ---------- */

function readSetting(key) {
  return statements.getSetting.get(key)?.value ?? "";
}

function parseNonNegativeInt(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return fallback;
  return Math.floor(number);
}

function getBaselineSettings() {
  return {
    drawBase: parseNonNegativeInt(readSetting("draw_base"), DEFAULT_DRAW_BASE),
    shareBase: parseNonNegativeInt(readSetting("share_base"), DEFAULT_SHARE_BASE),
    baselineEnabled: readSetting("baseline_enabled") !== "0",
  };
}

// 页面展示口径：起始数据（可在后台开关）+ 真实点击去重人数
function getDisplayCounts(baseline, realDrawers, realSharers) {
  return {
    drawers: (baseline.baselineEnabled ? baseline.drawBase : 0) + realDrawers,
    sharers: (baseline.baselineEnabled ? baseline.shareBase : 0) + realSharers,
  };
}

/* ---------- admin auth (scrypt 哈希 + 失败限速) ---------- */

function hashPasscode(passcode) {
  const salt = randomBytes(16);
  const hash = scryptSync(passcode, salt, 32);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

function verifyStoredPasscode(passcode, stored) {
  if (!stored) return false;
  if (stored.startsWith("scrypt$")) {
    const [, saltHex, hashHex] = stored.split("$");
    try {
      const expected = Buffer.from(hashHex, "hex");
      const actual = scryptSync(passcode, Buffer.from(saltHex, "hex"), expected.length);
      return expected.length === actual.length && timingSafeEqual(expected, actual);
    } catch {
      return false;
    }
  }
  return false;
}

// 旧版本明文口令迁移为 scrypt 哈希，数据库不再保存明文
(function migratePlaintextPasscode() {
  const stored = readSetting("admin_passcode");
  if (stored && !stored.startsWith("scrypt$")) {
    statements.setSetting.run("admin_passcode", hashPasscode(stored));
  }
})();

function safeEqualText(a, b) {
  const bufferA = Buffer.from(String(a));
  const bufferB = Buffer.from(String(b));
  if (bufferA.length !== bufferB.length) return false;
  return timingSafeEqual(bufferA, bufferB);
}

function isPrivateAddress(ip) {
  return (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip.startsWith("::ffff:127.") ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
  );
}

function getClientIp(request) {
  const socketIp = request.socket.remoteAddress || "unknown";
  // 只有来自本机/内网反向代理（WorkBuddy 网关、Docker 反代）时才信任 X-Forwarded-For，
  // 直连公网部署无法通过伪造请求头绕过限速；取最右项（代理追加的真实地址）。
  const forwarded = request.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim() && isPrivateAddress(socketIp)) {
    const parts = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }
  return socketIp;
}

/* ---------- in-memory rate limits ---------- */

const rateBuckets = new Map();
function hitRateLimit(key, limit, windowMs = 60_000) {
  const now = Date.now();
  let bucket = rateBuckets.get(key);
  if (!bucket) {
    bucket = [];
    rateBuckets.set(key, bucket);
  }
  while (bucket.length && bucket[0] <= now - windowMs) bucket.shift();
  if (bucket.length >= limit) return true;
  bucket.push(now);
  return false;
}

const adminFailures = new Map();
function isAdminRateLimited(ip) {
  const entry = adminFailures.get(ip);
  if (!entry) return false;
  const now = Date.now();
  entry.times = entry.times.filter((time) => time > now - ADMIN_FAIL_WINDOW_MS);
  return entry.times.length >= ADMIN_FAIL_LIMIT;
}
function recordAdminFailure(ip) {
  const entry = adminFailures.get(ip) || { times: [] };
  entry.times.push(Date.now());
  adminFailures.set(ip, entry);
}

// 定期清理内存限流表，避免长期运行后无限增长
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateBuckets) {
    if (!bucket.length || bucket[bucket.length - 1] <= now - 60_000) rateBuckets.delete(key);
  }
  for (const [key, entry] of adminFailures) {
    entry.times = entry.times.filter((time) => time > now - ADMIN_FAIL_WINDOW_MS);
    if (!entry.times.length) adminFailures.delete(key);
  }
}, 300_000);
cleanupTimer.unref?.();

function hasAdminAccess(request) {
  const provided = request.headers["x-admin-token"];
  if (typeof provided !== "string" || !provided) return false;
  if (ENV_ADMIN_TOKEN) return safeEqualText(provided, ENV_ADMIN_TOKEN);
  return verifyStoredPasscode(provided, readSetting("admin_passcode"));
}

function requireAdmin(request, response) {
  if (hasAdminAccess(request)) return true;
  const provided = request.headers["x-admin-token"];
  const ip = getClientIp(request);
  // 只有真的提交了口令才计入失败次数；页面首次加载未带口令的 401 不计数
  if (typeof provided === "string" && provided) {
    if (isAdminRateLimited(ip)) {
      sendJson(response, 429, { error: "too_many_attempts" }, { "Retry-After": "60" });
      return false;
    }
    recordAdminFailure(ip);
  }
  sendJson(response, 401, { error: "admin_token_required" });
  return false;
}

/* ---------- stats ---------- */

let statsCache = { at: 0, data: null };
let activityCache = { at: 0, data: null };

function invalidateCaches() {
  statsCache = { at: 0, data: null };
  activityCache = { at: 0, data: null };
}

function getStats() {
  const now = Date.now();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const startMs = todayStart.getTime();

  const baseline = getBaselineSettings();
  const totalVisitors = statements.totalVisitors.get().count;
  const todayVisitors = statements.todayVisitors.get(startMs).count;
  const totalDraws = statements.totalDraws.get().count;
  const todayDraws = statements.todayDraws.get(startMs).count;
  const totalDrawers = statements.totalDrawers.get().count;
  const shareActions = statements.shareActions.get().count;
  const todayShareActions = statements.todayShareActions.get(startMs).count;
  const totalSharers = statements.totalSharers.get().count;
  const repeatDrawers = statements.repeatDrawers.get().count;
  const shareCues = statements.totalShareCues.get().count;
  const todayShareCues = statements.todayShareCues.get(startMs).count;
  const display = getDisplayCounts(baseline, totalDrawers, totalSharers);

  return {
    generatedAt: now,
    // 页面展示口径
    display,
    baseline,
    // 真实点击数据
    real: {
      visitors: totalVisitors,
      todayVisitors,
      draws: totalDraws,
      todayDraws,
      drawers: totalDrawers,
      shareActions,
      todayShareActions,
      sharers: totalSharers,
      repeatDrawers,
      shareCues,
      todayShareCues,
    },
    // 兼容运营大屏 dashboard.html 的字段
    totalVisitors,
    todayVisitors,
    totalDraws,
    todayDraws,
    totalDrawers,
    shareActions,
    repeatDrawers,
    distribution: statements.distribution.all(),
    recent: statements.recentDraws.all(10).map((row) => ({
      fortuneName: row.fortune_name,
      at: row.created_at_ms,
    })),
    // 后台管理：最近点击明细
    recentEvents: statements.recentEvents.all(30).map((row) => ({
      id: row.id,
      type: row.event_type,
      fortuneName: row.fortune_name,
      channel: row.channel,
      client: row.client_id ? row.client_id.slice(0, 6) : null,
      at: row.created_at_ms,
    })),
    envAdminLocked: Boolean(ENV_ADMIN_TOKEN),
  };
}

function getStatsCached() {
  const now = Date.now();
  if (!statsCache.data || now - statsCache.at > STATS_CACHE_MS) {
    statsCache = { at: now, data: getStats() };
  }
  return statsCache.data;
}

function getDailyStats(days = 7) {
  const today = new Date();
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1));
  const rows = db
    .prepare("SELECT day, event_type, count FROM daily_stats WHERE day >= ? ORDER BY day ASC")
    .all(localDayKey(from.getTime()));
  const byDay = new Map();
  for (let index = 0; index < days; index += 1) {
    const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + index);
    const day = localDayKey(date.getTime());
    byDay.set(day, { day, visit: 0, draw: 0, share: 0, copy: 0, share_cue: 0 });
  }
  for (const row of rows) {
    const bucket = byDay.get(row.day);
    if (!bucket) continue;
    if (row.event_type in bucket && row.event_type !== "day") bucket[row.event_type] = row.count;
  }
  return [...byDay.values()];
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function createBackup() {
  const backupDir = join(dirname(DB_PATH), "backups");
  mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").replace("T", "_").slice(0, 19);
  const fileName = `analytics-${stamp}.sqlite`;
  const target = join(backupDir, fileName);
  db.exec(`VACUUM INTO '${target.replaceAll("'", "''")}'`);
  return { file: fileName, bytes: statSync(target).size };
}

function getActivityPayload() {
  const now = Date.now();
  if (activityCache.data && now - activityCache.at <= ACTIVITY_CACHE_MS) return activityCache.data;
  const baseline = getBaselineSettings();
  const realDrawers = statements.totalDrawers.get().count;
  const realSharers = statements.totalSharers.get().count;
  const recent = statements.recentDraws.all(1).map((row) => ({
    fortuneName: row.fortune_name,
    at: row.created_at_ms,
  }));
  const data = { ...getDisplayCounts(baseline, realDrawers, realSharers), recent };
  activityCache = { at: now, data };
  return data;
}

/* ---------- API ---------- */

async function handleApi(request, response, url) {
  if (request.method === "GET" && url.pathname === "/api/health") {
    try {
      statements.totalVisitors.get();
      sendJson(response, 200, { ok: true, analytics: true, db: true, now: Date.now() });
    } catch {
      sendJson(response, 503, { ok: false, analytics: true, db: false });
    }
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/activity") {
    sendJson(response, 200, getActivityPayload());
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/public/summary") {
    sendJson(response, 200, getActivityPayload());
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/admin/overview") {
    if (!requireAdmin(request, response)) return;
    const overview = { ...getStatsCached() };
    delete overview.recentEvents;
    sendJson(response, 200, { ...overview, daily: getDailyStats(7) });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/admin/events") {
    if (!requireAdmin(request, response)) return;
    const limitRaw = Number(url.searchParams.get("limit") || 20);
    const limit = Math.min(Math.max(Number.isInteger(limitRaw) ? limitRaw : 20, 1), 100);
    const beforeRaw = Number(url.searchParams.get("before"));
    const type = url.searchParams.get("type");
    const where = [];
    const params = [];
    if (Number.isInteger(beforeRaw) && beforeRaw > 0) {
      where.push("id < ?");
      params.push(beforeRaw);
    }
    if (type && EVENT_TYPES.has(type)) {
      where.push("event_type = ?");
      params.push(type);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const rows = db
      .prepare(
        `SELECT id, event_type, fortune_name, channel, client_id, created_at_ms FROM events ${whereSql} ORDER BY id DESC LIMIT ?`,
      )
      .all(...params, limit);
    const items = rows.map((row) => ({
      id: row.id,
      type: row.event_type,
      fortuneName: row.fortune_name,
      channel: row.channel,
      client: row.client_id ? row.client_id.slice(0, 6) : null,
      at: row.created_at_ms,
    }));
    sendJson(response, 200, {
      items,
      nextBefore: rows.length === limit ? rows[rows.length - 1].id : null,
    });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/admin/export") {
    if (!requireAdmin(request, response)) return;
    const format = url.searchParams.get("format") === "json" ? "json" : "csv";
    const rows = db
      .prepare(
        "SELECT id, event_type, fortune_id, fortune_name, channel, client_id, created_at_ms FROM events ORDER BY id ASC",
      )
      .all();
    const stamp = localDayKey(Date.now());
    if (format === "json") {
      const body = JSON.stringify({ exportedAt: new Date().toISOString(), count: rows.length, events: rows }, null, 2);
      response.writeHead(200, {
        ...SECURITY_HEADERS,
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
        // 注意：Chromium 对带 attachment 的 fetch 响应会返回 204 空体，所以这里用 inline + 自定义文件名头
        "Content-Disposition": `inline; filename="ssq-events-${stamp}.json"`,
        "X-Export-Filename": `ssq-events-${stamp}.json`,
        "Content-Length": Buffer.byteLength(body),
      });
      response.end(body);
      return;
    }
    const lines = ["id,event_type,fortune_id,fortune_name,channel,client,created_at"];
    for (const row of rows) {
      lines.push(
        [
          row.id,
          row.event_type,
          row.fortune_id || "",
          row.fortune_name || "",
          row.channel || "",
          row.client_id ? row.client_id.slice(0, 12) : "",
          new Date(row.created_at_ms).toISOString(),
        ]
          .map(csvCell)
          .join(","),
      );
    }
    const body = "\uFEFF" + lines.join("\r\n") + "\r\n";
    response.writeHead(200, {
      ...SECURITY_HEADERS,
      "Cache-Control": "no-store",
      // Chromium 会把 text/csv 响应当作下载拦截（fetch 得到 204 空体），改用 text/plain 返回，前端再用 blob 保存为 .csv
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `inline; filename="ssq-events-${stamp}.csv"`,
      "X-Export-Filename": `ssq-events-${stamp}.csv`,
      "Content-Length": Buffer.byteLength(body),
    });
    response.end(body);
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/admin/backup") {
    if (!requireAdmin(request, response)) return;
    try {
      const backup = createBackup();
      statements.auditEvent.run("backup_created", JSON.stringify(backup), Date.now());
      sendJson(response, 200, { ok: true, ...backup });
    } catch (error) {
      console.error(error);
      sendJson(response, 500, { error: "backup_failed" });
    }
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/stats") {
    if (!requireAdmin(request, response)) return;
    sendJson(response, 200, getStatsCached());
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/admin/settings") {
    if (!requireAdmin(request, response)) return;
    let payload;
    try {
      payload = await readJson(request);
    } catch {
      sendJson(response, 400, { error: "invalid_json" });
      return;
    }
    const drawBase = Number(payload.drawBase);
    const shareBase = Number(payload.shareBase);
    const validBase = (value) => Number.isInteger(value) && value >= 0 && value <= 99999999;
    if (!validBase(drawBase) || !validBase(shareBase)) {
      sendJson(response, 400, { error: "invalid_baseline" });
      return;
    }
    statements.setSetting.run("draw_base", String(drawBase));
    statements.setSetting.run("share_base", String(shareBase));
    statements.setSetting.run("baseline_enabled", payload.baselineEnabled === false ? "0" : "1");
    statements.auditEvent.run(
      "settings_updated",
      JSON.stringify({ drawBase, shareBase, baselineEnabled: payload.baselineEnabled !== false }),
      Date.now(),
    );
    invalidateCaches();
    const baseline = getBaselineSettings();
    const stats = getStats();
    sendJson(response, 200, { ok: true, baseline, display: stats.display });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/admin/passcode") {
    if (!requireAdmin(request, response)) return;
    let payload;
    try {
      payload = await readJson(request);
    } catch {
      sendJson(response, 400, { error: "invalid_json" });
      return;
    }
    const passcode = typeof payload.passcode === "string" ? payload.passcode.trim() : "";
    if (!/^[a-zA-Z0-9_-]{4,32}$/.test(passcode)) {
      sendJson(response, 400, { error: "invalid_passcode" });
      return;
    }
    statements.setSetting.run("admin_passcode", hashPasscode(passcode));
    statements.auditEvent.run("passcode_changed", null, Date.now());
    sendJson(response, 200, { ok: true, envOverride: Boolean(ENV_ADMIN_TOKEN) });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/admin/reset") {
    if (!requireAdmin(request, response)) return;
    let payload;
    try {
      payload = await readJson(request);
    } catch {
      sendJson(response, 400, { error: "invalid_json" });
      return;
    }
    if (payload.confirm !== true) {
      sendJson(response, 400, { error: "confirmation_required" });
      return;
    }
    let backupFile = null;
    try {
      backupFile = createBackup().file;
    } catch (error) {
      console.error(error);
    }
    db.exec("DELETE FROM events; DELETE FROM visitors; DELETE FROM daily_stats;");
    try {
      db.exec("DELETE FROM sqlite_sequence WHERE name = 'events'");
    } catch {
      // sqlite_sequence 只在自增表写过数据后存在，忽略即可。
    }
    statements.auditEvent.run("events_reset", JSON.stringify({ backupFile }), Date.now());
    invalidateCaches();
    sendJson(response, 200, { ok: true, stats: getStats() });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/event") {
    let payload;
    try {
      payload = await readJson(request);
    } catch {
      sendJson(response, 400, { error: "invalid_json" });
      return;
    }

    const eventType = payload.eventType;
    const clientId = payload.clientId;
    const fortuneId = payload.fortuneId || null;
    if (!EVENT_TYPES.has(eventType) || !validClientId(clientId)) {
      sendJson(response, 400, { error: "invalid_event" });
      return;
    }
    if (["draw", "share", "copy", "share_cue"].includes(eventType) && !validFortuneId(fortuneId)) {
      sendJson(response, 400, { error: "invalid_fortune" });
      return;
    }
    const eventKey =
      typeof payload.eventKey === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(payload.eventKey)
        ? payload.eventKey
        : null;

    const ip = getClientIp(request);
    if (
      hitRateLimit(`event:client:${clientId}`, EVENT_RATE_LIMIT_PER_MINUTE) ||
      hitRateLimit(`event:ip:${ip}`, EVENT_IP_RATE_LIMIT_PER_MINUTE)
    ) {
      sendJson(response, 429, { error: "rate_limited" });
      return;
    }

    const now = Date.now();
    const fortuneName = fortuneId ? FORTUNE_NAMES[Number(fortuneId) - 1] : null;
    const channel =
      typeof payload.channel === "string" && /^[a-z_]{1,24}$/.test(payload.channel)
        ? payload.channel
        : null;
    const insertResult = statements.event.run(clientId, eventType, fortuneId, fortuneName, channel, now, eventKey);
    if (insertResult.changes === 0) {
      // eventKey 幂等命中：不再更新访客表与日汇总
      sendJson(response, 202, { ok: true, duplicate: true });
      return;
    }
    statements.visitor.run(clientId, now, now);
    statements.bumpDaily.run(localDayKey(now), eventType);
    invalidateCaches();
    sendJson(response, 202, { ok: true });
    return;
  }

  sendJson(response, 404, { error: "not_found" });
}

/* ---------- static files ---------- */

const gzipCache = new Map();

function resolveStaticPath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  if (!relative || relative.includes("\0") || relative.includes("\\")) return null;
  const segments = relative.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === ".." || segment.startsWith("."))) {
    return null;
  }
  const allowedPrefixes = ["assets/", "shared/", "src/"];
  if (!allowedPrefixes.some((prefix) => relative.startsWith(prefix)) && !ALLOWED_ROOT_FILES.has(relative)) {
    return null;
  }
  const filePath = resolve(ROOT, normalize(relative));
  if (filePath !== ROOT && !filePath.startsWith(`${ROOT}${sep}`)) return null;
  if (!existsSync(filePath)) return null;
  const stat = statSync(filePath);
  if (!stat.isFile()) return null;
  return { filePath, stat, relative };
}

function cacheControlFor(relative, extension) {
  if (relative.startsWith("assets/")) return "public, max-age=2592000, immutable";
  if (extension === ".jpg" || extension === ".png" || extension === ".webp" || extension === ".woff2") {
    return "public, max-age=2592000, immutable";
  }
  return "no-cache";
}

function getGzipped(filePath, stat) {
  const cached = gzipCache.get(filePath);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) return cached.buffer;
  const buffer = gzipSync(readFileSync(filePath), { level: 9 });
  gzipCache.set(filePath, { mtimeMs: stat.mtimeMs, size: stat.size, buffer });
  if (gzipCache.size > 80) {
    const oldest = gzipCache.keys().next().value;
    if (oldest) gzipCache.delete(oldest);
  }
  return buffer;
}

function serveStatic(request, response, url) {
  if (!["GET", "HEAD"].includes(request.method)) {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }
  const found = resolveStaticPath(url.pathname);
  if (!found) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
    response.end("Not found");
    return;
  }
  const { filePath, stat, relative } = found;
  const extension = extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[extension] || "application/octet-stream";
  const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const cacheControl = cacheControlFor(relative, extension);
  const commonHeaders = {
    "Cache-Control": cacheControl,
    "ETag": etag,
    ...SECURITY_HEADERS,
  };
  if (extension === ".html") {
    commonHeaders["Content-Security-Policy"] = CONTENT_SECURITY_POLICY;
  }

  if (request.headers["if-none-match"] === etag) {
    response.writeHead(304, commonHeaders);
    response.end();
    return;
  }

  const rangeHeader = request.headers.range;
  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
    if (!match) {
      response.writeHead(416, { "Content-Range": `bytes */${stat.size}`, ...commonHeaders });
      response.end();
      return;
    }
    const requestedStart = match[1] === "" ? stat.size - Number(match[2]) : Number(match[1]);
    const requestedEnd = match[1] === "" || match[2] === "" ? stat.size - 1 : Number(match[2]);
    const start = Math.max(0, requestedStart);
    const end = Math.min(stat.size - 1, requestedEnd);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= stat.size) {
      response.writeHead(416, { "Content-Range": `bytes */${stat.size}`, ...commonHeaders });
      response.end();
      return;
    }
    response.writeHead(206, {
      ...commonHeaders,
      "Accept-Ranges": "bytes",
      "Content-Type": contentType,
      "Content-Length": end - start + 1,
      "Content-Range": `bytes ${start}-${end}/${stat.size}`,
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    createReadStream(filePath, { start, end }).pipe(response);
    return;
  }

  const acceptsGzip = /\bgzip\b/.test(String(request.headers["accept-encoding"] || ""));
  const shouldCompress = acceptsGzip && COMPRESSIBLE_EXTENSIONS.has(extension) && stat.size > 1024;
  if (shouldCompress) {
    const body = getGzipped(filePath, stat);
    response.writeHead(200, {
      ...commonHeaders,
      "Vary": "Accept-Encoding",
      "Content-Type": contentType,
      "Content-Encoding": "gzip",
      "Content-Length": body.length,
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    response.end(body);
    return;
  }

  response.writeHead(200, {
    ...commonHeaders,
    "Accept-Ranges": "bytes",
    "Content-Type": contentType,
    "Content-Length": stat.size,
  });
  if (request.method === "HEAD") {
    response.end();
    return;
  }
  createReadStream(filePath).pipe(response);
}

/* ---------- server ---------- */

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url);
      return;
    }
    serveStatic(request, response, url);
  } catch (error) {
    console.error(error);
    if (!response.headersSent) sendJson(response, 500, { error: "server_error" });
    else response.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`钱米 AI 课堂 · 新年上上签已启动：http://${HOST}:${PORT}/`);
  console.log(`后台管理：http://${HOST}:${PORT}/admin.html`);
  console.log(`运营大屏：http://${HOST}:${PORT}/dashboard.html`);
  console.log(`匿名数据库：${DB_PATH}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}
