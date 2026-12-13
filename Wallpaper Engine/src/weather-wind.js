(() => {
  const common = window.WeatherCommon;
  if (!common) return;

  const { ctx, utils, getState, getFadeAlpha } = common;
  const { degToRad, rand, tiltSine } = utils;
  const direction = degToRad(16);
  const cosDirection = Math.cos(direction);
  const sinDirection = Math.sin(direction);

  // 风：长条矩形，夜晚降低透明度。
  class WindImplementor {
    constructor(sizes, daylight) {
      this.lastRotation3D = 1000;
      this.alpha = daylight ? 1 : 0.33;
      const colors = daylight ? ["#C2E4CA", "#B2E0BA", "#D2F0DA"] : ["#313E3A", "#529B73", "#638170"];
      const scales = [0.6, 0.8, 1.0];
      this.pool = new WeatherParticles(160, layer =>
        new WindStroke(sizes, colors[layer], scales[layer]), scales.length);
      this.winds = this.pool.active;
    }

    configure(settings) {
      this.pool.setDensity(settings.density);
      this.hasMotion = this.pool.count > 0;
    }

    update(interval) {
      const { rotation3D } = getState();
      const tilt = tiltSine(this.lastRotation3D, rotation3D, interval);
      const drift = 5 * tilt * cosDirection;
      for (const w of this.winds) w.move(interval, tilt, drift);
      this.lastRotation3D = rotation3D;
    }

    draw() {
      const { width, height, rotation2D } = getState();
      const fade = getFadeAlpha();
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(degToRad(rotation2D));
      ctx.translate(-width / 2, -height / 2);
      ctx.globalAlpha = this.alpha * fade;
      utils.drawStrokes(this.winds, rotation2D);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  class WindStroke {
    constructor(sizes, color, scale) {
      this.canvasSize = Math.hypot(sizes[0], sizes[1]);
      this.offsetX = (this.canvasSize - sizes[0]) * 0.5;
      this.offsetY = (this.canvasSize - sizes[1]) * 0.5;
      this.color = color;
      this.scale = scale;
      this.scalePower = Math.pow(scale, 1.5);
      this.rect = { x: 0, y: 0, w: 0, h: 0 };
      this.speed = this.canvasSize / (1000 * (0.5 + Math.random())) * 6;
      this.maxHeight = 0.007 * this.canvasSize;
      this.minHeight = 0.005 * this.canvasSize;
      this.maxWidth = this.maxHeight * 10;
      this.minWidth = this.minHeight * 6;
      this.init(true);
    }

    init(firstTime) {
      this.y = Math.random() * this.canvasSize;
      this.x = firstTime ? rand(-this.canvasSize, -this.maxHeight) : -this.maxHeight;
      // 尺寸在重生时确定，移动期间仅更新位置。
      this.rect.w = rand(this.minWidth, this.maxWidth) * this.scale;
      this.rect.h = rand(this.minHeight, this.maxHeight) * this.scale;
      this.updatePosition();
    }

    updatePosition() {
      this.rect.x = this.x - this.offsetX;
      this.rect.y = this.y - this.offsetY;
    }

    move(interval, tilt, drift) {
      this.x += this.speed * interval * (this.scalePower + drift);
      this.y -= this.speed * interval * 5 * tilt * sinDirection;
      if (this.x >= this.canvasSize) {
        this.init(false);
      } else {
        this.updatePosition();
      }
    }

    draw() {
      ctx.fillRect(this.rect.x, this.rect.y, this.rect.w, this.rect.h);
    }
  }

  common.registerWeather("wind", ({ sizes, isDay }) => new WindImplementor(sizes, isDay));
})();
