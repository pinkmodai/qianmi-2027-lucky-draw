import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:net";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TEMP_DIR = mkdtempSync(join(tmpdir(), "ssq-test-"));
const DB_PATH = join(TEMP_DIR, "analytics.sqlite");
const ADMIN_HEADERS = { "x-admin-token": "qianmi2027", "x-forwarded-for": "203.0.113.50" };

let child = null;
let baseUrl = "";

function getFreePort() {
  return new Promise((resolvePort, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolvePort(port));
    });
  });
}

async function startServer() {
  const port = await getFreePort();
  child = spawn(process.execPath, ["server.js"], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", SSQ_DB_PATH: DB_PATH, SSQ_ADMIN_TOKEN: "" },
    stdio: "ignore",
  });
  baseUrl = `http://127.0.0.1:${port}`;
  const startedAt = Date.now();
  while (Date.now() - startedAt < 10_000) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {
      // 等待进程监听
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 120));
  }
  throw new Error("测试服务未能启动");
}

async function stopServer() {
  if (!child) return;
  const exit = new Promise((resolveExit) => child.once("exit", resolveExit));
  child.kill();
  await exit;
  child = null;
}

async function postEvent(payload, ip = "203.0.113.60") {
  return fetch(`${baseUrl}/api/event`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(payload),
  });
}

before(startServer);
after(async () => {
  await stopServer();
  rmSync(TEMP_DIR, { recursive: true, force: true });
});

test("健康检查与默认展示数据", async () => {
  const health = await (await fetch(`${baseUrl}/api/health`)).json();
  assert.equal(health.ok, true);
  assert.equal(health.db, true);

  const activity = await (await fetch(`${baseUrl}/api/activity`)).json();
  assert.equal(activity.drawers, 685);
  assert.equal(activity.sharers, 536);
  assert.deepEqual(activity.recent, []);

  const summary = await (await fetch(`${baseUrl}/api/public/summary`)).json();
  assert.equal(summary.drawers, 685);
});

test("后台鉴权：必须请求头口令、不接受 query token、错误口令限速", async () => {
  assert.equal((await fetch(`${baseUrl}/api/admin/overview`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/admin/overview?token=qianmi2027`)).status, 401);

  const wrongIp = "203.0.113.201";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { "x-admin-token": "wrong-pass", "x-forwarded-for": wrongIp },
    });
    assert.equal(response.status, 401);
  }
  const blocked = await fetch(`${baseUrl}/api/admin/overview`, {
    headers: { "x-admin-token": "wrong-pass", "x-forwarded-for": wrongIp },
  });
  assert.equal(blocked.status, 429);

  const ok = await fetch(`${baseUrl}/api/admin/overview`, { headers: ADMIN_HEADERS });
  assert.equal(ok.status, 200);
  const overview = await ok.json();
  assert.deepEqual(overview.display, { drawers: 685, sharers: 536 });
  assert.equal(overview.baseline.drawBase, 685);
  assert.equal(overview.daily.length, 7);
});

test("事件幂等、分享意向与展示口径", async () => {
  const clientId = "unittestclient000000000001";
  const first = await postEvent({ eventType: "draw", clientId, fortuneId: "05", eventKey: "evt-key-test-0001" });
  assert.equal(first.status, 202);
  const duplicate = await postEvent({ eventType: "draw", clientId, fortuneId: "05", eventKey: "evt-key-test-0001" });
  assert.equal((await duplicate.json()).duplicate, true);

  // 微信内分享意向点击不计入对外分享人数
  assert.equal((await postEvent({ eventType: "share_cue", clientId, fortuneId: "05", channel: "wechat_save", eventKey: "evt-key-test-0002" })).status, 202);
  let activity = await (await fetch(`${baseUrl}/api/activity`)).json();
  assert.equal(activity.drawers, 686);
  assert.equal(activity.sharers, 536);

  // 真实分享才计入分享人数
  await postEvent({ eventType: "share", clientId, fortuneId: "05", channel: "native", eventKey: "evt-key-test-0003" });
  activity = await (await fetch(`${baseUrl}/api/activity`)).json();
  assert.equal(activity.sharers, 537);

  const overview = await (await fetch(`${baseUrl}/api/admin/overview`, { headers: ADMIN_HEADERS })).json();
  assert.equal(overview.real.draws, 1);
  assert.equal(overview.real.drawers, 1);
  assert.equal(overview.real.shareCues, 1);
  assert.equal(overview.real.shareActions, 1);
  const today = overview.daily[overview.daily.length - 1];
  assert.equal(today.draw, 1);
  assert.equal(today.share, 1);
  assert.equal(today.share_cue, 1);
});

test("事件分页与类型筛选", async () => {
  const pageOne = await (await fetch(`${baseUrl}/api/admin/events?limit=2`, { headers: ADMIN_HEADERS })).json();
  assert.equal(pageOne.items.length, 2);
  assert.ok(pageOne.nextBefore > 0);
  const pageTwo = await (
    await fetch(`${baseUrl}/api/admin/events?limit=2&before=${pageOne.nextBefore}`, { headers: ADMIN_HEADERS })
  ).json();
  assert.equal(pageTwo.items.length, 1);
  assert.equal(pageTwo.nextBefore, null);

  const cues = await (
    await fetch(`${baseUrl}/api/admin/events?limit=10&type=share_cue`, { headers: ADMIN_HEADERS })
  ).json();
  assert.equal(cues.items.length, 1);
  assert.equal(cues.items[0].type, "share_cue");
});

test("起始数据设置与关闭开关", async () => {
  const response = await fetch(`${baseUrl}/api/admin/settings`, {
    method: "POST",
    headers: { ...ADMIN_HEADERS, "content-type": "application/json" },
    body: JSON.stringify({ drawBase: 700, shareBase: 600, baselineEnabled: true }),
  });
  assert.equal(response.status, 200);
  let activity = await (await fetch(`${baseUrl}/api/activity`)).json();
  assert.equal(activity.drawers, 701);
  assert.equal(activity.sharers, 601);

  await fetch(`${baseUrl}/api/admin/settings`, {
    method: "POST",
    headers: { ...ADMIN_HEADERS, "content-type": "application/json" },
    body: JSON.stringify({ drawBase: 700, shareBase: 600, baselineEnabled: false }),
  });
  activity = await (await fetch(`${baseUrl}/api/activity`)).json();
  assert.equal(activity.drawers, 1);
  assert.equal(activity.sharers, 1);

  const invalid = await fetch(`${baseUrl}/api/admin/settings`, {
    method: "POST",
    headers: { ...ADMIN_HEADERS, "content-type": "application/json" },
    body: JSON.stringify({ drawBase: -1, shareBase: 10 }),
  });
  assert.equal(invalid.status, 400);
});

test("导出 CSV/JSON 与数据库备份", async () => {
  const csv = await fetch(`${baseUrl}/api/admin/export?format=csv`, { headers: ADMIN_HEADERS });
  assert.equal(csv.status, 200);
  const csvText = await csv.text();
  assert.match(csv.headers.get("content-disposition") || "", /inline; filename="ssq-events-/);
  assert.match(csv.headers.get("x-export-filename") || "", /^ssq-events-\d{4}-\d{2}-\d{2}\.csv$/);
  assert.match(csvText, /id,event_type,fortune_id,fortune_name,channel,client,created_at/);

  const json = await (await fetch(`${baseUrl}/api/admin/export?format=json`, { headers: ADMIN_HEADERS })).json();
  assert.equal(json.count, 3);

  const backup = await (
    await fetch(`${baseUrl}/api/admin/backup`, { method: "POST", headers: ADMIN_HEADERS })
  ).json();
  assert.equal(backup.ok, true);
  assert.match(backup.file, /^analytics-.*\.sqlite$/);
  assert.ok(backup.bytes > 0);
  assert.ok(existsSync(join(TEMP_DIR, "backups", backup.file)));
});

test("重置真实数据会先备份并保留起始数据", async () => {
  const reset = await (
    await fetch(`${baseUrl}/api/admin/reset`, {
      method: "POST",
      headers: { ...ADMIN_HEADERS, "content-type": "application/json" },
      body: JSON.stringify({ confirm: true }),
    })
  ).json();
  assert.equal(reset.ok, true);
  assert.equal(reset.stats.real.draws, 0);
  assert.deepEqual(reset.stats.display, { drawers: 0, sharers: 0 });

  // 关闭起始数据后展示为 0；重新打开起始数据
  await fetch(`${baseUrl}/api/admin/settings`, {
    method: "POST",
    headers: { ...ADMIN_HEADERS, "content-type": "application/json" },
    body: JSON.stringify({ drawBase: 685, shareBase: 536, baselineEnabled: true }),
  });
  const activity = await (await fetch(`${baseUrl}/api/activity`)).json();
  assert.equal(activity.drawers, 685);
  assert.equal(activity.sharers, 536);
  assert.equal(activity.recent.length, 0);
});

test("重启后后台修改过的起始数据与口令仍然保留", async () => {
  await fetch(`${baseUrl}/api/admin/settings`, {
    method: "POST",
    headers: { ...ADMIN_HEADERS, "content-type": "application/json" },
    body: JSON.stringify({ drawBase: 888, shareBase: 777, baselineEnabled: true }),
  });
  await fetch(`${baseUrl}/api/admin/passcode`, {
    method: "POST",
    headers: { ...ADMIN_HEADERS, "content-type": "application/json" },
    body: JSON.stringify({ passcode: "newpass456" }),
  });

  await stopServer();
  await startServer();

  const oldPass = await fetch(`${baseUrl}/api/admin/overview`, { headers: ADMIN_HEADERS });
  assert.equal(oldPass.status, 401);
  const newHeaders = { "x-admin-token": "newpass456", "x-forwarded-for": "203.0.113.51" };
  const overview = await (await fetch(`${baseUrl}/api/admin/overview`, { headers: newHeaders })).json();
  assert.equal(overview.baseline.drawBase, 888);
  assert.equal(overview.baseline.shareBase, 777);
  assert.equal(overview.display.drawers, 888);
});
