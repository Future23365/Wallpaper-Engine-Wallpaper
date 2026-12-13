(() => {
  const { ctx, getState, getFadeAlpha, registerWeather, utils } = window.WeatherCommon;
  const { TWO_PI, rand, degToRad } = utils;
  const { SCENE_STYLES } = window.WeatherConfig.constants;

  function oval(x, y, rx, ry, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, TWO_PI);
    ctx.fill();
  }

  class Storm {
    constructor(kind, [w, h], isDay) {
      this.style = SCENE_STYLES[kind];
      this.isDay = isDay;
      this.colors = isDay ? this.style.day : this.style.night;
      this.unit = Math.min(w, h);
      this.phase = 0;
      this.pool = new WeatherParticles(this.style.count, layer => ({
        x: rand(0, 1), y: rand(0, 1), angle: rand(0, TWO_PI),
        depth: rand(0.5, 0.9) + layer * 0.42, speed: rand(0.72, 1.27),
      }), 2);
    }

    configure(settings) {
      this.pool.setDensity(settings.density);
    }

    update(interval) {
      const dt = interval / 1000;
      this.phase = (this.phase + dt * TWO_PI / this.style.period) % TWO_PI;
      this.advance(dt);
    }

    draw() {
      const { width, height, rotation2D, rotation3D } = getState();
      const dx = this.unit * Math.sin(degToRad(rotation2D)) * 0.18;
      const dy = -this.unit * Math.sin(degToRad(rotation3D)) * 0.16;
      ctx.save();
      this.paint(width, height, dx, dy, getFadeAlpha());
      ctx.restore();
    }
  }

  // 漏斗的横截面从宽阔的云底收束到地面。碎屑沿同一条中心线盘旋上升。
  function center(t, phase) {
    return 0.065 * Math.sin(phase + t * 4) + 0.045 * Math.sin(phase * 2 - t * 5);
  }

  function radius(t) {
    return 0.047 + 0.225 * (1 - t) + 0.725 * (1 - t) ** 4;
  }

  function facet(x0, y0, r0, x1, y1, r1, a, b, c, d) {
    // 相邻截面同向倾斜，在圆锥上形成螺旋形的色块。
    ctx.beginPath();
    ctx.moveTo(x0 + r0 * a, y0 - r0 * a * 0.13);
    ctx.lineTo(x0 + r0 * b, y0 - r0 * b * 0.13);
    ctx.lineTo(x1 + r1 * c, y1 - r1 * c * 0.13);
    ctx.lineTo(x1 + r1 * d, y1 - r1 * d * 0.13);
    ctx.closePath();
    ctx.fill();
  }

  // 分段收尖的气流。使用小凸色块，避免大椭圆描边随角度变化产生额外栅格缓存。
  function ribbon(x, y, radius, angle) {
    const rx = radius * 1.32;
    const ry = radius * 0.18;
    let lastX = x + rx * Math.cos(angle);
    let lastY = y + ry * Math.sin(angle) - 0.16 * (lastX - x);
    let lastWidth = 0;
    for (let i = 1; i <= 10; i++) {
      const a = angle + i * 0.21;
      const px = x + rx * Math.cos(a);
      const py = y + ry * Math.sin(a) - 0.16 * (px - x);
      const width = Math.max(1, radius * 0.038) * i * (10 - i) / 25;
      ctx.beginPath();
      ctx.moveTo(lastX, lastY);
      ctx.lineTo(px, py);
      ctx.lineTo(px, py + width);
      ctx.lineTo(lastX, lastY + lastWidth);
      ctx.closePath();
      ctx.fill();
      lastX = px; lastY = py; lastWidth = width;
    }
  }

  class Tornado extends Storm {
    advance(dt) {
      for (const p of this.pool.active) {
        p.y = (p.y + dt * p.speed * 0.19) % 1;
        p.angle = (p.angle + dt * p.speed * 4.5) % TWO_PI;
      }
    }

    paint(w, h, dx, dy, fade) {
      const { unit: u, phase, colors, style } = this;
      const x = w * 0.51 + dx;
      const y = h * style.top + dy;
      const length = h * style.foot - y;
      const size = u * style.radius;
      const foot = x + u * center(1, phase);
      const mouth = x + u * center(0, phase);
      ctx.fillStyle = colors.dust;
      ctx.globalAlpha = fade * 0.27;
      oval(w * 0.5, h * 1.15, w * 0.9, h * 0.27);
      ctx.fillStyle = colors.cloud;
      ctx.globalAlpha = fade * 0.46;
      oval(mouth, y - h * 0.08, size * 1.6, u * 0.18, -0.04);

      let x0 = mouth, y0 = y, r0 = size * radius(0);
      const turn = phase * 6;
      let edge = 0.52 * Math.sin(turn);
      for (let i = 1; i <= style.sections; i++) {
        const t = i / style.sections;
        const x1 = x + u * center(t, phase);
        const y1 = y + length * t;
        const r1 = size * radius(t);
        const next = 0.52 * Math.sin(turn + t * 15);
        ctx.globalAlpha = fade * (0.96 - 0.23 * t);
        ctx.fillStyle = colors.core;
        // 略微重叠底色，减弱相邻截面抗锯齿造成的亮缝。
        facet(x0, y0 - 0.25, r0, x1, y1, r1, -1, 1, 1, -1);
        ctx.fillStyle = colors.shade;
        ctx.globalAlpha = fade * (0.38 + next * 0.21);
        facet(x0, y0, r0, x1, y1, r1, -1, edge, next, -1);
        ctx.fillStyle = colors.light;
        ctx.globalAlpha = fade * (0.18 - next * 0.16);
        facet(x0, y0, r0, x1, y1, r1, edge, 1, 1, next);
        x0 = x1; y0 = y1; r0 = r1; edge = next;
      }

      // 云盖与气流采用扁椭圆，只有中心附近的云随漏斗摆动。
      ctx.fillStyle = colors.cloud;
      for (let i = 0; i < 6; i++) {
        ctx.globalAlpha = fade * (0.44 + 0.08 * (i % 3));
        const pull = (mouth - w * i / 5) * (0.065 + 0.055 * Math.sin(phase + i));
        oval(w * i / 5 + dx + pull,
          h * (-0.09 + 0.04 * Math.cos(phase + i * 3)), w * 0.34, h * 0.26);
      }
      ctx.globalAlpha = fade * 0.67;
      oval(mouth, y, size * 1.28, size * 0.19, -0.075);
      ctx.fillStyle = colors.light;
      ctx.globalAlpha = fade * 0.5;
      for (let i = 0; i < 7; i++) {
        const t = 0.065 + i * 0.108;
        ribbon(x + u * center(t, phase), y + length * t, size * radius(t), turn + i * 1.7);
      }
      for (let i = 0; i < 9; i++) {
        const a = phase * 3 + i * 2.4;
        ctx.fillStyle = i % 2 ? colors.dust : colors.core;
        ctx.globalAlpha = fade * 0.23;
        oval(foot + u * 0.12 * Math.cos(a), h * style.foot + u * 0.017 * Math.sin(a),
          u * (0.145 + 0.035 * Math.sin(a)), u * (0.035 + 0.018 * Math.cos(a)));
      }
      for (const p of this.pool.active) {
        const t = 1 - p.y * 0.92;
        const r = p.depth * (size * radius(t) + u * (0.04 + p.x * 0.13));
        const s = Math.max(0.7, u * p.depth * 0.0023);
        ctx.fillStyle = p.x > 0.7 ? colors.light : colors.shade;
        ctx.globalAlpha = fade * Math.sin(p.y * Math.PI) * (0.5 + 0.33 * Math.sin(p.angle));
        const px = x + u * center(t, phase) + r * Math.cos(p.angle);
        const py = y + length * t + r * 0.16 * Math.sin(p.angle);
        const vx = 2.2 * s * Math.cos(p.angle * 2);
        const vy = 2.2 * s * Math.sin(p.angle * 2);
        ctx.beginPath();
        ctx.moveTo(px - vx, py - vy);
        ctx.lineTo(px + vy * 0.52, py - vx * 0.52);
        ctx.lineTo(px + vx, py + vy);
        ctx.lineTo(px - vy * 0.3, py + vx * 0.3);
        ctx.fill();
      }
    }
  }

  class Sandstorm extends Storm {
    advance(dt) {
      const travel = dt * this.style.wind * (1 + 0.36 * Math.sin(this.phase * 3));
      for (const p of this.pool.active) {
        p.x = (p.x + travel * p.depth * p.speed) % 1;
      }
    }

    paint(w, h, dx, dy, fade) {
      const { unit: u, phase, colors, style } = this;
      const gust = Math.sin(phase);
      const x = w * 0.74 + dx * 0.5, y = h * 0.31 + dy * 0.5;
      const r = u * style.diskRadius;
      ctx.fillStyle = colors.glow;
      ctx.globalAlpha = fade * 0.14;
      oval(x, y, r * 2.25, r * 2.25);
      oval(x, y, r * 1.48, r * 1.48);
      ctx.fillStyle = colors.disk;
      ctx.globalAlpha = fade * (0.76 - gust * 0.15);
      oval(x, y, r, r);

      if (!this.isDay) {
        ctx.fillStyle = colors.shade;
        ctx.globalAlpha = fade * 0.16;
        oval(x - r * 0.37, y - r * 0.23, r * 0.22, r * 0.22);
        oval(x - r * 0.15, y + r * 0.47, r * 0.1, r * 0.1);
        oval(x + r * 0.4, y + r * 0.2, r * 0.15, r * 0.15);
      }

      // 沙墙从左侧逐级降低。前后层相位错开，阵风来时沙尘短暂掠过日月。
      const wallRadius = Math.max(w * 0.28, h * 0.24);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i === 1 ? colors.shade : colors.sand;
        ctx.globalAlpha = fade * (i === 1 ? 0.26 : 0.42 + gust * 0.07);
        for (let j = 0; j < 6; j++) {
          const a = phase * 2 + j * 2.1 + i;
          const cx = w * (j * 0.22 - 0.15 + i * 0.04 + 0.11 * Math.sin(phase - i * 0.38));
          const cy = h * (0.47 - gust * 0.06 + j * 0.104 + i * 0.134 + 0.05 * Math.cos(a));
          oval(cx + dx, cy + dy, wallRadius, h * (0.39 + 0.046 * Math.sin(a)));
        }
      }
      ctx.fillStyle = colors.shade;
      ctx.globalAlpha = fade * 0.34;
      oval(w * 0.9 + dx, h * 1.16, w * 0.79, h * 0.39);
      oval(w * 0.11 + dx, h * 1.12, w * 0.77, h * 0.28);
      for (const p of this.pool.active) {
        const px = (p.x * 1.2 - 0.1) * w + dx * p.depth;
        const py = (0.035 + p.y * (1.35 - p.y * 0.37)) * h + dy + u * 0.027 * Math.sin(phase * 6 + p.angle);
        const s = Math.max(0.6, u * 0.0015 * p.depth);
        const streak = p.speed > 1.15;
        ctx.fillStyle = p.angle < 4.2 ? colors.light : colors.shade;
        ctx.globalAlpha = fade * (0.35 + 0.14 * gust + p.y * 0.2) * (streak ? 0.72 : 1);
        if (streak) {
          ctx.beginPath();
          ctx.moveTo(px - 18 * s, py + s);
          ctx.lineTo(px + 18 * s, py - 2 * s);
          ctx.lineTo(px + 18 * s, py - 0.6 * s);
          ctx.fill();
        } else {
          ctx.fillRect(px, py, s * 3, s * 1.6);
        }
      }
    }
  }

  registerWeather("tornado", ({ sizes, isDay }) => new Tornado("tornado", sizes, isDay));
  registerWeather("sandstorm", ({ sizes, isDay }) => new Sandstorm("sandstorm", sizes, isDay));
})();
