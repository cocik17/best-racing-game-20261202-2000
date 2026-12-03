// Boot and game loop for ARUNIKA GP. Owns the screen state (menu,
// countdown, racing, pause, results), the fixed-step simulation, the
// audio cues and the mouse clicks on the menu. The race itself lives in
// physics.js; drawing lives in render.js.
import { CARS, LAPS } from './config.js';
import { createRaceState, stepRace, playerPosition, STEP } from './physics.js';
import { renderGame, drawMenu } from './render.js';
import { RaceAudio } from './audio.js';
import { Input } from './input.js';
import { renderShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { menuRects: null, resultsRect: null };
const input = new Input(canvas);
const audio = new RaceAudio();

let screen = 'menu';
let selectedCar = 'garuda';
let race = null;
let accumulator = 0;
let lastTime = 0;
let lastLight = -1;
let pausedRace = null;

// Exposed for the screenshot harness and for debugging in the console.
window.ARUNIKA = {
  get screen() { return screen; },
  get race() { return race; },
  get selectedCar() { return selectedCar; },
};

function startRace(carKey) {
  race = createRaceState(carKey);
  screen = 'race';
  lastLight = -1;
  audio.ensure();
}

function backToMenu() {
  race = null;
  screen = 'menu';
}

function inRect(click, rect) {
  return rect && click.x >= rect.x && click.x <= rect.x + rect.w
    && click.y >= rect.y && click.y <= rect.y + rect.h;
}

function handleMenuClicks() {
  for (const click of input.takeClicks()) {
    if (!view.menuRects) continue;
    for (const card of view.menuRects.cards) {
      if (inRect(click, card)) {
        selectedCar = card.key;
        audio.ensure();
        audio.beep(660, 0.07);
        return;
      }
    }
    if (inRect(click, view.menuRects.start)) {
      audio.ensure();
      startRace(selectedCar);
    }
  }
}

function handleRaceKeys(key) {
  if (screen !== 'race' || !race) return;
  if (key === 'p') {
    if (race.phase === 'racing' || race.phase === 'countdown') {
      pausedRace = race.phase;
      race.phase = 'paused';
    } else if (race.phase === 'paused') {
      race.phase = pausedRace || 'racing';
    }
  }
  if (key === 'm') audio.setMuted(!audio.muted);
  if (key === 'r') startRace(selectedCar);
  if (key === 'escape') {
    if (race.phase === 'finished' || race.phase === 'paused') backToMenu();
  }
  if (key === 'enter' && race.phase === 'finished') startRace(selectedCar);
}

input.onKey((key) => {
  if (screen === 'menu') {
    if (key === '1') selectedCar = 'kancil';
    if (key === '2') selectedCar = 'garuda';
    if (key === '3') selectedCar = 'komodo';
    if (key === 'enter') startRace(selectedCar);
    return;
  }
  handleRaceKeys(key);
});

function playEvents() {
  if (!race) return;
  for (const event of race.events) {
    if (event.type === 'go') audio.countdownBeep(3);
    if (event.type === 'lap') audio.lapChime();
    if (event.type === 'bump') audio.scrape();
    if (event.type === 'finish') audio.finishFanfare();
  }
  if (race.phase === 'countdown') {
    const light = Math.min(3, Math.floor(race.countdownT) + 1);
    if (light !== lastLight && light <= 3) {
      audio.countdownBeep(light);
      lastLight = light;
    }
  }
}

function frame(time) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (time - lastTime) / 1000 || 0);
  lastTime = time;
  if (screen === 'menu') {
    handleMenuClicks();
    drawMenu(ctx, selectedCar, view);
    return;
  }
  if (!race) return;
  if (race.phase === 'paused') {
    renderGame(ctx, race, view);
    for (const click of input.takeClicks()) { /* clicks ignored while paused */ }
    return;
  }
  accumulator += dt;
  let steps = 0;
  while (accumulator >= STEP && steps < 5) {
    stepRace(race, input.driveInput(), STEP);
    accumulator -= STEP;
    steps++;
  }
  if (steps === 5) accumulator = 0;
  playEvents();
  audio.update(race.player.speed, race.player.topSpeed, race.player.drifting, race.player.offTrack, race.phase === 'racing');
  renderGame(ctx, race, view);
  // Clicks on the results screen start a new race.
  if (race.phase === 'finished') {
    for (const click of input.takeClicks()) {
      if (inRect(click, view.resultsRect)) startRace(selectedCar);
    }
  } else {
    input.takeClicks();
  }
}

// Screenshot mode: one frozen, deterministic frame, no animation loop.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  document.title = `ARUNIKA GP — shot ${shot}`;
  try {
    const shotRace = renderShot(ctx, shot, view);
    window.ARUNIKA.shotRace = shotRace;
    window.ARUNIKA.shotDone = true;
  } catch (err) {
    document.body.setAttribute('data-shot-error', String(err && err.message ? err.message : err));
    throw err;
  }
} else {
  requestAnimationFrame(frame);
}
