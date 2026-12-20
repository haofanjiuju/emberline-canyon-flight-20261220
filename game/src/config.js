// EMBERLINE — Canyon Fire Patrol: every tuning number in one place.
// Units are metres and seconds; speeds shown on the HUD are knots.

export const VIEW = { width: 1280, height: 720, focal: 620 };
export const STEP = 1 / 60;

export const PLANE = {
  cruiseSpeed: 62,        // m/s at patrol throttle
  stallSpeed: 27,         // below this the wing lets go
  maxSpeed: 118,
  maxPitch: 0.52,         // rad
  maxRoll: 1.05,          // rad, a steep banked turn
  pitchRate: 0.85,
  rollRate: 1.9,
  thrust: 19.0,           // m/s^2 at full throttle, before drag and weight
  dragK: 0.0029,
  gravity: 9.81,
  tankWater: 100,         // percent; a full tank visibly dulls the climb
  fuelBurn: 0.16,         // percent per second at full throttle
};

export const MISSIONS = [
  { id: 'rings',  title: 'THREAD THE CANYON', brief: 'Fly through 3 survey rings', need: 3 },
  { id: 'scoop',  title: 'SCOOP THE RIVER',   brief: 'Skim the river low to fill the tank', need: 1 },
  { id: 'fires',  title: 'DOUSE THE FIRES',   brief: 'Drop water on 2 brush fires (SPACE)', need: 2 },
  { id: 'camp',   title: 'SUPPLY THE CAMP',   brief: 'Drop the crate in the camp circle (SPACE)', need: 1 },
  { id: 'climb',  title: 'TOP THE MESA',      brief: 'Climb over the mesa rim, above 980 ft', need: 1 },
  { id: 'land',   title: 'BRING HER HOME',    brief: 'Land on the mesa strip and roll to a stop', need: 1 },
];

export const PALETTE = {
  skyTop: '#27355e', skyMid: '#8e4a6b', skyLow: '#e8703a', horizon: '#ffb347',
  sun: '#fff3c4', haze: [232, 130, 74],
  strata: ['#7a3b2e', '#96502f', '#b4632f', '#c97a3a', '#dda054', '#eec27f'],
  floor: '#c98d54', shadowRock: '#5d3040', river: '#2e7f9e', riverGlint: '#ffd98a',
  cream: '#fff6e3', red: '#c93a2e', ink: '#241722',
  hud: '#ffe9c9', hudDim: 'rgba(255,233,201,0.62)', panel: 'rgba(28,16,24,0.55)',
  amber: '#ffb347', green: '#8fe388', cyan: '#7fe3ff', danger: '#ff5a4e',
};

export const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
export const MONO = '"SF Mono", "Cascadia Mono", Consolas, monospace';
export const BEST_KEY = 'emberline.best-seconds';
