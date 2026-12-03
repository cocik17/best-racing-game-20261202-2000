// Rival AI: each rival steers at a point ahead on the racing line, brakes
// for the corner it can see coming, and rubber-bands gently to the player
// so the field stays close for the whole race instead of spreading out.
import { maxCurvatureAhead, pointAhead } from './track.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Cornering speed from the sharpest bend ahead: v = sqrt(aLat / curvature),
// with aLat scaled by the car's grip and the driver's skill. A demo
// driver (options.driveLimit) brakes later and carries more speed.
function cornerSpeed(car, track, options = {}) {
  const worst = maxCurvatureAhead(track, car.sampleIndex, 320);
  if (worst < 0.0001) return car.topSpeed;
  const aLat = 430 * car.grip * car.skill * (options.driveLimit ?? 1);
  return Math.min(car.topSpeed, Math.sqrt(aLat / worst));
}

export function aiInput(car, race, options = {}) {
  const track = race.track;
  const player = race.player;
  const lookAhead = 90 + Math.abs(car.speed) * 0.45;
  const target = pointAhead(track, car.sampleIndex, lookAhead, car.lane);

  // A car close ahead on the same line: lift off rather than ram it.
  let aheadGap = Infinity;
  for (const other of race.cars) {
    if (other === car) continue;
    const dp = other.progress - car.progress;
    if (dp > 0 && dp < 60) {
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      if (dx * dx + dy * dy < 60 * 60 && dp < aheadGap) aheadGap = dp;
    }
  }

  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = wrapAngle(desired - car.heading);
  let steer = Math.max(-1, Math.min(1, diff * 2.4));
  if (aheadGap < 34) steer += car.lane >= 0 ? -0.35 : 0.35;
  steer = Math.max(-1, Math.min(1, steer));

  let targetSpeed = cornerSpeed(car, track, options);
  // Rubber-banding: a rival far behind the player finds a little extra
  // pace, one far ahead eases off, so the pack never strings out.
  const rubber = options.rubberBand === false ? 0 : 1;
  if (rubber && !car.isPlayer) {
    const gap = player.progress - car.progress;
    if (gap > 220) targetSpeed *= 1.06;
    else if (gap < -260) targetSpeed *= 0.96;
  }
  if (options.fieldFactor) targetSpeed *= options.fieldFactor;
  if (aheadGap < 30) targetSpeed = Math.min(targetSpeed, car.speed * 0.98);

  const input = { throttle: 0, brake: 0, steer, handbrake: false };
  if (car.speed < targetSpeed) input.throttle = 1;
  else if (car.speed > targetSpeed * (options.brakeMargin ?? 1.06)) input.brake = 1;
  return input;
}

// The screenshot autopilot: the same AI, driving the player's car well,
// with an optional scripted drift through sample ranges (the hairpin)
// so the drift shot shows real smoke and tyre marks. driveLimit lets the
// demo driver brake later and carry more corner speed, the way a skilled
// human player would.
export function autopilotInput(car, race, options = {}) {
  const input = aiInput({ ...car, isPlayer: false }, race, options);
  const ranges = options.driftRanges
    || (options.driftRange ? [options.driftRange] : []);
  for (const range of ranges) {
    const idx = car.sampleIndex;
    const inRange = idx >= range.start && idx <= range.end;
    if (inRange && Math.abs(car.speed) > 120) {
      input.handbrake = true;
      input.steer = Math.max(-1, Math.min(1, input.steer * 1.5));
      input.throttle = 1;
      input.brake = 0;
    }
  }
  return input;
}
