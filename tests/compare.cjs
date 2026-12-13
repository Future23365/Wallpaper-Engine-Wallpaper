// 用法：node tests/compare.cjs <稳定版壁纸目录>。只在测试页固定时钟和随机数。
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

async function capture(browser, directory, baselineKinds) {
  const page = await browser.newPage({ offline: true, viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    let seed = 345;
    Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    window.nowMs = 1000;
    performance.now = () => nowMs;
    window.requestAnimationFrame = cb => {
      if (window.tick) throw new Error("存在重复 RAF");
      window.tick = cb;
      return 1;
    };
    window.cancelAnimationFrame = () => { window.tick = null; };
  });
  await page.goto(pathToFileURL(resolve(directory, "index.html")).href + "?mode=clear&fps=90");
  // 扩充天气列表后仍按基线的顺序采样，避免新增场景消耗随机数。
  const kinds = await page.evaluate(() => WeatherConfig.constants.WEATHER_KINDS);
  if (baselineKinds) assert.ok(baselineKinds.every(kind => kinds.includes(kind)));
  const result = await page.evaluate(async modes => {
    const ctx = WeatherCommon.ctx;
    const hashes = {};
    const advance = frames => {
      for (let i = 0; i < frames; i++) {
        const callback = window.tick;
        window.tick = null;
        nowMs += 1000 / 120;
        callback(nowMs);
      }
    };
    async function sample(key) {
      const data = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
      const hash = await crypto.subtle.digest("SHA-256", data);
      hashes[key] = Array.from(new Uint8Array(hash)).join(",");
    }
    wallpaperPropertyListener.applyGeneralProperties({ fps: 30 });
    wallpaperPropertyListener.applyUserProperties({ tilt: { value: true } });
    advance(1);
    for (const time of ["day", "night"]) {
      WeatherBG.setTimeOfDay(time);
      let i = 0;
      for (const kind of modes) {
        const key = time + "/" + kind;
        WeatherBG.setMode(kind, 800);
        dispatchEvent(new MouseEvent("mousemove", {
          clientX: i++ % 2 ? 50 : 810,
          clientY: i % 3 ? 40 : 480,
        }));
        advance(36);
        await sample(key + "/transition");
        advance(240);
        await sample(key + "/normal");
        WeatherBG.setIntensity(2);
        dispatchEvent(new MouseEvent("mouseleave"));
        advance(240);
        await sample(key + "/dense");
        WeatherBG.setIntensity(1);
      }
    }
    WeatherBG.destroy();
    return hashes;
  }, baselineKinds || kinds);
  assert.deepEqual(errors, []);
  await page.close();
  return { kinds, hashes: result };
}

(async () => {
  assert.ok(process.argv[2], "请提供稳定版壁纸目录");
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    const before = await capture(browser, process.argv[2]);
    const after = await capture(browser, resolve(__dirname, "../Wallpaper Engine"), before.kinds);
    const keys = Object.keys(before.hashes);
    assert.equal(keys.length, before.kinds.length * 6);
    assert.deepEqual(keys.filter(key => before.hashes[key] !== after.hashes[key]), []);
    console.log(keys.length, "组画布像素一致，覆盖昼夜、天气过渡、倾斜、默认和双倍密度");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
