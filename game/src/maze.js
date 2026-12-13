// Lantern Deep — maze generation and pathfinding.
// Recursive-backtracker carving, then braiding: extra loops are knocked
// through so a wrong turn is a detour you can recover from, not a wall
// you must retrace forever. BFS gives distances, the solution route and
// click-to-walk paths.

import { randInt, shuffle } from './random.js';

export const DIRS = [
  { x: 1, y: 0, name: 'east' },
  { x: -1, y: 0, name: 'west' },
  { x: 0, y: 1, name: 'south' },
  { x: 0, y: -1, name: 'north' },
];

export function key(x, y) { return x + ',' + y; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function isOpen(maze, x, y) { return inBounds(maze, x, y) && maze.grid[y][x] === 0; }

// Carve a maze on a cols x rows cell grid. Cells at odd coordinates are
// rooms; the even coordinates between them are walls that may be opened.
export function generateMaze(rng, cols, rows, loops) {
  const grid = [];
  for (let y = 0; y < rows; y++) grid.push(new Array(cols).fill(1));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = 0;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cur.x + d.x * 2, ny = cur.y + d.y * 2;
      if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === 1) {
        options.push({ nx, ny, wx: cur.x + d.x, wy: cur.y + d.y });
      }
    }
    if (!options.length) { stack.pop(); continue; }
    const next = options[randInt(rng, options.length)];
    grid[next.wy][next.wx] = 0;
    grid[next.ny][next.nx] = 0;
    stack.push({ x: next.nx, y: next.ny });
  }
  const maze = { cols, rows, grid };
  braidLoops(rng, maze, loops);
  return maze;
}

// Knock through walls that join two corridors, creating escape loops.
function braidLoops(rng, maze, loops) {
  const candidates = [];
  for (let y = 1; y < maze.rows - 1; y++) {
    for (let x = 1; x < maze.cols - 1; x++) {
      if (maze.grid[y][x] !== 1) continue;
      const horizontal = isOpen(maze, x - 1, y) && isOpen(maze, x + 1, y);
      const vertical = isOpen(maze, x, y - 1) && isOpen(maze, x, y + 1);
      if (horizontal !== vertical) candidates.push({ x, y });
    }
  }
  shuffle(rng, candidates);
  for (let i = 0; i < Math.min(loops, candidates.length); i++) {
    maze.grid[candidates[i].y][candidates[i].x] = 0;
  }
}

// Breadth-first distances from a cell over open floor. -1 = unreachable.
export function bfsDistances(maze, sx, sy) {
  const dist = [];
  for (let y = 0; y < maze.rows; y++) dist.push(new Array(maze.cols).fill(-1));
  const queue = [{ x: sx, y: sy }];
  dist[sy][sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const d of DIRS) {
      const nx = cur.x + d.x, ny = cur.y + d.y;
      if (isOpen(maze, nx, ny) && dist[ny][nx] === -1) {
        dist[ny][nx] = dist[cur.y][cur.x] + 1;
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return dist;
}

// Shortest open-floor path from start to goal (inclusive), or [].
export function findPath(maze, sx, sy, gx, gy) {
  if (!isOpen(maze, gx, gy)) return [];
  const prev = new Map();
  const seen = new Set([key(sx, sy)]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === gx && cur.y === gy) break;
    for (const d of DIRS) {
      const nx = cur.x + d.x, ny = cur.y + d.y;
      const k = key(nx, ny);
      if (isOpen(maze, nx, ny) && !seen.has(k)) {
        seen.add(k);
        prev.set(k, cur);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  if (!seen.has(key(gx, gy))) return [];
  const path = [];
  let cur = { x: gx, y: gy };
  while (cur) {
    path.push(cur);
    if (cur.x === sx && cur.y === sy) break;
    cur = prev.get(key(cur.x, cur.y));
  }
  return path.reverse();
}

// The open cell farthest (by corridor distance) from a point: where the
// exit gate wants to live, so the run is always a real journey.
export function farthestCell(maze, dist, avoid) {
  let best = { x: 1, y: 1 }, bestD = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (dist[y][x] > bestD && !(avoid && avoid.has(key(x, y)))) {
        bestD = dist[y][x]; best = { x, y };
      }
    }
  }
  return best;
}

// Dead ends: open cells with exactly one open neighbour. Treasure and
// oil hide here, so checking a dead end is a decision, not a punishment.
export function deadEnds(maze) {
  const out = [];
  for (let y = 1; y < maze.rows - 1; y++) {
    for (let x = 1; x < maze.cols - 1; x++) {
      if (!isOpen(maze, x, y)) continue;
      let open = 0;
      for (const d of DIRS) if (isOpen(maze, x + d.x, y + d.y)) open++;
      if (open === 1) out.push({ x, y });
    }
  }
  return out;
}

// Straight-line sight down a corridor (wardens see along rows/columns).
export function hasLineOfSight(maze, ax, ay, bx, by) {
  const x0 = Math.floor(ax), y0 = Math.floor(ay);
  const x1 = Math.floor(bx), y1 = Math.floor(by);
  if (x0 !== x1 && y0 !== y1) return false;
  const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
  let x = x0, y = y0;
  while (x !== x1 || y !== y1) {
    x += dx; y += dy;
    if (!isOpen(maze, x, y)) return false;
  }
  return true;
}

export function openCellCount(maze) {
  let n = 0;
  for (const row of maze.grid) for (const c of row) if (c === 0) n++;
  return n;
}
