/**
 * 预渲染 36 张「成品分享卡」（含二维码与“也送给你”页脚），供微信内图片预览使用。
 *
 * 微信内置浏览器不能可靠长按保存 blob: 图片，所以微信内预览必须走静态 HTTPS 图片；
 * 这里用本地页面 + Chromium 把 Canvas 成品卡逐张导出为 assets/cards/{id}.jpg。
 *
 * 用法（需要本地服务已在运行，例如 http://127.0.0.1:4290/）：
 *   NODE_PATH=<playwright 所在 node_modules> node scripts/generate-share-cards.mjs "<正式分享链接，含 sharecode>"
 * 可选环境变量：BASE_URL（本地预览地址）、CHROMIUM_PATH、CARD_IDS（如 "01,08,16" 只重生成部分）
 */
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { mkdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const shareUrl = process.argv[2];
if (!shareUrl || !/^https?:\/\//.test(shareUrl)) {
  console.error("用法：node scripts/generate-share-cards.mjs \"https://你的域名/?sharecode=...\"");
  process.exit(1);
}
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:4290/";
const OUTPUT_DIR = resolve(ROOT, "assets", "cards");

let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  console.error("找不到 playwright：请用 NODE_PATH 指向已安装 playwright 的 node_modules 后重试。");
  process.exit(1);
}

const ALL_IDS = Array.from({ length: 36 }, (_, index) => String(index + 1).padStart(2, "0"));
const targetIds = process.env.CARD_IDS
  ? process.env.CARD_IDS.split(",").map((id) => id.trim().padStart(2, "0"))
  : ALL_IDS;

mkdirSync(OUTPUT_DIR, { recursive: true });

const WINDOWS_CHROMIUM = "C:/Users/Administrator/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe";
const launchOptions = { headless: true };
const executablePath = process.env.CHROMIUM_PATH || (existsSync(WINDOWS_CHROMIUM) ? WINDOWS_CHROMIUM : "");
if (executablePath) launchOptions.executablePath = executablePath;
const browser = await chromium.launch(launchOptions);
let okCount = 0;
for (const id of targetIds) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, locale: "zh-CN" });
  const page = await context.newPage();
  const state = {
    cycleSeen: ALL_IDS.filter((item) => item !== id),
    collected: [],
    lastId: id === "01" ? "02" : "01",
    soundEnabled: false,
  };
  await page.addInitScript(
    ({ shareUrlValue, stateValue }) => {
      window.__SSQ_SHARE_URL_OVERRIDE__ = shareUrlValue;
      localStorage.setItem("ssq_blindbox_state_v1", JSON.stringify(stateValue));
    },
    { shareUrlValue: shareUrl, stateValue: state },
  );
  try {
    await page.goto(BASE_URL, { waitUntil: "load" });
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(700);
    await page.click("#drawButton");
    await page.waitForSelector("#resultLayer.is-open", { timeout: 8000 });
    await page.waitForTimeout(900);
    const title = await page.textContent("#resultBlessingTitle");
    const downloadPromise = page.waitForEvent("download", { timeout: 20000 });
    await page.click("#shareCardButton");
    const download = await downloadPromise;
    const target = resolve(OUTPUT_DIR, `${id}.jpg`);
    await download.saveAs(target);
    const size = statSync(target).size;
    console.log(`[card] ${id} ${title} → ${(size / 1024).toFixed(0)} KB`);
    okCount += 1;
  } catch (error) {
    console.error(`[card] ${id} 失败：${error.message}`);
  } finally {
    await context.close();
  }
}
await browser.close();
console.log(`完成：${okCount}/${targetIds.length} 张，输出目录 ${OUTPUT_DIR}`);
if (okCount !== targetIds.length) process.exitCode = 1;
