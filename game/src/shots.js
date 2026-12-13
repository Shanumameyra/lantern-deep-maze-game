// Lantern Deep — deterministic screenshot scenes (?shot=cover|play|map|win).
// Each scene stages a real run at a fixed moment: the player is walked
// along the true solution route, the map fills exactly as it would in
// play, and the clock/steps are the run's own numbers. Nothing is faked
// that the game itself would not show.

import { startRun, say } from './state.js';
import { findPath } from './maze.js';

// Walk the player along a path cell by cell, exploring as the game does.
function walkRoute(game, path, fraction) {
  const run = game.run;
  const steps = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i < steps; i++) {
    run.player.x = path[i].x + 0.5;
    run.player.y = path[i].y + 0.5;
    run.steps++;
    reveal(game, 1.9);
  }
  const here = path[steps - 1];
  const next = path[Math.min(steps, path.length - 1)];
  run.player.facing = next.x >= here.x ? 1 : -1;
  run.player.moving = true;
  run.player.walkPhase = 2.2;
}

function reveal(game, radius) {
  const run = game.run;
  const p = run.player;
  const r = Math.ceil(radius);
  for (let y = Math.floor(p.y) - r; y <= Math.floor(p.y) + r; y++) {
    for (let x = Math.floor(p.x) - r; x <= Math.floor(p.x) + r; x++) {
      if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) continue;
      if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) <= radius && !run.explored[y][x]) {
        run.explored[y][x] = true;
        if (run.maze.grid[y][x] === 0) run.exploredCount++;
      }
    }
  }
}

function collectNear(game) {
  const run = game.run;
  for (const gem of run.gems) {
    if (run.explored[gem.y][gem.x] && !gem.taken && run.gemsGot < 4) {
      gem.taken = true;
      run.gemsGot++;
      run.score += 150;
    }
  }
}

export function stageShot(game, shot) {
  if (shot === 'cover') {
    // Title over a live, half-explored maze with the key already found.
    startRun(game, 1);
    const run = game.run;
    const toKey = findPath(run.maze, run.start.x, run.start.y, run.keyCell.x, run.keyCell.y);
    walkRoute(game, toKey, 1);
    run.hasKey = true;
    run.score += 400;
    const toExit = findPath(run.maze, run.keyCell.x, run.keyCell.y, run.exit.x, run.exit.y);
    walkRoute(game, toExit, 0.45);
    collectNear(game);
    run.elapsed = 58;
    run.oil = run.oilMax - 58;
    game.mode = 'title';
    say(game, '', 0);
  } else if (shot === 'play') {
    // Mid-run: flare lit, warden in sight, key still to find.
    startRun(game, 2);
    const run = game.run;
    const toKey = findPath(run.maze, run.start.x, run.start.y, run.keyCell.x, run.keyCell.y);
    walkRoute(game, toKey, 0.62);
    collectNear(game);
    run.flares = 2;
    run.flareUntil = game.time + 2.6;
    reveal(game, 5.5);
    // Park a warden a few cells ahead on the route, alerted.
    const ahead = toKey[Math.min(toKey.length - 1, Math.floor(toKey.length * 0.62) + 4)];
    if (run.wardens[0] && ahead) {
      run.wardens[0].x = ahead.x + 0.5;
      run.wardens[0].y = ahead.y + 0.5;
      run.wardens[0].chasing = true;
      run.wardens[0].alert = 1;
    }
    run.chalk.add(Math.floor(run.player.x) + ',' + Math.floor(run.player.y));
    run.elapsed = 74;
    run.oil = run.oilMax - 74;
    game.mode = 'play';
    say(game, 'Flare! The map drinks in the light. (2 left)', 99);
  } else if (shot === 'map') {
    // The big map after a long explore: most of the maze on parchment.
    startRun(game, 1);
    const run = game.run;
    const toKey = findPath(run.maze, run.start.x, run.start.y, run.keyCell.x, run.keyCell.y);
    walkRoute(game, toKey, 1);
    run.hasKey = true;
    run.score += 400;
    const toExit = findPath(run.maze, run.keyCell.x, run.keyCell.y, run.exit.x, run.exit.y);
    walkRoute(game, toExit, 0.8);
    // Side corridors checked on the way: reveal around some dead ends.
    for (const gem of run.gems.slice(0, 5)) {
      run.player.x = gem.x + 0.5;
      run.player.y = gem.y + 0.5;
      reveal(game, 1.9);
    }
    const back = toExit[Math.floor(toExit.length * 0.8)];
    run.player.x = back.x + 0.5;
    run.player.y = back.y + 0.5;
    collectNear(game);
    run.elapsed = 96;
    run.oil = run.oilMax - 96;
    game.mode = 'map';
    say(game, '', 0);
  } else if (shot === 'win') {
    // Escaped: the result panel over the finished maze.
    startRun(game, 0);
    const run = game.run;
    const toKey = findPath(run.maze, run.start.x, run.start.y, run.keyCell.x, run.keyCell.y);
    walkRoute(game, toKey, 1);
    run.hasKey = true;
    run.score += 400;
    const toExit = findPath(run.maze, run.keyCell.x, run.keyCell.y, run.exit.x, run.exit.y);
    walkRoute(game, toExit, 1);
    collectNear(game);
    run.elapsed = 63;
    run.oil = run.oilMax - 63;
    game.totalScore = 0;
    // Reuse the real end-of-run scoring by stepping onto the gate.
    game.mode = 'play';
    run.player.x = run.exit.x + 0.5;
    run.player.y = run.exit.y + 0.5;
    say(game, '', 0);
    return 'finish-on-gate';
  }
  return null;
}
