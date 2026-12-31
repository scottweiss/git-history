// Marbled ink: the repo seen from above, as drops on still water. No drawing
// and no network here, so it can be tested on its own.
//
// Water cannot be squeezed, so a drop landing at C with radius R moves every
// point P to C + (P - C) * sqrt(1 + R² / |P - C|²). That keeps the area of every
// earlier drop exactly, which is what stretches old work into thin rings.
//
// Everything about a drop comes from its own id and numbers, and a drop is only
// ever moved by later ones. So the picture is the same after a reload, and
// letting go of the oldest drop does not disturb the rest.
//
// Positions are measured from the middle of the print.

import { Feed } from './feed.js';
import { chance, ease, radius, settle, towards } from './scene.js';

export const SIZE = 600;

const ROOM = 272; // how far from the middle anything may be drawn
const CLOSEST = 2.2; // most a small print is enlarged
const KEEP = 40; // drops on the water at once
const PALING = 14; // the oldest this many grow paler, until they are gone
const EDGE = 4; // longest side of an outline before it is split
const SPREAD = 62; // how far from the middle a drop may land
const GAP = 12; // clear water around an open branch
const COOLDOWN = 1.5; // seconds between two events
const LAND = 3; // seconds for a drop to spread
const TURN = 6; // and for the water to stop turning after it
const RIPPLE = 3.2; // and for a ripple to pass
const BINS = 72; // directions in which the edge of the ink is known

const floatRadius = (commits) => 7 + Math.min(11, 2.6 * Math.log2(1 + commits));
const heartRadius = (ahead) => 5 + Math.min(11, 2 * Math.log2(1 + ahead));

// How each kind of movement shifts a list of points, in place.
const MOVES = {
  drop(m, p) {
    const area = (m.r * ease(m.t / LAND)) ** 2;
    if (!area) return;
    for (let i = 0; i < p.length; i += 2) {
      const dx = p[i] - m.x;
      const dy = p[i + 1] - m.y;
      const s = Math.sqrt(1 + area / Math.max(1e-6, dx * dx + dy * dy));
      p[i] = m.x + dx * s;
      p[i + 1] = m.y + dy * s;
    }
  },
  // Turning by an amount that depends only on the distance keeps areas too.
  turn(m, p) {
    const angle = m.angle * ease(m.t / TURN);
    if (!angle) return;
    for (let i = 0; i < p.length; i += 2) {
      const dx = p[i] - m.x;
      const dy = p[i + 1] - m.y;
      const a = angle * Math.exp(-(dx * dx + dy * dy) / (m.reach * m.reach));
      const c = Math.cos(a);
      const s = Math.sin(a);
      p[i] = m.x + dx * c - dy * s;
      p[i + 1] = m.y + dx * s + dy * c;
    }
  },
  // A ripple rocks what it passes and leaves it where it was.
  ripple(m, p) {
    const { front, height } = crest(m);
    for (let i = 0; i < p.length; i += 2) {
      const dx = p[i] - m.x;
      const dy = p[i + 1] - m.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      const s = 1 + (height * Math.min(1, d / 30) * Math.exp(-(((d - front) / 30) ** 2))) / d;
      p[i] = m.x + dx * s;
      p[i + 1] = m.y + dy * s;
    }
  },
};
const SPANS = { drop: LAND, turn: TURN, ripple: RIPPLE };

// Where a ripple is, and how strong it still is.
export function crest(m) {
  const k = Math.min(1, m.t / RIPPLE);
  return { front: m.reach * (1 - (1 - k) ** 2), height: m.height * (1 - k) ** 1.5 * Math.min(1, k * 8), k };
}

export class Ink extends Feed {
  drops = []; // merged work, oldest first
  floats = []; // open branches, waiting around the ink
  moves = []; // what the water is doing now, in order
  count = 0;
  edge = new Float64Array(BINS); // how far the ink reaches in each direction
  heart = { r: 0, v: 0, to: 0 }; // the trunk, only shown until something merges
  view = { x: 0, y: 0, zoom: 1, vx: 0, vy: 0, vz: 0 };
  last = null; // when the newest drop was merged

  apply(snapshot, now) {
    const fresh = super.apply(snapshot, now);
    this.heart.to = snapshot.merges.length ? 0 : heartRadius(snapshot.trunk.ahead);
    if (fresh) Object.assign(this.heart, { r: this.heart.to, v: 0 });
    return fresh;
  }

  open() {
    return this.floats.filter((l) => !l.landing && !l.closed);
  }

  tick(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    const landing = this.floats.some((l) => l.landing) || this.moves.some((m) => m.type === 'drop');
    if (this.queue.length && !this.cooldown && !landing) this.#next();

    for (const m of this.moves) m.t += dt;
    this.#bake();
    this.drops.forEach((d, i) => (d.s = towards(d.s, this.#strength(i), dt / 5)));
    this.drops = this.drops.filter((d) => d.s > 0);

    for (const l of this.floats) {
      const to = this.#place(l);
      const pace = l.landing ? 1.7 : 0.9;
      settle(l, 'x', 'vx', to.x, dt, pace);
      settle(l, 'y', 'vy', to.y, dt, pace);
      settle(l, 'r', 'rv', l.size, dt, 2);
      l.p = towards(l.p, l.pr || l.landing ? 1 : 0, dt / 2.5);
      if (l.closed) l.fade = towards(l.fade, 0, dt / 5);
      if (l.landing && !l.wet && Math.hypot(l.x - to.x, l.y - to.y) < 5) {
        l.wet = true;
        this.#land(l.landing);
      }
    }
    // Once its ink has spread past it, the drop on top is no longer needed.
    this.floats = this.floats.filter(
      (l) => l.fade > 0 && !(l.wet && this.#spread(l.landing.id) > l.r + 2),
    );
    settle(this.heart, 'r', 'v', this.heart.to, dt, 2);
    const fit = this.#fit();
    settle(this.view, 'x', 'vx', fit.x, dt, 0.7);
    settle(this.view, 'y', 'vy', fit.y, dt, 0.7);
    settle(this.view, 'zoom', 'vz', fit.zoom, dt, 0.7);
  }

  // False once nothing on the print would change, so drawing can stop.
  get active() {
    const fit = this.#fit();
    return (
      this.queue.length > 0 ||
      this.moves.length > 0 ||
      this.heart.r !== this.heart.to ||
      ['x', 'y', 'zoom'].some((k) => this.view[k] !== fit[k]) ||
      this.drops.some((d, i) => d.s !== this.#strength(i)) ||
      this.floats.some((l) => {
        const to = this.#place(l);
        return l.closed || l.landing || l.x !== to.x || l.y !== to.y || l.r !== l.size || l.p !== (l.pr ? 1 : 0);
      })
    );
  }

  // The outlines of a drop as they are at this moment, outermost first. They
  // take turns: clear water, ink, clear water, ink.
  outlines(d) {
    if (!this.moves.length) return d.outlines;
    return d.outlines.map((points) => this.#moved(d, points));
  }

  // Where an open branch is at this moment, rocked by any ripples.
  spot(l) {
    const p = [l.x, l.y];
    for (const m of this.moves) if (m.type === 'ripple') MOVES.ripple(m, p);
    return p;
  }

  #moved(d, points) {
    const p = points.slice();
    for (const m of this.moves) {
      if (m.n > d.born) MOVES[m.type](m, p);
      else if (m.n === d.born) {
        const k = ease(m.t / LAND);
        for (let i = 0; i < p.length; i += 2) {
          p[i] = m.x + (p[i] - m.x) * k;
          p[i + 1] = m.y + (p[i + 1] - m.y) * k;
        }
      }
    }
    return p;
  }

  // Finished movements become part of the outlines.
  #bake() {
    while (this.moves.length && this.moves[0].t >= SPANS[this.moves[0].type]) {
      const m = this.moves.shift();
      if (m.type === 'ripple') continue;
      for (const d of this.drops) if (m.n > d.born) for (const p of d.outlines) MOVES[m.type](m, p);
    }
  }

  // The newest work is at full strength; the oldest pales until it is gone.
  #strength(i) {
    const rank = this.drops.length - 1 - i;
    return Math.max(0, Math.min(1, (KEEP - rank) / PALING));
  }

  #spread(id) {
    const d = this.drops.find((o) => o.id === id);
    if (!d) return Infinity;
    const m = this.moves.find((o) => o.n === d.born);
    return m ? d.r * ease(m.t / LAND) : Infinity;
  }

  // What to look at so that everything is in view, and centered.
  #fit() {
    let [left, right, top, bottom] = [-40, 40, -40, 40];
    const hold = (x, y, r) => {
      left = Math.min(left, x - r);
      right = Math.max(right, x + r);
      top = Math.min(top, y - r);
      bottom = Math.max(bottom, y + r);
    };
    this.edge.forEach((d, b) => hold(d * Math.cos((b / BINS) * 2 * Math.PI), d * Math.sin((b / BINS) * 2 * Math.PI), 0));
    for (const l of this.floats) {
      if (l.landing || l.closed) continue;
      const { x, y } = this.#place(l);
      hold(x, y, l.size);
    }
    return {
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      zoom: Math.min(CLOSEST, (2 * ROOM) / Math.max(right - left, bottom - top)),
    };
  }

  // Where an open branch waits: beside the ink, touching nothing.
  #place(l) {
    if (l.landing) return where(l.landing.id);
    const space = l.size + GAP;
    let far = 30 + space;
    for (let b = 0; b < BINS; b++) {
      const off = (b / BINS) * 2 * Math.PI - l.angle;
      const side = Math.abs(this.edge[b] * Math.sin(off));
      if (Math.cos(off) <= 0 || side >= space) continue;
      far = Math.max(far, this.edge[b] * Math.cos(off) + Math.sqrt(space * space - side * side));
    }
    return { x: Math.cos(l.angle) * far, y: Math.sin(l.angle) * far };
  }

  #add(item, at = {}) {
    let best = null;
    for (let i = 0; i < 24; i++) {
      const angle = ((i + chance(item.id, 'turn')) / 24) * 2 * Math.PI;
      let cost = 0.5 * chance(item.id, i) + this.edge[Math.round((angle / (2 * Math.PI)) * BINS) % BINS] / 300;
      for (const o of this.floats) cost += 2 * Math.max(0, Math.cos(o.angle - angle)) ** 3;
      if (!best || cost < best.cost) best = { cost, angle };
    }
    const size = floatRadius(item.commits);
    const l = {
      id: item.id,
      color: item.color,
      head: item.head,
      commits: item.commits,
      pr: Boolean(item.pr),
      angle: best.angle,
      size,
      r: 0,
      rv: 0,
      vx: 0,
      vy: 0,
      p: 0,
      fade: 1,
      closed: false,
      landing: null, // the merge it is on its way to
      wet: false,
      ...at,
    };
    Object.assign(l, this.#place(l));
    this.floats.push(l);
  }

  #next() {
    const e = this.queue.shift();
    this.cooldown = COOLDOWN;
    const l = this.open().find((o) => o.id === e.id);
    if (e.type === 'open') this.#add(e.item);
    else if (e.type === 'merge') {
      if (l) Object.assign(l, { landing: e.item, size: Math.min(l.size, 0.7 * inkRadius(e.item)) });
      else this.#land(e.item);
    } else if (e.id === null) this.#move({ type: 'ripple', x: 0, y: 0, height: 9, reach: 300, color: null });
    else if (l) {
      l.size = floatRadius(l.commits);
      this.#move({ type: 'ripple', x: l.x, y: l.y, height: 7, reach: 120, color: l.color });
    }
  }

  #move(m) {
    this.moves.push({ t: 0, n: ++this.count, ...m });
    return this.count;
  }

  // Lets a drop fall. Longer-lived work makes a bigger one, more commits stir
  // the water more, and a quiet spell before it leaves more clear water.
  #land(item) {
    const { x, y } = where(item.id);
    const ink = inkRadius(item);
    const quiet = this.last === null ? 0 : Math.max(0, item.at - this.last) / 36e5;
    this.last = item.at;
    const r = ink * Math.sqrt(1.25 + Math.min(0.9, 0.15 * Math.log2(1 + quiet)));
    const born = this.#move({ type: 'drop', x, y, r });
    const outlines = [r, ...bands(item.commits).map((k) => k * ink)].map((size) => circle(x, y, size));
    this.drops.push({ id: item.id, color: item.color, shade: 0.8 + 0.2 * chance(item.id, 'shade'), born, r: ink, outlines, s: 1 });

    const way = chance(item.id, 'way') * 2 * Math.PI;
    const off = 30 + 60 * chance(item.id, 'off');
    this.#move({
      type: 'turn',
      t: -0.6 * LAND, // it starts as the drop comes to rest
      x: x + Math.cos(way) * off,
      y: y + Math.sin(way) * off,
      angle: (chance(item.id, 'sense') < 0.5 ? -1 : 1) * (0.3 + 0.13 * Math.log2(1 + item.commits)),
      reach: 70 + 60 * chance(item.id, 'reach'),
    });
    this.#refine();
  }

  // Splits every outline finely enough to stay smooth once the water is still,
  // and notes how far the ink will then reach.
  #refine() {
    const now = this.moves.map((m) => m.t);
    for (const m of this.moves) m.t = SPANS[m.type];
    this.edge.fill(0);
    this.drops.forEach((d, i) => {
      d.outlines = d.outlines.map((points, k) => {
        let after;
        for (let pass = 0; pass < 8; pass++) {
          after = this.#moved(d, points);
          const finer = split(points, after);
          if (finer.length === points.length) break;
          points = finer;
        }
        if (k === 1 && this.#strength(i) > 0.1) this.#note(after);
        return points;
      });
    });
    this.moves.forEach((m, i) => (m.t = now[i]));
  }

  #note(p) {
    for (let i = 0; i < p.length; i += 2) {
      const b = (Math.round((Math.atan2(p[i + 1], p[i]) / (2 * Math.PI)) * BINS) + BINS) % BINS;
      this.edge[b] = Math.max(this.edge[b], Math.hypot(p[i], p[i + 1]));
    }
  }

  // Lays out the present state, finished and at rest.
  layout(snapshot) {
    Object.assign(this, { drops: [], floats: [], moves: [], last: null });
    this.edge.fill(0);
    for (const m of [...snapshot.merges].sort((a, b) => a.at - b.at).slice(-KEEP)) {
      this.#land(m);
      for (const o of this.moves) o.t = SPANS[o.type];
      this.#bake();
    }
    this.drops.forEach((d, i) => (d.s = this.#strength(i)));
    for (const l of snapshot.lines) this.#add(l, { r: floatRadius(l.commits), p: l.pr ? 1 : 0 });
    Object.assign(this.view, this.#fit(), { vx: 0, vy: 0, vz: 0 });
  }
}

const inkRadius = (item) => 1.5 * radius(item.hours);

// Where a drop lands: near the middle, but seldom right on it.
function where(id) {
  const a = chance(id, 'angle') * 2 * Math.PI;
  const d = SPREAD * Math.sqrt(chance(id, 'far'));
  return { x: Math.cos(a) * d, y: Math.sin(a) * d };
}

// Work of several commits falls as a few drops, one inside another.
const bands = (commits) => (commits < 4 ? [1] : [1, 0.74, 0.6]);

function circle(x, y, r) {
  const n = Math.max(40, Math.ceil((2 * Math.PI * r) / 3));
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    p.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  return p;
}

// Adds a point to each side that would be too long, on a curve through its
// neighbors, and leaves out points that would nearly coincide.
function split(p, after) {
  const n = p.length;
  const out = [];
  let kept = -1;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    if (kept < 0 || Math.hypot(after[i] - after[kept], after[i + 1] - after[kept + 1]) > 0.5) {
      out.push(p[i], p[i + 1]);
      kept = i;
    }
    if (Math.hypot(after[j] - after[i], after[j + 1] - after[i + 1]) <= EDGE) continue;
    const h = (i + n - 2) % n;
    const k = (i + 4) % n;
    const side = Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]);
    const near = Math.max(Math.hypot(p[i] - p[h], p[i + 1] - p[h + 1]), Math.hypot(p[k] - p[j], p[k + 1] - p[j + 1]));
    const w = near < 2.5 * side ? 1 / 16 : 0;
    out.push(
      (p[i] + p[j]) * (0.5 + w) - (p[h] + p[k]) * w,
      (p[i + 1] + p[j + 1]) * (0.5 + w) - (p[h + 1] + p[k + 1]) * w,
    );
  }
  return out;
}
