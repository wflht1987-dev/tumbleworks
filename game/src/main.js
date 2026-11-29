// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. Screens: title,
// play, paused, help. ?shot=cover|collapse|vehicle|goal stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, FIELD_H, FIELD_W, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createEffects } from './effects.js';
import {
  ACTION_CHALLENGE, ACTION_CLEAR, ACTION_GRAVITY, ACTION_HELP,
  ACTION_MUTE, ACTION_PAUSE, ACTION_SLOWMO, ACTION_UNDO, createInput,
} from './input.js';
import { createRenderer, layoutToolbar } from './render.js';
import { CHALLENGES, makeChallenge } from './scenes.js';
import { stageShot } from './shots.js';
import { isMuted, playClick, toggleMute } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
void createRandom(seed);

const canvas = document.getElementById('game');
canvas.width = FIELD_W;
canvas.height = FIELD_H;
const status = document.getElementById('status');
const world = createWorld(createEffects());
const effects = world.effects;
const renderer = createRenderer(canvas);
const input = createInput(canvas, world);
// Debug handle for headless smoke tests (does not affect play).
window.__tumble = { world, input, effects, layoutToolbar };

let screen = 'title';
let screenBeforeHelp = 'title';
let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
} catch {
  best = 0;
}
let challengeIndex = 0;
let banner = null;
let toast = null;
let time = 0;

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

function showToast(text, seconds = 2.5) {
  toast = { text, until: time + seconds };
}

function loadChallenge(index, silent) {
  challengeIndex = ((index % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length;
  world.clearAll();
  const challenge = makeChallenge(challengeIndex);
  challenge.setup(world);
  world.setChallenge(challenge);
  if (!silent) showToast(`${challenge.name} — ${challenge.goal}`);
  announce(`${challenge.name}. ${challenge.goal}`);
  return challenge;
}

function currentChallengeView() {
  const ch = world.state.challenge;
  if (!ch) return null;
  let progress = 0;
  try {
    progress = ch.check(world).progress || 0;
  } catch {
    progress = 0;
  }
  return { id: ch.id, name: ch.name, goal: ch.goal, progress };
}

function drainEvents() {
  // Events are returned by world.step(); the loop collects them there.
}

function handleActions() {
  const actions = input.takeActions();
  if (actions & ACTION_PAUSE) {
    if (screen === 'help') {
      screen = screenBeforeHelp;
    } else if (screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    } else if (screen === 'paused') {
      screen = 'play';
      announce('Playing.');
    } else if (screen === 'title') {
      startGame();
    }
  }
  if (actions & ACTION_HELP) {
    if (screen === 'help') screen = screenBeforeHelp;
    else {
      screenBeforeHelp = screen === 'title' ? 'title' : 'play';
      screen = 'help';
    }
  }
  if (actions & ACTION_MUTE) {
    const muted = toggleMute();
    showToast(muted ? 'Sound off' : 'Sound on');
  }
  if (actions & ACTION_GRAVITY) {
    const name = world.cycleGravity();
    showToast(`Gravity: ${name}`);
    playClick();
  }
  if (actions & ACTION_SLOWMO) {
    const on = world.toggleSlowMo();
    showToast(on ? 'Slow motion on' : 'Slow motion off');
    playClick();
  }
  if (actions & ACTION_UNDO) {
    if (world.undo()) showToast('Undone');
  }
  if (actions & ACTION_CLEAR) {
    world.clearDynamic();
    showToast('Field cleared');
    playClick();
  }
  if (actions & ACTION_CHALLENGE) {
    loadChallenge(challengeIndex + 1);
    playClick();
  }
}

function startGame() {
  screen = 'play';
  announce('Playing. Pick a part and click the field to place it.');
}

function runShot(name) {
  const staged = stageShot(name, world, effects, input);
  const view = {
    world, effects, input,
    screen: 'play',
    best: Math.max(best, staged.best || 0),
    banner: staged.banner,
    toast: null,
    time: 8,
    gravityName: world.gravityName(),
    slowMo: false,
    challenge: currentChallengeView(),
  };
  let painted = 0;
  function paint() {
    renderer.draw(view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  loadChallenge(0, true);
  let accumulator = 0;
  let last = performance.now();

  function stepWorld() {
    const events = world.step();
    for (const ev of events) {
      if (ev.type === 'challengeDone') {
        banner = { text: ev.title, until: time + 2.6 };
        if (world.state.score > best) {
          best = world.state.score;
          saveBest(best);
        }
        announce(`${ev.title} Score ${world.state.score}.`);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += dt;
    handleActions();
    if (screen === 'title' || screen === 'play') {
      accumulator += dt;
      while (accumulator >= STEP && (screen === 'title' || screen === 'play')) {
        stepWorld();
        accumulator -= STEP;
      }
      effects.update(dt);
    }
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    renderer.draw({
      world, effects, input,
      screen,
      best,
      banner: banner && time < banner.until ? banner : null,
      toast: toast && time < toast.until ? toast : null,
      time,
      gravityName: world.gravityName(),
      slowMo: world.state.slowMo,
      challenge: currentChallengeView(),
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  canvas.addEventListener('mousedown', () => {
    if (screen === 'title') startGame();
  });

  announce('Tumbleworks. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
