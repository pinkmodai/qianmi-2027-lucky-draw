// 匿名访问统计与首页实时播报：
// - 匿名 clientId（本机持久化，不含个人信息）与事件队列
// - 每个事件入队时生成一次性 eventKey，随请求体发送，供服务端幂等去重
// - 好运接力计数（drawers / sharers）、live-wish 播报、本人抽签后的 15 秒专属播报窗口
// 依赖的 DOM 元素与 fetch 均通过参数注入，模块自身不读取 app 内部状态。

const ANALYTICS_CLIENT_KEY = "ssq_anonymous_client_v1";
export const OWN_WISH_WINDOW_MS = 15_000;
const REFRESH_EVENT_TYPES = new Set(["draw", "share", "copy"]);

// 生成满足 /^[a-zA-Z0-9_-]{8,64}$/ 的事件幂等键。
export function createEventKey() {
  try {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID().replace(/-/g, "");
  } catch {
    // 非安全上下文等场景走随机串降级
  }
  const chunk = () => Math.random().toString(36).slice(2, 12);
  const key = `${Date.now().toString(36)}${chunk()}${chunk()}`.replace(/[^a-zA-Z0-9_-]/g, "");
  return key.padEnd(16, "0").slice(0, 40);
}

export function createAnalytics({ elements, fetchImpl } = {}) {
  const request = fetchImpl || ((...args) => window.fetch(...args));
  let analyticsEnabled = false;
  let analyticsQueue = [];
  let activityTimer = 0;
  let ownWish = null; // { name, expiresAt }：本人刚抽到的签，15 秒内优先展示“你刚刚抽到了…”
  const relay = { drawers: 0, sharers: 0, loaded: false };

  function getAnonymousClientId() {
    try {
      let clientId = localStorage.getItem(ANALYTICS_CLIENT_KEY);
      if (clientId && /^[a-zA-Z0-9_-]{16,80}$/.test(clientId)) return clientId;
      clientId = window.crypto?.randomUUID
        ? crypto.randomUUID().replaceAll("-", "")
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(ANALYTICS_CLIENT_KEY, clientId);
      return clientId;
    } catch {
      return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
    }
  }

  function sendAnalyticsEvent(event) {
    const body = JSON.stringify({
      ...event,
      eventKey: event.eventKey || createEventKey(),
      clientId: getAnonymousClientId(),
    });
    if (navigator.sendBeacon) {
      const sent = navigator.sendBeacon(
        "./api/event",
        new Blob([body], { type: "application/json" }),
      );
      if (sent) return;
    }
    request("./api/event", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  }

  function scheduleActivityRefresh() {
    if (!analyticsEnabled) return;
    window.setTimeout(refreshLiveActivity, 1200);
    window.setTimeout(refreshLiveActivity, 4200);
  }

  function trackEvent(eventType, extra = {}) {
    const event = { eventType, ...extra, eventKey: createEventKey() };
    if (!analyticsEnabled) {
      analyticsQueue.push(event);
      return;
    }
    sendAnalyticsEvent(event);
    if (REFRESH_EVENT_TYPES.has(eventType)) {
      scheduleActivityRefresh();
    }
  }

  function setRelayNumber(element, value) {
    const next = Math.max(0, Math.floor(Number(value) || 0));
    const previous = Number(element.dataset.value || "0");
    element.dataset.value = String(next);
    element.textContent = next.toLocaleString("zh-CN");
    if (previous !== next) {
      element.classList.remove("is-bump");
      void element.offsetWidth;
      element.classList.add("is-bump");
    }
  }

  function renderLuckRelay() {
    if (!relay.loaded) return;
    const isEmpty = relay.drawers <= 0 && relay.sharers <= 0;
    elements.luckRelay.hidden = false;
    elements.luckRelay.classList.toggle("is-empty", isEmpty);
    elements.luckRelayMainCount.hidden = isEmpty;
    elements.luckRelaySubCount.hidden = isEmpty;
    elements.luckRelayMainZero.hidden = !isEmpty;
    elements.luckRelaySubZero.hidden = !isEmpty;
    if (isEmpty) return;
    setRelayNumber(elements.luckRelayPeople, relay.drawers);
    setRelayNumber(elements.luckRelayShares, relay.sharers);
  }

  function applyActivityCounts(data) {
    const drawers = Number(data?.drawers);
    const sharers = Number(data?.sharers);
    if (!Number.isFinite(drawers) || !Number.isFinite(sharers)) return;
    relay.drawers = Math.max(0, drawers);
    relay.sharers = Math.max(0, sharers);
    relay.loaded = true;
    renderLuckRelay();
  }

  function showLiveWish(text) {
    elements.liveWishText.textContent = text;
    elements.liveWish.hidden = false;
  }

  async function initAnalytics() {
    try {
      const response = await request("./api/health", { cache: "no-store" });
      if (!response.ok) return;
      const result = await response.json();
      if (!result.analytics) return;
      analyticsEnabled = true;
      const queued = analyticsQueue;
      analyticsQueue = [];
      queued.forEach(sendAnalyticsEvent);
      sendAnalyticsEvent({ eventType: "visit", eventKey: createEventKey() });
      refreshLiveActivity();
      window.clearInterval(activityTimer);
      activityTimer = window.setInterval(() => {
        if (document.hidden) return;
        refreshLiveActivity();
      }, 8000);
    } catch {
      analyticsEnabled = false;
    }
  }

  function isOwnWishActive(latestName) {
    if (!ownWish) return false;
    if (Date.now() > ownWish.expiresAt) {
      ownWish = null;
      return false;
    }
    // 服务端最近一条仍是本人抽到的那支同名签时，才保持“你刚刚抽到了…”文案
    return latestName === ownWish.name;
  }

  async function refreshLiveActivity() {
    try {
      const response = await request("./api/activity", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      applyActivityCounts(data);
      const latest = data.recent?.[0];
      if (!latest?.fortuneName) return;
      if (isOwnWishActive(latest.fortuneName)) {
        showLiveWish(`你刚刚抽到了「${ownWish.name}」，再抽一支试试手气`);
        return;
      }
      showLiveWish(`刚刚有人抽到了「${latest.fortuneName}」`);
    } catch {
      // 网络抖动时保留上一次的好运接力数字，不清空已经展示过的内容。
    }
  }

  // 本人抽签成功后调用：记录 15 秒专属播报窗口，并立即更新首页 live-wish 文案。
  function noteOwnDraw(fortuneName) {
    if (!fortuneName) return;
    ownWish = { name: fortuneName, expiresAt: Date.now() + OWN_WISH_WINDOW_MS };
    showLiveWish(`你刚刚抽到了「${fortuneName}」，再抽一支试试手气`);
  }

  return {
    trackEvent,
    initAnalytics,
    refreshLiveActivity,
    noteOwnDraw,
    get enabled() {
      return analyticsEnabled;
    },
  };
}
