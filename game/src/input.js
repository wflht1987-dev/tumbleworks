// Input: mouse + keyboard. The toolbar lives on the canvas, so clicks there
// select parts/tools or fire actions; clicks in the field place the selected
// part, grab a body (drag tool), or erase one. Dragging uses a real constraint
// so a flung body keeps its momentum. Keys: 1-7 parts, Q drag, E erase,
// R/F rotate, Space/P pause, G gravity, S slow-mo, T snap, Z undo, C clear,
// Tab next challenge, H help, M mute, wheel rotates the ghost.
import { FIELD_W, FIELD_H, GRID, PARTS } from './config.js';
import { toolbarHit } from './render.js';
import { playPop, unlockAudio } from './audio.js';

const { Body, Composite, Constraint, Query, Sleeping } = window.Matter;

export const ACTION_PAUSE = 1 << 0;
export const ACTION_HELP = 1 << 1;
export const ACTION_MUTE = 1 << 2;
export const ACTION_GRAVITY = 1 << 3;
export const ACTION_SLOWMO = 1 << 4;
export const ACTION_UNDO = 1 << 5;
export const ACTION_CLEAR = 1 << 6;
export const ACTION_CHALLENGE = 1 << 7;

const ROT_STEP = Math.PI / 12;

export function createInput(canvas, world) {
  const mouse = { x: FIELD_W / 2, y: 320, down: false };
  let selectedPart = 'crate';
  let selectedTool = null; // null = placing parts; 'drag' | 'erase' | 'rope'
  let ghostAngle = 0;
  let snapOn = true;
  let actions = 0;
  let grab = null;
  let lastSpawnAt = 0;
  let lastSpawnX = 0;
  let lastSpawnY = 0;
  // Rope tool: the first anchor while the player aims the second one.
  let ropeStart = null;

  function toField(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * FIELD_W,
      y: ((e.clientY - rect.top) / rect.height) * FIELD_H,
    };
  }

  function ghostPos() {
    let { x, y } = mouse;
    if (snapOn) {
      x = Math.round(x / GRID) * GRID;
      y = Math.round(y / GRID) * GRID;
    }
    return { x, y };
  }

  function ghostValid() {
    const { y } = mouse;
    return y > 60 && y < 700;
  }

  function bodyAt(x, y) {
    const found = Query.point(world.bodies(), { x, y });
    return found.length ? found[found.length - 1] : null;
  }

  /** A rope anchor: a body (with the click as a local point) or a fixed point. */
  function pickAnchor(x, y) {
    const b = bodyAt(x, y);
    if (b && !b.isSensor && b.label !== 'ground' && b.label !== 'wall') {
      const dx = x - b.position.x;
      const dy = y - b.position.y;
      const cos = Math.cos(-b.angle);
      const sin = Math.sin(-b.angle);
      return { body: b, local: { x: dx * cos - dy * sin, y: dx * sin + dy * cos } };
    }
    return { point: { x, y } };
  }

  /** World position of a rope anchor, for the preview line. */
  function anchorWorld(anchor) {
    if (anchor.body) {
      return {
        x: anchor.body.position.x + anchor.local.x * Math.cos(anchor.body.angle) - anchor.local.y * Math.sin(anchor.body.angle),
        y: anchor.body.position.y + anchor.local.x * Math.sin(anchor.body.angle) + anchor.local.y * Math.cos(anchor.body.angle),
      };
    }
    return anchor.point;
  }

  function placeAt(x, y) {
    if (!ghostValid()) return;
    const p = ghostPos();
    const body = world.spawnPart(selectedPart, p.x, p.y, ghostAngle);
    if (body) {
      playPop();
      lastSpawnAt = performance.now();
      lastSpawnX = p.x;
      lastSpawnY = p.y;
    }
  }

  function startGrab(body, x, y) {
    Sleeping.set(body, false);
    const dx = x - body.position.x;
    const dy = y - body.position.y;
    const cos = Math.cos(-body.angle);
    const sin = Math.sin(-body.angle);
    const local = { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
    const c = Constraint.create({
      pointA: { x, y },
      bodyB: body,
      pointB: local,
      stiffness: 0.08,
      damping: 0.08,
      length: 0,
    });
    Composite.add(world.engine.world, c);
    grab = { constraint: c, body };
  }

  function endGrab() {
    if (!grab) return;
    Composite.remove(world.engine.world, grab.constraint);
    grab = null;
  }

  function onMouseDown(e) {
    unlockAudio();
    // Right-click cancels a half-tied rope.
    if (e.button === 2) {
      ropeStart = null;
      return;
    }
    const p = toField(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    const hit = toolbarHit(p.x, p.y);
    if (hit) {
      if (hit.type === 'part') {
        selectedPart = hit.id;
        selectedTool = null;
        ropeStart = null;
      } else if (hit.type === 'tool') {
        selectedTool = hit.id;
        selectedPart = null;
        ropeStart = null;
      } else if (hit.type === 'action') {
        actions |= hit.action;
      }
      return;
    }
    if (selectedTool === 'erase') {
      const b = bodyAt(p.x, p.y);
      if (b) world.removeBody(b);
      return;
    }
    if (selectedTool === 'drag') {
      const b = bodyAt(p.x, p.y);
      if (b && !b.isStatic && !b.isSensor) startGrab(b, p.x, p.y);
      return;
    }
    if (selectedTool === 'rope') {
      if (!ghostValid()) return;
      const anchor = pickAnchor(p.x, p.y);
      if (!ropeStart) {
        ropeStart = anchor;
        playPop();
      } else {
        world.addRope(ropeStart, anchor);
        ropeStart = null;
        playPop();
      }
      return;
    }
    if (selectedPart) placeAt(p.x, p.y);
  }

  function onMouseMove(e) {
    const p = toField(e);
    mouse.x = p.x;
    mouse.y = p.y;
    if (grab) {
      grab.constraint.pointA.x = p.x;
      grab.constraint.pointA.y = p.y;
    } else if (mouse.down && selectedPart && !selectedTool) {
      const gp = ghostPos();
      const now = performance.now();
      if (now - lastSpawnAt > 150 && Math.hypot(gp.x - lastSpawnX, gp.y - lastSpawnY) > 46) {
        placeAt(p.x, p.y);
      }
    }
  }

  function onMouseUp() {
    mouse.down = false;
    endGrab();
  }

  function onWheel(e) {
    e.preventDefault();
    const dir = e.deltaY > 0 ? 1 : -1;
    if (grab) {
      Body.setAngle(grab.body, grab.body.angle + dir * ROT_STEP);
    } else {
      ghostAngle += dir * ROT_STEP;
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Tab') {
      e.preventDefault();
      actions |= ACTION_CHALLENGE;
      return;
    }
    const partIndex = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].indexOf(e.key);
    if (partIndex >= 0 && PARTS[partIndex]) {
      selectedPart = PARTS[partIndex].id;
      selectedTool = null;
      ropeStart = null;
      return;
    }
    switch (e.key.toLowerCase()) {
      case 'q':
        selectedTool = 'drag';
        selectedPart = null;
        ropeStart = null;
        break;
      case 'e':
        selectedTool = 'erase';
        selectedPart = null;
        ropeStart = null;
        break;
      case 'w':
        selectedTool = 'rope';
        selectedPart = null;
        ropeStart = null;
        break;
      case ' ':
      case 'p':
        e.preventDefault();
        actions |= ACTION_PAUSE;
        break;
      case 'escape':
        // First Escape cancels a half-tied rope; the next one pauses.
        if (ropeStart) {
          ropeStart = null;
          return;
        }
        actions |= ACTION_PAUSE;
        break;
      case 'g':
        actions |= ACTION_GRAVITY;
        break;
      case 's':
        actions |= ACTION_SLOWMO;
        break;
      case 't':
        snapOn = !snapOn;
        break;
      case 'z':
        actions |= ACTION_UNDO;
        break;
      case 'c':
        actions |= ACTION_CLEAR;
        break;
      case 'h':
        actions |= ACTION_HELP;
        break;
      case 'm':
        actions |= ACTION_MUTE;
        break;
      case 'r':
        if (grab) Body.setAngle(grab.body, grab.body.angle + ROT_STEP);
        else ghostAngle += ROT_STEP;
        break;
      case 'f':
        if (grab) Body.setAngle(grab.body, grab.body.angle - ROT_STEP);
        else ghostAngle -= ROT_STEP;
        break;
      default:
        break;
    }
  }

  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function takeActions() {
    const a = actions;
    actions = 0;
    return a;
  }

  return {
    mouse,
    takeActions,
    get selectedPart() {
      return selectedPart;
    },
    get selectedTool() {
      return selectedTool;
    },
    get ghostAngle() {
      return ghostAngle;
    },
    get snapOn() {
      return snapOn;
    },
    get grabBody() {
      return grab ? grab.body : null;
    },
    get ropeStart() {
      return ropeStart;
    },
    ropeStartWorld() {
      return ropeStart ? anchorWorld(ropeStart) : null;
    },
    ghostPos,
    ghostValid,
    selectPart(id) {
      selectedPart = id;
      selectedTool = null;
      ropeStart = null;
    },
    selectTool(id) {
      selectedTool = id;
      selectedPart = null;
      ropeStart = null;
    },
  };
}
