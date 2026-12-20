// The canyon itself: a winding river gorge that opens onto a flat-topped mesa.
// Pure maths, no DOM — physics, renderer and tests all read the same ground.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Deterministic hash noise in [0,1) for rocks, scrub and cloud placement. */
export function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function rawCentre(z) {
  return 170 * Math.sin(z * 0.00135) + 90 * Math.sin(z * 0.00047 + 1.3);
}

/** The mesa strip sits where the gorge straightens out; fixed once, here. */
export const RUNWAY = { x: rawCentre(7000), z0: 7180, z1: 8060, alt: 300, halfWidth: 26 };
export const MESA_ALT = 300;

/** Canyon centreline x at distance z; blends to the runway centreline up top. */
export function centreX(z) {
  const blend = smoothstep(6150, 6950, z);
  return rawCentre(z) * (1 - blend) + RUNWAY.x * blend;
}

/** River centreline: it hugs one wall, then the other, inside the gorge. */
export function riverX(z) {
  return centreX(z) + 55 * Math.sin(z * 0.0011 + 0.6);
}
export const RIVER_HALF = 34;
export const RIVER_END = 6050;

/**
 * Ground height at (x, z). A flat sandy floor, terraced strata walls rising
 * either side, and the mesa plateau (with a levelled strip) at the far end.
 */
export function terrainHeight(x, z) {
  const d = Math.abs(x - centreX(z));
  // Gorge floor with gentle undulation, then walls that terrace as they climb.
  const floor = 4 * Math.sin(z * 0.004 + x * 0.002) + 3 * hash2(Math.floor(x / 90), Math.floor(z / 90));
  const wallT = smoothstep(205, 760, d);
  let wall = Math.pow(wallT, 1.35) * 390;
  wall += Math.sin(wall * 0.055) * 7 * wallT;              // strata ledges
  wall += (hash2(Math.floor(x / 130), Math.floor(z / 130)) - 0.5) * 26 * wallT;
  let h = floor * (1 - wallT) + wall;

  // The mesa: the whole valley lifts to a plateau the strip is cut into.
  const mesaT = smoothstep(6050, 6920, z);
  if (mesaT > 0) {
    const rim = Math.abs(x - RUNWAY.x);
    let mesa = MESA_ALT + smoothstep(430, 980, rim) * 150
      + (hash2(Math.floor(x / 150), Math.floor(z / 150)) - 0.5) * 10;
    h = h * (1 - mesaT) + Math.max(h, mesa) * mesaT;
  }
  // Level the strip and its shoulders exactly.
  const onStrip = smoothstep(RUNWAY.halfWidth + 46, RUNWAY.halfWidth + 6, Math.abs(x - RUNWAY.x))
    * smoothstep(RUNWAY.z0 - 190, RUNWAY.z0 - 30, z)
    * (1 - smoothstep(RUNWAY.z1 + 30, RUNWAY.z1 + 190, z));
  if (onStrip > 0) h = h * (1 - onStrip) + RUNWAY.alt * onStrip;
  return Math.max(0, h);
}

export function isOnRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && z >= RUNWAY.z0 && z <= RUNWAY.z1;
}
export function overRiver(x, z) {
  return z > 300 && z < RIVER_END && Math.abs(x - riverX(z)) <= RIVER_HALF;
}

/** Mission furniture, placed once. Altitudes are metres above sea level. */
export const RINGS = [950, 1560, 2180].map((z, i) => ({
  x: centreX(z), y: 118 + i * 26, z, r: 34, passed: false,
}));
export const SCOOP = { z0: 2620, z1: 3160 };
export const FIRES = [
  { x: centreX(3720) - 120, z: 3720, r: 62, out: false },
  { x: centreX(4420) + 130, z: 4420, r: 62, out: false },
];
export const CAMP = { x: centreX(5280) + 105, z: 5280, r: 58 };
export const CLIMB_GATE = { z: 6480, alt: 302 };

export function resetWorld() {
  for (const r of RINGS) r.passed = false;
  for (const f of FIRES) f.out = false;
}

/** Where the current mission wants the nose pointed, for the HUD marker. */
export function missionTarget(mission, sub) {
  switch (mission) {
    case 0: { const r = RINGS[Math.min(sub, 2)]; return { x: r.x, y: r.y, z: r.z, label: `RING ${sub + 1}/3` }; }
    case 1: return { x: riverX(2900), y: 14, z: 2900, label: 'RIVER SCOOP' };
    case 2: { const f = FIRES.find((v) => !v.out) || FIRES[1]; return { x: f.x, y: terrainHeight(f.x, f.z) + 6, z: f.z, label: 'BRUSH FIRE' }; }
    case 3: return { x: CAMP.x, y: terrainHeight(CAMP.x, CAMP.z) + 4, z: CAMP.z, label: 'CAMP CIRCLE' };
    case 4: return { x: RUNWAY.x, y: CLIMB_GATE.alt + 30, z: CLIMB_GATE.z, label: 'MESA RIM' };
    default: return { x: RUNWAY.x, y: RUNWAY.alt + 4, z: RUNWAY.z0 + 160, label: 'MESA STRIP' };
  }
}
