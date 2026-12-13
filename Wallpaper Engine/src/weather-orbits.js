(() => {
  const { ctx, utils, getState, getFadeAlpha, registerWeather, layers } = window.WeatherCommon;
  const { SCENE_STYLES } = window.WeatherConfig.constants;
  const { TWO_PI, degToRad } = utils;

  function circle(x, y, radius, color, alpha) {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TWO_PI);
    ctx.fill();
  }

  // 以天体半径为单位，环带只绘制一次背面与一次正面，保留行星遮挡。
  const rings = [
    [1.30, 0.055, "#FFEABC", 0.64], [1.47, 0.21, "#F8A9BE", 0.76],
    [1.65, 0.075, "#FFE8C4", 0.90], [1.76, 0.02, "#FFFFFF", 0.73],
    [1.88, 0.13, "#ABAEFF", 0.40], [2.04, 0.014, "#F5E7FF", 0.47],
  ];

  function drawRings(front, fade) {
    ctx.save();
    ctx.scale(1, 0.235);
    const start = front ? 0 : Math.PI;
    for (const band of rings) {
      ctx.strokeStyle = band[2];
      ctx.globalAlpha = fade * band[3];
      ctx.lineWidth = band[1];
      ctx.beginPath();
      ctx.arc(0, 0, band[0], start, start + Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  class OrbitScene {
    constructor(kind, sizes) {
      this.style = SCENE_STYLES[kind];
      this.radius = Math.min(...sizes) * this.style.radius;
      this.elapsed = 0;
      this.stars = layers.stars(sizes);
      if (kind === "eclipse") {
        this.sun = layers.sun(sizes);
      } else {
        this.surface = ctx.createLinearGradient(-0.25, -1, 0.3, 1);
        this.style.colors.forEach((color, i) => this.surface.addColorStop(i * 0.5, color));
      }
    }

    configure(settings) {
      this.stars.configure(settings);
    }

    update(interval) {
      this.elapsed = (this.elapsed + interval / 1000) % this.style.period;
      this.stars.update(interval);
      this.sun?.update(interval * 0.32);
    }

    draw() {
      const { width, height, rotation2D, rotation3D } = getState();
      const fade = getFadeAlpha();
      const phase = this.elapsed * TWO_PI / this.style.period;
      const x = width * 0.5 + this.radius * Math.sin(degToRad(rotation2D));
      const y = height * 0.46 - this.radius * Math.sin(degToRad(rotation3D));
      this.stars.draw();
      if (this.sun) this.sun.drawAt(x, y, fade * 0.36);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(this.radius, this.radius);
      if (this.sun) this.drawEclipse(phase, fade);
      else this.drawPlanet(phase, fade);
      ctx.restore();
    }

    drawEclipse(phase, fade) {
      const { corona, disk } = this.style;
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(phase * 2), 5);
      const angle = phase - 0.82;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      for (let i = 4; i >= 1; i--) {
        circle(0, 0, 1 + i * (0.085 + 0.015 * pulse), corona, fade * (0.15 - 0.028 * i));
      }
      circle(0, 0, 1.045, corona, fade);
      circle(-x * 0.029, -y * 0.029, 1, disk, fade);
      ctx.rotate(angle);
      circle(1.015, 0, 0.13 + pulse * 0.10, corona, fade * (0.1 + pulse * 0.22));
      circle(1.015, 0, 0.042 + pulse * 0.061, "#FFFEF0", fade);
      ctx.translate(1.015, 0);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#FFFBD8";
      ctx.globalAlpha = fade * pulse;
      ctx.fillRect(-0.17, -0.012, 0.34, 0.024);
      ctx.fillRect(-0.012, -0.17, 0.024, 0.34);
    }

    drawPlanet(phase, fade) {
      ctx.rotate(-0.33 + 0.045 * Math.sin(phase));
      const mx = Math.cos(phase + 0.6) * 2.35;
      const my = Math.sin(phase + 0.6) * 0.81;
      if (my < 0) circle(mx, my, 0.096, "#D0C3FF", fade);
      drawRings(false, fade);
      circle(0, 0, 1, this.surface, fade);
      ctx.save();
      ctx.clip(); // 使用刚画好的行星圆盘裁切弧形云纹和背光侧。
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = i % 2 ? "#793F91" : "#FFF5CC";
        ctx.globalAlpha = fade * 0.20;
        ctx.lineWidth = i % 2 ? 0.055 : 0.14;
        ctx.beginPath();
        ctx.ellipse(0.16 * Math.sin(phase * 2 + i), -0.96 + i * 0.36, 1.4, 0.30, 0, 0, Math.PI);
        ctx.stroke();
      }
      circle(0.83, 0.62, 1.05, "#543885", fade * 0.28);
      ctx.restore();
      drawRings(true, fade);
      if (my >= 0) circle(mx, my, 0.096, "#FFEBC2", fade);
    }
  }

  for (const kind of ["eclipse", "planet"]) {
    registerWeather(kind, ({ sizes }) => new OrbitScene(kind, sizes));
  }
})();
