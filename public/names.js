// Finds a name for every part of the map, and room to write it.

import { measured, node } from './grid.js';
import { covered } from './letters.js';
import { dice, hash } from './noise.js';
import { clamp } from './numbers.js';
import { castle, shape } from './standing.js';

const LOOKS = {
  rock: ['Mountains of $', 'The $ Range', '$ Heights', 'The $ Fells', '$ Peaks', 'The Iron $ Hills'],
  wood: ['Forest of $', '$ Wood', 'The Old $ Forest', '$ Weald', 'The $ Greenwood'],
  field: ['Fields of $', 'The Vale of $', '$ Downs', 'The $ Farthing'],
  moor: ['$ Moor', 'The $ Marches', '$ Fens', 'Marshes of $'],
  waste: ['The Wastes of $', 'Desert of $', 'The Barrens of $', '$ Desolation'],
};
const SEAS = [
  'The Untracked Sea', 'Gulf of Detached Heads', 'The Ignored Deep', 'Stash Sound', 'Bay of Dangling Commits', 'Reflog Reach', 'The Orphan Straits',
];

const RIVERS = ['River Rebase', 'The Cherrypick', 'Bisect Beck', 'The Long Diff', 'Squash Water', 'The Blame', 'Merrymerge', 'The Hotfix Burn'];

// `delivery_runtime` becomes Delivery Runtime.
export const plain = (name) =>
  name.replace(/^[._]+/, '').split(/[-_\s]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') || name;

// A date as a map would have it: 30th of December, 2026.
export function dated(at) {
  const day = new Date(at);
  const n = day.getDate();
  const nth = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th';
  return `${n}${nth} of ${day.toLocaleString('en', { month: 'long' })}, ${day.getFullYear()}`;
}

// What most of a province is made of.
export function lay(features) {
  const met = new Map();
  const kinds = { peak: 'rock', hill: 'rock', tree: 'wood', field: 'field', tuft: 'moor', dune: 'waste' };
  for (const f of features) {
    if (!kinds[f.type]) continue;
    const seen = met.get(f.province) ?? {};
    seen[kinds[f.type]] = (seen[kinds[f.type]] ?? 0) + (f.type === 'peak' ? 9 : 1);
    met.set(f.province, seen);
  }
  return new Map([...met].map(([p, seen]) => [p, Object.entries(seen).sort((a, b) => b[1] - a[1])[0][0]]));
}

export function name(province, kind = 'rock') {
  const own = plain(province.path.split('/').at(-1));
  const list = LOOKS[kind];
  return list[hash(province.path) % list.length].replace('$', () => own);
}

// Where the name of a land stands when one is close. If there is nothing but a ruin, that is
// at its foot. If not, it is clear of houses and the names of other lands, and if there is
// room of summits, but not far from where it is on the whole map.
const CLOSE = [8, 14];
function settle(world, list) {
  const box = (f, type) => {
    const [half, up, low] = shape({ ...f, type });
    return [f.x - half, f.y - up, f.x + half, f.y + low];
  };
  const houses = [...world.towns.map((t) => box(t, 'town')), ...world.hamlets.map((h) => box(h, 'hamlet')), ...world.features.filter((f) => f.type === 'mill' || f.type === 'pyramid').map((f) => box(f, f.type)), ...castle(world.capital)];
  const tops = world.features.filter((f) => f.type === 'peak').map((f) => [f.x - 0.2 * f.w, f.y - f.h, f.x + 0.2 * f.w, f.y - 0.5 * f.h]);
  const ruins = new Map(world.features.filter((f) => f.type === 'ruin').map((f) => [f.path, f]));
  const near = (boxes, { x, y }) => boxes.filter((b) => b[0] < x + 60 && b[2] > x - 60 && b[1] < y + 40 && b[3] > y - 40);
  // How much of a name lies on such things.
  const on = (b, boxes) => boxes.reduce((n, o) => n + over(b, o), 0) / ((b[2] - b[0]) * (b[3] - b[1]));
  for (const l of list) {
    const ruin = ruins.get(l.path);
    if (ruin && Math.abs(l.x - ruin.x) < (l.w + ruin.w) / 2 && l.y + l.h / 2 > ruin.y - ruin.w && l.y - l.h / 2 < ruin.y + 4) {
      l.foot = [ruin.x, ruin.y + 4];
      continue;
    }
    const [homes, peaks, others] = [near(houses, l), near(tops, l), near(list.filter((o) => o !== l).map((o) => covered(o, CLOSE[0])), l)];
    const land = world.owner[node(l.x, l.y)];
    let best = null;
    for (let i = 0; i < 200; i++) {
      const far = 30 * Math.sqrt(i / 200);
      const at = { ...l, x: l.x + Math.cos(i * 2.4) * far, y: l.y + Math.sin(i * 2.4) * far * 0.7 };
      if (world.owner[node(at.x, at.y)] !== land) continue;
      const cost = CLOSE.reduce((n, zoom) => {
        const b = covered(at, zoom);
        return n + 6 * on(b, homes) + 9 * on(b, others) + on(b, peaks);
      }, far / 60);
      if (!best || cost < best.cost) best = { cost, far, at };
    }
    if (best.far) l.aside = [best.at.x, best.at.y];
  }
}

// How much of the map two boxes share.
const over = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

// Works out what to write where: large names first, each clear of the others.
export function letter(ctx, world) {
  const kinds = lay(world.features);
  const taken = [];
  const out = [];
  const box = (x, y, w, h, angle = 0) => {
    const [c, s] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
    const [a, b] = [(w * c + h * s) / 2, (w * s + h * c) / 2];
    return [x - a, y - b, x + a, y + b];
  };
  const cost = (b) => taken.reduce((n, t) => n + over(b, t), 0);
  // Writing over a mountain is allowed, but hard to read.
  const peaks = world.features.filter((f) => f.type === 'peak').map((f) => [f.x - f.w * 0.36, f.y - f.h * 0.85, f.x + f.w * 0.36, f.y]);
  peaks.push(...world.towns.map((t) => [t.x - 24, t.y - 9, t.x + 24, t.y + 17]));
  const wide = (text, font, space = 0) => {
    ctx.font = font;
    return ctx.measureText(text).width + space * (text.length - 1);
  };
  const { capital } = world;
  taken.push(box(capital.x, capital.y - 14, 56, 56));

  const alone = new Set(world.realms.filter((r) => r.provinces.length === 1).map((r) => r.provinces[0]));
  for (const r of world.realms) {
    if (r.provinces.length < 2) continue;
    const text = plain(r.name).toUpperCase();
    let angle = r.angle;
    if (Math.abs(angle) > 0.6) angle = Math.sign(angle) * 0.25;
    const size = clamp(Math.sqrt(r.size) * 0.115, 24, 62);
    const font = `${size}px Uncial`;
    const bare = wide(text, font);
    const space = clamp((r.long * 0.62 - bare) / Math.max(1, text.length - 1), size * 0.1, size * 0.95);
    const w = bare + space * (text.length - 1);
    // Written along the lie of the land, with a slight bend.
    let best = null;
    for (const up of [0, -0.12, 0.12, -0.22, 0.22, -0.3, 0.3]) {
      const [x, y] = [r.x - Math.sin(angle) * up * r.wide, r.y + Math.cos(angle) * up * r.wide];
      const b = box(x, y, w, size, angle);
      const c = cost(b) + Math.abs(up) * 900;
      if (!best || c < best.c) best = { c, x, y, b };
    }
    taken.push(best.b);
    const bend = ((hash(r.name) % 2 ? 1 : -1) * w * 0.05);
    out.push({ type: 'realm', text, x: best.x, y: best.y, angle, size, space, w, bend, path: r.name });
  }

  const order = world.provinces.filter((p) => p.path && world.areas[p.id].size > 300).sort((a, b) => world.areas[b.id].size - world.areas[a.id].size);
  for (const p of order) {
    const area = world.areas[p.id];
    const single = alone.has(p.id);
    const text = name(p, kinds.get(p.id));
    const size = clamp(Math.sqrt(area.size) * (single ? 0.112 : 0.1), 14.5, single ? 25 : 22);
    const font = `${size}px ${single ? 'Fell Caps' : 'Fell Italic'}`;
    const words = text.split(' ');
    // In two rows if it is much wider than its land.
    let rows = [text];
    if (wide(text, font) > Math.max(area.wide, area.long * 0.6) * 1.05 && words.length > 1) {
      const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
      rows = cuts.reduce((a, b) => (Math.max(...a.map((t) => t.length)) <= Math.max(...b.map((t) => t.length)) ? a : b));
    }
    const w = Math.max(...rows.map((t) => wide(t, font)));
    const h = rows.length * size * 0.98;
    const [side, high] = [Math.sqrt(area.size) + w, Math.sqrt(area.size) + h];
    const near = peaks.filter((t) => t[0] < area.x + side && t[2] > area.x - side && t[1] < area.y + high && t[3] > area.y - high);
    let best = null;
    for (let i = 0; i < 90; i++) {
      const far = Math.sqrt(i / 90) * Math.sqrt(area.size) * 0.62;
      const a = i * 2.4;
      const [x, y] = [area.x + Math.cos(a) * far, area.y + Math.sin(a) * far * 0.8];
      const b = box(x, y, w + 4, h + 2);
      const c = 3 * cost(b) + 0.9 * near.reduce((n, t) => n + over(b, t), 0) + far * 2.6;
      if (!best || c < best.c) best = { c, x, y, b };
    }
    taken.push(best.b);
    out.push({ type: single ? 'alone' : 'province', rows, x: best.x, y: best.y, size, w, h, path: p.path });
  }

  settle(world, out.filter((l) => l.rows));

  const roll = dice(world.name);
  const waters = [...world.seas];
  // Clear of the title and of the houses and the chronicle below.
  const free = waters.filter((s) => !(s.x < 640 && s.y < 300) && !(s.y > 900 && (s.x < 440 || s.x > 1500)));
  const rose = free.sort((a, b) => b.room - a.room).shift();
  if (rose) out.push({ type: 'compass', x: rose.x, y: rose.y, size: Math.min(74, rose.room * 0.62) });
  const beast = free.splice(Math.floor(roll() * Math.min(2, free.length)), 1)[0];
  if (beast) out.push({ type: 'serpent', x: beast.x, y: beast.y, size: Math.min(46, beast.room * 0.5) });
  const from = Math.floor(roll() * SEAS.length);
  free.forEach((s, i) => {
    if (i > 3) return;
    const text = SEAS[(from + i) % SEAS.length];
    const size = clamp(s.room * 0.24, 14, 30);
    const w = wide(text, `${size}px Fell Italic`);
    if (cost(box(s.x, s.y, w, size)) > 0 || s.room < w * 0.32) return;
    taken.push(box(s.x, s.y, w, size * 1.4));
    out.push({ type: 'sea', text, x: s.x, y: s.y, size, w });
    if (i < 2) out.push({ type: 'ship', x: s.x + (roll() - 0.5) * 40, y: s.y + size * 2.2, size: Math.min(20, s.room * 0.24) });
  });
  if (beast) {
    const [text, size] = [SEAS[(from + 5) % SEAS.length], clamp(beast.room * 0.19, 13, 22)];
    const y = beast.y + Math.min(46, beast.room * 0.5) * 0.62;
    if (!cost(box(beast.x, y, wide(text, `${size}px Fell Italic`), size))) out.push({ type: 'sea', text, x: beast.x, y, size });
  }
  // The longest rivers have names too, written along the water.
  const flows = [...world.rivers].sort((a, b) => b.whole - a.whole);
  flows.slice(0, 8).forEach(({ line }, i) => {
    const { long } = measured(line);
    const text = RIVERS[(from + i) % RIVERS.length];
    if (long > 78) out.push({ type: 'river', text, line: line[0] <= line.at(-2) ? line : turned(line), long, size: 9.5 });
  });
  return { list: out, taken, kinds };
}

const turned = (line) => {
  const out = [];
  for (let i = line.length - 2; i >= 0; i -= 2) out.push(line[i], line[i + 1]);
  return out;
};
