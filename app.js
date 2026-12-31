// 入口模块：只负责状态装配、DOM 事件绑定与流程编排。
// 数据（shared/fortunes.js）、场景（src/scenes.js）、统计（src/analytics.js）、
// 声音（src/audio.js）、分享物料（src/share-card.js）与工具（src/utils.js）分别拆在独立模块中。
import { FORTUNES as FORTUNE_DATA } from "./shared/fortunes.js";
import { getSceneInfo } from "./src/scenes.js";
import { createAnalytics } from "./src/analytics.js";
import { createAudio } from "./src/audio.js";
import { buildBlessingText, buildQrDataUrl, createShareCardBlob } from "./src/share-card.js";
import {
  buildShareUrl,
  canUseNativeFileShare,
  copyText,
  downloadBlob,
  isMobileViewport,
  isWeChatBrowser,
  recordShareSent,
  safeFilename,
} from "./src/utils.js";

const FORTUNES = FORTUNE_DATA.map((item) => ({
  ...item,
  image: `./assets/fortune-final/${item.id}.jpg`,
  thumb: `./assets/fortune-thumb/${item.id}.webp`,
}));

const STORAGE_KEY = "ssq_blindbox_state_v1";
const validIds = new Set(FORTUNES.map((item) => item.id));
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const mobileActionsQuery = window.matchMedia("(max-width: 620px)");

const elements = {
  soundToggle: document.querySelector("#soundToggle"),
  openCollection: document.querySelector("#openCollection"),
  collectionCount: document.querySelector("#collectionCount"),
  fortuneMachine: document.querySelector("#fortuneMachine"),
  drawButton: document.querySelector("#drawButton"),
  drawButtonMain: document.querySelector(".draw-btn-main"),
  drawStatus: document.querySelector("#drawStatus"),
  resultLayer: document.querySelector("#resultLayer"),
  closeResult: document.querySelector("#closeResult"),
  resultImage: document.querySelector("#resultImage"),
  resultCollectionName: document.querySelector("#resultCollectionName"),
  resultTier: document.querySelector("#resultTier"),
  resultCategory: document.querySelector("#resultCategory"),
  resultScene: document.querySelector("#resultScene"),
  resultSceneNames: document.querySelector("#resultSceneNames"),
  resultBlessingTitle: document.querySelector("#resultBlessingTitle"),
  resultMessage: document.querySelector("#resultMessage"),
  resultActions: document.querySelector(".result-actions"),
  posterPersonal: document.querySelector("#posterPersonal"),
  shareCardButton: document.querySelector("#shareCardButton"),
  shareCardLabel: document.querySelector("#shareCardLabel"),
  copyBlessingButton: document.querySelector("#copyBlessingButton"),
  actionFeedback: document.querySelector("#actionFeedback"),
  shareQr: document.querySelector("#shareQr"),
  luckRelay: document.querySelector("#luckRelay"),
  luckRelayMainCount: document.querySelector("#luckRelayMainCount"),
  luckRelayMainZero: document.querySelector("#luckRelayMainZero"),
  luckRelaySubCount: document.querySelector("#luckRelaySubCount"),
  luckRelaySubZero: document.querySelector("#luckRelaySubZero"),
  luckRelayPeople: document.querySelector("#luckRelayPeople"),
  luckRelayShares: document.querySelector("#luckRelayShares"),
  liveWish: document.querySelector("#liveWish"),
  liveWishText: document.querySelector("#liveWishText"),
  drawAgainButton: document.querySelector("#drawAgainButton"),
  collectionLayer: document.querySelector("#collectionLayer"),
  closeCollection: document.querySelector("#closeCollection"),
  closeCollectionBackdrop: document.querySelector("#closeCollectionBackdrop"),
  collectionGrid: document.querySelector("#collectionGrid"),
  imageSheet: document.querySelector("#imageSheet"),
  closeImageSheet: document.querySelector("#closeImageSheet"),
  sharePreviewImage: document.querySelector("#sharePreviewImage"),
  imageSheetHint: document.querySelector("#imageSheetHint"),
  downloadShareImage: document.querySelector("#downloadShareImage"),
  nativeShareImage: document.querySelector("#nativeShareImage"),
  toast: document.querySelector("#toast"),
  shareCanvas: document.querySelector("#shareCanvas"),
  backgroundMusic: document.querySelector("#backgroundMusic"),
};

let state = loadState();
let currentFortune = null;
let drawing = false;
let imageCueTimer = 0;
let toastTimer = 0;
let pendingShare = null;
let pendingShareUrl = "";

function loadState() {
  const fallback = {
    cycleSeen: [],
    collected: [],
    lastId: null,
    soundEnabled: true,
  };

  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!parsed || typeof parsed !== "object") return fallback;
    return {
      cycleSeen: [...new Set(parsed.cycleSeen || [])].filter((id) => validIds.has(id)),
      collected: [...new Set(parsed.collected || [])].filter((id) => validIds.has(id)),
      lastId: validIds.has(parsed.lastId) ? parsed.lastId : null,
      soundEnabled: parsed.soundEnabled !== false,
    };
  } catch {
    return fallback;
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 存储被禁用时仅本次会话内生效，不阻断抽签流程。
  }
}

function secureRandomIndex(length) {
  if (!window.crypto?.getRandomValues) return Math.floor(Math.random() * length);
  const max = Math.floor(0x100000000 / length) * length;
  const values = new Uint32Array(1);
  do {
    crypto.getRandomValues(values);
  } while (values[0] >= max);
  return values[0] % length;
}

// 每次摇到的签不会和上一支重复：本轮未抽过的优先，抽完一轮才重置。
function pickFortune() {
  let pool = FORTUNES.filter((item) => !state.cycleSeen.includes(item.id));
  if (pool.length === 0) {
    state.cycleSeen = [];
    pool = [...FORTUNES];
  }
  if (pool.length > 1 && state.lastId) {
    pool = pool.filter((item) => item.id !== state.lastId);
  }
  return pool[secureRandomIndex(pool.length)];
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => elements.toast.classList.remove("is-visible"), 2200);
}

const analytics = createAnalytics({ elements });
const audio = createAudio({
  audioElement: elements.backgroundMusic,
  isSoundEnabled: () => state.soundEnabled,
  notify: showToast,
  reducedMotion,
});

function updateSoundButton() {
  elements.soundToggle.setAttribute("aria-pressed", String(state.soundEnabled));
  elements.soundToggle.title = state.soundEnabled ? "关闭背景音乐与音效" : "开启背景音乐与音效";
  elements.soundToggle.querySelector(".sound-on-icon").hidden = !state.soundEnabled;
  elements.soundToggle.querySelector(".sound-off-icon").hidden = state.soundEnabled;
}

function updateCollectionUi() {
  elements.openCollection.setAttribute("aria-label", "打开我的签匣");
}

function updateCollectionCount() {
  if (!elements.collectionCount) return;
  const count = state.collected.length;
  elements.collectionCount.textContent = count > 99 ? "99+" : String(count);
  elements.collectionCount.hidden = count === 0;
}

function handleEmptyCollectionCta() {
  closeCollection(false);
  window.setTimeout(() => {
    document.querySelector(".draw-stage")?.scrollIntoView({
      behavior: reducedMotion.matches ? "auto" : "smooth",
      block: "center",
    });
    elements.drawButton.focus({ preventScroll: true });
  }, 120);
}

function renderCollection() {
  const fragment = document.createDocumentFragment();
  const ownedFortunes = FORTUNES.filter((fortune) => state.collected.includes(fortune.id));
  if (ownedFortunes.length === 0) {
    const empty = document.createElement("div");
    empty.className = "collection-empty";
    const emptyArt = document.createElement("div");
    emptyArt.className = "collection-empty-art";
    emptyArt.setAttribute("aria-hidden", "true");
    emptyArt.innerHTML = `<svg viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="80" cy="108" rx="42" ry="6.5" fill="rgba(255,203,120,0.10)"/>
      <g stroke="#f0c87a" stroke-width="2.4" stroke-linecap="round">
        <path d="M62 24v24"/><path d="M74 14v34"/><path d="M86 18v30"/><path d="M98 28v20"/>
      </g>
      <g fill="#c9302c">
        <circle cx="62" cy="22" r="3.2"/><circle cx="74" cy="12" r="3.2"/><circle cx="86" cy="16" r="3.2"/><circle cx="98" cy="26" r="3.2"/>
      </g>
      <path d="M50 46h60l-6 51a8 8 0 0 1-8 7H64a8 8 0 0 1-8-7l-6-51Z" fill="rgba(120,16,22,0.55)" stroke="#f0c87a" stroke-width="2.4"/>
      <ellipse cx="80" cy="46" rx="30" ry="6.2" fill="#7d1016" stroke="#f0c87a" stroke-width="2.4"/>
      <text x="80" y="88" text-anchor="middle" font-size="21" fill="rgba(255,216,150,0.86)" font-family="STKaiti, KaiTi, serif">福</text>
      <circle cx="126" cy="30" r="2" fill="rgba(255,220,150,0.55)"/>
      <circle cx="36" cy="52" r="1.6" fill="rgba(255,220,150,0.45)"/>
      <circle cx="130" cy="78" r="1.5" fill="rgba(255,220,150,0.4)"/>
    </svg>`;
    const emptyText = document.createElement("p");
    emptyText.className = "collection-empty-text";
    emptyText.textContent = "签匣还是空的，先去抽一支吧";
    const emptyCta = document.createElement("button");
    emptyCta.type = "button";
    emptyCta.className = "collection-empty-cta";
    emptyCta.textContent = "去抽一支";
    emptyCta.addEventListener("click", handleEmptyCollectionCta);
    empty.append(emptyArt, emptyText, emptyCta);
    fragment.append(empty);
  }
  for (const fortune of ownedFortunes) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "collection-item is-owned";
    const sceneInfo = getSceneInfo(fortune);
    button.setAttribute("aria-label", `查看${sceneInfo.name}：${fortune.name}`);
    const image = document.createElement("img");
    image.src = fortune.thumb;
    image.alt = `${fortune.tier}「${fortune.name}」`;
    image.loading = "lazy";
    const seal = document.createElement("span");
    seal.className = `item-seal ${sceneInfo.className}`;
    seal.textContent = sceneInfo.name.slice(0, 1);
    const label = document.createElement("span");
    label.className = "item-label";
    label.textContent = fortune.name;
    button.append(image, seal, label);
    button.addEventListener("click", () => {
      closeCollection(false);
      openResult(fortune, { fromCollection: true });
    });
    fragment.append(button);
  }
  elements.collectionGrid.replaceChildren(fragment);
  updateCollectionCount();
}

function getShareUrl() {
  return buildShareUrl();
}

function renderShareQr() {
  try {
    const dataUrl = buildQrDataUrl(getShareUrl());
    if (dataUrl) elements.shareQr.src = dataUrl;
  } catch {
    elements.shareQr.closest(".share-loop").hidden = true;
  }
}

function personalPhrase() {
  return "这支好运签，也送给你";
}

function renderPersonalLine(target, phrase) {
  target.replaceChildren();
  const firstQuote = phrase.indexOf("「");
  const lastQuote = phrase.indexOf("」");
  if (firstQuote >= 0 && lastQuote > firstQuote) {
    target.append(document.createTextNode(phrase.slice(0, firstQuote + 1)));
    const strong = document.createElement("strong");
    strong.textContent = phrase.slice(firstQuote + 1, lastQuote);
    target.append(strong, document.createTextNode(phrase.slice(lastQuote)));
    return;
  }
  target.textContent = phrase;
}

/* ---------- 结果页首屏双按钮 / 滚动吸底 ---------- */

function clearActionsPin() {
  elements.resultActions?.classList.remove("is-pinned");
}

// 手机端：当 .result-actions 被滚出视口上方时，把主按钮切回固定吸底；滚回可见或关闭结果层即恢复。
function setupActionPinObserver() {
  if (!elements.resultActions || typeof IntersectionObserver !== "function") return;
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      if (!mobileActionsQuery.matches) {
        clearActionsPin();
        return;
      }
      const scrolledAbove = entry.boundingClientRect.top < 0;
      elements.resultActions.classList.toggle("is-pinned", !entry.isIntersecting && scrolledAbove);
    },
    { root: elements.resultLayer, threshold: 0 },
  );
  observer.observe(elements.resultActions);
  const onViewportChange = () => {
    if (!mobileActionsQuery.matches) clearActionsPin();
  };
  if (typeof mobileActionsQuery.addEventListener === "function") {
    mobileActionsQuery.addEventListener("change", onViewportChange);
  } else if (typeof mobileActionsQuery.addListener === "function") {
    mobileActionsQuery.addListener(onViewportChange);
  }
}

function openResult(fortune, options = {}) {
  currentFortune = fortune;
  clearActionsPin();
  elements.resultLayer.scrollTop = 0;
  const sceneInfo = getSceneInfo(fortune);
  elements.resultImage.src = fortune.image;
  elements.resultImage.alt = `${sceneInfo.name}「${fortune.name}」2027 羊年好运签`;
  elements.resultCollectionName.textContent = sceneInfo.name;
  elements.resultCollectionName.className = `collection-name-badge ${sceneInfo.className}`;
  elements.resultScene.textContent = `${sceneInfo.scene}签`;
  elements.resultSceneNames.textContent = sceneInfo.names.join(" · ");
  elements.resultTier.textContent = fortune.tier;
  elements.resultCategory.textContent = sceneInfo.scene;
  elements.resultBlessingTitle.textContent = fortune.name;
  elements.resultMessage.textContent = fortune.message;
  elements.actionFeedback.textContent = "";
  renderPersonalLine(elements.posterPersonal, personalPhrase());

  elements.resultLayer.classList.toggle("is-static", Boolean(options.fromCollection));
  if (!options.fromCollection) {
    elements.resultLayer.classList.remove("is-open");
    void elements.resultLayer.offsetWidth;
  }
  elements.resultLayer.classList.add("is-open");
  elements.resultLayer.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");

  window.setTimeout(() => {
    if (options.fromCollection) {
      elements.closeResult.focus({ preventScroll: true });
    } else {
      elements.shareCardButton.focus({ preventScroll: true });
    }
  }, 60);

  if (!options.fromCollection) {
    audio.playRevealSound();
    audio.celebrate();
  }
}

function closeResult() {
  if (!elements.resultLayer.classList.contains("is-open")) return;
  elements.resultLayer.classList.remove("is-open");
  elements.resultLayer.scrollTop = 0;
  clearActionsPin();
  elements.resultLayer.setAttribute("aria-hidden", "true");
  if (!elements.collectionLayer.classList.contains("is-open")) {
    document.body.classList.remove("modal-open");
  }
  window.setTimeout(() => elements.drawButton.focus({ preventScroll: true }), 80);
}

function openCollection() {
  elements.collectionLayer.classList.add("is-open");
  elements.collectionLayer.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  window.setTimeout(() => elements.closeCollection.focus({ preventScroll: true }), 80);
}

function closeCollection(restoreFocus = true) {
  if (!elements.collectionLayer.classList.contains("is-open")) return;
  elements.collectionLayer.classList.remove("is-open");
  elements.collectionLayer.setAttribute("aria-hidden", "true");
  if (!elements.resultLayer.classList.contains("is-open")) {
    document.body.classList.remove("modal-open");
  }
  if (restoreFocus) {
    window.setTimeout(() => elements.openCollection.focus({ preventScroll: true }), 80);
  }
}

function startDraw() {
  if (drawing) return;
  drawing = true;
  elements.drawButton.disabled = true;
  elements.drawButtonMain.textContent = "正在摇签…";
  elements.drawStatus.textContent = "正在摇签，好运马上揭晓";
  elements.fortuneMachine.classList.remove("is-shaking");
  void elements.fortuneMachine.offsetWidth;
  elements.fortuneMachine.classList.add("is-shaking");
  audio.startBackgroundMusic({ useWebAudio: true });
  audio.playRattleSound();
  navigator.vibrate?.([55, 45, 80]);

  window.setTimeout(
    () => {
      const fortune = pickFortune();
      state.cycleSeen.push(fortune.id);
      if (!state.collected.includes(fortune.id)) state.collected.push(fortune.id);
      state.lastId = fortune.id;
      saveState();
      updateCollectionUi();
      renderCollection();
      elements.fortuneMachine.classList.remove("is-shaking");
      elements.drawButton.disabled = false;
      elements.drawButtonMain.textContent = "再抽一支好运签";
      elements.drawStatus.textContent = "";
      analytics.noteOwnDraw(fortune.name);
      analytics.trackEvent("draw", { fortuneId: fortune.id });
      drawing = false;
      openResult(fortune);
    },
    reducedMotion.matches ? 420 : 1350,
  );
}

/* ---------- 图片预览 / 保存 / 分享 ---------- */

function openImageSheet(blob, file, filename) {
  if (pendingShareUrl) URL.revokeObjectURL(pendingShareUrl);
  pendingShare = { blob, file, filename };
  const canShare = canUseNativeFileShare(file);
  const inWeChat = isWeChatBrowser();
  const stableImageUrl = new URL(currentFortune.image, document.baseURI).href;
  const cardImageUrl = new URL(`./assets/cards/${currentFortune.id}.jpg`, document.baseURI).href;
  pendingShareUrl = inWeChat ? "" : URL.createObjectURL(blob);
  // 微信内使用预渲染的成品卡（带二维码与「也送给你」页脚）；若成品卡缺失则回退到原签图
  elements.sharePreviewImage.onerror = () => {
    elements.sharePreviewImage.onerror = null;
    elements.sharePreviewImage.src = stableImageUrl;
  };
  elements.sharePreviewImage.src = inWeChat ? cardImageUrl : pendingShareUrl;
  elements.sharePreviewImage.dataset.previewKind = inWeChat ? "https" : "blob";
  elements.nativeShareImage.hidden = false;
  elements.nativeShareImage.disabled = false;
  elements.nativeShareImage.closest(".image-sheet-actions").classList.remove("single-action");
  elements.downloadShareImage.textContent = inWeChat ? "长按保存到手机" : "保存到手机";
  elements.nativeShareImage.textContent = "转发分享";
  elements.imageSheetHint.textContent = inWeChat
    ? "先长按图片，再选择“保存图片”或“发送给朋友”"
    : canShare
      ? "保存图片，或打开系统分享转发给好友和群聊"
      : "保存图片，或长按图片选择“发送给朋友”";
  elements.imageSheet.dataset.cue = "";
  elements.imageSheetHint.classList.remove("is-emphasized");
  elements.imageSheet.classList.add("is-open");
  elements.imageSheet.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  window.setTimeout(() => elements.closeImageSheet.focus({ preventScroll: true }), 60);
}

function closeImageSheet() {
  if (!elements.imageSheet.classList.contains("is-open")) return;
  elements.imageSheet.classList.remove("is-open");
  elements.imageSheet.setAttribute("aria-hidden", "true");
  elements.imageSheet.dataset.cue = "";
  elements.imageSheetHint.classList.remove("is-emphasized");
  window.clearTimeout(imageCueTimer);
  elements.sharePreviewImage.onerror = null;
  elements.sharePreviewImage.src = "";
  if (pendingShareUrl) URL.revokeObjectURL(pendingShareUrl);
  pendingShareUrl = "";
  pendingShare = null;
  if (
    !elements.resultLayer.classList.contains("is-open") &&
    !elements.collectionLayer.classList.contains("is-open")
  ) {
    document.body.classList.remove("modal-open");
  }
}

async function sharePendingImage() {
  if (!pendingShare || !currentFortune) return;
  const { file } = pendingShare;
  const sceneInfo = getSceneInfo(currentFortune);
  if (isWeChatBrowser() || !canUseNativeFileShare(file)) {
    cuePendingImageAction("share");
    return;
  }
  try {
    await navigator.share({
      files: [file],
      title: `2027 羊年 ${sceneInfo.name} · ${currentFortune.name}`,
      text: `我抽到一支「${currentFortune.name}」羊年好运签，也送给你。`,
    });
    const sent = recordShareSent();
    elements.actionFeedback.textContent = `好运签已打开系统分享，可以发给微信好友或群聊，这是你送出的第 ${sent} 份好运`;
    analytics.trackEvent("share", { fortuneId: currentFortune.id, channel: "native" });
    closeImageSheet();
  } catch (error) {
    if (error?.name !== "AbortError") {
      elements.imageSheetHint.textContent = "系统分享没有打开，请长按图片手动保存或发送";
    }
  }
}

function cuePendingImageAction(action) {
  const isSave = action === "save";
  const instruction = isSave ? "保存图片" : "发送给朋友";
  // 微信内无法直接调起转发，用户按下“保存到手机/转发分享”的动作本身就是一次真实的分享意向点击，
  // 记作 share_cue（只进后台“意向点击”，不计入对外展示的分享人数）。
  if (currentFortune) {
    analytics.trackEvent("share_cue", {
      fortuneId: currentFortune.id,
      channel: isSave ? "wechat_save" : "wechat_share",
    });
    const sent = recordShareSent();
    elements.actionFeedback.textContent = `这是你送出的第 ${sent} 份好运，按住图片选择“${instruction}”即可`;
  }
  elements.imageSheet.dataset.cue = action;
  elements.imageSheetHint.textContent = `按住上方图片，选择“${instruction}”`;
  elements.imageSheetHint.classList.remove("is-emphasized");
  void elements.imageSheetHint.offsetWidth;
  elements.imageSheetHint.classList.add("is-emphasized");
  showToast(isSave ? "长按图片，选择“保存图片”" : "长按图片，选择“发送给朋友”");
  window.clearTimeout(imageCueTimer);
  imageCueTimer = window.setTimeout(() => {
    elements.imageSheet.dataset.cue = "";
    elements.imageSheetHint.classList.remove("is-emphasized");
  }, 2200);
}

function downloadPendingImage() {
  if (!pendingShare || !currentFortune) return;
  if (isWeChatBrowser()) {
    cuePendingImageAction("save");
    return;
  }
  downloadBlob(pendingShare.blob, pendingShare.filename);
  const sent = recordShareSent();
  elements.actionFeedback.textContent = `已触发图片保存，这是你送出的第 ${sent} 份好运；如果没弹出相册，请长按图片保存`;
  elements.imageSheetHint.textContent = "已触发下载；如果没有保存成功，请长按图片选择“保存图片”";
  showToast("已触发图片保存");
  analytics.trackEvent("share", { fortuneId: currentFortune.id, channel: "download" });
}

async function handleShareCard() {
  if (!currentFortune) return;
  elements.shareCardButton.disabled = true;
  elements.shareCardLabel.textContent = "正在生成好运签…";
  elements.actionFeedback.textContent = "正在生成好运签图片…";
  try {
    const sceneInfo = getSceneInfo(currentFortune);
    const blob = await createShareCardBlob({
      canvas: elements.shareCanvas,
      fortune: currentFortune,
      sceneInfo,
      qrDataUrl: buildQrDataUrl(getShareUrl()),
    });
    const filename = `2027好运签_${sceneInfo.name}_${safeFilename(currentFortune.name)}.jpg`;
    const file = new File([blob], filename, { type: "image/jpeg" });
    const canNativeShare = canUseNativeFileShare(file);

    if (canNativeShare) {
      await navigator.share({
        files: [file],
        title: `2027 羊年 ${sceneInfo.name} · ${currentFortune.name}`,
        text: `我抽到一支「${currentFortune.name}」羊年好运签，也送给你。`,
      });
      const sent = recordShareSent();
      elements.actionFeedback.textContent = `好运签已送出，这是你送出的第 ${sent} 份好运`;
      analytics.trackEvent("share", { fortuneId: currentFortune.id, channel: "native" });
    } else if (isMobileViewport()) {
      openImageSheet(blob, file, filename);
      elements.actionFeedback.textContent = "图片已生成，可以保存或发给朋友了";
    } else {
      downloadBlob(blob, filename);
      const sent = recordShareSent();
      elements.actionFeedback.textContent = `好运签图片已保存，这是你送出的第 ${sent} 份好运，可以发给朋友了`;
      showToast("好运签图片已保存");
      analytics.trackEvent("share", { fortuneId: currentFortune.id, channel: "card" });
    }
  } catch (error) {
    if (error?.name !== "AbortError") {
      console.error(error);
      elements.actionFeedback.textContent = "图片没保存成功，再点一次试试";
      showToast("好运签图片没生成出来");
    }
  } finally {
    elements.shareCardButton.disabled = false;
    updateShareButtonLabel();
  }
}

function blessingText() {
  if (!currentFortune) return "";
  return buildBlessingText({
    fortune: currentFortune,
    sceneInfo: getSceneInfo(currentFortune),
    shareUrl: getShareUrl(),
  });
}

async function handleCopyBlessing() {
  try {
    await copyText(blessingText());
    const sent = recordShareSent();
    elements.actionFeedback.textContent = `祝福语已复制，这是你送出的第 ${sent} 份好运`;
    analytics.trackEvent("copy", { fortuneId: currentFortune.id, channel: "copy" });
  } catch (error) {
    console.error(error);
    elements.actionFeedback.textContent = "没复制成功，长按文字手动复制一下";
  }
}

function updateShareButtonLabel() {
  elements.shareCardLabel.textContent = isMobileViewport() ? "保存 / 分享好运签" : "保存好运签";
}

/* ---------- 首页空间交互（鼠标跟随视差） ---------- */

function setupSpatialInteractions() {
  const stage = document.querySelector(".draw-stage");
  const button = elements.drawButton;
  const scroll = document.querySelector(".scroll-wrap");
  const finePointer = window.matchMedia("(pointer: fine)");

  stage.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") stage.classList.add("is-engaged");
  });

  stage.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    const rect = stage.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
    const y = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
    stage.style.setProperty("--px", x.toFixed(3));
    stage.style.setProperty("--py", y.toFixed(3));
    stage.style.setProperty("--spot-x", `${Math.round((x * 0.5 + 0.5) * 100)}%`);
    stage.style.setProperty("--spot-y", `${Math.round((y * 0.5 + 0.5) * 100)}%`);
  });

  stage.addEventListener("pointerleave", () => {
    stage.classList.remove("is-engaged");
    stage.style.setProperty("--px", "0");
    stage.style.setProperty("--py", "0");
    stage.style.setProperty("--spot-x", "50%");
    stage.style.setProperty("--spot-y", "42%");
  });

  button.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || !finePointer.matches || reducedMotion.matches) return;
    const rect = button.getBoundingClientRect();
    const x = (event.clientX - (rect.left + rect.width / 2)) / rect.width;
    const y = (event.clientY - (rect.top + rect.height / 2)) / rect.height;
    button.style.setProperty("--btn-x", `${(x * 7).toFixed(1)}px`);
    button.style.setProperty("--btn-y", `${(y * 4).toFixed(1)}px`);
  });

  button.addEventListener("pointerleave", () => {
    button.style.setProperty("--btn-x", "0px");
    button.style.setProperty("--btn-y", "0px");
  });

  scroll.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    const rect = scroll.getBoundingClientRect();
    const x = (event.clientX - (rect.left + rect.width / 2)) / rect.width;
    const y = (event.clientY - (rect.top + rect.height / 2)) / rect.height;
    scroll.style.setProperty("--tilt-x", `${(-y * 2.4).toFixed(2)}deg`);
    scroll.style.setProperty("--tilt-y", `${(x * 3).toFixed(2)}deg`);
  });

  scroll.addEventListener("pointerleave", () => {
    scroll.style.setProperty("--tilt-x", "0deg");
    scroll.style.setProperty("--tilt-y", "0deg");
  });
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {
        // The app remains fully usable online when service workers are unavailable.
      });
    });
  }
}

/* ---------- 事件绑定 ---------- */

elements.soundToggle.addEventListener("click", () => {
  state.soundEnabled = !state.soundEnabled;
  saveState();
  updateSoundButton();
  if (state.soundEnabled) {
    audio.startBackgroundMusic({ useWebAudio: true });
    audio.playRevealSound();
  } else {
    audio.stopBackgroundMusic();
  }
  showToast(state.soundEnabled ? "音乐与音效开了" : "音乐与音效关了");
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  audio.startBackgroundMusic();
  if (analytics.enabled) analytics.refreshLiveActivity();
});

elements.drawButton.addEventListener("click", startDraw);
elements.closeResult.addEventListener("click", closeResult);
elements.drawAgainButton.addEventListener("click", () => {
  closeResult();
  window.setTimeout(() => {
    document.querySelector(".draw-stage")?.scrollIntoView({
      behavior: reducedMotion.matches ? "auto" : "smooth",
      block: "center",
    });
    elements.drawButton.focus({ preventScroll: true });
  }, 100);
});
elements.shareCardButton.addEventListener("click", handleShareCard);
elements.copyBlessingButton.addEventListener("click", handleCopyBlessing);
elements.openCollection.addEventListener("click", openCollection);
elements.closeCollection.addEventListener("click", () => closeCollection());
elements.closeCollectionBackdrop.addEventListener("click", () => closeCollection());
elements.closeImageSheet.addEventListener("click", closeImageSheet);
elements.downloadShareImage.addEventListener("click", downloadPendingImage);
elements.nativeShareImage.addEventListener("click", sharePendingImage);

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (elements.imageSheet.classList.contains("is-open")) {
    closeImageSheet();
  } else if (elements.collectionLayer.classList.contains("is-open")) {
    closeCollection();
  } else if (elements.resultLayer.classList.contains("is-open")) {
    closeResult();
  }
});

updateSoundButton();
updateCollectionUi();
renderCollection();
renderShareQr();
updateShareButtonLabel();
setupSpatialInteractions();
setupActionPinObserver();
audio.installUnlockHandlers();
analytics.initAnalytics();
registerServiceWorker();
