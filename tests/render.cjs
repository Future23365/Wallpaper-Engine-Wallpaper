// 离线浏览器回归测试。依赖仅在开发机上使用，不进入壁纸目录。
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { resolve } = require("node:path");
const { chromium } = require("playwright");

async function run(browser) {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 3840, height: 2160 },
    timezoneId: "Asia/Hong_Kong",
  });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const url = pathToFileURL(resolve(__dirname, "../Wallpaper Engine/index.html"));
  const start = Date.parse("2026-01-01T05:59:55+08:00");
  await page.clock.install({ time: start - 10000 });
  await page.clock.pauseAt(start);
  await page.addInitScript(() => {
    window.draws = 0;
    const fill = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (x === 0 && y === 0 && w === innerWidth && h === innerHeight) draws++;
      fill.call(this, x, y, w, h);
    };
    window.properties = patch => wallpaperPropertyListener.applyUserProperties(
      Object.fromEntries(Object.entries(patch).map(([key, value]) => [key, { value }]))
    );
  });
  await page.goto(url.href + "?mode=rain");
  async function count(ms) {
    await page.evaluate(() => { draws = 0; });
    await page.clock.runFor(ms);
    assert.deepEqual(errors, []);
    return page.evaluate(() => draws);
  }
  await page.evaluate(() => {
    wallpaperPropertyListener.applyGeneralProperties({ fps: 30 });
    properties({ fpslimit: 90, tilt: true });
    wallpaperPropertyListener.applyGeneralProperties({ fps: null });
  });
  assert.equal(await page.evaluate(() => WeatherBG.getState().effectiveFps), 90);
  await page.evaluate(() => {
    wallpaperPropertyListener.applyGeneralProperties({ fps: 45 });
  });
  assert.equal(await page.evaluate(() => WeatherBG.getState().effectiveFps), 90);
  await page.evaluate(() => properties({ fpslimit: 0 }));
  assert.equal(await page.evaluate(() => WeatherBG.getState().effectiveFps), 45);
  await page.evaluate(() => wallpaperPropertyListener.applyGeneralProperties({ fps: 30 }));
  assert.equal(await page.evaluate(() => WeatherBG.getState().effectiveFps), 30);
  assert.ok(Math.abs(await count(1000) - 30) <= 1);
  await page.evaluate(() => properties({ animate: false }));
  await count(100);
  assert.equal(await count(500), 0);
  await page.mouse.move(50, 50);
  assert.ok(await count(300) > 1);
  assert.ok(await page.evaluate(() => WeatherBG.getState().canvas.rotation2D > 0));
  await page.evaluate(() => properties({ tilt: false, autotime: true, transitionms: 100 }));
  await count(2500);
  assert.equal(await page.evaluate(() => WeatherBG.getState().time), "night");
  assert.equal(await count(300), 0);
  assert.ok(await count(600) > 1);
  assert.equal(await page.evaluate(() => WeatherBG.getState().time), "day");

  // 密度先降后升，已有三层粒子的引用与顺序必须保留。
  assert.ok(await page.evaluate(() => {
    const pool = new WeatherParticles(75, layer => ({ layer }), 3);
    pool.setDensity(2);
    const original = pool.active.slice();
    pool.setDensity(0);
    if (pool.active.length) return false;
    pool.setDensity(2);
    return original.length === 150 && original.every((p, i) =>
      pool.active[i] === p && p.layer === Math.floor(i / 50));
  }));
  await page.evaluate(() => {
    properties({ autotime: false, animate: true, fpslimit: 0 });
    dispatchEvent(new Event("pagehide"));
    WeatherBG.setMode("snow");
  });
  assert.equal(await count(1000), 0);
  await page.evaluate(() => dispatchEvent(new Event("pageshow")));
  assert.ok(await count(500) > 1);
  await page.setViewportSize({ width: 960, height: 540 });
  await count(200);
  await page.evaluate(() => WeatherBG.setQuality("0.5"));
  await count(100);
  assert.deepEqual(await page.evaluate(() => [stage.width, stage.height]), [480, 270]);

  const kinds = await page.evaluate(() => WeatherConfig.constants.WEATHER_KINDS);
  const extra = ["aurora", "sunrise", "sunset", "moon", "sunshower", "rainbow",
    "eclipse", "sakura", "firefly", "maple", "ripple", "planet", "galaxy", "tornado", "sandstorm"];
  const varied = new Set(["sakura", "maple", "ripple", "tornado", "sandstorm"]);
  const { properties, localization } = require("../Wallpaper Engine/project.json").general;
  assert.deepEqual(properties.mode.options.map(option => option.value), kinds);
  assert.deepEqual(kinds.slice(12), extra);
  assert.deepEqual(properties.timeofday.options.map(option => option.value), ["day", "night"]);
  for (const kind of extra) {
    const range = properties["autoweather" + kind];
    for (const texts of Object.values(localization)) {
      assert.ok(texts[range.text] && texts["ui_weather_" + kind]);
    }
    await page.evaluate(k => {
      properties({ mode: k, timeofday: "day", animate: true, transitionms: 0 });
    }, kind);
    await count(1200);
    const first = await page.evaluate(() => stage.toDataURL());
    await count(400);
    await page.evaluate(() => properties({ animate: false }));
    await count(100);
    const still = await page.evaluate(() => stage.toDataURL());
    assert.notEqual(still, first, kind + " 应有动画");
    if (kind === "tornado" || kind === "sandstorm") {
      // 暂停时只调整粒子密度，主体应保留，恢复密度后粒子位置不变。
      await page.evaluate(() => properties({ particledensity: 0 }));
      await count(100);
      assert.notEqual(await page.evaluate(() => stage.toDataURL()), still, kind + " 密度应生效");
      await page.evaluate(() => properties({ particledensity: 1 }));
      await count(100);
      assert.ok(await page.evaluate(data => stage.toDataURL() === data, still), kind + " 应复用粒子");
    }
    await page.evaluate(() => properties({ timeofday: "night", transitionms: 800 }));
    await count(100);
    if (varied.has(kind)) {
      assert.ok(await count(800) > 1, kind + " 应有昼夜过渡");
    }
    assert.equal(await count(200), 0, kind + " 静止后应休眠");
    const unchanged = await page.evaluate(data => stage.toDataURL() === data, still);
    assert.equal(unchanged, !varied.has(kind), kind + " 昼夜配色");
    await page.evaluate(k => properties({ ["autoweather" + k]: false }), kind);
    assert.ok(await page.evaluate(k => !WeatherBG.getState().autoWeatherRange.includes(k), kind));
    await page.evaluate(k => properties({ ["autoweather" + k]: true, animate: true }), kind);
    assert.ok(await page.evaluate(k => WeatherBG.getState().autoWeatherRange.includes(k), kind));
  }
  for (const time of ["day", "night"]) {
    await page.evaluate(t => WeatherBG.setTimeOfDay(t), time);
    for (const kind of kinds) {
      await page.evaluate(k => {
        WeatherBG.setMode(k, 100);
        properties({ animate: true, speed: 1.5, flash: true, clouddrift: true });
        WeatherBG.setIntensity(0);
        WeatherBG.setIntensity(2);
      }, kind);
      assert.ok(await count(300) > 1);
    }
  }
  await page.evaluate(() => {
    properties({ autoweather: true, autoweatherinterval: 0.5 });
    WeatherBG.destroy();
    WeatherBG.destroy();
    properties({ mode: "rain", autoweather: true });
    dispatchEvent(new Event("resize"));
  });
  assert.equal(await count(31000), 0);
  assert.deepEqual(await page.evaluate(() => [stage.width, stage.height, WeatherBG.getState().weather]),
    [0, 0, kinds.at(-1)]);
  await page.goto(url.href + "?debug=1&mode=rain&autoTime=0");
  assert.deepEqual(await page.evaluate(() =>
    Array.from(WeatherUI.dom.weatherSelect.options, option => option.value)), kinds);
  assert.deepEqual(await page.evaluate(() =>
    Array.from(WeatherUI.dom.autoWeatherRangeInputs, input => input.value)), kinds);
  await page.evaluate(() => properties({ autoweather: false, animate: false }));
  await count(200);
  assert.equal(await count(200), 0);
  await page.evaluate(() => WeatherUI.dom.animateToggle.click());
  assert.ok(await count(200) > 1);
  // 将连续滑块更新合并到一次存储写入，销毁前的最后一笔也要保留。
  await page.evaluate(() => {
    window.writes = 0;
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (...args) {
      writes++;
      return save.apply(this, args);
    };
    for (let i = 0; i <= 100; i++) WeatherBG.setIntensity(i / 100);
  });
  await count(200);
  assert.equal(await page.evaluate(() => writes), 1);
  await page.evaluate(() => {
    WeatherBG.setIntensity(1.75);
    WeatherBG.destroy();
  });
  await page.reload();
  assert.equal(await page.evaluate(() => WeatherConfig.getWeatherConfig("rain").density), 1.75);

  // 模拟 144 Hz 的 RAF 时间戳，逐档验证手动优先和自动跟随。
  await page.addInitScript(() => {
    window.requestAnimationFrame = callback => {
      window.nextTick = callback;
      return 1;
    };
  });
  await page.goto(url.href + "?mode=rain&fps=0");
  const rates = await page.evaluate(() => {
    let now = 1000;
    wallpaperPropertyListener.applyGeneralProperties({ fps: 30 });
    const results = [];
    for (const fpslimit of [30, 45, 60, 90, 120, 144, 0]) {
      properties({ fpslimit });
      draws = 0;
      for (let i = 0; i < 144; i++) {
        now += 1000 / 144;
        const callback = nextTick;
        window.nextTick = null;
        callback(now);
      }
      results.push(draws);
    }
    // 90 FPS 下 25 ms 含两个完整步长，余量加上 9 ms 足够再画一帧。
    properties({ fpslimit: 90 });
    draws = 0;
    for (const delta of [8, 25, 9]) nextTick(now += delta);
    results.push(draws);
    return results;
  });
  assert.deepEqual(rates, [30, 45, 60, 90, 120, 144, 30, 3]);
  assert.deepEqual(errors, []);
  console.log("通过 4K 限帧、静止休眠、倾斜、自动昼夜、暂停恢复、DPR、27 种天气的昼夜场景、销毁、调试面板、存储和 144 Hz 模拟测试");
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    await run(browser);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
