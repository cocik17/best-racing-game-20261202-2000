// The track: Sirkuit Arunika, a coastal sunset circuit.
// A closed Catmull-Rom loop through hand-placed control points, sampled
// into a dense centreline. Every position, lap and off-track question in
// the game is answered from this sampled line.
import { TRACK_WIDTH, mulberry32 } from './config.js';

// Control points, clockwise from the start/finish straight. The shape is
// meant to be recognised from one screenshot: a long bottom straight,
// a right-hand sweeper, a top straight, the tight hairpin "Tikungan
// Senja" at the top-left, S-curves on the inner straight, and a chicane
// that feeds back onto the main straight.
export const CONTROL_POINTS = [
  [1400, 1435], [1900, 1435], [2250, 1420],
  [2450, 1330], [2520, 1100], [2500, 850], [2420, 650],
  [2100, 520], [1700, 450], [1200, 430], [800, 420],
  [560, 400], [420, 470], [430, 580], [560, 640],
  [800, 650], [1050, 700], [1250, 640], [1500, 600],
  [1750, 640], [1950, 760], [2050, 950],
  [1900, 1100], [1600, 1180], [1300, 1220], [1000, 1240], [850, 1300],
  [850, 1430], [1000, 1435],
];

const SAMPLES_PER_SEGMENT = 24;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled track once. A sample holds its position, the heading
// of the road there, how far along the lap it sits, and its curvature
// (used by the AI to brake for corners and by the renderer for kerbs).
export function buildTrack() {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      raw.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const count = raw.length;
  const samples = [];
  let totalLength = 0;
  for (let i = 0; i < count; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % count];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const seg = Math.hypot(dx, dy);
    samples.push({
      x: a[0],
      y: a[1],
      heading: Math.atan2(dy, dx),
      along: totalLength,
      curvature: 0,
      kerb: false,
    });
    totalLength += seg;
  }
  // Curvature from the heading change over neighbouring samples, and
  // kerbs wherever the road bends hard (hairpin, S-curves, chicane).
  for (let i = 0; i < count; i++) {
    const prev = samples[(i - 3 + count) % count];
    const next = samples[(i + 3) % count];
    let dh = next.heading - prev.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    const span = (samples[(i + 3) % count].along - prev.along + totalLength) % totalLength;
    const curv = Math.abs(dh) / Math.max(span, 1);
    samples[i].curvature = curv;
    samples[i].kerb = curv > 0.004;
  }
  // Bounds of the whole loop, for the minimap and the camera clamp.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    if (s.x < minX) minX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.x > maxX) maxX = s.x;
    if (s.y > maxY) maxY = s.y;
  }
  return {
    samples,
    count,
    length: totalLength,
    halfWidth: TRACK_WIDTH / 2,
    bounds: { minX, minY, maxX, maxY },
    startIndex: 0,
    decor: buildDecor(samples),
  };
}

// Palm trees, grass tufts and sand patches scattered outside the road.
// Seeded, so the scenery is identical in every run and every screenshot.
function buildDecor(samples) {
  const rng = mulberry32(77031);
  const decor = [];
  const farFromRoad = (x, y) => {
    for (let i = 0; i < samples.length; i += 4) {
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      if (dx * dx + dy * dy < 130 * 130) return false;
    }
    return true;
  };
  for (let tries = 0; tries < 900 && decor.length < 240; tries++) {
    const x = 60 + rng() * 2480;
    const y = 60 + rng() * 1580;
    if (y > 1540) continue; // the sea strip owns the bottom edge
    if (!farFromRoad(x, y)) continue;
    const roll = rng();
    decor.push({
      x,
      y,
      kind: roll < 0.22 ? 'palm' : roll < 0.7 ? 'tuft' : 'sand',
      size: 5 + rng() * 9,
      rot: rng() * Math.PI * 2,
    });
  }
  return decor;
}

// Nearest centreline sample to a point. With a hint (the car's last
// sample) the search stays in a window around it, so a car never snaps
// across to a parallel stretch of road; without a hint, or when the
// window finds nothing close, the whole loop is scanned.
export function nearestSample(track, x, y, hintIndex) {
  const s = track.samples;
  const count = s.length;
  const dist2 = (i) => {
    const dx = s[i].x - x;
    const dy = s[i].y - y;
    return dx * dx + dy * dy;
  };
  if (hintIndex !== undefined && hintIndex !== null) {
    const WINDOW = 90;
    let best = hintIndex;
    let bestD = dist2(hintIndex);
    for (let k = -WINDOW; k <= WINDOW; k++) {
      const i = (((hintIndex + k) % count) + count) % count;
      const d = dist2(i);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (bestD < 130 * 130) {
      return { index: best, dist: Math.sqrt(bestD), sample: s[best] };
    }
  }
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < count; i++) {
    const d = dist2(i);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD), sample: s[best] };
}

// Distance along the lap for a sample index, wrapped to [0, length).
export function alongAt(track, index) {
  return track.samples[((index % track.count) + track.count) % track.count].along;
}

// Signed progress delta between two sample indices, wrapped so crossing
// the start line reads as a small step forward, not a jump backwards.
export function indexDelta(track, fromIndex, toIndex) {
  let d = toIndex - fromIndex;
  const half = track.count / 2;
  if (d > half) d -= track.count;
  if (d < -half) d += track.count;
  const fromAlong = track.samples[fromIndex].along;
  const toAlong = track.samples[toIndex].along;
  let along = toAlong - fromAlong;
  if (along > track.length / 2) along -= track.length;
  if (along < -track.length / 2) along += track.length;
  return along;
}

// The sharpest curvature in the road ahead of a sample, over a distance.
// The AI reads this to decide its cornering speed.
export function maxCurvatureAhead(track, index, distance) {
  const stepLen = track.length / track.count;
  const steps = Math.max(1, Math.ceil(distance / stepLen));
  let worst = 0;
  for (let i = 0; i <= steps; i++) {
    const c = track.samples[(index + i) % track.count].curvature;
    if (c > worst) worst = c;
  }
  return worst;
}

// A point on the road a given distance ahead of a sample, shifted sideways
// by `lane` units. The AI steers at this point.
export function pointAhead(track, index, distance, lane) {
  const stepLen = track.length / track.count;
  const steps = Math.round(distance / stepLen);
  const s = track.samples[(index + steps) % track.count];
  const nx = -Math.sin(s.heading);
  const ny = Math.cos(s.heading);
  return { x: s.x + nx * lane, y: s.y + ny * lane, heading: s.heading };
}

// Where the hairpin "Tikungan Senja" sits, as a sample range, so the
// screenshot scenes can aim the camera and the drift at it. It is the
// sharpest bend in the top half of the track, not the final corner onto
// the straight, which is sharper still but sits at the bottom.
export function hairpinRange(track) {
  let apex = 0;
  let worst = 0;
  for (let i = 0; i < track.count; i++) {
    const s = track.samples[i];
    if (s.y > 900) continue;
    if (s.curvature > worst) {
      worst = s.curvature;
      apex = i;
    }
  }
  return { apex, start: apex - 26, end: apex + 26 };
}
