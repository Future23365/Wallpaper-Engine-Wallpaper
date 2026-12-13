(() => {
  const common = window.WeatherCommon;
  if (!common) return;

  const { ctx, utils, getState, getGlobalConfig, getFadeAlpha } = common;
  const { degToRad, rand, tiltSine } = utils;
  const direction = degToRad(60);
  const cosDirection = Math.cos(direction);
  const sinDirection = Math.sin(direction);

  const alphas = [0.16, 0.08, 0.04];

  // 太阳：旋转方形层模拟柔和光晕。
  class SunImplementor {
    constructor(sizes) {
      const sunBase = Math.min(sizes[0], sizes[1]) * 0.7;
      this.angles = [0, 0, 0];
      this.unitSizes = [
        0.5 * 0.47 * sunBase,
        1.7794 * 0.5 * 0.47 * sunBase,
        3.0594 * 0.5 * 0.47 * sunBase
      ];
    }

    update(interval) {
      for (let i = 0; i < this.angles.length; i += 1) {
        this.angles[i] = (this.angles[i] + (90 / (3000 + 1000 * i)) * interval) % 90;
      }
    }

    draw() {
      const { width, height, rotation2D, rotation3D } = getState();
      const deltaX = Math.sin(degToRad(rotation2D)) * 0.18 * width;
      const deltaY = Math.sin(degToRad(rotation3D)) * -0.3 * width;
      const sunPos = getGlobalConfig ? getGlobalConfig().sunPos : "right";
      const baseX = sunPos === "left" ? 0 : (sunPos === "center" ? width * 0.5 : width);
      this.drawAt(baseX + deltaX, height * 0.12 + deltaY, getFadeAlpha());
    }

    drawAt(x, y, fade) {
      ctx.save();
      ctx.translate(x, y);

      for (let i = 0; i < 3; i += 1) {
        ctx.save();
        ctx.globalAlpha = alphas[i] * fade;
        ctx.rotate(degToRad(this.angles[i]));
        ctx.fillStyle = "#ffffff";
        for (let j = 0; j < 4; j += 1) {
          const size = this.unitSizes[i];
          ctx.fillRect(-size, -size, size * 2, size * 2);
          ctx.rotate(degToRad(22.5));
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // 夜晚：流星与星点闪烁，保持缓慢节奏。
  class MeteorShowerImplementor {
    constructor(sizes) {
      this.canvasSize = Math.hypot(sizes[0], sizes[1]);
      this.colors = [
        "#D2F7FF",
        "#D0E9FF",
        "#AFC9E4",
        "#A4C2DC",
        "#61ABDC",
        "#4A8DC1",
        "#364277",
        "#22304A",
        "#ECEAD5",
        "#F0DC97"
      ];

      this.meteorPool = new WeatherParticles(10, () => new Meteor(this.canvasSize, sizes, this.colors));
      this.starPool = new WeatherParticles(70, (_, i) =>
        new Star(this.canvasSize, sizes, this.colors[i % this.colors.length]));
      this.meteors = this.meteorPool.active;
      this.stars = this.starPool.active;
      this.lastRotation3D = 1000;
    }

    configure(settings) {
      this.meteorPool.setDensity(settings.density);
      this.starPool.setDensity(settings.density);
      this.hasMotion = this.stars.length + this.meteors.length > 0;
    }

    update(interval) {
      const { rotation3D } = getState();
      const tilt = tiltSine(this.lastRotation3D, rotation3D, interval);
      const drift = 5 * tilt * sinDirection;
      for (const m of this.meteors) m.update(interval, tilt, drift);
      for (const s of this.stars) s.shine(interval);
      this.lastRotation3D = rotation3D;
    }

    draw() {
      const { width, height, rotation2D } = getState();
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(degToRad(rotation2D));
      ctx.translate(-width / 2, -height / 2);
      const fade = getFadeAlpha();
      for (const star of this.stars) star.draw(fade);
      ctx.restore();

      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(direction);
      ctx.translate(-width / 2, -height / 2);
      ctx.globalAlpha = fade;
      for (const m of this.meteors) m.draw();
      ctx.restore();
    }
  }

  class Meteor {
    constructor(canvasSize, sizes, colors) {
      this.canvasSize = canvasSize;
      this.viewWidth = sizes[0];
      this.offsetX = (this.canvasSize - sizes[0]) * 0.5;
      this.offsetY = (this.canvasSize - sizes[1]) * 0.5;
      this.color = colors[Math.floor(Math.random() * colors.length)];
      this.scale = Math.random();
      this.fallScale = Math.sqrt(this.scale);
      this.width = this.viewWidth * 0.0088 * this.scale;
      this.speed = this.viewWidth / 200;
      this.maxHeight = 1.1 * this.viewWidth / cosDirection;
      this.minHeight = this.maxHeight * 0.7;
      this.progress = 0;
      this.delay = 0;
      this.rect = { x: 0, y: 0, w: this.width, h: 0 };
      this.init(true);
    }

    init(firstTime) {
      this.progress = 0;
      this.delay = rand(5, 25) * 1000;
      this.x = Math.random() * this.canvasSize;
      if (!firstTime) {
        this.y = rand(-this.maxHeight - this.canvasSize, -this.maxHeight);
      } else {
        this.y = this.canvasSize * 2;
      }
      this.rect.h = rand(this.minHeight, this.maxHeight);
      this.updatePosition();
    }

    updatePosition() {
      this.rect.x = this.x - this.offsetX;
      this.rect.y = this.y - this.offsetY;
    }

    update(interval, tilt, drift) {
      if (this.y > this.canvasSize) {
        this.progress += interval;
        if (this.progress > this.delay) this.init(false);
        return;
      }
      this.x -= this.speed * interval * 5 * tilt * cosDirection;
      this.y += this.speed * interval * (this.fallScale - drift);
      this.updatePosition();
    }

    draw() {
      if (this.y > this.canvasSize) return;
      ctx.strokeStyle = this.color;
      ctx.lineWidth = this.rect.w;
      ctx.beginPath();
      ctx.moveTo(this.rect.x + this.rect.w / 2, this.rect.y);
      ctx.lineTo(this.rect.x + this.rect.w / 2, this.rect.y + this.rect.h);
      ctx.stroke();
    }
  }

  class Star {
    constructor(canvasSize, sizes, color) {
      this.centerX = rand(-0.5 * (canvasSize - sizes[0]), 0.5 * (canvasSize + sizes[0]));
      this.centerY = rand(-0.5 * (canvasSize - sizes[1]), -0.5 * (canvasSize - sizes[1]) + sizes[0] * 1.1111);
      this.radius = 0.00125 * canvasSize * (0.5 + Math.random());
      this.color = color;
      this.duration = rand(2500, 5000);
      this.progress = 0;
      this.alpha = 0.5;
    }

    shine(interval) {
      this.progress = (this.progress + interval) % this.duration;
      if (this.progress < 0.5 * this.duration) {
        this.alpha = this.progress / (0.5 * this.duration);
      } else {
        this.alpha = 1 - (this.progress - 0.5 * this.duration) / (0.5 * this.duration);
      }
      this.alpha = this.alpha * 0.66 + 0.33;
    }

    draw(fade) {
      ctx.fillStyle = this.color;
      ctx.globalAlpha = this.alpha * fade;
      ctx.beginPath();
      ctx.arc(this.centerX, this.centerY, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 组合天象复用晴天光晕和夜晚星空，粒子池仍由场景持有。
  common.layers.sun = sizes => new SunImplementor(sizes);
  common.layers.stars = sizes => new MeteorShowerImplementor(sizes);
  common.registerWeather("clear", ({ sizes, isDay }) => (
    isDay ? new SunImplementor(sizes) : new MeteorShowerImplementor(sizes)
  ));
})();
