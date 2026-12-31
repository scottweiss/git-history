// Growth rings: the trunk seen from its end. Every merge is a ring, thicker the
// more it changed, and thickest on the side of the areas it changed. So the
// outline slowly takes the shape of the work. No drawing and no network here.
//
// Positions are measured from the middle of the wood, with y going up.

import { Feed } from './feed.js';
import { chance, ease, settle, towards } from './scene.js';

export const SIZE = 600;
export const SIDES = 720; // directions in which the edge of each ring is known
export const KEEP = 40; // rings in the wood at once

const ROOM = 268; // how far from the middle the wood may reach
const CLOSEST = 3; // most a small piece is enlarged
const COOLDOWN = 1.5; // seconds between two events
const GROW = 9; // seconds for a ring to grow all the way round
const FRESH = 40; // and for it to darken to the color of the rest
export const PULSE = 5; // seconds for a commit to pass through the wood
const TAU = 2 * Math.PI;

const thickness = (lines) => 1.8 + 1.25 * Math.log2(1 + lines / 20);
const knotSize = (commits) => 8 + Math.min(12, 3 * Math.log2(1 + commits));
// Work that was open for hours leaves a knot behind; quick work leaves none.
const scarSize = (hours) => (hours < 1 ? 0 : Math.min(9, 1.8 * Math.log2(1 + hours)));
const apart = (a, b) => Math.abs(((a - b + Math.PI * 5) % TAU) - Math.PI);

export class Rings extends Feed {
  rings = []; // merged work, oldest first
  knots = []; // open branches at the edge, and the scars of long ones inside
  pulses = [];
  places = []; // the direction and width of each area
  bounds = new Float32Array(SIDES); // the edge of the pith, then of each ring
  pith = 6;
  view = { x: 0, y: 0, zoom: 1, vx: 0, vy: 0, vz: 0 };
  turn = 0; // changes whenever `bounds` does
  last = null; // when the newest ring was merged

  apply(snapshot, now) {
    this.#divide(snapshot.areas ?? []);
    const fresh = super.apply(snapshot, now);
    for (const l of this.open()) {
      const now = snapshot.lines.find((o) => o.id === l.id);
      if (now) l.areas = now.areas ?? [];
    }
    return fresh;
  }

  open() {
    return this.knots.filter((k) => !k.ring && !k.closed);
  }

  tick(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.queue.length && !this.cooldown && !this.rings.some((r) => r.t < 0.7)) this.#next();

    let moved = false;
    this.rings.forEach((r, i) => {
      const old = i < this.rings.length - KEEP;
      moved ||= r.t < 1 || old;
      r.t = towards(r.t, 1, dt / GROW);
      r.fresh = towards(r.fresh, 0, dt / FRESH);
      if (old) r.left = towards(r.left, 0, dt / GROW);
    });
    if (this.rings[0]?.left === 0) this.rings.shift();
    if (moved) this.#measure();

    for (const k of this.knots) {
      settle(k, 'r', 'rv', k.closed ? 0 : k.size, dt, k.ring ? 0.6 : 1.4);
      k.p = towards(k.p, k.pr ? 1 : 0, dt / 2.5);
      k.out = towards(k.out, k.ring ? 0 : 1, dt / 4);
    }
    this.knots = this.knots.filter((k) => !(k.r === 0 && (k.closed || (k.ring && !k.size))) && !(k.ring && !this.rings.includes(k.ring)));
    for (const p of this.pulses) p.t += dt;
    this.pulses = this.pulses.filter((p) => p.t < PULSE);

    const fit = this.#fit();
    settle(this.view, 'x', 'vx', fit.x, dt, 0.5);
    settle(this.view, 'y', 'vy', fit.y, dt, 0.5);
    settle(this.view, 'zoom', 'vz', fit.zoom, dt, 0.5);
  }

  // False once only the light still moves.
  get active() {
    const fit = this.#fit();
    return (
      this.queue.length > 0 ||
      this.pulses.length > 0 ||
      this.rings.length > KEEP ||
      this.rings.some((r) => r.t < 1 || r.fresh > 0) ||
      ['x', 'y', 'zoom'].some((k) => this.view[k] !== fit[k]) ||
      this.knots.some((k) => k.closed || k.r !== k.size || k.p !== (k.pr ? 1 : 0) || k.out !== (k.ring ? 0 : 1))
    );
  }

  // Where a knot is: at the edge while open, and then where the wood closed
  // over it.
  spot(k) {
    const row = k.ring ? this.rings.indexOf(k.ring) : this.rings.length;
    const far = this.#edge(row, k.angle) - 0.35 * k.r * ease(k.out);
    return { x: Math.cos(k.angle) * far, y: Math.sin(k.angle) * far };
  }

  #edge(row, angle) {
    return this.bounds[row * SIDES + (Math.round(((angle + TAU) / TAU) * SIDES) % SIDES)];
  }

  // Gives each area a share of the circle, wider the more often it changes.
  #divide(sizes) {
    const wide = sizes.map(Math.sqrt);
    const all = wide.reduce((a, b) => a + b, 0);
    let at = Math.PI / 2;
    this.places = wide.map((w) => {
      const half = (w / all) * Math.PI;
      at += 2 * half;
      return { angle: (at - half) % TAU, half };
    });
  }

  // How a ring's thickness varies with direction. It averages 1.
  #profile(item) {
    const areas = (item.areas ?? []).filter(([a]) => this.places[a]);
    const all = areas.reduce((n, [, lines]) => n + Math.sqrt(lines), 0);
    const out = new Float32Array(SIDES);
    const [a, b] = [chance(item.id, 'a') * TAU, chance(item.id, 'b') * TAU];
    let sum = 0;
    for (let i = 0; i < SIDES; i++) {
      const angle = (i / SIDES) * TAU;
      let v = 0.42 + 0.09 * Math.sin(2 * angle + a) + 0.06 * Math.sin(5 * angle + b);
      for (const [area, lines] of areas) {
        const { angle: to, half } = this.places[area];
        const tight = 1 / Math.max(0.35, half * 1.15) ** 2;
        v += 1.9 * (Math.sqrt(lines) / all) * Math.exp(tight * (Math.cos(angle - to) - 1)) * Math.sqrt(tight);
      }
      out[i] = v;
      sum += v;
    }
    return out.map((v) => (v * SIDES) / sum);
  }

  #ring(item, more = {}) {
    const lines = (item.added ?? 0) + (item.deleted ?? 0);
    const quiet = this.last === null ? 0 : Math.max(0, item.at - this.last) / 36e5;
    this.last = item.at;
    const main = [...(item.areas ?? [])].sort((a, b) => b[1] - a[1])[0];
    const r = {
      id: item.id,
      color: item.color,
      thick: thickness(lines),
      profile: this.#profile(item),
      from: this.places[main?.[0]]?.angle ?? chance(item.id, 'from') * TAU,
      grain: Math.min(9, 1 + Math.round(1.7 * Math.log2(Math.max(1, item.files ?? 1)))), // fine lines inside it
      quiet: Math.min(1, Math.log2(1 + quiet) / 4), // the dark line before it
      cut: lines ? item.deleted / lines : 0,
      seed: chance(item.id, 'seed'),
      t: 0,
      fresh: 1,
      left: 1,
      ...more,
    };
    this.rings.push(r);
    return r;
  }

  #measure() {
    const { rings } = this;
    if (this.bounds.length !== (rings.length + 1) * SIDES) this.bounds = new Float32Array((rings.length + 1) * SIDES);
    this.bounds.fill(this.pith, 0, SIDES);
    rings.forEach((r, j) => {
      const left = r.thick * ease(r.left);
      for (let i = 0; i < SIDES; i++) {
        // It starts where the work was and closes on the far side.
        const late = r.t < 1 ? apart((i / SIDES) * TAU, r.from) / Math.PI : 0;
        const grown = r.t < 1 ? ease(r.t * 1.8 - 0.8 * late) : 1;
        this.bounds[(j + 1) * SIDES + i] = this.bounds[j * SIDES + i] + left * r.profile[i] * grown;
      }
    });
    this.turn++;
  }

  // What to look at so that all of it is in view, whichever way it is turned.
  #fit() {
    const edge = this.rings.length * SIDES;
    let [left, right, low, high] = [0, 0, 0, 0];
    const points = [];
    for (let i = 0; i < SIDES; i += 8) {
      const far = this.bounds[edge + i] + 4;
      points.push([Math.cos((i / SIDES) * TAU) * far, Math.sin((i / SIDES) * TAU) * far]);
    }
    for (const k of this.knots) {
      if (k.ring || k.closed) continue;
      const far = this.#edge(this.rings.length, k.angle) + 0.8 * k.size;
      points.push([Math.cos(k.angle) * far, Math.sin(k.angle) * far]);
    }
    for (const [x, y] of points) {
      [left, right] = [Math.min(left, x), Math.max(right, x)];
      [low, high] = [Math.min(low, y), Math.max(high, y)];
    }
    const [x, y] = [(left + right) / 2, (low + high) / 2];
    const far = Math.max(...points.map((p) => Math.hypot(p[0] - x, p[1] - y)));
    return { x, y, zoom: Math.min(CLOSEST, ROOM / far) };
  }

  // Finds a free direction for an open branch, as near to its work as it can.
  #aim(item) {
    const main = [...(item.areas ?? [])].sort((a, b) => b[1] - a[1])[0];
    const place = this.places[main?.[0]];
    const want = place ? place.angle + (chance(item.id, 'aim') - 0.5) * place.half : chance(item.id, 'aim') * TAU;
    const others = this.open();
    let best = null;
    for (let i = 0; i < 48; i++) {
      const angle = (want + (i / 48) * TAU) % TAU;
      let cost = apart(angle, want);
      for (const o of others) cost += 6 * Math.max(0, 1 - apart(angle, o.angle) / 0.34);
      if (!best || cost < best.cost) best = { cost, angle };
    }
    return best.angle;
  }

  #knot(item, more = {}) {
    this.knots.push({
      id: item.id,
      color: item.color,
      head: item.head,
      commits: item.commits,
      areas: item.areas ?? [],
      pr: Boolean(item.pr),
      angle: this.#aim(item),
      size: knotSize(item.commits),
      r: 0,
      rv: 0,
      p: item.pr ? 1 : 0,
      out: 1,
      closed: false,
      ring: null, // the ring that closed over it
      ...more,
    });
  }

  // Leaves a scar where long work was closed over, clear of the pith and of the
  // other scars. There may be no room for one.
  #scar(item, ring, more) {
    const row = this.rings.indexOf(ring);
    const others = this.knots.filter((k) => k.ring).map((k) => ({ ...this.spot(k), size: k.size }));
    for (let i = 0; i < 24; i++) {
      const angle = (ring.from + (chance(item.id, `scar${i}`) - 0.5) * (0.8 + i * 0.12) + TAU) % TAU;
      const far = this.#edge(row, angle);
      const size = Math.min(scarSize(item.hours), 0.26 * far);
      const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far];
      if (size < 1.5 || far < this.pith + 2 * size) continue;
      if (others.some((o) => Math.hypot(o.x - x, o.y - y) < 2.4 * (o.size + size))) continue;
      this.#knot(item, { ring, size, pr: true, p: 1, out: 0, angle, ...more?.(size) });
      return;
    }
  }

  #pulse(x, y, color) {
    this.pulses = [...this.pulses.slice(-3), { x, y, color, t: 0 }];
  }

  #next() {
    const e = this.queue.shift();
    this.cooldown = COOLDOWN;
    const k = this.open().find((o) => o.id === e.id);
    if (e.type === 'open') this.#knot(e.item);
    else if (e.type === 'merge') {
      const ring = this.#ring(e.item);
      this.#measure();
      if (k) Object.assign(k, { ring, size: scarSize(e.item.hours), pr: true });
      else this.#scar(e.item, ring);
    } else if (e.id === null) this.#pulse(0, 0, null);
    else if (k) {
      k.size = knotSize(k.commits);
      const { x, y } = this.spot(k);
      this.#pulse(x, y, k.color);
    }
  }

  // Lays out the present state, grown and at rest.
  layout(snapshot) {
    Object.assign(this, { rings: [], knots: [], pulses: [], last: null });
    this.pith = 5 + Math.min(12, 2 * Math.log2(1 + (snapshot.merges.length ? 0 : snapshot.trunk.ahead)));
    for (const m of [...snapshot.merges].sort((a, b) => a.at - b.at).slice(-KEEP)) {
      this.#ring(m, { t: 1, fresh: 0 });
    }
    this.#measure();
    const items = new Map(snapshot.merges.map((m) => [m.id, m]));
    for (const ring of this.rings) this.#scar(items.get(ring.id), ring, (r) => ({ r }));
    for (const l of snapshot.lines) this.#knot(l, { r: knotSize(l.commits) });
    Object.assign(this.view, this.#fit(), { vx: 0, vy: 0, vz: 0 });
  }
}
