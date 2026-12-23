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

function isDarkHex(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) < 42;
}

export function drawBackgroundFromSeed(ctx, bp, W, H, camX = 0, camY = 0) {
  const rawPal = bp?.palette || { skyTop: '#0f172a', skyBot: '#1e3a5f', horizon: '#0f172a', mid: '#1e293b', fg: '#0b1120', light: '#38bdf8', accent: '#10b981' };
  const isHorror = bp?.style === 'horror' || isDarkHex(rawPal.skyBot);
  // Lift muddy near-black horror palettes into readable midnight indigo / slate cinematic moonlight
  const pal = isHorror ? {
    ...rawPal,
    skyTop: isDarkHex(rawPal.skyTop) ? '#0c1630' : rawPal.skyTop,
    skyBot: isDarkHex(rawPal.skyBot) ? '#273c66' : rawPal.skyBot,
    horizon: isDarkHex(rawPal.horizon) ? '#182644' : rawPal.horizon,
    mid: isDarkHex(rawPal.mid) ? '#1f2e4d' : rawPal.mid,
    fg: isDarkHex(rawPal.fg) ? '#121a2d' : rawPal.fg,
    light: rawPal.light || '#bae6fd',
    accent: rawPal.accent || '#fbbf24',
  } : rawPal;
  const layers = bp?.layers || {};
  const motif = layers.midground?.motif || 'street';
  const groundY = H * (layers.foreground?.groundY || 0.74);

  // 1. Rich sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.68, pal.skyBot);
  grad.addColorStop(1, pal.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 2. Sky grid / Moon with atmospheric halo / Drifting storm clouds (0.2x parallax)
  ctx.save();
  ctx.translate(-camX * 0.2, -camY * 0.2);
  if (layers.sky?.type === 'gradient_grid') {
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let x = -64; x < W + 128; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W + 128, y); ctx.stroke(); }
  }
  const moonX = W * (layers.sky?.sunX || 0.72);
  const moonY = H * 0.22;
  const moonR = H * (layers.sky?.sunSize || 0.085);
  const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.35, moonX, moonY, moonR * 4.2);
  halo.addColorStop(0, isHorror ? 'rgba(224,242,254,0.85)' : pal.light + 'aa');
  halo.addColorStop(0.28, isHorror ? 'rgba(125,211,252,0.34)' : pal.light + '44');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isHorror ? '#e0f2fe' : '#fef9c3';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 0.92, 0, Math.PI * 2);
  ctx.fill();

  if (isHorror) {
    // Stylized storm clouds layered across the moonlit sky
    ctx.fillStyle = 'rgba(15,23,42,0.28)';
    const cloudDefs = [
      [0.14, 0.16, 0.14], [0.24, 0.14, 0.11], [0.58, 0.25, 0.15],
      [0.78, 0.19, 0.12], [0.88, 0.24, 0.13],
    ];
    for (const [cx, cy, cr] of cloudDefs) {
      ctx.beginPath();
      ctx.ellipse(W * cx, H * cy, W * cr, H * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle twinkling stars high in sky
    ctx.fillStyle = 'rgba(226,232,240,0.45)';
    for (let i = 0; i < 18; i += 1) {
      const sx = ((i * 197 + (bp?.seed || 3) * 31) % 100) / 100 * W;
      const sy = ((i * 83 + 17) % 38) / 100 * H;
      ctx.fillRect(sx, sy, i % 3 === 0 ? 2.5 : 1.5, i % 3 === 0 ? 2.5 : 1.5);
    }
  }
  ctx.restore();

  // 3. Horror Room / Abandoned Hallway interior (perspective walls, ROOM 13 door, sconces, god-rays)
  if (motif === 'horror_room') {
    ctx.save();
    ctx.translate(-camX * 0.4, -camY * 0.2);
    // Warm slate interior wall backdrop + wood wainscoting
    const wg = ctx.createLinearGradient(0, 0, 0, groundY);
    wg.addColorStop(0, '#131d33');
    wg.addColorStop(1, '#263656');
    ctx.fillStyle = wg;
    ctx.fillRect(-120, 0, W + 240, groundY);
    ctx.fillStyle = '#1b263d';
    ctx.fillRect(-120, groundY * 0.62, W + 240, groundY * 0.38);
    ctx.fillStyle = '#3b4e70';
    ctx.fillRect(-120, groundY * 0.62, W + 240, 4);

    // Tall arched hallway windows casting diagonal blue moonlight beams
    const winXs = [W * 0.19, W * 0.81];
    for (const wx of winXs) {
      ctx.fillStyle = '#38bdf8';
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.moveTo(wx - 34, H * 0.14);
      ctx.lineTo(wx + 34, H * 0.14);
      ctx.lineTo(wx + 125, groundY);
      ctx.lineTo(wx - 80, groundY);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#0c1c3a';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(wx - 36, H * 0.13, 72, H * 0.36, [34, 34, 2, 2]) : ctx.rect(wx - 36, H * 0.13, 72, H * 0.36);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(186,230,253,0.45)';
      ctx.fillRect(wx - 28, H * 0.19, 24, H * 0.27);
      ctx.fillRect(wx + 4, H * 0.19, 24, H * 0.27);
    }

    // Center Iconic "ROOM 13" wooden door with eerie warm light leaking under the crack
    const dw = Math.min(200, W * 0.16);
    const dh = groundY * 0.72;
    const dx = W * 0.5 - dw * 0.5;
    const dy = groundY - dh;
    const doorLeak = ctx.createRadialGradient(W * 0.5, groundY + 6, 8, W * 0.5, groundY + 6, dw * 1.15);
    doorLeak.addColorStop(0, 'rgba(251,146,60,0.48)');
    doorLeak.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = doorLeak;
    ctx.fillRect(dx - dw, dy, dw * 3, dh + 110);

    ctx.fillStyle = '#3b1d14';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.fillRect(dx, dy, dw, dh);
    ctx.strokeRect(dx, dy, dw, dh);
    // Door panels
    ctx.strokeStyle = '#5c2d1f';
    ctx.lineWidth = 3;
    ctx.strokeRect(dx + 16, dy + 22, dw - 32, dh * 0.35);
    ctx.strokeRect(dx + 16, dy + dh * 0.46, dw - 32, dh * 0.4);
    // Brass Room 13 plaque
    ctx.fillStyle = '#eab308';
    ctx.fillRect(W * 0.5 - 48, dy + 42, 96, 26);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.strokeRect(W * 0.5 - 48, dy + 42, 96, 26);
    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ROOM 13', W * 0.5, dy + 55);
    // Golden door knob + under-door glow strip
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(dx + dw - 24, dy + dh * 0.56, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(253,224,71,0.85)';
    ctx.fillRect(dx + 4, groundY - 4, dw - 8, 5);

    // Warm wall lantern sconces flanking Room 13
    for (const sx of [dx - 70, dx + dw + 70]) {
      const sg = ctx.createRadialGradient(sx, dy + dh * 0.32, 4, sx, dy + dh * 0.32, 85);
      sg.addColorStop(0, 'rgba(253,224,71,0.62)');
      sg.addColorStop(1, 'rgba(251,146,60,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, dy + dh * 0.32, 85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sx - 6, dy + dh * 0.32 - 9, 12, 18);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 6, dy + dh * 0.32 - 9, 12, 18);
    }
    ctx.restore();

    // Perspective wooden floorboards
    const fgGrad = ctx.createLinearGradient(0, groundY, 0, H);
    fgGrad.addColorStop(0, '#2a1d19');
    fgGrad.addColorStop(1, '#100c0f');
    ctx.fillStyle = fgGrad;
    ctx.fillRect(-160, groundY, W + 320, H - groundY + 120);
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 1.6;
    for (let i = -8; i <= 8; i += 1) {
      ctx.beginPath();
      ctx.moveTo(W * 0.5 + i * 52, groundY);
      ctx.lineTo(W * 0.5 + i * 165, H);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(251,191,36,0.22)';
    ctx.fillRect(-160, groundY, W + 320, 3);
    // Soft doorway framing on edges
    ctx.fillStyle = 'rgba(9,13,26,0.52)';
    ctx.fillRect(0, 0, W * 0.05, H);
    ctx.fillRect(W * 0.95, 0, W * 0.05, H);
    return;
  }

  // 4. Horizon silhouettes (0.4x background parallax per skills.md)
  ctx.save();
  ctx.translate(-camX * (layers.horizon?.parallax || 0.4), -camY * 0.4);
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
      ctx.lineTo(x, H * 0.6 + Math.sin(x * 0.012 + (bp?.seed || 1)) * H * 0.08);
    }
  }
  ctx.lineTo(W + 160, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 5. Midground motifs (0.4x-1.0x layered transition)
  ctx.save();
  ctx.translate(-camX * (layers.midground?.parallax || 0.65), -camY * 0.55);
  const count = Math.max(4, Math.min(9, layers.midground?.density || 6));
  if (motif === 'forest') {
    // Layered misty spooky pine / jungle trees
    for (let i = 0; i < count + 2; i += 1) {
      const tx = ((i - 0.5) / (count + 0.5)) * W;
      const th = H * (0.42 + (i % 3) * 0.09);
      const tw = 22 + (i % 2) * 10;
      ctx.fillStyle = isHorror ? '#142038' : pal.mid;
      ctx.fillRect(tx - tw * 0.35, groundY - th, tw * 0.7, th + 10);
      // Pine canopy tiers
      ctx.beginPath();
      ctx.moveTo(tx, groundY - th - H * 0.14);
      ctx.lineTo(tx - 64, groundY - th * 0.48);
      ctx.lineTo(tx + 64, groundY - th * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tx, groundY - th * 0.96);
      ctx.lineTo(tx - 78, groundY - th * 0.28);
      ctx.lineTo(tx + 78, groundY - th * 0.28);
      ctx.closePath();
      ctx.fill();
    }
    // Glowing blue horizon mist veil behind characters
    const mist = ctx.createLinearGradient(0, groundY - H * 0.28, 0, groundY + 10);
    mist.addColorStop(0, 'rgba(148,163,184,0)');
    mist.addColorStop(1, isHorror ? 'rgba(148,163,184,0.34)' : 'rgba(255,255,255,0.2)');
    ctx.fillStyle = mist;
    ctx.fillRect(-120, groundY - H * 0.28, W + 240, H * 0.3);
  } else if (motif === 'historical_map') {
    ctx.strokeStyle = pal.accent + '66';
    ctx.lineWidth = 2;
    for (let i = 0; i < count; i += 1) {
      const mx = (i / Math.max(1, count - 1)) * W;
      ctx.beginPath();
      ctx.arc(mx, H * 0.45, H * 0.14, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (motif === 'interior') {
    ctx.fillStyle = pal.mid;
    for (let i = 0; i < count; i += 1) {
      const mx = (i / Math.max(1, count - 1)) * W;
      ctx.fillRect(mx - 12, H * 0.12, 24, H * 0.68);
    }
  } else {
    // Gothic Old Boarding School silhouette + lit warm amber windows + iron gate!
    if (isHorror) {
      const bx = W * 0.16;
      const bw = W * 0.68;
      const by = groundY - H * 0.38;
      ctx.fillStyle = '#151e34';
      ctx.fillRect(bx, by, bw, groundY - by);
      // Center clock tower gable
      ctx.beginPath();
      ctx.moveTo(W * 0.5 - 88, by + 10);
      ctx.lineTo(W * 0.5, by - H * 0.17);
      ctx.lineTo(W * 0.5 + 88, by + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(W * 0.5 - 66, by - H * 0.08, 132, H * 0.1);
      // Lit glowing amber windows across the mansion
      for (let wi = 0; wi < 8; wi += 1) {
        const wx = bx + 42 + wi * ((bw - 104) / 7);
        const lit = wi === 1 || wi === 3 || wi === 4 || wi === 6;
        ctx.fillStyle = lit ? '#fbbf24' : '#0f172a';
        ctx.fillRect(wx, by + 32, 24, 42);
        ctx.fillStyle = wi === 3 || wi === 5 ? '#f59e0b' : '#0f172a';
        ctx.fillRect(wx, by + 94, 24, 42);
      }
      // Round glowing clock face
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(W * 0.5, by - 22, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(W * 0.5, by - 22);
      ctx.lineTo(W * 0.5, by - 34);
      ctx.moveTo(W * 0.5, by - 22);
      ctx.lineTo(W * 0.5 + 7, by - 22);
      ctx.stroke();

      // Wrought-iron gate fence along ground line
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-60, groundY - 56);
      ctx.lineTo(W + 60, groundY - 56);
      ctx.stroke();
      for (let fx = -40; fx < W + 60; fx += 34) {
        ctx.beginPath();
        ctx.moveTo(fx, groundY);
        ctx.lineTo(fx, groundY - 72);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = pal.mid;
      for (let i = 0; i < count; i += 1) {
        const mx = (i / Math.max(1, count - 1)) * W;
        const h = H * (0.18 + (i % 3) * 0.09);
        ctx.fillRect(mx - 28, groundY - h, 56, h);
        ctx.fillStyle = pal.accent + '66';
        ctx.fillRect(mx - 20, groundY - h + 12, 40, 8);
        ctx.fillStyle = pal.mid;
      }
    }
  }
  ctx.restore();

  // 6. Foreground ground + wet puddle moonlight reflection (1.4x depth anchor)
  const fgGrad = ctx.createLinearGradient(0, groundY, 0, H);
  fgGrad.addColorStop(0, pal.fg);
  fgGrad.addColorStop(1, isHorror ? '#090f1d' : pal.fg);
  ctx.fillStyle = fgGrad;
  ctx.fillRect(-160, groundY, W + 320, H - groundY + 120);
  ctx.fillStyle = isHorror ? 'rgba(125,211,252,0.28)' : pal.accent + '40';
  ctx.fillRect(-160, groundY, W + 320, 3);
  if (isHorror) {
    // Reflective moonlight streak on wet courtyard/path
    const pg = ctx.createRadialGradient(W * 0.5, groundY + 58, 12, W * 0.5, groundY + 58, W * 0.3);
    pg.addColorStop(0, 'rgba(125,211,252,0.2)');
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pg;
    ctx.fillRect(0, groundY, W, H - groundY);
  }

  // Warm interior doorway/arch framing (1.4x foreground parallax)
  if (motif === 'interior') {
    ctx.save();
    ctx.translate(-camX * 1.4, -camY * 0.2);
    const frameW = W * 0.08;
    ctx.fillStyle = 'rgba(69,26,3,0.68)';
    ctx.fillRect(-40, 0, frameW + 40, H);
    ctx.fillRect(W - frameW, 0, frameW + 40, H);
    ctx.fillRect(-40, 0, W + 80, H * 0.07);
    const warm = ctx.createRadialGradient(W * 0.16, H * 0.4, 8, W * 0.16, H * 0.4, W * 0.34);
    warm.addColorStop(0, 'rgba(253,230,138,0.22)');
    warm.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // Lush Jungle Toons hanging vines along upper border (1.4x foreground parallax)
  if (motif === 'forest') {
    ctx.save();
    ctx.strokeStyle = isHorror ? '#1e293b' : '#14532d';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      const vx = ((i + 0.4) / 6) * W - camX * 1.4;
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

