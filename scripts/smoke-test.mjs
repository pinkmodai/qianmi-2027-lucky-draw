/**
 * 冒烟回归脚本：覆盖抽签、结果页、分享链接、复制祝福、微信成品卡、后台与安全接口。
 *
 * 用法：
 *   NODE_PATH=<playwright 所在 node_modules> node scripts/smoke-test.mjs [BASE_URL]
 * 默认 BASE_URL=http://127.0.0.1:4173/；可加 ?sharecode=... 测试分享参数是否被保留。
 * 环境变量：SMOKE_PASSCODE（默认 qianmi2027）、CHROMIUM_PATH、SMOKE_SHARECODE（默认 smoketest123）
 */
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  console.error("找不到 playwright：请用 NODE_PATH 指向已安装 playwright 的 node_modules 后重试。");
  process.exit(1);
}

const BASE = (process.argv[2] || process.env.BASE_URL || "http://127.0.0.1:4173/").replace(/\/?$/, "/");
const PASSCODE = process.env.SMOKE_PASSCODE || "qianmi2027";
const SHARECODE = process.env.SMOKE_SHARECODE || "smoketest123";
const WECHAT_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x1800322f) NetType/WIFI Language/zh_CN";

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok) });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

const WINDOWS_CHROMIUM = "C:/Users/Administrator/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe";
const launchOptions = { headless: true };
const executablePath = process.env.CHROMIUM_PATH || (existsSync(WINDOWS_CHROMIUM) ? WINDOWS_CHROMIUM : "");
if (executablePath) launchOptions.executablePath = executablePath;
const browser = await chromium.launch(launchOptions);

/* 1. 手机端主链路（带 sharecode 参数） */
{
  const context = await browser.newContext({
    viewport: { width: 375, height: 667 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "zh-CN",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${BASE}?sharecode=${SHARECODE}`, { waitUntil: "load" });
  await page.waitForTimeout(1800);

  const relay = await page.evaluate(() => ({
    hidden: document.querySelector("#luckRelay").hidden,
    text: document.querySelector("#luckRelay").innerText.replace(/\s+/g, " "),
    drawers: Number(document.querySelector("#luckRelayPeople").dataset.value || 0),
    sharers: Number(document.querySelector("#luckRelayShares").dataset.value || 0),
  }));
  check("首页好运接力计数可见", !relay.hidden && relay.drawers > 0, relay.text.slice(0, 40));

  const buttonBox = await page.locator("#drawButton").boundingBox();
  check("抽签按钮在首屏内", buttonBox && buttonBox.y + buttonBox.height <= 667, `bottom=${Math.round(buttonBox.y + buttonBox.height)}`);

  await page.click("#drawButton");
  await page.waitForSelector("#resultLayer.is-open", { timeout: 8000 });
  await page.waitForTimeout(900);

  const resultState = await page.evaluate(() => {
    const poster = document.querySelector(".scroll-wrap").getBoundingClientRect();
    return {
      hasTitle: Boolean(document.querySelector("#resultTitle")),
      headerText: document.querySelector(".result-header").innerText.trim(),
      badgeTexts: [...document.querySelectorAll(".result-badges > span")].map((el) => el.textContent),
      hasTextDescription: Boolean(
        document.querySelector("#resultMessage") ||
          document.querySelector("#resultBlessingTitle") ||
          document.querySelector(".scene-details") ||
          document.querySelector("#resultCategory"),
      ),
      posterTop: Math.round(poster.top),
      posterBottom: Math.round(poster.bottom),
      posterWidth: Math.round(poster.width),
      imageSrc: document.querySelector("#resultImage").src,
    };
  });
  check("结果页顶部无“这支签，归你了”", !resultState.hasTitle && resultState.headerText === "×", `header=${JSON.stringify(resultState.headerText)}`);
  check(
    "结果页只保留收藏签名+签等两枚徽章，无签文文字描述",
    resultState.badgeTexts.length === 2 && !resultState.hasTextDescription,
    JSON.stringify(resultState.badgeTexts),
  );
  check(
    "375×667 首屏完整显示整张签图",
    resultState.posterTop >= 0 && resultState.posterBottom <= 667 && resultState.posterWidth >= 200,
    `poster ${resultState.posterTop}-${resultState.posterBottom}, w=${resultState.posterWidth}`,
  );

  const fortuneId = (resultState.imageSrc.match(/(\d{2})\.jpg/) || [])[1];
  const cardStatus = await page.evaluate(async (id) => {
    const response = await fetch(`./assets/cards/${id}.jpg`, { cache: "no-store" });
    return response.status;
  }, fortuneId);
  check("成品分享卡静态文件存在", cardStatus === 200, `assets/cards/${fortuneId}.jpg → ${cardStatus}`);

  // 分享链接逻辑（buildShareUrl 白名单保留 sharecode）
  const shareUrlCheck = await page.evaluate(async () => {
    const utils = await import("./src/utils.js");
    return utils.buildShareUrl();
  });
  check("分享链接保留 sharecode", shareUrlCheck.includes(`sharecode=${SHARECODE}`), shareUrlCheck);

  // 「再抽一次」：直接关掉结果层并立刻开摇，换一支新签（不会与上一支重复），并回到顶部
  await page.evaluate(() => {
    const layer = document.querySelector("#resultLayer");
    layer.scrollTop = layer.scrollHeight;
  });
  await page.waitForTimeout(200);
  await page.click("#drawAgainButton");
  await page.waitForSelector("#resultLayer.is-open", { timeout: 8000 });
  await page.waitForTimeout(600);
  const again = await page.evaluate(() => ({
    scrollTop: document.querySelector("#resultLayer").scrollTop,
    imageSrc: document.querySelector("#resultImage").src,
    copyGone: !document.querySelector("#copyBlessingButton"),
    label: document.querySelector("#drawAgainButton").textContent.trim(),
  }));
  check("再抽一次直接开抽并换新签", again.imageSrc.split("/").pop() !== resultState.imageSrc.split("/").pop(), `old=${resultState.imageSrc.split("/").pop()} new=${again.imageSrc.split("/").pop()}`);
  check("复制祝福已替换为再抽一次", again.copyGone && again.label.includes("再抽一次"), again.label);
  check("结果层再次打开时滚动复位", again.scrollTop === 0, `scrollTop=${again.scrollTop}`);
  check("主链路无 JS 报错", errors.length === 0, errors.join(" | "));
  await context.close();
}

/* 2. 微信内图片预览使用成品卡 */
{
  const context = await browser.newContext({
    viewport: { width: 375, height: 667 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "zh-CN",
    userAgent: WECHAT_UA,
  });
  const page = await context.newPage();
  await page.goto(`${BASE}?sharecode=${SHARECODE}`, { waitUntil: "load" });
  await page.waitForTimeout(1400);
  await page.click("#drawButton");
  await page.waitForSelector("#resultLayer.is-open", { timeout: 8000 });
  await page.waitForTimeout(800);
  await page.click("#shareCardButton");
  await page.waitForSelector("#imageSheet.is-open", { timeout: 8000 });
  await page.waitForTimeout(1200);
  const preview = await page.evaluate(() => {
    const image = document.querySelector("#sharePreviewImage");
    return { src: image.src, naturalWidth: image.naturalWidth, hint: document.querySelector("#imageSheetHint").textContent };
  });
  check("微信预览指向成品卡", /\/assets\/cards\/\d{2}\.jpg$/.test(preview.src) && preview.naturalWidth > 0, preview.src.split("/").slice(-3).join("/"));
  check("微信 sheet 操作按钮存在", (await page.locator("#downloadShareImage").isVisible()) && (await page.locator("#nativeShareImage").isVisible()));
  await context.close();
}

/* 3. 接口与安全头 */
{
  const health = await (await fetch(`${BASE}api/health`)).json();
  check("/api/health 正常且 DB 可用", health.ok === true && health.db === true);
  const activity = await (await fetch(`${BASE}api/activity`)).json();
  check("/api/activity 返回展示数据", Number.isFinite(activity.drawers) && Number.isFinite(activity.sharers) && Array.isArray(activity.recent));
  const noToken = await fetch(`${BASE}api/stats`);
  check("未带口令访问统计返回 401", noToken.status === 401);
  const withToken = await fetch(`${BASE}api/stats`, { headers: { "x-admin-token": PASSCODE, "x-forwarded-for": "203.0.113.9" } });
  const stats = withToken.ok ? await withToken.json() : {};
  check("带口令访问统计成功", withToken.status === 200 && stats.display && stats.baseline);
  const html = await fetch(`${BASE}`, { headers: { "accept-encoding": "gzip" } });
  check("首页带安全头", Boolean(html.headers.get("content-security-policy")) && html.headers.get("x-content-type-options") === "nosniff");
  check("首页启用 gzip 与 ETag", html.headers.get("content-encoding") === "gzip" && Boolean(html.headers.get("etag")));
  const blocked = await fetch(`${BASE}README.md`);
  check("静态白名单拦截 README.md", blocked.status === 404);
}

await browser.close();
const failed = results.filter((item) => !item.ok);
console.log(`\n共 ${results.length} 项，通过 ${results.length - failed.length}，失败 ${failed.length}`);
if (failed.length) process.exitCode = 1;
