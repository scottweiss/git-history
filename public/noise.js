// Chance that always falls the same way, so the same repo gives the same map.

export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}

export function dice(seed) {
  let s = typeof seed === 'string' ? hash(seed) : seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

// Smooth noise from -1 to 1, and layers of it.
export function noise(seed) {
  const s = typeof seed === 'string' ? hash(seed) : seed >>> 0;
  const at = (i, j) => {
    let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ s;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 2 ** 31 - 1;
  };
  const one = (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    let [u, v] = [x - i, y - j];
    u = u * u * u * (u * (u * 6 - 15) + 10);
    v = v * v * v * (v * (v * 6 - 15) + 10);
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
    const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
    return top + (low - top) * v;
  };
  return (x, y, layers = 1) => {
    let [sum, k, all] = [0, 1, 0];
    for (let l = 0; l < layers; l++) {
      sum += one(x + l * 17.3, y - l * 9.1) * k;
      all += k;
      k *= 0.5;
      x *= 2;
      y *= 2;
    }
    return sum / all;
  };
}
