(() => {
  "use strict";

  const canvas = document.querySelector("#posterCanvas");
  const context = canvas.getContext("2d");
  const urlInput = document.querySelector("#posterTargetUrl");
  const warning = document.querySelector("#posterWarning");
  const updateButton = document.querySelector("#updatePoster");
  const downloadButton = document.querySelector("#downloadPoster");
  const status = document.querySelector("#posterStatus");
  const width = 1080;
  const height = 1440;

  function cleanUrl(value) {
    try {
      const url = new URL(value);
      url.hash = "";
      return url.href;
    } catch {
      return "";
    }
  }

  function isLocalOnly(url) {
    const host = new URL(url).hostname;
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.startsWith("192.168.") ||
      host.startsWith("10.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    );
  }

  function loadImage(source) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`图片加载失败：${source}`));
      image.src = source;
    });
  }

  function roundedRect(x, y, w, h, r) {
    context.beginPath();
    context.roundRect(x, y, w, h, r);
  }

  function makeQrDataUrl(targetUrl) {
    const qr = window.qrcode(0, "M");
    qr.addData(targetUrl);
    qr.make();
    return qr.createDataURL(9, 2);
  }

  async function drawRotatedCard(image, centerX, centerY, cardWidth, rotate, brightness) {
    const cardHeight = cardWidth * (1535 / 864);
    context.save();
    context.translate(centerX, centerY);
    context.rotate((rotate * Math.PI) / 180);
    context.shadowColor = "rgba(24, 0, 3, .46)";
    context.shadowBlur = 28;
    context.shadowOffsetY = 18;
    roundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 18);
    context.fillStyle = "#741017";
    context.fill();
    context.shadowColor = "transparent";
    context.save();
    roundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 18);
    context.clip();
    context.filter = `brightness(${brightness}) saturate(.92)`;
    context.drawImage(image, -cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight);
    context.restore();
    context.lineWidth = 3;
    context.strokeStyle = "rgba(255, 225, 158, .72)";
    roundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 18);
    context.stroke();
    context.restore();
  }

  function drawBackground() {
    const background = context.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, "#7b1118");
    background.addColorStop(0.48, "#520910");
    background.addColorStop(1, "#260307");
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    const glow = context.createRadialGradient(780, 460, 20, 780, 460, 560);
    glow.addColorStop(0, "rgba(255, 197, 96, .26)");
    glow.addColorStop(1, "rgba(255, 197, 96, 0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    context.fillStyle = "rgba(255, 234, 185, .1)";
    for (let y = 20; y < height; y += 38) {
      for (let x = 20 + ((y / 38) % 2) * 19; x < width; x += 38) {
        context.beginPath();
        context.arc(x, y, 1.25, 0, Math.PI * 2);
        context.fill();
      }
    }

    context.strokeStyle = "rgba(247, 205, 120, .46)";
    context.lineWidth = 2;
    roundedRect(30, 30, width - 60, height - 60, 34);
    context.stroke();
    context.strokeStyle = "rgba(247, 205, 120, .15)";
    roundedRect(45, 45, width - 90, height - 90, 25);
    context.stroke();
  }

  async function drawPoster(targetUrl) {
    await Promise.all([
      document.fonts.load('100px "Ma Shan Zheng"', "新年来抽签抽支上上签"),
      document.fonts.load('30px "Smiley Sans"', "2027 羊年好运签盲盒"),
    ]);

    const [logo, cardOne, cardTwo, cardThree, qrImage] = await Promise.all([
      loadImage("./assets/brand/qianmi-horizontal.png"),
      loadImage("./assets/fortune-final/01.jpg"),
      loadImage("./assets/fortune-final/08.jpg"),
      loadImage("./assets/fortune-final/16.jpg"),
      loadImage(makeQrDataUrl(targetUrl)),
    ]);

    drawBackground();

    context.drawImage(logo, 66, 52, 258, 58);
    context.fillStyle = "rgba(255, 240, 208, .72)";
    context.font = '24px "Microsoft YaHei", sans-serif';
    context.textAlign = "left";
    context.fillText("钱米 AI 课堂 · 好运签活动", 342, 89);

    context.fillStyle = "#f4ce7c";
    context.font = '34px "Smiley Sans", "Microsoft YaHei", sans-serif';
    context.fillText("2027 羊年好运签盲盒", 76, 190);

    const titleGradient = context.createLinearGradient(70, 230, 70, 500);
    titleGradient.addColorStop(0, "#fff8df");
    titleGradient.addColorStop(0.58, "#ffd475");
    titleGradient.addColorStop(1, "#d99537");
    context.fillStyle = titleGradient;
    context.font = '400 116px "Ma Shan Zheng", "STKaiti", serif';
    context.fillText("新年来抽签", 70, 332);
    context.fillText("抽支上上签", 70, 470);

    context.fillStyle = "rgba(255, 243, 215, .78)";
    context.font = '30px "Microsoft YaHei", sans-serif';
    context.fillText("微信扫码，抽一支属于你的好运签", 78, 548);
    context.fillText("保存图片，也可以送给朋友", 78, 594);

    await drawRotatedCard(cardThree, 870, 390, 210, 12, 0.78);
    await drawRotatedCard(cardTwo, 775, 405, 220, -9, 0.82);
    await drawRotatedCard(cardOne, 820, 460, 250, 3, 0.96);

    context.save();
    context.shadowColor = "rgba(25, 0, 3, .36)";
    context.shadowBlur = 30;
    context.shadowOffsetY = 14;
    roundedRect(700, 1000, 300, 300, 28);
    context.fillStyle = "#fff9eb";
    context.fill();
    context.restore();
    context.drawImage(qrImage, 724, 1024, 252, 252);

    context.textAlign = "center";
    context.fillStyle = "#f4cf7c";
    context.font = '700 23px "Microsoft YaHei", sans-serif';
    context.fillText("微信扫码 · 立即抽签", 850, 1342);

    context.textAlign = "left";
    context.fillStyle = "#f6cf7c";
    context.font = '28px "Smiley Sans", "Microsoft YaHei", sans-serif';
    context.fillText("保存好运签 · 分享给朋友", 72, 1088);
    context.fillStyle = "rgba(255, 243, 217, .7)";
    context.font = '26px "Microsoft YaHei", sans-serif';
    context.fillText("财运 · 健康 · 学业 · 事业 · 家庭", 72, 1144);
    context.fillText("人缘 · 好运 · 出行 · 开心 · 创意", 72, 1190);
    context.fillStyle = "rgba(255, 239, 205, .44)";
    context.font = '22px "Microsoft YaHei", sans-serif';
    context.fillText("抽到后可以保存图片，也能送给朋友继续抽", 72, 1260);
  }

  async function updatePoster() {
    const targetUrl = cleanUrl(urlInput.value);
    if (!targetUrl) {
      warning.hidden = false;
      warning.textContent = "请输入有效的公开网址，例如 https://example.com/";
      status.textContent = "二维码未更新";
      return;
    }
    warning.hidden = !isLocalOnly(targetUrl);
    if (!warning.hidden) {
      warning.textContent = "当前是本地或局域网地址，只适合测试。正式投放前请填写公网 HTTPS 地址。";
    }
    status.textContent = "正在生成海报…";
    try {
      await drawPoster(targetUrl);
      status.textContent = "海报和二维码已更新";
    } catch (error) {
      console.error(error);
      status.textContent = "海报生成失败，请刷新后重试";
    }
  }

  function downloadPoster() {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "2027羊年好运签_活动海报.png";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      status.textContent = "活动海报已下载";
    }, "image/png");
  }

  const initialUrl = new URL("./", window.location.href);
  const posterSearch = new URLSearchParams(window.location.search);
  const posterParams = new URLSearchParams();
  for (const key of ["sharecode", "v"]) {
    const value = posterSearch.get(key);
    if (value) posterParams.set(key, value);
  }
  initialUrl.search = posterParams.toString() ? `?${posterParams.toString()}` : "";
  initialUrl.hash = "";
  urlInput.value = initialUrl.href;
  updateButton.addEventListener("click", updatePoster);
  downloadButton.addEventListener("click", downloadPoster);
  updatePoster();
})();
