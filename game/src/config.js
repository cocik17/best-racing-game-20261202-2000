// Tuning, car definitions and the seeded RNG for ARUNIKA GP.
// Everything that makes one run differ from another lives here so the
// race can be replayed exactly from one seed.
export const WORLD = { width: 2600, height: 1700 };
export const TRACK_WIDTH = 116;
export const LAPS = 3;
export const RACERS = 6;
export const SEED = 20261203;

// Deterministic RNG (mulberry32). The game never calls Math.random
// inside simulation or rendering, so a screenshot run is reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The three cars the player can pick. Each plays differently on purpose:
// Kancil rockets off the line but runs out of breath, Garuda is the safe
// all-rounder, Komodo is fastest on the straight but slides wide.
export const CARS = {
  kancil: {
    key: 'kancil',
    name: 'Kancil',
    tagline: 'Lincah di tikungan',
    color: '#ffd21f',
    accent: '#20261c',
    number: '7',
    topSpeed: 428,
    accel: 345,
    brake: 540,
    grip: 1.18,
    steer: 2.75,
    length: 30,
    width: 17,
    stats: { accel: 0.95, top: 0.55, grip: 0.95 },
  },
  garuda: {
    key: 'garuda',
    name: 'Garuda',
    tagline: 'Seimbang di semua trek',
    color: '#e63329',
    accent: '#f5f0e6',
    number: '17',
    topSpeed: 482,
    accel: 305,
    brake: 520,
    grip: 1.0,
    steer: 2.45,
    length: 34,
    width: 18,
    stats: { accel: 0.7, top: 0.75, grip: 0.7 },
  },
  komodo: {
    key: 'komodo',
    name: 'Komodo',
    tagline: 'Raja trek lurus',
    color: '#1f7ae0',
    accent: '#ffd21f',
    number: '33',
    topSpeed: 535,
    accel: 262,
    brake: 500,
    grip: 0.86,
    steer: 2.2,
    length: 38,
    width: 18,
    stats: { accel: 0.5, top: 0.95, grip: 0.45 },
  },
};

// The five AI rivals. Each has a fixed car, colour and skill so the field
// has a personality and the race stays close lap after lap.
export const RIVALS = [
  { name: 'Bajaj', car: 'garuda', color: '#ff7a1a', number: '4', skill: 0.985, lane: -26 },
  { name: 'Srikandi', car: 'kancil', color: '#ff4fa3', number: '9', skill: 0.975, lane: 24 },
  { name: 'Elang', car: 'komodo', color: '#7b4fd0', number: '21', skill: 0.965, lane: -14 },
  { name: 'Naga', car: 'garuda', color: '#19b8a6', number: '12', skill: 0.955, lane: 30 },
  { name: 'Kijang', car: 'kancil', color: '#e8e4da', number: '27', skill: 0.945, lane: 0 },
];

export const PLAYER_NAME = 'Kamu';
export const TRACK_NAME = 'Sirkuit Arunika';
export const GAME_TITLE = 'ARUNIKA GP';

// Speed shown on the HUD: world units per second converted to km/h.
export const SPEED_TO_KMH = 0.55;
