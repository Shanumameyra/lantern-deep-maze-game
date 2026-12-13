// Lantern Deep — game state and rules.
// A run: find the brass key, keep the lantern fed, dodge the wardens,
// and leave through the glowing gate. The map fills in as you walk;
// oil and hearts make every wrong turn cost something real.

import { LEVELS, TUNING } from './config.js';
import { makeRng, shuffle } from './random.js';
import {
  generateMaze, bfsDistances, findPath, farthestCell, deadEnds,
  hasLineOfSight, isOpen, key, openCellCount,
} from './maze.js';
import { sfx } from './audio.js';

export function createGame(seed) {
  return {
    seed,
    mode: 'title', // title | play | pause | help | map | complete | gameover | victory
    levelIndex: 0,
    totalScore: 0,
    totalTime: 0,
    totalSteps: 0,
    message: '',
    messageUntil: 0,
    run: null,
    lastResult: null,
    shake: 0,
    flash: 0,
    time: 0,
  };
}

export function startRun(game, levelIndex) {
  const level = LEVELS[Math.min(levelIndex, LEVELS.length - 1)];
  const rng = makeRng(game.seed + levelIndex * 7919);
  const maze = generateMaze(rng, level.cols, level.rows, level.loops);
  const start = { x: 1, y: 1 };
  const distFromStart = bfsDistances(maze, start.x, start.y);
  const exit = farthestCell(maze, distFromStart, null);
  const solution = findPath(maze, start.x, start.y, exit.x, exit.y);
  const solutionSet = new Set(solution.map((c) => key(c.x, c.y)));

  // The key hides far from both start and exit, ideally in a dead end,
  // so the route bends: start -> key -> gate is longer than start -> gate.
  const distFromExit = bfsDistances(maze, exit.x, exit.y);
  const ends = shuffle(rng, deadEnds(maze).filter(
    (c) => distFromStart[c.y][c.x] > 8 && distFromExit[c.y][c.x] > 8));
  let keyCell = ends[0];
  if (!keyCell) {
    let bestScore = -1;
    for (let y = 1; y < maze.rows - 1; y++) for (let x = 1; x < maze.cols - 1; x++) {
      if (!isOpen(maze, x, y)) continue;
      const s = Math.min(distFromStart[y][x], distFromExit[y][x]);
      if (s > bestScore) { bestScore = s; keyCell = { x, y }; }
    }
  }

  // Gems and oil reward checking dead ends and side corridors.
  const taken = new Set([key(start.x, start.y), key(exit.x, exit.y), key(keyCell.x, keyCell.y)]);
  const spots = shuffle(rng, deadEnds(maze).filter((c) => !taken.has(key(c.x, c.y))));
  const gems = [];
  for (const c of spots) {
    if (gems.length >= level.gems) break;
    gems.push({ x: c.x, y: c.y, taken: false });
    taken.add(key(c.x, c.y));
  }
  if (gems.length < level.gems) {
    const rest = [];
    for (let y = 1; y < maze.rows - 1; y++) for (let x = 1; x < maze.cols - 1; x++) {
      if (isOpen(maze, x, y) && !taken.has(key(x, y)) && distFromStart[y][x] > 6) rest.push({ x, y });
    }
    shuffle(rng, rest);
    for (const c of rest) {
      if (gems.length >= level.gems) break;
      gems.push({ x: c.x, y: c.y, taken: false });
      taken.add(key(c.x, c.y));
    }
  }
  const oils = [];
  const oilPool = shuffle(rng, deadEnds(maze).filter(
    (c) => !taken.has(key(c.x, c.y)) && distFromStart[c.y][c.x] > 10));
  for (const c of oilPool) {
    if (oils.length >= 3) break;
    oils.push({ x: c.x, y: c.y, taken: false });
    taken.add(key(c.x, c.y));
  }
  if (oils.length < 3) {
    const rest = [];
    for (let y = 1; y < maze.rows - 1; y++) for (let x = 1; x < maze.cols - 1; x++) {
      if (isOpen(maze, x, y) && !taken.has(key(x, y)) && distFromStart[y][x] > 12) rest.push({ x, y });
    }
    shuffle(rng, rest);
    for (const c of rest) {
      if (oils.length >= 3) break;
      oils.push({ x: c.x, y: c.y, taken: false });
      taken.add(key(c.x, c.y));
    }
  }

  // Wardens patrol the solution route and its junctions.
  const wardens = [];
  const patrolPool = solution.filter((c, i) => i > 6 && i < solution.length - 4);
  shuffle(rng, patrolPool);
  for (let i = 0; i < level.wardens && patrolPool.length; i++) {
    const home = patrolPool[Math.floor((i + 0.5) * patrolPool.length / level.wardens)] || patrolPool[0];
    wardens.push({
      x: home.x + 0.5, y: home.y + 0.5, home,
      path: [], pathIndex: 0, wait: i * 0.7, chasing: false,
      alert: 0, phase: rng() * Math.PI * 2,
    });
  }

  const explored = [];
  for (let y = 0; y < maze.rows; y++) explored.push(new Array(maze.cols).fill(false));

  game.levelIndex = levelIndex;
  game.run = {
    level, maze, start, exit, keyCell, solution, solutionSet,
    gems, oils, wardens, explored,
    exploredCount: 0, openCount: openCellCount(maze),
    player: {
      x: start.x + 0.5, y: start.y + 0.5,
      vx: 0, vy: 0, facing: 1, walkPhase: 0, moving: false,
      path: [], pathIndex: 0, hurtUntil: 0,
    },
    hearts: TUNING.startHearts,
    flares: TUNING.startFlares,
    flareUntil: 0,
    hasKey: false,
    gemsGot: 0,
    oil: level.oil,
    oilMax: level.oil,
    elapsed: 0,
    steps: 0,
    lastCell: key(start.x, start.y),
    chalk: new Set(),
    score: 0,
    finished: false,
    rng,
  };
  exploreAround(game, TUNING.exploreRadius + 0.6);
  say(game, 'Find the brass key, then reach the glowing gate.', 4.5);
  return game.run;
}

export function say(game, text, seconds) {
  game.message = text;
  game.messageUntil = game.time + (seconds || 3);
}

export function exploredPct(run) {
  return Math.round(100 * run.exploredCount / Math.max(1, run.openCount));
}

export function lightRadius(run, now) {
  const frac = Math.max(0, run.oil / run.oilMax);
  let r = TUNING.lightRadiusLow + (TUNING.lightRadius - TUNING.lightRadiusLow) * Math.min(1, frac * 1.6);
  if (now < run.flareUntil) r = Math.max(r, TUNING.flareRadius);
  return r;
}

function exploreAround(game, radius) {
  const run = game.run;
  const p = run.player;
  const r = Math.ceil(radius);
  const cx = Math.floor(p.x), cy = Math.floor(p.y);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) continue;
      const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
      if (d <= radius && !run.explored[y][x]) {
        run.explored[y][x] = true;
        if (run.maze.grid[y][x] === 0) run.exploredCount++;
      }
    }
  }
}

// Circle-vs-walls movement: try each axis, slide along the other.
function moveActor(maze, actor, dx, dy, radius) {
  const tryMove = (nx, ny) => {
    const corners = [
      [nx - radius, ny - radius], [nx + radius, ny - radius],
      [nx - radius, ny + radius], [nx + radius, ny + radius],
    ];
    for (const [cx, cy] of corners) {
      if (!isOpen(maze, Math.floor(cx), Math.floor(cy))) return false;
    }
    actor.x = nx; actor.y = ny;
    return true;
  };
  const movedX = dx !== 0 && tryMove(actor.x + dx, actor.y);
  const movedY = dy !== 0 && tryMove(actor.x, actor.y + dy);
  return movedX || movedY;
}

export function updateGame(game, dt, input) {
  game.time += dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 2.2);
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt * 1.8);
  if (game.mode !== 'play' || !game.run || game.run.finished) return;
  const run = game.run;
  const p = run.player;
  run.elapsed += dt;

  // --- oil: the lantern is the clock that bites ---
  run.oil -= dt;
  if (run.oil <= 20 && run.oil + dt > 20) { say(game, 'Your lantern is guttering — find oil!', 3.5); sfx.alarm(); }
  if (run.oil <= 0) {
    run.oil = 0;
    return endRun(game, false, 'The lantern went out in the dark.');
  }

  // --- player movement (keys override click-to-walk) ---
  let mx = input.x, my = input.y;
  if (mx !== 0 || my !== 0) p.path = [];
  if ((mx === 0 && my === 0) && p.path.length) {
    const target = p.path[p.pathIndex];
    if (target) {
      const tx = target.x + 0.5 - p.x, ty = target.y + 0.5 - p.y;
      const d = Math.hypot(tx, ty);
      if (d < 0.09) {
        p.pathIndex++;
        if (p.pathIndex >= p.path.length) p.path = [];
      } else { mx = tx / d; my = ty / d; }
    }
  }
  const len = Math.hypot(mx, my);
  p.moving = len > 0.01;
  if (p.moving) {
    const speed = input.dash ? TUNING.dashSpeed : TUNING.playerSpeed;
    const dx = (mx / len) * speed * dt;
    const dy = (my / len) * speed * dt;
    const beforeX = p.x, beforeY = p.y;
    const moved = moveActor(run.maze, p, dx, dy, TUNING.playerRadius);
    if (!moved && (input.x !== 0 || input.y !== 0)) sfx.bump();
    if (Math.abs(p.x - beforeX) > 0.001) p.facing = p.x > beforeX ? 1 : -1;
    p.walkPhase += dt * (input.dash ? 13 : 9);
    if (Math.floor(p.walkPhase * 2) !== Math.floor((p.walkPhase - dt * 9) * 2)) sfx.step();
  }

  // --- steps are counted cell by cell ---
  const cellKey = key(Math.floor(p.x), Math.floor(p.y));
  if (cellKey !== run.lastCell) {
    run.lastCell = cellKey;
    run.steps++;
  }
  exploreAround(game, game.time < run.flareUntil ? TUNING.flareRadius : TUNING.exploreRadius);

  // --- pickups ---
  const pcx = Math.floor(p.x), pcy = Math.floor(p.y);
  for (const gem of run.gems) {
    if (!gem.taken && gem.x === pcx && gem.y === pcy) {
      gem.taken = true; run.gemsGot++;
      run.score += TUNING.scoreGem;
      say(game, 'Gem +' + TUNING.scoreGem + '  (' + run.gemsGot + '/' + run.gems.length + ')', 2);
      sfx.gem();
    }
  }
  for (const oil of run.oils) {
    if (!oil.taken && oil.x === pcx && oil.y === pcy) {
      oil.taken = true;
      run.oil = Math.min(run.oilMax, run.oil + 45);
      say(game, 'Lantern oil +45s', 2.2);
      sfx.oil();
    }
  }
  if (!run.hasKey && run.keyCell.x === pcx && run.keyCell.y === pcy) {
    run.hasKey = true;
    run.score += TUNING.scoreKey;
    say(game, 'Brass key! The gate will open now — follow the green beacon.', 4);
    sfx.key();
  }

  // --- the gate ---
  if (run.exit.x === pcx && run.exit.y === pcy) {
    if (run.hasKey) return endRun(game, true, 'You escaped ' + run.level.name + '!');
    if (!run.lockedWarned || game.time - run.lockedWarned > 2.5) {
      run.lockedWarned = game.time;
      say(game, 'Locked. The brass key is still somewhere in the dark.', 3);
      sfx.locked();
    }
  }

  updateWardens(game, dt);
}

function updateWardens(game, dt) {
  const run = game.run;
  const p = run.player;
  for (const w of run.wardens) {
    const dist = Math.hypot(p.x - w.x, p.y - w.y);
    const sees = dist < TUNING.wardenSight &&
      hasLineOfSight(run.maze, w.x, w.y, p.x, p.y);
    if (sees && !w.chasing) { w.chasing = true; w.alert = 1; sfx.alarm(); }
    if (!sees && dist > TUNING.wardenSight + 2.5) w.chasing = false;
    w.alert = Math.max(0, w.alert - dt * 0.7);

    if (w.wait > 0) { w.wait -= dt; continue; }

    // Choose a destination: the player when chasing, else a patrol point
    // on the solution route (re-pathed so wardens never clip walls).
    if (!w.path.length || w.pathIndex >= w.path.length || (w.chasing && w.repath <= 0)) {
      const goal = w.chasing
        ? { x: Math.floor(p.x), y: Math.floor(p.y) }
        : run.solution[Math.floor(run.rng() * run.solution.length)];
      w.path = findPath(run.maze, Math.floor(w.x), Math.floor(w.y), goal.x, goal.y);
      w.pathIndex = 1;
      w.repath = 0.6;
      if (!w.chasing) w.wait = 0.4 + run.rng() * 0.9;
    }
    w.repath = (w.repath || 0) - dt;
    const target = w.path[w.pathIndex];
    if (target) {
      const tx = target.x + 0.5 - w.x, ty = target.y + 0.5 - w.y;
      const d = Math.hypot(tx, ty);
      const speed = w.chasing ? TUNING.wardenChaseSpeed : TUNING.wardenSpeed;
      if (d < 0.08) w.pathIndex++;
      else moveActor(run.maze, w, (tx / d) * speed * dt, (ty / d) * speed * dt, 0.3);
    }

    // --- caught: lose a heart, lantern spills oil, warden is banished
    // back to its patrol home so you can recover where you stand ---
    if (dist < 0.52 && game.time > p.hurtUntil) {
      run.hearts--;
      run.oil = Math.max(1, run.oil - 18);
      p.hurtUntil = game.time + 2.5;
      game.shake = 1;
      game.flash = 1;
      sfx.hurt();
      if (run.hearts <= 0) return endRun(game, false, 'The wardens snuffed your lantern.');
      say(game, 'Caught! A heart and 18s of oil lost — run!', 3.5);
      w.x = w.home.x + 0.5; w.y = w.home.y + 0.5;
      w.chasing = false; w.path = []; w.wait = 1.6;
    }
  }
}

function endRun(game, won, reason) {
  const run = game.run;
  run.finished = true;
  const parBonus = won ? Math.max(0, Math.round(run.level.par - run.elapsed)) * TUNING.scoreParBonusPerSec : 0;
  const exploreBonus = exploredPct(run) * TUNING.scoreExplorePerPct;
  const escapeBonus = won ? TUNING.scoreEscape : 0;
  const runScore = run.score + parBonus + exploreBonus + escapeBonus;
  game.lastResult = {
    won, reason,
    levelName: run.level.name,
    levelIndex: game.levelIndex,
    time: run.elapsed,
    par: run.level.par,
    steps: run.steps,
    solutionSteps: run.solution.length,
    gems: run.gemsGot, gemsTotal: run.gems.length,
    explored: exploredPct(run),
    heartsLeft: run.hearts,
    oilLeft: Math.max(0, Math.round(run.oil)),
    pickupScore: run.score,
    parBonus, exploreBonus, escapeBonus, runScore,
    isFinal: game.levelIndex >= LEVELS.length - 1,
  };
  if (won) {
    game.totalScore += runScore;
    game.totalTime += run.elapsed;
    game.totalSteps += run.steps;
    sfx.unlock(); sfx.win();
    game.mode = game.lastResult.isFinal ? 'victory' : 'complete';
  } else {
    sfx.lose();
    game.mode = 'gameover';
  }
}

export function useFlare(game) {
  const run = game.run;
  if (!run || game.mode !== 'play' || run.flares <= 0) return;
  run.flares--;
  run.flareUntil = game.time + TUNING.flareTime;
  exploreAround(game, TUNING.flareRadius);
  say(game, 'Flare! The map drinks in the light. (' + run.flares + ' left)', 2.4);
  sfx.flare();
}

export function dropChalk(game) {
  const run = game.run;
  if (!run || game.mode !== 'play') return;
  const k = key(Math.floor(run.player.x), Math.floor(run.player.y));
  if (run.chalk.has(k)) run.chalk.delete(k); else run.chalk.add(k);
  sfx.chalk();
}

export function clickToWalk(game, cellX, cellY) {
  const run = game.run;
  if (!run || game.mode !== 'play') return false;
  if (!isOpen(run.maze, cellX, cellY)) return false;
  // You can only walk to somewhere your map knows: exploration matters.
  if (!run.explored[cellY][cellX]) {
    say(game, 'That corridor is still unmapped — walk it first.', 2.2);
    return false;
  }
  const p = run.player;
  const path = findPath(run.maze, Math.floor(p.x), Math.floor(p.y), cellX, cellY);
  if (path.length > 1) {
    p.path = path;
    p.pathIndex = 1;
    return true;
  }
  return false;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
