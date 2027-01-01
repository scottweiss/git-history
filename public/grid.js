// The sheet everything is drawn on, as a grid of points, and what one can do with
// lines and searches on it.

import { clamp, speck } from './numbers.js';

export const WIDE = 2000;
export const HIGH = 1250;
export const CELL = 5;
export const COLS = WIDE / CELL + 1;
export const ROWS = HIGH / CELL + 1;
export const node = (x, y) => clamp(Math.round(y / CELL), 0, ROWS - 1) * COLS + clamp(Math.round(x / CELL), 0, COLS - 1);
export const place = (i) => [(i % COLS) * CELL, Math.floor(i / COLS) * CELL];
export const scaled = (line) => line.map((v) => v * CELL);

// How high the land is between the points of the grid. The sea is below 0.
export function level({ high }, x, y) {
  const [c, r] = [clamp(x / CELL, 0, COLS - 1.001), clamp(y / CELL, 0, ROWS - 1.001)];
  const [u, v, i] = [c % 1, r % 1, Math.floor(r) * COLS + Math.floor(c)];
  return (high[i] * (1 - u) + high[i + 1] * u) * (1 - v) + (high[i + COLS] * (1 - u) + high[i + COLS + 1] * u) * v;
}

export function patches(high) {
  const seen = new Uint8Array(high.length);
  const out = [];
  for (let s = 0; s < high.length; s++) {
    if (seen[s]) continue;
    const land = high[s] > 0;
    const cells = [s];
    let rim = false;
    seen[s] = 1;
    for (let n = 0; n < cells.length; n++) {
      const i = cells[n];
      const [x, y] = [i % COLS, Math.floor(i / COLS)];
      if (!x || !y || x === COLS - 1 || y === ROWS - 1) rim = true;
      for (const [ok, k] of [[x > 0, i - 1], [x < COLS - 1, i + 1], [y > 0, i - COLS], [y < ROWS - 1, i + COLS]]) {
        if (!ok || seen[k] || high[k] > 0 !== land) continue;
        seen[k] = 1;
        cells.push(k);
      }
    }
    out.push({ cells, land, rim });
  }
  return out;
}

// How far each point is from the nearest one that passes, in map units.
export function distance(values, passes) {
  const d = new Float64Array(values.length);
  for (let i = 0; i < d.length; i++) if (!passes(values[i])) d[i] = 1e9;
  const sweep = (n, at, step) => {
    const f = new Float64Array(n);
    const v = new Int32Array(n);
    const z = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) f[i] = d[at + i * step];
    let k = 0;
    [z[0], z[1]] = [-Infinity, Infinity];
    for (let q = 1; q < n; q++) {
      let s;
      do s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      while (s <= z[k] && --k >= 0);
      k++;
      v[k] = q;
      [z[k], z[k + 1]] = [s, Infinity];
    }
    for (let q = 0, i = 0; q < n; q++) {
      while (z[i + 1] < q) i++;
      d[at + q * step] = (q - v[i]) ** 2 + f[v[i]];
    }
  };
  for (let x = 0; x < COLS; x++) sweep(ROWS, x, COLS);
  for (let y = 0; y < ROWS; y++) sweep(COLS, y * COLS, 1);
  const out = new Float32Array(d.length);
  for (let i = 0; i < d.length; i++) out[i] = Math.sqrt(d[i]) * CELL;
  return out;
}

// The lines along which a grid of numbers crosses a level, as flat lists of x
// and y. What is higher lies on their left.
export function contour(f, cols, rows, level) {
  const next = new Map();
  const point = new Map();
  const TURNS = [[], ['LT'], ['TR'], ['LR'], ['RB'], ['LT', 'RB'], ['TB'], ['LB'], ['BL'], ['BT'], ['TR', 'BL'], ['BR'], ['RL'], ['RT'], ['TL'], []];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const n = j * cols + i;
      const [a, b, c, d] = [f[n] - level, f[n + 1] - level, f[n + cols + 1] - level, f[n + cols] - level];
      const turns = TURNS[(a > 0) + 2 * (b > 0) + 4 * (c > 0) + 8 * (d > 0)];
      if (!turns.length) continue;
      const edge = { T: 2 * n, B: 2 * (n + cols), L: 2 * n + 1, R: 2 * (n + 1) + 1 };
      const spot = {
        T: () => [i + a / (a - b), j],
        B: () => [i + d / (d - c), j + 1],
        L: () => [i, j + a / (a - d)],
        R: () => [i + 1, j + b / (b - c)],
      };
      for (const [from, to] of turns) {
        next.set(edge[from], edge[to]);
        for (const e of [from, to]) if (!point.has(edge[e])) point.set(edge[e], spot[e]());
      }
    }
  }
  const ends = new Set(next.values());
  const out = [];
  const follow = (start) => {
    const line = [...point.get(start)];
    let at = start;
    while (next.has(at)) {
      const to = next.get(at);
      next.delete(at);
      line.push(...point.get(to));
      at = to;
    }
    if (line.length > 6) out.push(line);
  };
  for (const start of [...next.keys()]) if (!ends.has(start)) follow(start); // from the rim
  while (next.size) follow(next.keys().next().value);
  return out;
}

const closed = (l) => Math.hypot(l[0] - l[l.length - 2], l[1] - l[l.length - 1]) < 0.01;

export function soften(line, times) {
  const loop = closed(line);
  const n = line.length;
  for (let t = 0; t < times; t++) {
    const old = line;
    line = old.slice();
    for (let i = 0; i < n; i += 2) {
      let [a, b] = [i - 2, i + 2];
      if (a < 0) a = loop ? n - 4 : i;
      if (b >= n) b = loop ? 2 : i;
      if (a === i || b === i) continue;
      line[i] = (old[a] + 2 * old[i] + old[b]) / 4;
      line[i + 1] = (old[a + 1] + 2 * old[i + 1] + old[b + 1]) / 4;
    }
  }
  return line;
}

// Breaks a line into smaller, uneven steps, as a coast has. It looks the same for as
// long as it stays where it is.
export function crinkle(line, much, times) {
  for (let t = 0; t < times; t++) {
    const out = [line[0], line[1]];
    for (let i = 2; i < line.length; i += 2) {
      const [ax, ay, bx, by] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
      const k = (speck(ax + bx, ay + by, 8) - 0.5) * 2 * much * Math.min(1, Math.hypot(bx - ax, by - ay) / 4);
      const long = Math.hypot(bx - ax, by - ay) || 1;
      out.push((ax + bx) / 2 - ((by - ay) / long) * k, (ay + by) / 2 + ((bx - ax) / long) * k, bx, by);
    }
    line = out;
    much /= 2;
  }
  return line;
}

// A line with how far along it each of its points is.
export function measured(line) {
  const far = [0];
  for (let i = 2; i < line.length; i += 2) far.push(far.at(-1) + Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]));
  return { line, far, long: far.at(-1) };
}

// The point so far along it.
export function spot({ line, far }, at) {
  let [low, high] = [0, far.length - 1];
  while (low + 1 < high) {
    const mid = (low + high) >> 1;
    if (far[mid] <= at) low = mid;
    else high = mid;
  }
  const t = clamp((at - far[low]) / (far[high] - far[low] || 1), 0, 1);
  return [line[2 * low] + (line[2 * high] - line[2 * low]) * t, line[2 * low + 1] + (line[2 * high + 1] - line[2 * low + 1]) * t];
}

// A point some way along a line, from 0 to 1.
export function along(line, t) {
  const run = measured(line);
  return spot(run, t * run.long);
}

// Whether a spot lies inside an outline.
export function encloses(line, x, y) {
  let inside = false;
  for (let i = 0, j = line.length - 2; i < line.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [line[i], line[i + 1], line[j], line[j + 1]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

// Gives back what was put in by how much it costs, the cheapest first.
class Heap {
  costs = new Float64Array(4096);
  spots = new Int32Array(4096);
  size = 0;
  push(cost, at) {
    if (this.size === this.costs.length) {
      const { costs, spots } = this;
      this.costs = new Float64Array(2 * this.size);
      this.spots = new Int32Array(2 * this.size);
      this.costs.set(costs);
      this.spots.set(spots);
    }
    const { costs, spots } = this;
    let i = this.size++;
    while (i) {
      const up = (i - 1) >> 1;
      if (costs[up] <= cost) break;
      costs[i] = costs[up];
      spots[i] = spots[up];
      i = up;
    }
    costs[i] = cost;
    spots[i] = at;
  }
  pop() {
    const { costs, spots } = this;
    const top = spots[0];
    const n = --this.size;
    const cost = costs[n];
    const at = spots[n];
    let i = 0;
    for (;;) {
      let kid = 2 * i + 1;
      if (kid >= n) break;
      if (kid + 1 < n && costs[kid + 1] < costs[kid]) kid++;
      if (costs[kid] >= cost) break;
      costs[i] = costs[kid];
      spots[i] = spots[kid];
      i = kid;
    }
    costs[i] = cost;
    spots[i] = at;
    return top;
  }
}

// The cheapest way from everywhere to the nearest start, as the next step. If only the way
// from `goal` matters, it stops there.
export function flood(cols, rows, starts, cost, goal = -1) {
  const best = new Float64Array(cols * rows).fill(Infinity);
  const next = new Int32Array(cols * rows).fill(-1);
  const heap = new Heap();
  for (const s of starts) {
    best[s] = 0;
    heap.push(0, s);
  }
  while (heap.size) {
    const far = heap.costs[0];
    const i = heap.pop();
    if (i === goal) break;
    if (far > best[i]) continue;
    const x = i % cols;
    const y = (i - x) / cols;
    for (let dy = -1; dy <= 1; dy++) {
      if (y + dy < 0 || y + dy >= rows) continue;
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || x + dx < 0 || x + dx >= cols) continue;
        const k = i + dy * cols + dx;
        const to = far + (dx && dy ? 1.414 : 1) * cost[k];
        if (to >= best[k]) continue;
        best[k] = to;
        next[k] = i;
        heap.push(to, k);
      }
    }
  }
  return next;
}
