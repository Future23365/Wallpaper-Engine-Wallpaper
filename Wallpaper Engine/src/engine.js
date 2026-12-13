(() => {
  const cfg = window.WeatherConfig;
  const ui = window.WeatherUI;
  if (!cfg || !ui) return;

  const canvas = document.getElementById("stage");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const dom = ui.dom;
  const { SCENE_STYLES } = cfg.constants;

  // 场景背景配色：保持简单以便平滑过渡与性能稳定。
  const BACKGROUNDS = {
    day: {
      clear: ["#FFBA5E", "#FFC67E", "#FFF0E2"],
      cloud: ["#64DBFF", "#D6DEE0", "#E2F0F6"],
      cloudy: ["#AFBCC7", "#D2D6DB", "#EBEFF8"],
      fog: ["#A2C3FF", "#B3AFD1", "#E7BEB0"],
      haze: ["#FFDDA1", "#D1C3AF", "#B5E8EF"],
      rain: ["#97B6D1", "#A6BBCE", "#97A8D7"],
      sleet: ["#B4D3ED", "#C5D2DC", "#ADC3DE"],
      snow: ["#93A2AD", "#E3E7EB", "#EDF2F6"],
      hail: ["#DDF7FF", "#E1E5E9", "#A0AFC1"],
      thunder: ["#C697D7", "#C1A3CE", "#AB90DB"],
      thunderstorm: ["#C697D7", "#C1A3CE", "#AB90DB"],
      wind: ["#96D0A3", "#DFFAE7", "#E8F4EE"],
    },
    night: {
      clear: ["#171D52", "#3F4DBA", "#5E68BD"],
      cloud: ["#1C2F75", "#585D6D", "#747B99"],
      cloudy: ["#23262C", "#525D66", "#6B8394"],
      fog: ["#131B45", "#2A5476", "#918EAF"],
      haze: ["#4D3314", "#755125", "#C5AF9D"],
      rain: ["#233361", "#2F4997", "#252731"],
      sleet: ["#23306B", "#3549A4", "#23262F"],
      snow: ["#353A47", "#455762", "#414F83"],
      hail: ["#335A7E", "#435A6F", "#303742"],
      thunder: ["#2F2B38", "#50406D", "#2C1C4D"],
      thunderstorm: ["#2F2B38", "#50406D", "#2C1C4D"],
      wind: ["#313E3A", "#529B73", "#638170"],
    }
  };

  const TWO_PI = Math.PI * 2;
  const degToRad = (deg) => (deg * Math.PI) / 180;
  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
  const normalizeRotationDelta = (delta, intervalMs) => {
    if (!intervalMs) return 0;
    const base = 1000 / 60;
    return delta * (base / intervalMs);
  };
  // 每个场景只计算一次倾斜变化。过渡时两个场景的时间步长可能不同。
  function tiltSine(lastRotation, rotation, interval) {
    if (lastRotation === 1000 || lastRotation === rotation || !interval) return 0;
    return Math.sin(degToRad(normalizeRotationDelta(rotation - lastRotation, interval)));
  }

  // 将视口逆旋转后的包围盒用于粗裁剪。保留边缘抗锯齿区域，粒子仍正常更新。
  const bounds = {};
  let boundsAngle, boundsWidth, boundsHeight;
  function visibleBounds(degrees) {
    if (degrees === boundsAngle && width === boundsWidth && height === boundsHeight) return bounds;
    boundsAngle = degrees;
    boundsWidth = width;
    boundsHeight = height;
    const radians = degToRad(degrees);
    const c = Math.abs(Math.cos(radians));
    const s = Math.abs(Math.sin(radians));
    const dx = (width * c + height * s) / 2 + 2;
    const dy = (width * s + height * c) / 2 + 2;
    bounds.left = width / 2 - dx;
    bounds.right = width / 2 + dx;
    bounds.top = height / 2 - dy;
    bounds.bottom = height / 2 + dy;
    return bounds;
  }

  function drawStrokes(strokes, degrees) {
    const view = visibleBounds(degrees);
    // 粒子池已按颜色分层。只在可见粒子的颜色变化时切换，保留逐个透明混合。
    let color;
    for (const stroke of strokes) {
      const r = stroke.rect;
      if (r.x > view.right || r.y > view.bottom ||
          r.x + r.w < view.left || r.y + r.h < view.top) continue;
      if (color !== stroke.color) ctx.fillStyle = color = stroke.color;
      stroke.draw();
    }
  }

  const SLOW_FADE_KINDS = new Set(["clear", "cloud", "cloudy", "fog", "haze", "thunder"]);
  const backgroundGradientCache = new Map();

  let width = 0;
  let height = 0;
  let deviceScale = window.devicePixelRatio || 1;

  let rotation2D = 0;
  let rotation3D = 0;
  let targetRotation2D = 0;
  let targetRotation3D = 0;
  let lastTick = null;
  let accumulatedMs = 0;
  let lastLimit = 0;
  let clockTimer = 0;
  let resizeTimer = 0;
  let resizePending = false;
  let deferredTransition;
  let pausedAt = document.hidden ? performance.now() : null;
  let settings = null;
  const smoothStep = value => value * value * (3 - 2 * value);
  let activeKind = "clear";
  let activeIsDay = true;
  let running = true;
  let fadeAlpha = 1;
  let fpsSampleTime = 0;
  let fpsFrameCount = 0;
  let dtSampleSum = 0;
  let dtSampleCount = 0;
  let hasPointer = false;
  let pendingMouse = false;
  let pendingMouseX = 0;
  let pendingMouseY = 0;

  let current = null;
  let previous = null;
  let transitionStart = 0;
  const registry = new Map();
  // 自动昼夜按分钟缓存，避免重复计算。
  let cachedAutoMinute = -1;
  let cachedAutoIsDay = true;
  let rafId = 0;
  // 拖动窗口期间由 CSS 铺满视口，尺寸稳定后再重新分配像素缓冲区。
  const onResize = () => {
    clearTimeout(resizeTimer);
    if (pausedAt === null) resizeTimer = setTimeout(requestResize, cfg.render.resizeDelay);
  };
  function requestResize() {
    resizePending = true;
    invalidate();
  }
  const onMouseMove = (event) => {
    if (!cfg.config.global.tilt || pausedAt !== null) return;
    hasPointer = true;
    pendingMouseX = event.clientX;
    pendingMouseY = event.clientY;
    pendingMouse = true;
    invalidate();
  };
  const onMouseLeave = () => {
    hasPointer = false;
    targetRotation2D = 0;
    targetRotation3D = 0;
    pendingMouse = false;
    invalidate();
  };

  function getActiveWeather() {
    const fixedWeather = document.body.dataset.weather;
    if (fixedWeather) {
      return cfg.normalizeWeatherKind ? cfg.normalizeWeatherKind(fixedWeather, "clear") : fixedWeather;
    }
    const allowDom = !document.body.classList.contains("no-ui");
    const raw = (allowDom ? dom.weatherSelect?.value : null) || cfg.config.global.weather || "clear";
    return cfg.normalizeWeatherKind ? cfg.normalizeWeatherKind(raw, "clear") : raw;
  }

  function isDaytime() {
    if (cfg.config.global.autoTime) {
      return getAutoDaytime();
    }
    const fixedTime = document.body.dataset.time;
    if (fixedTime) return fixedTime === "day";
    const allowDom = !document.body.classList.contains("no-ui");
    return ((allowDom ? dom.timeSelect?.value : null) || cfg.config.global.time || "day") === "day";
  }

  function getSizes() {
    return [width, height];
  }

  // 场景在一帧内共享只读视图，对外 API 返回独立快照。
  const state = {
    get width() { return width; },
    get height() { return height; },
    get rotation2D() { return rotation2D; },
    get rotation3D() { return rotation3D; },
  };
  function getState() { return state; }

  function parseTimeToMinutes(value, fallback) {
    if (typeof value !== "string") return fallback;
    const match = value.match(/^(\d{2}):(\d{2})$/);
    if (!match) return fallback;
    const hour = parseInt(match[1], 10);
    const minute = parseInt(match[2], 10);
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return fallback;
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return fallback;
    return hour * 60 + minute;
  }

  function getAutoDaytime() {
    const now = new Date();
    const minuteKey = now.getHours() * 60 + now.getMinutes();
    if (minuteKey === cachedAutoMinute) {
      return cachedAutoIsDay;
    }

    const global = cfg.getGlobalConfig();
    const sunrise = parseTimeToMinutes(global?.sunriseTime, 6 * 60);
    const sunset = parseTimeToMinutes(global?.sunsetTime, 18 * 60);
    let isDay = false;
    if (sunrise === sunset) {
      isDay = now.getHours() >= 6 && now.getHours() < 18;
    } else if (sunrise < sunset) {
      isDay = minuteKey >= sunrise && minuteKey < sunset;
    } else {
      // 跨日配置：例如日出 20:00，日落 06:00。
      isDay = minuteKey >= sunrise || minuteKey < sunset;
    }

    cachedAutoMinute = minuteKey;
    cachedAutoIsDay = isDay;
    cfg.config.global.time = isDay ? "day" : "night";
    return isDay;
  }

  function registerWeather(kind, factory) {
    registry.set(kind, factory);
    if (pausedAt === null && getActiveWeather() === kind) {
      resetScene();
      invalidate();
    }
  }

  class ThunderFlash {
    constructor() {
      this.alpha = 0;
      this.progress = 0;
      this.duration = 300;
      this.delay = rand(2000, 7000);
    }

    draw(w, h, fade) {
      if (this.alpha <= 0 || fade <= 0) return;
      ctx.save();
      ctx.globalAlpha = fade * this.alpha * 0.66;
      ctx.fillStyle = "#5143a8";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    reset() {
      this.progress = 0;
      this.duration = 300;
      this.delay = rand(2000, 7000);
    }

    shine(interval) {
      this.progress += interval;
      if (this.progress > this.duration + this.delay) {
        this.reset();
      }
      const p = this.progress;
      const d = this.duration;
      if (p < d) {
        if (p < 0.25 * d) {
          this.alpha = p / (0.25 * d);
        } else if (p < 0.5 * d) {
          this.alpha = 1 - (p - 0.25 * d) / (0.25 * d);
        } else if (p < 0.75 * d) {
          this.alpha = (p - 0.5 * d) / (0.25 * d);
        } else {
          this.alpha = 1 - (p - 0.75 * d) / (0.25 * d);
        }
      } else {
        this.alpha = 0;
      }
    }
  }

  function setCanvasSize() {
    const oldScale = deviceScale;
    const changed = width !== window.innerWidth || height !== window.innerHeight;
    width = window.innerWidth;
    height = window.innerHeight;
    const global = cfg.getGlobalConfig();
    const deviceDpr = window.devicePixelRatio || 1;
    const dprLevel = global?.dprLevel ?? "auto";
    // auto 追求最高质量；固定 DPR 档位作为降档或上限使用，不会超过设备 DPR。
    if (dprLevel === "auto") {
      deviceScale = deviceDpr;
    } else {
      const parsed = parseFloat(String(dprLevel));
      deviceScale = Number.isFinite(parsed) ? Math.min(deviceDpr, parsed) : deviceDpr;
    }
    if (!changed && oldScale === deviceScale) return false;
    const pixelWidth = Math.floor(width * deviceScale);
    const pixelHeight = Math.floor(height * deviceScale);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    ctx.setTransform(deviceScale, 0, 0, deviceScale, 0, 0);
    backgroundGradientCache.clear();
    return changed;
  }

  function drawBackground(kind, isDay, alpha = 1) {
    const mode = isDay ? "day" : "night";
    const style = SCENE_STYLES[kind];
    const colors = style
      ? (isDay ? style.sky : style.nightSky ?? style.sky)
      : BACKGROUNDS[mode][kind] || BACKGROUNDS[mode].clear;
    let gradient = backgroundGradientCache.get(colors);
    if (!gradient) {
      gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, colors[0]);
      gradient.addColorStop(0.5, colors[1]);
      gradient.addColorStop(1, colors[2]);
      backgroundGradientCache.set(colors, gradient);
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  function createImplementor(kind, isDay) {
    const factory = registry.get(kind);
    if (!factory) return null;
    const scene = factory({
      ctx,
      sizes: getSizes(),
      isDay,
      getState,
      utils: { TWO_PI, degToRad, rand, clamp },
      ThunderFlash,
    });
    scene.configure?.(cfg.getWeatherConfig(kind));
    return scene;
  }

  // 鼠标模拟倾斜目标，在渲染循环中做平滑。
  function updateRotationTargets(x, y) {
    const nx = (x / width) * 2 - 1;
    const ny = (y / height) * 2 - 1;
    const tiltXScale = cfg.config.global.tiltX;
    const tiltYScale = cfg.config.global.tiltY;
    targetRotation2D = clamp(-nx * 18 * tiltXScale, -20 * tiltXScale, 20 * tiltXScale);
    targetRotation3D = clamp(ny * 10 * tiltYScale, -12 * tiltYScale, 12 * tiltYScale);
  }

  // 动画期间仅由 RAF 驱动。静止时等待事件唤醒，避免重复排队。
  function invalidate() {
    if (!running || pausedAt !== null || rafId) return;
    rafId = requestAnimationFrame(loop);
  }

  function stopFrames() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    accumulatedMs = 0;
    lastTick = null;
    fpsSampleTime = fpsFrameCount = dtSampleSum = dtSampleCount = 0;
    if (cfg.config.global.showFps) {
      if (dom.fpsValue) dom.fpsValue.textContent = "0";
      const dt = document.getElementById("dtValue");
      if (dt) dt.textContent = "--";
    }
  }

  function loop(timestamp) {
    rafId = 0;
    if (!running || pausedAt !== null) return;
    const limit = cfg.effectiveFps();
    const period = limit > 0 ? 1000 / limit : 0;
    const firstTick = lastTick === null || lastLimit !== limit;
    let interval = firstTick ? 0 : Math.max(0, timestamp - lastTick);
    lastTick = timestamp;
    lastLimit = limit;

    // 唤醒或换档时立即绘制。其余帧沿用原版的累积步长，迟到时只画一次，
    // 保留不足一帧的余量，避免下一次 RAF 因丢失余量而再次跳帧。
    if (firstTick) {
      accumulatedMs = 0;
    } else if (period > 0) {
      accumulatedMs += interval;
      // 仅补偿浮点运算误差（毫秒）。
      const steps = Math.floor((accumulatedMs + 1e-7) / period);
      if (!steps) {
        invalidate();
        return;
      }
      interval = steps * period;
      accumulatedMs = Math.max(0, accumulatedMs - interval);
    }
    interval = Math.min(interval, Math.max(cfg.render.maxDelta, period));
    if (resizePending) {
      resizePending = false;
      if (setCanvasSize()) resetScene(0, true);
    }
    if (!current || !width || !height) {
      stopFrames();
      return;
    }
    updateFpsMeter(timestamp, interval);

    if (!cfg.config.global.tilt) {
      pendingMouse = false;
      targetRotation2D = targetRotation3D = 0;
      hasPointer = false;
    } else if (pendingMouse) {
      updateRotationTargets(pendingMouseX, pendingMouseY);
      pendingMouse = false;
    }
    if (targetRotation2D !== rotation2D || targetRotation3D !== rotation3D) {
      const dt = interval / 1000;
      // 低通滤波按时间步长缩放，避免帧率变化导致倾斜响应差异。
      const baseSmoothing = 0.08;
      const frameBase = 1 / 60;
      const smoothing = 1 - Math.pow(1 - baseSmoothing, dt / frameBase);
      rotation2D += (targetRotation2D - rotation2D) * smoothing;
      rotation3D += (targetRotation3D - rotation3D) * smoothing;

      if (Math.abs(targetRotation2D - rotation2D) < cfg.render.tiltEpsilon) rotation2D = targetRotation2D;
      if (Math.abs(targetRotation3D - rotation3D) < cfg.render.tiltEpsilon) rotation3D = targetRotation3D;
    }

    const currentKind = activeKind;
    const currentIsDay = activeIsDay;
    let progress = 1;
    let currentAlpha = 1;
    let previousAlpha = 0;
    if (previous) {
      const elapsed = timestamp - transitionStart;
      progress = smoothStep(clamp(elapsed / previous.duration, 0, 1));
      currentAlpha = smoothStep(clamp(elapsed / previous.fadeInMs, 0, 1));
      previousAlpha = 1 - smoothStep(clamp(elapsed / previous.fadeOutMs, 0, 1));
    }

    if (previous && progress < 1) {
      drawBackground(previous.kind, previous.isDay);
      if (progress > 0) drawBackground(currentKind, currentIsDay, progress);
    } else {
      drawBackground(currentKind, currentIsDay);
    }

    const speed = settings.speed ?? 1;
    const animateEnabled = settings.animate !== false;
    // 统一缩放时间步长，避免分散到粒子内。
    const intervalScaled = animateEnabled ? interval * speed : 0;

    current.update(intervalScaled);
    fadeAlpha = currentAlpha;
    if (currentAlpha > 0) current.draw();
    fadeAlpha = 1;
    if (previous && previousAlpha > 0) {
      const previousCfg = previous.settings;
      const previousSpeed = previousCfg.speed ?? 1;
      // 动画关闭时停止旧场景更新，避免半停半动的观感。
      const previousInterval = (animateEnabled && previousCfg.animate !== false)
        ? interval * previousSpeed * Math.max(previousAlpha, 0.25)
        : 0;
      previous.scene.update(previousInterval);
      ctx.save();
      fadeAlpha = previousAlpha;
      previous.scene.draw();
      ctx.restore();
      fadeAlpha = 1;
    }
    if (previous && progress >= 1 && previousAlpha === 0) previous = null;

    const moving = animateEnabled && current.hasMotion !== false;
    if (moving || previous || rotation2D !== targetRotation2D || rotation3D !== targetRotation3D) {
      invalidate();
    } else {
      stopFrames();
    }
  }

  function resetScene(transitionMs, force = false) {
    if (!running) return;
    const kind = getActiveWeather();
    const isDay = isDaytime();
    const nextSettings = cfg.getWeatherConfig(kind);
    // 固定天象跨昼夜时沿用在场的动画和粒子，仍记录实际时间供下一次切换使用。
    const style = SCENE_STYLES[kind];
    const fixedSky = style && !style.nightSky;
    if (!force && current && kind === activeKind && (isDay === activeIsDay || fixedSky)) {
      activeIsDay = isDay;
      settings = nextSettings;
      current.configure?.(settings);
      return;
    }
    const scene = createImplementor(kind, isDay);
    if (!scene) return;
    const duration = Number.isFinite(transitionMs)
      ? Math.max(0, transitionMs) : cfg.config.global.transitionMs;
    previous = null;
    if (current && duration > 0) {
      // 云雾等场景沿用较慢的淡出曲线。时间参数只在切换时计算一次。
      const slowFade = SLOW_FADE_KINDS.has(activeKind);
      previous = {
        scene: current, kind: activeKind, isDay: activeIsDay, settings, duration,
        fadeInMs: Math.max(1, duration * (slowFade ? 0.7 : 0.6)),
        fadeOutMs: Math.max(1, duration * (slowFade ? 1.6 : 1)),
      };
    }
    activeKind = kind;
    activeIsDay = isDay;
    settings = nextSettings;
    current = scene;
    transitionStart = pausedAt ?? performance.now();
  }

  // 静止时也能自动切换昼夜。仅在分钟边界检查一次。
  function scheduleClock() {
    clearTimeout(clockTimer);
    if (!running || pausedAt !== null || !cfg.config.global.autoTime) return;
    clockTimer = setTimeout(() => {
      if (isDaytime() !== activeIsDay) refresh();
      else scheduleClock();
    }, 60000 - Date.now() % 60000);
  }

  function refresh(transitionMs) {
    if (!running) return;
    // 隐藏期间仍接收属性和自动天气变化，只在恢复时创建最终场景。
    if (pausedAt !== null) {
      deferredTransition = transitionMs;
      return;
    }
    cachedAutoMinute = -1;
    resetScene(transitionMs);
    if (cfg.config.global.autoTime) ui.syncAutoTimeControls();
    scheduleClock();
    invalidate();
  }

  function pause() {
    cfg.flushConfig();
    if (pausedAt !== null) return;
    pausedAt = performance.now();
    stopFrames();
    clearTimeout(resizeTimer);
    clearTimeout(clockTimer);
  }

  function resume() {
    if (document.hidden || pausedAt === null || !running) return;
    transitionStart += performance.now() - pausedAt;
    pausedAt = null;
    resizePending = true;
    refresh(deferredTransition);
    deferredTransition = undefined;
  }

  function visibilityChanged() {
    if (document.hidden) pause();
    else resume();
  }

  function updateFpsMeter(timestamp, intervalMs) {
    const showFps = cfg.config.global.showFps;
    if (!showFps) return;
    if (!fpsSampleTime) {
      fpsSampleTime = timestamp;
      return;
    }
    fpsFrameCount += 1;
    if (typeof intervalMs === "number") {
      dtSampleSum += intervalMs;
      dtSampleCount += 1;
    }
    const elapsed = timestamp - fpsSampleTime;
    if (elapsed >= 500) {
      const fps = Math.round((fpsFrameCount * 1000) / elapsed);
      const el = document.getElementById("fpsValue");
      if (el) el.textContent = String(fps);
      const avgDt = dtSampleCount ? (dtSampleSum / dtSampleCount) : 0;
      const dtEl = document.getElementById("dtValue");
      if (dtEl) dtEl.textContent = avgDt ? avgDt.toFixed(1) : "--";
      fpsSampleTime = timestamp;
      fpsFrameCount = 0;
      dtSampleSum = 0;
      dtSampleCount = 0;
    }
  }

  window.WeatherCommon = {
    layers: {},
    // 与鼠标倾斜共用输入，不为每个场景单独注册监听器。
    pointer: {
      get active() { return hasPointer && cfg.config.global.tilt; },
      get x() { return pendingMouseX; },
      get y() { return pendingMouseY; },
    },
    ctx,
    utils: { TWO_PI, degToRad, rand, clamp, normalizeRotationDelta, tiltSine, visibleBounds, drawStrokes },
    registerWeather,
    getState,
    getSizes,
    isDay: isDaytime,
    getActiveWeather,
    getWeatherConfig: cfg.getWeatherConfig,
    getGlobalConfig: () => cfg.config.global,
    ThunderFlash,
    refresh,
    invalidate,
    resize: requestResize,
    updateTilt() {
      pendingMouse = hasPointer;
      invalidate();
    },
    getFadeAlpha: () => fadeAlpha,
    destroy: () => {
      // 清理 RAF 与全局事件，避免重复初始化时堆积。
      if (!running) return;
      running = false;
      stopFrames();
      clearTimeout(resizeTimer);
      clearTimeout(clockTimer);
      cfg.flushConfig();
      window.WeatherAdapter.dispose();
      document.removeEventListener("visibilitychange", visibilityChanged);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", resume);
      current = previous = settings = null;
      registry.clear();
      backgroundGradientCache.clear();
      canvas.width = canvas.height = width = height = 0;
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseleave", onMouseLeave);
      window.WeatherUI?.destroy?.();
    },
  };

  ui.applyPageOverrides();
  activeKind = getActiveWeather();
  activeIsDay = isDaytime();
  setCanvasSize();
  ui.scheduleAutoWeather();

  window.addEventListener("resize", onResize);
  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("mouseleave", onMouseLeave);

  document.addEventListener("visibilitychange", visibilityChanged);
  window.addEventListener("pagehide", pause);
  window.addEventListener("pageshow", resume);
  scheduleClock();
  invalidate();
})();
