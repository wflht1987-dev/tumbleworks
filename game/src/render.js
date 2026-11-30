// Renderer: paints the whole game on one canvas — dusk sky, hills, ground,
// textured materials, toolbar, HUD and overlays. All art is procedural: no
// image files are loaded, so the game works fully offline.
import { COLORS, FIELD_W, FIELD_H, GROUND_Y, HUD_H, MATERIALS, PARTS, TOOLS, TOOLBAR_Y, TOOLBAR_H } from './config.js';
import { ACTION_CHALLENGE, ACTION_HELP, ACTION_PAUSE } from './input.js';
import { createRandom } from './random.js';

const { Composite } = window.Matter;

/** Toolbar buttons, laid out once: parts, tools, then actions. */
export function layoutToolbar() {
  const buttons = [];
  let x = 12;
  const y = TOOLBAR_Y + 10;
  for (const part of PARTS) {
    buttons.push({ type: 'part', id: part.id, label: part.label, key: part.key, x, y, w: 56, h: 64 });
    x += 61;
  }
  for (const tool of TOOLS) {
    const w = tool.id === 'rope' ? 76 : 64;
    buttons.push({ type: 'tool', id: tool.id, label: tool.label, key: tool.key, x, y, w, h: 64 });
    x += w + 6;
  }
  buttons.push({ type: 'action', id: 'pause', label: 'Pause', key: 'Space', action: ACTION_PAUSE, x, y, w: 64, h: 64 });
  x += 70;
  buttons.push({ type: 'action', id: 'challenge', label: 'Challenge', key: 'Tab', action: ACTION_CHALLENGE, x, y, w: 88, h: 64 });
  x += 94;
  buttons.push({ type: 'action', id: 'help', label: 'Help', key: 'H', action: ACTION_HELP, x, y, w: 56, h: 64 });
  return buttons;
}

export function toolbarHit(x, y) {
  if (y < TOOLBAR_Y) return null;
  for (const b of layoutToolbar()) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rng = createRandom(20261129);
  const clouds = [];
  for (let i = 0; i < 6; i += 1) {
    clouds.push({ x: rng.range(0, FIELD_W), y: rng.range(70, 260), s: rng.range(0.7, 1.5), drift: rng.range(4, 11) });
  }
  const speckles = [];
  for (let i = 0; i < 90; i += 1) {
    speckles.push({ x: rng.range(0, FIELD_W), y: rng.range(GROUND_Y + 18, FIELD_H), r: rng.range(1, 3) });
  }
  // Stars in the upper sky, and grass tufts along the ground's top edge.
  const stars = [];
  for (let i = 0; i < 80; i += 1) {
    stars.push({ x: rng.range(0, FIELD_W), y: rng.range(52, 330), r: rng.range(0.6, 1.8), a: rng.range(0.3, 0.9), phase: rng.range(0, Math.PI * 2) });
  }
  const tufts = [];
  for (let i = 0; i < 46; i += 1) {
    tufts.push({ x: rng.range(6, FIELD_W - 6), h: rng.range(5, 10), lean: rng.range(-2, 2) });
  }

  function drawBackground(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(0.55, COLORS.skyMid);
    sky.addColorStop(0.85, COLORS.skyLow);
    sky.addColorStop(1, COLORS.horizon);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD_W, GROUND_Y);
    // Stars, twinkling gently.
    for (const s of stars) {
      ctx.fillStyle = `rgba(245, 239, 226, ${s.a * (0.7 + 0.3 * Math.sin(time * 1.6 + s.phase))})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Low sun with a soft glow.
    const glow = ctx.createRadialGradient(1050, 190, 10, 1050, 190, 150);
    glow.addColorStop(0, 'rgba(255, 217, 138, 0.85)');
    glow.addColorStop(1, 'rgba(255, 217, 138, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(880, 20, 340, 340);
    ctx.fillStyle = COLORS.sun;
    ctx.beginPath();
    ctx.arc(1050, 190, 44, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(245, 239, 226, 0.16)';
    for (const c of clouds) {
      const cx = ((c.x + time * c.drift) % (FIELD_W + 320)) - 160;
      ctx.beginPath();
      ctx.ellipse(cx, c.y, 62 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34 * c.s, c.y + 6, 44 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 36 * c.s, c.y + 7, 38 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Two hill layers.
    ctx.fillStyle = COLORS.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= FIELD_W; x += 20) ctx.lineTo(x, 596 + Math.sin(x / 260) * 26 + Math.sin(x / 97) * 10);
    ctx.lineTo(FIELD_W, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= FIELD_W; x += 20) ctx.lineTo(x, 648 + Math.sin(x / 190 + 2) * 20 + Math.sin(x / 71) * 8);
    ctx.lineTo(FIELD_W, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // Ground: dirt with a grassy top edge and speckles.
    ctx.fillStyle = COLORS.ground;
    ctx.fillRect(0, GROUND_Y, FIELD_W, FIELD_H - GROUND_Y);
    ctx.fillStyle = COLORS.groundDark;
    for (const s of speckles) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = COLORS.groundTop;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y + 12);
    for (let x = 0; x <= FIELD_W; x += 16) ctx.lineTo(x, GROUND_Y + 2 + Math.sin(x / 53) * 3);
    ctx.lineTo(FIELD_W, GROUND_Y + 12);
    ctx.lineTo(0, GROUND_Y + 12);
    ctx.closePath();
    ctx.fill();
    // Grass tufts on the ground's top edge.
    ctx.strokeStyle = '#5d8a3e';
    ctx.lineWidth = 1.6;
    for (const t of tufts) {
      ctx.beginPath();
      ctx.moveTo(t.x - 3, GROUND_Y + 4);
      ctx.lineTo(t.x - 3 + t.lean, GROUND_Y + 4 - t.h);
      ctx.moveTo(t.x, GROUND_Y + 4);
      ctx.lineTo(t.x + t.lean * 0.4, GROUND_Y + 3 - t.h - 2);
      ctx.moveTo(t.x + 3, GROUND_Y + 4);
      ctx.lineTo(t.x + 3 + t.lean, GROUND_Y + 4 - t.h);
      ctx.stroke();
    }
  }

  function drawWoodBox(ctx, w, h, mat) {
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, mat.light);
    g.addColorStop(0.5, mat.fill);
    g.addColorStop(1, mat.dark);
    ctx.fillStyle = g;
    roundRect(ctx, -w / 2, -h / 2, w, h, 5);
    ctx.fill();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Grain lines.
    ctx.strokeStyle = 'rgba(90, 55, 20, 0.5)';
    ctx.lineWidth = 1.5;
    for (const gy of [-h / 4, 0, h / 4]) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 6, gy);
      ctx.bezierCurveTo(-w / 6, gy - 3, w / 6, gy + 3, w / 2 - 6, gy);
      ctx.stroke();
    }
    // Corner nails.
    ctx.fillStyle = 'rgba(60, 35, 15, 0.8)';
    for (const [nx, ny] of [[-w / 2 + 8, -h / 2 + 8], [w / 2 - 8, -h / 2 + 8], [-w / 2 + 8, h / 2 - 8], [w / 2 - 8, h / 2 - 8]]) {
      ctx.beginPath();
      ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGlassBox(ctx, w, h, mat) {
    ctx.fillStyle = 'rgba(168, 216, 232, 0.55)';
    roundRect(ctx, -w / 2, -h / 2, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = mat.light;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 10, h / 2 - 6);
    ctx.lineTo(-w / 2 + 26, -h / 2 + 6);
    ctx.lineTo(-w / 2 + 36, -h / 2 + 6);
    ctx.lineTo(-w / 2 + 20, h / 2 - 6);
    ctx.closePath();
    ctx.fill();
  }

  function drawSpringPad(ctx, w, h, mat) {
    ctx.fillStyle = mat.fill;
    roundRect(ctx, -w / 2, -h / 2, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Black chevrons.
    ctx.fillStyle = '#22222a';
    for (let i = -1; i <= 1; i += 1) {
      const cx = i * 24;
      ctx.beginPath();
      ctx.moveTo(cx - 9, -h / 2 + 5);
      ctx.lineTo(cx, h / 2 - 5);
      ctx.lineTo(cx + 9, -h / 2 + 5);
      ctx.lineTo(cx + 4, -h / 2 + 5);
      ctx.lineTo(cx, h / 2 - 11);
      ctx.lineTo(cx - 4, -h / 2 + 5);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawRubberBall(ctx, r, mat) {
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, mat.light);
    g.addColorStop(0.6, mat.fill);
    g.addColorStop(1, mat.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 15, 15, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Tread marks.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
      ctx.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86);
      ctx.stroke();
    }
  }

  function drawWheel(ctx, r, mat) {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, mat.light);
    g.addColorStop(0.7, mat.fill);
    g.addColorStop(1, mat.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Spokes and hub.
    ctx.strokeStyle = 'rgba(40, 45, 55, 0.85)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
      ctx.stroke();
    }
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBomb(ctx, r, time) {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#55555f');
    g.addColorStop(0.7, '#2b2b33');
    g.addColorStop(1, '#17171c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.4, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    // Fuse with a pulsing spark.
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.9);
    ctx.quadraticCurveTo(r * 0.3, -r * 1.25, r * 0.55, -r * 1.05);
    ctx.stroke();
    const pulse = 3 + Math.sin(time * 14) * 1.5;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(r * 0.55, -r * 1.05, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(r * 0.55, -r * 1.05, pulse * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  /** A pin: a steel disc with a gold head, drawn in local coordinates. */
  function drawPin(ctx, r) {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#c3ccd9');
    g.addColorStop(0.7, '#9aa7b8');
    g.addColorStop(1, '#5d6675');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COLORS.pinGold;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(-r * 0.32, -r * 0.38, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  /** A magnet in local coordinates: a red horseshoe with silver poles. */
  function drawMagnet(ctx, r) {
    // Horseshoe arc: red ring with the bottom cut out.
    ctx.strokeStyle = COLORS.magnetRed;
    ctx.lineWidth = r * 0.52;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, Math.PI * 0.18, Math.PI * 0.82, false);
    ctx.stroke();
    // Silver pole caps at the two ends of the arc.
    ctx.fillStyle = COLORS.magnetSilver;
    const a1 = Math.PI * 0.18;
    const a2 = Math.PI * 0.82;
    for (const a of [a1, a2]) {
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // N / S marks on the poles.
    ctx.fillStyle = '#3a3f4a';
    ctx.font = `bold ${Math.round(r * 0.34)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', Math.cos(a1) * r * 0.68, Math.sin(a1) * r * 0.68 + 1);
    ctx.fillText('S', Math.cos(a2) * r * 0.68, Math.sin(a2) * r * 0.68 + 1);
    ctx.textBaseline = 'alphabetic';
  }

  /** A vortex in local coordinates: a dark swirling well with a bright core. */
  function drawVortex(ctx, r, time) {
    // Dark disc.
    const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    g.addColorStop(0, COLORS.vortexCore);
    g.addColorStop(0.35, COLORS.vortexPurple);
    g.addColorStop(1, COLORS.vortexDark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(233, 213, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Three spiral arms, rotating with time.
    ctx.strokeStyle = 'rgba(233, 213, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i += 1) {
      const a0 = time * 3 + (i / 3) * Math.PI * 2;
      ctx.beginPath();
      for (let t = 0; t <= 1; t += 0.1) {
        const a = a0 + t * 2.2;
        const rr = r * (0.15 + 0.75 * t);
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  /** A balloon in local coordinates: a round envelope, a knot, a string. */
  function drawBalloon(ctx, r, time) {
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, COLORS.balloonLight);
    g.addColorStop(0.55, COLORS.balloonRed);
    g.addColorStop(1, COLORS.balloonDark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 15, 25, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Shine.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, -r * 0.45, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2);
    ctx.fill();
    // Knot at the bottom.
    ctx.fillStyle = COLORS.balloonDark;
    ctx.beginPath();
    ctx.moveTo(-r * 0.22, r * 0.86);
    ctx.lineTo(r * 0.22, r * 0.86);
    ctx.lineTo(0, r * 1.08);
    ctx.closePath();
    ctx.fill();
    // A wavy string hanging below.
    ctx.strokeStyle = 'rgba(245, 239, 226, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, r * 1.05);
    ctx.quadraticCurveTo(Math.sin(time * 2) * r * 0.2, r * 1.5, -Math.sin(time * 2) * r * 0.12, r * 1.9);
    ctx.stroke();
  }

  /** A bumper in local coordinates: a bright pinball post that flashes on a hit. */
  function drawBumper(ctx, r, time, lastHit) {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, COLORS.bumperLight);
    g.addColorStop(0.55, COLORS.bumperPink);
    g.addColorStop(1, COLORS.bumperDark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 15, 35, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Bright core.
    ctx.fillStyle = COLORS.bumperCore;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    // Shine.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, -r * 0.45, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2);
    ctx.fill();
    // A hit flashes an expanding ring that fades over 180 ms.
    // lastHit is stamped with performance.now() in the world, so the
    // age is measured on that same clock, not on game time.
    if (lastHit) {
      const age = performance.now() - lastHit;
      if (age >= 0 && age < 180) {
        ctx.strokeStyle = `rgba(255, 179, 200, ${1 - age / 180})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r + 6 + age * 0.25, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  /** A fan in local coordinates: it blows along +x. Blades spin with time. */
  function drawFan(ctx, r, time) {
    // Housing ring.
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#7fd1c6');
    g.addColorStop(0.7, '#2e8f86');
    g.addColorStop(1, '#1d5f59');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#123f3a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Spinning blades.
    ctx.fillStyle = COLORS.fanBlade;
    for (let i = 0; i < 3; i += 1) {
      const a = time * 7 + (i / 3) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(r * 0.42, 0, r * 0.34, r * 0.2, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Hub and a direction arrow on the rim, pointing along +x.
    ctx.fillStyle = '#123f3a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8f3ef';
    ctx.beginPath();
    ctx.moveTo(r * 0.98, 0);
    ctx.lineTo(r * 0.72, -r * 0.22);
    ctx.lineTo(r * 0.72, r * 0.22);
    ctx.closePath();
    ctx.fill();
  }

  function drawBody(body, time) {
    const p = body.plugin || {};
    const mat = MATERIALS[p.material] || MATERIALS.wood;
    ctx.save();
    ctx.translate(body.position.x, body.position.y);
    ctx.rotate(body.angle);
    if (p.part === 'ball') drawRubberBall(ctx, p.r, mat);
    else if (p.part === 'wheel') drawWheel(ctx, p.r, mat);
    else if (p.part === 'bomb') drawBomb(ctx, p.r, time);
    else if (p.part === 'spring') drawSpringPad(ctx, p.w, p.h, mat);
    else if (p.part === 'pin') drawPin(ctx, p.r);
    else if (p.part === 'fan') drawFan(ctx, Math.min(p.w, p.h) / 2, time);
    else if (p.part === 'magnet') drawMagnet(ctx, p.r);
    else if (p.part === 'vortex') drawVortex(ctx, p.r, time);
    else if (p.part === 'balloon') drawBalloon(ctx, p.r, time);
    else if (p.part === 'bumper') drawBumper(ctx, p.r, time, p.lastHit);
    else if (p.material === 'glass') drawGlassBox(ctx, p.w, p.h, mat);
    else drawWoodBox(ctx, p.w || 58, p.h || 58, mat);
    ctx.restore();
  }

  function drawGoalRing(body) {
    const r = (body.plugin && body.plugin.radius) || 46;
    const { x, y } = body.position;
    const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 1.5);
    glow.addColorStop(0, 'rgba(255, 211, 77, 0.28)');
    glow.addColorStop(1, 'rgba(255, 211, 77, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.goalGold;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.goalGold;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOAL', x, y - r - 12);
  }

  function drawConstraints(world) {
    const list = Composite.allConstraints(world);
    ctx.strokeStyle = 'rgba(30, 30, 38, 0.7)';
    ctx.lineWidth = 3;
    for (const c of list) {
      // Ropes get their own painter below (a sagging line, not a stiff rod).
      if (c.plugin && c.plugin.rope) continue;
      if (!c.bodyA || !c.bodyB) continue;
      const a = {
        x: c.bodyA.position.x + (c.pointA.x * Math.cos(c.bodyA.angle) - c.pointA.y * Math.sin(c.bodyA.angle)),
        y: c.bodyA.position.y + (c.pointA.x * Math.sin(c.bodyA.angle) + c.pointA.y * Math.cos(c.bodyA.angle)),
      };
      const b = {
        x: c.bodyB.position.x + (c.pointB.x * Math.cos(c.bodyB.angle) - c.pointB.y * Math.sin(c.bodyB.angle)),
        y: c.bodyB.position.y + (c.pointB.x * Math.sin(c.bodyB.angle) + c.pointB.y * Math.cos(c.bodyB.angle)),
      };
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  /** Ropes as braided lines through their segment centres. */
  function drawRopes(world) {
    for (const rope of world.ropes()) {
      const pts = rope.segments.map((s) => s.position);
      if (pts.length < 2) continue;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const [color, width] of [[COLORS.ropeDark, 5], [COLORS.ropeTan, 2.5]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
      // Knots where the rope ties on.
      ctx.fillStyle = COLORS.ropeDark;
      for (const p of [pts[0], pts[pts.length - 1]]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawToolbar(view) {
    const { input } = view;
    ctx.fillStyle = COLORS.toolbar;
    ctx.fillRect(0, TOOLBAR_Y, FIELD_W, TOOLBAR_H);
    ctx.fillStyle = COLORS.toolbarEdge;
    ctx.fillRect(0, TOOLBAR_Y, FIELD_W, 2);
    for (const b of layoutToolbar()) {
      const active = (b.type === 'part' && input.selectedPart === b.id)
        || (b.type === 'tool' && input.selectedTool === b.id);
      const hovered = input.mouse.x >= b.x && input.mouse.x <= b.x + b.w
        && input.mouse.y >= b.y && input.mouse.y <= b.y + b.h;
      ctx.fillStyle = active ? '#3d4a6b' : hovered ? '#2c3145' : '#262b3a';
      roundRect(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.strokeStyle = active ? COLORS.accent : '#454b61';
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.stroke();
      // Mini icon.
      const cx = b.x + b.w / 2;
      const cy = b.y + 24;
      ctx.save();
      ctx.translate(cx, cy);
      if (b.type === 'part') {
        const part = PARTS.find((p) => p.id === b.id);
        const mat = MATERIALS[part.material];
        if (part.kind === 'circle') {
          if (part.id === 'bomb') drawBomb(ctx, 13, view.time);
          else if (part.id === 'wheel') drawWheel(ctx, 14, mat);
          else drawRubberBall(ctx, 13, mat);
        } else if (part.id === 'spring') drawSpringPad(ctx, 36, 12, mat);
        else if (part.id === 'pin') drawPin(ctx, 10);
        else if (part.id === 'fan') drawFan(ctx, 13, view.time);
        else if (part.id === 'magnet') drawMagnet(ctx, 13);
        else if (part.id === 'vortex') drawVortex(ctx, 13, view.time);
        else if (part.id === 'balloon') drawBalloon(ctx, 13, view.time);
        else if (part.id === 'bumper') drawBumper(ctx, 13, view.time, 0);
        else if (part.material === 'glass') drawGlassBox(ctx, 26, 26, mat);
        else if (part.id === 'plank') drawWoodBox(ctx, 42, 9, mat);
        else drawWoodBox(ctx, 25, 25, mat);
      } else if (b.id === 'drag') {
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-8, 8);
        ctx.lineTo(8, -8);
        ctx.stroke();
        ctx.fillStyle = COLORS.ink;
        ctx.beginPath();
        ctx.arc(8, -8, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.id === 'erase') {
        ctx.strokeStyle = '#ff7a59';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-9, -9);
        ctx.lineTo(9, 9);
        ctx.moveTo(9, -9);
        ctx.lineTo(-9, 9);
        ctx.stroke();
      } else if (b.id === 'rope') {
        // A little rope coil: two loops and a loose end.
        ctx.strokeStyle = COLORS.ropeTan;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(-4, -2, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(4, 2, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(10, 8);
        ctx.quadraticCurveTo(14, 12, 10, 15);
        ctx.stroke();
      } else {
        ctx.fillStyle = COLORS.ink;
        ctx.font = 'bold 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.id === 'pause' ? 'II' : b.id === 'challenge' ? '★' : '?', 0, 6);
      }
      ctx.restore();
      ctx.fillStyle = COLORS.ink;
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, cx, b.y + 46);
      ctx.fillStyle = COLORS.inkDim;
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(b.key, cx, b.y + 59);
    }
  }

  function drawHud(view) {
    const { world, best, input } = view;
    ctx.fillStyle = 'rgba(16, 19, 30, 0.72)';
    ctx.fillRect(0, 0, FIELD_W, HUD_H);
    ctx.fillStyle = COLORS.ink;
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TUMBLEWORKS', 16, 30);
    ctx.fillStyle = COLORS.inkDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('physics sandbox', 200, 29);
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Score ${world.state.score}`, 330, 30);
    ctx.fillStyle = COLORS.inkDim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`Best ${best}`, 450, 29);
    // Mode readout in the free middle of the bar.
    ctx.fillStyle = COLORS.inkDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Gravity: ${view.gravityName}  ·  ${view.slowMo ? 'Slow-mo' : 'Speed 1x'}  ·  ${input.snapOn ? 'Snap on' : 'Snap off'}`, 690, 29);
    ctx.textAlign = 'left';
    // Challenge card, top right.
    const ch = view.challenge;
    if (ch) {
      const cx = FIELD_W - 340;
      ctx.fillStyle = 'rgba(255, 179, 71, 0.14)';
      roundRect(ctx, cx, 7, 328, 34, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 179, 71, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = COLORS.accent;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(ch.name, cx + 12, 22);
      ctx.fillStyle = COLORS.inkDim;
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(ch.goal, cx + 12, 36);
      const pw = 110;
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(cx + 206, 15, pw, 8);
      ctx.fillStyle = COLORS.accent;
      ctx.fillRect(cx + 206, 15, pw * Math.max(0, Math.min(1, ch.progress || 0)), 8);
    }
  }

  function drawGhost(view) {
    const { input } = view;
    // Rope tool: a dashed preview from the first anchor to the cursor.
    if (input.selectedTool === 'rope') {
      const start = input.ropeStartWorld ? input.ropeStartWorld() : null;
      if (start) {
        ctx.strokeStyle = 'rgba(201, 168, 106, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(input.mouse.x, input.mouse.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = COLORS.ropeTan;
        ctx.beginPath();
        ctx.arc(start.x, start.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = COLORS.ink;
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Click the second anchor', start.x + 12, start.y - 10);
      } else {
        ctx.fillStyle = COLORS.inkDim;
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Click the first anchor — a body, a pin, or empty space', input.mouse.x + 14, input.mouse.y - 12);
      }
      return;
    }
    if (!input.selectedPart || !input.ghostValid()) return;
    const part = PARTS.find((p) => p.id === input.selectedPart);
    if (!part) return;
    const mat = MATERIALS[part.material];
    const { x, y } = input.ghostPos();
    // Snap grid.
    if (input.snapOn) {
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      for (let gx = 20; gx < FIELD_W; gx += 40) {
        for (let gy = HUD_H + 20; gy < GROUND_Y; gy += 40) {
          ctx.fillRect(gx - 1, gy - 1, 2, 2);
        }
      }
    }
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(x, y);
    ctx.rotate(input.ghostAngle);
    if (part.kind === 'circle') {
      if (part.id === 'bomb') drawBomb(ctx, part.size[0], view.time);
      else if (part.id === 'wheel') drawWheel(ctx, part.size[0], mat);
      else drawRubberBall(ctx, part.size[0], mat);
    } else if (part.id === 'spring') drawSpringPad(ctx, part.size[0], part.size[1], mat);
    else if (part.id === 'pin') drawPin(ctx, part.size[0]);
    else if (part.id === 'fan') drawFan(ctx, Math.min(part.size[0], part.size[1]) / 2, view.time);
    else if (part.id === 'magnet') drawMagnet(ctx, part.size[0]);
    else if (part.id === 'vortex') drawVortex(ctx, part.size[0], view.time);
    else if (part.id === 'balloon') drawBalloon(ctx, part.size[0], view.time);
    else if (part.id === 'bumper') drawBumper(ctx, part.size[0], view.time, 0);
    else if (part.material === 'glass') drawGlassBox(ctx, part.size[0], part.size[1], mat);
    else drawWoodBox(ctx, part.size[0], part.size[1], mat);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawOverlay(view) {
    if (view.screen === 'title') {
      ctx.fillStyle = 'rgba(10, 12, 22, 0.62)';
      ctx.fillRect(0, 0, FIELD_W, FIELD_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.ink;
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText('TUMBLEWORKS', FIELD_W / 2, 210);
      ctx.fillStyle = COLORS.accent;
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('Build it. Break it. Beat the challenge.', FIELD_W / 2, 252);
      ctx.fillStyle = COLORS.inkDim;
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('A physics sandbox: stack crates, roll wheels, launch balls,', FIELD_W / 2, 296);
      ctx.fillText('tie ropes to pins, blow things with fans, set off bombs —', FIELD_W / 2, 318);
      ctx.fillText('float loads with balloons, suck things in with vortexes,', FIELD_W / 2, 340);
      ctx.fillText('then topple the tower, sink the goal, bridge the gap, swing the ball,', FIELD_W / 2, 362);
      ctx.fillText('lift the wheel with magnets, clear the Vortex Lift, pinball off bumpers, beat the Gauntlet.', FIELD_W / 2, 384);
      const rows = [
        ['0–9, B, V, N  pick a part', 'Q  drag bodies', 'E  erase'],
        ['W  tie a rope', 'R / F  rotate', 'G  gravity'],
        ['S  slow motion', 'T  grid snap', 'Z  undo'],
        ['C  clear', 'Tab  next challenge', 'H  help'],
      ];
      ctx.font = '14px system-ui, sans-serif';
      rows.forEach((row, i) => {
        ctx.fillStyle = COLORS.ink;
        ctx.fillText(row.join('    ·    '), FIELD_W / 2, 408 + i * 28);
      });
      ctx.fillStyle = COLORS.accent;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(view.best > 0 ? `Click or press Space to play  ·  Best ${view.best}` : 'Click or press Space to play', FIELD_W / 2, 530);
    } else if (view.screen === 'paused') {
      ctx.fillStyle = 'rgba(10, 12, 22, 0.55)';
      ctx.fillRect(0, 0, FIELD_W, FIELD_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.ink;
      ctx.font = 'bold 48px system-ui, sans-serif';
      ctx.fillText('Paused', FIELD_W / 2, 330);
      ctx.fillStyle = COLORS.inkDim;
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText('Space or P to resume  ·  H for help', FIELD_W / 2, 372);
    } else if (view.screen === 'help') {
      ctx.fillStyle = 'rgba(10, 12, 22, 0.72)';
      ctx.fillRect(0, 0, FIELD_W, FIELD_H);
      ctx.textAlign = 'left';
      const px = FIELD_W / 2 - 260;
      ctx.fillStyle = COLORS.ink;
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText('How to play', px, 170);
      const lines = [
        ['Pick a part (0–9) and click the field to place it.', ''],
        ['Drag tool (Q): grab a body and fling it.', ''],
        ['Erase (E): click a body to remove it.', ''],
        ['Rope (W): click two points to tie a rope — a body, a pin,', ''],
        ['or empty space. Right-click or Esc cancels the first point.', ''],
        ['Pin (8): a fixed anchor for ropes. Fan (9): blows wind;', ''],
        ['rotate it with R / F or the mouse wheel before placing.', ''],
        ['Magnet (0): pulls metal wheels toward it. Vortex (B): sucks everything in.', ''],
        ['Balloon (V): floats up — tie it to a load with a rope to lift it.', ''],
        ['Bumper (N): super-bouncy — balls ping off it, and quick hits combo for more points.', ''],
        ['G: gravity Normal → Low → Zero.  S: slow motion.', ''],
        ['T: grid snap.  Z: undo.  C: clear the field.', ''],
        ['Tab: switch challenge.  M: mute.  H: close this panel.', ''],
        ['', ''],
        ['Challenges:', ''],
        ['Topple the Tower — knock 80% of the tower down.', ''],
        ['Ring the Goal — land a ball or wheel in the golden ring.', ''],
        ['Bridge the Gap — roll a wheel across to the far flag.', ''],
        ['Swing the Ball — drag the hanging ball into the ring, or blow it in.', ''],
        ['Magnet Lift — place magnets to pull the wheel into the ring.', ''],
        ['Vortex Lift — place a vortex near the ring to suck the ball in.', ''],
        ['The Gauntlet — bridge, roll across, then magnet-lift the wheel in (+200).', ''],
        ['Pinball — drop the ball through the bumpers into the ring (+150).', ''],
        ['Free Play — no goal, just build and break things.', ''],
      ];
      ctx.font = '15px system-ui, sans-serif';
      lines.forEach((line, i) => {
        ctx.fillStyle = line[0].startsWith('Topple') || line[0].startsWith('Ring') || line[0].startsWith('Bridge') || line[0].startsWith('Swing') || line[0].startsWith('Magnet') || line[0].startsWith('Vortex') || line[0].startsWith('The Gauntlet') || line[0].startsWith('Pinball') || line[0].startsWith('Free') || line[0] === 'Challenges:' ? COLORS.accent : COLORS.ink;
        ctx.fillText(line[0], px, 210 + i * 22);
      });
      ctx.fillStyle = COLORS.inkDim;
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText('Press H or Esc to close', px, 210 + lines.length * 22 + 4);
    }
    // Challenge-complete banner.
    if (view.banner && view.time < view.banner.until) {
      const alpha = Math.min(1, (view.banner.until - view.time) * 1.5);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.textAlign = 'center';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.strokeStyle = 'rgba(20, 16, 10, 0.85)';
      ctx.lineWidth = 8;
      ctx.strokeText(view.banner.text, FIELD_W / 2, 150);
      ctx.fillStyle = COLORS.goalGold;
      ctx.fillText(view.banner.text, FIELD_W / 2, 150);
      ctx.restore();
    }
    // Toast line above the toolbar.
    if (view.toast && view.time < view.toast.until) {
      const alpha = Math.min(1, (view.toast.until - view.time) * 2);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.ink;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.strokeStyle = 'rgba(20, 16, 10, 0.8)';
      ctx.lineWidth = 4;
      ctx.strokeText(view.toast.text, FIELD_W / 2, TOOLBAR_Y - 14);
      ctx.fillText(view.toast.text, FIELD_W / 2, TOOLBAR_Y - 14);
      ctx.restore();
    }
  }

  function draw(view) {
    const { world, effects } = view;
    ctx.save();
    const shake = effects.shakeOffset();
    ctx.translate(shake.x, shake.y);
    drawBackground(view.time);
    // Goal ring under the bodies.
    for (const b of world.bodies()) {
      if (b.label === 'goal') drawGoalRing(b);
    }
    // Magnet range: a dashed circle so the pull radius reads at a glance.
    for (const b of world.bodies()) {
      if (b.plugin && b.plugin.part === 'magnet') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 211, 77, 0.4)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(b.position.x, b.position.y, b.plugin.range || 300, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    // Vortex range: a dashed purple circle so the pull radius reads.
    for (const b of world.bodies()) {
      if (b.plugin && b.plugin.part === 'vortex') {
        ctx.save();
        ctx.strokeStyle = 'rgba(196, 181, 253, 0.45)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(b.position.x, b.position.y, b.plugin.range || 320, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    // Finish zone for the bridge challenge.
    if (view.challenge && view.challenge.id === 'bridge') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 211, 77, 0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(950, GROUND_Y - 120, 210, 120);
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.goalGold;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FINISH', 1055, GROUND_Y - 130);
      ctx.restore();
    }
    drawConstraints(world.engine.world);
    drawRopes(world);
    for (const b of world.bodies()) {
      // Rope segments are painted by drawRopes, not as bodies.
      if (b.isSensor || !b.plugin || !b.plugin.part || b.plugin.part === 'rope') continue;
      drawBody(b, view.time);
    }
    effects.draw(ctx);
    ctx.restore();
    if (view.screen === 'play') drawGhost(view);
    // Drag line from the cursor to the grabbed body.
    if (view.input.grabBody) {
      ctx.strokeStyle = 'rgba(255, 179, 71, 0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(view.input.mouse.x, view.input.mouse.y);
      ctx.lineTo(view.input.grabBody.position.x, view.input.grabBody.position.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawHud(view);
    drawToolbar(view);
    drawOverlay(view);
  }

  return { draw };
}
