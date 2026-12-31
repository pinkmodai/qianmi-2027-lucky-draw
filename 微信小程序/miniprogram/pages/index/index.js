const { pickFortune, getFortune } = require("../../utils/fortune");

const STORAGE_KEY = "ssq_mp_state_v1";

Page({
  data: {
    drawing: false,
    showCollection: false,
    collectedItems: [],
    statusText: "点一下，开始抽签"
  },

  onLoad() {
    const saved = wx.getStorageSync(STORAGE_KEY);
    this.state = saved && typeof saved === "object"
      ? {
          cycleSeen: Array.isArray(saved.cycleSeen) ? saved.cycleSeen : [],
          collected: Array.isArray(saved.collected) ? saved.collected : [],
          lastId: saved.lastId || ""
        }
      : { cycleSeen: [], collected: [], lastId: "" };
    this.refreshCollection();
  },

  onShow() {
    this.refreshCollection();
    const app = getApp();
    if (app.globalData.autoDraw) {
      app.globalData.autoDraw = false;
      setTimeout(() => this.drawFortune(), 260);
    }
  },

  refreshCollection() {
    const collectedItems = this.state.collected
      .map((id) => getFortune(id))
      .filter(Boolean);
    this.setData({ collectedItems });
  },

  toggleCollection() {
    this.setData({ showCollection: !this.data.showCollection });
  },

  closeCollection() {
    this.setData({ showCollection: false });
  },

  noop() {},

  openFortune(event) {
    const id = event.currentTarget.dataset.id;
    const fortune = getFortune(id);
    const root = fortune.packageKey === "A" ? "/fortuneA/result/index" : "/fortuneB/result/index";
    this.setData({ showCollection: false });
    wx.navigateTo({ url: `${root}?id=${id}` });
  },

  drawFortune() {
    if (this.data.drawing) return;
    this.setData({
      drawing: true,
      showCollection: false,
      statusText: "签筒正在摇，好运马上来"
    });
    wx.vibrateShort({ type: "medium" });

    setTimeout(() => {
      const fortune = pickFortune(this.state);
      this.state.cycleSeen.push(fortune.id);
      if (!this.state.collected.includes(fortune.id)) {
        this.state.collected.push(fortune.id);
      }
      this.state.lastId = fortune.id;
      wx.setStorageSync(STORAGE_KEY, this.state);
      this.setData({
        drawing: false,
        statusText: "这支签已收好，可以保存或送给朋友"
      });
      this.refreshCollection();
      const root = fortune.packageKey === "A" ? "/fortuneA/result/index" : "/fortuneB/result/index";
      wx.navigateTo({ url: `${root}?id=${fortune.id}` });
    }, 1350);
  },

  onShareAppMessage() {
    return {
      title: "新年来抽一支上上签",
      path: "/pages/index/index",
      imageUrl: "/assets/fan/01.jpg"
    };
  },

  onShareTimeline() {
    return {
      title: "2027 羊年好运签盲盒，抽一支自己的新年好运签",
      query: ""
    };
  }
});
