(() => {
  // 每个景深层独立保留峰值容量。改变密度只增减活跃区间，已有粒子继续运动。
  class ParticlePool {
    constructor(baseCount, create, layers = 1) {
      this.baseCount = baseCount;
      this.create = create;
      this.layers = Array.from({ length: layers }, () => []);
      this.active = [];
      this.count = -1;
    }

    setDensity(density) {
      const scale = Math.max(0, Math.min(2, Number(density) || 0));
      const count = Math.round(this.baseCount * scale);
      if (count === this.count) return;
      this.count = count;
      const layers = this.layers;
      let start = 0;
      for (let layer = 0; layer < layers.length; layer++) {
        // 保留原先 floor(i * layers / count) 的颜色、大小和绘制顺序。
        const end = Math.ceil((layer + 1) * count / layers.length);
        const pool = layers[layer];
        for (let i = start; i < end; i++) {
          const index = i - start;
          if (index === pool.length) pool.push(this.create(layer, index));
          this.active[i] = pool[index];
        }
        start = end;
      }
      this.active.length = count;
    }
  }

  window.WeatherParticles = ParticlePool;
})();
