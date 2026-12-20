// Logic tests: node tests/logic.test.mjs — flies the pure simulation.
import assert from 'node:assert/strict';
import { createState, stepFlight, releasePayload, evaluateTouchdown, knots, feet, headingDeg } from '../game/src/physics.js';
import { terrainHeight, centreX, riverX, RINGS, FIRES, CAMP, RUNWAY, isOnRunway, overRiver, missionTarget } from '../game/src/world.js';

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log(`ok ${passed} - ${name}`); };
const fly = (s, input, seconds) => {
  for (let t = 0; t < seconds; t += 1 / 60) stepFlight(s, input, 1 / 60);
  return s;
};
const fresh = () => { const s = createState(); s.mode = 'flying'; return s; };

check('terrain: gorge floor low, walls high, strip level', () => {
  assert.ok(terrainHeight(centreX(1500), 1500) < 30);
  assert.ok(terrainHeight(centreX(1500) + 700, 1500) > 240);
  assert.equal(Math.round(terrainHeight(RUNWAY.x, 7600)), RUNWAY.alt);
  assert.ok(isOnRunway(RUNWAY.x, 7600) && !isOnRunway(RUNWAY.x + 200, 7600));
  assert.ok(overRiver(riverX(2900), 2900));
});

check('throttle builds speed, climbing bleeds it', () => {
  const s = fresh(); s.throttle = 1; fly(s, {}, 6);
  assert.ok(s.speed > 74, `speed ${s.speed}`);
  const before = s.speed; fly(s, { pitch: 1 }, 4);
  assert.ok(s.speed < before - 6, `${before} -> ${s.speed}`);
});

check('stall: slow flight drops the nose and sinks', () => {
  const s = fresh(); s.speed = 22; s.throttle = 0; s.pitch = 0.3; s.y = 300;
  fly(s, { pitch: 1 }, 1.2);
  assert.ok(s.stalled || s.pitch < 0.1, `pitch ${s.pitch} stalled ${s.stalled}`);
});

check('banked turn changes heading; full tank dulls climb', () => {
  const s = fresh(); const h0 = s.heading; fly(s, { roll: 1 }, 3);
  assert.ok(Math.abs(s.heading - h0) > 0.25);
  const light = fresh(); light.throttle = 1; fly(light, { pitch: 0.6 }, 5);
  const heavy = fresh(); heavy.throttle = 1; heavy.water = 100; fly(heavy, { pitch: 0.6 }, 5);
  assert.ok(heavy.y < light.y, `heavy ${heavy.y} light ${light.y}`);
});

check('rings: flying through all three advances the mission', () => {
  const s = fresh();
  for (const ring of RINGS) {
    s.x = ring.x; s.y = ring.y; s.z = ring.z - 30; s.heading = 0; s.speed = 60;
    fly(s, {}, 1);
  }
  assert.equal(s.mission, 1);
  assert.ok(s.score >= 600);
});

check('scoop: skimming the river fills the tank', () => {
  const s = fresh(); s.mission = 1;
  s.x = riverX(2750); s.z = 2750; s.y = 18; s.heading = 0; s.speed = 52; s.throttle = 0.8;
  fly(s, { pitch: 0 }, 4);
  assert.ok(s.water > 40 || s.mission === 2, `water ${s.water} mission ${s.mission}`);
});

check('drop: water released over a fire puts it out', () => {
  const s = fresh(); s.mission = 2; s.water = 100;
  const f = FIRES[0];
  s.x = f.x; s.z = f.z - 190; s.y = terrainHeight(f.x, f.z) + 95;
  s.heading = 0; s.speed = 55; s.pitch = 0;
  // Lead the target like a pilot: release when the arc lands on the fire.
  let dropped = false;
  for (let t = 0; t < 8 && !f.out; t += 1 / 60) {
    const fall = Math.sqrt(2 * (s.y - terrainHeight(f.x, f.z)) / 8);
    if (!dropped && f.z - s.z <= s.speed * fall + 6) { releasePayload(s); dropped = true; }
    stepFlight(s, {}, 1 / 60);
  }
  assert.ok(dropped && f.out, 'fire should be out');
  assert.equal(s.sub, 1);
});

check('crate: parachute drop into the camp circle advances', () => {
  const s = fresh(); s.mission = 3;
  s.x = CAMP.x; s.z = CAMP.z - 330; s.y = terrainHeight(CAMP.x, CAMP.z) + 130;
  s.heading = 0; s.speed = 50;
  let dropped = false;
  for (let t = 0; t < 30 && s.mission === 3; t += 1 / 60) {
    if (!dropped && CAMP.z - s.z < 120) { releasePayload(s); dropped = true; }
    stepFlight(s, { pitch: dropped ? 0.55 : 0 }, 1 / 60);
  }
  assert.ok(s.mission >= 4, `crate should land in camp (mission ${s.mission})`);
});

check('climb gate and landing', () => {
  const s = fresh(); s.mission = 4;
  s.x = RUNWAY.x; s.z = 6300; s.y = 330; s.heading = 0; s.speed = 60;
  fly(s, {}, 1);
  assert.equal(s.mission, 5);

  const lander = fresh(); lander.mission = 5;
  lander.x = RUNWAY.x; lander.z = RUNWAY.z0 + 200; lander.y = RUNWAY.alt + 3;
  lander.heading = 0; lander.speed = 42; lander.pitch = -0.03; lander.throttle = 0;
  assert.equal(evaluateTouchdown(lander), 'landing');
  fly(lander, { brake: true, pitch: -0.2 }, 9);
  assert.equal(lander.mode, 'done', `mode ${lander.mode} speed ${lander.speed}`);
  assert.ok(lander.score > 0);
});

check('crash: flying into a wall wrecks, then respawns', () => {
  const s = fresh();
  s.x = centreX(1500) + 520; s.z = 1500; s.y = 60; s.heading = Math.PI / 2; s.speed = 70;
  fly(s, {}, 3);
  assert.ok(s.mode === 'crashed' || s.damage > 0, `mode ${s.mode}`);
  fly(s, {}, 4);
  assert.equal(s.mode, 'flying');
});

check('too fast on the strip is a crash, not a landing', () => {
  const s = fresh();
  s.x = RUNWAY.x; s.z = RUNWAY.z0 + 200; s.y = RUNWAY.alt + 2;
  s.speed = 95; s.pitch = -0.3; s.roll = 0;
  assert.equal(evaluateTouchdown(s), 'crash');
});

check('HUD conversions and mission targets', () => {
  assert.equal(knots(51.44), 100);
  assert.equal(feet(305), 1001);
  assert.equal(headingDeg(0), 0);
  assert.equal(headingDeg(Math.PI / 2), 90);
  assert.match(missionTarget(0, 0).label, /RING/);
  assert.match(missionTarget(5, 0).label, /STRIP/);
});

check('fuel burns and empty tank kills thrust', () => {
  const s = fresh(); s.throttle = 1; const f0 = s.fuel; fly(s, {}, 5);
  assert.ok(s.fuel < f0);
  s.fuel = 0; s.speed = 80; fly(s, {}, 5);
  assert.ok(s.speed < 72, `speed ${s.speed}`);
});

console.log(`\n${passed} tests passed`);
