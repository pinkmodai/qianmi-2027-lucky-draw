(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const elements = {
    status: $("#adminStatus"),
    statusText: $("#adminStatusText"),
    gate: $("#adminGate"),
    gateForm: $("#gateForm"),
    gateInput: $("#gateInput"),
    gateError: $("#gateError"),
    panel: $("#adminPanel"),
    displayDrawers: $("#displayDrawers"),
    displaySharers: $("#displaySharers"),
    displayDrawersBreak: $("#displayDrawersBreak"),
    displaySharersBreak: $("#displaySharersBreak"),
    baselineOffNote: $("#baselineOffNote"),
    realVisitors: $("#realVisitors"),
    todayVisitors: $("#todayVisitors"),
    realDrawers: $("#realDrawers"),
    realDraws: $("#realDraws"),
    todayDraws: $("#todayDraws"),
    realSharers: $("#realSharers"),
    realShareActions: $("#realShareActions"),
    todayShareActions: $("#todayShareActions"),
    repeatDrawers: $("#repeatDrawers"),
    returnRate: $("#returnRate"),
    realShareCues: $("#realShareCues"),
    dailyList: $("#dailyList"),
    eventFilter: $("#eventFilter"),
    eventsMore: $("#eventsMore"),
    exportCsvButton: $("#exportCsvButton"),
    exportJsonButton: $("#exportJsonButton"),
    backupButton: $("#backupButton"),
    dataFeedback: $("#dataFeedback"),
    baselineForm: $("#baselineForm"),
    drawBaseInput: $("#drawBaseInput"),
    shareBaseInput: $("#shareBaseInput"),
    baselineEnabledInput: $("#baselineEnabledInput"),
    baselineFeedback: $("#baselineFeedback"),
    eventList: $("#eventList"),
    eventEmpty: $("#eventEmpty"),
    wishList: $("#wishList"),
    wishEmpty: $("#wishEmpty"),
    resetButton: $("#resetButton"),
    resetFeedback: $("#resetFeedback"),
    passcodeForm: $("#passcodeForm"),
    passcodeInput: $("#passcodeInput"),
    passcodeSubmit: $("#passcodeSubmit"),
    passcodeFeedback: $("#passcodeFeedback"),
  };

  const TYPE_LABELS = { visit: "访问", draw: "抽签", share: "分享", copy: "复制", share_cue: "意向" };
  const CHANNEL_LABELS = {
    native: "系统分享",
    download: "保存图片",
    card: "生成好运签",
    copy: "复制祝福",
    wechat_save: "微信保存",
    wechat_share: "微信转发",
  };

  const urlParams = new URLSearchParams(location.search);
  const urlToken = urlParams.get("token");
  if (urlToken) sessionStorage.setItem("ssq_admin_token", urlToken);
  let adminToken = urlToken || sessionStorage.getItem("ssq_admin_token") || "";
  let baselineFilled = false;
  let envLocked = false;
  let eventItems = [];
  let eventsNextBefore = null;
  let eventsLoading = false;
  let eventsLoaded = false;
  let polling = false;

  function formatNumber(value) {
    return new Intl.NumberFormat("zh-CN").format(Number(value) || 0);
  }

  function relativeTime(timestamp) {
    const seconds = Math.max(0, Math.round((Date.now() - Number(timestamp)) / 1000));
    if (seconds < 10) return "刚刚";
    if (seconds < 60) return `${seconds} 秒前`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} 分钟前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} 小时前`;
    return `${Math.floor(hours / 24)} 天前`;
  }

  async function apiFetch(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (adminToken) headers["x-admin-token"] = adminToken;
    if (options.body) headers["content-type"] = "application/json";
    return fetch(path, { ...options, headers, cache: "no-store" });
  }

  function showGate(message = "") {
    elements.gate.hidden = false;
    elements.panel.hidden = true;
    elements.gateError.textContent = message;
    elements.status.classList.add("is-error");
    elements.statusText.textContent = "需要口令";
  }

  function describeEvent(event) {
    if (event.type === "draw") return `抽到「${event.fortuneName || "好运签"}」`;
    if (event.type === "share") {
      return `分享好运签 · ${CHANNEL_LABELS[event.channel] || event.channel || "分享"}`;
    }
    if (event.type === "share_cue") {
      return `分享意向 · ${CHANNEL_LABELS[event.channel] || event.channel || "微信内点击"}`;
    }
    if (event.type === "copy") return "复制祝福语";
    return "打开页面";
  }

  function buildEventItem(event) {
    const item = document.createElement("li");
    item.className = "event-item";

    const badge = document.createElement("span");
    badge.className = `event-type type-${event.type}`;
    badge.textContent = TYPE_LABELS[event.type] || event.type;

    const copy = document.createElement("div");
    copy.className = "event-copy";
    const title = document.createElement("strong");
    title.textContent = describeEvent(event);
    const meta = document.createElement("small");
    meta.textContent = event.client ? `访客 ${event.client}` : "匿名访客";
    copy.append(title, meta);

    const time = document.createElement("time");
    time.textContent = relativeTime(event.at);

    item.append(badge, copy, time);
    return item;
  }

  function renderEvents() {
    elements.eventEmpty.hidden = eventItems.length > 0;
    elements.eventList.hidden = eventItems.length === 0;
    elements.eventsMore.hidden = !eventsNextBefore;
  }

  async function loadEvents(reset = false) {
    if (eventsLoading) return;
    eventsLoading = true;
    if (reset) {
      eventItems = [];
      eventsNextBefore = null;
    }
    try {
      const params = new URLSearchParams({ limit: "15" });
      if (elements.eventFilter.value) params.set("type", elements.eventFilter.value);
      if (!reset && eventsNextBefore) params.set("before", String(eventsNextBefore));
      const response = await apiFetch(`./api/admin/events?${params.toString()}`);
      if (response.status === 401) {
        showGate("口令已失效，请重新输入");
        return;
      }
      if (response.status === 429) {
        showGate("尝试次数过多，请 1 分钟后再试");
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const rows = data.items || [];
      const fragment = document.createDocumentFragment();
      rows.forEach((event) => fragment.append(buildEventItem(event)));
      if (reset) elements.eventList.replaceChildren(fragment);
      else elements.eventList.append(fragment);
      eventItems = eventItems.concat(rows);
      eventsNextBefore = data.nextBefore || null;
      renderEvents();
    } catch (error) {
      console.error(error);
    } finally {
      eventsLoading = false;
    }
  }

  function renderDaily(rows) {
    elements.dailyList.replaceChildren();
    const fragment = document.createDocumentFragment();
    rows.forEach((row) => {
      const item = document.createElement("div");
      item.className = "daily-row";
      const day = document.createElement("span");
      day.className = "daily-day";
      day.textContent = row.day.slice(5);
      const metrics = document.createElement("span");
      metrics.className = "daily-metrics";
      metrics.textContent = `抽签 ${formatNumber(row.draw)} · 分享 ${formatNumber(row.share + row.copy)} · 意向 ${formatNumber(row.share_cue)}`;
      item.append(day, metrics);
      fragment.append(item);
    });
    elements.dailyList.append(fragment);
  }

  function renderWishes(rows) {
    elements.wishList.replaceChildren();
    elements.wishEmpty.hidden = rows.length > 0;
    elements.wishList.hidden = rows.length === 0;
    if (rows.length === 0) return;
    const max = Math.max(...rows.map((row) => Number(row.count)), 1);
    const fragment = document.createDocumentFragment();
    rows.forEach((row, index) => {
      const item = document.createElement("div");
      item.className = "wish-row";

      const name = document.createElement("span");
      name.className = "wish-name";
      name.textContent = `${String(index + 1).padStart(2, "0")} · ${row.fortune_name}`;

      const count = document.createElement("strong");
      count.className = "wish-count";
      count.textContent = formatNumber(row.count);

      const track = document.createElement("span");
      track.className = "wish-track";
      const bar = document.createElement("i");
      bar.style.width = `${Math.max(8, (Number(row.count) / max) * 100)}%`;
      track.append(bar);

      item.append(name, count, track);
      fragment.append(item);
    });
    elements.wishList.append(fragment);
  }

  function render(data) {
    const { display, baseline, real } = data;
    envLocked = Boolean(data.envAdminLocked);

    elements.displayDrawers.textContent = formatNumber(display.drawers);
    elements.displaySharers.textContent = formatNumber(display.sharers);
    elements.displayDrawersBreak.textContent = baseline.baselineEnabled
      ? `起始 ${formatNumber(baseline.drawBase)} + 真实 ${formatNumber(real.drawers)}`
      : `起始已关闭 · 仅真实 ${formatNumber(real.drawers)}`;
    elements.displaySharersBreak.textContent = baseline.baselineEnabled
      ? `起始 ${formatNumber(baseline.shareBase)} + 真实 ${formatNumber(real.sharers)}`
      : `起始已关闭 · 仅真实 ${formatNumber(real.sharers)}`;
    elements.baselineOffNote.hidden = baseline.baselineEnabled;

    elements.realVisitors.textContent = formatNumber(real.visitors);
    elements.todayVisitors.textContent = formatNumber(real.todayVisitors);
    elements.realDrawers.textContent = formatNumber(real.drawers);
    elements.realDraws.textContent = formatNumber(real.draws);
    elements.todayDraws.textContent = formatNumber(real.todayDraws);
    elements.realSharers.textContent = formatNumber(real.sharers);
    elements.realShareActions.textContent = formatNumber(real.shareActions);
    elements.todayShareActions.textContent = formatNumber(real.todayShareActions);
    elements.repeatDrawers.textContent = formatNumber(real.repeatDrawers);
    const repeatRate = real.visitors > 0 ? Math.round((real.repeatDrawers / real.visitors) * 100) : 0;
    elements.returnRate.textContent = `占访客 ${repeatRate}%`;
    elements.realShareCues.textContent = formatNumber(real.shareCues);

    if (!baselineFilled) {
      elements.drawBaseInput.value = String(baseline.drawBase);
      elements.shareBaseInput.value = String(baseline.shareBase);
      elements.baselineEnabledInput.checked = baseline.baselineEnabled;
      baselineFilled = true;
    }

    if (envLocked) {
      elements.passcodeInput.disabled = true;
      elements.passcodeInput.placeholder = "当前由环境变量 SSQ_ADMIN_TOKEN 控制";
      elements.passcodeSubmit.disabled = true;
      elements.passcodeFeedback.textContent = "当前部署通过环境变量 SSQ_ADMIN_TOKEN 设置口令。";
    }

    renderDaily(data.daily || []);
    renderWishes(data.distribution || []);
  }

  async function loadStats() {
    if (polling) return;
    polling = true;
    try {
      const response = await apiFetch("./api/admin/overview");
      if (response.status === 401) {
        showGate(adminToken ? "口令不正确，请重新输入" : "");
        return;
      }
      if (response.status === 429) {
        showGate("尝试次数过多，请 1 分钟后再试");
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      render(data);
      elements.gate.hidden = true;
      elements.panel.hidden = false;
      elements.status.classList.remove("is-error");
      elements.statusText.textContent = `已更新 ${new Date(data.generatedAt).toLocaleTimeString("zh-CN", { hour12: false })}`;
      if (!eventsLoaded) {
        eventsLoaded = true;
        loadEvents(true);
      }
    } catch (error) {
      console.error(error);
      elements.status.classList.add("is-error");
      elements.statusText.textContent = "暂时没连上";
    } finally {
      polling = false;
    }
  }

  elements.gateForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = elements.gateInput.value.trim();
    if (!value) return;
    adminToken = value;
    sessionStorage.setItem("ssq_admin_token", value);
    elements.gateError.textContent = "";
    baselineFilled = false;
    await loadStats();
    if (!elements.panel.hidden) elements.gateInput.value = "";
  });

  elements.baselineForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const drawBase = Number(elements.drawBaseInput.value);
    const shareBase = Number(elements.shareBaseInput.value);
    if (!Number.isInteger(drawBase) || drawBase < 0 || !Number.isInteger(shareBase) || shareBase < 0) {
      elements.baselineFeedback.textContent = "请输入不小于 0 的整数";
      elements.baselineFeedback.classList.add("is-error");
      return;
    }
    elements.baselineFeedback.textContent = "保存中…";
    elements.baselineFeedback.classList.remove("is-error");
    try {
      const response = await apiFetch("./api/admin/settings", {
        method: "POST",
        body: JSON.stringify({
          drawBase,
          shareBase,
          baselineEnabled: elements.baselineEnabledInput.checked,
        }),
      });
      if (response.status === 401) {
        showGate("口令已失效，请重新输入");
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      baselineFilled = false;
      elements.baselineFeedback.textContent = "已保存，首页展示数字已同步更新";
      await loadStats();
    } catch (error) {
      console.error(error);
      elements.baselineFeedback.textContent = "保存失败，请稍后再试";
      elements.baselineFeedback.classList.add("is-error");
    }
  });

  elements.resetButton.addEventListener("click", async () => {
    const confirmed = window.confirm(
      "确定清空所有真实点击数据吗？\n访客、抽签、分享、复制记录都会被删除，起始数据保留，页面展示数字会回到起始值。",
    );
    if (!confirmed) return;
    elements.resetFeedback.textContent = "正在清空…";
    elements.resetFeedback.classList.remove("is-error");
    try {
      const response = await apiFetch("./api/admin/reset", {
        method: "POST",
        body: JSON.stringify({ confirm: true }),
      });
      if (response.status === 401) {
        showGate("口令已失效，请重新输入");
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      baselineFilled = false;
      elements.resetFeedback.textContent = "真实点击数据已清空";
      await loadStats();
      await loadEvents(true);
    } catch (error) {
      console.error(error);
      elements.resetFeedback.textContent = "清空失败，请稍后再试";
      elements.resetFeedback.classList.add("is-error");
    }
  });

  elements.passcodeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (envLocked) return;
    const passcode = elements.passcodeInput.value.trim();
    if (!/^[a-zA-Z0-9_-]{4,32}$/.test(passcode)) {
      elements.passcodeFeedback.textContent = "口令需为 4-32 位字母、数字、下划线或短横线";
      elements.passcodeFeedback.classList.add("is-error");
      return;
    }
    elements.passcodeFeedback.classList.remove("is-error");
    try {
      const response = await apiFetch("./api/admin/passcode", {
        method: "POST",
        body: JSON.stringify({ passcode }),
      });
      if (response.status === 401) {
        showGate("口令已失效，请重新输入");
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      elements.passcodeInput.value = "";
      if (result.envOverride) {
        elements.passcodeFeedback.textContent = "已保存，但当前环境变量 SSQ_ADMIN_TOKEN 优先，登录口令仍以环境变量为准。";
      } else {
        adminToken = passcode;
        sessionStorage.setItem("ssq_admin_token", passcode);
        elements.passcodeFeedback.textContent = "管理口令已更新，下次进入请使用新口令。";
      }
    } catch (error) {
      console.error(error);
      elements.passcodeFeedback.textContent = "更新失败，请稍后再试";
      elements.passcodeFeedback.classList.add("is-error");
    }
  });

  elements.eventFilter.addEventListener("change", () => loadEvents(true));

  elements.eventsMore.addEventListener("click", () => loadEvents(false));

  async function downloadExport(format) {
    elements.dataFeedback.classList.remove("is-error");
    elements.dataFeedback.textContent = "正在导出…";
    try {
      const response = await apiFetch(`./api/admin/export?format=${format}`);
      if (response.status === 401) {
        showGate("口令已失效，请重新输入");
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") || "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const fileName =
        response.headers.get("x-export-filename") ||
        (match ? match[1] : `ssq-events-${new Date().toISOString().slice(0, 10)}.${format}`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      elements.dataFeedback.textContent = `已导出 ${fileName}`;
    } catch (error) {
      console.error(error);
      elements.dataFeedback.textContent = "导出失败，请稍后再试";
      elements.dataFeedback.classList.add("is-error");
    }
  }

  elements.exportCsvButton.addEventListener("click", () => downloadExport("csv"));
  elements.exportJsonButton.addEventListener("click", () => downloadExport("json"));

  elements.backupButton.addEventListener("click", async () => {
    elements.dataFeedback.classList.remove("is-error");
    elements.dataFeedback.textContent = "正在备份…";
    try {
      const response = await apiFetch("./api/admin/backup", { method: "POST" });
      if (response.status === 401) {
        showGate("口令已失效，请重新输入");
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      elements.dataFeedback.textContent = `已备份：${result.file}（${Math.max(1, Math.round(result.bytes / 1024))} KB）`;
    } catch (error) {
      console.error(error);
      elements.dataFeedback.textContent = "备份失败，请稍后再试";
      elements.dataFeedback.classList.add("is-error");
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") loadStats();
  });

  loadStats();
  window.setInterval(() => {
    if (document.hidden) return;
    if (elements.gate.hidden === false && elements.panel.hidden === true) return;
    loadStats();
  }, 4000);
})();
