(() => {
  const common = window.WeatherCommon;
  if (!common) return;

  const { ctx, utils, getState, getFadeAlpha } = common;
  const { degToRad, rand, tiltSine } = utils;

  // 冰雹：旋转方块，营造更“重”的感觉。
  class HailImplementor {
    constructor(sizes, daylight) {
      this.lastRotation3D = 1000;
      const colors = daylight ? ["#80C5FF", "#B9DEFF", "#FFFFFF"] : ["#28669B", "#6390B6", "#FFFFFF"];
      const scales = [0.6, 0.8, 1.0];
      this.pool = new WeatherParticles(51, layer =>
        new HailStone(sizes, colors[layer], scales[layer]), scales.length);
      this.hails = this.pool.active;
    }

    configure(settings) {
      this.pool.setDensity(settings.density);
      this.hasMotion = this.pool.count > 0;
    }

    update(interval) {
      const { rotation3D } = getState();
      const drift = 5 * tiltSine(this.lastRotation3D, rotation3D, interval);
      for (const h of this.hails) h.move(interval, drift);
      this.lastRotation3D = rotation3D;
    }

    draw() {
      const { width, height, rotation2D } = getState();
      const fade = getFadeAlpha();
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(degToRad(rotation2D));
      ctx.translate(-width / 2, -height / 2);
      ctx.globalAlpha = fade;
      const view = utils.visibleBounds(rotation2D);
      let color;
      for (const stone of this.hails) {
        const radius = stone.radius;
        if (stone.cx + radius < view.left || stone.cx - radius > view.right ||
            stone.cy + radius < view.top || stone.cy - radius > view.bottom) continue;
        if (color !== stone.color) ctx.fillStyle = color = stone.color;
        stone.draw();
      }
      ctx.restore();
    }
  }

  class HailStone {
    constructor(sizes, color, scale) {
      this.canvasSize = Math.hypot(sizes[0], sizes[1]);
      const shortSide = Math.min(sizes[0], sizes[1]);
      this.color = color;
      this.scalePower = Math.pow(scale, 1.5);
      this.size = 0.0324 * shortSide * 0.8;
      this.halfSide = this.size * scale;
      this.radius = this.halfSide * Math.SQRT2;
      this.speedY = shortSide / 150;
      this.init(true);
    }

    init(firstTime) {
      this.cx = Math.random() * this.canvasSize;
      this.cy = firstTime ? rand(-this.canvasSize, -this.size) : -this.size;
      this.rotation = Math.random() * 360;
      this.speedRotation = 360 / 500 * Math.random();
      this.speedX = 0.75 * (Math.random() * this.speedY * (Math.random() > 0.5 ? 1 : -1));
    }

    move(interval, drift) {
      this.cx += this.speedX * interval * this.scalePower;
      this.cy += this.speedY * interval * (this.scalePower - drift);
      this.rotation = (this.rotation + this.speedRotation * interval) % 360;
      if (this.cy - this.size >= this.canvasSize) {
        this.init(false);
      }
    }

    draw() {
      ctx.save();
      ctx.translate(this.cx, this.cy);
      ctx.rotate(degToRad(this.rotation));
      const size = this.halfSide;
      ctx.fillRect(-size, -size, size * 2, size * 2);
      ctx.restore();
    }
  }

  common.registerWeather("hail", ({ sizes, isDay }) => new HailImplementor(sizes, isDay));
})();
