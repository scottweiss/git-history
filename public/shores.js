// Where the land meets the sea: the coast, its cliffs and the waves along it.

import { AFIELD, YARD } from './beasts.js';
import { dyed, stand, warmth } from './folk.js';
import { HIGH, WIDE, node } from './grid.js';
import { noise } from './noise.js';
import { TAU, clamp, mix } from './numbers.js';
import { channels, flick, lash, rough, speck, swell, trace, white } from './pen.js';
import { along, bend, boat, collar, contour, gull, ink, lull, perch, put, sailor, soft, solid, spar } from './seas.js';

const CLOSE = 1.7; // from here on the shore is more than one line
const AWAY = 14; // how far beyond the picture a coast is still followed, in map units
const BLOCK = 24; // points of a coast that are looked at together
const LOW = 0.3; // a shore that is not higher than this has no cliff
const GRID = 4; // of the tables of how far the shore is, in map units
const [ACROSS, DOWN] = [WIDE / GRID + 1, Math.ceil(HIGH / GRID) + 1];
const BESIDE = 5; // how far a boat or a jetty at the foot of a cliff reaches, in map units
const FARTHEST = 34; // how far out the water is lined, in map units
const OFF = 12; // no rock stands farther from its shore than this
const TINT = 9; // how far inland the land is tinted. The coast may be this near to a piece that seems all land
const RING = 8; // a ring of waves with fewer cells across is left out, so one has to see this far
const NEAR = 110; // and how far these lines follow every rock, in pixels
const SURE = 3.6; // farther than this from a shore, the nearest known spot is land if this one is

const ease = (v, from, to) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const hard = noise('shores');

// From afar a shore is only a line, and also while the past goes by.
const plain = (eye) => !eye.box || eye.dim > 1 || eye.zoom < CLOSE;

// What the shores are like is found out once for every land.
const known = new WeakMap();
function survey(world) {
  if (known.has(world)) return known.get(world);
  const mouths = world.rivers.map(({ line }) => line.slice(-2));
  const drops = new Map();
  for (const [x, y, long] of world.cliffs) drops.set(x, (drops.get(x) ?? new Map()).set(y, long));
  let first = 0;
  const shores = world.coast.map((line) => {
    const shore = walk(line, drops, mouths, first, world);
    first += shore.n;
    return shore;
  });
  const all = { shores, inland: null, off: null };
  known.set(world, all);
  return all;
}

// Goes along one closed coast. For each of its points: whether it is rock or a
// beach, how jagged it is there, and how high it stands above the sea.
function walk(line, drops, mouths, first, world) {
  const n = line.length / 2 - 1;
  const at = (i) => ((i % n) + n) % n;
  const every = (f) => Float64Array.from({ length: n + 1 }, (_, i) => f(i % n));
  const [x, y] = [every((i) => line[2 * i]), every((i) => line[2 * i + 1])];
  // Where a river comes out there is neither rock nor cliff.
  const calm = every((i) => mouths.reduce((least, [p, q]) => (Math.abs(x[i] - p) > 8 ? least : Math.min(least, ease(Math.hypot(x[i] - p, y[i] - q), 2.5, 8))), 1));
  const long = every((i) => drops.get(x[i])?.get(y[i]) ?? 0);
  const tall = rise({ n, at, x, y, calm, long });
  const rock = every((i) => Math.max(clamp(0.55 + 1.9 * hard(x[i] / 60, y[i] / 60, 2)) * calm[i], 0.5 * ease(tall[i], 0.5, 3)));
  const jag = every((i) => rock[i] * clamp(0.42 + 1.1 * lull(x[i] / 7, y[i] / 7), 0.28, 0.9));
  // The land is always on the left, so the shore of a lake goes the other way around.
  let round = 0;
  for (let i = 0; i < n; i++) round += x[i] * y[i + 1] - x[i + 1] * y[i];
  const shore = { n, at, x, y, rock, jag, tall, calm, long, first, blocks: blocks(n, x, y), lake: round > 0, foot: footing({ n, at, x, y, tall, first }) };
  shore.faces = faces(shore);
  const [rocks, arches] = strew(shore, world);
  return Object.assign(shore, { rocks, finds: [...arches, ...settle({ ...shore, rocks }, world)] });
}

// A cliff is as high as the strokes under it are long, and runs out to its sides.
function rise({ n, at, x, y, calm, long }) {
  let tall = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    if (!long[i]) continue;
    for (const way of [-1, 1]) {
      for (let j = i, high = long[i]; high > 0; j += way) {
        tall[at(j)] = Math.max(tall[at(j)], high);
        high -= 0.1 + 0.8 * Math.hypot(x[at(j + way)] - x[at(j)], y[at(j + way)] - y[at(j)]);
      }
    }
  }
  for (let t = 0; t < 2; t++) {
    const old = tall;
    tall = old.map((v, i) => (old[at(i - 1)] + 2 * old[at(i)] + old[at(i + 1)]) / 4);
  }
  return tall.map((v, i) => v * calm[i]);
}

// Boxes around some points each, to find what is on the picture quickly.
function blocks(n, x, y) {
  const out = [];
  for (let from = 0; from < n; from += BLOCK) {
    const to = Math.min(n, from + BLOCK);
    const [a, b] = [x.subarray(from, to + 1), y.subarray(from, to + 1)];
    out.push({ from, to, left: Math.min(...a), top: Math.min(...b), right: Math.max(...a), low: Math.max(...b) });
  }
  return out;
}

// The foot of the cliffs runs smoother than their edge.
function footing({ n, at, x, y, tall, first }) {
  const [u, v] = [x.slice(), y.map((w, i) => w + tall[i])];
  for (let t = 0; t < 3; t++) {
    const [a, b] = [u.slice(), v.slice()];
    for (let i = 0; i < n; i++) {
      const [p, q] = [at(i - 1), at(i + 1)];
      const even = Math.min(1, tall[i] / 2) / 2;
      u[i] = mix(a[i], (a[p] + a[q]) / 2, even);
      v[i] = mix(b[i], (b[p] + b[q]) / 2, even);
    }
  }
  [u[n], v[n]] = [u[0], v[0]];
  return { n, x: u, y: v, rock: x.map(() => 0.4), jag: x.map(() => 0.25), first: first + 30000 };
}

// A cliff has faces between its cracks. Those that turn to the right are dark.
function faces(shore) {
  const { n, at, x, y, tall, long, first } = shore;
  const out = [];
  const start = Math.max(0, tall.findIndex((v) => v <= LOW));
  let [from, far] = [-1, 0];
  const end = (to) => {
    const [a, b] = [at(from), at(to)];
    const steep = (y[b] - y[a]) / (Math.hypot(x[b] - x[a], y[b] - y[a]) || 1);
    out.push(new Face(shore, from, to, clamp(0.42 - 0.9 * steep + 0.55 * (speck(first + a, 3) - 0.5))));
    [from, far] = [to, 0];
  };
  for (let i = start; i < start + n; i++) {
    const high = tall[at(i)] > LOW;
    if (from < 0 && high) [from, far] = [i, 0];
    if (from < 0) continue;
    if (i > from) far += Math.hypot(x[at(i)] - x[at(i - 1)], y[at(i)] - y[at(i - 1)]);
    if (!high) {
      end(i);
      from = -1;
    } else if (far > 7 || (far > 1.7 && long[at(i)])) end(i);
  }
  if (from >= 0) end(start + n);
  for (const f of out) f.find = dweller(f);
  return out;
}

// Boulders at the foot of the cliffs, rocks off every hard shore, and now and then
// a stack that the sea has cut off from the land.
function strew(shore, world) {
  const { n, at, x, y, rock, tall, foot, first, lake } = shore;
  const homes = shore.faces.filter((f) => f.find && f.find !== colony);
  const seen = (a, b, w) => homes.some((f) => a + w > f.left && a - w < f.right && b > f.top && b < f.low + 8);
  const wet = (a, b) => a > 40 && b > 40 && a < WIDE - 40 && b < HIGH - 40 && world.high[node(a, b)] < 0;
  const [out, arches] = [[], []];
  for (let i = 0; i < n; i++) {
    const luck = (k) => speck(first + i, k + 7);
    const cliff = tall[i] > 1.2;
    const [dx, dy] = [x[at(i + 3)] - x[at(i - 3)], y[at(i + 3)] - y[at(i - 3)]];
    const long = Math.hypot(dx, dy) || 1;
    const [ox, oy] = [-dy / long, dx / long]; // out to sea
    const drop = (far, w, h) => {
      const [a, b] = [(cliff ? foot : shore).x[i] + ox * far + (luck(1) - 0.5) * 1.4, (cliff ? foot : shore).y[i] + oy * far];
      if (wet(a, b) && wet(a - w, b) && wet(a + w, b) && !(h > 0.9 && seen(a, b, w / 2))) out.push({ x: a, y: b, w, h, seed: first + i, front: h > 2.4 && oy > 0.1 });
    };
    // They lie in heaps, with bare stretches between.
    const heap = lull(x[i] / 7 + 40, y[i] / 7) + 0.9 * (luck(2) - 0.5) - (lake ? 0.25 : 0);
    const wide = 0.4 + (cliff ? 2.2 : 1.9) * luck(4) ** 2;
    if (cliff && heap > 0.16) drop(0.05 + 0.9 * luck(3) ** 2, wide, wide * (0.35 + 0.5 * luck(5)));
    else if (!cliff && rock[i] > 0.35 && heap > 0.42 - 0.4 * rock[i]) drop(0.2 + 4.5 * luck(3) ** 2, wide, wide * (0.25 + 0.5 * luck(5)));
    if (lake) continue;
    // Here and there the sea has left a bridge of rock.
    if (rock[i] > 0.5 && luck(8) < 0.004) {
      const [a, b] = [foot.x[i] + ox * 3.2, foot.y[i] + oy * 3.2 + 1];
      if (wet(a - 4, b) && wet(a + 4, b) && !seen(a, b, 3) && !out.some((r) => r.h > 1 && Math.hypot(r.x - a, r.y - b) < 4.5)) {
        arches.push({ x: a, y: b, r: 4, seed: first + i, draw: arch });
        for (const o of [-1.75, 2]) out.push({ x: a + o, y: b, w: 1.9, h: 3, seed: first + i, part: true });
      }
    }
    if (rock[i] > 0.45 && luck(6) < 0.035) drop((oy > 0.1 ? 2.4 : 1.4) + 3 * luck(3), 1.6 + 1.7 * luck(4), 2.6 + 3.2 * luck(5));
  }
  return [out.sort((a, b) => a.y - b.y), arches];
}

const touches = (b, { left, top, right, low }, far) => b.right > left - far && b.left < right + far && b.low > top - far && b.top < low + far;

function inside({ x, y }, i, { left, top, right, low }, far) {
  const [ax, ay, bx, by] = [x[i], y[i], x[i + 1], y[i + 1]];
  return Math.max(ax, bx) > left - far && Math.min(ax, bx) < right + far && Math.max(ay, by) > top - far && Math.min(ay, by) < low + far;
}

// Calls for every stretch of coast that is on the picture or at most so far from it.
function stretches(world, eye, far, each) {
  for (const shore of survey(world).shores) {
    let from = -1;
    const end = (i) => {
      if (from >= 0) each(shore, from, i);
      from = -1;
    };
    for (const b of shore.blocks) {
      if (!touches(b, eye.box, far)) {
        end(b.from);
        continue;
      }
      for (let i = b.from; i < b.to; i++) {
        if (!inside(shore, i, eye.box, far)) end(i);
        else if (from < 0) from = i;
      }
    }
    end(shore.n);
  }
}

// Breaks the piece between two points of a coast into steps too small to see: rock
// with corners along its joints, a beach in soft bends. A closer look only adds
// to what was there. Calls `add` with each new spot.
function finer(shore, i, small, add) {
  const { n, x, y, rock, jag, first } = shore;
  const [z, b, c] = [(i + n - 1) % n, i + 1, (i + 2) % n];
  const r = (rock[i] + rock[b]) / 2;
  const much = (jag[i] + jag[b]) / 2;
  const round = (1 - 0.75 * r) / 8;
  const id = first + i;
  const turn = 0.35 + 0.5 * r;
  const [ux, uy, vx, vy] = [Math.cos(turn), Math.sin(turn), Math.cos(turn + 1.4), Math.sin(turn + 1.4)];
  const cross = ux * vy - uy * vx;
  const split = (ax, ay, sx, sy, bx, by, tx, ty, node) => {
    const [dx, dy] = [bx - ax, by - ay];
    const long = Math.sqrt(dx * dx + dy * dy);
    if (long <= small || node > 255) {
      add(bx, by);
      return;
    }
    let [mx, my] = [(ax + bx) / 2 + (sx - tx) * round, (ay + by) / 2 + (sy - ty) * round];
    if (much > 0.02) {
      const luck = speck(id, node);
      const k = much * (0.25 + 0.75 * luck) * (speck(node, id) < 0.5 ? -0.5 : 0.5) * Math.min(1, long / small - 1);
      const [p, q] = [((dx * vy - dy * vx) / cross) * k, ((ux * dy - uy * dx) / cross) * k];
      mx += p * ux - q * vx - dy * k * 0.16;
      my += p * uy - q * vy + dx * k * 0.16;
    }
    const [hx, hy] = [0.75 * dx - (sx + tx) / 8, 0.75 * dy - (sy + ty) / 8];
    split(ax, ay, sx / 2, sy / 2, mx, my, hx, hy, node * 2);
    split(mx, my, hx, hy, bx, by, tx / 2, ty / 2, node * 2 + 1);
  };
  split(x[i], y[i], (x[b] - x[z]) / 2, (y[b] - y[z]) / 2, x[b], y[b], (x[c] - x[i]) / 2, (y[c] - y[i]) / 2, 1);
}

// The coast as one closed path, to fill and to clip with. It does not go far outside
// the picture: what is beyond runs along a fence around it, and only where it must.
export function coast(world, eye) {
  const path = new Path2D();
  const { box, px } = eye;
  if (!box) {
    for (const line of world.coast) {
      trace(path, line);
      path.closePath();
    }
    return path;
  }
  const [left, top, right, low] = [box.left - AWAY, box.top - AWAY, box.right + AWAY, box.low + AWAY];
  // Follows one closed line. Of the points that only slide along the fence none but the
  // last is needed, so each one waits for the next.
  const follow = (go) => {
    let [last, next] = [null, null];
    const set = () => {
      path[last ? 'lineTo' : 'moveTo'](...next);
      last = next;
    };
    go((a, b) => {
      const [x, y] = [clamp(a, left, right), clamp(b, top, low)];
      if (next) {
        if (x === next[0] && y === next[1]) return;
        const slides = last && ((x === next[0] && x === last[0] && (x === left || x === right)) || (y === next[1] && y === last[1] && (y === top || y === low)));
        if (!slides) set();
      }
      next = [x, y];
    });
    set();
    path.closePath();
  };
  if (plain(eye)) {
    for (const line of world.coast) follow((add) => { for (let i = 0; i < line.length; i += 2) add(line[i], line[i + 1]); });
    return path;
  }
  for (const shore of survey(world).shores) {
    const { x, y } = shore;
    follow((add) => {
      add(x[0], y[0]);
      for (const b of shore.blocks) {
        if (!touches(b, box, AWAY)) {
          add(x[b.to], y[b.to]);
          continue;
        }
        for (let i = b.from; i < b.to; i++) {
          if (inside(shore, i, box, 1.5)) finer(shore, i, 3 * px, add);
          else add(x[i + 1], y[i + 1]);
        }
      }
    });
  }
  return path;
}

// The outline of the land. The pen leans on it where the shore turns from the
// light, and hardly touches the paper along a beach.
// Who is there is added to `later`, if there is one.
export function coastline(ctx, world, shape, pal, eye, later) {
  const { zoom, px, pen } = eye;
  ctx.strokeStyle = ctx.fillStyle = pal.ink;
  if (plain(eye)) {
    ctx.lineWidth = 1.25 * pen;
    ctx.stroke(shape);
    return;
  }
  const live = ease(zoom, CLOSE, 7);
  const again = [];
  ctx.beginPath();
  stretches(world, eye, 1.5, (shore, from, to) => {
    const { x, y, rock } = shore;
    const line = [x[from], y[from]];
    const hold = [rock[from]];
    for (let i = from; i < to; i++) {
      finer(shore, i, 3 * px, (a, b) => {
        line.push(a, b);
        hold.push(rock[i]);
      });
    }
    const many = hold.length;
    const [back, beside] = [[], []];
    for (let i = 0; i < many; i++) {
      const [a, b] = [Math.max(0, i - 1), Math.min(many - 1, i + 1)];
      const [dx, dy] = [line[2 * b] - line[2 * a], line[2 * b + 1] - line[2 * a + 1]];
      const long = Math.sqrt(dx * dx + dy * dy) || 1;
      const [u, v] = [line[2 * i], line[2 * i + 1]];
      const dark = (0.8 * dx - 0.6 * dy) / long;
      const lean = lull(u / 2.3, v / 2.3) * 0.22 + lull(u / 0.5, v / 0.5) * 0.12;
      const w = 0.625 * pen * (1 + live * (mix(0.5, 0.98, hold[i]) + 0.32 * dark + lean - 1));
      const [ox, oy] = [(dy / long) * w, (dx / long) * w];
      ctx[i ? 'lineTo' : 'moveTo'](u - ox, v + oy);
      back.push(u + ox, v - oy);
      beside.push(u + (dy / long) * 2.7 * px, v - (dx / long) * 2.7 * px);
    }
    again.push(beside);
    for (let i = back.length - 2; i >= 0; i -= 2) ctx.lineTo(back[i], back[i + 1]);
    ctx.closePath();
  });
  // Here and there the pen has gone over it twice.
  for (const line of again) ribbon(ctx, line, (u, v) => 0.3 * px * live * clamp(5 * lull(u / 2.7 + 30, v / 2.7) - 0.5), 0.04 * px);
  ctx.fill();
  brink(ctx, world, pal, eye);
  for (const { rocks, finds } of survey(world).shores) {
    for (const r of rocks) if (r.front) crag(ctx, r, pal, eye);
    for (const f of finds) {
      if (!eye.near(f.x, f.y, f.r * 1.6 + 2)) continue;
      if (later && KEEPS.has(f.draw)) later.push(() => f.draw(ctx, f, pal, eye));
      else f.draw(ctx, f, pal, eye);
    }
  }
}

// What there is along the edge of the land: grass that hangs over it where it is
// steep, and sand where it is a beach.
function brink(ctx, world, pal, eye) {
  const near = eye.see(1, 4, 9);
  if (!near) return;
  const { px, k } = eye;
  const [grass, grains] = [[], []];
  stretches(world, eye, 3, ({ x, y, rock, tall, first }, from, to) => {
    for (let i = from; i < to; i++) {
      const [dx, dy] = [x[i + 1] - x[i], y[i + 1] - y[i]];
      const long = Math.hypot(dx, dy) || 1;
      const id = first + i;
      if (tall[i] <= LOW && rock[i] < 0.36) {
        const many = long * k * k * 0.036 * (1 - rock[i] / 0.36);
        for (let j = 0; j < many; j++) {
          const [u, v] = [speck(id, j), speck(j, id) ** 2];
          const off = (speck(id + 0.5, j) < 0.66 ? -2.6 : 1.6) * v;
          const r = px * (0.3 + 0.4 * speck(j, id + 0.5)) * Math.min(1, many - j);
          grains.push(x[i] + dx * u - (dy / long) * off, y[i] + dy * u + (dx / long) * off, r);
        }
      } else if (tall[i] > LOW || rock[i] > 0.6) {
        const many = (long * k) / 11;
        for (let j = 0; j < many; j++) {
          const u = speck(id, j + 50);
          const [a, b] = [x[i] + dx * u, y[i] + dy * u];
          if (lull(a / 1.9 + 20, b / 1.9) > 0.02) grass.push(a, b, speck(j + 50, id), Math.min(1, many - j));
        }
      }
    }
  });
  ink(ctx, pal.soft, 0.8 * near, () => { for (let j = 0; j < grains.length; j += 3) ctx.rect(grains[j] - grains[j + 2], grains[j + 1] - grains[j + 2], 2 * grains[j + 2], 2 * grains[j + 2]); });
  ink(ctx, pal.ink, 0.9 * near, () => {
    for (let j = 0; j < grass.length; j += 4) {
      const [a, b, luck, grown] = [grass[j], grass[j + 1], grass[j + 2], grass[j + 3]];
      const h = Math.min(0.34, 9 * px) * grown;
      for (const o of [-1, 0, 1]) flick(ctx, a + o * 1.2 * px, b, a + (o * 0.35 + 0.4 * (luck - 0.5)) * h, b - h * (0.6 + 0.5 * luck - 0.2 * Math.abs(o)), 0.8 * px, 0.12 * o);
      if (luck > 0.45) for (const o of [-0.6, 0.6]) flick(ctx, a + o * 2 * px, b, a + o * 2.6 * px, b + h * (0.4 + 0.5 * luck), 0.7 * px, -0.1 * o);
    }
  });
}

// For each point of a grid the distance to the nearest of some spots, found by
// asking the neighbors for theirs, from both ends.
function distances(cols, rows, mark) {
  const [sx, sy] = [new Float32Array(cols * rows).fill(1e6), new Float32Array(cols * rows).fill(1e6)];
  const far = new Float32Array(cols * rows).fill(1e12);
  const tell = (n, i, j, x, y) => {
    const d = (x - i) ** 2 + (y - j) ** 2;
    if (d >= far[n]) return;
    far[n] = d;
    sx[n] = x;
    sy[n] = y;
  };
  mark((x, y) => {
    const [a, b] = [Math.floor(x), Math.floor(y)];
    if (a < 0 || b < 0 || a >= cols - 1 || b >= rows - 1) return;
    const n = b * cols + a;
    tell(n, a, b, x, y);
    tell(n + 1, a + 1, b, x, y);
    tell(n + cols, a, b + 1, x, y);
    tell(n + cols + 1, a + 1, b + 1, x, y);
  });
  for (const way of [1, -1]) {
    for (let r = 0; r < rows; r++) {
      const j = way > 0 ? r : rows - 1 - r;
      const row = j * cols;
      if (r) {
        const other = row - way * cols;
        for (let i = 0; i < cols; i++) {
          tell(row + i, i, j, sx[other + i], sy[other + i]);
          if (i) tell(row + i, i, j, sx[other + i - 1], sy[other + i - 1]);
          if (i < cols - 1) tell(row + i, i, j, sx[other + i + 1], sy[other + i + 1]);
        }
      }
      for (let i = 1; i < cols; i++) tell(row + i, i, j, sx[row + i - 1], sy[row + i - 1]);
      for (let i = cols - 2; i >= 0; i--) tell(row + i, i, j, sx[row + i + 1], sy[row + i + 1]);
    }
  }
  for (let n = 0; n < far.length; n++) far[n] = Math.sqrt(far[n]);
  return far;
}

// The same for the whole map, once: from the edge of the land, or from the water
// at the foot of its cliffs.
function table(world, wet = false) {
  return distances(ACROSS, DOWN, (spot) => {
    for (const shore of survey(world).shores) {
      const { x, y } = wet ? shore.foot : shore;
      for (let i = 0; i < shore.n; i++) spot(x[i] / GRID, y[i] / GRID);
    }
  }).map((v) => v * GRID);
}

// Reads such a table at the points of a finer grid, in smooth curves.
function read(grid, { x, y, step, cols, rows }) {
  const curve = (t) => [(((2 - t) * t - 1) * t) / 2, ((3 * t - 5) * t * t + 2) / 2, (((4 - 3 * t) * t + 1) * t) / 2, ((t - 1) * t * t) / 2];
  const places = (many, from, most) => Array.from({ length: many }, (_, i) => {
    const at = (from + i * step) / GRID;
    const a = Math.floor(at);
    return [[-1, 0, 1, 2].map((o) => clamp(a + o, 0, most - 1)), curve(at - a)];
  });
  const over = places(cols, x, ACROSS);
  const out = new Float32Array(cols * rows);
  const half = new Map();
  const row = (j) => {
    if (!half.has(j)) half.set(j, Float32Array.from(over, ([[a, b, c, d], [p, q, r, s]]) => grid[j * ACROSS + a] * p + grid[j * ACROSS + b] * q + grid[j * ACROSS + c] * r + grid[j * ACROSS + d] * s));
    return half.get(j);
  };
  places(rows, y, DOWN).forEach(([at, [p, q, r, s]], j) => {
    const [a, b, c, d] = at.map(row);
    for (let i = 0, n = j * cols; i < cols; i++, n++) out[n] = a[i] * p + b[i] * q + c[i] * r + d[i] * s;
  });
  return out;
}

// Colored by hand as old maps are, darkest at the shore.
export function rim(ctx, world, shape, pal, eye) {
  const near = plain(eye) ? 0 : ease(eye.zoom, CLOSE, 2);
  ctx.save();
  ctx.clip(shape, 'evenodd');
  if (near < 1) {
    ctx.strokeStyle = pal.soft;
    for (const [w, a] of [[22, 0.05], [13, 0.07], [6, 0.1]]) {
      ctx.lineWidth = w;
      ctx.globalAlpha = a * (1 - near);
      ctx.stroke(shape);
    }
  }
  if (near) {
    const { box, px } = eye;
    const step = 8 * px;
    const [i, j] = [Math.floor(box.left / step) - 1, Math.floor(box.top / step) - 1];
    const [cols, rows] = [Math.ceil(box.right / step) + 2 - i, Math.ceil(box.low / step) + 2 - j];
    const all = survey(world);
    const far = read((all.inland ??= table(world)), { x: i * step, y: j * step, step, cols, rows });
    const canvas = new OffscreenCanvas(cols, rows);
    const paint = canvas.getContext('2d');
    const image = paint.createImageData(cols, rows);
    const color = channels(pal.soft);
    for (let n = 0; n < far.length; n++) {
      if (far[n] > TINT) continue;
      const [x, y] = [((n % cols) + i) * step, (Math.floor(n / cols) + j) * step];
      image.data.set([...color, (60 + 14 * lull(x / 9, y / 9)) * clamp(1 - far[n] / (TINT - 1 + lull(x / 2.6, y / 2.6))) ** 1.1], 4 * n);
    }
    paint.putImageData(image, 0, 0);
    ctx.globalAlpha = near;
    ctx.drawImage(canvas, (i - 0.5) * step, (j - 0.5) * step, cols * step, rows * step);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// The lines of the waves that follow the coast, fainter the farther out.
export function surf(ctx, world, pal, eye) {
  const { pen } = eye;
  const close = plain(eye) ? 0 : ease(eye.zoom, CLOSE, 3.2);
  ctx.strokeStyle = ctx.fillStyle = pal.ink;
  if (close < 1) {
    world.waves.forEach((lines, i) => {
      ctx.globalAlpha = [0.5, 0.34, 0.22, 0.13][i] * (1 - close);
      ctx.lineWidth = [0.6, 0.55, 0.5, 0.45][i] * pen;
      ctx.setLineDash([46, 3, 21, 4, 70, 5]);
      ctx.beginPath();
      for (const l of lines) trace(ctx, l);
      ctx.stroke();
    });
    ctx.setLineDash([]);
  }
  if (close) {
    ctx.globalAlpha = 0.55 * close;
    ctx.beginPath();
    lining(ctx, world, eye);
    ctx.fill();
    foam(ctx, world, pal, eye);
  }
  ctx.globalAlpha = 1;
}

// White water where the sea breaks on the land: a pale edge, wider here and there,
// and the small bows in which it runs out.
function foam(ctx, world, pal, eye) {
  const near = eye.see(1, 4, 9);
  if (!near) return;
  const { px } = eye;
  const bows = [];
  ctx.fillStyle = white(pal);
  ctx.globalAlpha = 0.38 * near;
  ctx.beginPath();
  // Goes along the edge of the water, with the sea on the right. Every third spot may
  // have a bow, as counted by the coast and not from where the picture begins.
  const wash = (points, own, spots) => {
    const [out, last] = [[], points.length / 2 - 1];
    for (let j = 0; j <= last; j++) {
      const [a, b] = [Math.max(0, j - 2), Math.min(last, j + 2)];
      const [x, y] = [points[2 * j], points[2 * j + 1]];
      const [dx, dy] = [points[2 * b] - points[2 * a], points[2 * b + 1] - points[2 * a + 1]];
      const long = Math.hypot(dx, dy) || 1;
      const much = clamp(0.62 + 0.9 * lull(x / 2.9, y / 2.9) + 0.7 * lull(x / 0.7, y / 0.7), 0.12, 1.6) * own;
      out.push(x - (dy / long) * much, y + (dx / long) * much);
      if (spots[j] % 3 === 1 && lull(x / 2.1 + 9, y / 2.1) > -0.12) bows.push([x - (dy / long) * much * 1.12, y + (dx / long) * much * 1.12, dx / long, dy / long]);
    }
    trace(ctx, points);
    for (let j = out.length - 2; j >= 0; j -= 2) ctx.lineTo(out[j], out[j + 1]);
    ctx.closePath();
  };
  stretches(world, eye, 9.5, (shore, a, b) => {
    for (let i = a; i < b; ) {
      const high = shore.tall[i] > LOW;
      const line = high ? shore.foot : shore;
      const points = [line.x[i], line.y[i]];
      const spots = [0];
      for (; i < b && shore.tall[i] > LOW === high; i++) {
        let nth = 0;
        finer(line, i, 3 * px, (x, y) => {
          points.push(x, y);
          spots.push(nth++);
        });
      }
      wash(points, Math.min(8 * px, 0.8), spots);
    }
  });
  for (const { rocks } of survey(world).shores) {
    for (const { x, y, w, h } of rocks) {
      if (!eye.near(x, y, w) || eye.see(Math.max(w, h), 7, 13) < 1) continue;
      const n = Math.max(4, Math.ceil((w * eye.k) / 4));
      const points = [];
      for (let j = n; j >= 0; j--) points.push(x + Math.cos((Math.PI * j) / n) * w * 0.52, y + Math.sin((Math.PI * j) / n) * w * 0.07);
      wash(points, Math.min(6 * px, 0.6), points.map((v, j) => j));
    }
  }
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.5 * near;
  ctx.beginPath();
  for (const [x, y, u, v] of bows) {
    const long = (3 + 3 * speck(x, y)) * px;
    lash(ctx, x - u * long, y - v * long, x + u * long, y + v * long, 0.5 * px, -0.22);
  }
  ctx.fill();
}

// How far the edge of the water is from the points of a grid. Close by that is
// the shore as one sees it, with all its corners, and farther out the way it lies.
function shallows(world, eye, step) {
  const { box, px } = eye;
  const all = survey(world);
  const [i0, j0] = [Math.floor(box.left / step) - RING, Math.floor(box.top / step) - RING];
  const [cols, rows] = [Math.ceil(box.right / step) + RING + 1 - i0, Math.ceil(box.low / step) + RING + 1 - j0];
  const far = read((all.off ??= table(world, true)), { x: i0 * step, y: j0 * step, step, cols, rows });
  let least = Infinity;
  for (const v of far) if (v < least) least = v;
  if (least > FARTHEST) return null;
  const [from, to] = [NEAR * 0.35 * px, NEAR * 0.9 * px];
  if (least < to + OFF) {
    const more = Math.ceil((NEAR * px) / step);
    const reach = (more + RING + 1) * step;
    const wide = cols + 2 * more;
    const close = distances(wide, rows + 2 * more, (spot) => {
      const mark = (x, y) => spot(x / step - i0 + more, y / step - j0 + more);
      stretches(world, eye, reach, (shore, a, b) => {
        for (let i = a; i < b; i++) {
          finer(shore, i, 3 * px, mark);
          if (shore.tall[i] > LOW) finer(shore.foot, i, 3 * px, mark);
        }
      });
      for (const { rocks } of all.shores) {
        for (const { x, y, w, h } of rocks) {
          if (!eye.near(x, y, w + reach) || eye.see(Math.max(w, h), 7, 13) < 1) continue;
          const many = Math.ceil((w * 1.6) / (3 * px));
          for (let j = 0; j <= many; j++) mark(x + (Math.cos((Math.PI * j) / many) * w) / 2, y + (Math.sin((Math.PI * j) / many) * w) / 14);
        }
      }
    });
    for (let j = 0, n = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++, n++) {
        const d = close[(j + more) * wide + i + more] * step;
        if (d < to) far[n] = mix(d, far[n], ease(d, from, to));
      }
    }
  }
  return { far, i0, j0, cols, rows, step };
}

// Fine lines side by side along the shore, as in an engraving: close together at
// the edge of the water, wider apart and more broken farther out. As one comes
// closer new ones come up between the others.
function lining(ctx, world, eye) {
  const { px, k } = eye;
  const water = shallows(world, eye, 5 * px * eye.dim);
  if (!water) return;
  const gap = eye.gap(3.4);
  const kinds = [];
  for (let m = 1; m * gap < FARTHEST; m++) {
    const d = m * gap;
    const own = gap * (m & -m); // the room between lines of its own kind
    const room = 3.6 + 0.06 * d * k;
    const grown = clamp(((own * k) / room - 1) * 1.6 + 0.02) * (1 - ease(d, 26, FARTHEST));
    if (grown > 0.03) kinds[m] = { grown, long: Math.min(16, 9 * own), off: d * 7.31, w: px * mix(1.05, 0.62, ease(d * k, 10, 190)), hold: mix(0.5, 0.02, ease(d * k, 30, 330)) };
  }
  contours(world, water, gap, kinds, ({ grown, long, off, w, hold }, line, ring) => {
    if (!passes(line, eye.box, water.step)) return;
    ribbon(ctx, line, (x, y, dark) => {
      const much = 0.7 * lull(x / long + off, y / long) + 0.45 * lull(x / (long * 3.1), y / (long * 3.1)) + hold - (1 - grown) * 0.8;
      return much > 0 ? w * (0.3 + 0.7 * Math.min(1, much * 2)) * Math.min(1, much * 7) * (0.8 + 0.35 * dark) * 0.5 : 0;
    }, 0.06 * px, ring);
  });
}

// Whether a line comes into the picture.
function passes(line, { left, top, right, low }, far) {
  for (let i = 0; i < line.length; i += 2) if (line[i] > left - far && line[i] < right + far && line[i + 1] > top - far && line[i + 1] < low + far) return true;
  return false;
}

// Finds the lines on which the shore is one gap away, two gaps, and so on. Each is
// followed from cell to cell of the grid, with the open water on its left.
function contours(world, { far, i0, j0, cols, rows, step }, gap, kinds, each) {
  const cells = [];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const n = j * cols + i;
      const [a, b, c, d] = [far[n], far[n + 1], far[n + cols + 1], far[n + cols]];
      const last = Math.min(kinds.length - 1, Math.floor(Math.max(a, b, c, d) / gap));
      const first = Math.max(1, Math.ceil(Math.min(a, b, c, d) / gap));
      if (first > last) continue;
      // Far enough from the shore the nearest known spot tells land from water.
      if (a > SURE && world.offshore[node((i + i0) * step, (j + j0) * step)] === 0) continue;
      for (let m = first; m <= last; m++) if (kinds[m]) (cells[m] ??= []).push(n);
    }
  }
  // A line crosses the edges of the cells. Each edge knows the next one, plus one.
  const next = new Int32Array(2 * cols * rows);
  const led = new Uint8Array(2 * cols * rows);
  cells.forEach((list, m) => {
    const v = m * gap;
    const starts = [];
    for (const n of list) {
      const high = [far[n] > v, far[n + 1] > v, far[n + cols + 1] > v, far[n + cols] > v];
      const edges = [2 * n, 2 * n + 3, 2 * (n + cols), 2 * n + 1];
      for (let s = 0; s < 4; s++) {
        if (high[s] || !high[(s + 1) % 4]) continue;
        let t = s + 1;
        while (high[(t + 1) % 4]) t++;
        next[edges[s]] = edges[t % 4] + 1;
        led[edges[t % 4]] = 1;
        starts.push(edges[s]);
      }
    }
    const follow = (start) => {
      const line = [];
      for (let e = start; ; ) {
        const n = e >> 1;
        const [i, j] = [n % cols, Math.floor(n / cols)];
        if (e & 1) line.push((i + i0) * step, (j + j0 + (v - far[n]) / (far[n + cols] - far[n])) * step, (i + i0) & 1);
        else line.push((i + i0 + (v - far[n]) / (far[n + 1] - far[n])) * step, (j + j0) * step, (j + j0) & 1);
        led[e] = 0;
        const to = next[e];
        next[e] = 0;
        if (!to) break;
        e = to - 1;
      }
      return line;
    };
    for (const e of starts) if (!led[e] && next[e]) each(kinds[m], thin(follow(e), step));
    // What is left goes around in a ring. The smallest are only dots.
    for (const e of starts) {
      if (!next[e]) continue;
      const ring = follow(e);
      if (ring.length > 6 * RING) each(kinds[m], thin(ring, step, true), true);
    }
  });
}

// Leaves out points that make no difference. Whether one may go is told by its
// place on the grid, so that it is the same in every piece of the picture. A ring
// ends where it starts, and that point is only looked at once.
function thin(line, step, ring = false) {
  const n = line.length - (ring ? 3 : 0);
  const out = ring ? [] : [line[0], line[1]];
  for (let i = ring ? 0 : 3; i < (ring ? n : n - 3); i += 3) {
    const [p, q] = [(i || n) - 3, i + 3 < n ? i + 3 : 0];
    const [ax, ay] = [line[i] - line[p], line[i + 1] - line[p + 1]];
    const [bx, by] = [line[q] - line[i], line[q + 1] - line[i + 1]];
    if (line[i + 2] && Math.abs(ax * by - ay * bx) < 0.03 * step * Math.hypot(ax + bx, ay + by)) continue;
    out.push(line[i], line[i + 1]);
  }
  if (ring) out.push(out[0], out[1]);
  else if (n > 3) out.push(line[n - 3], line[n - 2]);
  return out;
}

// A line as wide at each point as `width` says, lifted where that is almost nothing.
function ribbon(ctx, line, width, least, ring = false) {
  const n = line.length / 2;
  let back = [];
  const end = () => {
    if (back.length) {
      for (let i = back.length - 2; i >= 0; i -= 2) ctx.lineTo(back[i], back[i + 1]);
      ctx.closePath();
    }
    back = [];
  };
  let [lx, ly] = [0, 0];
  for (let i = 0; i < n; i++) {
    const a = i ? i - 1 : ring ? n - 2 : 0;
    const b = i < n - 1 ? i + 1 : ring ? 1 : i;
    const [dx, dy] = [line[2 * b] - line[2 * a], line[2 * b + 1] - line[2 * a + 1]];
    const long = Math.sqrt(dx * dx + dy * dy) || 1;
    const [u, v] = [dy / long, -dx / long];
    const [x, y] = [line[2 * i], line[2 * i + 1]];
    const w = width(x, y, 0.6 * u + 0.8 * v);
    if (w > least) {
      if (!back.length) ctx.moveTo(i ? lx : x, i ? ly : y);
      ctx.lineTo(x + u * w, y + v * w);
      back.push(x - u * w, y - v * w);
    } else if (back.length) {
      ctx.lineTo(x, y);
      end();
    }
    [lx, ly] = [x, y];
  }
  end();
}

// Rock faces below the shores that look our way. The land is drawn over them.
export function cliffs(ctx, world, pal, eye) {
  const near = plain(eye) ? 0 : eye.see(5, 9, 26);
  ctx.strokeStyle = ctx.fillStyle = pal.ink;
  if (near < 1) {
    ctx.lineWidth = 0.5 * eye.pen;
    ctx.globalAlpha = 0.75 * (1 - near);
    ctx.beginPath();
    for (const [x, y, long, facing] of world.cliffs) {
      if (!eye.near(x, y, 9)) continue;
      ctx.moveTo(x, y - 0.5);
      ctx.lineTo(x + (1 - facing) * 1.4, y + long);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (!near) return;
  const { shores } = survey(world);
  const seen = shores.flatMap(({ faces }) => faces.filter((f) => touches(f, eye.box, 1)));
  ctx.globalAlpha = near;
  rock(ctx, seen, pal, eye);
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.8 * near;
  ctx.beginPath();
  for (const f of seen) waterline(ctx, f, eye);
  ctx.fill();
  for (const { faces } of shores) for (const f of faces) if (f.find && touches(f, eye.box, BESIDE)) f.find(ctx, f, pal, eye);
  for (const { rocks } of shores) for (const r of rocks) if (!r.front) crag(ctx, r, pal, eye, near);
  ctx.globalAlpha = 1;
}

// Faces of rock: paper where the light falls on them and shade where it does not,
// with all their cracks and ledges.
function rock(ctx, faces, pal, eye) {
  const much = ctx.globalAlpha;
  ctx.fillStyle = pal.land;
  ctx.beginPath();
  for (const f of faces) outline(ctx, f, eye);
  ctx.fill();
  ctx.fillStyle = pal.shade;
  ctx.beginPath();
  for (const f of faces) if (f.tone > 0.5) outline(ctx, f, eye);
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = much * 0.85;
  for (const f of faces) {
    ctx.beginPath();
    split(ctx, f, { a: f.from, b: f.to, top: 0, low: 1, tone: f.tone, id: 1 }, eye);
    f.cracks?.(ctx, eye);
    ctx.fill();
  }
  ctx.globalAlpha = much;
}

function outline(ctx, face, eye) {
  trace(ctx, face.edge(eye));
  ctx.closePath();
}

// A piece of a cliff between two cracks. A spot on it is told by how far along the
// coast it is, counted in points, and how far down, from 0 to 1.
class Face {
  constructor(shore, from, to, tone) {
    const { at, x, y, foot, first } = shore;
    Object.assign(this, { shore, from, to, tone, seed: first + at(from), left: Infinity, top: Infinity, right: -Infinity, low: -Infinity });
    for (let i = from; i <= to; i++) {
      const j = at(i);
      this.left = Math.min(this.left, x[j], foot.x[j]);
      this.right = Math.max(this.right, x[j], foot.x[j]);
      this.top = Math.min(this.top, y[j]);
      this.low = Math.max(this.low, foot.y[j]);
    }
  }

  spot(t, f) {
    const { at, x, y, foot } = this.shore;
    const i = Math.floor(t);
    const u = t - i;
    const [a, b] = [at(i), at(i + 1)];
    return [mix(mix(x[a], x[b], u), mix(foot.x[a], foot.x[b], u), f), mix(mix(y[a], y[b], u), mix(foot.y[a], foot.y[b], u), f)];
  }

  // How wide the piece at a spot looks.
  across(t) {
    const { at, x } = this.shore;
    const i = Math.floor(t);
    return x[at(i + 1)] - x[at(i)];
  }

  // Where the crack at a point of the coast runs, from the edge down.
  cleft(i, eye, deep = 1) {
    const { shore } = this;
    const a = shore.at(i);
    const id = shore.first + a;
    const high = shore.tall[a];
    const many = Math.max(1, Math.ceil((high * deep * eye.k) / 5));
    const live = eye.see(high, 12, 40);
    const line = [];
    for (let j = 0; j <= many; j++) {
      const f = (deep * j) / many;
      const d = f * high;
      const [x, y] = this.spot(i, f);
      line.push(x + (lull(id * 3.7, d / 1.3) * 0.42 + lull(id * 5.1, d / 0.35) * 0.14) * live * Math.min(1, d), y);
    }
    return line;
  }

  // All around it. The land covers its upper end.
  edge(eye) {
    const { from, to, shore } = this;
    const { at, x, y, foot } = shore;
    const line = [];
    for (let i = from; i <= to; i++) line.push(x[at(i)], y[at(i)] - 0.4);
    line.push(...this.cleft(to, eye));
    for (let i = to - 1; i >= from; i--) {
      const part = [];
      finer(foot, at(i), 3 * eye.px, (a, b) => part.push(a, b));
      for (let j = part.length - 4; j >= 0; j -= 2) line.push(part[j], part[j + 1]);
      line.push(foot.x[at(i)], foot.y[at(i)]);
    }
    const back = this.cleft(from, eye);
    for (let j = back.length - 2; j >= 0; j -= 2) line.push(back[j], back[j + 1]);
    return line;
  }

  // As long as the strokes along the coast have always been.
  cracks(ctx, eye) {
    const { long, tall, at } = this.shore;
    for (let i = this.from; i < this.to; i++) {
      const a = at(i);
      if (long[a]) swell(ctx, this.cleft(i, eye, Math.min(1, long[a] / (tall[a] || 1))), 0.66 * eye.pen, { taper: 0.6, from: 0.35 });
    }
  }
}

// A face breaks into blocks, each in two by a ledge or by a crack, and its halves
// again, as far as one can see. Some stay whole. The shade of a block hangs from
// its upper edge, and gathers on its right.
function split(ctx, face, block, eye) {
  const { seed } = face;
  const { a, b, top, low, tone, id } = block;
  const [m, f] = [(a + b) / 2, (top + low) / 2];
  const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = [face.spot(a, f), face.spot(b, f), face.spot(m, top), face.spot(m, low)];
  const [wide, tall] = [Math.hypot(bx - ax, by - ay), Math.hypot(dx - cx, dy - cy)];
  const luck = [0.25, 0.5, 0.75].map((o) => speck(seed + o, id));
  const flat = tall > wide * (0.6 + 0.7 * luck[0]);
  const size = flat ? tall : wide;
  const whole = id > 3 && luck[1] < 0.34 && size < 2.6;
  const grown = whole ? 0 : eye.see(size, 24, 44);
  if (grown < 0.05 || id > 500) {
    shading(ctx, face, block, tall, eye);
    return;
  }
  const at = 0.27 + 0.46 * luck[2];
  const off = luck[1] - 0.6;
  const [from, to] = [0.6 * speck(id, seed) ** 2, 1 - 0.7 * speck(id + 0.5, seed) ** 2];
  const width = eye.px * mix(0.45, 0.9, eye.see(size, 30, 130)) * grown;
  if (flat) {
    const f = mix(top, low, at);
    const line = [];
    const many = Math.max(2, Math.ceil(b - a));
    for (let j = 0; j <= many; j++) line.push(...face.spot(mix(a, b, mix(from, to, j / many)), f + 0.02 * lull(j * 0.7, seed + id)));
    swell(ctx, rough(line, 5 * eye.px, 0.14), width, { taper: 0.75, from: 0.1 });
    split(ctx, face, { ...block, low: f, tone: clamp(tone + off * 0.3), id: id * 2 }, eye);
    split(ctx, face, { ...block, top: f, tone: clamp(tone - off * 0.3), id: id * 2 + 1 }, eye);
  } else {
    const t = mix(a, b, at);
    const lean = (b - a) * 0.1 * off;
    const line = [...face.spot(t, mix(top, low, from)), ...face.spot(t + lean, mix(top, low, (from + to) / 2)), ...face.spot(t + lean, mix(top, low, to))];
    swell(ctx, rough(line, 5 * eye.px, 0.14), width, { taper: 0.75, from: 0.3 });
    split(ctx, face, { ...block, b: t, tone: clamp(tone - 0.12 + off * 0.2), id: id * 2 }, eye);
    split(ctx, face, { ...block, a: t, tone: clamp(tone + 0.1 + off * 0.2), id: id * 2 + 1 }, eye);
  }
}

function shading(ctx, face, { a, b, top, low, tone, id }, tall, eye) {
  if (tone < 0.16) return;
  const { seed } = face;
  for (let i = Math.floor(a); i < b; i++) {
    const wide = face.across(i);
    if (wide < 0.03) continue;
    const gap = 2 ** Math.ceil(Math.log2((3.2 * eye.px * eye.dim) / wide));
    for (let t = Math.max(i, Math.ceil(a / gap) * gap); t < Math.min(b, i + 1); t += gap) {
      const u = (t - a) / (b - a);
      if (u < 1.05 - 1.75 * tone) continue;
      const luck = speck(seed + t, id);
      if (luck > 0.45 + 0.9 * tone) continue;
      const long = (low - top) * clamp((0.1 + 0.75 * tone + 0.3 * (u - 0.5)) * (0.5 + 0.7 * speck(id, seed + t)));
      if (long * tall < 2 * eye.px * (low - top)) continue;
      const [ax, ay] = face.spot(t, top);
      const [bx, by] = face.spot(t, top + long);
      flick(ctx, ax, ay, bx + 0.05 * (by - ay), by, eye.px * (0.42 + 0.4 * tone), 0.03 * (luck - 0.3));
    }
  }
}

// Where the rock goes into the water the line comes and goes.
function waterline(ctx, { shore, from, to }, eye) {
  const { at, foot } = shore;
  for (let i = from; i < to; i++) {
    let [ax, ay] = [foot.x[at(i)], foot.y[at(i)]];
    finer(foot, at(i), 3 * eye.px, (bx, by) => {
      const w = eye.px * 0.5 * clamp(0.7 + 0.9 * lull(ax / 1.7, ay / 1.7), 0.12, 1.2);
      const long = Math.hypot(bx - ax, by - ay) || 1;
      const [p, q] = [((by - ay) / long) * w, ((bx - ax) / long) * w];
      ctx.moveTo(ax - p, ay + q);
      ctx.lineTo(bx - p, by + q);
      ctx.lineTo(bx + p, by - q);
      ctx.lineTo(ax + p, ay - q);
      ctx.closePath();
      [ax, ay] = [bx, by];
    });
  }
}

// A rock that stands alone, from a boulder to a stack as high as the cliffs. It has
// a face in the light and one in the shade, and a ridge between them.
class Side {
  constructor({ x, y, w, h, seed }, dark) {
    const luck = (n) => speck(seed, n) - 0.5;
    const steep = ease(h / w, 0.6, 1.3);
    // The sea gnaws at the foot of a stack.
    const bite = 0.2 * steep;
    const [l, r] = [mix(-0.42, -0.5, steep) + 0.42 * luck(1), mix(0.36, 0.44, steep) + 0.42 * luck(2)];
    const [lt, rt] = [0.92 + 0.3 * luck(3), 0.9 + 0.34 * luck(4)];
    const west = [[-1 + bite, 0], [-0.96 + 0.08 * luck(5), 0.14 + 0.1 * steep], [mix(-0.78, -0.84, steep) + 0.24 * luck(6), 0.45 + 0.2 * luck(7)], [l - 0.14 + 0.1 * luck(8), lt * 0.84], [l, lt]];
    const east = [[1 - bite, 0], [0.98 + 0.08 * luck(9), 0.12 + 0.12 * steep], [0.8 + 0.24 * luck(10), 0.42 + 0.24 * luck(11)], [r + 0.14 + 0.1 * luck(12), rt * 0.8], [r, rt]];
    const m = mix(l, r, 0.62 + 0.3 * luck(13));
    const ridge = [[0.16 + 0.4 * luck(14), -0.12 * Math.min(1, w / h)], [0.06 + 0.3 * luck(15), 0.2], [0.14 + 0.36 * luck(16), 0.5], [m + 0.1 * luck(17), 0.76], [m, Math.max(lt, rt) * (0.96 + 0.1 * luck(18))]];
    const at = ([u, v]) => [x + (u * w) / 2, y - v * h];
    Object.assign(this, { seed: seed + (dark ? 0.5 : 0), from: 0, to: 2, tone: dark ? 0.72 : 0.14, wide: w / 2, a: (dark ? ridge : west).map(at), b: (dark ? east : ridge).map(at) });
  }

  spot(t, f) {
    const down = (line) => {
      const v = (1 - f) * 4;
      const i = Math.min(3, Math.floor(v));
      return [mix(line[i][0], line[i + 1][0], v - i), mix(line[i][1], line[i + 1][1], v - i)];
    };
    const [[ax, ay], [bx, by]] = [down(this.a), down(this.b)];
    return [mix(ax, bx, t / 2), mix(ay, by, t / 2)];
  }

  across() {
    return this.wide / 2;
  }

  line(side, eye) {
    return rough(side.flat(), 4 * eye.px, 0.13);
  }

  edge(eye) {
    const back = this.line(this.b, eye);
    const line = this.line(this.a, eye);
    for (let j = back.length - 2; j >= 0; j -= 2) line.push(back[j], back[j + 1]);
    return line;
  }
}

function crag(ctx, r, pal, eye, much = 1) {
  const { x, y, w, h } = r;
  const near = much * eye.see(Math.max(w, h), 7, 13);
  if (!near || r.part || !eye.near(x, y - h / 2, w + h + 0.5)) return;
  ctx.globalAlpha = near;
  const [light, dark] = [new Side(r, false), new Side(r, true)];
  rock(ctx, [light, dark], pal, eye);
  const bold = eye.pen * mix(0.7, 1, eye.see(w, 14, 60));
  ink(ctx, pal.ink, near, () => {
    swell(ctx, light.line([...light.a, light.b.at(-1)], eye), 0.72 * bold, { taper: 0.6, from: 0.05 });
    swell(ctx, dark.line([...dark.b, dark.a.at(-1)], eye), 1.15 * bold, { taper: 0.5, from: 0.05 });
    swell(ctx, light.line(light.b.slice(1), eye), 0.5 * bold, { taper: 0.8, from: 0.1 });
    // Weed grows as high as the tide comes.
    const wet = eye.see(w, 26, 50);
    const many = wet ? (w * eye.k) / 4.5 : 0;
    for (let j = 0; j < many; j++) {
      const [a, b] = (speck(r.seed, j + 60) < 0.5 ? light : dark).spot(2 * speck(j + 60, r.seed), 1);
      flick(ctx, a, b + 0.03, a + 0.05 * (speck(j, 61) - 0.5), b - Math.min(0.3, 0.2 * h) * speck(j, r.seed + 0.3), 0.9 * eye.px * wet, 0.1);
    }
  });
  guest(ctx, r, light.b.at(-1), pal, eye);
}

// A bridge of rock that the sea has cut out of the cliffs.
function arch(ctx, { x, y, seed }, pal, eye) {
  const near = eye.see(4, 9, 17);
  if (!near) return;
  // No two of them are alike: each is wider or higher, and its corners lie elsewhere.
  const [wide, high] = [0.86 + 0.3 * speck(seed, 25), 0.8 + 0.3 * speck(seed, 26)];
  const at = (list, steps = 0.14) => rough(list.map((v, i) => (i % 2 ? y + v * high : x + v * wide) + (Math.abs(v) < 0.2 ? 0 : 0.42 * (speck(seed + v, 1 + (i % 2)) - 0.5))), 5 * eye.px, steps);
  const outer = [-2.75, 0, -2.5, -0.9, -2.6, -1.8, -2.3, -2.8, -1.85, -3.45, -1.1, -3.8, -0.3, -3.65, 0.6, -3.95, 1.5, -3.65, 2.1, -3, 2.4, -2.1, 2.3, -1, 2.7, 0];
  const inner = [1.45, 0.1, 1.55, -0.9, 1.3, -1.8, 0.75, -2.45, 0.1, -2.65, -0.45, -2.35, -0.8, -1.6, -0.85, -0.8, -0.65, 0.12];
  const [edge, hole] = [at(outer), at(inner)];
  const shades = [
    [1.45, -3.65, 2.1, -3, 2.4, -2.1, 2.3, -1, 2.7, 0, 1.95, 0.08, 1.8, -1, 1.95, -2.1, 1.45, -3.65],
    [0.75, -2.45, 0.1, -2.65, -0.45, -2.35, -0.8, -1.6, -0.85, -0.8, -0.65, 0.12, -1.3, 0.1, -1.4, -0.9, -1.2, -1.9, -0.6, -2.75, 0.2, -3.05, 0.9, -2.8, 0.75, -2.45],
  ];
  solid(ctx, pal.land, [...edge, ...hole], near);
  for (const part of shades) solid(ctx, pal.shade, at(part), near);
  ink(ctx, pal.ink, near, () => {
    const bold = eye.pen;
    swell(ctx, edge, 1.05 * bold, { taper: 0.4, from: 0.1 });
    swell(ctx, hole, 0.85 * bold, { taper: 0.4, from: 0.1 });
    const gap = eye.gap(3);
    for (let a = Math.ceil(-1.3 / gap) * gap; a < 2.15; a += gap) {
      const luck = speck(a * 64, seed);
      // The inner side of the left foot, the roof, and the side away from the light.
      const [from, long] = a < -0.75 ? [-1.5 - 0.9 * luck, 1.1] : a < 0.8 ? [-2.98 + 0.12 * Math.abs(a), 0.32] : a > 1.8 ? [-2.4 + 1.5 * luck, 0.8] : [0, 0];
      if (long) flick(ctx, x + a * wide, y + from * high, x + a * wide + 0.03, y + (from + long * (0.6 + 0.5 * luck)) * high, 0.6 * eye.px);
    }
    for (const list of [[-2.4, -1.9, -1.9, -1.75, -1.35, -1.95], [-2.2, -2.8, -1.4, -2.6, -0.9, -2.85], [-0.6, -3.6, -0.5, -3.1, -0.65, -2.8], [0.9, -3.7, 1, -3.2, 0.85, -2.75], [1.6, -1.5, 1.9, -1.4, 2.35, -1.55], [-1.7, -0.6, -1.65, -0.2, -1.75, 0]]) swell(ctx, at(list, 0.2), 0.6 * eye.pen * eye.see(1, 5, 12), { taper: 0.8 });
    const many = eye.see(4, 60, 120) ? (4 * eye.k) / 8 : 0;
    for (let j = 0; j < many; j++) {
      const [a, b] = [mix(-1.6, 1.4, speck(j, seed)) * wide, -3.72 * high - 0.05 * speck(seed, j)];
      for (const o of [-1, 0, 1]) flick(ctx, x + a + o * eye.px, y + b, x + a + 0.09 * o, y + b - 0.12 - 0.16 * speck(j, 3), 0.8 * eye.px);
    }
  });
  if (speck(seed, 23) < 0.7) perch(ctx, x - 0.9 * wide, y - 3.72 * high, 0.6, 1, pal, eye);
  if (speck(seed, 24) < 0.5) perch(ctx, x + 1.05 * wide, y - 3.72 * high, 0.55, -1, pal, eye);
}

// By night a hole is black, and by day it is as dark as ink gets.
const gloom = (pal) => (pal.paint === 'screen' ? pal.sheet : pal.ink);
const disc = (ctx, x, y, r, s = r) => {
  ctx.moveTo(x + r, y);
  ctx.ellipse(x, y, r, s, 0, 0, TAU);
};
// Stretches the points of a small drawing to a width and a height.
const fit = (line, w, h) => line.map((v, i) => v * (i % 2 ? h : w));
const pick = (list, luck) => {
  for (const [often, what] of list) {
    if (luck < often) return what;
    luck -= often;
  }
  return null;
};

// Who lives on a cliff. Most cliffs are empty.
function dweller({ shore, from, to, seed, left, right, top, low }) {
  const { at, foot, tall } = shore;
  const m = at(Math.round((from + to) / 2));
  const [wide, high] = [right - left, tall[m]];
  const level = Math.abs(foot.y[at(to)] - foot.y[at(from)]) < 0.4 * wide;
  if (wide < 2.4 || high < 2.4 || low - top > 3 * high) return null;
  return pick([[0.16, colony], [level ? 0.06 : 0, cave], [high > 3.4 ? 0.012 : 0, fowler], [high > 3.8 ? 0.014 : 0, hermit], [high > 3.4 && wide > 3.8 ? 0.07 : 0, stairs]], speck(seed, 71));
}

// Birds in rows on the ledges where they nest, with chalk on the rock below.
function colony(ctx, face, pal, eye) {
  const near = eye.see(0.4, 2.6, 5);
  if (!near) return;
  const birds = Array.from({ length: 18 }, (_, k) => [...face.spot(mix(face.from, face.to, 0.06 + 0.88 * speck(face.seed, k)), 0.22 + 0.21 * (k % 3) + 0.05 * speck(k, face.seed)), speck(k, 5) < 0.5 ? -1 : 1, k]);
  ink(ctx, white(pal), (pal.paint === 'screen' ? 0.22 : 0.75) * near, () => { for (const [x, y, , k] of birds) if (k % 4) flick(ctx, x + 0.04, y, x + 0.1 * (speck(k, 9) - 0.5), y + 0.35 + 0.8 * speck(k, 8), 0.12); });
  const line = Math.min(0.6 * eye.px, 0.03);
  ink(ctx, pal.ink, near, () => {
    for (const [x, y, way] of birds) {
      disc(ctx, x, y - 0.17, 0.09 + line, 0.17 + line);
      disc(ctx, x + 0.04 * way, y - 0.37, 0.068 + line);
      flick(ctx, x + 0.08 * way, y - 0.38, x + 0.22 * way, y - 0.35, 0.05);
      lash(ctx, x - 0.2, y + 0.02, x + 0.22, y + 0.03, 0.5 * eye.px, 0.03);
    }
  });
  ink(ctx, pal.card, near, () => {
    for (const [x, y, way] of birds) {
      disc(ctx, x, y - 0.17, 0.09, 0.17);
      disc(ctx, x + 0.04 * way, y - 0.37, 0.068);
    }
  });
  ink(ctx, pal.ink, near, () => { for (const [x, y, way] of birds) lash(ctx, x - 0.05 * way, y - 0.31, x - 0.1 * way, y + 0.05, 0.075, -0.12 * way); });
}

// A hole that the sea has made. Someone keeps a boat there.
function cave(ctx, face, pal, eye) {
  const { shore, from, to, seed, left, right } = face;
  const high = shore.tall[shore.at(Math.round((from + to) / 2))];
  const near = eye.see(high, 13, 26);
  if (!near) return;
  const [x, y] = face.spot(mix(from, to, 0.5), 1);
  const w = Math.min(1.5, 0.25 * (right - left) + 0.25 * speck(seed, 4));
  const h = Math.min(0.66 * high, 1.7 * w);
  const hole = soft(eye, fit([-1, 0.1, -0.98, -0.32, -0.7, -0.78, -0.2, -1, 0.26, -0.95, 0.74, -0.68, 0.96, -0.28, 1.02, 0.1], w, h), x, y);
  const dark = soft(eye, fit([-0.92, 0.1, -0.9, -0.3, -0.62, -0.73, -0.18, -0.93, 0.16, -0.85, 0.44, -0.56, 0.52, -0.24, 0.5, 0.1], w, h), x, y);
  solid(ctx, pal.land, hole, near);
  solid(ctx, pal.shade, hole, near);
  solid(ctx, gloom(pal), dark, 0.9 * near);
  ink(ctx, pal.ink, near, () => {
    swell(ctx, hole, 0.8 * eye.pen, { taper: 0.5 });
    const gap = eye.gap(3.2);
    for (let a = Math.ceil((0.4 * w) / gap) * gap; a < 0.98 * w; a += gap) {
      const u = a / w;
      flick(ctx, x + a, y - h * 0.98 * Math.sqrt(1 - u * u), x + a + 0.02, y - h * 0.4 * Math.sqrt(1 - u * u) * speck(a * 64, seed), 0.55 * eye.px);
    }
    for (let k = 0; k < 6; k++) {
      const a = mix(-1.9, -0.6, k / 5) - 0.6;
      const [p, q] = [x + Math.cos(a) * w * 1.08, y + Math.sin(a) * h * 1.05];
      lash(ctx, p, q, p + Math.cos(a) * 0.5 * speck(seed, k), q + Math.sin(a) * 0.5 * speck(seed, k), 0.6 * eye.px, 0.1);
    }
  });
  // The water shines in there, and now and then something else.
  ink(ctx, white(pal), 0.8 * near, () => {
    for (let k = 0; k < 4; k++) lash(ctx, x + w * mix(-0.75, 0.1, speck(k, seed)), y - 0.02 - 0.07 * k * h, x + w * mix(-0.35, 0.45, speck(seed, k)), y - 0.02 - 0.07 * k * h, 0.5 * eye.px);
    if (speck(seed, 5) < 0.4 && eye.see(0.1, 1.6, 2.4)) for (const o of [-0.09, 0.09]) disc(ctx, x - 0.25 * w + o, y - 0.52 * h, 0.035, 0.022);
  });
  if (speck(seed, 6) < 0.6) boat(ctx, x + 0.5 * w, y + 0.62, 0.9, speck(seed, 7) < 0.5 ? -1 : 1, near * eye.see(1.8, 12, 20), pal, eye);
}

// He hangs on a rope and takes the eggs of the birds, who do not like it.
function fowler(ctx, face, pal, eye) {
  const near = eye.see(1.1, 6, 11);
  if (!near) return;
  const { from, to, seed } = face;
  const t = mix(from, to, 0.5);
  const [[ax, ay], [bx, by]] = [face.spot(t, 0), face.spot(t, 0.62)];
  ink(ctx, pal.ink, near, () => {
    swell(ctx, [ax - 0.25, ay - 0.5, ax, ay, bx + 0.12, by - 0.95], Math.max(0.9 * eye.px, 0.045), { taper: 0 });
    flick(ctx, ax - 0.25, ay - 0.1, ax - 0.22, ay - 0.75, 0.16);
  });
  sailor(ctx, bx, by, 1.1, { arm: [0.08, -0.32], cap: true, turn: 1 }, pal, eye);
  const basket = fit([-0.2, -0.24, 0.2, -0.24, 0.14, 0, -0.14, 0, -0.2, -0.24], 1, 1).map((v, i) => v + (i % 2 ? by - 0.2 : bx - 0.34));
  solid(ctx, pal.card, basket, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, basket, 0.7 * eye.px);
    for (const o of [-0.08, 0, 0.08]) lash(ctx, bx - 0.34 + o, by - 0.42, bx - 0.34 + 0.7 * o, by - 0.22, 0.4 * eye.px);
  });
  for (let k = 0; k < 4; k++) gull(ctx, bx + (speck(seed, k) - 0.5) * 5, by - 1.2 + 2.4 * speck(k, seed), 0.42 + 0.15 * speck(k, 3), seed + k, pal, eye);
}

// Someone wants to be alone. There is a door in the cliff, and a ladder.
function hermit(ctx, face, pal, eye) {
  const near = eye.see(1.2, 7, 13);
  if (!near) return;
  const { from, to, seed } = face;
  const t = mix(from, to, 0.5);
  const [x, y] = face.spot(t, 0.6);
  const [fx, fy] = face.spot(t + 0.2, 1.02);
  const door = soft(eye, [-0.32, 0, -0.32, -0.72, -0.2, -1.02, 0.06, -1.1, 0.28, -0.96, 0.34, -0.7, 0.34, 0], x, y);
  const post = (a, b, c, d, w) => spar(ctx, [a, b], [c, d], w, w, 0.7 * eye.pen, pal, eye);
  solid(ctx, dyed(pal.card, 'pale', warmth(eye), pal), door, near);
  solid(ctx, pal.soft, door, 0.35 * near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, door, 0.9 * eye.pen);
    for (const a of [-0.17, 0, 0.17]) lash(ctx, x + a, y - 1, x + a, y - 0.02, 0.45 * eye.px);
    disc(ctx, x + 0.2, y - 0.46, 0.035);
    // A window beside it.
    disc(ctx, x + 0.78, y - 0.72, 0.17);
  });
  ink(ctx, pal.card, near, () => { disc(ctx, x + 0.78, y - 0.72, 0.12); });
  ink(ctx, pal.ink, near, () => {
    lash(ctx, x + 0.78, y - 0.85, x + 0.78, y - 0.59, 0.03);
    lash(ctx, x + 0.65, y - 0.72, x + 0.91, y - 0.72, 0.03);
    // Smoke from a pipe in the rock.
    const smoke = [[0, 0], [0.14, -0.4], [-0.06, -0.8], [0.18, -1.25], [0.1, -1.7]].flatMap(([a, b]) => [x + 1.18 + a, y - 1.25 + b]);
    swell(ctx, bend(smoke, 5 * eye.px), 0.7 * eye.pen, { taper: 0.9, from: 0.2 });
    swell(ctx, bend(smoke.map((v, i) => (i % 2 ? v - 0.1 : v + 0.12)), 5 * eye.px), 0.45 * eye.pen, { taper: 0.9, from: 0.2 });
  });
  post(x + 1.18, y - 0.95, x + 1.18, y - 1.25, 0.14);
  post(x - 0.75, y + 0.05, x + 1.1, y + 0.05, 0.16);
  for (const o of [-0.6, 0.95]) post(x + o, y + 0.05, x + o - 0.15, y + 0.5, 0.09);
  ink(ctx, pal.ink, near, () => {
    for (const o of [-0.14, 0.14]) swell(ctx, [x - 0.5 + o, y - 0.1, mix(x - 0.5, fx - 0.7, 0.5) + o, mix(y, fy, 0.5), fx - 0.7 + o, fy], Math.max(0.06, 0.8 * eye.px), { taper: 0 });
    const many = Math.floor((fy - y) / 0.26);
    for (let k = 1; k <= many; k++) {
      const [a, b] = [mix(x - 0.5, fx - 0.7, k / many), mix(y, fy, k / many)];
      lash(ctx, a - 0.17, b, a + 0.17, b + 0.01, 0.035);
    }
  });
  if (speck(seed, 8) < 0.6) sailor(ctx, x + 0.5, y + 0.02, 1.1, { arm: [0.3, 0.2] }, pal, eye);
}

// Steps down to the water, and a place to tie up a boat.
function stairs(ctx, face, pal, eye) {
  const high = face.low - face.top;
  const near = eye.see(high, 16, 30);
  if (!near) return;
  const { from, to, seed } = face;
  const flip = speck(seed, 9) < 0.5;
  const spot = (u, f) => face.spot(mix(from, to, flip ? 1 - u : u), f);
  const turns = [spot(0.12, 0.02), spot(0.76, 0.36), spot(0.2, 0.7), spot(0.6, 0.98)];
  const flights = [0, 1, 2].map((i) => [turns[i], turns[i + 1]]);
  for (const [[ax, ay], [bx, by]] of flights) solid(ctx, pal.card, [ax, ay - 0.3, bx, by - 0.3, bx, by + 0.08, ax, ay + 0.08], near);
  ink(ctx, pal.ink, near, () => {
    for (const [[ax, ay], [bx, by]] of flights) {
      const many = Math.max(3, Math.round(Math.hypot(bx - ax, by - ay) / 0.27));
      const steps = [];
      for (let k = 0; k <= many; k++) {
        const [x, y] = [mix(ax, bx, k / many), mix(ay, by, k / many)];
        steps.push(x, y - 0.27, mix(ax, bx, Math.min(1, (k + 1) / many)), y - 0.27);
        lash(ctx, x, y - 0.24, x, y + 0.04, 0.4 * eye.px);
      }
      swell(ctx, steps, 0.75 * eye.pen * eye.see(0.27, 1.5, 4), { taper: 0.2 });
      swell(ctx, [ax, ay + 0.06, bx, by + 0.1], 1.1 * eye.pen, { taper: 0.4 });
      // The rail.
      const posts = Math.max(2, Math.round(Math.abs(bx - ax) / 0.8));
      for (let k = 0; k <= posts; k++) flick(ctx, mix(ax, bx, k / posts), mix(ay, by, k / posts) - 0.15, mix(ax, bx, k / posts), mix(ay, by, k / posts) - 0.72, 0.06);
      for (let k = 0; k < posts; k++) lash(ctx, mix(ax, bx, k / posts), mix(ay, by, k / posts) - 0.66, mix(ax, bx, (k + 1) / posts), mix(ay, by, (k + 1) / posts) - 0.66, 0.5 * eye.px, bx > ax ? -0.12 : 0.12);
    }
  });
  const [x, y] = turns[3];
  jetty(ctx, x - 0.4, y + 0.1, x + (flip ? -2.4 : 2.4), y + 0.75, near, pal, eye);
  boat(ctx, x + (flip ? -1.9 : 1.9), y + 1.7, 0.95, flip ? -1 : 1, near, pal, eye);
  if (speck(seed, 10) < 0.7) sailor(ctx, ...spot(0.5, 0.2), 1.1, { arm: [0.3, 0.12], turn: flip ? 1 : -1, cap: speck(seed, 11) < 0.5 }, pal, eye);
}

// Planks on piles, from one point to another.
function jetty(ctx, ax, ay, bx, by, near, pal, eye) {
  const long = Math.hypot(bx - ax, by - ay);
  const [ux, uy] = [(bx - ax) / long, (by - ay) / long];
  const [px, py] = [-uy * 0.34, Math.abs(ux) * 0.22 + 0.06];
  const deck = [ax - px, ay - py, bx - px, by - py, bx + px, by + py, ax + px, ay + py, ax - px, ay - py];
  const many = Math.max(2, Math.round(long / 0.7));
  ink(ctx, pal.ink, near, () => {
    for (let k = 1; k <= many; k++) for (const o of [-0.8, 0.9]) flick(ctx, mix(ax, bx, k / many) + px * o, mix(ay, by, k / many) + py * o - 0.05, mix(ax, bx, k / many) + px * o, mix(ay, by, k / many) + py * o + 0.55, 0.15);
  });
  solid(ctx, dyed(pal.card, 'pale', warmth(eye), pal), deck, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, deck, 0.8 * eye.pen);
    swell(ctx, [bx + px, by + py + 0.07, ax + px, ay + py + 0.07], 0.7 * eye.pen, { taper: 0.3 });
    const planks = Math.round(long / 0.24);
    for (let k = 1; k < planks; k++) {
      const [x, y] = [mix(ax, bx, k / planks), mix(ay, by, k / planks)];
      lash(ctx, x - px * 0.96, y - py * 0.96, x + px * 0.96, y + py * 0.96, 0.45 * eye.px * eye.see(0.24, 1.5, 3.5));
    }
  });
}

// Who sits on a rock in the sea: seals on the flat ones, birds on the others.
function guest(ctx, { x, y, w, h, seed }, [tx, ty], pal, eye) {
  const luck = speck(seed, 21);
  const turn = speck(seed, 22) < 0.5 ? -1 : 1;
  if (w > 1.25 && h < 0.75 * w) {
    if (luck < 0.003) mermaid(ctx, tx, ty + 0.12, turn, pal, eye);
    else if (luck < 0.09) for (let k = 0; k < 1 + 22 * luck; k++) seal(ctx, x + (k - 0.4) * 0.62 * turn, mix(ty, y, 0.25 + 0.24 * k), 0.95 + 0.3 * speck(seed, k), k % 2 ? -turn : turn, seed + k, pal, eye);
  } else if (h > 1.1) {
    if (luck < 0.18) shag(ctx, tx, ty + 0.06, 0.95, turn, pal, eye);
    else if (luck < 0.6) {
      perch(ctx, tx, ty + 0.05, 0.62, turn, pal, eye);
      if (luck < 0.4 && w > 1.8) perch(ctx, tx - 0.3 * w * 0.5, ty + 0.3, 0.55, -turn, pal, eye);
    }
  }
}

function seal(ctx, x, y, s, turn, seed, pal, eye) {
  const near = eye.see(s, 7, 14);
  if (!near) return;
  const body = soft(eye, [
    -0.7, -0.24, -0.6, -0.2, -0.46, -0.12, -0.3, -0.17, -0.05, -0.27, 0.16, -0.31, 0.29, -0.39, 0.38, -0.49, 0.5, -0.5, 0.6, -0.42,
    0.56, -0.36, 0.46, -0.33, 0.42, -0.2, 0.35, -0.05, 0.18, 0.01, -0.1, 0.03, -0.35, 0.01, -0.5, -0.05, -0.68, -0.12, -0.7, -0.24,
  ], x, y, s, turn);
  solid(ctx, dyed(pal.card, seed % 3 ? 'slate' : 'roan', warmth(eye, s), pal), body, near);
  solid(ctx, pal.shade, body, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, body, Math.min(0.9 * eye.pen, 0.06 * s));
    const [ex, ey] = put([0.46, -0.43], x, y, s, turn);
    disc(ctx, ex, ey, 0.024 * s);
    const [nx, ny] = put([0.585, -0.42], x, y, s, turn);
    disc(ctx, nx, ny, 0.02 * s);
    swell(ctx, soft(eye, [0.3, -0.14, 0.38, -0.02, 0.3, 0.05, 0.18, 0.02], x, y, s, turn), 0.6 * eye.pen);
    const fine = eye.see(s, 18, 32);
    for (let k = 0; k < 16 && fine; k++) {
      const t = speck(k, seed);
      const [a, b] = [mix(-0.45, 0.3, t), -0.02 - 0.16 * speck(seed, k) ** 1.6];
      lash(ctx, ...put([a, b, a + 0.1, b - 0.012], x, y, s, turn), 0.5 * eye.px * fine, 0.1);
    }
    for (let k = 0; k < 3 && fine; k++) lash(ctx, ...put([0.55, -0.385 + 0.01 * k, 0.67, -0.38 + 0.035 * k], x, y, s, turn), 0.3 * eye.px);
  });
}

// A shag that dries its wings.
function shag(ctx, x, y, h, turn, pal, eye) {
  const near = eye.see(h, 7, 13);
  if (!near) return;
  const shape = [
    [-0.04, -0.52, -0.28, -0.72, -0.6, -0.68, -0.7, -0.42, -0.57, -0.45, -0.52, -0.28, -0.41, -0.36, -0.33, -0.2, -0.24, -0.32, -0.1, -0.26, -0.04, -0.52],
    [0.12, -0.52, 0.36, -0.74, 0.68, -0.7, 0.76, -0.44, 0.63, -0.46, 0.57, -0.3, 0.47, -0.37, 0.39, -0.22, 0.3, -0.34, 0.17, -0.27, 0.12, -0.52],
    [-0.2, 0.06, -0.16, -0.2, -0.1, -0.42, -0.02, -0.58, 0.04, -0.7, 0, -0.84, 0.05, -0.95, 0.15, -0.96, 0.36, -0.9, 0.17, -0.86, 0.13, -0.78, 0.17, -0.62, 0.17, -0.42, 0.1, -0.2, 0.02, -0.02, -0.2, 0.06],
  ].map((part) => soft(eye, part, x, y, h, turn));
  ink(ctx, pal.ink, 0.86 * near, () => { for (const part of shape) trace(ctx, part); });
  ink(ctx, white(pal), 0.55 * eye.see(h, 16, 28), () => {
    for (let k = 0; k < 5; k++) for (const way of [-1, 1]) lash(ctx, ...put([0.04 + way * (0.14 + 0.1 * k), -0.58 - 0.02 * k, 0.04 + way * (0.18 + 0.12 * k), -0.36], x, y, h, turn), 0.45 * eye.px);
  });
}

// Sailors tell of her, but not everyone believes them.
function mermaid(ctx, x, y, turn, pal, eye) {
  const near = eye.see(1.1, 9, 17);
  if (!near) return;
  const at = (list) => soft(eye, list, x, y, 1.1, turn);
  const tail = at([-0.15, -0.1, 0.06, -0.3, 0.36, -0.28, 0.66, -0.12, 0.88, 0, 1.12, -0.2, 1.3, -0.16, 1.12, 0.04, 1.26, 0.22, 1.04, 0.2, 0.84, 0.12, 0.56, 0.1, 0.26, 0.02, 0, 0.04, -0.15, -0.1]);
  const body = at([-0.1, -0.1, -0.13, -0.34, -0.09, -0.6, 0.02, -0.68, 0.12, -0.6, 0.12, -0.38, 0.2, -0.2, 0.08, -0.06, -0.1, -0.1]);
  const hair = at([0.07, -0.97, -0.08, -0.93, -0.17, -0.76, -0.2, -0.5, -0.28, -0.2, -0.13, -0.13, -0.05, -0.4, 0, -0.6, -0.02, -0.78, 0.06, -0.87, 0.15, -0.84, 0.14, -0.93, 0.07, -0.97]);
  const warm = warmth(eye);
  solid(ctx, dyed(pal.card, 'moss', warm, pal), tail, near);
  solid(ctx, dyed(pal.card, 'fair', warm, pal), body, near);
  solid(ctx, pal.shade, tail, near);
  const w = Math.min(0.8 * eye.pen, 0.05);
  const [hx, hy] = put([0.06, -0.82], x, y, 1.1, turn);
  ink(ctx, pal.ink, near, () => { disc(ctx, hx, hy, 0.11 + w / 2); });
  ink(ctx, dyed(pal.card, 'fair', warm, pal), near, () => { disc(ctx, hx, hy, 0.11 - w / 2); });
  ink(ctx, pal.ink, near, () => {
    for (const part of [tail, body]) contour(ctx, part, w);
    for (let k = 0; k < 7; k++) for (const o of [-1, 0, 1]) lash(ctx, ...put([0.12 + 0.1 * k + 0.05 * (o & 1), -0.12 + 0.02 * k + 0.055 * o, 0.18 + 0.1 * k + 0.05 * (o & 1), -0.1 + 0.02 * k + 0.055 * o], x, y, 1.1, turn), 0.5 * eye.px * eye.see(0.1, 1.5, 3), 0.4);
    swell(ctx, at([0.07, -0.58, 0.28, -0.5, 0.2, -0.78]), 0.07, { taper: 0.3 });
    disc(ctx, hx + turn * 0.04, hy, 0.014);
  });
  solid(ctx, pal.red, hair, 0.85 * near);
  ink(ctx, pal.ink, near, () => swell(ctx, hair, w, { taper: 0.4 }));
}

// What has a color of its own there.
const KEEPS = new Set([landed, nets, castle, chest, angler, ducks, swans, heron]);

// Finds a place for all of them along a coast. `off` is how far out in the water they
// are, and what is less than nothing lies on the land.
function settle({ n, at, x, y, rock, tall, calm, first, rocks, lake }, world) {
  const [sand, stone, water] = [
    [[0.035, [trifle, 0.4, -0.8]], [0.005, [driftwood, 1.2, -0.9]], [0.003, [landed, 2.4, -2.1]], [0.0024, [nets, 2.2, -2.2]], [0.0014, [wreck, 3, 1.2]], [0.0016, [castle, 1.4, -1.7]], [0.0007, [chest, 1.2, -1.7]]],
    [[0.002, [driftwood, 1.2, 0.8]], [0.0005, [wreck, 3, 1.7]]],
    [[0.012, [angler, 2.4, 0]], [0.012, [ducks, 2, 3.8]], [0.006, [swans, 2, 4.6]], [0.008, [heron, 0.9, 0.7]], [0.03, [lilies, 1.3, 2]], [0.12, [reeds, 0.7, 0.3]]],
  ];
  const out = [];
  const taken = (a, b, r) => [...out, ...rocks].some((o) => Math.hypot(o.x - a, o.y - b) < (o.r ?? o.w / 2) + r);
  for (let i = 0; i < n; i++) {
    if (tall[i] > LOW || calm[i] < 1) continue;
    const seed = first + i;
    const found = pick(lake ? water : rock[i] < 0.3 ? sand : stone, speck(seed, 91));
    if (!found) continue;
    const [draw, r, off] = found;
    const [dx, dy] = [x[at(i + 3)] - x[at(i - 3)], y[at(i + 3)] - y[at(i - 3)]];
    const long = Math.hypot(dx, dy) || 1;
    const [ox, oy] = [-dy / long, dx / long];
    const [a, b] = [x[i] + ox * off, y[i] + oy * off];
    // There has to be enough water or land beyond it.
    const beyond = world.high[node(a + ox * 3 * Math.sign(off || 1), b + oy * 3 * Math.sign(off || 1))];
    if (off < 0 ? beyond <= 0 : beyond >= 0) continue;
    if (taken(a, b, r)) continue;
    out.push({ x: a, y: b, r, seed, turn: speck(seed, 92) < 0.5 ? -1 : 1, out: [ox, oy], draw });
  }
  return out.sort((a, b) => a.y - b.y);
}

// Small things that the last tide has left.
function trifle(ctx, { x, y, seed, turn }, pal, eye) {
  const near = eye.see(0.34, 3, 6);
  if (near) [shell, starfish, crab, shell, feather][Math.floor(speck(seed, 1) * 5)](ctx, x, y, turn, seed, near, pal, eye);
}

function shell(ctx, x, y, turn, seed, near, pal, eye) {
  const s = 0.17;
  const fan = soft(eye, [-0.2, 0, -0.75, -0.35, -0.95, -0.95, -0.5, -1.3, 0, -1.42, 0.5, -1.3, 0.95, -0.95, 0.75, -0.35, 0.2, 0, -0.2, 0], x, y, s);
  solid(ctx, pal.card, fan, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, fan, Math.min(0.7 * eye.px, 0.03));
    for (let k = 0; k < 5; k++) lash(ctx, x + (k - 2) * 0.03, y - 0.02, x + (k - 2) * 0.062, y - (1.24 - 0.07 * (k - 2) ** 2) * s, 0.4 * eye.px);
  });
}

function starfish(ctx, x, y, turn, seed, near, pal, eye) {
  const line = [];
  for (let k = 0; k <= 10; k++) {
    const a = (k / 10) * TAU + speck(seed, 2);
    const r = k % 2 ? 0.07 : 0.23 + 0.03 * speck(k % 10, seed);
    line.push(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.75);
  }
  solid(ctx, pal.red, line, 0.75 * near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, line, Math.min(0.7 * eye.px, 0.03));
    for (let k = 0; k < 10; k += 2) lash(ctx, x, y, mix(x, line[2 * k], 0.75), mix(y, line[2 * k + 1], 0.75), 0.35 * eye.px);
  });
}

function crab(ctx, x, y, turn, seed, near, pal) {
  ink(ctx, pal.ink, near, () => {
    for (const way of [-1, 1]) {
      for (let k = 0; k < 3; k++) swell(ctx, [x + way * 0.1, y - 0.06, x + way * (0.2 + 0.02 * k), y - 0.13 + 0.05 * k, x + way * (0.25 + 0.015 * k), y + 0.02 + 0.04 * k], 0.03, { taper: 0.4 });
      swell(ctx, [x + way * 0.09, y - 0.12, x + way * 0.2, y - 0.2, x + way * 0.17, y - 0.28], 0.04, { taper: 0.2 });
      disc(ctx, x + way * 0.16, y - 0.29, 0.045, 0.055);
    }
    disc(ctx, x, y - 0.08, 0.16, 0.105);
  });
  ink(ctx, pal.red, 0.85 * near, () => disc(ctx, x, y - 0.085, 0.135, 0.08));
  ink(ctx, pal.ink, near, () => { for (const o of [-0.045, 0.045]) disc(ctx, x + o, y - 0.15, 0.018); });
}

function feather(ctx, x, y, turn, seed, near, pal, eye) {
  const vane = soft(eye, [-0.2, 0.02, -0.08, -0.07, 0.14, -0.1, 0.3, -0.08, 0.16, -0.01, -0.05, 0.03, -0.2, 0.02], x, y, 1, turn);
  solid(ctx, white(pal), vane, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, vane, Math.min(0.6 * eye.px, 0.025));
    swell(ctx, put([-0.32, 0.06, -0.1, -0.01, 0.26, -0.075], x, y, 1, turn), 0.5 * eye.px);
  });
}

function driftwood(ctx, { x, y, seed, turn }, pal, eye) {
  const near = eye.see(1.6, 9, 17);
  if (!near) return;
  const s = 0.75 + 0.35 * speck(seed, 3);
  const log = soft(eye, [-1.02, 0.06, -0.96, -0.1, -0.5, -0.13, -0.32, -0.36, -0.22, -0.34, -0.26, -0.14, 0.3, -0.16, 0.62, -0.32, 0.86, -0.56, 0.93, -0.5, 0.78, -0.24, 1.08, -0.14, 1.06, -0.06, 0.6, 0.03, 0, 0.1, -0.6, 0.12, -1.02, 0.06], x, y, s, turn);
  solid(ctx, pal.card, log, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, log, 0.8 * eye.pen);
    for (let k = 0; k < 9; k++) {
      const [a, b] = [mix(-0.9, 0.55, speck(k, seed)), mix(-0.08, 0.08, speck(seed, k))];
      lash(ctx, ...put([a, b, a + 0.35, b - 0.015], x, y, s, turn), 0.45 * eye.px, 0.03);
    }
    disc(ctx, ...put([-0.98, -0.02], x, y, s, turn), 0.035, 0.07);
  });
}

// A boat on the sand, and its owner beside it.
function landed(ctx, { x, y, seed, turn }, pal, eye) {
  const near = eye.see(3, 12, 22);
  if (!near) return;
  ink(ctx, pal.ink, 0.7 * near, () => {
    const gap = eye.gap(3);
    for (let a = Math.ceil(-1.1 / gap) * gap; a < 1.5; a += gap) lash(ctx, x + a, y + 0.24, x + a + 0.34, y + 0.4 + 0.1 * speck(a * 64, seed), 0.45 * eye.px);
  });
  boat(ctx, x, y, 1.45, turn, near, pal, eye, false);
  ink(ctx, pal.ink, near, () => {
    for (const o of [0, 0.34]) {
      swell(ctx, put([-0.9 + o, 0.5, 0.35 + o, -0.42], x, y, 1, turn), 0.06, { taper: 0.2 });
      swell(ctx, put([-0.9 + o, 0.5, -0.62 + o, 0.3], x, y, 1, turn), 0.17, { taper: 0.6 });
    }
  });
  sailor(ctx, x - 2 * turn, y + 0.2, 1.1, { arm: [0.3, 0.2], turn, cap: speck(seed, 4) < 0.5 }, pal, eye);
}

// Nets that hang to dry.
function nets(ctx, { x, y, seed }, pal, eye) {
  const near = eye.see(3, 12, 22);
  if (!near) return;
  const poles = [-1.5, 0.05, 1.45].map((o, k) => [x + o, y + 0.2 * speck(seed, k), 1.35 + 0.2 * speck(k, seed)]);
  ink(ctx, pal.ink, near, () => { for (const [a, b, h] of poles) swell(ctx, [a, b, a + 0.05, b - h], 0.1, { taper: 0.3 }); });
  for (let i = 0; i < 2; i++) {
    const [[ax, ay, ah], [bx, by, bh]] = [poles[i], poles[i + 1]];
    const spot = (u, v) => [mix(ax, bx, u) + 0.05, mix(ay - ah + 0.08, by - bh + 0.08, u) + Math.sin(Math.PI * u) * mix(0.18, 0.08, v) + v * (0.82 + 0.14 * lull(u * 2.6, seed + i))];
    const cloth = [...along(8, (u) => spot(u, 0)), ...along(8, (u) => spot(1 - u, 1))];
    solid(ctx, pal.soft, cloth, 0.16 * near);
    ink(ctx, pal.ink, 0.85 * near, () => {
      swell(ctx, along(8, (u) => spot(u, 0)), 0.9 * eye.px, { taper: 0.1 });
      const fine = eye.see(0.17, 1.8, 3.4);
      for (let k = -8; k < 10 && fine; k++) {
        for (const way of [-1, 1]) {
          const from = way > 0 ? k / 10 : (k + 8) / 10;
          const line = [0, 0.25, 0.5, 0.75, 1].filter((v) => from + way * v * 0.8 >= 0 && from + way * v * 0.8 <= 1).flatMap((v) => spot(from + way * v * 0.8, v));
          if (line.length > 2) swell(ctx, line, 0.42 * eye.px * fine, { taper: 0 });
        }
      }
      for (let k = 0; k <= 6; k++) disc(ctx, ...spot(k / 6, 1), 0.05);
    });
  }
}

// What a storm has left of a ship.
function wreck(ctx, { x, y, seed, turn }, pal, eye) {
  const near = eye.see(5, 13, 26);
  if (!near) return;
  const at = (list) => soft(eye, list, x, y, 1, turn);
  const beam = (list, wide) => {
    const line = at(list);
    ink(ctx, pal.ink, near, () => swell(ctx, line, wide + 1.5 * eye.px, { taper: 0.35 }));
    ink(ctx, pal.card, near, () => swell(ctx, line, Math.max(0, wide - 0.6 * eye.px), { taper: 0.35 }));
  };
  const ribs = [-1.75, -1.15, -0.5, 0.2, 0.9, 1.55];
  const high = (k) => (0.75 + 0.75 * speck(seed, k)) * (1 - 0.12 * Math.abs(k - 3));
  // The far side first, then the keel with its stem, and the near side.
  ribs.forEach((a, k) => beam([a + 0.1, -0.25, a + 0.02, -0.75 * high(k), a + 0.16, -1.25 * high(k)], 0.1));
  beam([-2.3, -0.35, -1.2, -0.08, 0.6, -0.08, 1.9, -0.3, 2.35, -1, 2.45, -2], 0.2);
  beam([-0.7, -0.1, -1.25, -1.5, -1.75, -2.75], 0.17);
  ribs.forEach((a, k) => beam([a, -0.02, a - 0.18, 0.3 - 0.35 * high(k), a - 0.1, 0.1 - 1.05 * high(k)], 0.13));
  for (const [a, b, c] of [[-1.95, 0.35, 0.12], [-0.7, 1.75, -0.12], [-1.4, 1, -0.38]]) beam([a, c, (a + b) / 2, c + 0.07, b, c - 0.05], 0.15);
  ink(ctx, pal.ink, near, () => {
    lash(ctx, ...put([-1.75, -2.75, -0.2, -0.3], x, y, 1, turn), 0.6 * eye.px, -0.1);
    lash(ctx, ...put([-1.6, -2.3, -2.25, -0.4], x, y, 1, turn), 0.6 * eye.px, 0.1);
    for (let k = 0; k < 16; k++) lash(ctx, x + mix(-2.4, 2.2, speck(k, seed)), y + 0.12 + 0.3 * speck(seed, k), x + mix(-2.4, 2.2, speck(k, seed)) + 0.4, y + 0.14 + 0.3 * speck(seed, k), 0.5 * eye.px, 0.1);
  });
  perch(ctx, x + 2.45 * turn, y - 2, 0.6, -turn, pal, eye);
  collar(ctx, x, y + 0.12, 1.7, seed, pal, eye, { deep: 0.1, rings: 0 });
}

// Somebody small has built it, and the tide is on its way.
function castle(ctx, { x, y, seed, turn }, pal, eye) {
  const near = eye.see(1.1, 9, 17);
  if (!near) return;
  const walls = [
    -0.5, 0, -0.44, -0.4, -0.5, -0.4, -0.5, -0.52, -0.4, -0.52, -0.4, -0.46, -0.32, -0.46, -0.32, -0.52, -0.22, -0.52, -0.22, -0.4,
    -0.27, -0.4, -0.27, -0.3, -0.12, -0.3, -0.1, -0.62, -0.17, -0.62, -0.17, -0.75, -0.07, -0.75, -0.07, -0.68, 0.05, -0.68, 0.05, -0.75,
    0.15, -0.75, 0.15, -0.62, 0.1, -0.62, 0.12, -0.28, 0.27, -0.28, 0.27, -0.42, 0.24, -0.42, 0.24, -0.53, 0.33, -0.53, 0.33, -0.48,
    0.42, -0.48, 0.42, -0.53, 0.5, -0.53, 0.5, -0.42, 0.46, -0.42, 0.54, 0,
  ];
  const line = put(walls, x, y, 1, turn);
  solid(ctx, pal.land, line, near);
  solid(ctx, pal.shade, line, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, line, Math.min(0.75 * eye.pen, 0.05));
    swell(ctx, put([0, -0.7, 0, -1.02], x, y, 1, turn), 0.03, { taper: 0 });
    trace(ctx, put([-0.07, 0, -0.07, -0.13, 0, -0.18, 0.07, -0.13, 0.07, 0], x, y, 1, turn));
    ctx.closePath();
    for (let k = 0; k < 14; k++) disc(ctx, x + mix(-0.42, 0.46, speck(k, seed)), y - 0.24 * speck(seed, k), 0.35 * eye.px);
  });
  solid(ctx, pal.red, put([0, -1.02, 0.26, -0.95, 0, -0.87], x, y, 1, turn), near);
  sailor(ctx, x - 0.95 * turn, y + 0.12, 0.68, { arm: [0.35, 0.2], turn }, pal, eye);
  const pail = put([-0.13, -0.2, 0.13, -0.2, 0.09, 0, -0.09, 0, -0.13, -0.2], x + 0.85 * turn, y + 0.18, 1);
  solid(ctx, pal.card, pail, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, pail, 0.7 * eye.px);
    swell(ctx, along(6, (t) => [x + 0.85 * turn - 0.12 * Math.cos(Math.PI * t), y - 0.02 - 0.14 * Math.sin(Math.PI * t)]), 0.6 * eye.px);
  });
}

// Half in the sand. Whoever hid it did not come back.
function chest(ctx, { x, y, seed, turn }, pal, eye) {
  const near = eye.see(0.9, 8, 15);
  if (!near) return;
  const at = (list) => soft(eye, list, x, y, 1, turn);
  const [lid, box] = [at([-0.42, -0.42, -0.5, -0.66, -0.4, -0.86, 0.26, -0.86, 0.4, -0.66, 0.38, -0.42, -0.42, -0.42]), put([-0.44, -0.4, 0.42, -0.4, 0.4, 0.06, -0.38, 0.02, -0.44, -0.4], x, y, 1, turn)];
  const warm = warmth(eye);
  solid(ctx, dyed(pal.card, 'pale', warm, pal), lid, near);
  solid(ctx, pal.soft, lid, 0.45 * near);
  solid(ctx, dyed(pal.card, 'pale', warm, pal), box, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, lid, 0.8 * eye.pen);
    contour(ctx, box, 0.9 * eye.pen);
    for (const a of [-0.28, 0.24]) swell(ctx, put([a, -0.4, a, 0.03], x, y, 1, turn), 0.05, { taper: 0 });
    swell(ctx, put([-0.42, -0.2, 0.4, -0.18], x, y, 1, turn), 0.5 * eye.px);
    disc(ctx, x, y - 0.3, 0.05);
    for (let k = 0; k < 9; k++) disc(ctx, x + mix(-0.34, 0.32, speck(k, seed)), y - 0.42 - 0.06 * speck(seed, k), 0.055, 0.035);
    // The spade is still there.
    swell(ctx, put([0.9, 0.05, 0.78, -0.95], x, y, 1, turn), 0.06, { taper: 0 });
    swell(ctx, put([0.68, -0.94, 0.88, -0.97], x, y, 1, turn), 0.05, { taper: 0 });
    swell(ctx, put([0.92, 0.12, 0.87, -0.22], x, y, 1, turn), 0.2, { taper: 0.1 });
  });
  ink(ctx, dyed(pal.card, 'corn', warm, pal), near, () => { for (let k = 0; k < 9; k++) disc(ctx, x + mix(-0.34, 0.32, speck(k, seed)), y - 0.42 - 0.06 * speck(seed, k), 0.035, 0.018); });
  const mound = at([-0.75, 0.12, -0.5, -0.02, -0.2, 0.04, 0.1, -0.03, 0.45, 0.03, 0.7, 0.12]);
  solid(ctx, pal.land, mound, near);
  ink(ctx, pal.ink, near, () => swell(ctx, mound, 0.7 * eye.pen));
}

function reeds(ctx, { x, y, seed }, pal, eye) {
  const near = eye.see(1.3, 5, 11);
  if (!near) return;
  const many = 9 + Math.floor(12 * speck(seed, 3));
  const wide = 0.05 * many;
  ink(ctx, pal.ink, 0.9 * near, () => {
    for (let k = 0; k < many; k++) {
      const u = 2 * speck(k, seed) - 1;
      const [a, b] = [x + u * wide, y + 0.22 * (speck(seed, k + 40) - 0.4)];
      const h = (0.65 + 0.85 * speck(seed, k)) * (1 - 0.35 * u * u);
      const lean = 0.24 * u + 0.2 * (speck(k, 6) - 0.4);
      flick(ctx, a, b, a + lean, b - h, Math.max(0.055, 0.8 * eye.px), 0.1 * u);
      if (k % 4 === 1) {
        // A bulrush.
        const [p, q] = [a + lean * 0.8, b - h * 1.12];
        swell(ctx, [a, b, a + lean * 0.4, b - h * 0.6, p, q - 0.3], Math.max(0.03, 0.5 * eye.px), { taper: 0 });
        swell(ctx, [p, q, p + 0.01, q - 0.24], 0.12, { taper: 0.25 });
      } else if (k % 4 === 3) flick(ctx, a + lean * 0.5, b - h * 0.6, a + lean + 0.3 * Math.sign(u), b - h * 0.45, 0.05, 0.3 * Math.sign(u));
    }
    for (let k = 0; k < 4; k++) lash(ctx, x - wide * mix(0.4, 1.5, speck(k, 7)), y + 0.12 + 0.09 * k, x + wide * mix(0.3, 1.5, speck(7, k)), y + 0.12 + 0.09 * k, 0.55 * eye.px, 0.04);
  });
}

// Water lilies, and who sits on them.
function lilies(ctx, { x, y, seed }, pal, eye) {
  const near = eye.see(0.5, 4, 8);
  if (!near) return;
  const pads = Array.from({ length: 5 + Math.floor(5 * speck(seed, 3)) }, (_, k) => [x + 2.1 * (speck(k, seed) - 0.5), y + 1.15 * (speck(seed, k) - 0.5), 0.17 + 0.13 * speck(k, 4), speck(4, k) * TAU]).sort((a, b) => a[1] - b[1]);
  const leaf = ([a, b, r, open]) => {
    const line = [a, b];
    for (let k = 0; k <= 18; k++) line.push(a + Math.cos(open + 0.25 + (k / 18) * (TAU - 0.5)) * r, b + Math.sin(open + 0.25 + (k / 18) * (TAU - 0.5)) * r * 0.5);
    return [...line, a, b];
  };
  ink(ctx, pal.land, near, () => { for (const p of pads) trace(ctx, leaf(p)); });
  ink(ctx, pal.shade, near, () => { for (const p of pads) trace(ctx, leaf(p)); });
  ink(ctx, pal.ink, near, () => {
    for (const p of pads) {
      contour(ctx, leaf(p), Math.min(0.75 * eye.px, 0.04));
      for (let k = 1; k < 7; k++) {
        const a = p[3] + 0.25 + (k / 7) * (TAU - 0.5);
        lash(ctx, p[0], p[1], p[0] + Math.cos(a) * p[2] * 0.8, p[1] + Math.sin(a) * p[2] * 0.4, 0.35 * eye.px * eye.see(p[2], 3, 6));
      }
    }
  });
  pads.forEach(([a, b, r], k) => {
    if (k % 4 === 2) bloom(ctx, a + 0.4 * r, b - 0.05, near, pal, eye);
    else if (k === 3 && speck(seed, 8) < 0.3) frog(ctx, a, b + 0.02, near, pal, eye);
  });
}

function bloom(ctx, x, y, near, pal, eye) {
  for (const list of [[-0.8, -0.35, 0, 0.35, 0.8], [-0.45, 0, 0.45]]) {
    for (const a of list) {
      const leaf = soft(eye, [0, 0, -0.05 + 0.1 * a, -0.12, 0.17 * a, -0.24 + 0.09 * Math.abs(a), 0.06 + 0.1 * a, -0.1, 0, 0], x, y, 1);
      solid(ctx, white(pal), leaf, near);
      ink(ctx, pal.ink, near, () => contour(ctx, leaf, Math.min(0.5 * eye.px, 0.02)));
    }
  }
}

function frog(ctx, x, y, near, pal, eye) {
  const body = soft(eye, [-0.17, 0, -0.18, -0.1, -0.06, -0.17, 0.02, -0.24, 0.07, -0.29, 0.13, -0.25, 0.2, -0.18, 0.12, -0.11, 0.1, 0, -0.17, 0], x, y, 1);
  solid(ctx, pal.card, body, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, body, Math.min(0.7 * eye.px, 0.03));
    disc(ctx, x + 0.085, y - 0.24, 0.018);
    swell(ctx, soft(eye, [-0.12, -0.01, -0.02, -0.1, -0.14, -0.11, -0.2, 0.01, -0.06, 0.015], x, y, 1), 0.6 * eye.px);
  });
}

// She swims ahead, and the small ones follow her in a line.
function ducks(ctx, { x, y, seed, turn }, pal, eye) {
  const many = 3 + Math.floor(4 * speck(seed, 3));
  for (let k = many; k > 0; k--) duck(ctx, x - turn * (0.35 + 0.36 * k), y + 0.12 * Math.sin(k * 1.3 + seed), 0.27, turn, false, pal, eye);
  duck(ctx, x, y, 0.72, turn, speck(seed, 4) < 0.5, pal, eye);
}

function duck(ctx, x, y, s, turn, drake, pal, eye) {
  const near = eye.see(s, 5, 10);
  if (!near || stand(ctx, s < 0.5 ? AFIELD.duckling : YARD.duck, x, y, pal, eye, { size: s < 0.5 ? 1 : 1.2, turn, wide: 0 })) return;
  const body = soft(eye, [-0.52, -0.26, -0.3, -0.2, 0, -0.27, 0.16, -0.32, 0.2, -0.48, 0.3, -0.58, 0.43, -0.54, 0.47, -0.46, 0.6, -0.42, 0.44, -0.38, 0.4, -0.26, 0.43, -0.1, 0.24, 0.03, -0.2, 0.03, -0.4, -0.05, -0.52, -0.26], x, y, s, turn);
  solid(ctx, pal.card, body, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, body, Math.min(0.85 * eye.px, 0.07 * s));
    disc(ctx, ...put([0.36, -0.49], x, y, s, turn), 0.024 * s);
    if (drake) {
      trace(ctx, soft(eye, [0.18, -0.4, 0.21, -0.5, 0.31, -0.57, 0.43, -0.53, 0.45, -0.44, 0.39, -0.35, 0.18, -0.4], x, y, s, turn));
      ctx.closePath();
    }
    const fine = eye.see(s, 11, 20);
    if (!fine) return;
    swell(ctx, soft(eye, [0.14, -0.18, 0, -0.04, -0.26, -0.06, -0.44, -0.2], x, y, s, turn), 0.6 * eye.px * fine);
    for (let k = 0; k < 6; k++) lash(ctx, ...put([0.04 - 0.07 * k, -0.17, -0.06 - 0.07 * k, -0.08], x, y, s, turn), 0.45 * eye.px * fine, 0.2);
  });
  collar(ctx, x, y + 0.02, 0.34 * s, Math.round(x * 7), pal, eye, { deep: 0.12 });
}

function swans(ctx, { x, y, seed, turn }, pal, eye) {
  const near = eye.see(1.4, 7, 14);
  if (!near) return;
  const pair = speck(seed, 3) < 0.6 ? [[0, 0, turn], [-1.9 * turn, 0.5, turn]] : [[0, 0, turn]];
  for (const [a, b, way] of pair) {
    if (stand(ctx, AFIELD.swan, x + a, y + b, pal, eye, { size: 1.3, turn: way, wide: 0 })) continue;
    const at = (list) => soft(eye, list, x + a, y + b, 1.3, way);
    const bird = at([-0.56, -0.34, -0.36, -0.27, -0.12, -0.34, 0.1, -0.24, 0.22, -0.2, 0.28, -0.38, 0.2, -0.6, 0.22, -0.8, 0.34, -0.88, 0.45, -0.83, 0.58, -0.7, 0.46, -0.72, 0.36, -0.75, 0.32, -0.64, 0.41, -0.42, 0.42, -0.16, 0.3, 0, -0.1, 0.03, -0.4, -0.05, -0.56, -0.34]);
    solid(ctx, white(pal), bird, near);
    if (pal.paint === 'screen') solid(ctx, pal.sheet, bird, 0.35 * near);
    ink(ctx, pal.ink, near, () => {
      contour(ctx, bird, Math.min(0.9 * eye.px, 0.05));
      for (const line of [[0.12, -0.2, -0.06, -0.08, -0.3, -0.12, -0.5, -0.3], [0.06, -0.2, -0.1, -0.15, -0.28, -0.18, -0.4, -0.27]]) swell(ctx, at(line), 0.6 * eye.px);
      trace(ctx, put([0.47, -0.8, 0.6, -0.69, 0.46, -0.73], x + a, y + b, 1.3, way));
      ctx.closePath();
      for (let k = 0; k < 5; k++) lash(ctx, ...put([-0.1 - 0.07 * k, -0.2 - 0.01 * k, -0.2 - 0.07 * k, -0.13 - 0.02 * k], x + a, y + b, 1.3, way), 0.4 * eye.px * eye.see(1.3, 20, 34));
    });
    collar(ctx, x + a, y + b + 0.02, 0.5, seed + a, pal, eye, { deep: 0.12 });
  }
}

// He has stood there all morning.
function heron(ctx, { x, y, turn }, pal, eye) {
  const near = eye.see(1.4, 8, 15);
  if (!near || stand(ctx, AFIELD.heron, x, y, pal, eye, { size: 1.2, turn, wide: 0 })) return;
  const at = (list) => soft(eye, list, x, y, 1.45, turn);
  const bird = at([-0.36, -0.32, -0.22, -0.46, 0, -0.55, 0.07, -0.66, 0.01, -0.79, 0.05, -0.93, 0.15, -0.98, 0.25, -0.94, 0.54, -0.87, 0.25, -0.885, 0.15, -0.87, 0.12, -0.78, 0.19, -0.66, 0.16, -0.5, 0.04, -0.38, -0.12, -0.33, -0.36, -0.32]);
  ink(ctx, pal.ink, near, () => { for (const [a, b] of [[-0.03, 0], [0.05, 0.03]]) swell(ctx, put([a, -0.38, a + 0.03, -0.18, a, b], x, y, 1.45, turn), 0.035, { taper: 0 }); });
  solid(ctx, pal.card, bird, near);
  solid(ctx, pal.shade, bird, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, bird, Math.min(0.85 * eye.px, 0.05));
    flick(ctx, ...put([0.13, -0.95, -0.12, -0.9], x, y, 1.45, turn), 0.05, 0.1);
    disc(ctx, ...put([0.17, -0.93], x, y, 1.45, turn), 0.02);
    for (const line of [[0.1, -0.5, -0.06, -0.42, -0.36, -0.32], [0.04, -0.52, -0.1, -0.47, -0.28, -0.36]]) swell(ctx, at(line), 0.6 * eye.px);
    for (let k = 0; k < 4; k++) lash(ctx, x - 0.3 + 0.12 * k, y + 0.04 + 0.05 * k, x + 0.35 + 0.1 * k, y + 0.04 + 0.05 * k, 0.5 * eye.px);
  });
}

// A boy at the end of a jetty, who hopes for a fish.
function angler(ctx, { x, y, seed, turn, out: [ox, oy] }, pal, eye) {
  const near = eye.see(2.6, 12, 22);
  if (!near) return;
  const [ex, ey] = [x + ox * 2.6, y + oy * 2.1 + 0.2];
  jetty(ctx, x - ox * 0.4, y - oy * 0.4, ex, ey, near, pal, eye);
  const [sx, sy] = [mix(x, ex, 0.86), mix(y, ey, 0.86)];
  sailor(ctx, sx, sy, 0.95, { arm: [0.3, 0.02], turn, cap: speck(seed, 5) < 0.4 }, pal, eye);
  const [tx, ty, fx, fy] = [sx + 1.75 * turn, sy - 1.45, sx + 2.1 * turn, sy + 0.95];
  ink(ctx, pal.ink, near, () => {
    swell(ctx, bend([sx + 0.24 * turn, sy - 0.6, sx + 1.05 * turn, sy - 1.2, tx, ty], 5 * eye.px), Math.max(0.045, 0.7 * eye.px), { taper: 0.4, from: 0.6 });
    lash(ctx, tx, ty, fx, fy, 0.35 * eye.px, -0.06 * turn);
    disc(ctx, fx, fy, 0.05);
    for (const r of [0.16, 0.3, 0.46]) swell(ctx, along(14, (t) => [fx + Math.cos(t * TAU) * r, fy + 0.03 + Math.sin(t * TAU) * r * 0.32]), 0.5 * eye.px);
  });
}
