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
    const challenge = makeChallenge(7);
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
    loadChallenge(world, 3);
    // Pull the hanging ball up to the left on its rope and let it swing
    // into the ring: the sensor fires, confetti bursts, score shows +100.
    const ball = world.dynamicBodies().find((b) => b.plugin && b.plugin.part === 'ball');
    const rope = world.ropes()[0];
    if (ball && rope) {
      // Lay the rope straight from the pin to the release point first, so
      // the swing starts clean instead of snapping.
      const pin = { x: 480, y: 140 };
      const release = { x: 236, y: 51 };
      Body.setPosition(ball, release);
      Body.setVelocity(ball, { x: 0, y: 0 });
      Sleeping.set(ball, false);
      rope.segments.forEach((seg, i) => {
        const t = rope.segments.length === 1 ? 0 : i / (rope.segments.length - 1);
        Body.setPosition(seg, {
          x: pin.x + (release.x - pin.x) * t,
          y: pin.y + (release.y - pin.y) * t,
        });
        Body.setVelocity(seg, { x: 0, y: 0 });
        Sleeping.set(seg, false);
      });
    }
    let scored = false;
    for (let i = 0; i < Math.round(5 * TICKS); i += 1) {
      const events = world.step();
      effects.update(STEP);
      if (events.some((e) => e.type === 'challengeDone')) {
        scored = true;
        break;
      }
    }
    input.selectPart('ball');
    return { banner: scored ? { text: 'Swung In! +100', until: 9999 } : null, best: Math.max(world.state.score, 0) };
  }

  // Default: cover. The swing challenge with a fan blowing: rope, pin,
  // fan and ring all in frame, a ball mid-flight on the right.
  loadChallenge(world, 3);
  world.spawnPart('fan', 300, GROUND_Y - 28, -0.6);
  const cb1 = world.spawnPart('ball', 1100, 100, 0);
  if (cb1) Body.setVelocity(cb1, { x: -4, y: 0 });
  world.spawnPart('ball', 150, GROUND_Y - 60, 0);
  world.spawnPart('wheel', 1080, GROUND_Y - 60, 0);
  // A magnet lifting a wheel toward it: the new mechanic in frame, clear
  // of the swing ring so it cannot score by accident. (Magnet at 300,
  // wheel 110 px below it — inside the pull range, so the wheel is
  // visibly mid-lift after the ticks.)
  world.spawnPart('magnet', 880, 300, 0);
  world.spawnPart('wheel', 880, 410, 0);
  runTicks(world, effects, 1.8);
  // A balloon roped to a crate, lifting it: the new mechanic in frame.
  // Placed AFTER the staging ticks, so the shot catches them exactly as
  // put down — a fresh rope's end segments sit inside the bodies they
  // tie to, and the solver's first-tick shove would fling the light
  // balloon across the frame before the shutter.
  const balloon = world.spawnPart('balloon', 180, 380, 0);
  const liftCrate = world.spawnPart('crate', 180, 480, 0);
  if (balloon && liftCrate) {
    world.addRope(
      { body: balloon, local: { x: 0, y: 0 } },
      { body: liftCrate, local: { x: 0, y: 0 } },
    );
  }
  // Bumpers with a ball about to drop on them: the new mechanic in frame.
  for (const [x, y] of [[950, 350], [1060, 430], [880, 450]]) world.spawnPart('bumper', x, y, 0);
  world.spawnPart('ball', 1000, 120, 0);
  input.selectTool('rope');
  return { banner: null, best: Math.max(world.state.score, 0) };
}
