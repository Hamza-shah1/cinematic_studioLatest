// Off-main-thread Web Worker for generating procedural character batches & mood scans
// Keeps the main UI silky smooth on 8GB RAM laptops.

function mulberry32(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

self.addEventListener('message', (ev) => {
  const msg = ev.data || {};
  if (msg.type === 'count_variants') {
    const count = Math.max(1, Math.min(10000, Number(msg.count) || 600));
    const styles = { cartoon: 0, horror: 0, documentary: 0 };
    const list = ['cartoon', 'horror', 'documentary'];
    const t0 = performance.now();
    for (let i = 1; i <= count; i += 1) {
      const rng = mulberry32(i * 9301 + 49297);
      const st = msg.style && msg.style !== 'all' ? msg.style : list[Math.floor(rng() * 3)];
      styles[st] = (styles[st] || 0) + 1;
    }
    const elapsedMs = Math.round(performance.now() - t0);
    self.postMessage({
      type: 'count_variants_done',
      count,
      styles,
      elapsedMs,
      approxKb: Math.round((count * 640) / 1024),
    });
  }
});
