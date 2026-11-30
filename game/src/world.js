// The physics world: a matter-js engine with walls and ground, spawning,
// collisions (sound, dust, score), bomb fuses, explosions, gravity modes,
// undo, and the hooks the challenge scenes use to score.
import { FIELD_W, FIELD_H, GROUND_Y, HUD_H } from './config.js';
import { makePartBody, makeRope } from './parts.js';
import { playBoom, playBumper, playChime, playSpring, playThud } from './audio.js';

const { Engine, Bodies, Body, Composite, Events, Sleeping } = window.Matter;

const GRAVITIES = [
  { name: 'Normal', y: 1 },
  { name: 'Low', y: 0.35 },
  { name: 'Zero', y: 0 },
];

export function createWorld(effects) {
  // Stiff constraint solving: ropes are long constraint chains, and the
  // default 2 iterations let them stretch ~50% under a ball's weight.
  const engine = Engine.create({ enableSleeping: true, constraintIterations: 6, positionIterations: 8 });
  engine.gravity.y = 1;
  const world = engine.world;

  const ground = Bodies.rectangle(FIELD_W / 2, GROUND_Y + 25, FIELD_W + 120, 50, {
    isStatic: true, label: 'ground', friction: 0.9, restitution: 0.05,
  });
  const wallL = Bodies.rectangle(-30, FIELD_H / 2, 60, FIELD_H * 2, { isStatic: true, label: 'wall' });
  const wallR = Bodies.rectangle(FIELD_W + 30, FIELD_H / 2, 60, FIELD_H * 2, { isStatic: true, label: 'wall' });
  const ceiling = Bodies.rectangle(FIELD_W / 2, -40, FIELD_W + 120, 60, { isStatic: true, label: 'wall' });
  Composite.add(world, [ground, wallL, wallR, ceiling]);

  const state = {
    score: 0,
    gravityMode: 0,
    slowMo: false,
    challenge: null,
    challengeDone: false,
  };
  const undoStack = [];
  const events = [];
  const ropes = new Map();
  let ropeSeq = 0;
  let lastImpactScoreAt = 0;
  let lastBumperAt = 0;
  let bumperCombo = 0;
  let windTick = 0;

  function bodies() {
    return Composite.allBodies(world);
  }

  function dynamicBodies() {
    return bodies().filter((b) => !b.isStatic && !b.isSensor);
  }

  // Undo entries are groups: { kind: 'add' | 'remove', bodies, constraints,
  // rope? }. Single bodies are one-element groups, so ropes (many bodies and
  // constraints) undo in one step.
  function pushUndo(entry) {
    undoStack.push(entry);
    if (undoStack.length > 50) undoStack.shift();
  }

  function spawnPart(partId, x, y, angle) {
    const body = makePartBody(partId, x, y, angle);
    if (!body) return null;
    // Everything the player drops is theirs: static pins and fans can be
    // erased again, unlike the scene fixtures the challenges bolt down.
    body.plugin.playerPlaced = true;
    Composite.add(world, body);
    pushUndo({ kind: 'add', bodies: [body], constraints: [] });
    return body;
  }

  /** Tie a rope between two anchors (see parts.makeRope for the shape). */
  function addRope(start, end) {
    const ropeId = `rope${ropeSeq += 1}`;
    const { bodies, constraints } = makeRope(start, end, ropeId);
    Composite.add(world, [...bodies, ...constraints]);
    const rope = { id: ropeId, segments: bodies, constraints, bodyA: start.body || null, bodyB: end.body || null };
    ropes.set(ropeId, rope);
    pushUndo({ kind: 'add', bodies, constraints, rope });
    return rope;
  }

  function removeRopeInternal(rope) {
    Composite.remove(world, [...rope.segments, ...rope.constraints]);
    ropes.delete(rope.id);
  }

  function removeRope(rope) {
    removeRopeInternal(rope);
    pushUndo({ kind: 'remove', bodies: rope.segments, constraints: rope.constraints, rope });
    return true;
  }

  function ropesForBody(body) {
    return [...ropes.values()].filter((r) => r.bodyA === body || r.bodyB === body);
  }

  function removeBody(body) {
    if (!body) return false;
    // A rope segment stands for the whole rope.
    if (body.plugin && body.plugin.part === 'rope') {
      const rope = ropes.get(body.plugin.ropeId);
      if (rope) return removeRope(rope);
      Composite.remove(world, body);
      return true;
    }
    // Scene fixtures stay bolted down; the player's own statics can go.
    if (body.isStatic && !(body.plugin && body.plugin.playerPlaced)) return false;
    // Pulling a pin cuts every rope tied to it.
    if (body.plugin && body.plugin.part === 'pin') {
      for (const rope of ropesForBody(body)) removeRope(rope);
    }
    Composite.remove(world, body);
    pushUndo({ kind: 'remove', bodies: [body], constraints: [] });
    return true;
  }

  function undo() {
    const action = undoStack.pop();
    if (!action) return false;
    if (action.kind === 'add') {
      if (action.rope) removeRopeInternal(action.rope);
      else Composite.remove(world, [...action.bodies, ...action.constraints]);
    } else {
      Composite.add(world, [...action.bodies, ...action.constraints]);
      if (action.rope) ropes.set(action.rope.id, action.rope);
    }
    return true;
  }

  function clearConstraints() {
    Composite.remove(world, Composite.allConstraints(world));
    ropes.clear();
  }

  function clearDynamic() {
    for (const b of dynamicBodies()) Composite.remove(world, b);
    clearConstraints();
    undoStack.length = 0;
  }

  /** Remove every dynamic body and every challenge static (keeps ground/walls). */
  function clearAll() {
    for (const b of bodies()) {
      if (b.label !== 'ground' && b.label !== 'wall') Composite.remove(world, b);
    }
    clearConstraints();
    undoStack.length = 0;
    state.challenge = null;
    state.challengeDone = false;
  }

  function addScore(points, x, y, text) {
    state.score += points;
    if (x !== undefined) effects.addFloat(x, y, text || `+${points}`);
  }

  function explode(x, y) {
    const radius = 180;
    effects.spawnBurst(x, y, { count: 34, speed: 420, size: 7, colors: ['#ffb347', '#ff7a59', '#f5efe2', '#ff5a3c'] });
    effects.addShake(0.8);
    playBoom();
    for (const b of dynamicBodies()) {
      const dx = b.position.x - x;
      const dy = b.position.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius || dist < 1) continue;
      const fall = 1 - dist / radius;
      Sleeping.set(b, false);
      Body.applyForce(b, b.position, {
        x: (dx / dist) * 0.05 * b.mass * fall,
        y: (dy / dist) * 0.05 * b.mass * fall - 0.012 * b.mass * fall,
      });
    }
    events.push({ type: 'bomb', x, y });
  }

  function cycleGravity() {
    state.gravityMode = (state.gravityMode + 1) % GRAVITIES.length;
    engine.gravity.y = GRAVITIES[state.gravityMode].y;
    for (const b of dynamicBodies()) Sleeping.set(b, false);
    return GRAVITIES[state.gravityMode].name;
  }

  function toggleSlowMo() {
    state.slowMo = !state.slowMo;
    engine.timing.timeScale = state.slowMo ? 0.35 : 1;
    return state.slowMo;
  }

  function setChallenge(challenge) {
    state.challenge = challenge;
    state.challengeDone = false;
  }

  function impactSpeed(a, b) {
    return Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
  }

  Events.on(engine, 'collisionStart', (ev) => {
    const now = performance.now();
    for (const pair of ev.pairs) {
      const { bodyA, bodyB } = pair;
      const speed = impactSpeed(bodyA, bodyB);
      const support = pair.collision.supports[0] || { x: (bodyA.position.x + bodyB.position.x) / 2, y: (bodyA.position.y + bodyB.position.y) / 2 };

      // A ball or wheel entering the goal sensor scores the goal challenge.
      const goalBody = bodyA.label === 'goal' ? bodyA : bodyB.label === 'goal' ? bodyB : null;
      const other = goalBody === bodyA ? bodyB : bodyA;
      if (goalBody && other.plugin && (other.plugin.part === 'ball' || other.plugin.part === 'wheel')) {
        if (state.challenge && (state.challenge.id === 'goal' || state.challenge.id === 'swing' || state.challenge.id === 'magnet' || state.challenge.id === 'gauntlet' || state.challenge.id === 'vortex' || state.challenge.id === 'balloon' || state.challenge.id === 'pinball') && !state.challengeDone) {
          state.challengeDone = true;
          const points = state.challenge.id === 'gauntlet' ? 200 : state.challenge.id === 'pinball' ? 150 : 100;
          const title = state.challenge.id === 'swing' ? 'Swung In! +100'
            : state.challenge.id === 'magnet' ? 'Magnet Lift! +100'
            : state.challenge.id === 'gauntlet' ? 'Gauntlet Cleared! +200'
            : state.challenge.id === 'vortex' ? 'Sucked In! +100'
            : state.challenge.id === 'balloon' ? 'Floated In! +100'
            : state.challenge.id === 'pinball' ? 'Pinball! +150'
            : 'Goal! +100';
          addScore(points, goalBody.position.x, goalBody.position.y - 60, `+${points} GOAL!`);
          effects.spawnConfetti(goalBody.position.x, goalBody.position.y);
          playChime();
          events.push({ type: 'challengeDone', id: state.challenge.id, title });
        }
        continue;
      }

      // A hard hit on a spring pad plays its launch sound.
      const pad = bodyA.label === 'part:spring' ? bodyA : bodyB.label === 'part:spring' ? bodyB : null;
      if (pad && speed > 3) playSpring();

      // A hard hit shortens a bomb's fuse.
      for (const b of [bodyA, bodyB]) {
        if (b.plugin && b.plugin.part === 'bomb' && speed > 5) b.plugin.fuse = Math.min(b.plugin.fuse ?? 1.4, 0.12);
      }

      // A body hitting a bumper pings: flash, rising blip, combo points.
      const bumper = bodyA.plugin && bodyA.plugin.part === 'bumper' ? bodyA
        : bodyB.plugin && bodyB.plugin.part === 'bumper' ? bodyB : null;
      if (bumper && speed > 2) {
        const otherB = bumper === bodyA ? bodyB : bodyA;
        if (!otherB.isStatic && !otherB.isSensor) {
          const nowB = performance.now();
          bumperCombo = (nowB - lastBumperAt < 1500) ? Math.min(8, bumperCombo + 1) : 1;
          lastBumperAt = nowB;
          const pts = 5 * bumperCombo;
          addScore(pts, support.x, support.y - 24, bumperCombo > 1 ? `+${pts} x${bumperCombo}` : `+${pts}`);
          effects.spawnBurst(support.x, support.y, { count: 10, speed: 220, size: 5, colors: ['#ff5d8f', '#ffe066', '#f5efe2'] });
          bumper.plugin.lastHit = nowB;
          playBumper(bumperCombo);
          continue; // the ping replaces the generic thud for this hit
        }
      }

      if (speed < 3.5) continue;
      const strength = Math.min(1, speed / 14);
      playThud(strength);
      const groundHit = bodyA.label === 'ground' || bodyB.label === 'ground';
      if (groundHit || speed > 6) effects.spawnDust(support.x, support.y, speed > 8 ? 10 : 5);
      if (speed > 9) effects.addShake(Math.min(0.45, (speed - 9) / 22));
      // Hard chaotic impacts are worth a few points, throttled so one crash
      // does not farm the score.
      if (speed > 9 && now - lastImpactScoreAt > 400) {
        lastImpactScoreAt = now;
        addScore(2, support.x, support.y - 20, '+2');
      }
    }
  });

  /** Fans blow: each fan pushes the bodies in a cone ahead of it. */
  function applyWind() {
    windTick += 1;
    const fans = bodies().filter((b) => b.plugin && b.plugin.part === 'fan');
    if (!fans.length) return;
    for (const fan of fans) {
      const dir = { x: Math.cos(fan.angle), y: Math.sin(fan.angle) };
      const fx = fan.position.x;
      const fy = fan.position.y;
      // A visible breeze, a few streaks per fan.
      if (windTick % 3 === 0) {
        for (let i = 0; i < 2; i += 1) {
          const along = 30 + Math.random() * 260;
          const perp = (Math.random() - 0.5) * 130;
          effects.spawnWind(
            fx + dir.x * along - dir.y * perp,
            fy + dir.y * along + dir.x * perp,
            fan.angle,
          );
        }
      }
      for (const b of dynamicBodies()) {
        const dx = b.position.x - fx;
        const dy = b.position.y - fy;
        const along = dx * dir.x + dy * dir.y;
        if (along < 10 || along > 340) continue;
        const perp = -dx * dir.y + dy * dir.x;
        if (Math.abs(perp) > 80) continue;
        const falloff = 1 - (along / 340) * 0.8;
        Sleeping.set(b, false);
        Body.applyForce(b, b.position, {
          x: dir.x * 0.00045 * b.mass * falloff,
          y: dir.y * 0.00045 * b.mass * falloff,
        });
      }
    }
  }

  /** Magnets pull: each magnet attracts metal wheels within its range. */
  function applyMagnetism() {
    const magnets = bodies().filter((b) => b.plugin && b.plugin.part === 'magnet');
    if (!magnets.length) return;
    for (const magnet of magnets) {
      const range = magnet.plugin.range || 300;
      const mx = magnet.position.x;
      const my = magnet.position.y;
      for (const b of dynamicBodies()) {
        if (!b.plugin || b.plugin.material !== 'metal') continue;
        const dx = mx - b.position.x;
        const dy = my - b.position.y;
        const d = Math.hypot(dx, dy);
        if (d >= range || d < 1) continue;
        // Pull must beat gravity (~0.001 * mass) to lift a wheel.
        const strength = 0.0022 * b.mass * (1 - d / range);
        Sleeping.set(b, false);
        Body.applyForce(b, b.position, { x: (dx / d) * strength, y: (dy / d) * strength });
        // A golden sparkle drifting toward the magnet, a few ticks apart.
        if (windTick % 4 === 0) {
          const a = Math.atan2(dy, dx);
          effects.spawnWind(b.position.x, b.position.y, a, '#ffd34d');
        }
      }
    }
  }

  /** Vortexes suck: each one pulls every dynamic body within its range
   *  toward it, with a sideways swirl so things spiral in instead of
   *  dropping straight down. Unlike magnets, this works on everything. */
  function applyVortex() {
    const wells = bodies().filter((b) => b.plugin && b.plugin.part === 'vortex');
    if (!wells.length) return;
    for (const well of wells) {
      const range = well.plugin.range || 320;
      const wx = well.position.x;
      const wy = well.position.y;
      for (const b of dynamicBodies()) {
        const dx = wx - b.position.x;
        const dy = wy - b.position.y;
        const d = Math.hypot(dx, dy);
        if (d >= range || d < 1) continue;
        // Inward pull plus a perpendicular swirl; the pull uses a
        // squared falloff so it still beats gravity from ~200 px out and
        // things visibly spiral in instead of stalling at the edge.
        const fall = 1 - (d / range) * (d / range);
        const inward = 0.0022 * b.mass * fall;
        const swirl = 0.0011 * b.mass * (1 - d / range);
        Sleeping.set(b, false);
        Body.applyForce(b, b.position, {
          x: (dx / d) * inward - (dy / d) * swirl,
          y: (dy / d) * inward + (dx / d) * swirl,
        });
        // A violet streak spiralling toward the well, a few ticks apart.
        if (windTick % 5 === 0) {
          const a = Math.atan2(dy, dx) + 0.6;
          effects.spawnWind(b.position.x, b.position.y, a, '#c4b5fd');
        }
      }
    }
  }

  /** Total mass a balloon is carrying: itself plus everything roped to
   *  it, directly or through further ropes (segments included). Only
   *  dynamic bodies count — a rope tied to a static pin carries nothing. */
  function carriedMass(balloon) {
    const seen = new Set([balloon.id]);
    let mass = balloon.mass;
    const queue = [balloon];
    while (queue.length) {
      const body = queue.pop();
      for (const rope of ropesForBody(body)) {
        for (const seg of rope.segments) {
          if (!seen.has(seg.id)) { seen.add(seg.id); mass += seg.mass; }
        }
        for (const end of [rope.bodyA, rope.bodyB]) {
          if (end && !end.isStatic && !seen.has(end.id)) {
            seen.add(end.id);
            mass += end.mass;
            queue.push(end);
          }
        }
      }
    }
    return mass;
  }

  /** Balloons float: each one lifts just enough for whatever it is
   *  carrying — its own weight plus everything roped to it, plus 15%.
   *  So one balloon lifts itself at a graceful clip and a crate slowly,
   *  two balloons lift a crate at a good clip, and a heavy wheel is too
   *  much for any balloon. A fixed force could never do this: strong
   *  enough to lift a crate, it would rocket a lone balloon to the
   *  ceiling. The rise speed is capped as a backstop. */
  function applyBuoyancy() {
    const g = engine.gravity.y * engine.gravity.scale;
    for (const b of dynamicBodies()) {
      if (!b.plugin || b.plugin.part !== 'balloon') continue;
      Sleeping.set(b, false);
      Body.applyForce(b, b.position, { x: 0, y: -carriedMass(b) * g * 1.15 });
      if (b.velocity.y < -1.1) Body.setVelocity(b, { x: b.velocity.x, y: -1.1 });
    }
  }

  /** One fixed 1/60 s step. Returns the events queued during it. */
  function step() {
    Engine.update(engine, 1000 / 60);
    applyWind();
    applyMagnetism();
    applyVortex();
    applyBuoyancy();
    const dt = 1 / 60;
    for (const b of dynamicBodies()) {
      if (b.plugin && b.plugin.part === 'bomb') {
        b.plugin.fuse -= dt;
        if (b.plugin.fuse <= 0) {
          const { x, y } = b.position;
          Composite.remove(world, b);
          explode(x, y);
        }
      }
    }
    if (state.challenge && !state.challengeDone) {
      const result = state.challenge.check(api);
      if (result && result.done) {
        state.challengeDone = true;
        addScore(result.points, result.x, result.y, `+${result.points}`);
        effects.spawnConfetti(result.x ?? FIELD_W / 2, result.y ?? 300);
        playChime();
        events.push({ type: 'challengeDone', id: state.challenge.id, title: result.title });
      }
    }
    const out = events.splice(0, events.length);
    return out;
  }

  // `api` is the object createWorld returns; step() runs after that, so it
  // can hand the challenges the full world API (they use dynamicBodies()).
  const api = {
    engine, state, effects,
    bodies, dynamicBodies,
    spawnPart, removeBody, undo, clearDynamic, clearAll,
    addRope, removeRope,
    ropes: () => [...ropes.values()],
    explode, cycleGravity, toggleSlowMo, setChallenge,
    gravityName: () => GRAVITIES[state.gravityMode].name,
    step,
  };
  return api;
}
