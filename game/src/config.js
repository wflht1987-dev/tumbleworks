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
  pinSteel: '#9aa7b8',
  pinGold: '#ffd34d',
  fanTeal: '#2e8f86',
  fanDark: '#1d5f59',
  fanBlade: '#d8f3ef',
  magnetRed: '#d64541',
  magnetSilver: '#cfd6dd',
  vortexPurple: '#8b5cf6',
  vortexDark: '#4c1d95',
  vortexCore: '#e9d5ff',
  balloonRed: '#e85d75',
  balloonDark: '#a83246',
  balloonLight: '#f7a8b8',
  bumperPink: '#ff5d8f',
  bumperDark: '#b8325f',
  bumperLight: '#ffb3c8',
  bumperCore: '#ffe066',
  ropeTan: '#c9a86a',
  ropeDark: '#8a6a3f',
  star: '#f5efe2',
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
  { id: 'pin', label: 'Pin', key: '8', kind: 'pin', size: [10], material: 'steel', hint: 'Fixed anchor — tie ropes to it' },
  { id: 'fan', label: 'Fan', key: '9', kind: 'fan', size: [56, 56], material: 'fan', hint: 'Blows wind — rotate with R / F' },
  { id: 'magnet', label: 'Magnet', key: '0', kind: 'magnet', size: [28], material: 'magnet', hint: 'Pulls metal wheels toward it' },
  { id: 'vortex', label: 'Vortex', key: 'b', kind: 'vortex', size: [30], material: 'vortex', hint: 'Sucks everything toward it' },
  { id: 'balloon', label: 'Balloon', key: 'v', kind: 'balloon', size: [26], material: 'balloon', hint: 'Floats up — tie it to a load to lift it' },
  { id: 'bumper', label: 'Bumper', key: 'n', kind: 'bumper', size: [30], material: 'bumper', hint: 'Super-bouncy — balls ping off it for points' },
];

/** Physics + look per material. */
export const MATERIALS = {
  wood: { density: 0.0012, friction: 0.55, frictionStatic: 0.8, restitution: 0.08, fill: '#b07a45', dark: '#8a5a2e', light: '#d9a05f' },
  metal: { density: 0.004, friction: 0.12, frictionStatic: 0.2, restitution: 0.25, fill: '#8d97a8', dark: '#5d6675', light: '#c3ccd9' },
  rubber: { density: 0.0009, friction: 0.7, frictionStatic: 1.0, restitution: 0.88, fill: '#c94f4f', dark: '#8f2f2f', light: '#e87a6a' },
  glass: { density: 0.0006, friction: 0.05, frictionStatic: 0.1, restitution: 0.2, fill: '#a8d8e8', dark: '#6fa8bc', light: '#e2f4fa' },
  spring: { density: 0.001, friction: 0.4, frictionStatic: 0.6, restitution: 1.45, fill: '#f2c14e', dark: '#b8860b', light: '#ffe08a' },
  bomb: { density: 0.0015, friction: 0.4, frictionStatic: 0.5, restitution: 0.15, fill: '#2b2b33', dark: '#17171c', light: '#55555f' },
  steel: { density: 0.004, friction: 0.3, frictionStatic: 0.5, restitution: 0.2, fill: '#9aa7b8', dark: '#5d6675', light: '#c3ccd9' },
  fan: { density: 0.001, friction: 0.4, frictionStatic: 0.6, restitution: 0.2, fill: '#2e8f86', dark: '#1d5f59', light: '#7fd1c6' },
  magnet: { density: 0.001, friction: 0.4, frictionStatic: 0.6, restitution: 0.2, fill: '#d64541', dark: '#8f2f2f', light: '#e87a6a' },
  vortex: { density: 0.001, friction: 0.4, frictionStatic: 0.6, restitution: 0.2, fill: '#8b5cf6', dark: '#4c1d95', light: '#c4b5fd' },
  balloon: { density: 0.0004, friction: 0.3, frictionStatic: 0.4, restitution: 0.5, fill: '#e85d75', dark: '#a83246', light: '#f7a8b8' },
  bumper: { density: 0.001, friction: 0.2, frictionStatic: 0.3, restitution: 1.35, fill: '#ff5d8f', dark: '#b8325f', light: '#ffb3c8' },
};

/** Tools on the toolbar besides the parts. */
export const TOOLS = [
  { id: 'drag', label: 'Drag', key: 'Q', hint: 'Grab and throw bodies' },
  { id: 'erase', label: 'Erase', key: 'E', hint: 'Click a body to remove it' },
  { id: 'rope', label: 'Rope', key: 'W', hint: 'Click two points to tie a rope' },
];
