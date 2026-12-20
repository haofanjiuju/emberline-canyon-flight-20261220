// Flight model and mission rules. Pure simulation: no DOM, no rendering,
// so tests/logic.test.mjs can fly the same aeroplane the browser does.

import { PLANE, MISSIONS } from './config.js';
import {
  terrainHeight, isOnRunway, overRiver, RINGS, SCOOP, FIRES, CAMP,
  CLIMB_GATE, RUNWAY, resetWorld, centreX,
} from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createState() {
  resetWorld();
  return {
    x: centreX(120), y: 132, z: 120,
    heading: 0.04, pitch: 0.01, roll: 0,
    speed: 60, throttle: 0.68,
    fuel: 100, water: 0, damage: 0, crates: 1,
    mission: 0, sub: 0, score: 0, time: 0,
    mode: 'ready',            // ready | flying | paused | crashed | done
    crashTimer: 0, message: '', messageT: 0,
    stalled: false, onGround: false, scooping: false,
    drops: [],                // falling water / crate, simulated here, drawn by render
    splashes: [],             // short-lived ground effects for the renderer
    wind: 0, gustSeed: 7,
    checkpoint: null,
  };
}

function say(s, text) { s.message = text; s.messageT = 3.2; }

function advance(s, points, text) {
  s.score += points;
  s.mission += 1; s.sub = 0;
  s.checkpoint = { x: s.x, y: s.y, z: s.z, heading: s.heading, mission: s.mission };
  if (s.mission >= MISSIONS.length) { s.mode = 'done'; say(s, 'PATROL COMPLETE'); }
  else say(s, text);
}

/** Release whatever the current mission carries. Returns what fell, or null. */
export function releasePayload(s) {
  if (s.mode !== 'flying' || s.onGround) return null;
  const vx = Math.sin(s.heading) * s.speed, vz = Math.cos(s.heading) * s.speed;
  const vy = Math.sin(s.pitch) * s.speed;
  if (s.mission === 2 && s.water >= 25) {
    s.water = Math.max(0, s.water - 50);
    const drop = { kind: 'water', x: s.x, y: s.y - 3, z: s.z, vx, vy: vy - 2, vz, t: 0 };
    s.drops.push(drop); return drop;
  }
  if (s.mission === 3 && s.crates > 0) {
    s.crates -= 1;
    const drop = { kind: 'crate', x: s.x, y: s.y - 3, z: s.z, vx: vx * 0.85, vy: vy - 1, vz: vz * 0.85, t: 0 };
    s.drops.push(drop); return drop;
  }
  if (s.mission === 2) say(s, 'TANK TOO LOW — SCOOP AGAIN');
  return null;
}

/** Judge a touchdown: gentle + on the strip is a landing, anything else hurts. */
export function evaluateTouchdown(s) {
  const sink = -Math.sin(s.pitch) * s.speed;
  const gentle = sink < 7 && Math.abs(s.roll) < 0.22 && s.speed < 78;
  if (isOnRunway(s.x, s.z) && gentle) return 'landing';
  if (gentle && s.speed < 46) return 'rough';
  return 'crash';
}

function crash(s, why) {
  s.mode = 'crashed'; s.crashTimer = 2.4; s.damage = Math.min(100, s.damage + 34);
  say(s, why);
}

export function respawn(s) {
  const c = s.checkpoint;
  if (c) { s.x = c.x; s.y = Math.max(c.y, terrainHeight(c.x, c.z) + 90); s.z = c.z; s.heading = c.heading; }
  else { s.x = centreX(120); s.y = 132; s.z = 120; s.heading = 0.04; }
  s.pitch = 0; s.roll = 0; s.speed = 58; s.throttle = 0.68;
  s.fuel = Math.max(s.fuel, 45);
  if (s.mission === 3) s.crates = Math.max(s.crates, 1);
  s.mode = 'flying'; s.onGround = false;
  say(s, 'BACK IN THE AIR — MIND THE WALLS');
}

/**
 * One fixed step. input: {pitch:-1..1 (pull), roll:-1..1, throttle:-1..1, drop:bool}
 * Events worth a sound are pushed onto s.events for the audio layer.
 */
export function stepFlight(s, input, dt) {
  s.events = [];
  if (s.messageT > 0) s.messageT -= dt;
  if (s.mode === 'crashed') {
    s.crashTimer -= dt;
    if (s.crashTimer <= 0) respawn(s);
    return s;
  }
  if (s.mode !== 'flying') return s;
  s.time += dt;

  // --- controls ---------------------------------------------------------
  s.throttle = clamp(s.throttle + (input.throttle || 0) * dt * 0.55, 0, 1);
  const authority = clamp(s.speed / 46, 0.25, 1);      // mushy controls when slow
  const targetPitch = (input.pitch || 0) * PLANE.maxPitch;
  const targetRoll = (input.roll || 0) * PLANE.maxRoll;
  s.pitch += clamp(targetPitch - s.pitch, -PLANE.pitchRate * authority * dt, PLANE.pitchRate * authority * dt);
  s.roll += clamp(targetRoll - s.roll, -PLANE.rollRate * dt, PLANE.rollRate * dt);
  if (!input.roll) s.roll *= Math.pow(0.35, dt);       // wings level themselves, slowly

  // --- energy: thrust, drag, gravity, and the weight of a full tank -----
  const weight = 1 + (s.water / 100) * 0.34;
  const thrust = (s.fuel > 0 ? s.throttle * PLANE.thrust : 0) / weight;
  const drag = PLANE.dragK * s.speed * s.speed * (1 + Math.abs(s.roll) * 0.35);
  s.speed += (thrust - drag - PLANE.gravity * Math.sin(s.pitch)) * dt;
  s.speed = clamp(s.speed, s.onGround ? 0 : 8, PLANE.maxSpeed);
  s.fuel = Math.max(0, s.fuel - PLANE.fuelBurn * (0.25 + s.throttle) * dt);

  s.stalled = s.speed < PLANE.stallSpeed && !s.onGround;
  if (s.stalled) {
    s.pitch = Math.max(s.pitch - dt * 0.55, -0.42);   // nose drops on its own
    if (Math.random() < dt * 2) s.events.push('stall');
  }

  // --- turning: bank makes the turn, speed makes it wide ----------------
  s.heading = wrapAngle(s.heading + (Math.tan(s.roll) * PLANE.gravity / Math.max(s.speed, 18)) * dt);

  // Canyon side-wind: a slow swell plus gusts, stronger down in the gorge.
  const gorge = clamp(1 - (s.y - 60) / 320, 0.15, 1);
  s.wind = (Math.sin(s.time * 0.23 + s.gustSeed) + 0.6 * Math.sin(s.time * 0.91)) * 4.2 * gorge;

  const liftSink = s.stalled ? -9.5 : 0;
  const vx = Math.sin(s.heading) * Math.cos(s.pitch) * s.speed + s.wind;
  const vz = Math.cos(s.heading) * Math.cos(s.pitch) * s.speed;
  const vy = Math.sin(s.pitch) * s.speed + liftSink;
  s.x += vx * dt; s.z += vz * dt; s.y += vy * dt;
  s.y = Math.min(s.y, 640);

  if (input.drop) { if (releasePayload(s)) s.events.push('drop'); }

  stepDrops(s, dt);
  checkMissions(s, dt);

  // --- ground ------------------------------------------------------------
  const ground = terrainHeight(s.x, s.z);
  const floorY = ground + 2.2;
  if (s.y <= floorY) {
    const verdict = evaluateTouchdown(s);
    if (verdict === 'landing') {
      s.y = floorY; s.onGround = true; s.pitch *= 0.8; s.roll *= 0.7;
      s.speed = Math.max(0, s.speed - dt * (4 + s.throttle * -6 + (input.brake ? 16 : 5)));
      if (s.throttle > 0.55) s.speed = Math.min(s.speed + dt * 9, 60);  // can take off again
      if (s.speed > 34) { s.onGround = false; s.y = floorY + 1; }
      if (s.mission === 5 && s.speed < 2.5 && isOnRunway(s.x, s.z)) {
        s.score += 500 + Math.round(s.fuel) * 2 - Math.round(s.damage) * 3;
        advance(s, 0, 'PATROL COMPLETE');
        s.events.push('fanfare');
      }
    } else if (verdict === 'rough') {
      s.y = floorY; s.damage = Math.min(100, s.damage + 12); s.speed *= 0.55;
      say(s, 'ROUGH TOUCHDOWN — CLIMB AWAY'); s.events.push('thud');
      s.y = floorY + 6; s.pitch = Math.max(s.pitch, 0.12);
    } else {
      s.events.push('crash');
      crash(s, isOnRunway(s.x, s.z) ? 'TOO FAST / TOO STEEP' : 'INTO THE CANYON WALL');
    }
  } else if (s.onGround && s.y > floorY + 3) s.onGround = false;

  if (s.damage >= 100 && s.mode === 'flying') crash(s, 'AIRFRAME GAVE UP');
  return s;
}

function stepDrops(s, dt) {
  for (let i = s.drops.length - 1; i >= 0; i--) {
    const d = s.drops[i]; d.t += dt;
    if (d.kind === 'crate' && d.t > 0.7) {             // parachute opens
      d.vy = Math.max(d.vy - 22 * dt, -8.5);
      d.vx *= Math.pow(0.45, dt); d.vz *= Math.pow(0.45, dt);
    } else d.vy -= PLANE.gravity * dt * (d.kind === 'water' ? 0.82 : 1);
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    const ground = terrainHeight(d.x, d.z);
    if (d.y <= ground + 1) {
      s.drops.splice(i, 1);
      s.splashes.push({ kind: d.kind, x: d.x, y: ground + 2, z: d.z, t: 0 });
      if (d.kind === 'water') {
        const fire = FIRES.find((f) => !f.out && Math.hypot(d.x - f.x, d.z - f.z) <= f.r);
        if (fire) {
          fire.out = true; s.sub += 1; s.score += 300; s.events.push('douse');
          if (s.sub >= 2) advance(s, 150, 'FIRES OUT — SUPPLY THE CAMP');
          else say(s, 'ONE FIRE OUT — SCOOP AND RETURN');
        } else { say(s, 'MISSED THE FIRE'); s.events.push('splash'); }
      } else {
        const dist = Math.hypot(d.x - CAMP.x, d.z - CAMP.z);
        if (dist <= CAMP.r) { s.events.push('success'); advance(s, 350, 'CAMP SUPPLIED — CLIMB FOR THE MESA'); }
        else {
          say(s, `CRATE ${Math.round(dist)} m OFF — ANOTHER ABOARD`);
          s.crates += 1; s.events.push('splash');
        }
      }
    }
  }
  for (let i = s.splashes.length - 1; i >= 0; i--) {
    s.splashes[i].t += dt;
    if (s.splashes[i].t > 2.6) s.splashes.splice(i, 1);
  }
}

function checkMissions(s, dt) {
  if (s.mission === 0) {
    const ring = RINGS[s.sub];
    if (ring && Math.abs(s.z - ring.z) < 26
      && Math.hypot(s.x - ring.x, s.y - ring.y) < ring.r) {
      ring.passed = true; s.sub += 1; s.score += 200; s.events.push('ring');
      if (s.sub >= 3) advance(s, 100, 'RINGS DONE — SCOOP THE RIVER');
      else say(s, `RING ${s.sub}/3 — NEXT ONE AHEAD`);
    }
  } else if (s.mission === 1) {
    s.scooping = overRiver(s.x, s.z) && s.z > SCOOP.z0 - 260 && s.z < SCOOP.z1 + 260
      && s.y < 30 && s.speed > 34;
    if (s.scooping) {
      s.water = Math.min(100, s.water + dt * 46);
      s.speed = Math.max(30, s.speed - dt * 5);
      if (Math.random() < dt * 6) s.events.push('scoop');
      if (s.water >= 98) { s.water = 100; advance(s, 200, 'TANK FULL — DOUSE THE FIRES'); s.events.push('success'); }
    }
  } else if (s.mission === 2) {
    // Ran dry mid-task: send them back to the river without losing progress.
    if (s.water < 25 && !s.drops.length && FIRES.some((f) => !f.out)) {
      s.mission = 1; s.sub = 0; say(s, 'TANK LOW — SCOOP THE RIVER AGAIN');
    }
  } else if (s.mission === 4) {
    if (s.z > CLIMB_GATE.z - 500 && s.y >= CLIMB_GATE.alt) {
      advance(s, 250, 'OVER THE RIM — LINE UP ON THE STRIP');
      s.events.push('success');
    }
  }
  if (s.mission !== 1) s.scooping = false;
}

/** HUD-friendly conversions. */
export const knots = (ms) => Math.round(ms * 1.94384);
export const feet = (m) => Math.round(m * 3.28084);
export const headingDeg = (h) => Math.round(((h * 180 / Math.PI) % 360 + 360) % 360);
export { RUNWAY };
