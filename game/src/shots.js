// Deterministic screenshot scenes. When the page opens with ?shot=<name>,
// the race is built from the fixed seed, driven by the autopilot for a
// fixed number of steps, rendered once and frozen: no animation loop, so
// a headless screenshot is byte-identical every time.
import { SEED } from './config.js';
import { createRaceState, stepRace, STEP } from './physics.js';
import { autopilotInput } from './rivals.js';
import { hairpinRange } from './track.js';
import { renderGame } from './render.js';

// Step counts are measured, not guessed: the Node sim harness walks the
// same code and reports the lap, the sample index and the position at
// each step, so each scene lands where it should.
export const SHOT_SCENES = {
  cover: {
    car: 'garuda',
    steps: 2610,
    label: 'Lap tengah, rombongan rapat di Tikungan Senja',
  },
  start: {
    car: 'garuda',
    steps: 75,
    label: 'Grid start, lampu countdown menyala',
  },
  drift: {
    car: 'komodo',
    steps: 2620,
    label: 'Drift dengan asap dan bekas ban di hairpin',
  },
  finish: {
    car: 'kancil',
    steps: 0,
    label: 'Melewati garis finis dan layar hasil',
  },
};

function runAutopilot(race, steps, options) {
  for (let i = 0; i < steps; i++) {
    const input = autopilotInput(race.player, race, options);
    stepRace(race, input, STEP, options);
    if (race.phase === 'finished') break;
  }
  return race;
}

export function buildShotRace(name) {
  const scene = SHOT_SCENES[name];
  if (!scene) throw new Error(`unknown shot scene: ${name}`);
  const race = createRaceState(scene.car, SEED);
  race.shotMode = true;
  const hairpin = hairpinRange(race.track);
  if (name === 'cover') {
    // Lap 2, pack tight at the hairpin: rubber-banding keeps the field
    // together, and the step count lands the player mid-hairpin.
    return runAutopilot(race, scene.steps, {});
  }
  if (name === 'start') {
    // Still on the grid, second countdown light on.
    return runAutopilot(race, scene.steps, {});
  }
  if (name === 'drift') {
    // Komodo slides through the hairpin with the handbrake held.
    return runAutopilot(race, scene.steps, {
      driftRange: { start: hairpin.start, end: hairpin.end },
    });
  }
  if (name === 'finish') {
    // A full race, demo driver against a slightly slower field, frozen
    // just after the results screen shows the player in P1.
    const finalCorner = { start: 623, end: 675 };
    const opts = {
      driveLimit: 1.8,
      brakeMargin: 1.15,
      fieldFactor: 0.95,
      rubberBand: false,
      driftRanges: [hairpin, finalCorner],
    };
    const finished = runAutopilot(race, 60 * 170, opts);
    if (finished.phase !== 'finished') {
      runAutopilot(finished, 60 * 60, opts);
    }
    return finished;
  }
  return race;
}

// Render one frozen frame for a screenshot. Returns the race so a harness
// can inspect lap, position and phase after the shot.
export function renderShot(ctx, name, view) {
  const race = buildShotRace(name);
  renderGame(ctx, race, view);
  return race;
}
