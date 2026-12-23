// AutoDraw-Style Rapid Smart Shapes & Documentary Callout Iconography (Zero dependencies)

export const SMART_SHAPES = [
  'none',
  'arrow_callout',
  'map_pin',
  'speech_bubble',
  'evidence_card',
  'lightning_bolt',
  'warning_triangle',
  'magnifying_glass',
  'chart_sparkline',
];

export function drawSmartShape(ctx, shape, x, y, size = 42, color = '#fbbf24', t = 0) {
  if (!shape || shape === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.08);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const pulse = 1 + Math.sin(t * 4) * 0.06;
  ctx.scale(pulse, pulse);

  if (shape === 'arrow_callout') {
    ctx.beginPath();
    ctx.moveTo(-size * 0.7, size * 0.25);
    ctx.quadraticCurveTo(-size * 0.1, -size * 0.35, size * 0.55, -size * 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size * 0.58, -size * 0.1);
    ctx.lineTo(size * 0.25, -size * 0.32);
    ctx.lineTo(size * 0.32, size * 0.12);
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'map_pin') {
    ctx.beginPath();
    ctx.arc(0, -size * 0.28, size * 0.34, Math.PI, 0);
    ctx.quadraticCurveTo(size * 0.34, size * 0.1, 0, size * 0.56);
    ctx.quadraticCurveTo(-size * 0.34, size * 0.1, -size * 0.34, -size * 0.28);
    ctx.fill();
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(0, -size * 0.28, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'speech_bubble') {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.1, size * 0.68, size * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-size * 0.18, size * 0.3);
    ctx.lineTo(-size * 0.38, size * 0.56);
    ctx.lineTo(size * 0.08, size * 0.32);
    ctx.fill();
    ctx.stroke();
  } else if (shape === 'evidence_card') {
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.fillRect(-size * 0.65, -size * 0.45, size * 1.3, size * 0.9);
    ctx.strokeRect(-size * 0.65, -size * 0.45, size * 1.3, size * 0.9);
    ctx.fillStyle = color;
    ctx.fillRect(-size * 0.48, -size * 0.25, size * 0.62, size * 0.12);
    ctx.fillStyle = 'rgba(226,232,240,0.72)';
    ctx.fillRect(-size * 0.48, -size * 0.02, size * 0.92, size * 0.08);
    ctx.fillRect(-size * 0.48, size * 0.14, size * 0.78, size * 0.08);
  } else if (shape === 'lightning_bolt') {
    ctx.beginPath();
    ctx.moveTo(size * 0.12, -size * 0.6);
    ctx.lineTo(-size * 0.28, size * 0.02);
    ctx.lineTo(size * 0.04, size * 0.02);
    ctx.lineTo(-size * 0.14, size * 0.62);
    ctx.lineTo(size * 0.3, -size * 0.08);
    ctx.lineTo(-size * 0.02, -size * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'warning_triangle') {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.56);
    ctx.lineTo(size * 0.56, size * 0.46);
    ctx.lineTo(-size * 0.56, size * 0.46);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.22);
    ctx.lineTo(0, size * 0.14);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, size * 0.29, size * 0.055, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'magnifying_glass') {
    ctx.beginPath();
    ctx.arc(-size * 0.14, -size * 0.14, size * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size * 0.12, size * 0.12);
    ctx.lineTo(size * 0.52, size * 0.52);
    ctx.stroke();
  } else if (shape === 'chart_sparkline') {
    ctx.beginPath();
    ctx.moveTo(-size * 0.62, size * 0.34);
    ctx.lineTo(-size * 0.25, -size * 0.02);
    ctx.lineTo(size * 0.06, size * 0.18);
    ctx.lineTo(size * 0.58, -size * 0.38);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(size * 0.58, -size * 0.38, size * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBackgroundFromSeed(ctx, bp, W, H, camX = 0, camY = 0) {
  const pal = bp?.palette || { skyTop: '#0f172a', skyBot: '#1e3a5f', horizon: '#0f172a', mid: '#1e293b', fg: '#0b1120', light: '#38bdf8', accent: '#10b981' };
  const layers = bp?.layers || {};
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(1, pal.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Sky grid / sun
  ctx.save();
  ctx.translate(-camX * 0.2, -camY * 0.2);
  if (layers.sky?.type === 'gradient_grid') {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = -64; x < W + 128; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W + 128, y); ctx.stroke(); }
  }
  ctx.fillStyle = pal.light + '44';
  ctx.beginPath();
  ctx.arc(W * (layers.sky?.sunX || 0.72), H * 0.24, H * (layers.sky?.sunSize || 0.1), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Horizon silhouettes
  ctx.save();
  ctx.translate(-camX * (layers.horizon?.parallax || 0.28), -camY * 0.24);
  ctx.fillStyle = pal.horizon;
  ctx.beginPath();
  ctx.moveTo(-120, H);
  if (layers.horizon?.silhouette === 'skyline') {
    for (let x = -120; x < W + 160; x += 72) {
      const bh = H * (0.28 + Math.abs(Math.sin(x * 0.03 + (bp?.seed || 1))) * 0.22);
      ctx.lineTo(x, H - bh);
      ctx.lineTo(x + 54, H - bh);
      ctx.lineTo(x + 54, H * 0.68);
    }
  } else {
    for (let x = -120; x <= W + 160; x += 96) {
      ctx.lineTo(x, H * 0.62 + Math.sin(x * 0.012 + (bp?.seed || 1)) * H * 0.09);
    }
  }
  ctx.lineTo(W + 160, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Midground motifs
  ctx.save();
  ctx.translate(-camX * (layers.midground?.parallax || 0.56), -camY * 0.35);
  ctx.fillStyle = pal.mid;
  const motif = layers.midground?.motif || 'street';
  const count = Math.max(3, Math.min(9, layers.midground?.density || 5));
  for (let i = 0; i < count; i += 1) {
    const mx = (i / Math.max(1, count - 1)) * W;
    if (motif === 'forest') {
      ctx.fillRect(mx - 8, H * 0.26, 16, H * 0.52);
      ctx.beginPath();
      ctx.arc(mx, H * 0.32, H * 0.09, 0, Math.PI * 2);
      ctx.fill();
    } else if (motif === 'historical_map') {
      ctx.strokeStyle = pal.accent + '66';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, H * 0.45, H * 0.14, 0, Math.PI * 2);
      ctx.stroke();
    } else if (motif === 'horror_room' || motif === 'interior') {
      ctx.fillRect(mx - 12, H * 0.12, 24, H * 0.68);
    } else {
      const h = H * (0.18 + (i % 3) * 0.09);
      ctx.fillRect(mx - 28, H * 0.72 - h, 56, h);
      ctx.fillStyle = pal.accent + '44';
      ctx.fillRect(mx - 20, H * 0.72 - h + 10, 40, 5);
      ctx.fillStyle = pal.mid;
    }
  }
  ctx.restore();

  // Foreground ground
  const groundY = H * (layers.foreground?.groundY || 0.74);
  ctx.fillStyle = pal.fg;
  ctx.fillRect(-160, groundY, W + 320, H - groundY + 120);
  ctx.fillStyle = pal.accent + '30';
  ctx.fillRect(0, groundY, W, 3);

  // Warm interior doorway/arch framing (Cocotoon storytelling frame)
  if (motif === 'interior' || motif === 'horror_room') {
    ctx.save();
    const frameW = W * 0.08;
    ctx.fillStyle = motif === 'horror_room' ? 'rgba(2,6,23,0.72)' : 'rgba(69,26,3,0.68)';
    ctx.fillRect(0, 0, frameW, H);
    ctx.fillRect(W - frameW, 0, frameW, H);
    ctx.fillRect(0, 0, W, H * 0.07);
    if (motif === 'interior') {
      const warm = ctx.createRadialGradient(W * 0.16, H * 0.4, 8, W * 0.16, H * 0.4, W * 0.34);
      warm.addColorStop(0, 'rgba(253,230,138,0.22)');
      warm.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = warm;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  // Lush Jungle Toons hanging vines along upper border
  if (motif === 'forest') {
    ctx.save();
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      const vx = ((i + 0.4) / 6) * W - camX * 0.4;
      const vl = H * (0.14 + (i % 3) * 0.06);
      ctx.beginPath();
      ctx.moveTo(vx, 0);
      ctx.quadraticCurveTo(vx + (i % 2 ? 12 : -12), vl * 0.5, vx + (i % 2 ? -6 : 6), vl);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// Pooled deterministic weather particle overlay (zero per-frame heap allocations)
export function drawWeatherParticles(ctx, weather, W, H, t = 0, lowRam = false) {
  if (!weather || weather === 'none') return;
  const maxN = lowRam ? 22 : 52;
  ctx.save();
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(186,230,253,0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < maxN; i += 1) {
      const rx = ((i * 73 + t * 180) % (W + 80)) - 40;
      const ry = ((i * 119 + t * 440) % (H + 60)) - 30;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 22);
    }
    ctx.stroke();
    // Soft ground splash ripples
    ctx.strokeStyle = 'rgba(224,242,254,0.34)';
    ctx.lineWidth = 1;
    const gy = H * 0.78;
    for (let i = 0; i < (lowRam ? 5 : 10); i += 1) {
      const sx = ((i * 149 + Math.floor(t * 2) * 37) % W);
      const phase = (t * 2.4 + i * 0.37) % 1;
      ctx.beginPath();
      ctx.ellipse(sx, gy + (i % 3) * 14, 4 + phase * 14, 1.8 + phase * 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (weather === 'fog') {
    for (let i = 0; i < (lowRam ? 3 : 5); i += 1) {
      const fx = ((t * 14 * (i % 2 ? 1 : -1) + i * W * 0.3) % (W * 1.4)) - W * 0.2;
      const fy = H * (0.48 + i * 0.08);
      const g = ctx.createRadialGradient(fx, fy, 10, fx, fy, W * 0.32);
      g.addColorStop(0, 'rgba(203,213,225,0.16)');
      g.addColorStop(1, 'rgba(203,213,225,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  } else if (weather === 'fireflies') {
    for (let i = 0; i < (lowRam ? 12 : 24); i += 1) {
      const fx = ((i * 97 + Math.sin(t * 0.7 + i) * 36) % W + W) % W;
      const fy = H * (0.28 + ((i * 31) % 50) / 100) + Math.cos(t * 1.1 + i * 0.8) * 14;
      const a = 0.25 + 0.65 * Math.abs(Math.sin(t * 2.2 + i));
      ctx.fillStyle = `rgba(253,224,71,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'dust') {
    ctx.fillStyle = 'rgba(254,243,199,0.28)';
    for (let i = 0; i < (lowRam ? 14 : 28); i += 1) {
      const dx = ((i * 89 + t * 18) % W);
      const dy = ((i * 53 + Math.sin(t + i) * 18) % H + H) % H;
      ctx.beginPath();
      ctx.arc(dx, dy, 1.4 + (i % 2) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'sparks') {
    ctx.fillStyle = 'rgba(251,146,60,0.68)';
    for (let i = 0; i < (lowRam ? 12 : 26); i += 1) {
      const sx = ((i * 113 + Math.sin(t * 3 + i) * 28) % W + W) % W;
      const sy = H - ((i * 67 + t * 130) % H);
      ctx.fillRect(sx, sy, 2, 4);
    }
  }
  ctx.restore();
}

