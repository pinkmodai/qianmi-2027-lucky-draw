// 分享物料：二维码 dataURL、Canvas 成品分享卡绘制、文字换行与祝福文案。
// 不直接读写 app 状态：所需的签文、场景、画布与地址均由调用方传入。

export function buildQrDataUrl(shareUrl) {
  if (typeof window.qrcode !== "function") return "";
  const qr = window.qrcode(0, "M");
  qr.addData(shareUrl);
  qr.make();
  return qr.createDataURL(7, 2);
}

export function buildBlessingText({ fortune, sceneInfo, shareUrl }) {
  if (!fortune) return "";
  return `新年好。\n我抽到一支 2027 羊年「${sceneInfo.name} · ${fortune.tier}」——${fortune.name}。\n${fortune.message}\n也把这份好运送给你，点这里也能抽一支：${shareUrl}`;
}

export function wrapCanvasText(context, text, maxWidth, maxLines) {
  const lines = [];
  let line = "";
  for (const character of text) {
    const testLine = line + character;
    if (context.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = character;
      if (lines.length === maxLines) break;
    } else {
      line = testLine;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.join("").length < text.length && lines.length) {
    let finalLine = lines.at(-1);
    while (finalLine.length > 1 && context.measureText(`${finalLine}…`).width > maxWidth) {
      finalLine = finalLine.slice(0, -1);
    }
    lines[lines.length - 1] = `${finalLine}…`;
  }
  return lines;
}

export function loadCanvasImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("签文图片加载失败"));
    image.src = source;
  });
}

export async function createShareCardBlob({ canvas, fortune, sceneInfo, qrDataUrl }) {
  if (!fortune) throw new Error("还没有抽签结果");
  await document.fonts?.load('42px "Ma Shan Zheng"', "这支好运签，也送给你").catch(() => {});
  const [sourceImage, logoImage, qrImage] = await Promise.all([
    loadCanvasImage(fortune.image),
    loadCanvasImage("./assets/brand/qianmi-horizontal.png"),
    qrDataUrl ? loadCanvasImage(qrDataUrl) : Promise.resolve(null),
  ]);
  const width = 864;
  const imageHeight = Math.round((sourceImage.naturalHeight / sourceImage.naturalWidth) * width);
  const footerHeight = 286;
  const height = imageHeight + footerHeight;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.drawImage(sourceImage, 0, 0, width, imageHeight);

  const gradient = context.createLinearGradient(0, imageHeight, width, height);
  gradient.addColorStop(0, "#ac1920");
  gradient.addColorStop(0.56, "#851017");
  gradient.addColorStop(1, "#5e090f");
  context.fillStyle = gradient;
  context.fillRect(0, imageHeight, width, footerHeight);

  context.fillStyle = "#efc269";
  context.fillRect(48, imageHeight + 18, width - 96, 2);
  context.drawImage(logoImage, 48, imageHeight + 34, 160, 36);
  context.textAlign = "left";
  context.textBaseline = "middle";

  const headline = "这支好运签，也送给你";
  const subline = `2027 · 羊年 ${sceneInfo.name}「${fortune.name}」`;

  context.fillStyle = "#f7cf78";
  context.font = '700 20px "Microsoft YaHei", "PingFang SC", sans-serif';
  context.fillText("2 0 2 7  ·  羊 年 好 运 签", 48, imageHeight + 98);

  context.fillStyle = "#fff8df";
  context.font = '400 44px "Ma Shan Zheng", "STKaiti", "KaiTi", "Microsoft YaHei", serif';
  const headlineLines = wrapCanvasText(context, headline, 620, 2);
  const headlineStart = imageHeight + 151;
  headlineLines.forEach((line, index) => {
    context.fillText(line, 48, headlineStart + index * 50);
  });

  context.fillStyle = "rgba(255, 242, 211, .8)";
  context.font = '500 22px "Microsoft YaHei", "PingFang SC", sans-serif';
  const sublines = wrapCanvasText(context, subline, 620, 1);
  context.fillText(sublines[0] || "", 48, imageHeight + 251);

  if (qrImage) {
    const qrX = 706;
    const qrY = imageHeight + 44;
    context.fillStyle = "#fff9ea";
    context.fillRect(qrX, qrY, 112, 112);
    context.drawImage(qrImage, qrX + 6, qrY + 6, 100, 100);
    context.fillStyle = "rgba(255, 242, 211, .72)";
    context.font = '600 17px "Microsoft YaHei", "PingFang SC", sans-serif';
    context.textAlign = "center";
    context.fillText("扫码也来抽一支", qrX + 56, qrY + 136);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("好运签图片没生成出来"));
    }, "image/jpeg", 0.93);
  });
}
