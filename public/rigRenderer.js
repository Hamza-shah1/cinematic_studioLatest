// Cocotoon TV / Jungle Toons / Documentary-Grade Procedural Canvas 2D Rig Renderer
// Supports Front / 3/4 / Side Profile views, articulated eyelids, pupils with specular
// catchlights, sculpted nose/ear depth, layered viseme mouths, glasses reflections,
// open-hand gestures, and cel-shaded cheek/jaw/neck contours. Zero external deps.

export function evalTrack(track, t, fallback = 0) {
  if (!track) return fallback;
  const base = Number(track.base || 0);
  const amp = Number(track.amp || 0);
  const freq = Number(track.freq || 0);
  const offset = Number(track.offset || 0);
  return base + offset + (freq ? Math.sin(t * Math.PI * 2 * freq) * amp : amp);
}

// Compute exact darkened shadow hex (skills.md soft mode: skin x 0.8)
function scaleHex(hex, factor = 0.8) {
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) return 'rgba(120,60,30,0.22)';
  const r = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

const EMOTION_DEFAULTS = {
  joy: { browLift: 3.5, browAngle: -0.08, eyeOpen: 1.05, pupilScale: 1.08, mouthShape: 'smile', blush: 0.28, eyelidDrop: 0.08, headTiltOffset: -0.04, shoulderLift: -2, blinkRate: 0.95 },
  anger: { browLift: -4.2, browAngle: 0.34, eyeOpen: 0.88, pupilScale: 0.82, mouthShape: 'frown', blush: 0.14, eyelidDrop: 0.24, headTiltOffset: 0.05, shoulderLift: 4, blinkRate: 0.65 },
  sadness: { browLift: 1.5, browAngle: -0.28, eyeOpen: 0.74, pupilScale: 1.0, mouthShape: 'frown', blush: 0.06, eyelidDrop: 0.34, headTiltOffset: 0.1, shoulderLift: -4, blinkRate: 0.72 },
  fear: { browLift: 5.2, browAngle: -0.22, eyeOpen: 1.24, pupilScale: 0.64, mouthShape: 'tremble', blush: 0, eyelidDrop: 0, headTiltOffset: -0.06, shoulderLift: 6, blinkRate: 1.35 },
  shock: { browLift: 6.4, browAngle: -0.1, eyeOpen: 1.3, pupilScale: 0.6, mouthShape: 'shock_o', blush: 0.05, eyelidDrop: 0, headTiltOffset: -0.1, shoulderLift: 7, blinkRate: 0.4 },
  smugness: { browLift: 2.0, browAngle: 0.14, eyeOpen: 0.76, pupilScale: 0.96, mouthShape: 'smirk', blush: 0.12, eyelidDrop: 0.3, headTiltOffset: -0.09, shoulderLift: 1, blinkRate: 0.78 },
  skepticism: { browLift: 1.8, browAngle: 0.22, browAsym: 4.5, eyeOpen: 0.84, pupilScale: 0.92, mouthShape: 'skeptic', blush: 0, eyelidDrop: 0.22, headTiltOffset: 0.08, shoulderLift: 2, blinkRate: 0.8 },
  urgency: { browLift: -2.0, browAngle: 0.2, eyeOpen: 1.12, pupilScale: 0.88, mouthShape: 'ah', blush: 0.04, eyelidDrop: 0.06, headTiltOffset: 0.03, shoulderLift: 5, blinkRate: 1.12 },
  calm_focus: { browLift: 0.5, browAngle: 0.02, eyeOpen: 0.98, pupilScale: 1.0, mouthShape: 'composed', blush: 0.08, eyelidDrop: 0.06, headTiltOffset: 0, shoulderLift: 0, blinkRate: 0.85 },
};

function resolveEmotion(opts) {
  if (opts.emotion && typeof opts.emotion === 'object' && opts.emotion.micro) {
    return { ...opts.emotion.micro, ...(opts.emotion.secondary || {}) };
  }
  const key = typeof opts.emotion === 'string' ? opts.emotion : 'calm_focus';
  return EMOTION_DEFAULTS[key] || EMOTION_DEFAULTS.calm_focus;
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
  const viewAngle = ['front', 'three_quarter', 'profile'].includes(opts.viewAngle)
    ? opts.viewAngle
    : (bp.style === 'cartoon' ? 'three_quarter' : 'three_quarter');
  const emo = resolveEmotion(opts);

  const p = bp.palette;
  const pr = bp.proportions || { headScale: 1.15, bodyHeight: 0.92, shoulderWidth: 1, armLength: 1, eyeSpacing: 1, outlineWidth: 2.6 };
  const parts = bp.parts || {};
  const style = bp.style || 'cartoon';
  const artStyle = opts.artStyle === 'bold' || opts.artStyle === 'soft'
    ? opts.artStyle
    : (bp.artStyle === 'bold' ? 'bold' : 'soft');
  const isBold = artStyle === 'bold';
  const skinShadow = scaleHex(p.skin, 0.8); // exact skills.md soft mode: skin x0.8
  const strokeCol = p.outline || '#0b1120';
  // Relative ink weight: soft ~2.5px vs bold ~6px equivalent
  const lw = isBold ? Math.max(3.8, (pr.outlineWidth || 4.4) * 0.92) : Math.max(1.5, Math.min(3.0, pr.outlineWidth || 2.3));

  const bob = evalTrack(motion.bodyBob, t, 0);
  const torsoTilt = evalTrack(motion.torsoTilt, t, 0);
  const headTilt = evalTrack(motion.headTilt, t, 0) + (emo.headTiltOffset || 0);
  const armL = evalTrack(motion.armSwingL, t, 0.16);
  const armR = evalTrack(motion.armSwingR, t, -0.22);
  const legS = evalTrack(motion.legSwing, t, 0);
  const openHand = Boolean(opts.openHand ?? motion.openHand ?? (style === 'cartoon' || style === 'documentary' || style === 'shorts'));
  const jitterAmp = Number(motion.jitter?.amp || 0);
  const jx = jitterAmp ? Math.sin(t * 95) * jitterAmp : 0;
  const jy = jitterAmp ? Math.cos(t * 112) * (jitterAmp * 0.5) : 0;
  const activeViseme = typeof opts.viseme === 'string' ? opts.viseme : null;
  const mouthOpen = speaking
    ? (activeViseme === 'rest' ? 0 : activeViseme === 'MBP' ? 0.04 : activeViseme === 'FV' ? 0.22 : activeViseme === 'E' ? 0.42 : activeViseme === 'O' ? 0.72 : activeViseme === 'A' ? 0.95 : Math.max(0.16, Math.abs(Math.sin(t * 10.5)) * 0.92))
    : Math.max(0, evalTrack(motion.mouthOpen, t, 0));

  // skills.md: blink every 2–5s for exactly 3 frames (~0.125s @ 24fps)
  const blinkInterval = Math.max(2.0, Math.min(5.0, (2.2 + ((bp.seed || 1) % 7) * 0.4) / Math.max(0.6, emo.blinkRate || 1)));
  const blinkPhase = (t + ((bp.seed || 1) % 5) * 0.53) % blinkInterval;
  const isBlinking = blinkPhase > (blinkInterval - 0.125);

  // skills.md: idle breathing torso scaleY 1.00 -> 1.015 over 3s
  const breathScaleY = 1.0 + 0.015 * (0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 3.0));
  // skills.md: react head recoil (-10px relative scaled)
  const reactRecoil = (opts.emotion?.id === 'shock' || opts.emotion === 'shock' || opts.reacting) ? -6 : 0;

  const torsoH = 58 * (pr.bodyHeight || 1);
  const shoulderW = (viewAngle === 'profile' ? 16 : viewAngle === 'three_quarter' ? 22 : 25) * (pr.shoulderWidth || 1);
  const legL = 42 * (pr.bodyHeight || 1);
  const armLen = 36 * (pr.armLength || 1);
  const headR = 26 * (pr.headScale || 1.12);

  // Subtle view shift for Cocotoon 3/4 & side profile depth
  const faceShift = viewAngle === 'profile' ? headR * 0.28 : viewAngle === 'three_quarter' ? headR * 0.14 : 0;

  ctx.save();
  ctx.translate(x + jx, y + jy);

  // Soft elliptical contact shadow
  ctx.save();
  ctx.fillStyle = style === 'horror' ? 'rgba(0,0,0,0.58)' : 'rgba(15,23,42,0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 30 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.scale(scale * facing, scale);
  ctx.translate(0, -legL - bob);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawLimb = (ox, oy, ang, len, width, color, shoe = false, handMode = 'none') => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(ang);
    // Crisp dark ink outer contour
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = width + lw * 1.45;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.stroke();
    // Base fill
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.stroke();
    // Cel rim highlight on upper edge
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = Math.max(1.2, width * 0.22);
    ctx.beginPath();
    ctx.moveTo(width * 0.22, 3);
    ctx.lineTo(width * 0.22, len - 4);
    ctx.stroke();

    if (shoe) {
      ctx.fillStyle = p.secondary || '#1e293b';
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(5, len + 2, 11, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.ellipse(7, len - 0.5, 4.5, 1.8, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    if (handMode === 'open') {
      drawOpenHand(ctx, 0, len + 2, p, strokeCol, lw, t);
    } else if (handMode === 'fist') {
      ctx.fillStyle = p.skin;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = lw * 0.85;
      ctx.beginPath();
      ctx.arc(0, len + 2, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  // Back leg & Front leg
  drawLimb(-7, 0, -legS, legL, 10.5, p.secondary || '#1e3a8a', true);
  drawLimb(7, 0, legS, legL, 10.5, p.secondary || '#1e3a8a', true);

  // Torso group (skills.md: idle breathing scaleY 1.00 -> 1.015 over 3s)
  ctx.save();
  ctx.rotate(torsoTilt);
  ctx.scale(1, breathScaleY);
  const sLift = (emo.shoulderLift || 0) * 0.45;

  // Back arm
  drawLimb(-shoulderW + 4, -torsoH + 10 - sLift, armL, armLen, 8.8, p.primary || '#38bdf8', false, openHand ? 'open' : 'fist');

  // Torso silhouette (flat in bold comedy, cel-shaded in soft drama)
  ctx.fillStyle = p.primary || '#38bdf8';
  ctx.strokeStyle = style === 'horror' ? '#0f172a' : strokeCol;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(-shoulderW, -torsoH + 8 - sLift);
  ctx.quadraticCurveTo(0, -torsoH - 8 - sLift, shoulderW, -torsoH + 8 - sLift);
  ctx.quadraticCurveTo(shoulderW * 0.96, -torsoH * 0.3, shoulderW * 0.9, 6);
  ctx.quadraticCurveTo(0, 14, -shoulderW * 0.9, 6);
  ctx.quadraticCurveTo(-shoulderW * 0.96, -torsoH * 0.3, -shoulderW, -torsoH + 8 - sLift);
  ctx.closePath();
  ctx.fill();

  if (!isBold) {
    // Left-side single-tone cel shadow band + crisp moonlight rim highlight on right edge
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(2,6,23,0.22)';
    ctx.fillRect(-shoulderW - 4, -torsoH - 12, shoulderW * 0.65, torsoH + 30);
    ctx.fillStyle = 'rgba(2,6,23,0.14)';
    ctx.beginPath();
    ctx.ellipse(0, -torsoH + 4 - sLift, shoulderW * 0.42, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    if (style === 'horror') {
      ctx.strokeStyle = 'rgba(186,230,253,0.34)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(shoulderW * 0.94, -torsoH + 10 - sLift);
      ctx.quadraticCurveTo(shoulderW * 0.92, -torsoH * 0.3, shoulderW * 0.86, 4);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.stroke();

  // Outfit accents (lapel, collar, scarf, drape)
  drawOutfitDetail(ctx, parts.outfit, shoulderW, torsoH, sLift, p, strokeCol, lw);

  // Front arm (with open-hand gesture & optional prop)
  const fhx = shoulderW - 4 - Math.sin(armR) * armLen;
  const fhy = -torsoH + 10 - sLift + Math.cos(armR) * armLen;
  drawLimb(shoulderW - 4, -torsoH + 10 - sLift, armR, armLen, 8.8, p.primary || '#38bdf8', false, parts.prop && parts.prop !== 'none' ? 'fist' : (openHand ? 'open' : 'fist'));
  drawProp(ctx, parts.prop, fhx, fhy, p, strokeCol, lw, t);

  // Neck + jaw cast shadow
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw * 0.85;
  ctx.beginPath();
  ctx.moveTo(-6, -torsoH - 8 - sLift);
  ctx.lineTo(6, -torsoH - 8 - sLift);
  ctx.lineTo(7, -torsoH + 4 - sLift);
  ctx.quadraticCurveTo(0, -torsoH + 9 - sLift, -7, -torsoH + 4 - sLift);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.skinShade || 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, -torsoH - 3 - sLift, 6.2, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head group (pivots at neck + optional react recoil)
  ctx.save();
  ctx.translate(reactRecoil, -torsoH - 7 - sLift - headR * 0.78);
  ctx.rotate(headTilt);

  // Back-side hood drape behind head so hooded characters keep eyes & face 100% visible
  if (parts.hair === 'hooded') {
    ctx.save();
    ctx.fillStyle = p.hair || '#111827';
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = lw * 0.85;
    ctx.beginPath();
    ctx.ellipse(0, -headR * 0.08, headR * 1.24, headR * 1.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Back ear (for front / 3/4)
  if (viewAngle !== 'profile' && parts.hair !== 'hooded') {
    drawEar(ctx, -headR * (viewAngle === 'three_quarter' ? 0.86 : 0.92), 2, headR * 0.21, -1, p, strokeCol, lw);
  }
  // Front/visible ear
  if (parts.hair !== 'hooded') {
    drawEar(ctx, viewAngle === 'profile' ? -headR * 0.14 : headR * 0.84, 3, headR * (viewAngle === 'profile' ? 0.24 : 0.21), 1, p, strokeCol, lw);
  }

  // Head contour (angular jaw in bold comedy mode, rounded cel contour in soft drama mode)
  ctx.fillStyle = parts.hair === 'hooded' ? '#0f172a' : p.skin;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw;
  ctx.beginPath();
  if (viewAngle === 'profile') {
    ctx.moveTo(-headR * 0.72, -headR * 0.75);
    ctx.bezierCurveTo(-headR * 0.1, -headR * 1.12, headR * 0.82, -headR * 0.92, headR * 0.82, -headR * 0.18);
    ctx.lineTo(headR * 1.06, headR * 0.14);
    ctx.lineTo(headR * 0.82, headR * 0.24);
    ctx.quadraticCurveTo(headR * 0.88, headR * 0.65, headR * 0.56, headR * 0.92);
    ctx.quadraticCurveTo(-headR * 0.15, headR * 1.08, -headR * 0.68, headR * 0.66);
    ctx.bezierCurveTo(-headR * 0.95, headR * 0.25, -headR * 0.98, -headR * 0.4, -headR * 0.72, -headR * 0.75);
  } else if (isBold) {
    // Angular comic jaw & chin silhouette from skills.md bold style
    ctx.moveTo(-headR * 0.82, -headR * 0.78);
    ctx.lineTo(headR * 0.82, -headR * 0.78);
    ctx.lineTo(headR * 0.92, headR * 0.16);
    ctx.lineTo(headR * 0.54, headR * 0.88);
    ctx.lineTo(0, headR * 1.02);
    ctx.lineTo(-headR * 0.54, headR * 0.88);
    ctx.lineTo(-headR * 0.92, headR * 0.16);
    ctx.closePath();
  } else if (parts.head === 'coco_oval' || parts.head === 'gaunt_oval' || parts.head === 'tall_narrow') {
    ctx.ellipse(0, 0, headR * 0.88, headR * 1.04, 0, 0, Math.PI * 2);
  } else if (parts.head === 'chubby_square' || parts.head === 'editorial_square') {
    roundRectPath(ctx, -headR * 0.88, -headR * 0.92, headR * 1.76, headR * 1.84, headR * 0.46);
  } else if (parts.head === 'soft_pear') {
    ctx.moveTo(0, -headR);
    ctx.bezierCurveTo(headR * 0.95, -headR, headR * 1.06, headR * 0.85, 0, headR * 0.96);
    ctx.bezierCurveTo(-headR * 1.06, headR * 0.85, -headR * 0.95, -headR, 0, -headR);
  } else {
    ctx.arc(0, 0, headR * 0.94, 0, Math.PI * 2);
  }
  ctx.fill();

  if (!isBold && parts.hair !== 'hooded') {
    // Cel-shaded cheek / jaw / forehead depth using exact skin x 0.8 shadow tone
    ctx.save();
    ctx.clip();
    ctx.fillStyle = skinShadow;
    ctx.globalAlpha = style === 'horror' ? 0.45 : 0.42;
    ctx.beginPath();
    ctx.ellipse(-headR * 0.62, headR * 0.28, headR * 0.55, headR * 0.92, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, headR * 0.96, headR * 0.85, headR * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = style === 'horror' ? 0.14 : 0.28;
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(headR * 0.35, -headR * 0.52, headR * 0.45, headR * 0.2, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Rebuild head outline path only when needed (Canvas save/restore does not restore paths)
  ctx.strokeStyle = parts.hair === 'hooded' ? 'rgba(148,163,184,0.3)' : strokeCol;
  ctx.lineWidth = lw;
  ctx.beginPath();
  if (viewAngle === 'profile') {
    ctx.moveTo(-headR * 0.72, -headR * 0.75);
    ctx.bezierCurveTo(-headR * 0.1, -headR * 1.12, headR * 0.82, -headR * 0.92, headR * 0.82, -headR * 0.18);
    ctx.lineTo(headR * 1.06, headR * 0.14);
    ctx.lineTo(headR * 0.82, headR * 0.24);
    ctx.quadraticCurveTo(headR * 0.88, headR * 0.65, headR * 0.56, headR * 0.92);
    ctx.quadraticCurveTo(-headR * 0.15, headR * 1.08, -headR * 0.68, headR * 0.66);
    ctx.bezierCurveTo(-headR * 0.95, headR * 0.25, -headR * 0.98, -headR * 0.4, -headR * 0.72, -headR * 0.75);
  } else if (isBold) {
    ctx.moveTo(-headR * 0.82, -headR * 0.78);
    ctx.lineTo(headR * 0.82, -headR * 0.78);
    ctx.lineTo(headR * 0.92, headR * 0.16);
    ctx.lineTo(headR * 0.54, headR * 0.88);
    ctx.lineTo(0, headR * 1.02);
    ctx.lineTo(-headR * 0.54, headR * 0.88);
    ctx.lineTo(-headR * 0.92, headR * 0.16);
    ctx.closePath();
  } else if (parts.head === 'coco_oval' || parts.head === 'gaunt_oval' || parts.head === 'tall_narrow') {
    ctx.ellipse(0, 0, headR * 0.88, headR * 1.04, 0, 0, Math.PI * 2);
  } else if (parts.head === 'chubby_square' || parts.head === 'editorial_square') {
    roundRectPath(ctx, -headR * 0.88, -headR * 0.92, headR * 1.76, headR * 1.84, headR * 0.46);
  } else if (parts.head === 'soft_pear') {
    ctx.moveTo(0, -headR);
    ctx.bezierCurveTo(headR * 0.95, -headR, headR * 1.06, headR * 0.85, 0, headR * 0.96);
    ctx.bezierCurveTo(-headR * 1.06, headR * 0.85, -headR * 0.95, -headR, 0, -headR);
  } else {
    ctx.arc(0, 0, headR * 0.94, 0, Math.PI * 2);
  }
  ctx.stroke();

  // Cheek blush modulated by Emotion Blender
  const blushAlpha = Math.max(0, Math.min(0.45, (emo.blush || 0) + (style === 'cartoon' ? 0.1 : 0)));
  if (blushAlpha > 0.02) {
    ctx.fillStyle = `rgba(244,63,94,${blushAlpha})`;
    if (viewAngle === 'profile') {
      ctx.beginPath();
      ctx.ellipse(faceShift + headR * 0.18, headR * 0.24, headR * 0.2, headR * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(faceShift - headR * 0.42, headR * 0.24, headR * 0.18, headR * 0.1, 0, 0, Math.PI * 2);
      ctx.ellipse(faceShift + headR * 0.42, headR * 0.24, headR * 0.18, headR * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sculpted nose for front / 3/4 views
  if (viewAngle !== 'profile') {
    ctx.strokeStyle = strokeCol;
    ctx.fillStyle = p.skinShade || p.skin;
    ctx.lineWidth = lw * 0.72;
    ctx.beginPath();
    ctx.moveTo(faceShift, headR * 0.06);
    ctx.quadraticCurveTo(faceShift + headR * 0.14, headR * 0.2, faceShift + headR * 0.02, headR * 0.24);
    ctx.stroke();
  }

  // Hair / headwear
  drawHair(ctx, parts.hair, headR, p, strokeCol, lw, style, viewAngle);

  // Articulated Eyes with eyelids, pupils & specular catchlights
  const eyeSides = viewAngle === 'profile' ? [1] : [-1, 1];
  const ex = headR * (viewAngle === 'three_quarter' ? 0.3 : 0.34) * (pr.eyeSpacing || 1);
  const ey = -headR * 0.06;
  const er = (style === 'cartoon' || style === 'shorts' ? headR * 0.21 : headR * 0.15) * (emo.eyeOpen || 1);
  const gazeX = motion.lookSweep ? Math.sin(t * 2.1) * er * 0.32 : (viewAngle === 'front' ? 0 : er * 0.2);

  for (const side of eyeSides) {
    const cx = viewAngle === 'profile' ? headR * 0.46 : faceShift + side * ex;
    const widthScale = viewAngle === 'three_quarter' && side === -1 ? 0.84 : 1;
    if (isBlinking) {
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(cx - er * widthScale, ey + 1);
      ctx.quadraticCurveTo(cx, ey + 5, cx + er * widthScale, ey + 1);
      ctx.stroke();
      continue;
    }

    if (parts.eyes === 'glowing_slit') {
      const glowCol = p.accent || '#ef4444';
      ctx.save();
      const eg = ctx.createRadialGradient(cx, ey, 1, cx, ey, er * 2.2);
      eg.addColorStop(0, glowCol);
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(cx, ey, er * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = glowCol;
      ctx.beginPath();
      ctx.ellipse(cx, ey, er * 1.15 * widthScale, er * 0.42, side * -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef2f2';
      ctx.beginPath();
      ctx.ellipse(cx + gazeX * 0.25, ey, er * 0.45 * widthScale, er * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (parts.eyes === 'hollow_dark') {
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.ellipse(cx, ey, er * 1.06 * widthScale, er * 1.24, 0, 0, Math.PI * 2);
      ctx.fill();
      const eg = ctx.createRadialGradient(cx + gazeX * 0.4, ey, 0.5, cx + gazeX * 0.4, ey, er * 0.9);
      eg.addColorStop(0, '#fef08a');
      eg.addColorStop(0.55, p.accent || '#ef4444');
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(cx + gazeX * 0.4, ey, Math.max(2.6, er * 0.65 * (emo.pupilScale || 1)), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = lw * 0.72;
      ctx.beginPath();
      ctx.ellipse(cx, ey, er * widthScale, er * 1.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.clip();

      // Iris ring + pupil + specular catchlights
      const pradius = Math.max(2, er * 0.52 * (emo.pupilScale || 1));
      ctx.fillStyle = style === 'cartoon' ? '#1e3a8a' : '#334155';
      ctx.beginPath();
      ctx.arc(cx + gazeX, ey + 0.5, pradius * 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0b1120';
      ctx.beginPath();
      ctx.arc(cx + gazeX, ey + 0.5, pradius * 0.74, 0, Math.PI * 2);
      ctx.fill();

      // Dual catchlights for Coco / Cocotoon liveliness
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + gazeX - pradius * 0.36, ey - pradius * 0.34, Math.max(1.3, pradius * 0.36), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + gazeX + pradius * 0.28, ey + pradius * 0.28, Math.max(0.8, pradius * 0.18), 0, Math.PI * 2);
      ctx.fill();

      // Articulated upper eyelid droop (driven by Emotion Blender)
      const drop = Math.max(0, Math.min(0.65, (emo.eyelidDrop || 0) + (parts.eyes === 'cheeky_half' ? 0.22 : 0)));
      if (drop > 0.04) {
        ctx.fillStyle = p.skin;
        ctx.fillRect(cx - er * 1.2, ey - er * 1.2, er * 2.4, er * 2.1 * drop);
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = lw * 0.75;
        ctx.beginPath();
        ctx.moveTo(cx - er * 1.1, ey - er * 1.2 + er * 2.1 * drop);
        ctx.lineTo(cx + er * 1.1, ey - er * 1.2 + er * 2.1 * drop);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp eye outline
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = lw * 0.72;
      ctx.beginPath();
      ctx.ellipse(cx, ey, er * widthScale, er * 1.08, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Stylish glasses with diagonal reflection highlight
  if (parts.accessory === 'glasses' || parts.eyes === 'glasses_oval') {
    ctx.save();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.1;
    for (const side of eyeSides) {
      const cx = viewAngle === 'profile' ? headR * 0.46 : faceShift + side * ex;
      const gw = er * 2.35 * (viewAngle === 'three_quarter' && side === -1 ? 0.85 : 1);
      const gh = er * 1.75;
      ctx.fillStyle = 'rgba(186,230,253,0.16)';
      ctx.fillRect(cx - gw * 0.5, ey - gh * 0.5, gw, gh);
      ctx.strokeRect(cx - gw * 0.5, ey - gh * 0.5, gw, gh);
      ctx.strokeStyle = 'rgba(255,255,255,0.58)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - gw * 0.3, ey - gh * 0.36);
      ctx.lineTo(cx - gw * 0.05, ey + gh * 0.2);
      ctx.stroke();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2.1;
    }
    if (viewAngle !== 'profile') {
      ctx.beginPath();
      ctx.moveTo(faceShift - ex + er * 1.05, ey);
      ctx.lineTo(faceShift + ex - er * 1.15, ey);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(headR * 0.26, ey);
      ctx.lineTo(-headR * 0.14, ey + 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Bindi
  if (parts.accessory === 'bindi' && viewAngle !== 'profile') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(faceShift, -headR * 0.34, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Articulated Brows driven by Emotion Blender
  if (parts.brows !== 'missing') {
    ctx.strokeStyle = p.hair || strokeCol;
    ctx.lineWidth = style === 'cartoon' ? 3.2 : 2.3;
    const baseBy = ey - er * 1.48 - (emo.browLift || 0);
    for (const side of eyeSides) {
      const cx = viewAngle === 'profile' ? headR * 0.44 : faceShift + side * ex;
      const asym = (side === 1 && emo.browAsym) ? -emo.browAsym : 0;
      const ang = (emo.browAngle || 0) * side * 12;
      ctx.beginPath();
      ctx.moveTo(cx - er * 0.95, baseBy + asym + (side === -1 ? -ang : ang));
      ctx.quadraticCurveTo(cx, baseBy + asym - 3.5, cx + er * 0.95, baseBy + asym + (side === -1 ? ang : -ang));
      ctx.stroke();
    }
  }

  // Layered Viseme Mouth (driven by 12 Hz lip-sync or Emotion Blender)
  drawMouth(ctx, viewAngle === 'profile' ? headR * 0.56 : faceShift, headR * 0.44, headR, mouthOpen, activeViseme || emo.mouthShape || parts.mouth, strokeCol, lw);

  ctx.restore(); // head
  ctx.restore(); // torso
  ctx.restore(); // root
}

function drawEar(ctx, x, y, r, side, p, strokeCol, lw) {
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw * 0.85;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.78, r * 1.05, side * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = p.skinShade || 'rgba(0,0,0,0.28)';
  ctx.lineWidth = lw * 0.6;
  ctx.beginPath();
  ctx.arc(x - side * r * 0.1, y, r * 0.42, 0.6, Math.PI * 1.5);
  ctx.stroke();
}

function drawOpenHand(ctx, x, y, p, strokeCol, lw, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 2.8) * 0.08);
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw * 0.72;
  // Soft rounded palm
  ctx.beginPath();
  ctx.ellipse(0, 1, 5.4, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Natural fanned fingers (skin-filled capsules, not spiky spider lines)
  const fingers = [
    { a: -1.15, len: 4.8 },
    { a: -0.45, len: 6.2 },
    { a: 0.05, len: 6.6 },
    { a: 0.5, len: 5.8 },
  ];
  for (const f of fingers) {
    ctx.save();
    ctx.rotate(f.a);
    ctx.beginPath();
    ctx.moveTo(-1.2, 3.5);
    ctx.lineTo(-1.0, 3.5 + f.len);
    ctx.arc(0, 3.5 + f.len, 1.05, Math.PI, 0, true);
    ctx.lineTo(1.2, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawOutfitDetail(ctx, outfit, shoulderW, torsoH, sLift, p, strokeCol, lw) {
  if (outfit === 'school_uniform' || outfit === 'navy_blazer' || outfit === 'leather_jacket' || outfit === 'editorial_sweater') {
    ctx.strokeStyle = p.accent || '#fbbf24';
    ctx.lineWidth = lw * 0.85;
    ctx.beginPath();
    ctx.moveTo(-7, -torsoH + 3 - sLift);
    ctx.lineTo(0, -torsoH + 22 - sLift);
    ctx.lineTo(7, -torsoH + 3 - sLift);
    ctx.stroke();
    if (outfit === 'navy_blazer' || outfit === 'school_uniform') {
      ctx.fillStyle = p.accent || '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-2.5, -torsoH + 14 - sLift);
      ctx.lineTo(2.5, -torsoH + 14 - sLift);
      ctx.lineTo(4, -torsoH + 34 - sLift);
      ctx.lineTo(0, -torsoH + 39 - sLift);
      ctx.lineTo(-4, -torsoH + 34 - sLift);
      ctx.closePath();
      ctx.fill();
    }
  } else if (outfit === 'saree_drape' || outfit === 'saffron_robe' || outfit === 'dark_cloak') {
    ctx.strokeStyle = p.accent || '#f59e0b';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-shoulderW + 4, -torsoH + 6 - sLift);
    ctx.lineTo(shoulderW * 0.72, 3);
    ctx.stroke();
  }
}

function drawMouth(ctx, mx, my, headR, mouthOpen, shape, strokeCol, lw) {
  ctx.save();
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = lw * 0.82;
  // Exact 6 lip-sync visemes from skills.md & lipsync.py: rest, MBP, FV, E, O, A
  if (shape === 'MBP') {
    ctx.beginPath();
    ctx.moveTo(mx - headR * 0.22, my + 1);
    ctx.quadraticCurveTo(mx, my + 2.5, mx + headR * 0.22, my + 1);
    ctx.stroke();
  } else if (shape === 'FV') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx - headR * 0.16, my - 2, headR * 0.32, 4.5);
    ctx.beginPath();
    ctx.moveTo(mx - headR * 0.2, my + 2.5);
    ctx.quadraticCurveTo(mx, my + 4.5, mx + headR * 0.2, my + 2.5);
    ctx.stroke();
  } else if (shape === 'E') {
    const rx = headR * 0.26;
    const ry = headR * 0.11;
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx - rx * 0.72, my - ry * 0.85, rx * 1.44, ry * 0.65);
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (shape === 'O') {
    const rx = headR * 0.15;
    const ry = headR * 0.18;
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (shape === 'A' || mouthOpen > 0.14 || shape === 'shock_o' || shape === 'ah') {
    const ry = shape === 'shock_o' ? headR * 0.2 : Math.max(3, headR * 0.2 * Math.max(0.55, mouthOpen));
    const rx = shape === 'shock_o' ? headR * 0.16 : headR * 0.25;
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx - rx * 0.65, my - ry * 0.82, rx * 1.3, Math.max(1.8, ry * 0.34));
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.ellipse(mx, my + ry * 0.45, rx * 0.56, Math.max(1.8, ry * 0.35), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (shape === 'smile' || shape === 'smile_arc' || shape === 'open_grin' || shape === 'slight_smile') {
    ctx.beginPath();
    ctx.arc(mx, my - 5, headR * 0.25, 0.22, Math.PI - 0.22);
    ctx.stroke();
  } else if (shape === 'frown') {
    ctx.beginPath();
    ctx.arc(mx, my + 8, headR * 0.22, Math.PI + 0.3, -0.3);
    ctx.stroke();
  } else if (shape === 'smirk') {
    ctx.beginPath();
    ctx.moveTo(mx - headR * 0.18, my + 1);
    ctx.quadraticCurveTo(mx + headR * 0.08, my + 3, mx + headR * 0.22, my - 5);
    ctx.stroke();
  } else if (shape === 'skeptic') {
    ctx.beginPath();
    ctx.moveTo(mx - headR * 0.2, my + 2);
    ctx.quadraticCurveTo(mx, my - 3, mx + headR * 0.2, my + 1);
    ctx.stroke();
  } else if (shape === 'tremble' || shape === 'tremble_wave') {
    ctx.beginPath();
    ctx.moveTo(mx - headR * 0.22, my);
    ctx.quadraticCurveTo(mx - headR * 0.08, my - 3.5, mx, my);
    ctx.quadraticCurveTo(mx + headR * 0.08, my + 3.5, mx + headR * 0.22, my);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(mx - headR * 0.18, my);
    ctx.lineTo(mx + headR * 0.18, my);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHair(ctx, hairStyle, headR, p, strokeCol, lw, style, viewAngle) {
  ctx.save();
  ctx.fillStyle = p.hair || '#18181b';
  ctx.strokeStyle = style === 'horror' ? 'rgba(148,163,184,0.28)' : strokeCol;
  ctx.lineWidth = lw * 0.85;
  ctx.beginPath();
  if (hairStyle === 'spiky_short' || hairStyle === 'wild_tangle') {
    // Clean spiky cartoon silhouette strictly on top of the crown (never looping over the forehead)
    const ox = viewAngle === 'profile' ? -headR * 0.08 : 0;
    ctx.moveTo(ox - headR * 0.9, -headR * 0.18);
    ctx.quadraticCurveTo(ox - headR * 1.05, -headR * 0.68, ox - headR * 0.72, -headR * 0.96);
    ctx.lineTo(ox - headR * 0.54, -headR * 0.76);
    ctx.lineTo(ox - headR * 0.28, -headR * 1.24);
    ctx.lineTo(ox + headR * 0.04, -headR * 0.9);
    ctx.lineTo(ox + headR * 0.34, -headR * 1.18);
    ctx.lineTo(ox + headR * 0.56, -headR * 0.82);
    ctx.lineTo(ox + headR * 0.92, -headR * 0.62);
    ctx.quadraticCurveTo(ox + headR * 0.96, -headR * 0.28, ox + headR * 0.86, -headR * 0.18);
    // Clean curved hairline above eyes
    ctx.quadraticCurveTo(ox + headR * 0.45, -headR * 0.56, ox, -headR * 0.48);
    ctx.quadraticCurveTo(ox - headR * 0.45, -headR * 0.56, ox - headR * 0.9, -headR * 0.18);
    ctx.closePath();
  } else if (hairStyle === 'elder_turban') {
    ctx.fillStyle = p.accent || '#d97706';
    ctx.ellipse(0, -headR * 0.62, headR * 1.04, headR * 0.54, 0, 0, Math.PI * 2);
  } else if (hairStyle === 'bun_classic') {
    ctx.arc(0, -headR * 0.24, headR * 0.94, Math.PI, 0);
    ctx.moveTo(-headR * 0.55, -headR * 0.96);
    ctx.arc(-headR * 0.35, -headR * 1.06, headR * 0.38, 0, Math.PI * 2);
  } else if (hairStyle === 'curly_puff' || hairStyle === 'curly_tidy') {
    ctx.arc(-headR * 0.46, -headR * 0.68, headR * 0.44, 0, Math.PI * 2);
    ctx.arc(0, -headR * 0.84, headR * 0.5, 0, Math.PI * 2);
    ctx.arc(headR * 0.44, -headR * 0.68, headR * 0.42, 0, Math.PI * 2);
  } else if (hairStyle === 'hooded') {
    // Only top rim of the cloak hood so glowing eyes & face stay fully clear
    ctx.moveTo(-headR * 1.16, -headR * 0.12);
    ctx.quadraticCurveTo(-headR * 1.02, -headR * 1.24, 0, -headR * 1.32);
    ctx.quadraticCurveTo(headR * 1.02, -headR * 1.24, headR * 1.16, -headR * 0.12);
    ctx.quadraticCurveTo(headR * 0.65, -headR * 0.62, 0, -headR * 0.66);
    ctx.quadraticCurveTo(-headR * 0.65, -headR * 0.62, -headR * 1.16, -headR * 0.12);
    ctx.closePath();
  } else {
    ctx.arc(viewAngle === 'profile' ? -headR * 0.1 : 0, -headR * 0.22, headR * 0.95, Math.PI * 1.0, -0.02);
    ctx.quadraticCurveTo(0, -headR * 0.48, -headR * 0.92, -headR * 0.22);
  }
  ctx.fill();
  ctx.stroke();
  // Glossy hair highlight arc
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-headR * 0.08, -headR * 0.34, headR * 0.68, Math.PI * 1.2, Math.PI * 1.65);
  ctx.stroke();
  ctx.restore();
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
    ctx.lineTo(0, -56);
    ctx.stroke();
    ctx.fillStyle = prop === 'umbrella_torn' ? '#450a0a' : '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -50, 36, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-10, -56, 16, Math.PI * 1.1, Math.PI * 1.55);
    ctx.stroke();
  } else if (prop === 'lantern' || prop === 'flicker_lantern') {
    const glow = 0.72 + Math.sin(t * 9) * 0.2;
    const lg = ctx.createRadialGradient(0, 14, 3, 0, 14, 62);
    lg.addColorStop(0, `rgba(253,224,71,${(0.75 * glow).toFixed(2)})`);
    lg.addColorStop(0.4, `rgba(251,146,60,${(0.32 * glow).toFixed(2)})`);
    lg.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(0, 14, 62, 0, Math.PI * 2);
    ctx.fill();
    // Handle & warm glass cage
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 4, 5, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-6, 6, 12, 16);
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-6, 6, 12, 16);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-8, 4, 16, 3);
    ctx.fillRect(-8, 21, 16, 3);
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
    const fg = ctx.createLinearGradient(6, 0, 165, 0);
    fg.addColorStop(0, 'rgba(254,249,195,0.68)');
    fg.addColorStop(0.55, 'rgba(253,224,71,0.24)');
    fg.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(165, -44);
    ctx.lineTo(165, 38);
    ctx.lineTo(8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-6, -5, 16, 9);
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-6, -5, 16, 9);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(8, -4, 3, 7);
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
