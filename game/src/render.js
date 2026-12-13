// Lantern Deep — drawing the maze world.
// Stone walls with mossy tops, warm lantern light over cool darkness,
// a green beacon over the gate so the way out is always findable, and
// fog that remembers where you have been (explored = dim, unseen = dark).

import { VIEW, HUD_H, SIDE_W, FOOT_H, PALETTE } from './config.js';
import { lightRadius } from './state.js';

export function mazeGeometry(run) {
  const areaW = VIEW.w - SIDE_W;
  const areaH = VIEW.h - HUD_H - FOOT_H;
  const cell = Math.floor(Math.min(areaW / run.maze.cols, areaH / run.maze.rows));
  const w = cell * run.maze.cols;
  const h = cell * run.maze.rows;
  return {
    cell, w, h,
    ox: Math.floor((areaW - w) / 2),
    oy: HUD_H + Math.floor((areaH - h) / 2),
    areaW, areaH,
  };
}

export function cellAtPoint(run, px, py) {
  const g = mazeGeometry(run);
  const x = Math.floor((px - g.ox) / g.cell);
  const y = Math.floor((py - g.oy) / g.cell);
  if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) return null;
  return { x, y };
}

// Stable per-cell hash so moss and cracks never shimmer between frames.
function cellHash(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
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
export { roundRect };

export function drawWorld(ctx, game) {
  const run = game.run;
  const g = mazeGeometry(run);
  const now = game.time;
  const p = run.player;
  const shakeX = game.shake > 0 ? Math.sin(now * 70) * 6 * game.shake : 0;
  const shakeY = game.shake > 0 ? Math.cos(now * 63) * 5 * game.shake : 0;

  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, HUD_H, g.areaW, g.areaH);

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Backing slab + border so the maze reads as one carved board.
  ctx.fillStyle = '#0a1a22';
  roundRect(ctx, g.ox - 10, g.oy - 10, g.w + 20, g.h + 20, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  const light = lightRadius(run, now);
  const flicker = 1 + Math.sin(now * 11) * 0.02 + Math.sin(now * 23 + 1.7) * 0.015;

  for (let y = 0; y < run.maze.rows; y++) {
    for (let x = 0; x < run.maze.cols; x++) {
      const px = g.ox + x * g.cell;
      const py = g.oy + y * g.cell;
      const explored = run.explored[y][x];
      const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
      const lit = Math.max(0, 1 - d / (light * flicker));
      if (run.maze.grid[y][x] === 1) drawWall(ctx, run, x, y, px, py, g.cell, explored, lit);
      else drawFloor(ctx, x, y, px, py, g.cell, explored, lit, run);
    }
  }

  drawChalk(ctx, run, g);
  drawPickups(ctx, run, g, now);
  drawExitGate(ctx, run, g, now);
  drawClickPath(ctx, run, g, now);
  for (const w of run.wardens) drawWarden(ctx, w, g, now);
  drawPlayer(ctx, run, g, now);

  // Lantern glow: warm radial light, then darkness closing at the edges.
  // Clipped to the maze board so gradient edges never show as squares.
  ctx.save();
  roundRect(ctx, g.ox - 10, g.oy - 10, g.w + 20, g.h + 20, 14);
  ctx.clip();
  const lx = g.ox + p.x * g.cell;
  const ly = g.oy + p.y * g.cell;
  const lr = light * flicker * g.cell;
  const glow = ctx.createRadialGradient(lx, ly, g.cell * 0.4, lx, ly, lr);
  glow.addColorStop(0, 'rgba(255, 201, 77, 0.30)');
  glow.addColorStop(0.55, 'rgba(255, 160, 60, 0.13)');
  glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(g.ox - 12, g.oy - 12, g.w + 24, g.h + 24);

  const dark = ctx.createRadialGradient(lx, ly, lr * 0.62, lx, ly, lr * 1.9);
  dark.addColorStop(0, 'rgba(3, 8, 14, 0)');
  dark.addColorStop(1, 'rgba(3, 8, 14, 0.42)');
  ctx.fillStyle = dark;
  ctx.fillRect(g.ox - 12, g.oy - 12, g.w + 24, g.h + 24);

  // Exit beacon: a soft green shaft you can steer by through the fog.
  const ex = g.ox + (run.exit.x + 0.5) * g.cell;
  const ey = g.oy + (run.exit.y + 0.5) * g.cell;
  const pulse = 0.16 + 0.07 * Math.sin(now * 2.4);
  const beam = ctx.createRadialGradient(ex, ey, 2, ex, ey, g.cell * 2.6);
  beam.addColorStop(0, 'rgba(125, 255, 176, ' + (pulse + 0.22) + ')');
  beam.addColorStop(1, 'rgba(125, 255, 176, 0)');
  ctx.fillStyle = beam;
  ctx.fillRect(ex - g.cell * 2.6, ey - g.cell * 2.6, g.cell * 5.2, g.cell * 5.2);
  ctx.restore();

  if (game.flash > 0) {
    ctx.fillStyle = 'rgba(255, 70, 55, ' + (game.flash * 0.28) + ')';
    ctx.fillRect(0, HUD_H, g.areaW, g.areaH);
  }
  ctx.restore();
  return g;
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const gg = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return 'rgb(' + r + ',' + gg + ',' + b + ')';
}

function drawWall(ctx, run, x, y, px, py, cell, explored, lit) {
  // Unseen walls are faint silhouettes; mapped walls are dim stone;
  // lantern-lit walls are bright teal with a mossy top edge.
  const base = explored ? 0.78 + lit * 0.55 : 0.50 + lit * 0.55;
  ctx.fillStyle = shade(PALETTE.wallFace, base);
  ctx.fillRect(px, py, cell, cell);
  const inset = Math.max(2, cell * 0.09);
  ctx.fillStyle = shade(PALETTE.wallTop, base * 1.08);
  ctx.fillRect(px + inset, py + inset, cell - inset * 2, cell - inset * 2);
  // Moss only where the hash says so, brighter in the light.
  if (cellHash(x, y) > 0.55) {
    ctx.fillStyle = shade(PALETTE.wallTrim, base * (0.7 + lit * 0.6));
    const mw = cell * (0.25 + cellHash(y, x) * 0.4);
    ctx.fillRect(px + inset, py + inset, mw, Math.max(2, cell * 0.13));
  }
  if (cellHash(x * 3, y * 7) > 0.78 && explored) {
    ctx.strokeStyle = 'rgba(6, 20, 24, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px + cell * 0.3, py + cell * 0.25);
    ctx.lineTo(px + cell * 0.48, py + cell * 0.55);
    ctx.lineTo(px + cell * 0.38, py + cell * 0.8);
    ctx.stroke();
  }
  // South face shadow where the wall meets open floor.
  if (y + 1 < run.maze.rows && run.maze.grid[y + 1][x] === 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(px, py + cell - Math.max(3, cell * 0.16), cell, Math.max(3, cell * 0.16));
  }
}

function drawFloor(ctx, x, y, px, py, cell, explored, lit, run) {
  const checker = (x + y) % 2 === 0;
  const base = explored ? 0.88 + lit * 0.55 : 0.52 + lit * 0.55;
  ctx.fillStyle = shade(checker ? PALETTE.floorA : PALETTE.floorB, base);
  ctx.fillRect(px, py, cell, cell);
  if (lit > 0.25) {
    ctx.fillStyle = 'rgba(255, 190, 90, ' + (lit * 0.16) + ')';
    ctx.fillRect(px, py, cell, cell);
  }
  if (explored && cellHash(x * 5, y * 11) > 0.82) {
    ctx.fillStyle = 'rgba(232, 220, 192, 0.20)';
    ctx.beginPath();
    ctx.arc(px + cell * (0.3 + cellHash(x, y * 3) * 0.4), py + cell * 0.62, Math.max(1.5, cell * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
  if (run.start.x === x && run.start.y === y && explored) {
    ctx.strokeStyle = 'rgba(255, 243, 214, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px + cell / 2, py + cell / 2, cell * 0.32, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawChalk(ctx, run, g) {
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(2, g.cell * 0.07);
  ctx.lineCap = 'round';
  for (const k of run.chalk) {
    const [x, y] = k.split(',').map(Number);
    const px = g.ox + x * g.cell, py = g.oy + y * g.cell, s = g.cell * 0.26;
    ctx.beginPath();
    ctx.moveTo(px + s, py + s); ctx.lineTo(px + g.cell - s, py + g.cell - s);
    ctx.moveTo(px + g.cell - s, py + s); ctx.lineTo(px + s, py + g.cell - s);
    ctx.stroke();
  }
}

function drawPickups(ctx, run, g, now) {
  const bob = Math.sin(now * 3) * g.cell * 0.05;
  for (const gem of run.gems) {
    if (gem.taken || !run.explored[gem.y][gem.x]) continue;
    const cx = g.ox + (gem.x + 0.5) * g.cell;
    const cy = g.oy + (gem.y + 0.5) * g.cell + bob;
    const r = g.cell * 0.24;
    ctx.fillStyle = 'rgba(94, 231, 255, 0.25)';
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.gem;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.72, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.72, cy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(cx - r * 0.25, cy - r * 0.3, r * 0.2, 0, Math.PI * 2); ctx.fill();
  }
  for (const oil of run.oils) {
    if (oil.taken || !run.explored[oil.y][oil.x]) continue;
    const cx = g.ox + (oil.x + 0.5) * g.cell;
    const cy = g.oy + (oil.y + 0.5) * g.cell;
    const r = g.cell * 0.26;
    ctx.fillStyle = PALETTE.oil;
    roundRect(ctx, cx - r * 0.7, cy - r * 0.55, r * 1.4, r * 1.35, r * 0.35); ctx.fill();
    ctx.fillStyle = '#8a5410';
    ctx.fillRect(cx - r * 0.32, cy - r * 1.05, r * 0.64, r * 0.55);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(cx - r * 0.45, cy - r * 0.3, r * 0.28, r * 0.8);
  }
  if (!run.hasKey && run.explored[run.keyCell.y][run.keyCell.x]) {
    const cx = g.ox + (run.keyCell.x + 0.5) * g.cell;
    const cy = g.oy + (run.keyCell.y + 0.5) * g.cell + bob;
    const r = g.cell * 0.3;
    ctx.fillStyle = 'rgba(255, 201, 77, 0.30)';
    ctx.beginPath(); ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = Math.max(3, g.cell * 0.11);
    ctx.beginPath(); ctx.arc(cx - r * 0.45, cy, r * 0.55, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.05, cy); ctx.lineTo(cx + r * 1.15, cy);
    ctx.moveTo(cx + r * 0.8, cy); ctx.lineTo(cx + r * 0.8, cy + r * 0.5);
    ctx.moveTo(cx + r * 1.15, cy); ctx.lineTo(cx + r * 1.15, cy + r * 0.65);
    ctx.stroke();
  }
}

function drawExitGate(ctx, run, g, now) {
  const px = g.ox + run.exit.x * g.cell;
  const py = g.oy + run.exit.y * g.cell;
  const c = g.cell;
  const open = run.hasKey;
  ctx.fillStyle = open ? 'rgba(31, 174, 98, 0.45)' : 'rgba(31, 174, 98, 0.22)';
  ctx.fillRect(px + 2, py + 2, c - 4, c - 4);
  // Arch
  ctx.strokeStyle = open ? PALETTE.exit : '#3f9e6e';
  ctx.lineWidth = Math.max(3, c * 0.13);
  ctx.beginPath();
  ctx.moveTo(px + c * 0.18, py + c * 0.92);
  ctx.lineTo(px + c * 0.18, py + c * 0.42);
  ctx.arc(px + c / 2, py + c * 0.42, c * 0.32, Math.PI, 0);
  ctx.lineTo(px + c * 0.82, py + c * 0.92);
  ctx.stroke();
  // Bars while locked, open doorway once you hold the key.
  if (!open) {
    ctx.strokeStyle = 'rgba(255, 243, 214, 0.8)';
    ctx.lineWidth = Math.max(2, c * 0.07);
    for (const fx of [0.36, 0.5, 0.64]) {
      ctx.beginPath();
      ctx.moveTo(px + c * fx, py + c * 0.2);
      ctx.lineTo(px + c * fx, py + c * 0.92);
      ctx.stroke();
    }
  } else {
    const glowPulse = 0.5 + 0.3 * Math.sin(now * 4);
    ctx.fillStyle = 'rgba(190, 255, 215, ' + glowPulse + ')';
    ctx.fillRect(px + c * 0.3, py + c * 0.28, c * 0.4, c * 0.64);
  }
  // EXIT label above the arch, readable in screenshots.
  ctx.font = '800 ' + Math.max(10, c * 0.34) + 'px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.exit;
  ctx.fillText('EXIT', px + c / 2, py - c * 0.08);
}

function drawClickPath(ctx, run, g, now) {
  const p = run.player;
  if (!p.path.length || p.pathIndex >= p.path.length) return;
  ctx.fillStyle = 'rgba(255, 201, 77, 0.8)';
  for (let i = p.pathIndex; i < p.path.length; i++) {
    const c = p.path[i];
    const r = g.cell * 0.09 * (1 + 0.3 * Math.sin(now * 6 - i * 0.7));
    ctx.beginPath();
    ctx.arc(g.ox + (c.x + 0.5) * g.cell, g.oy + (c.y + 0.5) * g.cell, Math.max(2, r), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWarden(ctx, w, g, now) {
  const cx = g.ox + w.x * g.cell;
  const cy = g.oy + w.y * g.cell + Math.sin(now * 2.6 + w.phase) * g.cell * 0.06;
  const r = g.cell * 0.34;
  ctx.fillStyle = 'rgba(123, 75, 196, 0.30)';
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.8, 0, Math.PI * 2); ctx.fill();
  // Ghost body with a wavy hem.
  ctx.fillStyle = w.chasing ? '#a86fe8' : PALETTE.warden;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.15, r, Math.PI, 0);
  ctx.lineTo(cx + r, cy + r * 0.85);
  for (let i = 0; i < 4; i++) {
    const fx = cx + r - (i + 0.5) * (r * 2 / 4);
    ctx.quadraticCurveTo(fx, cy + r * 0.45, cx + r - (i + 1) * (r * 2 / 4), cy + r * 0.85);
  }
  ctx.closePath(); ctx.fill();
  // Eyes: white when patrolling, red-hot when it has seen you.
  ctx.fillStyle = w.chasing ? '#ffdf6b' : '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - r * 0.36, cy - r * 0.25, r * 0.17, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.36, cy - r * 0.25, r * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#24103f';
  ctx.beginPath();
  ctx.arc(cx - r * 0.36, cy - r * 0.22, r * 0.08, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.36, cy - r * 0.22, r * 0.08, 0, Math.PI * 2);
  ctx.fill();
  if (w.alert > 0 || w.chasing) {
    ctx.font = '900 ' + Math.max(13, g.cell * 0.5) + 'px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText('!', cx, cy - r * 1.55);
  }
}

function drawPlayer(ctx, run, g, now) {
  const p = run.player;
  const cx = g.ox + p.x * g.cell;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * g.cell * 0.07 : Math.sin(now * 2) * g.cell * 0.02;
  const cy = g.oy + p.y * g.cell - bob;
  const r = g.cell * 0.34;
  const hurt = now < p.hurtUntil && Math.floor(now * 10) % 2 === 0;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, g.oy + p.y * g.cell + r * 0.95, r * 0.85, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak
  ctx.fillStyle = hurt ? '#ff8a7a' : '#e4572e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.25);
  ctx.quadraticCurveTo(cx + r * 1.05, cy - r * 0.2, cx + r * 0.82, cy + r * 1.0);
  ctx.quadraticCurveTo(cx, cy + r * 0.72, cx - r * 0.82, cy + r * 1.0);
  ctx.quadraticCurveTo(cx - r * 1.05, cy - r * 0.2, cx, cy - r * 1.25);
  ctx.fill();
  // Hood + face
  ctx.fillStyle = '#b93c1c';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.72, r * 0.62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(cx + p.facing * r * 0.1, cy - r * 0.66, r * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b1a12';
  ctx.beginPath();
  ctx.arc(cx + p.facing * r * 0.22 - r * 0.16, cy - r * 0.7, r * 0.07, 0, Math.PI * 2);
  ctx.arc(cx + p.facing * r * 0.22 + r * 0.16, cy - r * 0.7, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand, swinging as you walk.
  const swing = p.moving ? Math.sin(p.walkPhase) * r * 0.22 : Math.sin(now * 2) * r * 0.06;
  const lx = cx + p.facing * r * 1.05 + swing;
  const ly = cy + r * 0.28;
  ctx.strokeStyle = '#5a3a16';
  ctx.lineWidth = Math.max(2, g.cell * 0.06);
  ctx.beginPath();
  ctx.moveTo(cx + p.facing * r * 0.55, cy + r * 0.05);
  ctx.lineTo(lx, ly - r * 0.42);
  ctx.stroke();
  ctx.fillStyle = '#3a2a12';
  roundRect(ctx, lx - r * 0.34, ly - r * 0.42, r * 0.68, r * 0.88, r * 0.16); ctx.fill();
  const flame = 0.75 + 0.25 * Math.sin(now * 13);
  ctx.fillStyle = 'rgba(255, 201, 77, ' + flame + ')';
  roundRect(ctx, lx - r * 0.22, ly - r * 0.28, r * 0.44, r * 0.6, r * 0.12); ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath(); ctx.arc(lx, ly + r * 0.02, r * 0.13, 0, Math.PI * 2); ctx.fill();
}
