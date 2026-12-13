// Lantern Deep — entry point: wires state, input and rendering together.
// A maze you explore by lantern light: find the brass key, fill in your
// map, dodge the wardens, and escape through the glowing gate.

import { VIEW, LEVELS } from './config.js';
import { seedFromQuery } from './random.js';
import {
  createGame, startRun, updateGame, useFlare, dropChalk, clickToWalk, say,
} from './state.js';
import { createInput } from './input.js';
import { drawWorld, cellAtPoint } from './render.js';
import {
  drawHud, drawSidePanel, drawFooter, drawTitle, drawHelp,
  drawBigMap, drawPause, drawResult, buttonRects,
} from './panels.js';
import { stageShot } from './shots.js';
import { toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const game = createGame(seedFromQuery());
startRun(game, 0);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const staged = stageShot(game, shot);
  if (staged === 'finish-on-gate') {
    // One real update tick on the gate produces the genuine result.
    updateGame(game, 0.016, { x: 0, y: 0, dash: false });
  }
  game.time = 12.5; // fixed clock so staged frames are reproducible
  if (game.run) game.run.flareUntil = Math.max(game.run.flareUntil, shot === 'play' ? 99 : 0);
}

function beginLevel(index) {
  startRun(game, Math.max(0, Math.min(index, LEVELS.length - 1)));
  game.mode = 'play';
  announce('Depth ' + (game.levelIndex + 1) + ': ' + game.run.level.name +
    '. Find the brass key, then escape through the glowing gate.');
}

function announce(text) {
  if (status) status.textContent = text;
}

const handlers = {
  onFlare() { useFlare(game); },
  onChalk() { dropChalk(game); },
  onMap() {
    if (game.mode === 'play') game.mode = 'map';
    else if (game.mode === 'map') game.mode = 'play';
  },
  onPause() {
    if (game.mode === 'play') game.mode = 'pause';
    else if (game.mode === 'pause' || game.mode === 'help' || game.mode === 'map') game.mode = 'play';
    else if (game.mode === 'title') game.mode = 'title';
  },
  onHelp() {
    if (game.mode === 'help') game.mode = game.run && game.run.elapsed > 0 ? 'play' : 'title';
    else game.mode = 'help';
  },
  onRestart() {
    if (game.mode === 'play' || game.mode === 'pause' || game.mode === 'gameover') {
      beginLevel(game.levelIndex);
    }
  },
  onLevel(index) {
    if (game.mode === 'title') beginLevel(index);
  },
  onConfirm() {
    if (game.mode === 'title') { game.totalScore = 0; beginLevel(0); }
    else if (game.mode === 'complete') beginLevel(game.levelIndex + 1);
    else if (game.mode === 'gameover') beginLevel(game.levelIndex);
    else if (game.mode === 'victory') { game.totalScore = 0; game.totalTime = 0; game.totalSteps = 0; beginLevel(0); }
    else if (game.mode === 'help' || game.mode === 'map' || game.mode === 'pause') handlers.onPause();
  },
  onPointer(point, button) {
    for (const b of buttonRects(game.mode)) {
      if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
        if (b.id === 'start') { game.totalScore = 0; beginLevel(0); }
        else if (b.id === 'help') game.mode = 'help';
        else if (b.id === 'next') beginLevel(game.levelIndex + 1);
        else if (b.id === 'again') {
          if (game.mode === 'victory') { game.totalScore = 0; game.totalTime = 0; game.totalSteps = 0; beginLevel(0); }
          else beginLevel(game.levelIndex);
        } else if (b.id === 'close') {
          game.mode = game.run && game.run.elapsed > 0 ? 'play' : 'title';
        }
        return;
      }
    }
    if (game.mode === 'play') {
      if (button === 2) { dropChalk(game); return; }
      const cell = cellAtPoint(game.run, point.x, point.y);
      if (cell) clickToWalk(game, cell.x, cell.y);
    }
  },
};

const input = createInput(canvas, handlers);
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyQ') say(game, toggleMute() ? 'Sound off' : 'Sound on', 1.6);
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = Math.floor(VIEW.w * scale) + 'px';
  canvas.style.height = Math.floor(VIEW.h * scale) + 'px';
  canvas.style.left = Math.floor((window.innerWidth - VIEW.w * scale) / 2) + 'px';
  canvas.style.top = Math.floor((window.innerHeight - VIEW.h * scale) / 2) + 'px';
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function draw() {
  ctx.fillStyle = '#071018';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawWorld(ctx, game);
  drawHud(ctx, game);
  drawSidePanel(ctx, game);
  drawFooter(ctx, game);
  if (game.mode === 'title') drawTitle(ctx, game);
  else if (game.mode === 'help') drawHelp(ctx);
  else if (game.mode === 'map') drawBigMap(ctx, game);
  else if (game.mode === 'pause') drawPause(ctx);
  else if (game.mode === 'complete' || game.mode === 'gameover' || game.mode === 'victory') {
    drawResult(ctx, game);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) updateGame(game, dt, input);
  else game.time += 0; // staged scenes hold still for the camera
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small handle for automated playtests (render-to-text + state peek).
window.__lanternDeep = {
  game,
  text() {
    const run = game.run;
    return JSON.stringify({
      mode: game.mode,
      level: game.levelIndex + 1,
      player: [Math.floor(run.player.x), Math.floor(run.player.y)],
      hasKey: run.hasKey,
      steps: run.steps,
      elapsed: Math.round(run.elapsed),
      oil: Math.round(run.oil),
      hearts: run.hearts,
    });
  },
};
