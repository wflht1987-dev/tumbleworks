// Challenges: the goals beyond free play. Each one sets up the field and
// reports progress 0..1 plus a done flag the world scores once.
import { FIELD_W, GROUND_Y } from './config.js';
import { makeGoalRing, makeTower } from './parts.js';

const { Bodies, Composite } = window.Matter;

function towerChallenge() {
  let blocks = [];
  return {
    id: 'tower',
    name: 'Topple the Tower',
    goal: 'Knock 80% of the tower down',
    setup(world) {
      blocks = makeTower(640, GROUND_Y, 5);
      for (const b of blocks) {
        b.plugin.startX = b.position.x;
        Composite.add(world.engine.world, b);
      }
    },
    check() {
      let toppled = 0;
      for (const b of blocks) {
        const tipped = Math.abs(b.angle) > 0.45 || Math.abs(b.position.x - b.plugin.startX) > 100;
        if (tipped) toppled += 1;
      }
      const progress = blocks.length ? toppled / blocks.length : 0;
      return {
        progress,
        done: progress >= 0.8,
        points: 150,
        title: 'Tower Toppled! +150',
        x: 640,
        y: 320,
      };
    },
  };
}

function goalChallenge() {
  let ring = null;
  return {
    id: 'goal',
    name: 'Ring the Goal',
    goal: 'Land a ball or wheel in the ring',
    setup(world) {
      ring = makeGoalRing(1080, 300, 46);
      Composite.add(world.engine.world, ring);
      // A spring pad and a few crates to help the player launch a ball up.
      const pad = Bodies.rectangle(880, GROUND_Y - 12, 76, 24, {
        isStatic: true, label: 'part:spring', restitution: 1.45, friction: 0.4,
      });
      pad.plugin = { part: 'spring', material: 'spring', w: 76, h: 24 };
      Composite.add(world.engine.world, pad);
      for (const [x, y] of [[180, GROUND_Y - 29], [240, GROUND_Y - 29], [210, GROUND_Y - 87]]) {
        const c = Bodies.rectangle(x, y, 58, 58, { label: 'part:crate', density: 0.0012, friction: 0.55, restitution: 0.08 });
        c.plugin = { part: 'crate', material: 'wood', w: 58, h: 58 };
        Composite.add(world.engine.world, c);
      }
      // One ball ready to throw.
      world.spawnPart('ball', 420, GROUND_Y - 120, 0);
    },
    check(world) {
      // Progress: how close the nearest ball or wheel is to the ring.
      let best = 1;
      for (const b of world.dynamicBodies()) {
        if (b.plugin && (b.plugin.part === 'ball' || b.plugin.part === 'wheel')) {
          const d = Math.hypot(b.position.x - ring.position.x, b.position.y - ring.position.y);
          best = Math.min(best, d / 600);
        }
      }
      // The world scores the actual goal on the sensor collision.
      return { progress: 1 - best, done: false };
    },
  };
}

function bridgeChallenge() {
  let wheel = null;
  return {
    id: 'bridge',
    name: 'Bridge the Gap',
    goal: 'Roll a wheel past the gold zone',
    setup(world) {
      // Two crate stacks form a canyon with a 112 px gap; one plank spans it.
      for (const [x, y] of [[560, GROUND_Y - 29], [560, GROUND_Y - 87], [730, GROUND_Y - 29], [730, GROUND_Y - 87]]) {
        const c = Bodies.rectangle(x, y, 58, 58, {
          isStatic: true, label: 'part:crate', friction: 0.55, restitution: 0.08,
        });
        c.plugin = { part: 'crate', material: 'wood', w: 58, h: 58 };
        Composite.add(world.engine.world, c);
      }
      wheel = world.spawnPart('wheel', 300, GROUND_Y - 60, 0);
    },
    check() {
      if (!wheel) return { progress: 0, done: false };
      const progress = Math.max(0, Math.min(1, (wheel.position.x - 300) / 700));
      return {
        progress,
        done: wheel.position.x > 1000,
        points: 150,
        title: 'Gap Bridged! +150',
        x: 1000,
        y: 420,
      };
    },
  };
}

function swingChallenge() {
  let ball = null;
  let ring = null;
  // The ball hangs from a pin on a rope, 260 px long. The ring sits on the
  // ball's swing arc, so a good shove (drag and release) carries it in — or
  // the player can place a fan and blow it in instead.
  const PIN = { x: 480, y: 140 };
  const RING = { x: 690, y: 330 };
  return {
    id: 'swing',
    name: 'Swing the Ball',
    goal: 'Swing the ball into the ring',
    setup(world) {
      const pin = Bodies.circle(PIN.x, PIN.y, 10, {
        isStatic: true, label: 'part:pin', friction: 0.3,
      });
      pin.plugin = { part: 'pin', material: 'steel', r: 10 };
      Composite.add(world.engine.world, pin);
      ball = world.spawnPart('ball', PIN.x, PIN.y + 260, 0);
      world.addRope(
        { body: pin, local: { x: 0, y: 0 } },
        { body: ball, local: { x: 0, y: 0 } },
      );
      ring = makeGoalRing(RING.x, RING.y, 46);
      Composite.add(world.engine.world, ring);
    },
    check(world) {
      // Progress: how close the ball is to the ring.
      let best = 1;
      if (ball) {
        const d = Math.hypot(ball.position.x - RING.x, ball.position.y - RING.y);
        best = Math.min(1, d / 600);
      }
      // The world scores the actual goal on the sensor collision.
      return { progress: 1 - best, done: false };
    },
  };
}

function magnetChallenge() {
  let ring = null;
  // A wheel rests on a ledge, a gold ring high above it (640, 240): place
  // one magnet near the ring and it pulls the wheel up into the ring. One
  // magnet is enough — a wheel sticks to the nearest magnet, so a ladder of
  // magnets cannot hand it up; the puzzle is placing the single magnet
  // close enough to the ring (within ~160 px of the wheel) that the wheel
  // is pulled into the sensor.
  const WHEEL = { x: 640, y: GROUND_Y - 329 };
  const RING = { x: 640, y: 240 };
  return {
    id: 'magnet',
    name: 'Magnet Lift',
    goal: 'Place a magnet (0) near the ring to pull the wheel up into it',
    setup(world) {
      // A floating ledge for the wheel to sit on.
      const ledge = Bodies.rectangle(640, GROUND_Y - 290, 150, 18, {
        isStatic: true, label: 'part:plank', friction: 0.4,
      });
      ledge.plugin = { part: 'plank', material: 'wood', w: 150, h: 18 };
      Composite.add(world.engine.world, ledge);
      world.spawnPart('wheel', WHEEL.x, WHEEL.y, 0);
      ring = makeGoalRing(RING.x, RING.y, 46);
      Composite.add(world.engine.world, ring);
    },
    check(world) {
      // Progress: how close the nearest wheel is to the ring.
      let best = 1;
      for (const b of world.dynamicBodies()) {
        if (b.plugin && b.plugin.part === 'wheel') {
          const d = Math.hypot(b.position.x - ring.position.x, b.position.y - ring.position.y);
          best = Math.min(best, d / 200);
        }
      }
      // The world scores the actual goal on the sensor collision.
      return { progress: 1 - best, done: false };
    },
  };
}

function gauntletChallenge() {
  let ring = null;
  // The capstone: two skills in one run. A wheel sits on a high ledge
  // with a 120 px gap to the far ledge — bridge it with a plank, roll the
  // wheel across, then place a magnet near the gold ring above the far
  // ledge to lift the wheel in. Worth +200 because it takes both tricks.
  const WHEEL = { x: 520, y: 350 };
  const RING = { x: 790, y: 240 };
  return {
    id: 'gauntlet',
    name: 'The Gauntlet',
    goal: 'Bridge the gap, roll across, then magnet-lift the wheel into the ring',
    setup(world) {
      // Two floating ledges with a 120 px gap; one 150 px plank spans it.
      for (const [x] of [[520], [790]]) {
        const ledge = Bodies.rectangle(x, 380, 150, 18, {
          isStatic: true, label: 'part:plank', friction: 0.4,
        });
        ledge.plugin = { part: 'plank', material: 'wood', w: 150, h: 18 };
        Composite.add(world.engine.world, ledge);
      }
      world.spawnPart('wheel', WHEEL.x, WHEEL.y, 0);
      ring = makeGoalRing(RING.x, RING.y, 46);
      Composite.add(world.engine.world, ring);
    },
    check(world) {
      // Half the progress for crossing the gap, half for ring proximity.
      // Done when the wheel gets within 85 px of the ring: a wheel that
      // just rests against a magnet placed on the ring stops ~58 px out,
      // so the ring sensor alone would miss a gentle lift, while a wheel
      // merely sitting on the far ledge is 101 px away and cannot fluke it.
      let cross = 0;
      let near = 0;
      let best = Infinity;
      for (const b of world.dynamicBodies()) {
        if (b.plugin && b.plugin.part === 'wheel') {
          cross = Math.max(0, Math.min(1, (b.position.x - 520) / 270));
          const d = Math.hypot(b.position.x - ring.position.x, b.position.y - ring.position.y);
          best = Math.min(best, d);
          near = Math.max(0, 1 - d / 200);
        }
      }
      if (best < 85) {
        return { progress: 1, done: true, points: 200, title: 'Gauntlet Cleared! +200', x: 790, y: 240 };
      }
      // The world also scores the actual goal on the sensor collision (+200).
      return { progress: 0.5 * cross + 0.5 * near, done: false };
    },
  };
}

function vortexChallenge() {
  let ring = null;
  // The vortex's own challenge: a ball rests on a ledge, a gold ring
  // 165 px above it. A vortex placed at the ring pulls the ball up from
  // ~165 px — inside the range where the pull beats gravity — and the
  // ball spirals into the sensor. (A ball on the ground 300+ px below
  // would sit outside the pull's effective reach, so the ledge matters.)
  const BALL = { x: 640, y: GROUND_Y - 240 };
  const RING = { x: 640, y: 300 };
  return {
    id: 'vortex',
    name: 'Vortex Lift',
    goal: 'Place a vortex (B) near the ring to suck the ball up into it',
    setup(world) {
      // A floating ledge for the ball to sit on.
      const ledge = Bodies.rectangle(640, GROUND_Y - 200, 150, 18, {
        isStatic: true, label: 'part:plank', friction: 0.4,
      });
      ledge.plugin = { part: 'plank', material: 'wood', w: 150, h: 18 };
      Composite.add(world.engine.world, ledge);
      world.spawnPart('ball', BALL.x, BALL.y, 0);
      ring = makeGoalRing(RING.x, RING.y, 46);
      Composite.add(world.engine.world, ring);
    },
    check(world) {
      // Progress: how close the nearest ball is to the ring.
      let best = 1;
      for (const b of world.dynamicBodies()) {
        if (b.plugin && b.plugin.part === 'ball') {
          const d = Math.hypot(b.position.x - ring.position.x, b.position.y - ring.position.y);
          best = Math.min(best, d / 600);
        }
      }
      // The world scores the actual goal on the sensor collision.
      return { progress: 1 - best, done: false };
    },
  };
}

function balloonChallenge() {
  let ring = null;
  // The balloon's own challenge: a ball rests at the bottom of a shaft,
  // a gold ring 434 px above it. Tie one or two balloons (V) to the ball
  // with ropes (W) and they float it up into the ring. The shaft matters:
  // a lone balloon's first-tick rope shove flings it sideways and the
  // ball then pendulums across the whole field (live probe: the ball
  // wandered to x=164–513 and never crossed the ring in 20 s), so two
  // static planks keep the lift on the ring's line. (Probe: one balloon
  // carries the ball from the ground to ring height in ~3 s.)
  const BALL = { x: 640, y: GROUND_Y - 26 };
  const RING = { x: 640, y: 240 };
  return {
    id: 'balloon',
    name: 'Balloon Lift',
    goal: 'Tie balloons (V) to the ball with ropes (W) and float it up the shaft into the ring',
    setup(world) {
      // Shaft walls: 160 px gap, ball and balloon both fit with room.
      for (const [x] of [[551], [729]]) {
        const wall = Bodies.rectangle(x, 450, 18, 500, {
          isStatic: true, label: 'part:plank', friction: 0.4,
        });
        wall.plugin = { part: 'plank', material: 'wood', w: 18, h: 500 };
        Composite.add(world.engine.world, wall);
      }
      world.spawnPart('ball', BALL.x, BALL.y, 0);
      ring = makeGoalRing(RING.x, RING.y, 46);
      Composite.add(world.engine.world, ring);
    },
    check(world) {
      // Progress: how close the nearest ball is to the ring.
      let best = 1;
      for (const b of world.dynamicBodies()) {
        if (b.plugin && b.plugin.part === 'ball') {
          const d = Math.hypot(b.position.x - ring.position.x, b.position.y - ring.position.y);
          best = Math.min(best, d / 600);
        }
      }
      // The world scores the actual goal on the sensor collision.
      return { progress: 1 - best, done: false };
    },
  };
}

function pinballChallenge() {
  let ring = null;
  // The bumper's own challenge: a ball drops from the top through a
  // field of six bumpers into the gold ring. Every bounce scores (with
  // a combo), so even a miss feels rewarding; the ring is worth +150.
  const BALL = { x: 640, y: 90 };
  const RING = { x: 640, y: 620 };
  const POSTS = [[500, 300], [640, 250], [780, 300], [560, 430], [720, 430], [640, 540]];
  return {
    id: 'pinball',
    name: 'Pinball',
    goal: 'Drop the ball through the bumpers into the ring — every bounce scores',
    setup(world) {
      for (const [x, y] of POSTS) {
        const post = Bodies.circle(x, y, 30, { isStatic: true, label: 'part:bumper', restitution: 1.35, friction: 0.2 });
        post.plugin = { part: 'bumper', material: 'bumper', r: 30 };
        // matter-js zeroes restitution on static bodies at creation; re-apply.
        post.restitution = 1.35;
        post.friction = 0.2;
        Composite.add(world.engine.world, post);
      }
      world.spawnPart('ball', BALL.x, BALL.y, 0);
      ring = makeGoalRing(RING.x, RING.y, 46);
      Composite.add(world.engine.world, ring);
    },
    check(world) {
      let best = 1;
      for (const b of world.dynamicBodies()) {
        if (b.plugin && b.plugin.part === 'ball') {
          const d = Math.hypot(b.position.x - ring.position.x, b.position.y - ring.position.y);
          best = Math.min(best, d / 600);
        }
      }
      return { progress: 1 - best, done: false };
    },
  };
}

function freePlay() {
  return {
    id: 'free',
    name: 'Free Play',
    goal: 'No goal — build and break things',
    setup() {},
    check() {
      return { progress: 0, done: false };
    },
  };
}

export const CHALLENGES = [towerChallenge, goalChallenge, bridgeChallenge, swingChallenge, magnetChallenge, gauntletChallenge, vortexChallenge, balloonChallenge, pinballChallenge, freePlay];

export function makeChallenge(index) {
  return CHALLENGES[index % CHALLENGES.length]();
}
