(() => {
  const { ctx, utils, getState, getFadeAlpha, registerWeather } = window.WeatherCommon;
  const { TWO_PI, rand, degToRad } = utils;
  const style = window.WeatherConfig.constants.SCENE_STYLES.galaxy;

  // 星带沿局部 X 轴铺开。宽度起伏和中央尘埃暗带共用同一条脊线。
  const ridge = t => 0.037 * Math.sin(t * 7) - 0.018 * Math.cos(t * 13);
  const spread = t => 0.105 + 0.125 * Math.exp(-14 * t * t) + 0.025 * Math.sin(15 * t);
  const palette = ["#657CFF", "#9987FF", "#BA8CFF", "#FFABD7", "#FFE1C0"];

  function addStar(path, x, y, r, flare) {
    if (!flare) {
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, TWO_PI);
      return;
    }
    // 四角星的长轴与短轴使用不同长度，点缀星带中较亮的星体。
    path.moveTo(x, y - 3.2 * r);
    path.lineTo(x + 0.55 * r, y - 0.55 * r);
    path.lineTo(x + 2.4 * r, y);
    path.lineTo(x + 0.55 * r, y + 0.55 * r);
    path.lineTo(x, y + 3.2 * r);
    path.lineTo(x - 0.55 * r, y + 0.55 * r);
    path.lineTo(x - 2.4 * r, y);
    path.lineTo(x - 0.55 * r, y - 0.55 * r);
    path.closePath();
  }

  class Galaxy {
    constructor([w, h]) {
      this.unit = Math.min(w, h);
      this.span = Math.hypot(w, h) * 0.58;
      this.angle = Math.atan2(h * style.tilt, w * 0.56);
      this.time = 0;
      this.count = -1;
      this.points = [];
      this.clouds = [];
      this.buildClouds();
      const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      core.addColorStop(0, "#FFF1C9CE");
      core.addColorStop(0.24, "#FFABE080");
      core.addColorStop(0.65, "#9A68F03D");
      core.addColorStop(1, "#756BF000");
      this.core = core;
      const tail = ctx.createLinearGradient(-1, 0, 0, 0);
      tail.addColorStop(0, "#DCEDFF00");
      tail.addColorStop(1, "#FFF9E6");
      this.tail = tail;
    }

    buildClouds() {
      // 带状多边形仅在建立场景时构造；半透明叠色形成有棱角的星云层次。
      const unit = this.unit;
      for (let layer = 0; layer < 10; layer++) {
        const dust = layer >= 8;
        const path = new Path2D();
        const half = dust ? 0.014 : (1.65 - layer * 0.17);
        const shift = dust ? 0.012 : (layer % 2 ? 1 : -1) * 0.035;
        for (const side of [-1, 1]) {
          for (let i = 0; i <= 26; i++) {
            const t = side * (1 - i / 13);
            const extent = dust ? half * rand(0.25, 1.4) : half * spread(t) * rand(0.53, 1.18);
            const y = ridge(t) + shift + side * extent + rand(-0.012, 0.012);
            path.lineTo(t * this.span, y * unit);
          }
        }
        path.closePath();
        this.clouds.push({
          path, color: dust ? "#172457" : palette[Math.floor(layer / 2)],
          opacity: dust ? 0.33 : 0.085 + layer * 0.007,
        });
      }
    }

    configure(settings) {
      const count = Math.round(style.count * utils.clamp(settings.density, 0, 2));
      if (count === this.count) return;
      this.count = count;
      // 亮度相近的星点按相位合并，避免每帧逐颗构建上千条路径。
      this.groups = Array.from({ length: 16 }, () => new Path2D());
      const unit = this.unit;
      for (let i = 0; i < count; i++) {
        if (i === this.points.length) {
          const t = rand(-1, 1);
          const field = i % 5 === 0;
          const y = field ? rand(-this.span, this.span)
            : unit * (ridge(t) + spread(t) * (rand(-1, 1) + rand(-1, 1)) * 0.7);
          const flare = i % 43 === 0;
          const r = flare ? unit * rand(0.0021, 0.0038)
            : Math.max(0.48, unit * rand(0.00045, field ? 0.0023 : 0.00155));
          this.points.push({ x: t * this.span, y, r, flare });
        }
        const point = this.points[i];
        addStar(this.groups[i % 16], point.x, point.y, point.r, point.flare);
      }
    }

    update(interval) {
      this.time = (this.time + interval / 1000) % style.period;
    }

    draw() {
      const { width, height, rotation2D, rotation3D } = getState();
      const phase = this.time * TWO_PI / style.period;
      const fade = getFadeAlpha();
      const unit = this.unit;
      ctx.save();
      ctx.translate(width * 0.5, height * 0.5 + unit * 0.012 * Math.sin(degToRad(rotation3D)));
      ctx.rotate(this.angle + Math.sin(phase) * 0.105 + degToRad(rotation2D) * 0.19);
      for (let i = 0; i < this.clouds.length; i++) {
        if (i === 8) {
          ctx.save();
          ctx.translate(this.span * 0.105, 0);
          ctx.scale(this.span * 0.53, unit * 0.31);
          ctx.globalAlpha = fade * (0.83 + 0.10 * Math.cos(phase * 5));
          ctx.fillStyle = this.core;
          ctx.fillRect(-1, -1, 2, 2);
          ctx.restore();
        }
        const cloud = this.clouds[i];
        ctx.save();
        ctx.translate(0, unit * 0.014 * Math.sin(phase * 2 + i));
        ctx.globalAlpha = fade * cloud.opacity;
        ctx.fillStyle = cloud.color;
        ctx.fill(cloud.path);
        ctx.restore();
      }
      if (this.count) {
        for (let i = 0; i < this.groups.length; i++) {
          ctx.globalAlpha = fade * (0.62 + 0.31 * Math.sin(phase * (15 + i) + i * 2.4));
          ctx.fillStyle = style.colors[i % style.colors.length];
          ctx.fill(this.groups[i]);
        }
      }
      ctx.restore();

      // 流星沿短斜线穿过星带，尾迹由同一个渐变缩放得到。
      const t = (this.time + 5.6) % 8;
      if (this.count && t < 1.35) {
        const k = t / 1.35;
        const slot = Math.floor((this.time + 5.6) / 8) % 3;
        ctx.save();
        ctx.translate(width * (0.26 + slot * 0.24) + unit * (0.18 - k * 0.5),
          height * (0.08 + k * 0.42));
        ctx.rotate(2.46);
        ctx.scale(unit * 0.165, 1);
        ctx.fillStyle = this.tail;
        ctx.globalAlpha = fade * Math.sin(Math.PI * k);
        ctx.fillRect(-1, 0, 1, Math.max(1, unit * 0.002));
        ctx.restore();
      }
    }
  }

  registerWeather("galaxy", ({ sizes }) => new Galaxy(sizes));
})();
