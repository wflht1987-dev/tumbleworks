// Part factory: turns a toolbar part id into a matter-js body with the right
// shape, material physics and a label the world can read later.
import { MATERIALS, PARTS } from './config.js';

const { Bodies, Body } = window.Matter;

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
  } else {
    body = Bodies.rectangle(x, y, part.size[0], part.size[1], opts);
  }
  Body.setAngle(body, angle || 0);
  body.plugin = body.plugin || {};
  body.plugin.part = partId;
  body.plugin.material = part.material;
  if (part.kind === 'circle') {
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
