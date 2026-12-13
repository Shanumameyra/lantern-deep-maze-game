// Lantern Deep — deterministic seeded randomness (mulberry32).
// Same seed, same maze: screenshots and replays are reproducible.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randInt(rng, n) {
  return Math.floor(rng() * n);
}

export function pick(rng, arr) {
  return arr[randInt(rng, arr.length)];
}

export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
  return arr;
}

export function seedFromQuery() {
  const q = new URLSearchParams(location.search);
  const s = Number(q.get('seed'));
  return Number.isFinite(s) && s > 0 ? Math.floor(s) : 20261212;
}
