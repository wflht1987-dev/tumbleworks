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

export const CHALLENGES = [towerChallenge, goalChallenge, bridgeChallenge, swingChallenge, magnetChallenge, freePlay];

export function makeChallenge(index) {
  return CHALLENGES[index % CHALLENGES.length]();
}
