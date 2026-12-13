(() => {
  const common = window.WeatherCommon;
  const { ctx, utils, getState, getFadeAlpha, layers } = common;
  const { TWO_PI, degToRad, rand } = utils;
  const effects = window.WeatherConfig.constants.SKY_EFFECTS;

  function disk(x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TWO_PI);
    ctx.fill();
  }

  // 大圆的边缘构成相互穿插的云岸，保持与多云场景相同的半透明叠色。
  // 每组参数依次为水平位置、圆顶高度、相对半径、透明度。
  const banks = [
    [-0.04, 0.67, 0.64, 0.24], [0.46, 0.84, 0.68, 0.19],
    [1.06, 0.63, 0.69, 0.26], [0.13, 0.85, 0.55, 0.29],
    [0.83, 0.82, 0.53, 0.30],
  ];

  function drawBanks(w, h, phase, offset, color, fade, mirrored) {
    ctx.fillStyle = color;
    for (let i = 0; i < banks.length; i++) {
      const bank = banks[i];
      const radius = Math.max(w, h) * bank[2];
      const x = (mirrored ? 1 - bank[0] : bank[0]) * w;
      const drift = Math.sin(phase + i) * w * 0.025;
      const top = h * (bank[1] + 0.012 * Math.cos(phase + i));
      ctx.globalAlpha = fade * bank[3];
      disk(x + drift + offset * (i + 1) / 5, top + radius, radius);
    }
  }

  // 每条光带使用几段相切的曲线，避免按像素采样或全屏模糊。
  // 纵向透明度只在创建场景时生成，在光带运动时复用。
  class Aurora {
    constructor(h, colors) {
      this.gradients = colors.map(color => {
        const gradient = ctx.createLinearGradient(0, 0, 0, h * 0.74);
        gradient.addColorStop(0, color + "00");
        gradient.addColorStop(0.42, color + "38");
        gradient.addColorStop(0.80, color + "A4");
        gradient.addColorStop(1, color + "00");
        return gradient;
      });
    }

    draw(w, h, phase, dx, dy, fade) {
      ctx.translate(dx, dy);
      for (let i = 0; i < this.gradients.length; i++) {
        const angle = phase + i * 0.73;
        const sway = Math.sin(angle);
        const left = (0.38 + 0.10 * sway + 0.07 * i) * h;
        const right = (0.58 - 0.09 * i + 0.12 * Math.cos(angle)) * h;
        const x = (0.42 + i * 0.06 + 0.085 * Math.cos(angle)) * w;
        const y = (0.38 + 0.12 * Math.sin(angle + 1.6)) * h;
        const bend = (0.23 + 0.1 * sway) * h;
        ctx.fillStyle = this.gradients[i];
        ctx.globalAlpha = fade * (0.69 + 0.13 * sway);
        ctx.beginPath();
        ctx.moveTo(-0.15 * w, left);
        ctx.bezierCurveTo(0.17 * w, left + bend, x - w * 0.15, y - bend, x, y);
        ctx.bezierCurveTo(x + w * 0.15, y + bend, 0.83 * w, right - bend, w * 1.15, right);
        ctx.lineTo(w * 1.15, -h * 0.2);
        ctx.lineTo(-w * 0.15, -h * 0.2);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // 圆形光晕和低对比度月海。星空与流星使用晴夜的实现。
  function drawMoon(x, y, r, color, phase, fade) {
    const pulse = 1 + 0.045 * Math.sin(phase);
    ctx.fillStyle = color;
    for (let i = 3; i >= 1; i--) {
      ctx.globalAlpha = fade * (0.12 - i * 0.023);
      disk(x, y, r * (1 + i * 0.39 * pulse));
    }
    ctx.globalAlpha = fade;
    disk(x, y, r);
    ctx.fillStyle = "#D5BB9B";
    ctx.globalAlpha = fade * 0.22;
    disk(x - r * 0.38, y - r * 0.24, r * 0.23);
    disk(x - r * 0.12, y - r * 0.51, r * 0.09);
    disk(x + r * 0.35, y + r * 0.42, r * 0.14);
  }

  // 只在场景初始化时生成半圆光谱。柔和的渐变可复用固定尺寸纹理，
  // 无需按屏幕分辨率分配缓冲区，也不会在主画布上遮掉正在淡出的场景。
  function createRainbow(style) {
    const texture = document.createElement("canvas");
    const r = 512;
    texture.width = 2 * r;
    texture.height = r;
    const brush = texture.getContext("2d");
    const spectrum = brush.createRadialGradient(r, r, r * (1 - style.widthRatio), r, r, r);
    for (const [offset, color] of style.spectrum) spectrum.addColorStop(offset, color);
    brush.fillStyle = spectrum;
    brush.fillRect(0, 0, texture.width, r);

    // 越靠近云层，光谱越淡。
    const mist = brush.createLinearGradient(0, 0, 0, r);
    mist.addColorStop(0.32, "#FFFFFF");
    mist.addColorStop(0.55, "#FFFFFFBF");
    mist.addColorStop(0.78, "#FFFFFF38");
    mist.addColorStop(0.96, "#FFFFFF00");
    brush.globalCompositeOperation = "destination-in";
    brush.fillStyle = mist;
    brush.fillRect(0, 0, texture.width, r);
    return texture;
  }

  // 稀疏的亮点沿各自的轨迹升降，密度调节时复用池中的旧粒子。
  function createMote() {
    return { x: rand(0, 1), y: rand(0.15, 0.97), r: rand(0.001, 0.0032), phase: rand(0, TWO_PI) };
  }

  class SkyScene {
    constructor(kind, sizes) {
      this.kind = kind;
      this.style = effects[kind];
      this.elapsed = 0;
      this.period = this.style.period * 1000;
      this.unit = Math.min(sizes[0], sizes[1]);
      if (this.style.dust) this.motes = new WeatherParticles(this.style.dust, createMote);
      if (kind === "rainbow") this.rainbow = createRainbow(this.style);
      if (kind === "moon" || kind === "aurora") this.stars = layers.stars(sizes);
      if (kind === "aurora") this.aurora = new Aurora(sizes[1], this.style.ribbons);
      if (kind === "sunrise" || kind === "sunset" || kind === "sunshower") this.sun = layers.sun(sizes);
      if (kind === "sunshower") this.rain = layers.sunshower(sizes);
    }

    configure(settings) {
      this.motes?.setDensity(settings.density);
      this.stars?.configure(settings);
      this.rain?.configure(settings);
    }

    update(interval) {
      this.elapsed = (this.elapsed + interval) % this.period;
      this.stars?.update(interval);
      this.sun?.update(interval);
      if (this.rain) this.rain.update(interval * this.style.rainSpeed);
    }

    draw() {
      const { width: w, height: h, rotation2D, rotation3D } = getState();
      const fade = getFadeAlpha();
      const phase = TWO_PI * this.elapsed / this.period;
      const unit = this.unit;
      const dx = Math.sin(degToRad(rotation2D)) * w * 0.14;
      const dy = -Math.sin(degToRad(rotation3D)) * h * 0.16;
      const style = this.style;
      ctx.save();
      this.stars?.draw();
      switch (this.kind) {
        case "aurora":
          this.aurora.draw(w, h, phase, dx, dy, fade);
          break;
        case "moon":
          drawMoon(w * style.x + dx, h * style.y + dy, unit * style.radius, style.disk, phase, fade);
          drawBanks(w, h, phase, dx, "#B5C4FF", fade * 0.55, false);
          break;
        case "sunrise":
        case "sunset": {
          const setting = this.kind === "sunset";
          const x = w * style.x + dx;
          const y = h * style.y + dy + unit * 0.03 * Math.sin(phase) * (setting ? 1 : -1);
          this.sun.drawAt(x, y, fade * 0.76);
          ctx.fillStyle = style.disk;
          ctx.globalAlpha = fade;
          disk(x, y, unit * style.radius);
          drawBanks(w, h, phase, dx, style.hills, fade, setting);
          break;
        }
        case "sunshower":
          this.sun.draw();
          drawBanks(w, h, phase, dx, "#FFFFFF", fade, false);
          this.rain.draw();
          break;
        case "rainbow": {
          const ry = h * 0.9;
          const rx = Math.min(ry, w * 0.56);
          const x = w * (rx < ry ? 0.5 : 0.57) + dx;
          ctx.globalAlpha = fade * (style.opacity + style.pulse * Math.sin(phase));
          ctx.drawImage(this.rainbow, x - rx, h * 1.06 + dy - ry, 2 * rx, ry);
          drawBanks(w, h, phase, dx, "#FFFFFF", fade * 1.6, false);
          break;
        }
      }
      if (this.motes) {
        ctx.fillStyle = "#FFFFFF";
        for (const mote of this.motes.active) {
          const a = phase + mote.phase;
          ctx.globalAlpha = fade * (0.32 + 0.28 * Math.sin(a * 2));
          disk(mote.x * w + dx + unit * 0.02 * Math.sin(a),
            mote.y * h + dy + unit * 0.06 * Math.cos(a), unit * mote.r);
        }
      }
      ctx.restore();
    }
  }

  for (const kind of Object.keys(effects)) {
    common.registerWeather(kind, ({ sizes }) => new SkyScene(kind, sizes));
  }
})();
