// Lantern Deep — HUD, side panel with the filling map, and screens.
// The map only shows corridors you have walked (plus the exit beacon),
// so it visibly fills in over a run: that is the game's memory.

import { VIEW, HUD_H, SIDE_W, FOOT_H, PALETTE, FONT, LEVELS } from './config.js';
import { exploredPct, formatTime } from './state.js';
import { roundRect } from './render.js';

export function buttonRects(mode) {
  if (mode === 'title') {
    return [
      { id: 'start', x: 124, y: 560, w: 420, h: 58, label: '▶  ENTER THE MAZE' },
      { id: 'help', x: 124, y: 632, w: 420, h: 46, label: 'HOW TO PLAY' },
    ];
  }
  if (mode === 'complete') {
    return [
      { id: 'next', x: 490, y: 650, w: 300, h: 50, label: 'DEEPER  ▶' },
      { id: 'again', x: 490, y: 710, w: 300, h: 42, label: 'REPLAY THIS DEPTH' },
    ];
  }
  if (mode === 'gameover' || mode === 'victory') {
    return [{ id: 'again', x: 490, y: 656, w: 300, h: 54, label: '▶  PLAY AGAIN' }];
  }
  if (mode === 'help' || mode === 'map' || mode === 'pause') {
    return [{ id: 'close', x: 490, y: 700, w: 300, h: 48, label: 'BACK' }];
  }
  return [];
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(13, 32, 42, 0.94)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawButtons(ctx, mode) {
  for (const b of buttonRects(mode)) {
    const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    grad.addColorStop(0, '#ffb03a');
    grad.addColorStop(1, '#e07b1e');
    ctx.fillStyle = grad;
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffe1a8';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '800 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2b1703';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 7);
  }
}

export function drawHud(ctx, game) {
  const run = game.run;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW.w, HUD_H);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, HUD_H - 2, VIEW.w, 2);

  ctx.textAlign = 'left';
  ctx.font = '800 25px Georgia, serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('🏮 LANTERN DEEP', 18, 30);
  ctx.font = FONT.hudSmall;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Depth ' + (game.levelIndex + 1) + ' — ' + run.level.name, 20, 52);

  const stats = [
    ['⏱ TIME', formatTime(run.elapsed) + ' / par ' + formatTime(run.level.par)],
    ['👣 STEPS', String(run.steps)],
    ['⭐ SCORE', String(game.totalScore + run.score)],
    ['💎 GEMS', run.gemsGot + '/' + run.gems.length],
    ['🗺 MAP', exploredPct(run) + '%'],
  ];
  let x = 330;
  for (const [label, value] of stats) {
    ctx.font = FONT.tiny;
    ctx.fillStyle = PALETTE.faint;
    ctx.fillText(label, x, 24);
    ctx.font = FONT.hud;
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(value, x, 50);
    x += label.includes('TIME') ? 168 : 118;
  }

  // Hearts, key and flares on the right of the bar.
  ctx.font = '22px sans-serif';
  ctx.fillStyle = PALETTE.danger;
  ctx.fillText('♥'.repeat(Math.max(0, run.hearts)) + '♡'.repeat(Math.max(0, 3 - run.hearts)), 1010, 32);
  ctx.font = FONT.hudSmall;
  ctx.fillStyle = run.hasKey ? PALETTE.gold : PALETTE.faint;
  ctx.fillText(run.hasKey ? '🗝 KEY HELD' : '🗝 find the key', 1010, 54);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('✦ flares ' + run.flares, 1150, 32);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('[F] flare', 1150, 54);
}

export function drawSidePanel(ctx, game) {
  const run = game.run;
  const x0 = VIEW.w - SIDE_W;
  ctx.fillStyle = '#0d202a';
  ctx.fillRect(x0, HUD_H, SIDE_W, VIEW.h - HUD_H - FOOT_H);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(x0, HUD_H, 2, VIEW.h - HUD_H - FOOT_H);

  ctx.textAlign = 'left';
  ctx.font = '800 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('🗺  YOUR MAP', x0 + 18, HUD_H + 30);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('fills in as you explore — ' + exploredPct(run) + '%', x0 + 18, HUD_H + 50);

  drawMinimap(ctx, game, x0 + 16, HUD_H + 62, SIDE_W - 32, 238);

  // Objective checklist. (drawMinimap leaves text centred; reset it.)
  ctx.textAlign = 'left';
  let y = HUD_H + 332;
  ctx.font = '800 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('OBJECTIVE', x0 + 18, y);
  y += 26;
  ctx.font = FONT.body;
  const goals = [
    [run.hasKey, 'Find the brass key 🗝'],
    [run.gemsGot >= run.gems.length, 'Gems ' + run.gemsGot + '/' + run.gems.length + ' 💎'],
    [false, 'Escape through the EXIT'],
  ];
  for (const [done, text] of goals) {
    ctx.fillStyle = done ? PALETTE.exit : PALETTE.cream;
    ctx.fillText((done ? '✓ ' : '○ ') + text, x0 + 18, y);
    y += 28;
  }

  // Oil gauge: the lantern is your real timer.
  y += 8;
  ctx.font = '800 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('LANTERN OIL', x0 + 18, y);
  y += 12;
  const frac = Math.max(0, run.oil / run.oilMax);
  ctx.fillStyle = '#07141c';
  roundRect(ctx, x0 + 18, y, SIDE_W - 36, 20, 9); ctx.fill();
  ctx.fillStyle = frac < 0.18 ? PALETTE.danger : PALETTE.oil;
  if (frac > 0) { roundRect(ctx, x0 + 18, y, (SIDE_W - 36) * frac, 20, 9); ctx.fill(); }
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText(Math.ceil(run.oil) + 's of light left', x0 + 24, y + 15);
  y += 48;

  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.muted;
  const legend = [
    ['●', '#e4572e', 'you, with the lantern'],
    ['●', PALETTE.warden, 'warden — do not touch'],
    ['◆', PALETTE.gem, 'gem  +150'],
    ['■', PALETTE.oil, 'oil flask  +45s'],
    ['✕', '#ffffff', 'your chalk mark [C]'],
  ];
  for (const [mark, color, text] of legend) {
    ctx.fillStyle = color;
    ctx.fillText(mark, x0 + 18, y);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(text, x0 + 42, y);
    y += 22;
  }
}

export function drawMinimap(ctx, game, x, y, w, h) {
  const run = game.run;
  const cell = Math.min(w / run.maze.cols, h / run.maze.rows);
  const mw = cell * run.maze.cols;
  const mh = cell * run.maze.rows;
  const ox = x + (w - mw) / 2;
  const oy = y + (h - mh) / 2;
  ctx.fillStyle = '#07141c';
  roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  for (let cy = 0; cy < run.maze.rows; cy++) {
    for (let cx = 0; cx < run.maze.cols; cx++) {
      if (!run.explored[cy][cx]) continue;
      ctx.fillStyle = run.maze.grid[cy][cx] === 1 ? '#2e6f6a' : '#d9c9a3';
      ctx.fillRect(ox + cx * cell, oy + cy * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  // Chalk, key (once mapped), exit beacon and player always show.
  ctx.fillStyle = '#ffffff';
  for (const k of run.chalk) {
    const [cx, cy] = k.split(',').map(Number);
    ctx.fillRect(ox + cx * cell + cell * 0.25, oy + cy * cell + cell * 0.25, cell * 0.5, cell * 0.5);
  }
  if (!run.hasKey && run.explored[run.keyCell.y][run.keyCell.x]) {
    ctx.fillStyle = PALETTE.goldDeep;
    ctx.beginPath();
    ctx.arc(ox + (run.keyCell.x + 0.5) * cell, oy + (run.keyCell.y + 0.5) * cell, Math.max(3, cell * 0.55), 0, Math.PI * 2);
    ctx.fill();
  }
  const ex = ox + (run.exit.x + 0.5) * cell;
  const ey = oy + (run.exit.y + 0.5) * cell;
  ctx.fillStyle = 'rgba(125, 255, 176, 0.35)';
  ctx.beginPath(); ctx.arc(ex, ey, Math.min(16, Math.max(7, cell * 1.1)), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.exitDeep;
  ctx.beginPath(); ctx.arc(ex, ey, Math.min(8, Math.max(3.5, cell * 0.45)), 0, Math.PI * 2); ctx.fill();
  ctx.font = '800 10px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.exit;
  ctx.fillText('EXIT', ex, ey - Math.max(8, cell));

  for (const warden of run.wardens) {
    const wx = Math.floor(warden.x), wy = Math.floor(warden.y);
    if (!run.explored[wy] || !run.explored[wy][wx]) continue;
    ctx.fillStyle = PALETTE.warden;
    ctx.beginPath();
    ctx.arc(ox + warden.x * cell, oy + warden.y * cell, Math.min(7, Math.max(2.5, cell * 0.36)), 0, Math.PI * 2);
    ctx.fill();
  }
  const p = run.player;
  ctx.fillStyle = '#e4572e';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + p.x * cell, oy + p.y * cell, Math.min(9, Math.max(3.5, cell * 0.45)), 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
}

export function drawFooter(ctx, game) {
  const y = VIEW.h - FOOT_H;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, y, VIEW.w, FOOT_H);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, y, VIEW.w, 2);
  ctx.textAlign = 'left';
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('WASD / arrows walk   ·   Shift dash   ·   click a mapped corridor to walk there   ·   F flare   ·   C chalk   ·   M big map   ·   P pause   ·   H help', 18, y + 25);
  if (game.message && game.time < game.messageUntil) {
    ctx.textAlign = 'right';
    ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(game.message, VIEW.w - 18, y + 25);
  }
}

function dim(ctx, alpha) {
  ctx.fillStyle = 'rgba(4, 10, 16, ' + (alpha || 0.55) + ')';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

export function drawTitle(ctx, game) {
  dim(ctx, 0.38);
  panel(ctx, 84, 96, 560, 600, 'rgba(10, 26, 36, 0.92)');
  ctx.textAlign = 'left';
  ctx.font = '800 58px Georgia, serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('LANTERN', 124, 180);
  ctx.fillText('DEEP', 124, 242);
  ctx.font = 'italic 600 21px Georgia, serif';
  ctx.fillStyle = PALETTE.exit;
  ctx.fillText('Escape the sunken maze', 126, 278);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.cream;
  const lines = [
    'Your lantern is the only light down here —',
    'and its oil is always burning.',
    '🗝  Find the brass key hidden in the dark.',
    '🗺  Your map fills in as you explore.',
    '💎  Gems and oil hide in the dead ends.',
    '👻  Wardens patrol the corridors. One touch',
    '     costs a heart and 18s of oil.',
    '🚪  Reach the glowing EXIT before the light',
    '     dies. Five depths, each larger.',
  ];
  let y = 320;
  for (const line of lines) { ctx.fillText(line, 126, y); y += 26; }
  drawButtons(ctx, 'title');
}

export function drawHelp(ctx) {
  dim(ctx, 0.72);
  panel(ctx, 290, 92, 700, 590);
  ctx.textAlign = 'left';
  ctx.font = FONT.h1;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('How to play', 340, 158);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.cream;
  const lines = [
    'Walk — WASD or arrow keys. Shift dashes.',
    'Mouse — click any corridor on your map and',
    'you will walk the route yourself.',
    '',
    'F — flare: a burst of light that writes a wide',
    'circle onto your map. You carry three.',
    'C — chalk: mark a junction so a wrong turn',
    'never fools you twice.',
    'M — big map.   P — pause.   R — restart depth.',
    '',
    'The gate stays locked until you hold the brass',
    'key. Wardens chase when they see you down a',
    'corridor — break line of sight around a corner.',
    'Oil flasks add 45 seconds of light. Beat par',
    'time and map the whole maze for bonus score.',
  ];
  let y = 205;
  for (const line of lines) { ctx.fillText(line, 340, y); y += 30; }
  drawButtons(ctx, 'help');
}

export function drawBigMap(ctx, game) {
  dim(ctx, 0.78);
  panel(ctx, 240, 70, 800, 610);
  ctx.textAlign = 'center';
  ctx.font = FONT.h1;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('Your map — ' + exploredPct(game.run) + '% explored', VIEW.w / 2, 128);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Parchment is where you have walked. The green beacon is the way out.', VIEW.w / 2, 154);
  drawMinimap(ctx, game, 300, 176, 680, 470);
  drawButtons(ctx, 'map');
}

export function drawPause(ctx) {
  dim(ctx, 0.66);
  panel(ctx, 390, 240, 500, 300);
  ctx.textAlign = 'center';
  ctx.font = FONT.h1;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('Paused', VIEW.w / 2, 330);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('The lantern waits with you.', VIEW.w / 2, 372);
  ctx.fillText('Press P to keep walking.', VIEW.w / 2, 404);
  drawButtons(ctx, 'pause');
}

export function drawResult(ctx, game) {
  const r = game.lastResult;
  if (!r) return;
  dim(ctx, 0.5);
  panel(ctx, 340, 78, 600, 556, 'rgba(10, 26, 36, 0.95)');
  ctx.textAlign = 'center';
  ctx.font = '800 44px Georgia, serif';
  ctx.fillStyle = r.won ? PALETTE.exit : PALETTE.danger;
  const title = game.mode === 'victory' ? '🏮 YOU ESCAPED THE DEEP!'
    : r.won ? '🚪 ESCAPED!' : '🌑 THE DARK WINS';
  ctx.fillText(title, VIEW.w / 2, 152);
  ctx.font = 'italic 600 19px Georgia, serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(r.reason, VIEW.w / 2, 186);

  const rows = [
    ['Depth', (r.levelIndex + 1) + ' — ' + r.levelName],
    ['⏱ Time', formatTime(r.time) + '   (par ' + formatTime(r.par) + ')'],
    ['👣 Steps', r.steps + '   (shortest route ' + r.solutionSteps + ')'],
    ['💎 Gems', r.gems + '/' + r.gemsTotal],
    ['🗺 Map explored', r.explored + '%'],
    ['♥ Hearts left', String(r.heartsLeft)],
    ['🏮 Oil left', r.oilLeft + 's'],
  ];
  let y = 230;
  ctx.font = FONT.body;
  for (const [label, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(label, 430, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(value, 850, y);
    y += 29;
  }
  y += 6;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath(); ctx.moveTo(430, y); ctx.lineTo(850, y); ctx.stroke();
  y += 34;
  const scoreRows = [
    ['Pickups', r.pickupScore],
    ['Escape bonus', r.escapeBonus],
    ['Par bonus', r.parBonus],
    ['Map bonus', r.exploreBonus],
  ];
  for (const [label, value] of scoreRows) {
    ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.muted; ctx.fillText(label, 430, y);
    ctx.textAlign = 'right'; ctx.fillStyle = PALETTE.cream; ctx.fillText('+' + value, 850, y);
    y += 29;
  }
  ctx.font = '800 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.gold; ctx.fillText('RUN SCORE', 430, y + 8);
  ctx.textAlign = 'right'; ctx.fillText(String(r.runScore), 850, y + 8);
  if (game.mode === 'victory') {
    ctx.textAlign = 'center';
    ctx.font = FONT.body;
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText('All five depths escaped — total score ' + game.totalScore +
      ' in ' + formatTime(game.totalTime) + ', ' + game.totalSteps + ' steps.', VIEW.w / 2, y + 44);
  }
  drawButtons(ctx, game.mode);
}

export { LEVELS };
