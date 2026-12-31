// The composition and its motion. No drawing and no network here, so it can be
// tested on its own.
//
// Positions along the trunk are "u" values that only grow. `goal` is the u of
// the newest work, and `cam` is the u shown at HEAD, which eases towards it.
// Commits and merges raise the goal; nothing else makes the print move.

import { Feed } from './feed.js';

export const W = 500;
export const H = 600;
export const X0 = 250;
export const TOP = 78;
export const HEAD = 118;
export const BOT = 528;
export const BAR = 10;
export const LANES = [-62, 62, -108, 108, -154, 154, -200, 200];

const STEP = 14; // how far one commit moves the print
const REACH = 36; // how far below the newest merge open branches end
const RANK = 12; // each less recent branch ends this much lower
const GAP = 14; // least space between two circles
const PACE = 0.9; // how briskly things settle
const COOLDOWN = 1.5; // seconds between two events

export const ease = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * t * (t * (6 * t - 15) + 10);
};
// Half a cosine wave: the gentlest bend for the height it has.
const curve = (t) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, t)))) / 2;

// Stable 0..1 number for an id, so the print looks the same after a reload.
export function chance(id, salt) {
  let h = 2166136261;
  for (const ch of `${salt}:${id}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const radius = (hours) => 9 + Math.min(15, 2.1 * Math.log2(1 + Math.max(0, hours || 0)));
const spacing = (id) => GAP + chance(id, 'gap') * 18;
// How much height a branch needs to swing between the trunk and its lane.
const swing = (x) => 54 + Math.abs(x) * 0.45;

export class Scene extends Feed {
  goal = 0;
  cam = 0;
  camV = 0;
  lines = []; // every branch on the print, open or merged
  circles = [];
  turn = 0;

  y(u) {
    return HEAD + this.cam - u;
  }

  // Where a branch is, sideways from the trunk, at a given u.
  x(l, u) {
    if (l.m !== null && u > l.m - l.swing) return l.x * curve((l.m - u) / l.swing);
    return l.x * curve((u - l.f) / l.swing);
  }

  tick(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.queue.length && !this.cooldown && this.goal - this.cam < STEP * 1.5) this.#next();

    settle(this, 'cam', 'camV', this.goal, dt);
    for (const l of this.lines) {
      settle(l, 'tip', 'tipV', this.#target(l), dt);
      l.p = towards(l.p, l.pr ? 1 : 0, dt / 2.5);
      if (l.closed) l.fade = towards(l.fade, 0, dt / 5);
      if (l.m === null || l.tip < l.m - 2) continue;
      if (!l.landed) {
        l.landed = true;
        this.circles.push({ id: l.circle.id, u: l.m, r: l.circle.r, color: l.color, t: 0 });
      }
      l.k = towards(l.k, 1, dt / 5);
    }
    for (const c of this.circles) c.t = Math.min(9, c.t + dt);
    this.lines = this.lines.filter((l) => l.fade > 0 && this.y(l.m ?? l.tip) < BOT);
    this.circles = this.circles.filter((c) => this.y(c.u) < BOT);
  }

  // False once nothing on the print would change, so drawing can stop.
  get active() {
    return (
      this.queue.length > 0 ||
      this.cam !== this.goal ||
      this.circles.some((c) => c.t < 2) ||
      this.lines.some(
        (l) =>
          l.closed ||
          l.tip !== this.#target(l) ||
          l.p !== (l.pr ? 1 : 0) ||
          (l.m !== null && l.k < 1),
      )
    );
  }

  open() {
    return this.lines.filter((l) => l.m === null && !l.closed);
  }

  // Where a branch's end is heading: its merge, or just below the newest work,
  // with the branch that was committed to last out in front.
  #target(l) {
    if (l.m !== null) return l.m;
    if (l.closed) return l.tip;
    const ahead = this.open().filter((o) => o.turn > l.turn).length;
    return Math.max(l.tip, this.goal - REACH - RANK * ahead);
  }

  // Finds the calmest free lane for a branch: near the trunk, crossing little,
  // and not running alongside another. `m` is where it merges, or null while
  // it is open and ends at `end`. `lengths` are how long its straight part may
  // be, best first. Returns null if every lane is taken.
  #place(id, { m = null, end = m, lengths, long = false }) {
    let best = null;
    lengths.forEach((length, i) => {
      for (const x of LANES) {
        const f = end - swing(x) * (m === null ? 1 : 2) - length;
        const taken = this.lines.some(
          (l) => l.x === x && (l.m ?? Infinity) > f + 8 && l.f < (m ?? Infinity) - 8,
        );
        if (taken) continue;
        const spot = { x, f, m, swing: swing(x) };
        // Long branches keep to the outside, so short ones need not cross them.
        const far = long && Math.abs(x) < 100 ? 4 : Math.abs(x) / 46;
        const cost = far + i * 0.8 + this.#tangle(spot, end) + chance(id, x) * 0.4;
        if (!best || cost < best.cost) best = { cost, spot };
      }
    });
    return best?.spot ?? null;
  }

  // How much a branch would cross or crowd the others on its side.
  #tangle(spot, end) {
    let cost = 0;
    for (const l of this.lines) {
      if (l.x > 0 !== spot.x > 0) continue;
      let side = 0;
      for (let u = Math.max(spot.f, l.f); u < Math.min(end, l.m ?? end); u += 6) {
        const a = Math.abs(this.x(spot, u));
        const b = Math.abs(this.x(l, u));
        if (Math.max(a, b) < BAR) continue;
        if (Math.abs(a - b) < BAR * 1.4) cost += 0.35;
        if (side && Math.sign(a - b) === -side) cost += 1.2;
        side = Math.sign(a - b) || side;
      }
    }
    return cost;
  }

  #next() {
    const e = this.queue.shift();
    this.cooldown = COOLDOWN;
    if (e.type === 'commit') {
      const l = this.open().find((o) => o.id === e.id);
      if (e.id !== null && !l) return;
      if (l) l.turn = ++this.turn;
      this.goal += STEP * Math.min(4, e.count);
    } else if (e.type === 'open') {
      const spot = this.#place(e.id, { end: this.goal + STEP - REACH, lengths: [STEP] });
      if (!spot) return; // Full: it can appear with a later snapshot.
      this.goal += STEP;
      this.lines.push(line(e.item, { ...spot, tip: spot.f, turn: ++this.turn }));
    } else {
      this.#merge(e);
    }
  }

  #merge({ id, item }) {
    const circle = { id: item.id, r: radius(item.hours) };
    const newest = this.circles.reduce((a, c) => (c.u > a.u ? c : a), { u: -Infinity, r: 0 });
    const landing = this.lines.filter((l) => l.m !== null && !l.landed);
    const room = Math.max(newest.u + newest.r, ...landing.map((l) => l.m + l.circle.r));
    let u = Math.max(this.goal, room + spacing(item.id) + circle.r);
    const l = this.open().find((o) => o.id === id);
    if (l) {
      u = Math.max(u, this.#target(l) + l.swing + 2);
      Object.assign(l, { m: u, circle, pr: true });
    } else {
      // Never seen while it was open, so draw all of it now.
      const spot = this.#place(item.id, { m: u, lengths: straights(item.commits) });
      if (spot) this.lines.push(line({ ...item, id }, { ...spot, tip: spot.f, circle, pr: true, p: 1 }));
      else this.circles.push({ ...circle, u, color: item.color, t: 0 });
    }
    this.goal = Math.max(this.goal, u);
  }

  // Lays out the present state, finished and at rest.
  layout(snapshot) {
    Object.assign(this, { goal: 0, cam: 0, camV: 0, lines: [], circles: [] });

    this.turn = snapshot.lines.length;
    snapshot.lines.forEach((l, rank) => {
      const tip = -REACH - RANK * rank;
      const spot = this.#place(l.id, { end: tip, lengths: [STEP * Math.min(14, l.commits)], long: true });
      if (!spot) return;
      this.lines.push(line(l, { ...spot, tip, turn: this.turn - rank, p: l.pr ? 1 : 0 }));
    });

    let u = -STEP * Math.min(4, snapshot.trunk.ahead);
    let last = null;
    for (const m of [...snapshot.merges].sort((a, b) => b.at - a.at)) {
      const r = radius(m.hours);
      if (last) u -= last.r + spacing(last.id) + r;
      last = { id: m.id, r };
      if (this.y(u) >= BOT) break;
      this.circles.push({ id: m.id, u, r, color: m.color, t: 9 });
      const spot = this.#place(m.id, { m: u, lengths: straights(m.commits) });
      if (!spot) continue;
      const more = { ...spot, tip: u, landed: true, pr: true, p: 1, k: 1 };
      this.lines.push(line({ ...m, id: m.line ?? m.id }, more));
    }
  }
}

// A merged branch's straight part grows with its commits, or shrinks to fit.
const straights = (commits) => [5 * Math.min(8, commits), 0];

const line = (from, more) => ({
  id: from.id,
  color: from.color,
  head: from.head ?? null,
  commits: from.commits ?? 1,
  pr: Boolean(from.pr),
  swing: swing(more.x),
  tipV: 0,
  turn: 0,
  m: null, // where it merges, once it does
  landed: false,
  circle: null,
  closed: false,
  p: 0, // 0 plain branch, 1 pull request
  k: 0, // 1 once merged and gone quiet
  fade: 1,
  ...more,
});

// Moves a value to its target without overshooting, starting and ending softly.
export function settle(o, at, speed, target, dt, pace = PACE) {
  o[speed] += (pace * pace * (target - o[at]) - 2 * pace * o[speed]) * dt;
  o[at] += o[speed] * dt;
  if (Math.abs(target - o[at]) < 0.03 && Math.abs(o[speed]) < 0.03) {
    o[at] = target;
    o[speed] = 0;
  }
}

export function towards(v, to, step) {
  return v < to ? Math.min(to, v + step) : Math.max(to, v - step);
}
