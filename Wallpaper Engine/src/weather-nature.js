(() => {
  const { ctx, getState, getFadeAlpha, registerWeather, pointer, utils } = window.WeatherCommon;
  const { SCENE_STYLES } = window.WeatherConfig.constants;
  const { TWO_PI, rand, degToRad } = utils;

  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.fill();
  }

  // 轮廓只构造一次。花瓣的顶端有凹口，枫叶中心沿叶脉折出深色半面。
  const petal = new Path2D("M0 1 C-0.82 0.44 -0.9 -0.65 -0.18 -1 L0 -0.68 L0.21 -1 C0.96 -0.58 0.7 0.53 0 1Z");
  const petalFold = new Path2D("M0 1 Q0.32 0.13 0 -0.68 L0.21 -1 C0.96 -0.58 0.7 0.53 0 1Z");
  const maple = new Path2D("M0 -1 L0.16 -0.55 L0.32 -0.63 L0.24 -0.10 L0.61 -0.46 L0.64 -0.26 L1 -0.32 L0.81 0.07 L0.96 0.13 L0.43 0.42 L0.54 0.62 L0.035 0.53 L0.026 1 L-0.026 1 L-0.035 0.53 L-0.54 0.62 L-0.43 0.42 L-0.96 0.13 L-0.81 0.07 L-1 -0.32 L-0.64 -0.26 L-0.61 -0.46 L-0.24 -0.1 L-0.32 -0.63 L-0.16 -0.55Z");
  const mapleFold = new Path2D("M0 -1 L0.16 -0.55 L0.32 -0.63 L0.24 -0.10 L0.61 -0.46 L0.64 -0.26 L1 -0.32 L0.81 0.07 L0.96 0.13 L0.43 0.42 L0.54 0.62 L0 0.53Z");

  const canopy = [
    [-0.03, -0.18, 0.57], [0.25, -0.34, 0.47], [0.96, -0.36, 0.61],
    [0.05, -0.3, 0.51], [0.85, -0.31, 0.46], [1.06, -0.09, 0.48],
  ];

  class NatureScene {
    constructor(kind, sizes, isDay) {
      this.kind = kind;
      this.style = SCENE_STYLES[kind];
      this.day = isDay;
      this.unit = Math.min(...sizes);
      this.phase = 0;
      this.pool = new WeatherParticles(this.style.count, (_, i) => this.create(i));
      if (kind === "sakura" || kind === "maple") {
        this.shape = kind === "sakura" ? petal : maple;
        this.fold = kind === "sakura" ? petalFold : mapleFold;
      }
    }

    create(i) {
      const depth = rand(0.45, 1.15);
      const particle = {
        x: Math.random(), y: Math.random(), depth, angle: rand(0, TWO_PI),
        speed: rand(0.68, 1.34), progress: Math.random(),
      };
      if (this.style.colors) particle.color = this.style.colors[i % this.style.colors.length];
      if (this.kind === "firefly") {
        particle.dx = particle.dy = 0;
        particle.radius = this.unit * depth * 0.004;
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, particle.radius * 9);
        glow.addColorStop(0, particle.color + "BD");
        glow.addColorStop(0.32, particle.color + "43");
        glow.addColorStop(1, particle.color + "00");
        particle.glow = glow;
      }
      return particle;
    }

    configure(settings) {
      this.pool.setDensity(settings.density);
      this.hasMotion = this.pool.count > 0 || !!this.shape;
    }

    update(interval) {
      const dt = interval / (this.style.period * 1000);
      this.phase = (this.phase + dt * TWO_PI) % TWO_PI;
      const { width, height } = getState();
      const breeze = 0.32 + 0.18 * Math.sin(this.phase * 2);
      const damping = 1 - Math.exp(-interval / 180);
      for (const p of this.pool.active) {
        if (this.shape) {
          // 在画外环绕，避免翻转到画面边缘时出现半片叶子。
          p.y += dt * p.speed * (0.9 + p.depth);
          p.x += dt * breeze * p.depth;
          if (p.y > 1.10) {
            p.y -= 1.2;
            p.x = Math.random();
          }
          if (p.x > 1.15) p.x -= 1.3;
          p.angle = (p.angle + dt * TWO_PI * p.speed * 3) % TWO_PI;
        } else if (this.kind === "firefly") {
          p.angle = (p.angle + dt * TWO_PI * p.speed) % TWO_PI;
          const x = p.x * width + Math.sin(p.angle * 2) * this.unit * 0.062;
          const y = (0.16 + p.y * 0.78) * height + Math.cos(p.angle * 3) * this.unit * 0.045;
          let dx = 0, dy = 0;
          if (pointer.active) {
            const vx = x - pointer.x;
            const vy = y - pointer.y;
            const radius = this.unit * this.style.avoidance;
            const distance = Math.hypot(vx, vy);
            if (distance < radius) {
              const push = (radius - distance) / Math.max(distance, 1) * 0.65;
              dx = vx * push;
              dy = vy * push;
            }
          }
          p.dx += (dx - p.dx) * damping;
          p.dy += (dy - p.dy) * damping;
          p.cx = x + p.dx;
          p.cy = y + p.dy;
        } else {
          p.progress += dt * p.speed;
          if (p.progress >= 1) {
            p.progress %= 1;
            p.x = Math.random();
            p.y = Math.random();
          }
        }
      }
    }

    draw() {
      const { width, height, rotation2D, rotation3D } = getState();
      const fade = getFadeAlpha();
      const dx = this.unit * Math.sin(degToRad(rotation2D)) * 0.2;
      const dy = -this.unit * Math.sin(degToRad(rotation3D)) * 0.2;
      ctx.save();
      if (this.shape) this.drawLeaves(width, height, dx, dy, fade);
      else if (this.kind === "firefly") this.drawLights(width, height, dx, dy, fade);
      else this.drawRipples(width, height, dx, dy, fade);
      ctx.restore();
    }

    drawLeaves(w, h, dx, dy, fade) {
      if (!this.day) {
        ctx.fillStyle = "#FFF4D1";
        for (let i = 3; i >= 1; i--) {
          ctx.globalAlpha = fade * (i === 1 ? 0.94 : 0.09);
          circle(w * 0.66 + dx, h * 0.28 + dy, this.unit * (0.04 + i * 0.036));
        }
      }
      ctx.fillStyle = this.kind === "maple" ? "#AC3141" : "#FFACD6";
      for (let i = 0; i < canopy.length; i++) {
        const [x, y, r] = canopy[i];
        ctx.globalAlpha = fade * (i < 3 ? 0.24 : 0.15);
        circle(x * w + dx + this.unit * 0.025 * Math.sin(this.phase + i), y * this.unit + dy, r * this.unit);
      }
      for (const p of this.pool.active) {
        const size = this.unit * this.style.size * p.depth;
        const x = w * p.x + dx * p.depth + this.unit * 0.062 * Math.sin(p.angle);
        const y = h * p.y + dy * p.depth + this.unit * 0.025 * Math.cos(2 * p.angle);
        if (x < -size || x > w + size || y < -size || y > h + size) continue;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.angle + this.phase);
        ctx.scale(size * (0.12 + 0.88 * Math.cos(2 * p.angle)), size);
        const opacity = fade * (0.34 + p.depth * 0.55);
        ctx.globalAlpha = opacity;
        ctx.fillStyle = p.color;
        ctx.fill(this.shape);
        ctx.globalAlpha = opacity * 0.34;
        ctx.fillStyle = this.kind === "maple" ? "#A12F43" : "#FFFFFF";
        ctx.fill(this.fold);
        ctx.restore();
      }
    }

    drawLights(w, h, dx, dy, fade) {
      ctx.fillStyle = "#052A35";
      for (let i = 0; i < canopy.length; i++) {
        const [x, y, r] = canopy[i];
        ctx.globalAlpha = fade * 0.34;
        circle(x * w + dx, h - y * this.unit + dy, this.unit * r);
      }
      for (const p of this.pool.active) {
        const pulse = 0.5 + 0.5 * Math.sin(p.angle * 7);
        ctx.save();
        ctx.translate(p.cx + dx * p.depth, p.cy + dy * p.depth);
        ctx.globalAlpha = fade * (0.13 + 0.87 * pulse);
        ctx.fillStyle = p.glow;
        const edge = p.radius * 9;
        ctx.fillRect(-edge, -edge, 2 * edge, 2 * edge);
        ctx.fillStyle = p.color;
        circle(0, 0, p.radius * (0.75 + pulse * 0.36));
        ctx.restore();
      }
    }

    drawRipples(w, h, dx, dy, fade) {
      ctx.strokeStyle = this.day ? "#EDFFFF" : "#A4E6FF";
      ctx.fillStyle = ctx.strokeStyle;
      for (const p of this.pool.active) {
        const x = p.x * w + dx * p.depth;
        const y = p.y * h + dy * p.depth;
        const max = this.style.radius * this.unit * p.depth;
        for (let i = 0; i < 3; i++) {
          const t = p.progress - i * 0.092;
          if (t <= 0) break;
          const radius = max * (1 - (1 - t) ** 2);
          ctx.globalAlpha = fade * (0.76 - i * 0.17) * (1 - t) ** 2;
          ctx.lineWidth = Math.max(0.8, this.unit * (0.0022 - 0.001 * t));
          ctx.beginPath();
          ctx.ellipse(x, y, radius, radius * 0.57, 0, 0, TWO_PI);
          ctx.stroke();
        }
        if (p.progress < 0.14) {
          const t = p.progress / 0.14;
          ctx.globalAlpha = fade * (1 - t);
          circle(x, y - Math.sin(Math.PI * t) * max * 0.13, this.unit * 0.004 * p.depth);
        }
      }
    }
  }

  for (const kind of ["sakura", "maple", "firefly", "ripple"]) {
    registerWeather(kind, ({ sizes, isDay }) => new NatureScene(kind, sizes, isDay));
  }
})();
