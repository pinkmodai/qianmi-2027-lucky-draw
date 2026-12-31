(() => {
  "use strict";

  const FORTUNES = [
    { id: "01", name: "步步高升", category: "学业成长", tier: "上上签", message: "愿你学新东西一学就会，每往前走一步，都有小成就。" },
    { id: "02", name: "平安喜乐", category: "健康", tier: "大吉签", message: "好好吃饭，好好睡觉。愿你身体轻松，日子平安。" },
    { id: "03", name: "万事顺意", category: "生活", tier: "上上签", message: "愿你今年少些卡壳，想做的事能推进，平常的日子也过得顺。" },
    { id: "04", name: "好运连连", category: "好运", tier: "大吉签", message: "愿你的好运像糖，刚吃完一颗，下一颗又来了。" },
    { id: "05", name: "学有所成", category: "学业", tier: "大吉签", message: "愿你学什么都能上手，今天比昨天多会一点。" },
    { id: "06", name: "桃花朵朵", category: "人缘", tier: "上上签", message: "愿你遇到聊得来的人，被真诚对待，也有人愿意站在你这边。" },
    { id: "07", name: "金玉满堂", category: "财运", tier: "大吉签", message: "愿你的钱包一天天鼓起来，认真生活也有实实在在的回报。" },
    { id: "08", name: "升职加薪", category: "事业", tier: "大吉签", message: "愿你做的事被看见，付出的力气有回报，升职加薪都不是空话。" },
    { id: "09", name: "阖家幸福", category: "家庭", tier: "大吉签", message: "愿家里有热饭、有笑声，大家平平安安地在一起。" },
    { id: "10", name: "开心万岁", category: "开心", tier: "大吉签", message: "愿你今天的烦心事少一点，能笑出声的小事多一点。" },
    { id: "11", name: "妙笔生花", category: "创意", tier: "大吉签", message: "愿你脑子里的好点子，落下来就是好作品。" },
    { id: "12", name: "金榜题名", category: "学业", tier: "上上签", message: "愿你学过的都用得上，走进考场心里有底，等来的都是好消息。" },
    { id: "13", name: "财运亨通", category: "财运", tier: "上上签", message: "愿你有稳定的进账，也有舍得为自己花钱的底气。" },
    { id: "14", name: "畅游天下", category: "出行", tier: "大吉签", message: "愿你出门遇上好天气，路上不赶时间，看到的风景都喜欢。" },
    { id: "15", name: "好运爆棚", category: "好运", tier: "大吉签", message: "愿最近的好消息多一点，轮到你的时候，一次也别落下。" },
    { id: "16", name: "岁岁团圆", category: "家庭", tier: "上上签", message: "愿每次回家，都有人等你吃饭；想见的人，也总能见到。" },
    { id: "17", name: "招财进宝", category: "财运", tier: "大吉签", message: "愿你正财稳、零钱多，想买的东西不用犹豫太久。" },
    { id: "18", name: "时来运转", category: "好运", tier: "上上签", message: "此前攒下的力气不会白费。愿你从这里开始，慢慢走顺。" },
    { id: "19", name: "元气满满", category: "健康", tier: "大吉签", message: "愿你昨晚睡得好，今天吃得香，整个人都有精神。" },
    { id: "20", name: "前程似锦", category: "事业", tier: "上上签", message: "愿你做的事有人认可，想去的地方也有路可走。" },
    { id: "21", name: "才思泉涌", category: "学业", tier: "大吉签", message: "愿你卡住的时候很快找到入口，好想法一个接一个来。" },
    { id: "22", name: "人见人爱", category: "人缘", tier: "大吉签", message: "愿你不用刻意讨好谁，也能遇到懂你、愿意靠近你的人。" },
    { id: "23", name: "灯火可亲", category: "家庭", tier: "大吉签", message: "愿你晚归时家里有灯，累了有人问一句：吃饭了吗？" },
    { id: "24", name: "笑口常开", category: "开心", tier: "上上签", message: "愿你今天至少遇到一件小事，值得笑出声。" },
    { id: "25", name: "一路顺风", category: "出行", tier: "大吉签", message: "愿你出发不堵、到达顺利，路上遇到的人都好说话。" },
    { id: "26", name: "四季安康", category: "平安", tier: "大吉签", message: "春天有精神，夏天睡得香，秋冬少生病。愿你四季都舒服。" },
    { id: "27", name: "财源广进", category: "财运", tier: "上上签", message: "愿你多几条进账的路，也多一些说“不”的底气。" },
    { id: "28", name: "招财纳福", category: "财运", tier: "大吉签", message: "愿你能赚到钱，也能存住钱；想做的事，手头刚好够用。" },
    { id: "29", name: "日进斗金", category: "财运", tier: "大吉签", message: "愿你的付出有实打实的回报，日子越过越宽裕。" },
    { id: "30", name: "好运常来", category: "好运", tier: "大吉签", message: "愿你最近多碰见几件刚刚好的事：赶上车，等到消息，想见的人也有空。" },
    { id: "31", name: "喜事将近", category: "好运", tier: "大吉签", message: "你等的那条消息，愿它早点来，而且是个好消息。" },
    { id: "32", name: "乘风破浪", category: "事业", tier: "大吉签", message: "新挑战来了也别慌。愿你准备得够、底气够，风浪过去还站得稳。" },
    { id: "33", name: "青云直上", category: "事业", tier: "大吉签", message: "愿你每一步都走得扎实，往上的路越走越宽。" },
    { id: "34", name: "身轻体健", category: "健康", tier: "大吉签", message: "愿你睡得沉、起得轻，身上少点疲惫，多点力气。" },
    { id: "35", name: "平安康健", category: "健康", tier: "大吉签", message: "愿你吃得好、动得够，换季少生病，体检单一路正常。" },
    { id: "36", name: "甜甜蜜蜜", category: "甜蜜", tier: "上上签", message: "愿你遇到的人都让你舒服，平常的日子也能尝出一点甜。" },
  ].map((item) => ({
    ...item,
    image: `./assets/fortune-final/${item.id}.jpg`,
  }));

  const STORAGE_KEY = "ssq_blindbox_state_v1";
  const ANALYTICS_CLIENT_KEY = "ssq_anonymous_client_v1";
  const BACKGROUND_MUSIC_VOLUME = 0.46;
  const validIds = new Set(FORTUNES.map((item) => item.id));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SCENES = {
    学业: { name: "登科金签", className: "grade-gold", names: ["步步高升", "金榜题名", "学有所成", "才思泉涌", "逢考必过"] },
    健康: { name: "安康福签", className: "grade-blessing", names: ["平安喜乐", "元气满满", "身轻体健", "平安康健", "四季安康", "吃好睡好"] },
    财运: { name: "典藏金签", className: "grade-gold", names: ["金玉满堂", "财运亨通", "招财进宝", "财源广进", "招财纳福", "日进斗金", "正财稳进"] },
    事业: { name: "高升金签", className: "grade-gold", names: ["升职加薪", "前程似锦", "乘风破浪", "青云直上", "贵人相助"] },
    家庭: { name: "纳福吉签", className: "grade-blessing", names: ["阖家幸福", "岁岁团圆", "灯火可亲", "家人常伴"] },
    人缘: { name: "善缘吉签", className: "grade-blessing", names: ["桃花朵朵", "人见人爱", "贵人相助", "朋友常在"] },
    好运: { name: "鸿运金签", className: "grade-gold", names: ["好运连连", "好运爆棚", "时来运转", "好运常来", "喜事将近", "惊喜常在"] },
    出行: { name: "畅行吉签", className: "grade-blessing", names: ["畅游天下", "一路顺风", "平安往返", "旅途有喜"] },
    开心: { name: "喜乐福签", className: "grade-blessing", names: ["开心万岁", "笑口常开", "快乐常在"] },
    创意: { name: "妙笔金签", className: "grade-gold", names: ["妙笔生花", "灵感常新", "好点子不断"] },
    甜蜜: { name: "甜蜜喜签", className: "grade-blessing", names: ["甜甜蜜蜜", "日子有糖", "心意相通"] },
    生活: { name: "如意吉签", className: "grade-blessing", names: ["万事顺意", "日子顺当", "所求有应"] },
  };

  const elements = {
    soundToggle: document.querySelector("#soundToggle"),
    openCollection: document.querySelector("#openCollection"),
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
    resultNumber: document.querySelector("#resultNumber"),
    resultScene: document.querySelector("#resultScene"),
    resultSceneNames: document.querySelector("#resultSceneNames"),
    resultBlessingTitle: document.querySelector("#resultBlessingTitle"),
    resultMessage: document.querySelector("#resultMessage"),
    posterPersonal: document.querySelector("#posterPersonal"),
    shareCardButton: document.querySelector("#shareCardButton"),
    shareCardLabel: document.querySelector("#shareCardLabel"),
    copyBlessingButton: document.querySelector("#copyBlessingButton"),
    actionFeedback: document.querySelector("#actionFeedback"),
    shareQr: document.querySelector("#shareQr"),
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
  let audioContext = null;
  let backgroundMusicSource = null;
  let backgroundMusicGain = null;
  let backgroundMusicGraphAttempted = false;
  let backgroundMusicTimer = 0;
  let backgroundMusicStarting = false;
  let backgroundMusicAttemptId = 0;
  let backgroundMusicFailureNotified = false;
  let imageCueTimer = 0;
  let toastTimer = 0;
  let analyticsEnabled = false;
  let analyticsQueue = [];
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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

  function getFortuneScene(fortune) {
    if (fortune.category === "学业成长") return "学业";
    if (fortune.category === "平安") return "健康";
    return fortune.category;
  }

  function getSceneInfo(fortune) {
    const scene = getFortuneScene(fortune);
    return {
      scene,
      ...(SCENES[scene] || { name: "如意吉签", className: "grade-blessing", names: [fortune.name] }),
    };
  }

  function updateSoundButton() {
    elements.soundToggle.setAttribute("aria-pressed", String(state.soundEnabled));
    elements.soundToggle.title = state.soundEnabled ? "关闭背景音乐与音效" : "开启背景音乐与音效";
    elements.soundToggle.querySelector(".sound-on-icon").hidden = !state.soundEnabled;
    elements.soundToggle.querySelector(".sound-off-icon").hidden = state.soundEnabled;
  }

  function updateCollectionUi() {
    elements.openCollection.setAttribute("aria-label", "打开我的签匣");
  }

  function renderCollection() {
    const fragment = document.createDocumentFragment();
    const ownedFortunes = FORTUNES.filter((fortune) => state.collected.includes(fortune.id));
    if (ownedFortunes.length === 0) {
      const empty = document.createElement("p");
      empty.className = "collection-empty";
      empty.textContent = "签匣还是空的，先去抽一支吧";
      fragment.append(empty);
    }
    for (const fortune of ownedFortunes) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "collection-item is-owned";
      const sceneInfo = getSceneInfo(fortune);
      button.setAttribute("aria-label", `查看${sceneInfo.name}：${fortune.name}`);
      const image = document.createElement("img");
      image.src = fortune.image;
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
  }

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
      clientId: getAnonymousClientId(),
    });
    if (navigator.sendBeacon) {
      const sent = navigator.sendBeacon(
        "./api/event",
        new Blob([body], { type: "application/json" }),
      );
      if (sent) return;
    }
    fetch("./api/event", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  }

  function trackEvent(eventType, extra = {}) {
    const event = { eventType, ...extra };
    if (!analyticsEnabled) {
      analyticsQueue.push(event);
      return;
    }
    sendAnalyticsEvent(event);
  }

  function getShareUrl() {
    const shareUrl = new URL("./", document.baseURI);
    shareUrl.search = "";
    shareUrl.hash = "";
    return shareUrl.href;
  }

  function buildQrDataUrl() {
    if (typeof window.qrcode !== "function") return "";
    const qr = window.qrcode(0, "M");
    qr.addData(getShareUrl());
    qr.make();
    return qr.createDataURL(7, 2);
  }

  function renderShareQr() {
    try {
      const dataUrl = buildQrDataUrl();
      if (dataUrl) elements.shareQr.src = dataUrl;
    } catch {
      elements.shareQr.closest(".share-loop").hidden = true;
    }
  }

  async function initAnalytics() {
    try {
      const response = await fetch("./api/health", { cache: "no-store" });
      if (!response.ok) return;
      const result = await response.json();
      if (!result.analytics) return;
      analyticsEnabled = true;
      const queued = analyticsQueue;
      analyticsQueue = [];
      queued.forEach(sendAnalyticsEvent);
      sendAnalyticsEvent({ eventType: "visit" });
      refreshLiveActivity();
      window.setInterval(refreshLiveActivity, 20000);
    } catch {
      analyticsEnabled = false;
    }
  }

  async function refreshLiveActivity() {
    try {
      const response = await fetch("./api/activity", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      const latest = data.recent?.[0];
      if (!latest?.fortuneName) return;
      elements.liveWishText.textContent = `刚刚有人抽到了「${latest.fortuneName}」`;
      elements.liveWish.hidden = false;
    } catch {
      elements.liveWish.hidden = true;
    }
  }

  function showToast(message) {
    window.clearTimeout(toastTimer);
    elements.toast.textContent = message;
    elements.toast.classList.add("is-visible");
    toastTimer = window.setTimeout(() => elements.toast.classList.remove("is-visible"), 2200);
  }

  function ensureAudioContext() {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioContext = new AudioContextClass();
    }
    if (audioContext?.state === "suspended") audioContext.resume().catch(() => {});
    return audioContext;
  }

  function setupBackgroundMusicGraph(context) {
    const audio = elements.backgroundMusic;
    if (!audio || !context || backgroundMusicGraphAttempted) return;
    backgroundMusicGraphAttempted = true;
    try {
      backgroundMusicSource = context.createMediaElementSource(audio);
      backgroundMusicGain = context.createGain();
      backgroundMusicGain.gain.value = 0;
      backgroundMusicSource.connect(backgroundMusicGain);
      backgroundMusicGain.connect(context.destination);
      audio.volume = 1;
    } catch {
      backgroundMusicSource = null;
      backgroundMusicGain = null;
    }
  }

  function fadeBackgroundMusic(targetVolume, duration = 420) {
    const audio = elements.backgroundMusic;
    if (!audio) return;
    window.clearInterval(backgroundMusicTimer);

    if (backgroundMusicGain && audioContext) {
      const gain = backgroundMusicGain.gain;
      const now = audioContext.currentTime;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      if (duration <= 0) {
        gain.setValueAtTime(targetVolume, now);
      } else {
        gain.linearRampToValueAtTime(targetVolume, now + duration / 1000);
      }
      return;
    }

    const fromVolume = audio.volume;
    const startedAt = performance.now();

    if (duration <= 0) {
      audio.volume = targetVolume;
      return;
    }

    backgroundMusicTimer = window.setInterval(() => {
      const progress = Math.min((performance.now() - startedAt) / duration, 1);
      audio.volume = fromVolume + (targetVolume - fromVolume) * progress;
      if (progress >= 1) window.clearInterval(backgroundMusicTimer);
    }, 30);
  }

  async function startBackgroundMusic({ useWebAudio = false } = {}) {
    const audio = elements.backgroundMusic;
    if (!audio || !state.soundEnabled) return;
    if (backgroundMusicStarting) {
      if (!useWebAudio) return;
      backgroundMusicAttemptId += 1;
      audio.pause();
      backgroundMusicStarting = false;
    }
    if (!audio.paused) {
      fadeBackgroundMusic(BACKGROUND_MUSIC_VOLUME);
      return;
    }

    const attemptId = ++backgroundMusicAttemptId;
    backgroundMusicStarting = true;
    if (useWebAudio) {
      const context = ensureAudioContext();
      if (context?.state === "suspended") {
        try {
          await context.resume();
        } catch {
          // Continue with the media element when Web Audio cannot resume.
        }
      }
      if (context?.state === "running") setupBackgroundMusicGraph(context);
    }
    audio.volume = backgroundMusicGain ? 1 : BACKGROUND_MUSIC_VOLUME;
    try {
      await audio.play();
      if (attemptId !== backgroundMusicAttemptId) return;
      if (state.soundEnabled) {
        backgroundMusicFailureNotified = false;
        fadeBackgroundMusic(BACKGROUND_MUSIC_VOLUME);
      } else {
        stopBackgroundMusic();
      }
    } catch (error) {
      if (useWebAudio && error?.name !== "AbortError" && !backgroundMusicFailureNotified) {
        backgroundMusicFailureNotified = true;
        showToast("音乐加载失败，请检查媒体音量");
      }
    } finally {
      if (attemptId === backgroundMusicAttemptId) backgroundMusicStarting = false;
    }
  }

  function stopBackgroundMusic() {
    const audio = elements.backgroundMusic;
    if (!audio) return;
    backgroundMusicAttemptId += 1;
    backgroundMusicStarting = false;
    window.clearInterval(backgroundMusicTimer);
    if (backgroundMusicGain && audioContext) {
      const now = audioContext.currentTime;
      backgroundMusicGain.gain.cancelScheduledValues(now);
      backgroundMusicGain.gain.setValueAtTime(0, now);
    } else {
      audio.volume = 0;
    }
    audio.pause();
  }

  function playTone(frequency, startOffset, duration, volume = 0.045, type = "sine") {
    const context = ensureAudioContext();
    if (!context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + startOffset;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  function playRattleSound() {
    if (!state.soundEnabled) return;
    playTone(138, 0, 0.11, 0.035, "triangle");
    playTone(168, 0.14, 0.1, 0.028, "triangle");
    playTone(124, 0.28, 0.12, 0.035, "triangle");
  }

  function playRevealSound() {
    if (!state.soundEnabled) return;
    playTone(523.25, 0, 0.55, 0.055);
    playTone(659.25, 0.12, 0.65, 0.045);
    playTone(783.99, 0.24, 0.85, 0.038);
  }

  function celebrate() {
    if (reducedMotion.matches) return;
    const fire = window.confetti;
    if (typeof fire !== "function") return;
    const colors = ["#fff2bd", "#f2c66d", "#c8282b", "#8f1118", "#6ab8a8"];
    fire({
      particleCount: 46,
      spread: 68,
      startVelocity: 27,
      scalar: 0.88,
      gravity: 0.92,
      ticks: 165,
      decay: 0.91,
      origin: { x: 0.5, y: 0.31 },
      colors,
      zIndex: 150,
    });
    window.setTimeout(() => {
      fire({
        particleCount: 18,
        angle: 122,
        spread: 44,
        startVelocity: 22,
        scalar: 0.72,
        origin: { x: 0.88, y: 0.29 },
        colors,
        zIndex: 150,
      });
      fire({
        particleCount: 18,
        angle: 58,
        spread: 44,
        startVelocity: 22,
        scalar: 0.72,
        origin: { x: 0.12, y: 0.29 },
        colors,
        zIndex: 150,
      });
    }, 120);
    if (typeof fire.shapeFromText === "function") {
      const blessing = fire.shapeFromText({ text: "福", scalar: 2 });
      fire({
        particleCount: 7,
        spread: 58,
        startVelocity: 21,
        scalar: 1.15,
        gravity: 0.78,
        ticks: 180,
        origin: { x: 0.5, y: 0.3 },
        shapes: [blessing],
        colors: ["#d43a34", "#f0bd61", "#fff0bf"],
        zIndex: 150,
      });
    }
  }

  function personalPhrase(options = {}) {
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

  function openResult(fortune, options = {}) {
    currentFortune = fortune;
    const sceneInfo = getSceneInfo(fortune);
    elements.resultImage.src = fortune.image;
    elements.resultImage.alt = `${sceneInfo.name}「${fortune.name}」2027 羊年好运签`;
    elements.resultCollectionName.textContent = sceneInfo.name;
    elements.resultCollectionName.className = `collection-name-badge ${sceneInfo.className}`;
    elements.resultScene.textContent = `${sceneInfo.scene}签`;
    elements.resultSceneNames.textContent = sceneInfo.names.join(" · ");
    elements.resultTier.textContent = fortune.tier;
    elements.resultCategory.textContent = sceneInfo.scene;
    elements.resultNumber.textContent = "你的 2027 好运签";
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
      playRevealSound();
      celebrate();
    }
  }

  function closeResult() {
    if (!elements.resultLayer.classList.contains("is-open")) return;
    elements.resultLayer.classList.remove("is-open");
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
    elements.drawStatus.textContent = "签筒正在摇，好运马上来";
    elements.fortuneMachine.classList.remove("is-shaking");
    void elements.fortuneMachine.offsetWidth;
    elements.fortuneMachine.classList.add("is-shaking");
    startBackgroundMusic({ useWebAudio: true });
    playRattleSound();
    navigator.vibrate?.([55, 45, 80]);

    const firstBeat = window.setTimeout(() => {
      elements.drawStatus.textContent = "马上揭晓…";
    }, Math.max(180, reducedMotion.matches ? 120 : 520));

    window.setTimeout(
      () => {
        window.clearTimeout(firstBeat);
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
        elements.drawStatus.textContent = "这支签已收好，可以保存或送给朋友";
        trackEvent("draw", { fortuneId: fortune.id });
        refreshLiveActivity();
        drawing = false;
        openResult(fortune);
      },
      reducedMotion.matches ? 420 : 1350,
    );
  }

  function wrapCanvasText(context, text, maxWidth, maxLines) {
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

  function loadCanvasImage(source) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("签文图片加载失败"));
      image.src = source;
    });
  }

  async function createShareCardBlob() {
    if (!currentFortune) throw new Error("还没有抽签结果");
    await document.fonts?.load('42px "Ma Shan Zheng"', "这支好运签，也送给你").catch(() => {});
    const qrDataUrl = buildQrDataUrl();
    const sceneInfo = getSceneInfo(currentFortune);
    const [sourceImage, logoImage, qrImage] = await Promise.all([
      loadCanvasImage(currentFortune.image),
      loadCanvasImage("./assets/brand/qianmi-horizontal.png"),
      qrDataUrl ? loadCanvasImage(qrDataUrl) : Promise.resolve(null),
    ]);
    const width = 864;
    const imageHeight = Math.round((sourceImage.naturalHeight / sourceImage.naturalWidth) * width);
    const footerHeight = 286;
    const height = imageHeight + footerHeight;
    const canvas = elements.shareCanvas;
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
    const subline = `2027 · 羊年 ${sceneInfo.name}「${currentFortune.name}」`;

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

  function safeFilename(text) {
    return String(text || "")
      .trim()
      .replace(/[\\/:*?"<>|]/g, "")
      .slice(0, 20);
  }

  function isWeChatBrowser() {
    return /MicroMessenger/i.test(navigator.userAgent);
  }

  function isLikelyMobileShare() {
    if (isWeChatBrowser()) return false;
    const mobileUserAgent = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    return innerWidth <= 820 && mobileUserAgent && navigator.maxTouchPoints > 0;
  }

  function isMobileViewport() {
    return innerWidth <= 820 || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  }

  function canUseNativeFileShare(file) {
    return (
      isLikelyMobileShare() &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] })
    );
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function openImageSheet(blob, file, filename) {
    if (pendingShareUrl) URL.revokeObjectURL(pendingShareUrl);
    pendingShare = { blob, file, filename };
    const canShare = canUseNativeFileShare(file);
    const inWeChat = isWeChatBrowser();
    const stableImageUrl = new URL(currentFortune.image, document.baseURI).href;
    pendingShareUrl = inWeChat ? "" : URL.createObjectURL(blob);
    elements.sharePreviewImage.src = inWeChat ? stableImageUrl : pendingShareUrl;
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
      elements.actionFeedback.textContent = "好运签已打开系统分享，可以发给微信好友或群聊";
      trackEvent("share", { fortuneId: currentFortune.id, channel: "native" });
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
    elements.actionFeedback.textContent = "已触发图片保存；如果没弹出相册，请长按图片保存";
    elements.imageSheetHint.textContent = "已触发下载；如果没有保存成功，请长按图片选择“保存图片”";
    showToast("已触发图片保存");
    trackEvent("share", { fortuneId: currentFortune.id, channel: "download" });
  }

  async function handleShareCard() {
    if (!currentFortune) return;
    elements.shareCardButton.disabled = true;
    elements.actionFeedback.textContent = "正在生成好运签图片…";
    try {
      const blob = await createShareCardBlob();
      const sceneInfo = getSceneInfo(currentFortune);
      const filename = `2027好运签_${sceneInfo.name}_${safeFilename(currentFortune.name)}.jpg`;
      const file = new File([blob], filename, { type: "image/jpeg" });
      const canNativeShare = canUseNativeFileShare(file);

      if (canNativeShare) {
        await navigator.share({
          files: [file],
          title: `2027 羊年 ${sceneInfo.name} · ${currentFortune.name}`,
          text: `我抽到一支「${currentFortune.name}」羊年好运签，也送给你。`,
        });
        elements.actionFeedback.textContent = "好运签准备好了，选个人送出去吧";
        trackEvent("share", { fortuneId: currentFortune.id, channel: "native" });
      } else if (isMobileViewport()) {
        openImageSheet(blob, file, filename);
        elements.actionFeedback.textContent = "图片已生成，可以保存或发给朋友了";
      } else {
        downloadBlob(blob, filename);
        elements.actionFeedback.textContent = "好运签图片已保存，可以发给朋友了";
        showToast("好运签图片已保存");
        trackEvent("share", { fortuneId: currentFortune.id, channel: "card" });
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error(error);
        elements.actionFeedback.textContent = "图片没保存成功，再点一次试试";
        showToast("好运签图片没生成出来");
      }
    } finally {
      elements.shareCardButton.disabled = false;
    }
  }

  function blessingText() {
    if (!currentFortune) return "";
    const sceneInfo = getSceneInfo(currentFortune);
    return `新年好。\n我抽到一支 2027 羊年「${sceneInfo.name} · ${currentFortune.tier}」——${currentFortune.name}。\n${currentFortune.message}\n也把这份好运送给你，点这里也能抽一支：${getShareUrl()}`;
  }

  async function copyText(text) {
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

  async function handleCopyBlessing() {
    try {
      await copyText(blessingText());
      elements.actionFeedback.textContent = "祝福语已复制，去送给朋友吧";
      showToast("祝福语已复制");
      trackEvent("copy", { fortuneId: currentFortune.id, channel: "copy" });
    } catch (error) {
      console.error(error);
      elements.actionFeedback.textContent = "没复制成功，长按文字手动复制一下";
    }
  }

  function updateShareButtonLabel() {
    if (isMobileViewport()) {
      elements.shareCardLabel.textContent = "保存 / 分享好运签";
    } else {
      elements.shareCardLabel.textContent = "保存好运签";
    }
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

  elements.soundToggle.addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    saveState();
    updateSoundButton();
    if (state.soundEnabled) {
      startBackgroundMusic({ useWebAudio: true });
      playRevealSound();
    } else {
      stopBackgroundMusic();
    }
    showToast(state.soundEnabled ? "音乐与音效开了" : "音乐与音效关了");
  });

  function unlockBackgroundMusic(event) {
    if (!state.soundEnabled || event.target.closest("#soundToggle")) return;
    document.removeEventListener("pointerdown", unlockBackgroundMusic, true);
    document.removeEventListener("touchstart", unlockBackgroundMusic, true);
    startBackgroundMusic({ useWebAudio: true });
  }

  document.addEventListener("pointerdown", unlockBackgroundMusic, { capture: true, passive: true });
  document.addEventListener("touchstart", unlockBackgroundMusic, { capture: true, passive: true });

  function unlockWeixinAudio() {
    if (!state.soundEnabled) return;
    startBackgroundMusic();
    if (typeof window.WeixinJSBridge?.invoke === "function") {
      window.WeixinJSBridge.invoke("getNetworkType", {}, () => startBackgroundMusic());
    }
  }

  document.addEventListener("WeixinJSBridgeReady", unlockWeixinAudio);
  if (window.WeixinJSBridge) window.setTimeout(unlockWeixinAudio, 0);
  window.setTimeout(() => startBackgroundMusic(), 0);
  window.addEventListener("pageshow", () => startBackgroundMusic());
  window.addEventListener("load", () => startBackgroundMusic());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") startBackgroundMusic();
  });

  elements.drawButton.addEventListener("click", startDraw);
  elements.closeResult.addEventListener("click", closeResult);
  elements.drawAgainButton.addEventListener("click", () => {
    closeResult();
    window.setTimeout(() => {
      document.querySelector(".draw-stage").scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "center" });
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
  registerServiceWorker();
  initAnalytics();
})();
