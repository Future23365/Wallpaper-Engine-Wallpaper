(() => {
  const common = window.WeatherCommon;
  if (!common) return;

  const { ctx, utils, getState, ThunderFlash, getFadeAlpha } = common;
  const { degToRad, rand, tiltSine } = utils;
  const direction = degToRad(8);
  const cosDirection = Math.cos(direction);
  const sinDirection = Math.sin(direction);

  const RAIN = 1;
  const THUNDERSTORM = 3;
  const SLEET = 4;

  // 雨/雨夹雪/雷暴共用同一粒子结构。
  class RainImplementor {
    constructor(sizes, type, daylight, kind) {
      this.thunder = null;
      this.lastRotation3D = 1000;
      this.kind = kind;
      this.setup(sizes, type, daylight);
    }

    setup(sizes, type, daylight) {
      let colors = [];
      let count = 75;
      if (this.kind === "sunshower") {
        const shower = window.WeatherConfig.constants.SKY_EFFECTS.sunshower;
        colors = shower.colors;
        count = shower.drops;
      } else if (type === RAIN) {
        colors = daylight ? ["#DFB372", "#98AFDE", "#FFFFFF"] : ["#B68E52", "#585C71", "#FFFFFF"];
      } else if (type === THUNDERSTORM) {
        colors = daylight ? ["#B68E52", "#6C5592", "#FFFFFF"] : ["#B68E52", "#585C71", "#FFFFFF"];
      } else {
        colors = daylight ? ["#80C5FF", "#B9DEFF", "#FFFFFF"] : ["#28669B", "#6390B6", "#FFFFFF"];
        count = 45;
      }
      const scales = [0.6, 0.8, 1.0];
      this.pool = new WeatherParticles(count, layer =>
        new RainDrop(sizes, colors[layer], scales[layer], type), scales.length);
      this.rains = this.pool.active;
    }

    configure(settings) {
      if (this.kind === "thunderstorm") {
        this.thunder = settings.flash === false ? null : this.thunder ?? new ThunderFlash();
      }
      this.pool.setDensity(settings.density);
      this.hasMotion = this.pool.count > 0 || !!this.thunder;
    }

    update(interval) {
      const { rotation3D } = getState();
      const tilt = tiltSine(this.lastRotation3D, rotation3D, interval);
      const drift = 5 * tilt * cosDirection;
      for (const r of this.rains) r.move(interval, tilt, drift);
      if (this.thunder) this.thunder.shine(interval);
      this.lastRotation3D = rotation3D;
    }

    draw() {
      const { width, height, rotation2D } = getState();
      const fade = getFadeAlpha();
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(degToRad(rotation2D + 8));
      ctx.translate(-width / 2, -height / 2);
      ctx.globalAlpha = fade;
      utils.drawStrokes(this.rains, rotation2D + 8);
      ctx.restore();

      this.thunder?.draw(width, height, fade);
    }
  }

  // 雨滴尺寸按画布缩放，4K 下密度保持一致。
  class RainDrop {
    constructor(sizes, color, scale, type) {
      this.canvasSize = Math.hypot(sizes[0], sizes[1]);
      this.offsetX = (this.canvasSize - sizes[0]) * 0.5;
      this.offsetY = (this.canvasSize - sizes[1]) * 0.5;
      this.color = color;
      this.scale = scale;
      this.scalePower = Math.pow(scale, 1.5);
      this.rect = { x: 0, y: 0, w: 0, h: 0 };
      const velocity = type === SLEET ? 3.0 : 5.0;
      this.speed = this.canvasSize / (1000 * (1.75 + Math.random())) * velocity;
      this.maxWidth = (type === SLEET ? 0.006 : 0.003) * this.canvasSize;
      this.minWidth = (type === SLEET ? 0.004 : 0.002) * this.canvasSize;
      this.maxHeight = this.maxWidth * 10;
      this.minHeight = this.minWidth * 6;
      this.init(true);
    }

    init(firstTime) {
      this.x = Math.random() * this.canvasSize;
      this.y = firstTime ? rand(-this.canvasSize, -this.maxHeight) : -this.maxHeight * (1 + 2 * Math.random());
      // 尺寸在重生时确定，移动期间仅更新位置。
      this.rect.w = rand(this.minWidth, this.maxWidth) * this.scale;
      this.rect.h = rand(this.minHeight, this.maxHeight) * this.scale;
      this.radius = Math.min(this.rect.w, this.rect.h) / 2;
      this.updatePosition();
    }

    updatePosition() {
      this.rect.x = this.x - this.offsetX;
      this.rect.y = this.y - this.offsetY;
    }

    move(interval, tilt, drift) {
      this.y += this.speed * interval * (this.scalePower - drift);
      this.x -= this.speed * interval * 5 * tilt * sinDirection;
      if (this.y >= this.canvasSize) {
        this.init(false);
      } else {
        this.updatePosition();
      }
    }

    draw() {
      // 保留原有 arcTo 顺序，避免原生 roundRect 在圆角边缘产生像素差异。
      const { x, y, w, h } = this.rect;
      const right = x + w;
      const bottom = y + h;
      const radius = this.radius;
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(right, y, right, bottom, radius);
      ctx.arcTo(right, bottom, x, bottom, radius);
      ctx.arcTo(x, bottom, x, y, radius);
      ctx.arcTo(x, y, right, y, radius);
      ctx.closePath();
      ctx.fill();
    }
  }

  common.layers.sunshower = sizes => new RainImplementor(sizes, RAIN, true, "sunshower");
  common.registerWeather("rain", ({ sizes, isDay }) => new RainImplementor(sizes, RAIN, isDay, "rain"));
  common.registerWeather("sleet", ({ sizes, isDay }) => new RainImplementor(sizes, SLEET, isDay, "sleet"));
  common.registerWeather("thunderstorm", ({ sizes, isDay }) => new RainImplementor(sizes, THUNDERSTORM, isDay, "thunderstorm"));
})();
