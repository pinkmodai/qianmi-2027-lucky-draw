// 通用工具：运行环境判断、分享地址、下载/复制，以及只存在本机的“分享回执”计数。
// 所有 localStorage 读写都包在 try/catch 中，隐私模式或存储被禁用时静默降级。

export const SHARE_SENT_KEY = "ssq_share_sent_v1";

export function isWeChatBrowser(userAgent = navigator.userAgent) {
  return /MicroMessenger/i.test(userAgent);
}

export function isMobileUserAgent(userAgent = navigator.userAgent) {
  return /Android|iPhone|iPad|Mobile/i.test(userAgent);
}

export function isLikelyMobileShare({
  userAgent = navigator.userAgent,
  viewportWidth = window.innerWidth,
  maxTouchPoints = navigator.maxTouchPoints,
} = {}) {
  if (isWeChatBrowser(userAgent)) return false;
  return viewportWidth <= 820 && isMobileUserAgent(userAgent) && maxTouchPoints > 0;
}

export function isMobileViewport({
  userAgent = navigator.userAgent,
  viewportWidth = window.innerWidth,
} = {}) {
  return viewportWidth <= 820 || isMobileUserAgent(userAgent);
}

export function canUseNativeFileShare(file, options) {
  return (
    isLikelyMobileShare(options) &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  );
}

// 构建分享地址：只保留访问凭证 sharecode 与缓存版本 v，避免把无关参数带给下一位访客。
export function buildShareUrl({
  baseURI = document.baseURI,
  search = window.location.search,
  override = window.__SSQ_SHARE_URL_OVERRIDE__,
} = {}) {
  // 构建脚本预渲染分享卡时可临时覆盖分享地址
  if (typeof override === "string" && override) return override;
  const shareUrl = new URL("./", baseURI);
  const current = new URLSearchParams(search);
  const params = new URLSearchParams();
  for (const key of ["sharecode", "v"]) {
    const value = current.get(key);
    if (value) params.set(key, value);
  }
  shareUrl.search = params.toString() ? `?${params.toString()}` : "";
  shareUrl.hash = "";
  return shareUrl.href;
}

export function safeFilename(text) {
  return String(text || "")
    .trim()
    .replace(/[\\/:*?"<>|]/g, "")
    .slice(0, 20);
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.append(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  if (!copied) throw new Error("复制失败");
}

/* ---------- 分享回执（只存本机，累计成功送出的好运份数） ---------- */

export function getShareSentCount() {
  try {
    const value = Number.parseInt(window.localStorage.getItem(SHARE_SENT_KEY) || "0", 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

// 每成功完成一次送出动作调用一次：本机累计 +1，并返回新的份数（第 N 份好运）。
export function recordShareSent() {
  const next = getShareSentCount() + 1;
  try {
    window.localStorage.setItem(SHARE_SENT_KEY, String(next));
  } catch {
    // 存不进去也不影响本次反馈，照常返回本次应显示的份数。
  }
  return next;
}
