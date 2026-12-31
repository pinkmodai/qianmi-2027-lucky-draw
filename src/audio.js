// 声音与庆祝动效：Web Audio 音效、背景音乐淡入淡出、自动播放解锁（含微信 WeixinJSBridge）、彩带庆祝。
// 所有状态封装在 createAudio 的闭包里；是否开启声音由调用方通过 isSoundEnabled 注入。

export const BACKGROUND_MUSIC_VOLUME = 0.46;

export function createAudio({ audioElement, isSoundEnabled, notify, reducedMotion } = {}) {
  let audioContext = null;
  let backgroundMusicSource = null;
  let backgroundMusicGain = null;
  let backgroundMusicGraphAttempted = false;
  let backgroundMusicTimer = 0;
  let backgroundMusicStarting = false;
  let backgroundMusicAttemptId = 0;
  let backgroundMusicFailureNotified = false;

  const motionQuery = reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)");
  const soundOn = () => (typeof isSoundEnabled === "function" ? Boolean(isSoundEnabled()) : true);
  const toast = (message) => {
    if (typeof notify === "function") notify(message);
  };

  function ensureAudioContext() {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioContext = new AudioContextClass();
    }
    if (audioContext?.state === "suspended") audioContext.resume().catch(() => {});
    return audioContext;
  }

  function setupBackgroundMusicGraph(context) {
    if (!audioElement || !context || backgroundMusicGraphAttempted) return;
    backgroundMusicGraphAttempted = true;
    try {
      backgroundMusicSource = context.createMediaElementSource(audioElement);
      backgroundMusicGain = context.createGain();
      backgroundMusicGain.gain.value = 0;
      backgroundMusicSource.connect(backgroundMusicGain);
      backgroundMusicGain.connect(context.destination);
      audioElement.volume = 1;
    } catch {
      backgroundMusicSource = null;
      backgroundMusicGain = null;
    }
  }

  function fadeBackgroundMusic(targetVolume, duration = 420) {
    if (!audioElement) return;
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

    const fromVolume = audioElement.volume;
    const startedAt = performance.now();

    if (duration <= 0) {
      audioElement.volume = targetVolume;
      return;
    }

    backgroundMusicTimer = window.setInterval(() => {
      const progress = Math.min((performance.now() - startedAt) / duration, 1);
      audioElement.volume = fromVolume + (targetVolume - fromVolume) * progress;
      if (progress >= 1) window.clearInterval(backgroundMusicTimer);
    }, 30);
  }

  async function startBackgroundMusic({ useWebAudio = false } = {}) {
    if (!audioElement || !soundOn()) return;
    if (backgroundMusicStarting) {
      if (!useWebAudio) return;
      backgroundMusicAttemptId += 1;
      audioElement.pause();
      backgroundMusicStarting = false;
    }
    if (!audioElement.paused) {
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
    audioElement.volume = backgroundMusicGain ? 1 : BACKGROUND_MUSIC_VOLUME;
    try {
      await audioElement.play();
      if (attemptId !== backgroundMusicAttemptId) return;
      if (soundOn()) {
        backgroundMusicFailureNotified = false;
        fadeBackgroundMusic(BACKGROUND_MUSIC_VOLUME);
      } else {
        stopBackgroundMusic();
      }
    } catch (error) {
      if (useWebAudio && error?.name !== "AbortError" && !backgroundMusicFailureNotified) {
        backgroundMusicFailureNotified = true;
        toast("音乐加载失败，请检查媒体音量");
      }
    } finally {
      if (attemptId === backgroundMusicAttemptId) backgroundMusicStarting = false;
    }
  }

  function stopBackgroundMusic() {
    if (!audioElement) return;
    backgroundMusicAttemptId += 1;
    backgroundMusicStarting = false;
    window.clearInterval(backgroundMusicTimer);
    if (backgroundMusicGain && audioContext) {
      const now = audioContext.currentTime;
      backgroundMusicGain.gain.cancelScheduledValues(now);
      backgroundMusicGain.gain.setValueAtTime(0, now);
    } else {
      audioElement.volume = 0;
    }
    audioElement.pause();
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
    if (!soundOn()) return;
    playTone(138, 0, 0.11, 0.035, "triangle");
    playTone(168, 0.14, 0.1, 0.028, "triangle");
    playTone(124, 0.28, 0.12, 0.035, "triangle");
  }

  function playRevealSound() {
    if (!soundOn()) return;
    playTone(523.25, 0, 0.55, 0.055);
    playTone(659.25, 0.12, 0.65, 0.045);
    playTone(783.99, 0.24, 0.85, 0.038);
  }

  function celebrate() {
    if (motionQuery.matches) return;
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

  function unlockBackgroundMusic(event) {
    const target = event.target;
    if (!soundOn() || (target instanceof Element && target.closest("#soundToggle"))) return;
    document.removeEventListener("pointerdown", unlockBackgroundMusic, true);
    document.removeEventListener("touchstart", unlockBackgroundMusic, true);
    startBackgroundMusic({ useWebAudio: true });
  }

  function unlockWeixinAudio() {
    if (!soundOn()) return;
    startBackgroundMusic();
    if (typeof window.WeixinJSBridge?.invoke === "function") {
      window.WeixinJSBridge.invoke("getNetworkType", {}, () => startBackgroundMusic());
    }
  }

  // 首次交互 / 微信桥就绪 / 页面恢复时尝试起播背景音乐（浏览器自动播放策略要求用户手势）。
  function installUnlockHandlers() {
    document.addEventListener("pointerdown", unlockBackgroundMusic, { capture: true, passive: true });
    document.addEventListener("touchstart", unlockBackgroundMusic, { capture: true, passive: true });
    document.addEventListener("WeixinJSBridgeReady", unlockWeixinAudio);
    if (window.WeixinJSBridge) window.setTimeout(unlockWeixinAudio, 0);
    window.setTimeout(() => startBackgroundMusic(), 0);
    window.addEventListener("pageshow", () => startBackgroundMusic());
    window.addEventListener("load", () => startBackgroundMusic());
  }

  return {
    startBackgroundMusic,
    stopBackgroundMusic,
    playRattleSound,
    playRevealSound,
    celebrate,
    installUnlockHandlers,
  };
}
