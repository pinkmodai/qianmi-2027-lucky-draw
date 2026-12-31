import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "127.0.0.1";
const ADMIN_TOKEN = process.env.SSQ_ADMIN_TOKEN || "";
const DB_PATH = resolve(process.env.SSQ_DB_PATH || join(ROOT, "data", "analytics.sqlite"));

mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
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
    created_at_ms INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_events_type_time
    ON events(event_type, created_at_ms);
  CREATE INDEX IF NOT EXISTS idx_events_client_type
    ON events(client_id, event_type);
`);

const statements = {
  visitor: db.prepare(`
    INSERT INTO visitors(client_id, first_seen_ms, last_seen_ms)
    VALUES (?, ?, ?)
    ON CONFLICT(client_id) DO UPDATE SET last_seen_ms = excluded.last_seen_ms
  `),
  event: db.prepare(`
    INSERT INTO events(client_id, event_type, fortune_id, fortune_name, channel, created_at_ms)
    VALUES (?, ?, ?, ?, ?, ?)
  `),
  totalVisitors: db.prepare("SELECT COUNT(*) AS count FROM visitors"),
  totalDraws: db.prepare("SELECT COUNT(*) AS count FROM events WHERE event_type = 'draw'"),
  todayVisitors: db.prepare("SELECT COUNT(*) AS count FROM visitors WHERE last_seen_ms >= ?"),
  todayDraws: db.prepare("SELECT COUNT(*) AS count FROM events WHERE event_type = 'draw' AND created_at_ms >= ?"),
  shareActions: db.prepare("SELECT COUNT(*) AS count FROM events WHERE event_type IN ('share', 'copy')"),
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
};

const FORTUNE_NAMES = [
  "步步高升",
  "平安喜乐",
  "万事顺意",
  "好运连连",
  "学有所成",
  "桃花朵朵",
  "金玉满堂",
  "升职加薪",
  "阖家幸福",
  "开心万岁",
  "妙笔生花",
  "金榜题名",
  "财运亨通",
  "畅游天下",
  "好运爆棚",
  "岁岁团圆",
  "招财进宝",
  "时来运转",
  "元气满满",
  "前程似锦",
  "才思泉涌",
  "人见人爱",
  "灯火可亲",
  "笑口常开",
  "一路顺风",
  "四季安康",
  "财源广进",
  "招财纳福",
  "日进斗金",
  "好运常来",
  "喜事将近",
  "乘风破浪",
  "青云直上",
  "身轻体健",
  "平安康健",
  "甜甜蜜蜜",
];

const EVENT_TYPES = new Set(["visit", "draw", "share", "copy"]);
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
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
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

function getStats() {
  const now = Date.now();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const startMs = todayStart.getTime();
  return {
    generatedAt: now,
    totalVisitors: statements.totalVisitors.get().count,
    totalDraws: statements.totalDraws.get().count,
    todayVisitors: statements.todayVisitors.get(startMs).count,
    todayDraws: statements.todayDraws.get(startMs).count,
    shareActions: statements.shareActions.get().count,
    repeatDrawers: statements.repeatDrawers.get().count,
    distribution: statements.distribution.all(),
    recent: statements.recentDraws.all(10).map((row) => ({
      fortuneName: row.fortune_name,
      at: row.created_at_ms,
    })),
  };
}

function hasAdminAccess(request, url) {
  if (!ADMIN_TOKEN) return true;
  const headerToken = request.headers["x-admin-token"];
  const queryToken = url.searchParams.get("token");
  return headerToken === ADMIN_TOKEN || queryToken === ADMIN_TOKEN;
}

async function handleApi(request, response, url) {
  if (request.method === "GET" && url.pathname === "/api/health") {
    sendJson(response, 200, { ok: true, analytics: true });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/activity") {
    const recent = statements.recentDraws.all(1).map((row) => ({
      fortuneName: row.fortune_name,
      at: row.created_at_ms,
    }));
    sendJson(response, 200, { recent });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/stats") {
    if (!hasAdminAccess(request, url)) {
      sendJson(response, 401, { error: "admin_token_required" });
      return;
    }
    sendJson(response, 200, getStats());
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
    if (["draw", "share", "copy"].includes(eventType) && !validFortuneId(fortuneId)) {
      sendJson(response, 400, { error: "invalid_fortune" });
      return;
    }

    const now = Date.now();
    const fortuneName = fortuneId ? FORTUNE_NAMES[Number(fortuneId) - 1] : null;
    const channel =
      typeof payload.channel === "string" && /^[a-z_]{1,24}$/.test(payload.channel)
        ? payload.channel
        : null;
    statements.visitor.run(clientId, now, now);
    statements.event.run(clientId, eventType, fortuneId, fortuneName, channel, now);
    sendJson(response, 202, { ok: true });
    return;
  }

  sendJson(response, 404, { error: "not_found" });
}

function resolveStaticPath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  if (
    relative.startsWith("data/") ||
    relative === "server.js" ||
    relative.endsWith(".sqlite") ||
    relative.endsWith(".sqlite-wal") ||
    relative.endsWith(".sqlite-shm")
  ) {
    return null;
  }
  const filePath = resolve(ROOT, normalize(relative));
  if (filePath !== ROOT && !filePath.startsWith(`${ROOT}${sep}`)) return null;
  if (!existsSync(filePath)) return null;
  const stat = statSync(filePath);
  if (!stat.isFile()) return null;
  return { filePath, stat };
}

function serveStatic(request, response, url) {
  if (!["GET", "HEAD"].includes(request.method)) {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }
  const found = resolveStaticPath(url.pathname);
  if (!found) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }
  const extension = extname(found.filePath).toLowerCase();
  const longCache = extension === ".jpg" || extension === ".png";
  const contentType = MIME_TYPES[extension] || "application/octet-stream";
  const rangeHeader = request.headers.range;

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
    if (!match) {
      response.writeHead(416, { "Content-Range": `bytes */${found.stat.size}` });
      response.end();
      return;
    }

    const requestedStart = match[1] === "" ? found.stat.size - Number(match[2]) : Number(match[1]);
    const requestedEnd = match[1] === "" || match[2] === "" ? found.stat.size - 1 : Number(match[2]);
    const start = Math.max(0, requestedStart);
    const end = Math.min(found.stat.size - 1, requestedEnd);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= found.stat.size) {
      response.writeHead(416, { "Content-Range": `bytes */${found.stat.size}` });
      response.end();
      return;
    }

    response.writeHead(206, {
      "Accept-Ranges": "bytes",
      "Content-Type": contentType,
      "Content-Length": end - start + 1,
      "Content-Range": `bytes ${start}-${end}/${found.stat.size}`,
      "Cache-Control": longCache ? "public, max-age=604800" : "no-cache",
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    createReadStream(found.filePath, { start, end }).pipe(response);
    return;
  }

  response.writeHead(200, {
    "Accept-Ranges": "bytes",
    "Content-Type": contentType,
    "Content-Length": found.stat.size,
    "Cache-Control": longCache ? "public, max-age=604800" : "no-cache",
  });
  if (request.method === "HEAD") {
    response.end();
    return;
  }
  createReadStream(found.filePath).pipe(response);
}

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
