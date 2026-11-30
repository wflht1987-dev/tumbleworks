// Part factory: turns a toolbar part id into a matter-js body with the right
// shape, material physics and a label the world can read later.
import { MATERIALS, PARTS } from './config.js';

const { Bodies, Body, Constraint } = window.Matter;

export function partById(id) {
  return PARTS.find((p) => p.id === id) || null;
}

function baseOptions(material, label) {
  const m = MATERIALS[material];
  return {
    label,
    density: m.density,
    friction: m.friction,
    frictionStatic: m.frictionStatic,
    restitution: m.restitution,
  };
}

/**
 * Build a body for `partId` at (x, y) rotated `angle` radians.
 * The body carries plugin.part = the part id and plugin.material, plus a
 * stable spawn id for the undo stack. Bombs get plugin.fuse = seconds left.
 */
export function makePartBody(partId, x, y, angle) {
  const part = partById(partId);
  if (!part) return null;
  const opts = baseOptions(part.material, `part:${partId}`);
  let body;
  if (part.kind === 'circle') {
    body = Bodies.circle(x, y, part.size[0], opts);
  } else if (part.kind === 'pad') {
    // A spring pad is fixed in place once dropped: it is a launcher, not a toy.
    body = Bodies.rectangle(x, y, part.size[0], part.size[1], { ...opts, isStatic: true });
  } else if (part.kind === 'pin') {
    // A pin is a fixed anchor dot: ropes tie to it, and it never moves.
    body = Bodies.circle(x, y, part.size[0], { ...opts, isStatic: true });
  } else if (part.kind === 'fan') {
    // A fan is fixed in place; its angle is its blow direction.
    body = Bodies.rectangle(x, y, part.size[0], part.size[1], { ...opts, isStatic: true });
  } else if (part.kind === 'magnet') {
    // A magnet is a fixed anchor: it never moves, it pulls metal wheels.
    body = Bodies.circle(x, y, part.size[0], { ...opts, isStatic: true });
    body.plugin = body.plugin || {};
    body.plugin.range = 300;
  } else if (part.kind === 'vortex') {
    // A vortex is a fixed gravity well: it never moves, it sucks
    // everything toward it and swirls it around.
    body = Bodies.circle(x, y, part.size[0], { ...opts, isStatic: true });
    body.plugin = body.plugin || {};
    body.plugin.range = 320;
  } else if (part.kind === 'balloon') {
    // A balloon is a light dynamic circle: the world gives it lift each
    // step (see applyBuoyancy), so it floats up — and, roped to a load,
    // it can carry that load up with it. High air drag keeps the rise
    // graceful instead of rocketing to the ceiling.
    body = Bodies.circle(x, y, part.size[0], { ...opts, frictionAir: 0.05 });
  } else if (part.kind === 'bumper') {
    // A bumper is a fixed pinball post: it never moves, it bounces
    // everything off it harder than it arrived (restitution 1.35).
    body = Bodies.circle(x, y, part.size[0], { ...opts, isStatic: true });
    // matter-js zeroes restitution (and forces friction to 1) on static
    // bodies at creation, so re-apply the material values afterwards —
    // otherwise the post would bounce like a plain wall.
    body.restitution = opts.restitution;
    body.friction = opts.friction;
    body.frictionStatic = opts.frictionStatic;
  } else {
    body = Bodies.rectangle(x, y, part.size[0], part.size[1], opts);
  }
  Body.setAngle(body, angle || 0);
  body.plugin = body.plugin || {};
  body.plugin.part = partId;
  body.plugin.material = part.material;
  if (part.kind === 'circle' || part.kind === 'pin' || part.kind === 'magnet' || part.kind === 'vortex' || part.kind === 'balloon' || part.kind === 'bumper') {
    body.plugin.r = part.size[0];
  } else {
    body.plugin.w = part.size[0];
    body.plugin.h = part.size[1];
  }
  body.plugin.spawnId = `s${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
  if (partId === 'bomb') body.plugin.fuse = 1.4;
  return body;
}

/** A wheeled cart: plank chassis with two metal wheels on stiff axles. */
export function makeCart(x, y) {
  const { Constraint } = window.Matter;
  const chassis = Bodies.rectangle(x, y, 170, 20, {
    ...baseOptions('wood', 'part:cart'),
    label: 'part:cart',
  });
  chassis.plugin = { part: 'cart', material: 'wood', spawnId: `cart${Math.floor(Math.random() * 1e6)}`, w: 170, h: 20 };
  const wheelL = Bodies.circle(x - 58, y + 22, 30, baseOptions('metal', 'part:wheel'));
  const wheelR = Bodies.circle(x + 58, y + 22, 30, baseOptions('metal', 'part:wheel'));
  wheelL.plugin = { part: 'wheel', material: 'metal', spawnId: `w${Math.floor(Math.random() * 1e6)}`, r: 30 };
  wheelR.plugin = { part: 'wheel', material: 'metal', spawnId: `w${Math.floor(Math.random() * 1e6)}`, r: 30 };
  const axleL = Constraint.create({
    bodyA: chassis, pointA: { x: -58, y: 6 }, bodyB: wheelL, pointB: { x: 0, y: 0 }, stiffness: 0.9, length: 0,
  });
  const axleR = Constraint.create({
    bodyA: chassis, pointA: { x: 58, y: 6 }, bodyB: wheelR, pointB: { x: 0, y: 0 }, stiffness: 0.9, length: 0,
  });
  return { bodies: [chassis, wheelL, wheelR], constraints: [axleL, axleR] };
}

/** A crate tower: rows of boxes, each row offset half a box, on the ground. */
export function makeTower(x, baseY, rows) {
  const bodies = [];
  const w = 58;
  const h = 58;
  for (let row = 0; row < rows; row += 1) {
    const count = rows - row;
    for (let i = 0; i < count; i += 1) {
      const bx = x + (i - (count - 1) / 2) * (w + 1);
      const by = baseY - h / 2 - row * (h + 1);
      const b = Bodies.rectangle(bx, by, w, h, baseOptions('wood', 'part:crate'));
      b.plugin = { part: 'crate', material: 'wood', spawnId: `t${row}-${i}`, tower: true, w, h };
      bodies.push(b);
    }
  }
  return bodies;
}

/** The golden goal ring: a sensor zone the ball must land in, drawn as a ring. */
export function makeGoalRing(x, y, radius) {
  const ring = Bodies.circle(x, y, radius, {
    isStatic: true,
    isSensor: true,
    label: 'goal',
  });
  ring.plugin = { goal: true, radius };
  return ring;
}

const ROPE_SEG = 14; // px between rope segment centres
const ROPE_MAX_SEG = 64;

/**
 * A rope between two anchors. Each anchor is { body, local } (a point on a
 * body, in that body's local coordinates) or { point } (a fixed point in the
 * world). The rope is a chain of small bodies joined by stiff constraints,
 * so it bears weight, sags and swings. Segments share one non-colliding
 * group, so they never snag on each other. Returns { bodies, constraints }.
 */
export function makeRope(start, end, ropeId) {
  const group = Body.nextGroup(true);
  const startWorld = start.body
    ? {
      x: start.body.position.x + start.local.x * Math.cos(start.body.angle) - start.local.y * Math.sin(start.body.angle),
      y: start.body.position.y + start.local.x * Math.sin(start.body.angle) + start.local.y * Math.cos(start.body.angle),
    }
    : start.point;
  const endWorld = end.body
    ? {
      x: end.body.position.x + end.local.x * Math.cos(end.body.angle) - end.local.y * Math.sin(end.body.angle),
      y: end.body.position.y + end.local.x * Math.sin(end.body.angle) + end.local.y * Math.cos(end.body.angle),
    }
    : end.point;
  const dist = Math.hypot(endWorld.x - startWorld.x, endWorld.y - startWorld.y);
  const count = Math.max(2, Math.min(ROPE_MAX_SEG, Math.ceil(dist / ROPE_SEG)));
  const bodies = [];
  for (let i = 0; i < count; i += 1) {
    // End segments sit exactly on the anchors; the rest split the span.
    const t = count === 1 ? 0 : i / (count - 1);
    const seg = Bodies.circle(
      startWorld.x + (endWorld.x - startWorld.x) * t,
      startWorld.y + (endWorld.y - startWorld.y) * t,
      4,
      {
        label: 'part:rope',
        density: 0.0004,
        friction: 0.3,
        frictionAir: 0.008,
        collisionFilter: { group },
      },
    );
    seg.plugin = { part: 'rope', ropeId, r: 4 };
    bodies.push(seg);
  }
  const constraints = [];
  const attach = (anchor, seg) => {
    if (anchor.body) {
      return Constraint.create({
        bodyA: anchor.body, pointA: anchor.local,
        bodyB: seg, pointB: { x: 0, y: 0 },
        stiffness: 1, damping: 0.05, length: 0,
      });
    }
    return Constraint.create({
      pointA: anchor.point,
      bodyB: seg, pointB: { x: 0, y: 0 },
      stiffness: 1, damping: 0.05, length: 0,
    });
  };
  constraints.push(attach(start, bodies[0]));
  for (let i = 0; i < bodies.length - 1; i += 1) {
    constraints.push(Constraint.create({
      bodyA: bodies[i], pointA: { x: 0, y: 0 },
      bodyB: bodies[i + 1], pointB: { x: 0, y: 0 },
      stiffness: 1, damping: 0.1, length: ROPE_SEG,
    }));
  }
  constraints.push(attach(end, bodies[bodies.length - 1]));
  for (const c of constraints) {
    c.plugin = c.plugin || {};
    c.plugin.rope = true;
    c.plugin.ropeId = ropeId;
  }
  return { bodies, constraints };
}
