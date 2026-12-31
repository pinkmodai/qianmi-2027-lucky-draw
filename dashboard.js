(() => {
  "use strict";

  const elements = {
    liveState: document.querySelector("#liveState"),
    liveStateText: document.querySelector("#liveStateText"),
    totalVisitors: document.querySelector("#totalVisitors"),
    todayVisitors: document.querySelector("#todayVisitors"),
    totalDraws: document.querySelector("#totalDraws"),
    todayDraws: document.querySelector("#todayDraws"),
    shareActions: document.querySelector("#shareActions"),
    repeatDrawers: document.querySelector("#repeatDrawers"),
    returnRate: document.querySelector("#returnRate"),
    wishList: document.querySelector("#wishList"),
    wishEmpty: document.querySelector("#wishEmpty"),
    liveList: document.querySelector("#liveList"),
    liveEmpty: document.querySelector("#liveEmpty"),
    updatedAt: document.querySelector("#updatedAt"),
  };

  const urlToken = new URLSearchParams(location.search).get("token");
  if (urlToken) sessionStorage.setItem("ssq_admin_token", urlToken);
  let adminToken = urlToken || sessionStorage.getItem("ssq_admin_token") || "";
  let polling = false;

  function formatNumber(value) {
    return new Intl.NumberFormat("zh-CN").format(Number(value || 0));
  }

  function setMetric(element, value) {
    const numeric = Number(value || 0);
    element.textContent = formatNumber(numeric);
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

  function renderDistribution(rows) {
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

  function renderRecent(rows) {
    elements.liveList.replaceChildren();
    elements.liveEmpty.hidden = rows.length > 0;
    elements.liveList.hidden = rows.length === 0;
    if (rows.length === 0) return;
    const fragment = document.createDocumentFragment();
    rows.slice(0, 6).forEach((row) => {
      const item = document.createElement("li");
      item.className = "live-item";

      const seal = document.createElement("span");
      seal.textContent = "福";

      const copy = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = `有人抽到了「${row.fortuneName}」`;
      const detail = document.createElement("small");
      detail.textContent = "这里只记录签文和时间";
      copy.append(title, detail);

      const time = document.createElement("time");
      time.textContent = relativeTime(row.at);
      item.append(seal, copy, time);
      fragment.append(item);
    });
    elements.liveList.append(fragment);
  }

  function render(data) {
    setMetric(elements.totalVisitors, data.totalVisitors);
    setMetric(elements.todayVisitors, data.todayVisitors);
    setMetric(elements.totalDraws, data.totalDraws);
    setMetric(elements.todayDraws, data.todayDraws);
    setMetric(elements.shareActions, data.shareActions);
    setMetric(elements.repeatDrawers, data.repeatDrawers);
    const repeatRate =
      data.totalVisitors > 0 ? Math.round((data.repeatDrawers / data.totalVisitors) * 100) : 0;
    elements.returnRate.textContent = `再次抽签占比 ${repeatRate}%`;
    renderDistribution(data.distribution || []);
    renderRecent(data.recent || []);
    elements.updatedAt.textContent = `更新于 ${new Date(data.generatedAt).toLocaleTimeString("zh-CN", { hour12: false })}`;
  }

  async function requestStats() {
    const headers = adminToken ? { "x-admin-token": adminToken } : {};
    const response = await fetch("./api/stats", { headers, cache: "no-store" });
    if (response.status === 401) {
      const entered = window.prompt("请输入大屏查看口令");
      if (!entered) throw new Error("没有输入查看口令");
      adminToken = entered;
      sessionStorage.setItem("ssq_admin_token", adminToken);
      return requestStats();
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  async function refresh() {
    if (polling) return;
    polling = true;
    try {
      const data = await requestStats();
      render(data);
      elements.liveState.classList.remove("is-error");
      elements.liveStateText.textContent = "正在更新";
    } catch (error) {
      console.error(error);
      elements.liveState.classList.add("is-error");
      elements.liveStateText.textContent = "暂时没连上";
    } finally {
      polling = false;
    }
  }

  refresh();
  window.setInterval(refresh, 3000);
})();
