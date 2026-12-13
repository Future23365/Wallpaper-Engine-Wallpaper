(() => {
  const { ctx, utils, getState, getFadeAlpha, registerWeather } = window.WeatherCommon;
  const { TWO_PI, rand, degToRad } = utils;
  const style = window.WeatherConfig.constants.SCENE_STYLES.galaxy;

  // 星带沿局部 X 轴铺开。宽度起伏和中央尘埃暗带共用同一条脊线。
  const ridge = t => 0.037 * Math.sin(t * 7) - 0.018 * Math.cos(t * 13);
  const spread = t => 0.105 + 0.125 * Math.exp(-14 * t * t) + 0.025 * Math.sin(15 * t);
  const phaseCount = 16;
  const segments = 26;

  function createFlare(x, y, r) {
    const path = new Path2D();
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
    return path;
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
      this.buildClouds(w);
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

    buildClouds(width) {
      // 逐段缓存凸四边形，避免整条凹多边形的光栅化开销。共用相邻端点，
      // 旋转和缩放时仍由主画布按实际分辨率绘制，无需放大低分辨率纹理。
      const scale = width > 0 ? ctx.canvas.width / width || 1 : 1;
      for (const layer of style.clouds) {
        const dust = layer.halfWidth !== undefined;
        const min = dust ? 0.25 : 0.53;
        const max = dust ? 1.4 : 1.18;
        // 相邻半透明边缘的抗锯齿覆盖率相乘，轻微重叠以减弱接缝。
        const overlap = layer.opacity / (6 * scale);
        const paths = [];
        let lastX, lastTop, lastBottom;
        for (let i = 0; i <= segments; i++) {
          const t = 2 * i / segments - 1;
          const x = t * this.span;
          const center = ridge(t) + layer.offset;
          const half = dust ? layer.halfWidth : layer.spread * spread(t);
          // 保证上下边不交叉，尤其是细窄的暗带。
          const top = (center - Math.max(0.002, half * rand(min, max) + rand(-0.012, 0.012))) * this.unit;
          const bottom = (center + Math.max(0.002, half * rand(min, max) + rand(-0.012, 0.012))) * this.unit;
          if (i > 0) {
            const path = new Path2D();
            path.moveTo(lastX - overlap, lastTop);
            path.lineTo(x, top);
            path.lineTo(x, bottom);
            path.lineTo(lastX - overlap, lastBottom);
            path.closePath();
            paths.push(path);
          }
          lastX = x;
          lastTop = top;
          lastBottom = bottom;
        }
        this.clouds.push({ layer, paths });
      }
    }

    configure(settings) {
      const count = Math.round(style.count * utils.clamp(settings.density, 0, 2));
      if (count === this.count) return;
      this.count = count;
      // 同一相位的星点散布在整幅画面。合并成大路径后，旋转时的光栅化
      // 范围过大。仅缓存坐标和四角星路径，降低密度时保留供下次复用。
      const unit = this.unit;
      for (let i = this.points.length; i < count; i++) {
        const t = rand(-1, 1);
        const field = i % 5 === 0;
        const y = field ? rand(-this.span, this.span)
          : unit * (ridge(t) + spread(t) * (rand(-1, 1) + rand(-1, 1)) * 0.7);
        const flare = i % 43 === 0;
        const r = flare ? unit * rand(0.0021, 0.0038)
          : Math.max(0.48, unit * rand(0.00045, field ? 0.0023 : 0.00155));
        const x = t * this.span;
        this.points.push({ x, y, r, flare: flare ? createFlare(x, y, r) : null,
          margin: (flare ? 3.2 * r : r) + 2 });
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
      const offsetY = unit * 0.012 * Math.sin(degToRad(rotation3D));
      const angle = this.angle + Math.sin(phase) * 0.105 + degToRad(rotation2D) * 0.19;
      ctx.translate(width * 0.5, height * 0.5 + offsetY);
      ctx.rotate(angle);
      for (let i = 0; i < this.clouds.length; i++) {
        const { layer, paths } = this.clouds[i];
        if (layer.halfWidth !== undefined) {
          ctx.save();
          ctx.translate(this.span * 0.105, 0);
          ctx.scale(this.span * 0.53, unit * 0.31);
          ctx.globalAlpha = fade * (0.83 + 0.10 * Math.cos(phase * 5));
          ctx.fillStyle = this.core;
          ctx.fillRect(-1, -1, 2, 2);
          ctx.restore();
        }
        ctx.save();
        ctx.translate(0, unit * 0.014 * Math.sin(phase * 2 + i * 2));
        ctx.globalAlpha = fade * layer.opacity;
        ctx.fillStyle = layer.color;
        for (const path of paths) ctx.fill(path);
        ctx.restore();
      }
      if (this.count) {
        const cos = Math.cos(angle), sin = Math.sin(angle);
        for (let i = 0; i < phaseCount; i++) {
          ctx.globalAlpha = fade * (0.62 + 0.31 * Math.sin(phase * (15 + i) + i * 2.4));
          ctx.fillStyle = style.colors[i % style.colors.length];
          // 保持原先的闪烁分组和叠色顺序，每组只设置一次颜色与透明度。
          for (let j = i; j < this.count; j += phaseCount) {
            // 用与画布一致的变换剔除视口外的星星，边界保留四角星的长轴。
            const star = this.points[j];
            if (Math.abs(star.x * cos - star.y * sin) > width * 0.5 + star.margin ||
                Math.abs(star.x * sin + star.y * cos + offsetY) > height * 0.5 + star.margin) continue;
            if (star.flare) {
              ctx.fill(star.flare);
            } else {
              // 普通星点直接画圆，避免为每颗星保留和提交独立 Path2D。
              ctx.beginPath();
              ctx.arc(star.x, star.y, star.r, 0, TWO_PI);
              ctx.fill();
            }
          }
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
