// The physics world: a matter-js engine with walls and ground, spawning,
// collisions (sound, dust, score), bomb fuses, explosions, gravity modes,
// undo, and the hooks the challenge scenes use to score.
import { FIELD_W, FIELD_H, GROUND_Y, HUD_H } from './config.js';
import { makePartBody } from './parts.js';
import { playBoom, playChime, playSpring, playThud } from './audio.js';

const { Engine, Bodies, Body, Composite, Events, Sleeping } = window.Matter;

const GRAVITIES = [
  { name: 'Normal', y: 1 },
  { name: 'Low', y: 0.35 },
  { name: 'Zero', y: 0 },
];

export function createWorld(effects) {
  const engine = Engine.create({ enableSleeping: true });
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
  let lastImpactScoreAt = 0;

  function bodies() {
    return Composite.allBodies(world);
  }

  function dynamicBodies() {
    return bodies().filter((b) => !b.isStatic && !b.isSensor);
  }

  function spawnPart(partId, x, y, angle) {
    const body = makePartBody(partId, x, y, angle);
    if (!body) return null;
    Composite.add(world, body);
    undoStack.push({ kind: 'add', body });
    if (undoStack.length > 50) undoStack.shift();
    return body;
  }

  function removeBody(body) {
    if (!body || body.isStatic) return false;
    Composite.remove(world, body);
    undoStack.push({ kind: 'remove', body });
    if (undoStack.length > 50) undoStack.shift();
    return true;
  }

  function undo() {
    const action = undoStack.pop();
    if (!action) return false;
    if (action.kind === 'add') Composite.remove(world, action.body);
    else Composite.add(world, action.body);
    return true;
  }

  function clearDynamic() {
    for (const b of dynamicBodies()) Composite.remove(world, b);
    undoStack.length = 0;
  }

  /** Remove every dynamic body and every challenge static (keeps ground/walls). */
  function clearAll() {
    for (const b of bodies()) {
      if (b.label !== 'ground' && b.label !== 'wall') Composite.remove(world, b);
    }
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
        if (state.challenge && state.challenge.id === 'goal' && !state.challengeDone) {
          state.challengeDone = true;
          addScore(100, goalBody.position.x, goalBody.position.y - 60, '+100 GOAL!');
          effects.spawnConfetti(goalBody.position.x, goalBody.position.y);
          playChime();
          events.push({ type: 'challengeDone', id: 'goal', title: 'Goal! +100' });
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

  /** One fixed 1/60 s step. Returns the events queued during it. */
  function step() {
    Engine.update(engine, 1000 / 60);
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
    explode, cycleGravity, toggleSlowMo, setChallenge,
    gravityName: () => GRAVITIES[state.gravityMode].name,
    step,
  };
  return api;
}
