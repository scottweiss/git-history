// Where things happen that the map only hints at: the fields of battles, the camps, and
// the circle of stones. All is found anew for each land, and is always in the same place.

import { dice, hash } from '../noise.js';
import { TAU } from '../numbers.js';
import { plain } from '../names.js';

// The nearest level and dry ground with so much room around it that nothing else has.
export function clearing(relief, world, x, y, room, taken = []) {
  const { capital } = world;
  let best = null;
  for (let n = 0; n < 260; n++) {
    const [turn, far] = [n * 2.4, 2.6 * Math.sqrt(n) * Math.max(1, room / 6)];
    const [a, b] = [x + Math.cos(turn) * far, y + Math.sin(turn) * far];
    if (Math.abs(a - capital.x) < 26 + room && b > capital.y - 40 - room && b < capital.y + 24 + room) continue;
    if (taken.some((t) => Math.hypot(t.x - a, t.y - b) < t.room + room)) continue;
    if (world.towns.some((t) => Math.hypot(t.x - a, t.y - b) < 3.9 * t.size + 4 + room) || world.hamlets.some((h) => Math.hypot(h.x - a, h.y - b) < 7 + room)) continue;
    const h = relief.height(a, b);
    let rough = h < 0.8 ? 50 : 0;
    for (let i = 0; i < 8; i++) {
      const o = relief.height(a + Math.cos((i * TAU) / 8) * room, b + Math.sin((i * TAU) / 8) * room);
      rough += o < 0.6 ? 20 : Math.abs(o - h);
    }
    const cost = rough + far * 0.12;
    if (!best || cost < best.cost) best = { x: a, y: b, room, cost };
    if (cost < 3) break;
  }
  return best && best.cost < 90 ? best : null;
}

// What divides them, place by place. Battles that are close to each other are one.
export function fields(relief, world, life, find) {
  const out = [];
  const houses = new Map(life.companies.map((c) => [c.id, c.house]));
  for (const b of life.battles) {
    const [x, y] = find(b.paths[0]);
    const near = out.find((o) => Math.hypot(o.hx - x, o.hy - y) < 34);
    if (near) {
      near.paths.push(...b.paths);
      for (const s of b.sides) near.sides.add(s);
      continue;
    }
    const spot = clearing(relief, world, x, y, 11, out);
    if (spot) out.push({ ...spot, hx: x, hy: y, paths: [...b.paths], sides: new Set(b.sides) });
  }
  for (const f of out) f.houses = [...new Set([...f.sides].map((s) => houses.get(s)).filter(Boolean))];
  const largest = out.toSorted((a, b) => b.sides.size - a.sides.size)[0];
  if (largest?.sides.size >= 5) largest.dragon = true;
  return out;
}

export function camps(relief, world, life, find, color, taken) {
  const out = [];
  for (const c of life.companies) {
    const [x, y] = find(c.files[0]);
    const spot = clearing(relief, world, x, y, 4.5, [...taken, ...out]);
    if (!spot) continue;
    const roll = dice(c.id);
    const from = roll() * TAU;
    const tents = [0, 1, 2].slice(0, 1 + Math.min(2, Math.floor(c.commits / 3))).map((i) => {
      const a = from + i * 2.1;
      return { x: spot.x + Math.cos(a) * 3.1, y: spot.y + Math.sin(a) * 3.1, turn: roll() * TAU, size: 0.85 + roll() * 0.3 };
    });
    out.push({ ...spot, id: c.id, house: c.house, at: c.at, commits: c.commits, color: color(c.house), tents });
  }
  return out;
}

// Five things that happened, from the first to the last, for the stones to remember.
export function deeds(life, many = 5) {
  const all = new Map(life.deeds.filter((d) => d.subject).map((d) => [d.subject, d]));
  const list = [...all.values()].sort((a, b) => a.at - b.at);
  if (list.length < 3) return [];
  const n = Math.min(many, list.length);
  return Array.from({ length: n }, (_, i) => list[Math.round((i * (list.length - 1)) / (n - 1))]);
}

// A circle of stones somewhere quiet, not too far from the castle.
export function circle(relief, world, life, taken) {
  const told = deeds(life);
  if (!told.length) return null;
  const roll = dice(hash(`${world.name} remembers`));
  let spot = null;
  for (let n = 0; n < 40 && !spot; n++) {
    const [a, far] = [roll() * TAU, 90 + n * 7];
    const [x, y] = [world.capital.x + Math.cos(a) * far, world.capital.y + Math.sin(a) * far];
    if (relief.height(x, y) < 1.2) continue;
    const found = clearing(relief, world, x, y, 8, taken);
    if (found?.cost < 12) spot = found;
  }
  if (!spot) return null;
  // They stand in no order that one could guess.
  const order = told.map((d, i) => [roll(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  const stones = order.map((age, i) => {
    const a = (i / order.length) * TAU - 0.4;
    return { age, deed: told[age], x: spot.x + Math.cos(a) * 4.6, y: spot.y + Math.sin(a) * 4.6, turn: -a + Math.PI / 2, sunk: 1.25 * (1 - age / (order.length - 1)) };
  });
  return { ...spot, stones };
}

// The names on the spines in the library: only one of them carries the whole house.
export function spines(trunk, life) {
  const others = life.companies.map((c) => c.id).filter((id) => id !== trunk).slice(0, 2);
  while (others.length < 2) others.push(['HEAD~1', 'somebody-elses-main'][others.length]);
  const at = hash(trunk) % 3;
  return others.toSpliced(at, 0, trunk);
}

// Who was not looked for the longest.
export const forgotten = (life) => life.companies.toSorted((a, b) => a.at - b.at).map((c) => c.id);

export const ago = (at, now = Date.now()) => {
  const hours = (now - at) / 36e5;
  return hours < 1 ? 'less than an hour ago' : hours < 2 ? 'an hour ago' : hours < 36 ? `${Math.round(hours)} hours ago` : `${Math.round(hours / 24)} days ago`;
};
export const called = (path) => plain(path.slice(path.lastIndexOf('/') + 1));
