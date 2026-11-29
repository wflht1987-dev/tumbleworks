// Particles, floating score text and screen shake: the juice that makes
// impacts read as weight. All particles are plain objects in arrays; nothing
// here touches the physics engine.
export function createEffects() {
  const particles = [];
  const floats = [];
  let trauma = 0;

  function spawnBurst(x, y, opts = {}) {
    const count = opts.count || 14;
    const colors = opts.colors || ['#ffb347', '#ff7a59', '#f5efe2'];
    const speed = opts.speed || 260;
    const size = opts.size || 5;
    const gravity = opts.gravity === undefined ? 500 : opts.gravity;
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.25,
        life: 0.5 + Math.random() * 0.5,
        maxLife: 1,
        size: size * (0.5 + Math.random()),
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity,
        drag: 0.98,
      });
    }
  }

  function spawnWind(x, y, angle, color) {
    const speed = 320 + Math.random() * 160;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + Math.random() * 0.2,
      maxLife: 0.55,
      size: 2 + Math.random() * 2,
      color: color || 'rgba(216, 243, 239, 0.8)',
      gravity: 0,
      drag: 1,
      streak: true,
    });
  }

  function spawnDust(x, y, count = 6) {
    for (let i = 0; i < count; i += 1) {
      particles.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 120,
        vy: -Math.random() * 60,
        life: 0.4 + Math.random() * 0.3,
        maxLife: 0.7,
        size: 3 + Math.random() * 4,
        color: '#cbb98f',
        gravity: -40,
        drag: 0.94,
      });
    }
  }

  function spawnConfetti(x, y) {
    const colors = ['#ffd34d', '#ff7a59', '#7fae5a', '#6fa8dc', '#e87a6a'];
    for (let i = 0; i < 40; i += 1) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = 220 + Math.random() * 260;
      particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 1 + Math.random() * 0.8,
        maxLife: 1.8,
        size: 4 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity: 420,
        drag: 0.985,
        spin: (Math.random() - 0.5) * 12,
        angle: Math.random() * Math.PI,
      });
    }
  }

  function addFloat(x, y, text, color) {
    floats.push({ x, y, text, color: color || '#ffd34d', life: 1.1, maxLife: 1.1 });
  }

  function addShake(amount) {
    trauma = Math.min(1, trauma + amount);
  }

  function update(dt) {
    trauma = Math.max(0, trauma - dt * 1.6);
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.spin !== undefined) p.angle += p.spin * dt;
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const f = floats[i];
      f.life -= dt;
      f.y -= 42 * dt;
      if (f.life <= 0) floats.splice(i, 1);
    }
  }

  function shakeOffset() {
    if (trauma <= 0) return { x: 0, y: 0 };
    const s = trauma * trauma * 14;
    return { x: (Math.random() * 2 - 1) * s, y: (Math.random() * 2 - 1) * s };
  }

  function draw(ctx) {
    for (const p of particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.streak) {
        // A wind streak: a short line along its motion.
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
        ctx.stroke();
      } else if (p.spin !== undefined) {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const f of floats) {
      const alpha = Math.max(0, Math.min(1, f.life / f.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.color;
      ctx.strokeStyle = 'rgba(20,16,10,0.8)';
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  return { spawnBurst, spawnDust, spawnConfetti, spawnWind, addFloat, addShake, update, shakeOffset, draw, particles, floats };
}
