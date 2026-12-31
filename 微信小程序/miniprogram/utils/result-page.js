const { getFortune } = require("./fortune");

function createResultPage() {
  return {
    data: {
      fortune: null,
      sceneNamesText: ""
    },

    onLoad(options) {
      const fortune = getFortune(options.id || "01");
      this.setData({
        fortune,
        sceneNamesText: fortune.sceneNames.join(" · ")
      });
      wx.setNavigationBarTitle({ title: `${fortune.collection} · ${fortune.name}` });
    },

    saveImage() {
      const filePath = this.data.fortune.image;
      wx.getImageInfo({
        src: filePath,
        success: (imageInfo) => {
          wx.saveImageToPhotosAlbum({
            filePath: imageInfo.path,
            success: () => {
              wx.showToast({ title: "好运签已保存", icon: "success" });
            },
            fail: (error) => {
              const message = error.errMsg || "";
              if (message.includes("auth deny") || message.includes("auth denied")) {
                wx.showModal({
                  title: "需要相册权限",
                  content: "请允许保存图片到相册。",
                  confirmText: "去设置",
                  success: (result) => {
                    if (result.confirm) wx.openSetting();
                  }
                });
              } else {
                wx.showToast({ title: "保存失败，请重试", icon: "none" });
              }
            }
          });
        },
        fail: () => wx.showToast({ title: "图片加载失败", icon: "none" })
      });
    },

    copyBlessing() {
      const fortune = this.data.fortune;
      const text = `新年好。\n我抽到一支 2027 羊年「${fortune.collection} · ${fortune.tier}」——${fortune.name}。\n${fortune.message}\n也把这份好运送给你，点这里也能抽一支。`;
      wx.setClipboardData({
        data: text,
        success: () => wx.showToast({ title: "祝福语已复制", icon: "success" })
      });
    },

    drawAgain() {
      getApp().globalData.autoDraw = true;
      wx.navigateBack({
        delta: 1,
        fail: () => wx.reLaunch({ url: "/pages/index/index" })
      });
    },

    onShareAppMessage() {
      const fortune = this.data.fortune;
      return {
        title: `我抽到「${fortune.name}」新年好运签，也来抽一支`,
        path: "/pages/index/index?from=share",
        imageUrl: "/assets/fan/01.jpg"
      };
    },

    onShareTimeline() {
      const fortune = this.data.fortune;
      return {
        title: `2027 羊年 ${fortune.collection} · ${fortune.name}`,
        query: `id=${fortune.id}`,
        imageUrl: fortune.image
      };
    }
  };
}

module.exports = { createResultPage };
