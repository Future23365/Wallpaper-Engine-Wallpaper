(() => {
  const common = window.WeatherCommon;
  if (!common) return;

  const { ctx, utils, getState, getFadeAlpha } = common;
  const { TWO_PI, degToRad, rand, tiltSine } = utils;

  // 雪使用圆形粒子并带轻微漂移。
  class SnowImplementor {
    constructor(sizes, daylight) {
      this.lastRotation3D = 1000;
      const colors = daylight ? ["#BEE1FF", "#D3E9FF", "#FFFFFF"] : ["#6F859B", "#8CA1B6", "#FFFFFF"];
      const scales = [0.6, 0.8, 1.0];
      this.pool = new WeatherParticles(50, layer =>
        new SnowFlake(sizes, colors[layer], scales[layer]), scales.length);
      this.snows = this.pool.active;
    }

    configure(settings) {
      this.pool.setDensity(settings.density);
      this.hasMotion = this.pool.count > 0;
    }

    update(interval) {
      const { rotation3D } = getState();
      const drift = 5 * tiltSine(this.lastRotation3D, rotation3D, interval);
      for (const s of this.snows) s.move(interval, drift);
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
      for (const snow of this.snows) {
        if (snow.centerX + snow.radius < view.left || snow.centerX - snow.radius > view.right ||
            snow.centerY + snow.radius < view.top || snow.centerY - snow.radius > view.bottom) continue;
        if (color !== snow.color) ctx.fillStyle = color = snow.color;
        snow.draw();
      }
      ctx.restore();
    }
  }

  class SnowFlake {
    constructor(sizes, color, scale) {
      this.canvasSize = Math.hypot(sizes[0], sizes[1]);
      this.offsetX = (this.canvasSize - sizes[0]) * 0.5;
      this.offsetY = (this.canvasSize - sizes[1]) * 0.5;
      this.color = color;
      this.scalePower = Math.pow(scale, 1.5);
      this.radius = this.canvasSize * (0.005 + Math.random() * 0.007) * scale;
      this.speedY = this.canvasSize / (1000 * (2.5 + Math.random())) * 1.5;
      this.init(true);
    }

    init(firstTime) {
      this.cx = Math.random() * this.canvasSize;
      this.cy = firstTime ? rand(-this.canvasSize, -this.radius) : -this.radius;
      this.speedX = rand(-this.speedY, this.speedY);
      this.computeCenter();
    }

    computeCenter() {
      this.centerX = this.cx - this.offsetX;
      this.centerY = this.cy - this.offsetY;
    }

    move(interval, drift) {
      this.cx += this.speedX * interval * this.scalePower;
      this.cy += this.speedY * interval * (this.scalePower - drift);
      if (this.centerY >= this.canvasSize) {
        this.init(false);
      } else {
        this.computeCenter();
      }
    }

    draw() {
      ctx.beginPath();
      ctx.arc(this.centerX, this.centerY, this.radius, 0, TWO_PI);
      ctx.fill();
    }
  }

  common.registerWeather("snow", ({ sizes, isDay }) => new SnowImplementor(sizes, isDay));
})();
