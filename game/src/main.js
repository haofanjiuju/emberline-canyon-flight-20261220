// EMBERLINE — Canyon Fire Patrol: 6-mission biplane flight game (rings, river
// scoop, water drops, camp supply, mesa climb, landing; chase + cockpit views).
// Boot, fixed-step loop, camera, and the ?shot= screenshot scenes (real renders).

import { STEP, BEST_KEY } from './config.js';
import { createState, stepFlight } from './physics.js';
import { centreX, riverX, terrainHeight, RINGS, FIRES, CAMP, RUNWAY } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { missionTarget } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = new Renderer(canvas);
const sound = new SoundBank();
let state = createState();
let cockpit = false;
let best = Number(localStorage.getItem(BEST_KEY)) || 0;
let simTime = 0;

function fit() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}
window.addEventListener('resize', fit);
fit();

function start() {
  if (state.mode === 'ready') {
    state = createState();          // attract mode may have flown the rings already
    state.mode = 'flying';
    state.message = 'THREAD THE THREE RINGS';
    state.messageT = 3.4;
    sound.start();
  }
}
function restart() {
  const wasCockpit = cockpit;
  state = createState();
  state.mode = 'flying';
  cockpit = wasCockpit;
  sound.start();
}

const input = new Input((action) => {
  sound.start();
  if (action === 'camera') cockpit = !cockpit;
  else if (action === 'pause') {
    if (state.mode === 'flying') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'flying';
  } else if (action === 'restart') restart();
  else if (action === 'mute') sound.toggleMute();
  else if (action === 'start') start();
});
canvas.addEventListener('pointerdown', () => { sound.start(); start(); });

/** Heading that points the nose from (x,z) at (tx,tz). */
const aim = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

/**
 * Screenshot poses: the same simulation state a player would be in, placed
 * at the photogenic second. Rendering is untouched — these are real frames.
 */
function poseShot(name) {
  const s = state;
  s.mode = 'flying';
  if (name === 'cover') {
    s.z = RINGS[1].z - 232; s.x = centreX(s.z) - 30; s.y = RINGS[1].y - 8;
    s.heading = aim(s.x, s.z, RINGS[1].x, RINGS[1].z);
    s.pitch = 0.02; s.roll = -0.3; s.speed = 63; s.throttle = 0.74;
    s.mission = 0; s.sub = 1; RINGS[0].passed = true;
    s.water = 38; s.fuel = 88; s.score = 200; s.time = 74;
    simTime = 12.6;
  } else if (name === 'fire') {
    const f = FIRES[0];
    s.z = f.z - 282; s.x = f.x + 72; s.y = terrainHeight(f.x, f.z) + 74;
    s.heading = aim(s.x, s.z, f.x, f.z) + 0.22;
    s.pitch = -0.08; s.roll = 0.36; s.speed = 58; s.throttle = 0.62;
    s.mission = 2; s.sub = 0; s.water = 50; s.fuel = 71; s.score = 1100; s.time = 286;
    s.drops.push({
      kind: 'water', x: f.x - Math.sin(s.heading) * 14,
      y: terrainHeight(f.x, f.z) + 24,
      z: f.z - Math.cos(s.heading) * 14,
      vx: Math.sin(s.heading) * 40, vy: -24, vz: Math.cos(s.heading) * 40, t: 1.0,
    });
    simTime = 31.4;
  } else if (name === 'camp') {
    cockpit = true;
    s.z = CAMP.z - 252; s.x = CAMP.x - 78; s.y = terrainHeight(CAMP.x, CAMP.z) + 82;
    s.heading = aim(s.x, s.z, CAMP.x, CAMP.z);
    s.pitch = -0.12; s.roll = -0.14; s.speed = 54; s.throttle = 0.58;
    s.mission = 3; s.sub = 0; s.water = 12; s.fuel = 58; s.score = 2150; s.time = 452;
    FIRES.forEach((f) => { f.out = true; });
    s.drops.push({
      kind: 'crate', x: CAMP.x - 18, y: terrainHeight(CAMP.x, CAMP.z) + 44,
      z: CAMP.z - 58, vx: 6, vy: -6, vz: 11, t: 2.3,
    });
    simTime = 47.9;
  } else if (name === 'runway') {
    s.z = RUNWAY.z0 - 262; s.x = RUNWAY.x + 8; s.y = RUNWAY.alt + 36;
    s.heading = aim(s.x, s.z, RUNWAY.x, RUNWAY.z0 + 200);
    s.pitch = -0.05; s.roll = 0.04; s.speed = 47; s.throttle = 0.34;
    s.mission = 5; s.sub = 0; s.water = 0; s.fuel = 41; s.damage = 9;
    s.score = 2850; s.time = 638;
    FIRES.forEach((f) => { f.out = true; });
    RINGS.forEach((r) => { r.passed = true; });
    simTime = 63.2;
  }
  s.message = ''; s.messageT = 0;
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) poseShot(shot);

let last = performance.now();
let accumulator = 0;
let announced = '';

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shot) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (state.mode === 'ready') {
        // Attract mode: the patrol flies itself down the gorge behind the title.
        state.mode = 'flying';
        const target = { x: centreX(state.z + 420), z: state.z + 420 };
        const want = aim(state.x, state.z, target.x, target.z);
        let diff = want - state.heading;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        stepFlight(state, {
          pitch: Math.max(-1, Math.min(1, (138 - state.y) / 60)),
          roll: Math.max(-1, Math.min(1, diff * 2.2)),
          throttle: state.speed < 60 ? 0.4 : 0,
        }, STEP);
        state.mode = 'ready';
        state.time = 0; state.score = 0;
        if (state.z > 2400) { const keep = state.mode; state = createState(); state.mode = keep; }
      } else {
        stepFlight(state, input.read(), STEP);
      }
      simTime += STEP;
      for (const event of state.events || []) sound.play(event);
      if (state.mode === 'done' && (!best || state.time < best)) {
        best = state.time;
        localStorage.setItem(BEST_KEY, String(best));
      }
    }
    sound.update(state);
  }
  const target = state.mode === 'done' ? null : missionTarget(state.mission, state.sub);
  renderer.draw(state, { cockpit, time: simTime, target, best, muted: sound.muted });
  const line = `${state.message || ''} mission ${state.mission + 1}`;
  if (line !== announced) { announced = line; status.textContent = line; }
}
requestAnimationFrame(frame);

// Exposed for the screenshot harness and curious pilots in the console.
window.__emberline = { get state() { return state; }, riverX };
