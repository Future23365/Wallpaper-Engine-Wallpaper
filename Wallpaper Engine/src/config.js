(() => {
  // 本地存储键，用于持久化调试配置。
  const STORAGE_KEY = "breezy_weather_html_config";
  const AUTO_WEATHER_DEFAULT_MIN = 5;
  // 独立天象固定使用自己的配色，不改变全局昼夜。周期单位为秒，尺寸按短边缩放。
  const SKY_EFFECTS = {
    aurora: {
      sky: ["#101942", "#244483", "#598BAF"], period: 36,
      ribbons: ["#9779FF", "#51D4FB", "#64FFCC", "#B7FFE0"],
    },
    sunrise: {
      sky: ["#83AFF0", "#FFC2AF", "#FFE59C"], period: 42,
      x: 0.31, y: 0.70, radius: 0.115, disk: "#FFF9DC", hills: "#FFF2DD", dust: 26,
    },
    sunset: {
      sky: ["#6556A8", "#F38080", "#FFC177"], period: 48,
      x: 0.69, y: 0.73, radius: 0.14, disk: "#FFE395", hills: "#794C90", dust: 26,
    },
    moon: {
      sky: ["#121843", "#354992", "#707ECD"], period: 32,
      x: 0.72, y: 0.29, radius: 0.105, disk: "#FFF6D7",
    },
    sunshower: {
      sky: ["#6BC2F7", "#F6D7A1", "#FFF1D7"], period: 30,
      drops: 54, colors: ["#79AADB", "#FFF7D6", "#FFFFFF"], rainSpeed: 0.72,
    },
    rainbow: {
      sky: ["#61C6F6", "#ADDEF8", "#FFF0CF"], period: 28, dust: 20,
      // 虹宽占半径的比例。光谱由内向外排列，两侧预留透明过渡。
      widthRatio: 0.34, opacity: 0.51, pulse: 0.025,
      spectrum: [
        [0, "#DCC2FA00"], [0.18, "#DCC2FA"], [0.28, "#AABCF6"],
        [0.39, "#A5E4FC"], [0.51, "#ACEBD0"], [0.63, "#FFF2B3"],
        [0.73, "#FFD2A4"], [0.82, "#FFADBD"], [1, "#FFADBD00"],
      ],
    },
  };
  // 新场景的 sky 为默认配色；只有指定 nightSky 的场景才在夜间换色。
  // period 为秒，粒子数量按密度 1 计算，长度按视口短边归一化。
  const EXTRA_EFFECTS = {
    eclipse: {
      sky: ["#10142F", "#393563", "#B57482"], period: 46,
      radius: 0.148, disk: "#12142B", corona: "#FFE9B0",
    },
    sakura: {
      sky: ["#8FC8F5", "#F8D2E2", "#FFF4F2"], nightSky: ["#292554", "#694E93", "#C27CA3"],
      count: 74, period: 22, size: 0.017, colors: ["#F784AB", "#FFAEC9", "#FFE7EE"],
    },
    firefly: {
      sky: ["#09182F", "#103F47", "#32765B"], count: 62, period: 25,
      colors: ["#99F8AA", "#D3FF8B", "#FFF69B"], avoidance: 0.13,
    },
    maple: {
      sky: ["#DA715E", "#FFBC78", "#FFEDBE"], nightSky: ["#222143", "#62375A", "#B76053"],
      count: 39, period: 19, size: 0.029, colors: ["#BD3443", "#EF5B2E", "#FFAC35"],
    },
    ripple: {
      sky: ["#327EAE", "#64BACD", "#ACE5DD"], nightSky: ["#111D45", "#234878", "#377D94"],
      count: 19, period: 4.8, radius: 0.19,
    },
    planet: {
      sky: ["#141537", "#433D86", "#C281AA"], period: 54,
      radius: 0.225, colors: ["#FFDAA3", "#F49088", "#985AA0"],
    },
    galaxy: {
      sky: ["#080D28", "#192657", "#504684"], period: 96, count: 1500,
      // 由外至内的四层亮云和中央暗带。宽度和偏移以屏幕短边为单位。
      clouds: [
        { color: "#657CFF", spread: 1.60, offset: -0.035, opacity: 0.16 },
        { color: "#9987FF", spread: 1.26, offset: 0.035, opacity: 0.19 },
        { color: "#BA8CFF", spread: 0.92, offset: -0.035, opacity: 0.21 },
        { color: "#FFABD7", spread: 0.58, offset: 0.035, opacity: 0.24 },
        { color: "#172457", halfWidth: 0.018, offset: 0.012, opacity: 0.52 },
      ],
      tilt: -0.42, colors: ["#B4D8FF", "#F6EDFF", "#FFDEB1", "#FFFFFF"],
    },
    // period 为循环秒数，尺寸相对短边，top/foot 相对高度，wind 为每秒横移的屏宽比例。
    tornado: {
      sky: ["#354763", "#869FB2", "#E0D9C2"], nightSky: ["#10182F", "#344669", "#787599"],
      count: 144, period: 18, sections: 16, top: 0.15, foot: 0.91, radius: 0.33,
      day: { cloud: "#30445E", core: "#435771", shade: "#213552", light: "#CDDDE2", dust: "#847B70" },
      night: { cloud: "#111931", core: "#202B4B", shade: "#080F22", light: "#96A7D0", dust: "#534E69" },
    },
    sandstorm: {
      sky: ["#B76C40", "#F6BE72", "#FFDF9D"], nightSky: ["#281E37", "#764557", "#CE8254"],
      count: 264, period: 16, diskRadius: 0.079, wind: 0.32,
      day: { disk: "#FFF0AE", glow: "#FFDB85", sand: "#CC7031", shade: "#854329", light: "#FFE1A5" },
      night: { disk: "#F1C58F", glow: "#DF956A", sand: "#994E3C", shade: "#392438", light: "#F2AA76" },
    },
  };
  const SCENE_STYLES = { ...SKY_EFFECTS, ...EXTRA_EFFECTS };
  const WEATHER_KINDS = [
    "clear",
    "cloud",
    "cloudy",
    "fog",
    "haze",
    "rain",
    "sleet",
    "snow",
    "hail",
    "thunder",
    "thunderstorm",
    "wind",
    ...Object.keys(SCENE_STYLES),
  ];
  // 外部合同曾使用 partly_cloudy / overcast；内部继续保留已发布的 cloud / cloudy，避免破坏现有 WE 配置。
  const WEATHER_KIND_ALIASES = {
    partly_cloudy: "cloud",
    overcast: "cloudy",
  };
  const DPR_LEVELS = ["auto", "2", "1.5", "1.25", "1", "0.75", "0.5"];
  const DEFAULT_GLOBAL = {
    time: "day",
    weather: "clear",
    autoTime: false,
    tilt: false,
    tiltX: 1,
    tiltY: 1,
    sunPos: "right",
    sunriseTime: "06:00",
    sunsetTime: "18:00",
    autoWeather: false,
    autoWeatherInterval: AUTO_WEATHER_DEFAULT_MIN,
    autoWeatherRange: WEATHER_KINDS.slice(),
    dprLevel: "auto",
    fpsLimit: 0,
    debug: false,
    transitionMs: 800,
    showFps: false,
    randomTime: false,
    fpsOverride: false,
    fpsLocked: false,
  };

  function normalizeNumber(value, fallback, min, max) {
    const parsed = typeof value === "number" ? value : parseFloat(String(value));
    if (!Number.isFinite(parsed)) return fallback;
    if (typeof min === "number" && parsed < min) return min;
    if (typeof max === "number" && parsed > max) return max;
    return parsed;
  }

  function normalizeBoolean(value, fallback) {
    if (typeof value === "boolean") return value;
    return fallback;
  }

  function normalizeString(value, fallback) {
    return typeof value === "string" && value.length ? value : fallback;
  }

  function normalizeWeatherKind(value, fallback) {
    if (typeof value !== "string") return fallback;
    const raw = value.trim();
    if (!raw) return fallback;
    const normalized = WEATHER_KIND_ALIASES[raw] || raw;
    return WEATHER_KINDS.includes(normalized) ? normalized : fallback;
  }

  function normalizeTimeString(value, fallback) {
    if (typeof value !== "string") return fallback;
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) return fallback;
    return trimmed;
  }

  function normalizeWeatherRange(value, fallback) {
    const allowed = WEATHER_KINDS;
    let list = [];
    if (Array.isArray(value)) {
      list = value;
    } else if (typeof value === "string") {
      list = value.split(/[\s,|]+/);
    } else {
      return Array.isArray(fallback) ? fallback.slice() : allowed.slice();
    }
    const filtered = list
      .map((item) => String(item).trim())
      .map((item) => WEATHER_KIND_ALIASES[item] || item)
      .filter((item) => allowed.includes(item));
    const unique = Array.from(new Set(filtered));
    if (!unique.length) {
      return Array.isArray(fallback) ? fallback.slice() : allowed.slice();
    }
    return unique;
  }

  function normalizeDprLevel(value, fallback) {
    if (value === "auto") return "auto";
    const parsed = typeof value === "number" ? String(value) : String(value || "");
    if (DPR_LEVELS.includes(parsed)) return parsed;
    return fallback;
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return {
          global: { ...DEFAULT_GLOBAL },
          perWeather: {}
        };
      }
      const parsed = JSON.parse(raw);
      return {
        global: {
          time: normalizeString(parsed.global?.time, DEFAULT_GLOBAL.time),
          weather: normalizeWeatherKind(parsed.global?.weather, DEFAULT_GLOBAL.weather),
          autoTime: normalizeBoolean(parsed.global?.autoTime, DEFAULT_GLOBAL.autoTime),
          tilt: normalizeBoolean(parsed.global?.tilt, DEFAULT_GLOBAL.tilt),
          tiltX: normalizeNumber(parsed.global?.tiltX, DEFAULT_GLOBAL.tiltX, 0, 2),
          tiltY: normalizeNumber(parsed.global?.tiltY, DEFAULT_GLOBAL.tiltY, 0, 2),
          sunPos: normalizeString(parsed.global?.sunPos, DEFAULT_GLOBAL.sunPos),
          sunriseTime: normalizeTimeString(parsed.global?.sunriseTime, DEFAULT_GLOBAL.sunriseTime),
          sunsetTime: normalizeTimeString(parsed.global?.sunsetTime, DEFAULT_GLOBAL.sunsetTime),
          autoWeather: normalizeBoolean(parsed.global?.autoWeather, DEFAULT_GLOBAL.autoWeather),
          autoWeatherInterval: normalizeNumber(
            parsed.global?.autoWeatherInterval,
            DEFAULT_GLOBAL.autoWeatherInterval,
            0.5,
            60
          ),
          autoWeatherRange: normalizeWeatherRange(
            parsed.global?.autoWeatherRange,
            DEFAULT_GLOBAL.autoWeatherRange
          ),
          dprLevel: normalizeDprLevel(parsed.global?.dprLevel, DEFAULT_GLOBAL.dprLevel),
          fpsLimit: parsed.global?.fpsOverride === true
            ? normalizeNumber(parsed.global.fpsLimit, DEFAULT_GLOBAL.fpsLimit, 0, 240) : 0,
          debug: normalizeBoolean(parsed.global?.debug, DEFAULT_GLOBAL.debug),
          transitionMs: normalizeNumber(parsed.global?.transitionMs, DEFAULT_GLOBAL.transitionMs, 0, 4000),
          showFps: normalizeBoolean(parsed.global?.showFps, DEFAULT_GLOBAL.showFps),
          randomTime: normalizeBoolean(parsed.global?.randomTime, DEFAULT_GLOBAL.randomTime),
          fpsOverride: normalizeBoolean(parsed.global?.fpsOverride, DEFAULT_GLOBAL.fpsOverride),
          fpsLocked: false,
        },
        perWeather: parsed.perWeather || {},
      };
    } catch (e) {
      return {
        global: { ...DEFAULT_GLOBAL },
        perWeather: {}
      };
    }
  }

  const config = loadConfig();

  // 滑块连续输入时合并写入，页面隐藏或销毁前同步落盘。
  let saveTimer = 0;
  let lastSaved = null;
  function flushConfig() {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    saveTimer = 0;
    try {
      const data = JSON.stringify(config);
      if (data !== lastSaved) localStorage.setItem(STORAGE_KEY, data);
      lastSaved = data;
    } catch {
      // 禁用本地存储时仍允许本次会话继续使用壁纸。
    }
  }

  function saveConfig() {
    if (!saveTimer) saveTimer = setTimeout(flushConfig, 150);
  }

  function resetStorage() {
    lastSaved = null;
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* 仅重置内存配置 */ }
  }

  // 手动档保持用户选定的帧率。适配器记录最新全局值，切回自动时立即应用。
  function setHostFps(value) {
    if (!config.global.fpsOverride) {
      config.global.fpsLimit = normalizeNumber(value, config.global.fpsLimit, 0, 240);
    }
    config.global.fpsLocked = true;
  }

  function effectiveFps() {
    return config.global.fpsLimit;
  }

  function getWeatherConfig(kind) {
    const weatherKind = normalizeWeatherKind(kind, DEFAULT_GLOBAL.weather);
    // 懒初始化各天气默认配置，保持配置体积小。
    if (!config.perWeather[weatherKind]) {
      const baseSpeed = (weatherKind === "wind" || weatherKind === "hail") ? 0.5 : 1;
      const isThunder = weatherKind === "thunder" || weatherKind === "thunderstorm";
      const isCloud = weatherKind === "cloud" || weatherKind === "cloudy" || weatherKind === "fog" || weatherKind === "haze" || weatherKind === "thunder";
      if (isThunder) {
        config.perWeather[weatherKind] = {
          speed: baseSpeed,
          animate: true,
          flash: true,
          density: 1,
          cloudDrift: true,
          cloudDriftSpeed: 1,
          cloudDriftDirection: "random",
        };
      } else if (isCloud) {
        config.perWeather[weatherKind] = {
          speed: baseSpeed,
          animate: true,
          density: 1,
          cloudDrift: true,
          cloudDriftSpeed: 1,
          cloudDriftDirection: "random",
        };
      } else {
        config.perWeather[weatherKind] = { speed: baseSpeed, animate: true, density: 1 };
      }
    }
    if (typeof config.perWeather[weatherKind].density !== "number") {
      config.perWeather[weatherKind].density = 1;
    }
    if ((weatherKind === "thunder" || weatherKind === "thunderstorm")
      && typeof config.perWeather[weatherKind].flash !== "boolean") {
      config.perWeather[weatherKind].flash = true;
    }
    if ((weatherKind === "cloud" || weatherKind === "cloudy" || weatherKind === "fog" || weatherKind === "haze" || weatherKind === "thunder")
      && typeof config.perWeather[weatherKind].cloudDrift !== "boolean") {
      config.perWeather[weatherKind].cloudDrift = true;
    }
    if ((weatherKind === "cloud" || weatherKind === "cloudy" || weatherKind === "fog" || weatherKind === "haze" || weatherKind === "thunder")
      && typeof config.perWeather[weatherKind].cloudDriftSpeed !== "number") {
      config.perWeather[weatherKind].cloudDriftSpeed = 1;
    }
    if ((weatherKind === "cloud" || weatherKind === "cloudy" || weatherKind === "fog" || weatherKind === "haze" || weatherKind === "thunder")
      && typeof config.perWeather[weatherKind].cloudDriftDirection !== "string") {
      config.perWeather[weatherKind].cloudDriftDirection = "random";
    }
    return config.perWeather[weatherKind];
  }

  function applyGlobalPatch(patch) {
    if (!patch) return;
    const global = config.global;
    if ("time" in patch) global.time = normalizeString(patch.time, global.time);
    if ("weather" in patch) global.weather = normalizeWeatherKind(patch.weather, global.weather);
    if ("autoTime" in patch) global.autoTime = normalizeBoolean(patch.autoTime, global.autoTime);
    if ("tilt" in patch) global.tilt = normalizeBoolean(patch.tilt, global.tilt);
    if ("tiltX" in patch) global.tiltX = normalizeNumber(patch.tiltX, global.tiltX, 0, 2);
    if ("tiltY" in patch) global.tiltY = normalizeNumber(patch.tiltY, global.tiltY, 0, 2);
    if ("sunPos" in patch) global.sunPos = normalizeString(patch.sunPos, global.sunPos);
    if ("sunriseTime" in patch) {
      global.sunriseTime = normalizeTimeString(patch.sunriseTime, global.sunriseTime);
    }
    if ("sunsetTime" in patch) {
      global.sunsetTime = normalizeTimeString(patch.sunsetTime, global.sunsetTime);
    }
    if ("autoWeather" in patch) global.autoWeather = normalizeBoolean(patch.autoWeather, global.autoWeather);
    if ("autoWeatherInterval" in patch) {
      global.autoWeatherInterval = normalizeNumber(patch.autoWeatherInterval, global.autoWeatherInterval, 0.5, 60);
    }
    if ("autoWeatherRange" in patch) {
      global.autoWeatherRange = normalizeWeatherRange(patch.autoWeatherRange, global.autoWeatherRange);
    }
    if ("dprLevel" in patch) global.dprLevel = normalizeDprLevel(patch.dprLevel, global.dprLevel);
    if ("fpsLimit" in patch) global.fpsLimit = normalizeNumber(patch.fpsLimit, global.fpsLimit, 0, 240);
    if ("debug" in patch) global.debug = normalizeBoolean(patch.debug, global.debug);
    if ("transitionMs" in patch) global.transitionMs = normalizeNumber(
      patch.transitionMs,
      global.transitionMs,
      0,
      4000
    );
    if ("showFps" in patch) global.showFps = normalizeBoolean(patch.showFps, global.showFps);
    if ("randomTime" in patch) global.randomTime = normalizeBoolean(patch.randomTime, global.randomTime);
    if ("fpsOverride" in patch) global.fpsOverride = normalizeBoolean(patch.fpsOverride, global.fpsOverride);
    if ("fpsLocked" in patch) global.fpsLocked = normalizeBoolean(patch.fpsLocked, global.fpsLocked);
  }

  window.WeatherConfig = {
    config,
    constants: {
      AUTO_WEATHER_DEFAULT_MIN,
      WEATHER_KINDS,
      SKY_EFFECTS,
      SCENE_STYLES,
      WEATHER_KIND_ALIASES,
      DPR_LEVELS,
      DEFAULT_GLOBAL,
    },
    saveConfig,
    flushConfig,
    resetStorage,
    setHostFps,
    effectiveFps,
    // 时间单位为毫秒，角度单位为度。
    render: { maxDelta: 100, tiltEpsilon: 0.001, resizeDelay: 80 },
    getWeatherConfig,
    applyGlobalPatch,
    getGlobalConfig: () => config.global,
    normalizeWeatherKind,
  };
})();
