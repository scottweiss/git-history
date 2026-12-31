// Loom: the threads that hang down are areas of the repo, and every merge is
// woven across them. Its thread lies on top where it changed something and
// hides behind the rest. No drawing and no network here.
//
// Rows are counted upwards from the oldest. `woven` is how many there are, with
// a fraction for the one the shuttle is in the middle of.

import { Feed } from './feed.js';
import { chance, ease, settle, towards } from './scene.js';

export const THREADS = 384; // hanging threads across the screen
export const REPEAT = 8; // the weave repeats after this many threads
export const PLUCK = 4; // seconds for a plucked thread to come to rest

const KEEP = 60; // merges in the cloth at once
const COOLDOWN = 1.2; // seconds between two events
const BEAT = 2.6; // seconds for a loose thread to be beaten into the cloth
const PACE = 2; // rows woven in a second
const SOLID = 8; // fewest threads for an area

const threadSize = (commits) => 1.0 + Math.min(1.1, 0.25 * Math.log2(1 + commits));
const rowsFor = (lines) => 3 + Math.min(24, Math.round(1.7 * Math.log2(1 + lines / 14)));

export class Loom extends Feed {
  cloth = []; // merged work, oldest first
  loose = []; // open branches: threads laid across but not beaten in
  plucks = [];
  threads = new Uint8Array(THREADS); // the area each hanging thread belongs to
  areas = 1;
  woven = 0;
  scroll = 0; // the row shown at the edge of the cloth, which follows `woven`
  scrollV = 0;
  turn = 0; // changes whenever the cloth does
  order = 0;
  last = null;

  apply(snapshot, now) {
    this.#hang(snapshot.areas ?? []);
    const fresh = super.apply(snapshot, now);
    for (const l of this.open()) {
      const now = snapshot.lines.find((o) => o.id === l.id);
      if (now) l.lift = this.#lift(now);
    }
    return fresh;
  }

  open() {
    return this.loose.filter((l) => !l.landing && !l.closed);
  }

  get rows() {
    const top = this.cloth.at(-1);
    return top ? top.at + top.rows.length : 0;
  }

  tick(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    const busy = this.woven < this.rows || this.loose.some((l) => l.landing);
    if (this.queue.length && !this.cooldown && !busy) this.#next();

    this.woven = towards(this.woven, this.rows, dt * PACE);
    settle(this, 'scroll', 'scrollV', this.woven, dt, 1.6);
    if (this.cloth.length > KEEP) {
      this.cloth.shift();
      this.turn++;
    }

    for (const l of this.loose) {
      settle(l, 'y', 'v', this.#height(l), dt, 1);
      settle(l, 'size', 'sizeV', l.to, dt, 1.5);
      l.p = towards(l.p, l.pr || l.landing ? 1 : 0, dt / 2.5);
      l.across = towards(l.across, 1, dt / 4);
      if (l.closed) l.fade = towards(l.fade, 0, dt / 4);
      if (!l.landing) continue;
      l.beat = towards(l.beat, 1, dt / BEAT);
      if (l.beat < 1) continue;
      l.fade = 0;
      this.#weave(l.landing);
      this.woven++; // Its first row is the loose thread itself.
    }
    this.loose = this.loose.filter((l) => l.fade > 0);
    for (const p of this.plucks) p.t += dt;
    this.plucks = this.plucks.filter((p) => p.t < PLUCK);
  }

  // False once only the light and the cloth's own sway still move.
  get active() {
    return (
      this.queue.length > 0 ||
      this.plucks.length > 0 ||
      this.woven !== this.rows ||
      this.scroll !== this.woven ||
      this.loose.some((l) => l.closed || l.landing || l.across < 1 || l.y !== this.#height(l) || l.size !== l.to || l.p !== (l.pr ? 1 : 0))
    );
  }

  // Loose threads wait one above another, the latest nearest to the cloth. It
  // is a share of the space above the cloth.
  #height(l) {
    if (l.closed || l.landing) return l.y;
    const open = this.open();
    const above = open.filter((o) => o.order > l.order).length;
    return 0.16 + (0.66 * (above + 0.5)) / Math.max(3, open.length);
  }

  // Shares out the hanging threads, more to the areas that change more often.
  #hang(sizes) {
    this.areas = Math.max(1, sizes.length);
    if (!sizes.length) return;
    const all = sizes.reduce((n, s) => n + Math.sqrt(s), 0);
    const spare = THREADS - SOLID * sizes.length;
    let [sum, at] = [0, 0];
    sizes.forEach((s, area) => {
      sum += Math.sqrt(s);
      const end = area === sizes.length - 1 ? THREADS : Math.round(SOLID * (area + 1) + (spare * sum) / all);
      this.threads.fill(area, at, end);
      at = end;
    });
  }

  // How many of every eight threads a merge lies on top of, in each area. One
  // is only enough to hold the cloth together; seven nearly covers it.
  #lift(item) {
    const lift = new Float32Array(this.areas).fill(1);
    const areas = (item.areas ?? []).filter(([a]) => a < this.areas);
    const most = Math.max(1, ...areas.map(([, lines]) => lines));
    for (const [a, lines] of areas) lift[a] = 4 + Math.round((3 * Math.log2(1 + lines)) / Math.log2(1 + most));
    if (!areas.length) lift.fill(4);
    return lift;
  }

  #weave(item) {
    const lines = (item.added ?? 0) + (item.deleted ?? 0);
    const quiet = this.last === null ? 0 : Math.max(0, item.at - this.last) / 36e5;
    this.last = item.at;
    const count = rowsFor(lines);
    const cut = lines ? Math.round((count * item.deleted) / lines) : 0;
    // 0 is its own color, 1 the dark thread of deleted lines, spread evenly,
    // and 2 the plain thread of a quiet spell before it.
    const rows = Array.from({ length: count }, (_, i) => (Math.floor(((i + 1) * cut) / count) > Math.floor((i * cut) / count) ? 1 : 0));
    const plain = quiet < 0.75 ? 0 : Math.min(16, Math.round(3.4 * Math.log2(1 + quiet)));
    this.cloth.push({
      id: item.id,
      color: item.color,
      at: this.rows,
      rows: [...Array(plain).fill(2), ...rows],
      lift: this.#lift(item),
      shade: chance(item.id, 'shade'),
      way: chance(item.id, 'way') < 0.5 ? -1 : 1, // which way its diagonals lean
    });
    this.turn++;
  }

  #lay(item, more = {}) {
    this.loose.push({
      id: item.id,
      color: item.color,
      head: item.head,
      commits: item.commits,
      pr: Boolean(item.pr),
      lift: this.#lift(item),
      seed: chance(item.id, 'sway'),
      order: ++this.order,
      to: threadSize(item.commits),
      size: threadSize(item.commits),
      sizeV: 0,
      y: 0.9,
      v: 0,
      p: item.pr ? 1 : 0,
      across: 0, // how much of it has been drawn through
      beat: 0,
      fade: 1,
      closed: false,
      landing: null,
      ...more,
    });
  }

  #next() {
    const e = this.queue.shift();
    this.cooldown = COOLDOWN;
    const l = this.open().find((o) => o.id === e.id);
    if (e.type === 'open') this.#lay(e.item);
    else if (e.type === 'merge') {
      if (l) Object.assign(l, { landing: e.item, lift: this.#lift(e.item) });
      else this.#weave(e.item);
    } else if (e.id === null) this.plucks = [...this.plucks.slice(-3), { lift: new Float32Array(this.areas).fill(4), t: 0 }];
    else if (l) {
      Object.assign(l, { to: threadSize(l.commits), order: ++this.order });
      this.plucks = [...this.plucks.slice(-3), { lift: l.lift, t: 0 }];
    }
  }

  // Lays out the present state, woven and at rest.
  layout(snapshot) {
    Object.assign(this, { cloth: [], loose: [], plucks: [], last: null, order: 0 });
    for (const m of [...snapshot.merges].sort((a, b) => a.at - b.at)) this.#weave(m);
    Object.assign(this, { woven: this.rows, scroll: this.rows, scrollV: 0 });
    for (const l of [...snapshot.lines].reverse()) this.#lay(l, { across: 1 });
    for (const l of this.loose) l.y = this.#height(l);
  }
}

// How far a loose thread has come down, from 0 to 1: slow, then all at once.
export const fallen = (l) => ease(l.beat) ** 2;
