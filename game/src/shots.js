// Screenshot stages behind ?shot=cover|collapse|vehicle|goal. Each one plays
// the real simulation forward from a fresh world for a fixed number of ticks,
// so the frame is what real play looks like and the same seed always gives
// the same frame. The renderer then paints it once and sets __shotReady.
import { FIELD_W, GROUND_Y, STEP } from './config.js';
import { makeCart } from './parts.js';
import { makeChallenge } from './scenes.js';

const { Bodies, Body, Composite, Sleeping } = window.Matter;

const TICKS = 1 / STEP;

function loadChallenge(world, index) {
  world.clearAll();
  const challenge = makeChallenge(index);
  challenge.setup(world);
  world.setChallenge(challenge);
  return challenge;
}

function runTicks(world, effects, seconds) {
  const events = [];
  for (let i = 0; i < Math.round(seconds * TICKS); i += 1) {
    events.push(...world.step());
    effects.update(STEP);
  }
  return events;
}

/** Stage `name` in `world` and return what the renderer should show. */
export function stageShot(name, world, effects, input) {
  // Park the cursor in empty toolbar space so no ghost or hover shows.
  input.mouse.x = 1270;
  input.mouse.y = 780;
  if (name === 'collapse') {
    loadChallenge(world, 0);
    // A bomb at the tower's foot plus a wheel dropped on top: the tower is
    // mid-collapse, dust and debris everywhere.
    const bomb = world.spawnPart('bomb', 640, GROUND_Y - 120, 0);
    if (bomb) bomb.plugin.fuse = 0.9;
    const wheel = world.spawnPart('wheel', 640, 90, 0);
    if (wheel) Body.setVelocity(wheel, { x: 2, y: 0 });
    world.spawnPart('ball', 300, 200, 0);
    const ball = world.dynamicBodies().find((b) => b.plugin && b.plugin.part === 'ball');
    if (ball) Body.setVelocity(ball, { x: 9, y: 1 });
    runTicks(world, effects, 2.6);
    input.selectPart('bomb');
    return { banner: null, best: Math.max(world.state.score, 0) };
  }

  if (name === 'vehicle') {
    world.clearAll();
    const challenge = makeChallenge(3);
    world.setChallenge(challenge);
    // A ramp sloping down to the right, a cart on top of it, crates to crash into.
    const ramp = Bodies.rectangle(450, 610, 460, 20, {
      isStatic: true, label: 'part:plank', angle: 0.14, friction: 0.4,
    });
    ramp.plugin = { part: 'plank', material: 'wood', w: 460, h: 20 };
    Composite.add(world.engine.world, ramp);
    const cart = makeCart(360, 520);
    Composite.add(world.engine.world, [...cart.bodies, ...cart.constraints]);
    Body.setVelocity(cart.bodies[0], { x: 2, y: 0 });
    for (const b of cart.bodies) Sleeping.set(b, false);
    const pad = Bodies.rectangle(950, GROUND_Y - 12, 76, 24, {
      isStatic: true, label: 'part:spring', restitution: 1.45, friction: 0.4,
    });
    pad.plugin = { part: 'spring', material: 'spring', w: 76, h: 24 };
    Composite.add(world.engine.world, pad);
    const crate1 = world.spawnPart('crate', 1080, GROUND_Y - 29, 0.2);
    const crate2 = world.spawnPart('crate', 1140, GROUND_Y - 29, -0.15);
    if (crate1) Body.setAngle(crate1, 0.2);
    if (crate2) Body.setAngle(crate2, -0.15);
    runTicks(world, effects, 2.2);
    input.selectPart('wheel');
    return { banner: null, best: Math.max(world.state.score, 0) };
  }

  if (name === 'goal') {
    loadChallenge(world, 1);
    // Drop the ball straight into the ring and freeze the frame the moment
    // it is inside: the sensor fires, confetti bursts, score shows +100.
    const ball = world.spawnPart('ball', 1080, 140, 0);
    if (ball) {
      Body.setVelocity(ball, { x: 0, y: 5 });
      Sleeping.set(ball, false);
    }
    let scored = false;
    for (let i = 0; i < Math.round(2.2 * TICKS); i += 1) {
      const events = world.step();
      effects.update(STEP);
      if (events.some((e) => e.type === 'challengeDone')) {
        scored = true;
        break;
      }
      if (ball && Math.hypot(ball.position.x - 1080, ball.position.y - 300) < 34) break;
    }
    input.selectPart('ball');
    return { banner: scored ? { text: 'Goal! +100', until: 9999 } : null, best: Math.max(world.state.score, 0) };
  }

  // Default: cover. Tower challenge with balls mid-flight and a plank in play.
  loadChallenge(world, 0);
  const b1 = world.spawnPart('ball', 300, 110, 0);
  if (b1) Body.setVelocity(b1, { x: 9, y: -1 });
  const b2 = world.spawnPart('ball', 950, 90, 0);
  if (b2) Body.setVelocity(b2, { x: -7, y: -2 });
  const plank = world.spawnPart('plank', 640, 330, 0.5);
  if (plank) Body.setVelocity(plank, { x: 1, y: 0 });
  world.spawnPart('wheel', 180, GROUND_Y - 60, 0);
  runTicks(world, effects, 1.8);
  input.selectPart('ball');
  return { banner: null, best: Math.max(world.state.score, 0) };
}
