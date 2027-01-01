// A few small things that nearly every drawing needs.

export const TAU = 2 * Math.PI;
export const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
export const mix = (a, b, t) => a + (b - a) * t;

// From 0 to 1 with a soft start and a soft end.
export const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));

// A number from 0 to 1 that belongs to a spot on the map. Spots that are closer to
// each other than one of so many parts of a unit share it.
export function speck(x, y, parts = 512) {
  let h = Math.imul(Math.round(x * parts), 374761393) ^ Math.imul(Math.round(y * parts), 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}
