// Shared lightweight Canvas 2D procedural character rig renderer
// Zero external dependencies, pooled particle array, deterministic & 8GB RAM friendly.

export function evalTrack(track, t, fallback = 0) {
  if (!track) return fallback;
  const base = Number(track.base || 0);
  const amp = Number(track.amp || 0);
  const freq = Number(track.freq || 0);
  const offset = Number(track.offset || 0);
  return base + offset + (freq ? Math.sin(t * Math.PI * 2 * freq) * amp : amp);
}

export function drawProceduralCharacter(ctx, bp, opts = {}) {
  if (!bp || !bp.palette) return;
  const x = Number(opts.x ?? 100);
  const y = Number(opts.y ?? 150);
  const scale = Number(opts.scale ?? 1);
  const t = Number(opts.t ?? 0);
  const facing = opts.facing === -1 ? -1 : 1;
  const motion = opts.motion || {};
  const speaking = Boolean(opts.speaking);
  const p = bp.palette;
  const pr = bp.proportions || { headScale: 1.15, bodyHeight: 0.9, shoulderWidth: 1, armLength: 1, eyeSpacing: 1, outlineWidth: 2.6 };
  const parts = bp.parts || {};
  const style = bp.style || 'cartoon';
  const strokeCol = p.outline || '#0b1120';
  const lw = Math.max(1.2, pr.outlineWidth || 2.5);

  const bob = evalTrack(motion.bodyBob, t, 0);
  const torsoTilt = evalTrack(motion.torsoTilt, t, 0);
  const headTilt = evalTrack(motion.headTilt, t, 0);
  const armL = evalTrack(motion.armSwingL, t, 0.16);
  const armR = evalTrack(motion.armSwingR, t, -0.16);
  const legS = evalTrack(motion.legSwing, t, 0);
  const jitterAmp = Number(motion.jitter?.amp || 0);
  const jx = jitterAmp ? Math.sin(t * 95) * jitterAmp : 0;
  const jy = jitterAmp ? Math.cos(t * 112) * (jitterAmp * 0.5) : 0;
  const mouthOpen = speaking ? Math.max(0.18, Math.abs(Math.sin(t * 11)) * 0.95) : Math.max(0, evalTrack(motion.mouthOpen, t, 0));
  const blinkPhase = (t * 0.72 + (bp.seed % 7) * 0.31) % 3.4;
  const isBlinking = blinkPhase > 3.24;

  const torsoH = 56 * (pr.bodyHeight || 1);
  const shoulderW = 24 * (pr.shoulderWidth || 1);
  const legL = 42 * (pr.bodyHeight || 1);
  const armLen = 36 * (pr.armLength || 1);
  const headR = 25 * (pr.headScale || 1.1);

  ctx.save();
  ctx.translate(x + jx, y + jy);

  // Soft ground shadow
  ctx.save();
  ctx.fillStyle = style === 'horror' ? 'rgba(0,0,0,0.52)' : 'rgba(15,23,42,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 28 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.scale(scale * facing, scale);
  ctx.translate(0, -legL - bob);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Helper to draw articulated limb segment
  const drawLimb = (ox, oy, ang, len, width, color, shoe = false) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(ang);
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = width + lw * 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.stroke();
    if (shoe) {
      ctx.fillStyle = p.secondary || '#1e293b';
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(4, len + 2, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  // Back leg
  drawLimb(-8, 0, -legS, legL, 10, p.secondary || '#1e3a8a', true);
  // Front leg
  drawLimb(8, 0, legS, legL, 10, p.secondary || '#1e3a8a', true);

  // Torso group
  ctx.save();
  ctx.rotate(torsoTilt);

  // Back arm (with sleeve color)
  drawLimb(-shoulderW + 4, -torsoH + 10, armL, armLen, 8.5, p.primary || '#38bdf8', false);
  // Back hand
  ctx.save();
  ctx.translate(-shoulderW + 4 - Math.sin(armL) * armLen, -torsoH + 10 + Math.cos(armL) * armLen);
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw * 0.85;
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Torso body silhouette (rounded stylized tunic/jacket)
  ctx.fillStyle = p.primary || '#38bdf8';
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(-shoulderW, -torsoH + 6);
  ctx.quadraticCurveTo(0, -torsoH - 6, shoulderW, -torsoH + 6);
  ctx.lineTo(shoulderW * 0.86, 4);
  ctx.quadraticCurveTo(0, 10, -shoulderW * 0.86, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle outfit trim / lapel / vest accent
  if (parts.outfit === 'school_uniform' || parts.outfit === 'navy_blazer' || parts.outfit === 'leather_jacket') {
    ctx.strokeStyle = p.accent || '#fbbf24';
    ctx.lineWidth = lw * 0.9;
    ctx.beginPath();
    ctx.moveTo(-6, -torsoH + 4);
    ctx.lineTo(0, -torsoH + 22);
    ctx.lineTo(6, -torsoH + 4);
    ctx.stroke();
  } else if (parts.outfit === 'saree_drape' || parts.outfit === 'saffron_robe' || parts.outfit === 'dark_cloak') {
    ctx.strokeStyle = p.accent || '#f59e0b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-shoulderW + 3, -torsoH + 6);
    ctx.lineTo(shoulderW * 0.72, 2);
    ctx.stroke();
  }

  // Front arm
  drawLimb(shoulderW - 4, -torsoH + 10, armR, armLen, 8.5, p.primary || '#38bdf8', false);
  const hx = shoulderW - 4 - Math.sin(armR) * armLen;
  const hy = -torsoH + 10 + Math.cos(armR) * armLen;
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw * 0.85;
  ctx.beginPath();
  ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Props in front hand
  drawProp(ctx, parts.prop, hx, hy, p, strokeCol, lw, t);

  // Neck
  ctx.fillStyle = p.skinShade || p.skin;
  ctx.fillRect(-5, -torsoH - 6, 10, 12);

  // Head group
  ctx.save();
  ctx.translate(0, -torsoH - 6 - headR * 0.76);
  ctx.rotate(headTilt);

  // Ears
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw * 0.85;
  ctx.beginPath();
  ctx.arc(-headR * 0.9, 2, headR * 0.2, 0, Math.PI * 2);
  ctx.arc(headR * 0.9, 2, headR * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head shape
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw;
  ctx.beginPath();
  if (parts.head === 'coco_oval' || parts.head === 'gaunt_oval' || parts.head === 'tall_narrow') {
    ctx.ellipse(0, 0, headR * 0.86, headR * 1.06, 0, 0, Math.PI * 2);
  } else if (parts.head === 'chubby_square' || parts.head === 'editorial_square') {
    roundRectPath(ctx, -headR * 0.88, -headR * 0.92, headR * 1.76, headR * 1.84, headR * 0.45);
  } else if (parts.head === 'soft_pear') {
    ctx.moveTo(0, -headR);
    ctx.bezierCurveTo(headR * 0.95, -headR, headR * 1.05, headR * 0.85, 0, headR * 0.96);
    ctx.bezierCurveTo(-headR * 1.05, headR * 0.85, -headR * 0.95, -headR, 0, -headR);
  } else {
    ctx.arc(0, 0, headR * 0.94, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  // Warm cheek blush for cartoon
  if (style === 'cartoon') {
    ctx.fillStyle = 'rgba(244,63,94,0.18)';
    ctx.beginPath();
    ctx.ellipse(-headR * 0.48, headR * 0.24, headR * 0.18, headR * 0.1, 0, 0, Math.PI * 2);
    ctx.ellipse(headR * 0.48, headR * 0.24, headR * 0.18, headR * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hair / headwear
  drawHair(ctx, parts.hair, headR, p, strokeCol, lw, style);

  // Eyes
  const ex = headR * 0.34 * (pr.eyeSpacing || 1);
  const ey = -headR * 0.04;
  const er = style === 'cartoon' ? headR * 0.2 : headR * 0.14;
  [-1, 1].forEach((side) => {
    const cx = side * ex;
    if (isBlinking) {
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(cx - er, ey);
      ctx.lineTo(cx + er, ey);
      ctx.stroke();
      return;
    }
    if (parts.eyes === 'hollow_dark') {
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.ellipse(cx, ey, er * 1.05, er * 1.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.accent || '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, ey, Math.max(1.5, er * 0.25), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = lw * 0.7;
      ctx.beginPath();
      ctx.ellipse(cx, ey, er, er * (parts.eyes === 'cheeky_half' ? 0.78 : 1.08), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const pupilR = parts.eyes === 'tiny_pupil' ? er * 0.28 : er * 0.5;
      const gazeX = motion.lookSweep ? Math.sin(t * 2.1) * er * 0.3 : er * 0.14;
      ctx.fillStyle = '#0b1120';
      ctx.beginPath();
      ctx.arc(cx + gazeX, ey + 0.5, pupilR, 0, Math.PI * 2);
      ctx.fill();
      if (style === 'cartoon') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + gazeX - pupilR * 0.32, ey - pupilR * 0.34, Math.max(1.2, pupilR * 0.32), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });

  // Glasses accessory
  if (parts.accessory === 'glasses' || parts.eyes === 'glasses_oval') {
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2;
    ctx.strokeRect(-ex - er * 1.25, ey - er * 0.9, er * 2.5, er * 1.8);
    ctx.strokeRect(ex - er * 1.25, ey - er * 0.9, er * 2.5, er * 1.8);
    ctx.beginPath();
    ctx.moveTo(-ex + er * 1.25, ey);
    ctx.lineTo(ex - er * 1.25, ey);
    ctx.stroke();
  }

  // Bindi
  if (parts.accessory === 'bindi') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, -headR * 0.34, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brows
  if (parts.brows !== 'missing') {
    ctx.strokeStyle = p.hair || strokeCol;
    ctx.lineWidth = style === 'cartoon' ? 3 : 2.2;
    const by = ey - er * 1.45;
    [-1, 1].forEach((side) => {
      const cx = side * ex;
      ctx.beginPath();
      if (parts.brows === 'angry_v' || parts.brows === 'steep_dread') {
        ctx.moveTo(cx - side * er, by - 4);
        ctx.lineTo(cx + side * er, by + 3);
      } else if (parts.brows === 'raised_curious') {
        ctx.quadraticCurveTo(cx, by - 6, cx + side * er, by - 1);
      } else {
        ctx.moveTo(cx - er * 0.9, by);
        ctx.lineTo(cx + er * 0.9, by - 1);
      }
      ctx.stroke();
    });
  }

  // Mouth (animated lip-sync & mood)
  const my = headR * 0.42;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw * 0.8;
  if (mouthOpen > 0.14) {
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(0, my, headR * 0.24, Math.max(2.5, headR * 0.18 * mouthOpen), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (parts.mouth === 'smile_arc' || parts.mouth === 'open_grin' || parts.mouth === 'slight_smile') {
    ctx.beginPath();
    ctx.arc(0, my - 4, headR * 0.24, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else if (parts.mouth === 'tremble_wave') {
    ctx.beginPath();
    ctx.moveTo(-headR * 0.22, my);
    ctx.quadraticCurveTo(-headR * 0.08, my - 3, 0, my);
    ctx.quadraticCurveTo(headR * 0.08, my + 3, headR * 0.22, my);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-headR * 0.2, my);
    ctx.lineTo(headR * 0.2, my);
    ctx.stroke();
  }

  ctx.restore(); // head
  ctx.restore(); // torso
  ctx.restore(); // root
}

function drawHair(ctx, hairStyle, headR, p, strokeCol, lw, style) {
  ctx.fillStyle = p.hair || '#18181b';
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw * 0.85;
  ctx.beginPath();
  if (hairStyle === 'spiky_short' || hairStyle === 'wild_tangle') {
    ctx.arc(0, -headR * 0.18, headR * 0.96, Math.PI, 0);
    ctx.lineTo(headR * 0.5, -headR * 0.55);
    ctx.lineTo(0, -headR * 1.15);
    ctx.lineTo(-headR * 0.45, -headR * 0.58);
    ctx.closePath();
  } else if (hairStyle === 'elder_turban') {
    ctx.fillStyle = p.accent || '#d97706';
    ctx.ellipse(0, -headR * 0.62, headR * 1.02, headR * 0.52, 0, 0, Math.PI * 2);
  } else if (hairStyle === 'bun_classic') {
    ctx.arc(0, -headR * 0.24, headR * 0.94, Math.PI, 0);
    ctx.moveTo(headR * 0.35, -headR * 1.15);
    ctx.arc(0, -headR * 1.12, headR * 0.36, 0, Math.PI * 2);
  } else if (hairStyle === 'curly_puff' || hairStyle === 'curly_tidy') {
    ctx.arc(-headR * 0.45, -headR * 0.68, headR * 0.44, 0, Math.PI * 2);
    ctx.arc(0, -headR * 0.84, headR * 0.5, 0, Math.PI * 2);
    ctx.arc(headR * 0.45, -headR * 0.68, headR * 0.44, 0, Math.PI * 2);
  } else if (hairStyle === 'hooded') {
    ctx.arc(0, -headR * 0.1, headR * 1.1, Math.PI * 0.85, Math.PI * 0.15);
  } else {
    ctx.arc(0, -headR * 0.2, headR * 0.94, Math.PI * 1.02, -0.02);
    ctx.quadraticCurveTo(0, -headR * 0.42, -headR * 0.92, -headR * 0.2);
  }
  ctx.fill();
  if (style === 'cartoon' || hairStyle === 'elder_turban') ctx.stroke();
}

function drawProp(ctx, prop, hx, hy, p, strokeCol, lw, t) {
  if (!prop || prop === 'none') return;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw;
  if (prop === 'red_umbrella' || prop === 'umbrella_torn') {
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -54);
    ctx.stroke();
    ctx.fillStyle = prop === 'umbrella_torn' ? '#450a0a' : '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -48, 34, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (prop === 'lantern' || prop === 'flicker_lantern') {
    const glow = 0.55 + Math.sin(t * 9) * 0.25;
    ctx.fillStyle = `rgba(251,191,36,${glow * 0.45})`;
    ctx.beginPath();
    ctx.arc(0, 14, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-6, 6, 12, 16);
    ctx.strokeRect(-6, 6, 12, 16);
  } else if (prop === 'book' || prop === 'folder' || prop === 'tablet') {
    ctx.fillStyle = prop === 'tablet' ? '#38bdf8' : p.accent || '#fbbf24';
    ctx.fillRect(-8, -10, 18, 22);
    ctx.strokeRect(-8, -10, 18, 22);
  } else if (prop === 'mic_hand' || prop === 'pointer') {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14, -22);
    ctx.stroke();
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(15, -24, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop === 'flashlight') {
    ctx.fillStyle = 'rgba(254,240,138,0.22)';
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.lineTo(95, -26);
    ctx.lineTo(95, 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fillRect(-4, -5, 14, 8);
  }
  ctx.restore();
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
}
