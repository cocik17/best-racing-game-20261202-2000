// Everything the player sees: the sunset circuit, the cars, the smoke
// and sparks, and a HUD that stays at the screen edges, off the road.
// Rendering is deterministic: no Math.random here, only the race tick.
import { CARS, LAPS, RACERS, TRACK_NAME, GAME_TITLE, SPEED_TO_KMH } from './config.js';
import { playerPosition } from './physics.js';

const VIEW_W = 1280;
const VIEW_H = 900;

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12, 14, 26, 0.72)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// --- track and scenery -------------------------------------------------

function trackPath(ctx, track) {
  ctx.beginPath();
  const s = track.samples;
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
}

function drawGround(ctx, race, cam) {
  const x0 = cam.x - VIEW_W / 2 / cam.zoom - 40;
  const y0 = cam.y - VIEW_H / 2 / cam.zoom - 40;
  const x1 = cam.x + VIEW_W / 2 / cam.zoom + 40;
  const y1 = cam.y + VIEW_H / 2 / cam.zoom + 40;
  // Warm dusk grass.
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#6d7a3e');
  g.addColorStop(1, '#5a6b35');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

  // The sea along the bottom edge of the world, with slow waves.
  if (y1 > 1540) {
    const sea = ctx.createLinearGradient(0, 1540, 0, 1700);
    sea.addColorStop(0, '#e8703a');
    sea.addColorStop(0.35, '#c65a6e');
    sea.addColorStop(1, '#5a4a8a');
    ctx.fillStyle = sea;
    ctx.fillRect(Math.max(x0, 0), 1540, Math.min(x1, 2600) - Math.max(x0, 0), 1700 - 1540);
    ctx.strokeStyle = 'rgba(255, 220, 180, 0.5)';
    ctx.lineWidth = 2;
    for (let w = 0; w < 4; w++) {
      const wy = 1570 + w * 34;
      ctx.beginPath();
      for (let x = Math.max(x0, 0); x <= Math.min(x1, 2600); x += 40) {
        const yy = wy + Math.sin(x * 0.02 + race.tick * 0.03 + w * 1.7) * 4;
        if (x === Math.max(x0, 0)) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#e8d9a8';
    ctx.fillRect(Math.max(x0, 0), 1528, Math.min(x1, 2600) - Math.max(x0, 0), 12);
  }

  // Scattered palms, tufts and sand patches outside the road.
  for (const d of race.track.decor) {
    if (d.x < x0 || d.x > x1 || d.y < y0 || d.y > y1) continue;
    if (d.kind === 'palm') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.beginPath();
      ctx.ellipse(d.x + 4, d.y + 5, d.size, d.size * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a3520';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + Math.cos(d.rot) * 6, d.y + Math.sin(d.rot) * 6 - 8);
      ctx.stroke();
      ctx.fillStyle = '#3f7a34';
      for (let f = 0; f < 5; f++) {
        const a = d.rot + (f * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.ellipse(
          d.x + Math.cos(d.rot) * 6 + Math.cos(a) * d.size * 0.9,
          d.y - 8 + Math.sin(d.rot) * 6 + Math.sin(a) * d.size * 0.7,
          d.size, d.size * 0.32, a, 0, Math.PI * 2,
        );
        ctx.fill();
      }
    } else if (d.kind === 'tuft') {
      ctx.strokeStyle = 'rgba(40, 70, 25, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let b = -1; b <= 1; b++) {
        ctx.moveTo(d.x + b * 3, d.y);
        ctx.lineTo(d.x + b * 4, d.y - d.size);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(232, 205, 150, 0.5)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.size * 1.6, d.size, d.rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTrack(ctx, race) {
  const track = race.track;
  // Sandy shoulder, then asphalt, then a lighter centre.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trackPath(ctx, track);
  ctx.strokeStyle = '#e9dfc2';
  ctx.lineWidth = 132;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = '#3b3f49';
  ctx.lineWidth = 116;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = '#434855';
  ctx.lineWidth = 96;
  ctx.stroke();
  // Centre dashes.
  trackPath(ctx, track);
  ctx.strokeStyle = 'rgba(242, 201, 76, 0.75)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white kerbs where the road bends hard.
  const s = track.samples;
  for (let i = 0; i < s.length; i += 3) {
    if (!s[i].kerb) continue;
    const a = s[i].heading;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const block = Math.floor(i / 3) % 2 === 0 ? '#d23b2e' : '#f5f0e6';
    ctx.fillStyle = block;
    for (const side of [-1, 1]) {
      const ex = s[i].x + nx * 58 * side;
      const ey = s[i].y + ny * 58 * side;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(a);
      ctx.fillRect(-7, -5, 14, 10);
      ctx.restore();
    }
  }
  // Checkered start/finish line across the road at sample 0.
  const st = s[0];
  const nx = -Math.sin(st.heading);
  const ny = Math.cos(st.heading);
  const cx = Math.cos(st.heading);
  const sy = Math.sin(st.heading);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 10; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f0e6';
      const lx = st.x + nx * (-55 + c * 11) + cx * (r * 11 - 11);
      const ly = st.y + ny * (-55 + c * 11) + sy * (r * 11 - 11);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(st.heading);
      ctx.fillRect(-5.5, -5.5, 11, 11);
      ctx.restore();
    }
  }
}

function drawMarks(ctx, race) {
  ctx.fillStyle = 'rgba(12, 12, 18, 0.68)';
  for (const m of race.marks) {
    if (m.a < 0.05) continue;
    ctx.globalAlpha = m.a;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// --- cars ---------------------------------------------------------------

function drawCarShape(ctx, car, scale) {
  ctx.save();
  const def = CARS[car.carKey];
  const L = car.length * scale;
  const W = car.width * scale;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L * 0.55, W * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels (front pair steers with the car).
  ctx.fillStyle = '#141414';
  const wy = W * 0.52;
  const wx = L * 0.32;
  const wheel = (x, y, angle) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillRect(-6 * scale, -3.2 * scale, 12 * scale, 6.4 * scale);
    ctx.restore();
  };
  wheel(wx, -wy, car.steerVis * 0.4);
  wheel(wx, wy, car.steerVis * 0.4);
  wheel(-wx, -wy, 0);
  wheel(-wx, wy, 0);
  // Body: silhouette differs per car.
  ctx.fillStyle = car.color;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (car.carKey === 'komodo') {
    ctx.moveTo(L * 0.52, 0);
    ctx.lineTo(L * 0.34, -W * 0.5);
    ctx.lineTo(-L * 0.42, -W * 0.5);
    ctx.lineTo(-L * 0.5, -W * 0.32);
    ctx.lineTo(-L * 0.5, W * 0.32);
    ctx.lineTo(-L * 0.42, W * 0.5);
    ctx.lineTo(L * 0.34, W * 0.5);
    ctx.closePath();
  } else if (car.carKey === 'kancil') {
    ctx.moveTo(L * 0.5, 0);
    ctx.quadraticCurveTo(L * 0.42, -W * 0.55, L * 0.1, -W * 0.5);
    ctx.lineTo(-L * 0.35, -W * 0.48);
    ctx.quadraticCurveTo(-L * 0.5, 0, -L * 0.35, W * 0.48);
    ctx.lineTo(L * 0.1, W * 0.5);
    ctx.quadraticCurveTo(L * 0.42, W * 0.55, L * 0.5, 0);
  } else {
    ctx.moveTo(L * 0.5, -W * 0.28);
    ctx.lineTo(L * 0.38, -W * 0.5);
    ctx.lineTo(-L * 0.4, -W * 0.5);
    ctx.lineTo(-L * 0.5, -W * 0.3);
    ctx.lineTo(-L * 0.5, W * 0.3);
    ctx.lineTo(-L * 0.4, W * 0.5);
    ctx.lineTo(L * 0.38, W * 0.5);
    ctx.lineTo(L * 0.5, W * 0.28);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  // Nose stripe.
  ctx.fillStyle = def.accent;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(L * 0.18, -W * 0.16, L * 0.3, W * 0.32);
  ctx.globalAlpha = 1;
  // Windshield and roof.
  ctx.fillStyle = '#1b2436';
  ctx.beginPath();
  ctx.roundRect(L * 0.02, -W * 0.34, L * 0.2, W * 0.68, 3);
  ctx.fill();
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.roundRect(-L * 0.2, -W * 0.32, L * 0.2, W * 0.64, 3);
  ctx.fill();
  // Rear wing: Komodo's is widest.
  const wingW = car.carKey === 'komodo' ? W * 1.25 : car.carKey === 'garuda' ? W * 1.1 : W * 0.95;
  ctx.fillStyle = '#20242e';
  ctx.fillRect(-L * 0.5, -wingW / 2, 4 * scale, wingW);
  // Number on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.lineWidth = 2 * scale;
  ctx.font = `bold ${Math.round(11 * scale)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(car.number, -L * 0.1, 0);
  ctx.fillText(car.number, -L * 0.1, 0);
  // Bump flash.
  if (car.bumpFlash > 0) {
    ctx.fillStyle = `rgba(255, 240, 120, ${car.bumpFlash * 2})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.55, W * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCars(ctx, race) {
  const order = [...race.cars].sort((a, b) => a.y - b.y);
  for (const car of order) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    drawCarShape(ctx, car, 1);
    ctx.restore();
    if (car.isPlayer) {
      // White marker above the player's car so it is easy to follow.
      const bob = Math.sin(race.tick * 0.12) * 3;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(car.x - 9, car.y - 30 + bob);
      ctx.lineTo(car.x + 9, car.y - 30 + bob);
      ctx.lineTo(car.x, car.y - 19 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  // Smoke, then sparks, above the cars.
  for (const p of race.smoke) {
    ctx.fillStyle = `rgba(235, 235, 230, ${Math.max(0, (p.life / p.maxLife) * 0.55)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  for (const p of race.sparks) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSpeedLines(ctx, race, cam) {
  const speed = Math.abs(race.player.speed);
  if (speed < 360 || race.phase !== 'racing') return;
  const strength = Math.min(1, (speed - 360) / 160);
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 * strength})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const seed = i * 137.5 + race.tick * 7;
    const angle = (seed % 360) * (Math.PI / 180);
    const r0 = 380 + ((seed * 7) % 120);
    const r1 = r0 + 60 + ((seed * 13) % 80);
    const cx = VIEW_W / 2;
    const cy = VIEW_H / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
    ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    ctx.stroke();
  }
}

// --- HUD ----------------------------------------------------------------

function drawMinimap(ctx, race) {
  const px = 24;
  const py = VIEW_H - 188;
  const pw = 248;
  const ph = 164;
  panel(ctx, px, py, pw, ph);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('SIRKUIT ARUNIKA', px + 12, py + 18);
  const b = race.track.bounds;
  const sx = (pw - 28) / (b.maxX - b.minX);
  const sy = (ph - 42) / (b.maxY - b.minY);
  const sc = Math.min(sx, sy);
  const ox = px + 14 + ((pw - 28) - (b.maxX - b.minX) * sc) / 2;
  const oy = py + 28 + ((ph - 42) - (b.maxY - b.minY) * sc) / 2;
  const mx = (x) => ox + (x - b.minX) * sc;
  const my = (y) => oy + (y - b.minY) * sc;
  ctx.strokeStyle = '#8a93a8';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const s = race.track.samples;
  ctx.moveTo(mx(s[0].x), my(s[0].y));
  for (let i = 1; i < s.length; i++) ctx.lineTo(mx(s[i].x), my(s[i].y));
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#f5f0e6';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(mx(car.x), my(car.y), car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawHud(ctx, race) {
  const player = race.player;
  const pos = playerPosition(race);
  const lap = Math.min(player.lap, LAPS);
  // Lap counter, top-left.
  panel(ctx, 24, 20, 250, 84);
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 40px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`LAP ${lap}/${LAPS}`, 40, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Arial';
  ctx.fillText(TRACK_NAME.toUpperCase(), 40, 84);
  // Position, top-centre.
  panel(ctx, VIEW_W / 2 - 95, 20, 190, 84);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(`P${pos}`, VIEW_W / 2 - 18, 62);
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 26px Arial';
  ctx.fillText(`/${RACERS}`, VIEW_W / 2 + 52, 62);
  ctx.fillStyle = '#cfd3de';
  ctx.font = 'bold 12px Arial';
  ctx.fillText('POSISI', VIEW_W / 2, 88);
  // Times, top-right.
  panel(ctx, VIEW_W - 274, 20, 250, 84);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfd3de';
  ctx.font = 'bold 13px Arial';
  ctx.fillText('WAKTU', VIEW_W - 258, 44);
  ctx.fillText('BEST LAP', VIEW_W - 258, 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'right';
  // Once the player has finished, the clock holds on their finish time
  // instead of ticking on through the celebration.
  ctx.fillText(formatTime(player.finished ? player.finishTime : race.raceTime), VIEW_W - 40, 46);
  ctx.fillText(formatTime(player.bestLap), VIEW_W - 40, 70);
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'left';
  ctx.fillText(player.lapTimes.length > 0 ? `LAP TERAKHIR ${formatTime(player.lapTimes[player.lapTimes.length - 1])}` : '3 LAP • 6 MOBIL', VIEW_W - 258, 92);
  // Speed, bottom-right.
  const kmh = Math.round(Math.abs(player.speed) * SPEED_TO_KMH);
  panel(ctx, VIEW_W - 224, VIEW_H - 118, 200, 94);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px Arial';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), VIEW_W - 66, VIEW_H - 52);
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 16px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('km/j', VIEW_W - 58, VIEW_H - 52);
  const ratio = Math.min(1, Math.abs(player.speed) / player.topSpeed);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, VIEW_W - 208, VIEW_H - 40, 168, 8, 4);
  ctx.fill();
  ctx.fillStyle = ratio > 0.85 ? '#ff5a3c' : '#ffd21f';
  roundRect(ctx, VIEW_W - 208, VIEW_H - 40, 168 * ratio, 8, 4);
  ctx.fill();
  drawMinimap(ctx, race);
  // Off-track warning and controls hint.
  if (player.offTrack && race.phase === 'racing') {
    ctx.fillStyle = '#ffb03c';
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('KELUAR TREK — KEMBALI KE ASPAL!', VIEW_W / 2, VIEW_H - 150);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.font = '12px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('Panah / WASD gas & belok • Space drift • R ulang • P jeda • M suara', VIEW_W / 2, VIEW_H - 8);
  // Centre message.
  if (race.message) {
    ctx.fillStyle = '#ffd21f';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 6;
    ctx.font = 'bold 44px Arial';
    ctx.textAlign = 'center';
    ctx.strokeText(race.message, VIEW_W / 2, 210);
    ctx.fillText(race.message, VIEW_W / 2, 210);
  }
  // Countdown lights.
  if (race.phase === 'countdown') {
    const lit = Math.min(3, Math.floor(race.countdownT) + 1);
    for (let i = 0; i < 3; i++) {
      const x = VIEW_W / 2 - 90 + i * 90;
      const y = 190;
      ctx.fillStyle = 'rgba(12, 14, 26, 0.8)';
      ctx.beginPath();
      ctx.arc(x, y, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < lit ? '#ff2e1f' : '#3a2020';
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, Math.PI * 2);
      ctx.fill();
      if (i < lit) {
        ctx.fillStyle = 'rgba(255, 120, 100, 0.5)';
        ctx.beginPath();
        ctx.arc(x, y, 31, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(['3', '2', '1'][Math.min(2, Math.floor(race.countdownT))] || '1', VIEW_W / 2, 260);
  }
}

// --- menu, pause, results -----------------------------------------------

function statBar(ctx, x, y, w, label, value) {
  ctx.save();
  ctx.fillStyle = '#cfd3de';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x + 110, y - 6, w - 110, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#ffd21f';
  roundRect(ctx, x + 110, y - 6, (w - 110) * value, 10, 5);
  ctx.fill();
  ctx.restore();
}

export function drawMenu(ctx, selectedCar, view) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#2a1a4e');
  g.addColorStop(0.5, '#7a2d5e');
  g.addColorStop(0.75, '#e8703a');
  g.addColorStop(1, '#f2a541');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd21f';
  ctx.beginPath();
  ctx.arc(1080, 130, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 210, 31, 0.35)';
  ctx.beginPath();
  ctx.arc(1080, 130, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px Arial';
  ctx.fillText(GAME_TITLE, VIEW_W / 2, 130);
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 24px Arial';
  ctx.fillText('BALAP SENJA DI SIRKUIT ARUNIKA', VIEW_W / 2, 168);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '18px Arial';
  ctx.fillText('3 lap • 6 mobil • 1 trek pantai yang gampang diingat', VIEW_W / 2, 200);

  const keys = Object.keys(CARS);
  const cardW = 320;
  const cardH = 330;
  const gap = 30;
  const startX = (VIEW_W - (cardW * 3 + gap * 2)) / 2;
  const startY = 250;
  view.menuRects = { cards: [], start: null };
  keys.forEach((key, i) => {
    const def = CARS[key];
    const x = startX + i * (cardW + gap);
    const y = startY;
    const selected = key === selectedCar;
    ctx.fillStyle = selected ? 'rgba(255, 210, 31, 0.16)' : 'rgba(12, 14, 26, 0.66)';
    roundRect(ctx, x, y, cardW, cardH, 14);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd21f' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    // Big top-down car.
    ctx.save();
    ctx.translate(x + cardW / 2, y + 92);
    ctx.rotate(-Math.PI / 2);
    drawCarShape(ctx, { carKey: key, color: def.color, number: def.number, length: def.length, width: def.width, steerVis: 0, bumpFlash: 0 }, 2.1);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Arial';
    ctx.fillText(def.name.toUpperCase(), x + cardW / 2, y + 190);
    ctx.fillStyle = '#ffd21f';
    ctx.font = '16px Arial';
    ctx.fillText(def.tagline, x + cardW / 2, y + 216);
    statBar(ctx, x + 28, y + 248, cardW - 56, 'AKSELERASI', def.stats.accel);
    statBar(ctx, x + 28, y + 276, cardW - 56, 'TOP SPEED', def.stats.top);
    statBar(ctx, x + 28, y + 304, cardW - 56, 'GRIP', def.stats.grip);
    if (selected) {
      ctx.fillStyle = '#ffd21f';
      ctx.font = 'bold 15px Arial';
      ctx.fillText('★ TERPILIH', x + cardW / 2, y + 322);
    }
    view.menuRects.cards.push({ key, x, y, w: cardW, h: cardH });
  });

  const bx = VIEW_W / 2 - 170;
  const by = 640;
  ctx.fillStyle = '#ffd21f';
  roundRect(ctx, bx, by, 340, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#1a1a22';
  ctx.font = 'bold 26px Arial';
  ctx.fillText('MULAI BALAPAN', VIEW_W / 2, by + 42);
  view.menuRects.start = { x: bx, y: by, w: 340, h: 64 };

  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '16px Arial';
  ctx.fillText('Klik mobil untuk memilih • Enter untuk mulai • Panah / WASD mengemudi • Space drift • R ulang • P jeda • M suara', VIEW_W / 2, 760);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8, 10, 20, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('JEDA', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.fillStyle = '#ffd21f';
  ctx.font = '20px Arial';
  ctx.fillText('Tekan P untuk lanjut • R untuk mengulang dari awal', VIEW_W / 2, VIEW_H / 2 + 40);
}

function drawResults(ctx, race, view) {
  ctx.fillStyle = 'rgba(8, 10, 20, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const res = race.results;
  const pw = 620;
  const ph = 560;
  const px = (VIEW_W - pw) / 2;
  const py = 150;
  panel(ctx, px, py, pw, ph);
  const won = res.position === 1;
  ctx.fillStyle = won ? '#ffd21f' : '#ffffff';
  ctx.font = 'bold 52px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(won ? 'MENANG!' : `FINISH P${res.position}`, VIEW_W / 2, py + 72);
  ctx.fillStyle = '#cfd3de';
  ctx.font = '18px Arial';
  ctx.fillText(
    `Waktu ${formatTime(res.totalTime)}  •  Best lap ${formatTime(res.bestLap)}`,
    VIEW_W / 2, py + 106,
  );
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.moveTo(px + 30, py + 130);
  ctx.lineTo(px + pw - 30, py + 130);
  ctx.stroke();
  res.standings.forEach((row, i) => {
    const y = py + 168 + i * 52;
    ctx.fillStyle = i === res.position - 1 ? '#ffd21f' : '#ffffff';
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(`P${i + 1}`, px + 40, y);
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(px + 110, y - 8, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Arial';
    ctx.fillText(`${row.name}  #${row.number}`, px + 132, y);
    ctx.textAlign = 'right';
    ctx.font = '20px Arial';
    ctx.fillStyle = '#cfd3de';
    ctx.fillText(row.time !== null ? formatTime(row.time) : `LAP ${Math.min(row.lap, LAPS)}`, px + pw - 40, y);
  });
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('R — balapan lagi   •   Esc — ganti mobil', VIEW_W / 2, py + ph - 28);
  view.resultsRect = { x: px, y: py, w: pw, h: ph };
}

// --- top level ------------------------------------------------------------

export function renderGame(ctx, race, view) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const player = race.player;
  const speedRatio = Math.min(1, Math.abs(player.speed) / player.topSpeed);
  const zoom = 0.8 - speedRatio * 0.18;
  const lead = 90 + speedRatio * 60;
  const camX = player.x + Math.cos(player.heading) * lead;
  const camY = player.y + Math.sin(player.heading) * lead;
  const shakeMag = race.shake;
  const shX = shakeMag > 0 ? Math.sin(race.tick * 1.7) * shakeMag * 0.6 : 0;
  const shY = shakeMag > 0 ? Math.cos(race.tick * 2.3) * shakeMag * 0.6 : 0;
  const cam = { x: camX, y: camY, zoom };

  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX + shX, -camY + shY);
  drawGround(ctx, race, cam);
  drawTrack(ctx, race);
  drawMarks(ctx, race);
  drawCars(ctx, race);
  ctx.restore();

  drawSpeedLines(ctx, race, cam);
  drawHud(ctx, race);
  if (race.phase === 'paused') drawPause(ctx);
  if (race.phase === 'finished' && race.results) drawResults(ctx, race, view);
}
