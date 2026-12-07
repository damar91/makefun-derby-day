// Deterministic seeded RNG (mulberry32) so a seed always replays the same match.
export function createRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, low, high) {
  return low + (high - low) * rng();
}

export function randPick(rng, items) {
  return items[Math.floor(rng() * items.length) % items.length];
}
