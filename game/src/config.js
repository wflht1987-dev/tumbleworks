// Tumbleworks — shared constants: field size, palette, parts and materials.
// The play field is a fixed 1280x800 logical stage: HUD on top, ground near the
// bottom, toolbar along the bottom edge. The canvas fills the window; on a
// 1280x800 window the stage is 1:1, which is what the screenshots use.
export const FIELD_W = 1280;
export const FIELD_H = 800;
export const HUD_H = 48;
export const GROUND_Y = 700;
export const TOOLBAR_Y = 716;
export const TOOLBAR_H = 84;
export const STEP = 1 / 60;
export const GRID = 20;
export const BEST_KEY = 'tumbleworks.best';

/** Palette: a warm dusk sky so the sandbox reads as a place, not a grid. */
export const COLORS = {
  skyTop: '#1c2b52',
  skyMid: '#4a4a72',
  skyLow: '#c96f3f',
  horizon: '#f2a65a',
  sun: '#ffd98a',
  hillFar: '#3a3f66',
  hillNear: '#2c3152',
  groundTop: '#7fae5a',
  ground: '#5b4632',
  groundDark: '#4a3826',
  toolbar: '#20242eee',
  toolbarEdge: '#3a4056',
  ink: '#f5efe2',
  inkDim: '#b9b3a4',
  accent: '#ffb347',
  accentHot: '#ff7a59',
  goalGold: '#ffd34d',
};

/**
 * Every spawnable part. kind selects the body shape; material selects the
 * physics (density / friction / bounce) and the painted texture.
 * size is [width, height] for boxes, [radius] for circles.
 */
export const PARTS = [
  { id: 'crate', label: 'Crate', key: '1', kind: 'box', size: [58, 58], material: 'wood', hint: 'Sturdy wooden box' },
  { id: 'plank', label: 'Plank', key: '2', kind: 'box', size: [150, 18], material: 'wood', hint: 'Long beam for bridges' },
  { id: 'ball', label: 'Ball', key: '3', kind: 'circle', size: [26], material: 'rubber', hint: 'Bouncy, rolls far' },
  { id: 'wheel', label: 'Wheel', key: '4', kind: 'circle', size: [30], material: 'metal', hint: 'Heavy, rolls smooth' },
  { id: 'glass', label: 'Glass', key: '5', kind: 'box', size: [72, 72], material: 'glass', hint: 'Light, slides easy' },
  { id: 'spring', label: 'Spring', key: '6', kind: 'pad', size: [76, 24], material: 'spring', hint: 'Launches what lands on it' },
  { id: 'bomb', label: 'Bomb', key: '7', kind: 'circle', size: [22], material: 'bomb', hint: 'Boom after a short fuse' },
];

/** Physics + look per material. */
export const MATERIALS = {
  wood: { density: 0.0012, friction: 0.55, frictionStatic: 0.8, restitution: 0.08, fill: '#b07a45', dark: '#8a5a2e', light: '#d9a05f' },
  metal: { density: 0.004, friction: 0.12, frictionStatic: 0.2, restitution: 0.25, fill: '#8d97a8', dark: '#5d6675', light: '#c3ccd9' },
  rubber: { density: 0.0009, friction: 0.7, frictionStatic: 1.0, restitution: 0.88, fill: '#c94f4f', dark: '#8f2f2f', light: '#e87a6a' },
  glass: { density: 0.0006, friction: 0.05, frictionStatic: 0.1, restitution: 0.2, fill: '#a8d8e8', dark: '#6fa8bc', light: '#e2f4fa' },
  spring: { density: 0.001, friction: 0.4, frictionStatic: 0.6, restitution: 1.45, fill: '#f2c14e', dark: '#b8860b', light: '#ffe08a' },
  bomb: { density: 0.0015, friction: 0.4, frictionStatic: 0.5, restitution: 0.15, fill: '#2b2b33', dark: '#17171c', light: '#55555f' },
};

/** Tools on the toolbar besides the parts. */
export const TOOLS = [
  { id: 'drag', label: 'Drag', key: 'q', hint: 'Grab and throw bodies' },
  { id: 'erase', label: 'Erase', key: 'e', hint: 'Click a body to remove it' },
];
