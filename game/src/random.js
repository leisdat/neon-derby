// Seedable mulberry32 generator: identical seeds stage identical screenshot scenes.
export function createRandom(seed) {
  let state = (seed ^ 0x9e3779b9) | 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function clamp(value, lo, hi) { return value < lo ? lo : value > hi ? hi : value; }
export function distance(ax, ay, bx, by) { const dx = ax - bx; const dy = ay - by; return Math.hypot(dx, dy); }
export function length(x, y) { return Math.hypot(x, y) || 1; }
