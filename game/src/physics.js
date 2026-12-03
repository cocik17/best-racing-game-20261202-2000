// Car physics and the race itself: one fixed step advances every car,
// counts laps, handles bumps, and grows the skid marks and smoke.
// Pure simulation: no DOM, no Math.random, so the same inputs from the
// same seed always give the same race.
import { CARS, LAPS, RACERS, RIVALS, PLAYER_NAME, SEED, mulberry32 } from './config.js';
import { buildTrack, nearestSample, indexDelta, alongAt } from './track.js';
import { aiInput } from './rivals.js';

export const STEP = 1 / 60;

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createCar(spec, isPlayer) {
  const def = CARS[spec.car];
  return {
    name: spec.name,
    isPlayer,
    carKey: spec.car,
    color: spec.color,
    accent: def.accent,
    number: spec.number,
    topSpeed: def.topSpeed,
    accel: def.accel,
    brake: def.brake,
    grip: def.grip,
    steerRate: def.steer,
    length: def.length,
    width: def.width,
    skill: spec.skill ?? 1,
    lane: spec.lane ?? 0,
    x: 0,
    y: 0,
    heading: 0,
    speed: 0,
    slip: 0,
    steerVis: 0,
    offTrack: false,
    drifting: false,
    sampleIndex: 0,
    progress: 0,
    lap: 1,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: null,
    finished: false,
    finishTime: null,
    finishedPosition: 0,
    bumpFlash: 0,
  };
}

// A fresh race: grid slots behind the start line, two columns, staggered.
export function createRaceState(carKey, seed) {
  const track = buildTrack();
  const rng = mulberry32(seed ?? SEED);
  const playerDef = CARS[carKey];
  const cars = [];
  const gridOrder = [
    { name: PLAYER_NAME, car: carKey, color: playerDef.color, number: playerDef.number, skill: 1, lane: 0, player: true },
    ...RIVALS,
  ];
  // Grid: rows of two, player starts last so the opening lap is a fight.
  const slots = [5, 4, 3, 2, 1, 0];
  gridOrder.forEach((spec, i) => {
    const car = createCar(spec, !!spec.player);
    const slot = slots[i];
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    const back = 46 + row * 52;
    const side = col === 0 ? -30 : 30;
    const idx = track.startIndex;
    const s = track.samples[idx];
    const along = s.along - back;
    const wrapped = ((along % track.length) + track.length) % track.length;
    // Find the sample nearest that distance along the lap.
    let gi = idx;
    let bestD = Infinity;
    for (let k = 0; k < track.count; k++) {
      const d = Math.abs(track.samples[k].along - wrapped);
      const dd = Math.min(d, track.length - d);
      if (dd < bestD) {
        bestD = dd;
        gi = k;
      }
    }
    const gs = track.samples[gi];
    const nx = -Math.sin(gs.heading);
    const ny = Math.cos(gs.heading);
    car.x = gs.x + nx * side;
    car.y = gs.y + ny * side;
    car.heading = gs.heading;
    car.sampleIndex = gi;
    car.progress = gs.along - track.length;
    cars.push(car);
  });
  return {
    track,
    rng,
    cars,
    player: cars[0],
    tick: 0,
    phase: 'countdown',
    countdownT: 0,
    raceTime: 0,
    message: '',
    messageT: 0,
    shake: 0,
    marks: [],
    smoke: [],
    sparks: [],
    events: [],
    finishDelay: 0,
    results: null,
    standings: [],
  };
}

function updateLapAndProgress(race, car) {
  const found = nearestSample(race.track, car.x, car.y, car.sampleIndex);
  const delta = indexDelta(race.track, car.sampleIndex, found.index);
  car.sampleIndex = found.index;
  car.progress += delta;
  car.offTrack = found.dist > race.track.halfWidth + 6;
  if (race.phase !== 'racing' && race.phase !== 'finished') return;
  const lapCrossed = Math.floor(car.progress / race.track.length);
  const lapNow = Math.min(lapCrossed + 1, LAPS + 1);
  if (lapNow > car.lap) {
    const lapTime = race.raceTime - car.lapStartTime;
    if (car.lap <= LAPS && lapTime > 3) {
      car.lapTimes.push(lapTime);
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
      if (car.isPlayer) {
        race.events.push({ type: 'lap', lap: lapNow, time: lapTime });
        if (lapNow <= LAPS) {
          race.message = lapNow === LAPS ? 'LAP TERAKHIR!' : `LAP ${lapNow}`;
          race.messageT = 2.2;
        }
      }
    }
    car.lap = lapNow;
    car.lapStartTime = race.raceTime;
    if (lapNow > LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = race.raceTime;
      if (car.isPlayer) {
        race.events.push({ type: 'finish', time: race.raceTime });
        race.message = 'FINISH!';
        race.messageT = 9;
        race.finishDelay = 9;
      }
    }
  }
}

// One car, one fixed step. Arcade handling: speed along the heading with
// a slip angle that grows under the handbrake, so a drift reads as the
// car pointing somewhere its tyres are not going.
export function stepCar(race, car, input, dt) {
  const def = car;
  const maxSpeed = def.topSpeed * (car.offTrack ? 0.55 : 1);
  if (input.throttle > 0 && car.speed < maxSpeed) {
    car.speed += def.accel * input.throttle * dt * (car.offTrack ? 0.45 : 1);
  }
  if (input.brake > 0) {
    if (car.speed > 8) car.speed -= def.brake * input.brake * dt;
    else car.speed -= def.accel * 0.55 * input.brake * dt; // reverse
  }
  if (car.speed < -90) car.speed = -90;
  // Drag and rolling resistance, heavier off the road.
  const drag = car.offTrack ? 0.85 : 0.22;
  car.speed -= car.speed * drag * dt;
  if (Math.abs(car.speed) < 2 && input.throttle === 0 && input.brake === 0) car.speed = 0;

  const speedFactor = Math.max(-1, Math.min(1, car.speed / 220));
  const steerAuthority = Math.min(1, Math.abs(car.speed) / 90);
  const steer = input.steer * def.steerRate * steerAuthority * (car.speed < 0 ? -1 : 1);
  car.heading += steer * speedFactor * dt * 1.9;
  car.steerVis += (input.steer - car.steerVis) * Math.min(1, dt * 10);

  const wantDrift = input.handbrake && Math.abs(car.speed) > 140;
  car.drifting = wantDrift;
  const slipTarget = wantDrift ? input.steer * 0.5 : 0;
  const slipRate = wantDrift ? 5 : 9;
  car.slip += (slipTarget - car.slip) * Math.min(1, dt * slipRate);
  if (wantDrift) car.speed -= car.speed * 0.12 * dt;

  const dir = car.heading + car.slip;
  car.x += Math.cos(dir) * car.speed * dt;
  car.y += Math.sin(dir) * car.speed * dt;

  // Skid marks and smoke while the tyres are sliding.
  if (car.drifting || (Math.abs(car.slip) > 0.22 && Math.abs(car.speed) > 200)) {
    const back = car.length * 0.42;
    const side = car.width * 0.45;
    const cx = Math.cos(car.heading);
    const sy = Math.sin(car.heading);
    for (const sgn of [-1, 1]) {
      const wx = car.x - cx * back + -sy * side * sgn;
      const wy = car.y - sy * back + cx * side * sgn;
      race.marks.push({ x: wx, y: wy, a: 0.55 });
      if (race.marks.length > 900) race.marks.splice(0, race.marks.length - 900);
    }
    for (let puff = 0; puff < 2; puff++) {
      race.smoke.push({
        x: car.x - Math.cos(car.heading) * back + (race.rng() - 0.5) * 10,
        y: car.y - Math.sin(car.heading) * back + (race.rng() - 0.5) * 10,
        vx: (race.rng() - 0.5) * 14,
        vy: (race.rng() - 0.5) * 14,
        life: 1.1,
        maxLife: 1.1,
        size: 7 + race.rng() * 7,
      });
    }
  }
  if (car.bumpFlash > 0) car.bumpFlash -= dt;
  updateLapAndProgress(race, car);
}

// Bumps between cars: push apart, scrub speed, throw sparks. The player
// feels it as a camera shake and a scrape.
function collideCars(race) {
  const cars = race.cars;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 26;
      if (d === 0 || d >= min) continue;
      const nx = dx / d;
      const ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      const avg = (a.speed + b.speed) / 2;
      a.speed = avg * 0.92;
      b.speed = avg * 0.92;
      a.bumpFlash = 0.25;
      b.bumpFlash = 0.25;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      for (let k = 0; k < 5; k++) {
        race.sparks.push({
          x: mx,
          y: my,
          vx: (race.rng() - 0.5) * 260,
          vy: (race.rng() - 0.5) * 260,
          life: 0.3,
          maxLife: 0.3,
        });
      }
      if (a.isPlayer || b.isPlayer) {
        race.shake = Math.min(10, race.shake + 6);
        race.events.push({ type: 'bump' });
      }
    }
  }
}

function currentStandings(race) {
  return [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function playerPosition(race) {
  return currentStandings(race).indexOf(race.player) + 1;
}

// Advance the whole race one fixed step. `playerInput` drives the player;
// rivals drive themselves. `options` lets the screenshot scenes tune the
// autopilot (drift windows, a fairer field) without touching live play.
export function stepRace(race, playerInput, dt, options = {}) {
  race.tick++;
  race.events.length = 0;
  if (race.phase === 'countdown') {
    race.countdownT += dt;
    if (race.countdownT >= 3) {
      race.phase = 'racing';
      race.raceTime = 0;
      race.cars.forEach((c) => { c.lapStartTime = 0; });
      race.events.push({ type: 'go' });
    }
    return;
  }
  if (race.phase !== 'racing' && race.phase !== 'finished') return;
  if (race.phase === 'racing') race.raceTime += dt;

  const input = race.phase === 'racing' ? playerInput : { throttle: 0, brake: 0, steer: 0, handbrake: false };
  stepCar(race, race.player, input, dt);
  // Rivals only ever see the field-wide options (fieldFactor, rubber
  // band). Demo-driver options (driveLimit, drift ranges) belong to the
  // player's autopilot alone and never speed the rivals up.
  const rivalOptions = { fieldFactor: options.fieldFactor, rubberBand: options.rubberBand };
  for (const rival of race.cars) {
    if (rival.isPlayer) continue;
    stepCar(race, rival, aiInput(rival, race, rivalOptions), dt);
  }
  collideCars(race);

  // Particles age; marks fade slowly so a drift line stays readable.
  for (const p of race.smoke) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    p.size += 14 * dt;
  }
  race.smoke = race.smoke.filter((p) => p.life > 0);
  for (const p of race.sparks) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  race.sparks = race.sparks.filter((p) => p.life > 0);
  if (race.tick % 6 === 0) {
    for (const m of race.marks) m.a *= 0.995;
  }
  if (race.shake > 0) race.shake = Math.max(0, race.shake - dt * 26);
  if (race.messageT > 0) {
    race.messageT -= dt;
    if (race.messageT <= 0) race.message = '';
  }

  if (race.player.finished && race.phase === 'racing') {
    race.finishDelay -= dt;
    if (race.finishDelay <= 0) {
      race.phase = 'finished';
      race.standings = currentStandings(race);
      race.standings.forEach((c, i) => { c.finishedPosition = i + 1; });
      race.results = {
        position: playerPosition(race),
        totalTime: race.player.finishTime,
        bestLap: race.player.bestLap,
        standings: race.standings.map((c) => ({
          name: c.name,
          color: c.color,
          number: c.number,
          time: c.finishTime,
          lap: c.lap,
          bestLap: c.bestLap,
        })),
      };
      race.events.push({ type: 'results' });
    }
  }
}

export { alongAt, wrapAngle };
