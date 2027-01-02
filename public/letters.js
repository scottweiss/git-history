// The lettering. Names hardly grow as one comes closer, so the closer one comes
// the more of them fit. Which ones do is worked out once, for every distance.

import { spot } from './grid.js';
import { vent, visible } from './heights.js';
import { ease, mix } from './numbers.js';
import { spread } from './pen.js';
import { HAMLETS, LANDMARKS, castle, covers, crowded, shape } from './standing.js';

export const CLOSEST = 90; // how many times closer than on the whole map one can come: enough to see people's faces
export const ROOMY = 3; // up to here nothing small stands behind a name

// Four steps to each doubling. They are kept as bits, so there can be no more than 32.
const STEPS = Math.floor(Math.log2(CLOSEST) * 4 + 0.01) + 1;
const zoomAt = (step) => 2 ** (step / 4);
export const stepAt = (zoom) => Math.max(0, Math.min(STEPS - 1, Math.floor(Math.log2(zoom) * 4 + 0.01)));

// How much larger a name is written than on the whole map. Great names are part
// of the land at first, and then stop growing with it.
const great = (zoom) => Math.min(zoom, 2) ** 0.7 * (Math.max(zoom, 2) / 2) ** 0.25;
const small = (zoom) => zoom ** 0.08 * (Math.max(zoom, 5) / 5) ** 0.16;

// `size` and `from`: how large, and from how close on. `drop` is how far below
// its spot a name stands, and `air` the room around it, in parts of the size.
const HANDS = {
  realm: { font: 'Uncial', color: 'red', halo: 0.2, grow: (zoom) => zoom },
  sea: { font: 'Fell Italic', color: 'soft', halo: 0, grow: great },
  river: { font: 'Fell Italic', color: 'water', halo: 0.22, grow: great, size: 9.5, from: 1.19 },
  alone: { font: 'Fell Caps', color: 'red', halo: 0.26, grow: great },
  province: { font: 'Fell Italic', color: 'ink', halo: 0.26, grow: great },
  capital: { font: 'Uncial', color: 'ink', halo: 0.36, grow: great, size: 11.5, drop: 0.7 },
  town: { font: 'Fell', color: 'ink', halo: 0.3, grow: small, size: 15, from: 1.19, drop: 0.7, air: [0.25, 0] },
  hamlet: { font: 'Fell', color: 'soft', halo: 0.3, grow: small, size: 12.6, from: 2.83, drop: 0.7, air: [0.5, 0.2] },
  landmark: { font: 'Fell Italic', color: 'soft', halo: 0.3, grow: small, size: 12.9, from: 2.6, drop: 0.75, air: [0.5, 0.2] },
  file: { font: 'Fell Italic', color: 'soft', halo: 0.3, grow: small, size: 11.4, from: 6.73, drop: 0.7, air: [1.6, 0.9] },
};
const LATEST = 4.5; // from here on the smallest mountain may have its name too
const sizeAt = ({ kind, size }, zoom) => (size * HANDS[kind].grow(zoom)) / zoom;
// How far above the middle of a river its name is written.
const lift = (size) => 1.25 + 0.6 * size;

// The middle of a great name. As one comes closer it slides to where nothing is behind it:
// to the `foot` of a ruin, or `aside` from houses and summits.
const SLIDES = { foot: [1.3, 1.5, 1.7, 1.9, 2.1, 2.3, 2.6, ROOMY], aside: [ROOMY, 3.4, 3.9, 4.5, 5.2, 6, 7, 8] };
const slide = ({ foot, aside }) => (foot ? SLIDES.foot : aside ? SLIDES.aside : [1]);
function middle(l, zoom) {
  const { x, y, foot, rows, size } = l;
  const way = slide(l);
  if (way.length < 2) return [x, y];
  const [a, b] = foot ? [foot[0], foot[1] + (rows.length * 0.49 * size * great(zoom)) / zoom] : l.aside;
  const t = ease(Math.log(zoom / way[0]) / Math.log(way.at(-1) / way[0]));
  return [mix(x, a, t), mix(y, b, t)];
}

// The part of the map that a great name covers.
export function covered(l, zoom, [side, up, low] = [0, 0, 0]) {
  const k = great(zoom) / zoom;
  const [x, y] = middle(l, zoom);
  return [x - (l.w / 2 + side) * k, y - (l.h / 2 + up) * k, x + (l.w / 2 + side) * k, y + (l.h / 2 + low) * k];
}

// Where on the map there is something already: lists of boxes, which are found by the
// squares of the map that they touch.
const SQUARE = 40;
class Room {
  squares = new Map();

  under([left, top, right, low]) {
    const out = [];
    for (let j = Math.floor(top / SQUARE); j <= low / SQUARE; j++) {
      for (let i = Math.floor(left / SQUARE); i <= right / SQUARE; i++) {
        const key = j * 1000 + i;
        if (!this.squares.has(key)) this.squares.set(key, []);
        out.push(this.squares.get(key));
      }
    }
    return out;
  }
  take(boxes) {
    for (const b of boxes) for (const square of this.under(b)) if (square.at(-1) !== boxes) square.push(boxes);
  }
  free(boxes) {
    for (const b of boxes) {
      for (const square of this.under(b)) {
        for (const list of square) for (const o of list) if (o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1]) return false;
      }
    }
    return true;
  }
  // What touches a box.
  near(b) {
    return [...new Set(this.under(b).flat(2))].filter((o) => o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1]);
  }
  // How large a name can be at a spot before it touches something, up to `size`. It
  // reaches from there to the left, up, to the right and down, in parts of its size.
  most({ x, y }, [left, up, right, down], size) {
    for (const square of this.under([x - left * size, y - up * size, x + right * size, y + down * size])) {
      for (const list of square) for (const o of list) size = Math.min(size, Math.max(0, (x - o[2]) / left, (y - o[3]) / up, (o[0] - x) / right, (o[1] - y) / down));
    }
    return size;
  }
}

// What names keep clear of: what people have built, and the upper half of a mountain and
// right above it, where a name would seem to be that of the mountain. The names of towns only make way for other
// towns, and those of rivers do not run across mountains or bridges at all.
function standing(world, peaks, roads) {
  const [towns, tops, whole] = [new Room(), new Room(), new Room()];
  const add = (f, type, ...rooms) => {
    const [half, up, low] = shape({ ...f, type });
    for (const room of rooms) room.take([[f.x - half, f.y - up, f.x + half, f.y + low]]);
  };
  for (const t of world.towns) add(t, 'town', towns, tops, whole);
  for (const h of world.hamlets) add(h, 'hamlet', tops);
  for (const f of world.features) if (f.type === 'pyramid' || f.type === 'mill') add(f, f.type, tops);
  for (const [x, y] of roads.flatMap((r) => r.bridges ?? [])) whole.take([[x - 4, y - 3.5, x + 4, y + 3]]);
  for (const { f, front } of peaks) {
    const [tip] = vent(f);
    const slices = Array.from({ length: 8 }, (_, i) => {
      const t = (i + 1) / 8;
      const [x, half, low] = [mix(tip, f.x, t), (t * f.w) / 2, f.y - (1 - t) * f.h];
      return [x - half, low - f.h / 8, x + half, low];
    });
    whole.take(slices);
    if (front.some((o) => covers(o, tip, f.y - 0.9 * f.h))) continue;
    const [left, top, right] = slices[0];
    tops.take([[left, top - 1.5, right, top], ...slices.slice(0, 4)]);
  }
  return { towns, tops, whole };
}

// Where the name of a mountain can stand: below its foot or on its own slope, well
// clear of those before it. The farther up or out, the later it comes.
const SLOPES = [0, 0.15, 0.3]
  .flatMap((up) => [0, -0.13, 0.13, -0.26, 0.26].map((out) => ({ up, out, late: 1 + 0.6 * (up + Math.abs(out)) })))
  .sort((a, b) => a.late - b.late);
function slopes({ from }, { f, front }) {
  const wide = front.map((o) => ({ ...o, w: o.w * 1.35 }));
  return SLOPES.map(({ up, out, late }) => ({
    x: f.x + out * f.w, y: f.y + (up ? -up * f.h : 2), shift: 0, drop: up ? 0 : HANDS.landmark.drop, from: from * late,
  })).filter((p) => !wide.some((o) => covers(o, p.x, p.y)));
}

// Where else the name of a thing can stand: to the right of it, to the left or above.
function beside({ w, from }, f) {
  const [half, up] = shape(f);
  return [
    { x: f.x + half + 0.5, y: f.y - 1, shift: w / 2 + 0.2, drop: 0, from: from * 1.3 },
    { x: f.x - half - 0.5, y: f.y - 1, shift: -w / 2 - 0.2, drop: 0, from: from * 1.3 },
    { x: f.x, y: f.y - up - 0.5, shift: 0, drop: -0.6, from: from * 1.4 },
  ];
}

// A place waits until nothing on the ground is in the way of the name there.
function wait(m, p, ...rooms) {
  const reach = [m.w / 2 - p.shift, 0.4 - p.drop, m.w / 2 + p.shift, 0.4 + p.drop].map((v) => Math.max(1e-6, v));
  for (const room of rooms) {
    const most = room.most(p, reach, sizeAt(m, p.from));
    for (let size = sizeAt(m, p.from); size > most; size = sizeAt(m, p.from)) p.from *= (1.001 * size) / most;
  }
  return p;
}

// The letters of the name of a river, `size` units high: each with its middle, a
// little above the water, and how it is turned.
function along(m, size) {
  let far = m.mid - (m.w * size) / 2;
  return m.glyphs.map(([c, w]) => {
    const [[ax, ay], [x, y], [bx, by]] = [far - size, far + (w * size) / 2, far + w * size + size].map((at) => spot(m.run, at));
    far += w * size;
    const turn = Math.atan2(by - ay, bx - ax);
    return [c, x + Math.sin(turn) * lift(size), y - Math.cos(turn) * lift(size), turn];
  });
}

// What a name takes up. Of a river each letter counts alone.
function boxes(m, zoom) {
  const s = sizeAt(m, zoom);
  if (m.run) return along(m, s).map(([, x, y]) => [x - 0.6 * s, y - 0.6 * s, x + 0.6 * s, y + 0.6 * s]);
  const { air = [0, 0] } = HANDS[m.kind];
  const [x, y, half, high] = [m.x + m.shift * s, m.y + m.drop * s, (m.w / 2 + air[0]) * s, (0.5 + air[1]) * s];
  return [[x - half, y - high, x + half, y + high]];
}

// A name that is too long to be read at a glance loses the words in its middle, unless they
// are only a few letters.
const LONG = 42;
const words = (text) => text.match(/[-_. ]*([A-Z]+[a-z\d]*|[a-z\d]+|[^])/gu) ?? [];
const bare = (text) => text.replace(/^[-_. ]+/, '');
function short(text) {
  if (text.length <= LONG + 4) return text;
  const all = words(text);
  let [head, tail] = ['', ''];
  while (head.length + all[0].length <= 22) head += all.shift();
  while (tail.length + all.at(-1).length <= LONG - 22) tail = all.pop() + tail;
  return `${head || text.slice(0, 22)}…${bare(tail) || text.slice(22 - LONG)}`;
}
// As many words as there is room for, from the first one on.
function fitting(list, room) {
  let n = 0;
  while (n < list.length && list.slice(0, n + 1).join('').length < room) n++;
  return list.slice(0, n);
}
// Where several would be the same then, they keep what tells them apart, and lose words that
// all of them begin with, or end with if that is not enough.
function shortened(names) {
  const alike = new Map();
  for (const name of new Set(names)) {
    const text = short(name);
    alike.set(text, [...alike.get(text) ?? [], name]);
  }
  const out = new Map();
  const shared = ([one, ...others]) => one.findIndex((w, n) => others.some((o) => o[n] !== w));
  for (const [text, group] of alike) {
    if (group.length < 2) {
      out.set(group[0], text);
      continue;
    }
    const all = group.map((name) => [...words(name), '']);
    const [first, last] = [all, all.map((w) => w.toReversed())].map(shared);
    group.forEach((name, i) => {
      const to = Math.max(first + 1, all[i].length - last);
      const [head, own, tail] = [all[i].slice(0, first), bare(all[i].slice(first, to).join('')), all[i].slice(to)];
      const rest = bare(all[i].slice(first).join(''));
      const half = (LONG - own.length) / 2;
      if (!first || own.length > LONG - 8) out.set(name, text);
      else if (rest.length < LONG) out.set(name, `${fitting(head, LONG - rest.length).join('')}…${rest}`);
      else out.set(name, `${fitting(head, half).join('')}…${own}…${bare(fitting(tail.reverse(), half).reverse().join(''))}`);
    });
  }
  return out;
}

// The great names, which are there from everywhere.
function greats(labels, wide) {
  const marks = labels.list.filter((l) => l.type === 'realm').flatMap((l) => {
    // The names of realms lie across the land, letter by letter.
    let at = -l.w / 2;
    return [...l.text].map((c) => {
      const w = wide(c, 'realm');
      const u = at + (w * l.size) / 2;
      at += w * l.size + l.space;
      const v = l.bend * (1 - (2 * u / l.w) ** 2);
      const [cos, sin] = [Math.cos(l.angle), Math.sin(l.angle)];
      return { kind: 'realm', text: c, x: l.x + cos * u - sin * v, y: l.y + sin * u + cos * v, turn: l.angle + Math.atan((-8 * l.bend * u) / l.w ** 2), size: l.size, w, from: 0, steps: -1 };
    });
  });
  for (const l of labels.list) {
    if (l.type !== 'sea' && !l.rows) continue;
    const rows = l.rows ?? [l.text];
    marks.push({ kind: l.type, path: l.path, rows, x: l.x, y: l.y, foot: l.foot, aside: l.aside, size: l.size, w: Math.max(...rows.map((t) => wide(t, l.type))), from: 0, steps: -1 });
  }
  return marks;
}

// The name of a river with many places for it, the best ones first.
function flowing(l, { peaks, ground, wide, scale }) {
  const { run, parts } = visible(l.line, peaks.map(({ f }) => f));
  const glyphs = [...l.text].map((c) => [c, wide(c, 'river') + 0.16]);
  const w = glyphs.reduce((n, g) => n + g[1], 0);
  const { size, from } = HANDS.river;
  const river = Array.from({ length: 31 }, (_, i) => {
    const mid = spread(i) * run.long;
    const [x, y] = spot(run, mid);
    return { kind: 'river', text: l.text, x, y, size: size * scale, w, run, glyphs, mid, from, steps: 0 };
  });
  // It is written where the water is in sight and bends little, and where no mountain or
  // town is in the way. After a while it is written again.
  const fits = (m, zoom) => {
    const long = w * sizeAt(m, zoom);
    const [start, end] = [m.mid - long / 2, m.mid + long / 2];
    if (start < run.long * 0.04 || end > run.long * 0.96 || !parts.some((p) => p.from <= start && p.to >= end)) return false;
    if (river.some((o) => o.steps && Math.abs(o.mid - m.mid) < long + 1100 / zoom)) return false;
    const turns = along(m, sizeAt(m, zoom)).map((o) => o[3]);
    return Math.max(...turns) - Math.min(...turns) < 1 && ground.whole.free(boxes(m, zoom));
  };
  return river.map((m) => [m, [m], fits]);
}

// The small names that are there from farther away than `end`, each with the places
// where it can stand. The most important ones come first.
function smalls(world, labels, { roads, scale, wide, end }) {
  // The mountains, the largest ones first, each with those that stand before it. The
  // things of a land come from north to south.
  const row = world.features.filter((f) => f.type === 'peak');
  const tall = Math.max(0, ...row.map((f) => f.h));
  const peaks = row.map((f, i) => {
    const front = [];
    for (let j = i + 1; j < row.length && row[j].y < f.y + tall; j++) {
      const o = row[j];
      if (o.y > f.y && o.y - o.h < f.y && Math.abs(o.x - f.x) < (o.w + f.w) / 2) front.push(o);
    }
    return { f, front };
  }).sort((a, b) => b.f.w - a.f.w);
  const ground = standing(world, peaks, roads);
  // From afar only towns and rivers have names.
  const hidden = HANDS.landmark.from < end ? crowded(world, roads) : null;
  const shown = hidden ? world.features.filter((f) => f.type !== 'peak' && !hidden.has(f)) : [];
  // A name right below a thing would seem to be its own.
  const [things, crowns] = [new Room(), new Room()];
  for (const f of shown) {
    const [half, up, low] = shape(f);
    things.take([[f.x - half * 0.7, f.y - up, f.x + half * 0.7, f.y + low + 3]]);
    if (f.type === 'tree') crowns.take([[f.x - half * 0.8, f.y - up, f.x + half * 0.8, f.y - up * 0.3]]);
  }
  // That is where most names stand. They only go beside it if something is in the way.
  const below = (m, f, far) => {
    const first = wait(m, { x: f.x, y: f.y + far, shift: 0, drop: HANDS[m.kind].drop, from: m.from }, ground.tops);
    return first.from > m.from ? [first, ...beside(m, f).map((p) => wait(m, p, ground.tops, things))] : [first];
  };
  const covering = (m, p, zoom) => boxes({ ...m, ...p }, zoom);
  // The name of a town is below it even from afar, but not on the hamlets that appear there
  // as one comes closer, if there is room on another side.
  const under = (m, t) => {
    const first = wait(m, { x: t.x, y: t.y + 5 + t.size * 0.9, shift: 0, drop: HANDS.town.drop, from: m.from }, ground.towns);
    if (ground.tops.free(covering(m, first, HAMLETS))) return [first];
    const sides = beside(m, t).map((p) => wait(m, { ...p, from: m.from }, ground.towns));
    return [...sides.filter((p) => ground.tops.free(covering(m, p, HAMLETS))), first];
  };
  // That of a hamlet can hardly be read on the crown of a tree, so it stands beside one or
  // comes a little later.
  const clear = (m, h) => {
    const [first] = below(m, h, 3.1);
    const leafy = (p) => {
      const [b] = covering(m, p, 10);
      const over = crowns.near(b).map((o) => Math.max(0, Math.min(o[2], b[2]) - Math.max(o[0], b[0])) * Math.max(0, Math.min(o[3], b[3]) - Math.max(o[1], b[1])));
      return Math.max(0, ...over) / ((b[2] - b[0]) * (b[3] - b[1]));
    };
    const sides = beside(m, h).map((p) => wait(m, p, ground.tops, things));
    if (leafy(first) < 0.3) return first.from > m.from ? [first, ...sides] : [first];
    const better = sides.filter((p) => p.from < first.from * 1.6 && leafy(p) < 0.15);
    return better.length ? [...better, { ...first, from: Math.max(first.from, better[0].from * 1.2) }] : [first, ...sides];
  };
  const some = (kind, list, name, places) => (HANDS[kind].from < end ? list : []).map((f, i) => {
    const { size, from } = HANDS[kind];
    const text = texts.get(name(f));
    const m = { kind, path: (f.f ?? f).path, text, x: f.x, y: f.y, shift: 0, drop: 0, size: size * scale, w: wide(text, kind), from, steps: 0 };
    return [m, places(m, f, i)];
  });
  const [own, last] = [(f) => f.name, (f) => f.path.slice(f.path.lastIndexOf('/') + 1)];
  const texts = shortened([...[...world.towns, ...world.hamlets].map(own), ...world.features.map(last)]);
  const said = new Set([...labels.list.filter((l) => l.rows), ...peaks.map(({ f }) => f)].map((l) => l.path));
  const fresh = (f) => !said.has(f.path) && said.add(f.path);
  return [
    ...labels.list.filter((l) => l.type === 'river').flatMap((l) => flowing(l, { peaks, ground, wide, scale })),
    ...some('town', world.towns.map((t) => ({ ...t, type: 'town' })).sort((a, b) => b.count - a.count), own, under),
    ...some('hamlet', world.hamlets.map((h) => ({ ...h, type: 'hamlet' })), own, clear),
    ...some('landmark', shown.filter((f) => LANDMARKS.has(f.type) && fresh(f)), last, (m, f) => below(m, f, 2)),
    ...some('landmark', peaks, (p) => last(p.f), (m, p, i) => {
      m.from = mix(m.from, LATEST, i / peaks.length);
      return slopes(m, p).filter((s) => s.from < end).map((s) => wait(m, s, ground.tops));
    }),
    ...some('file', shown.filter((f) => !LANDMARKS.has(f.type) && fresh(f)), last, (m, f) => below(m, f, f.type === 'dune' ? Math.max(1.4, shape(f)[2] + 0.2) : 1.4)),
  ];
}

// Every name with the steps at which it can be read, as bits. A name that fits
// once stays as one comes closer. With `only`, just the ones at that step. Where
// the whole map is small, a larger `scale` keeps the small names readable.
export function place(ctx, world, labels, { roads = [], only = null, scale = 1 } = {}) {
  const wide = (text, kind) => {
    ctx.font = `100px ${HANDS[kind].font}`;
    return ctx.measureText(text).width / 100;
  };
  const { size, drop } = HANDS.capital;
  const seat = { kind: 'capital', text: null, x: world.capital.x, y: world.capital.y + 9.7, shift: 0, drop, size, w: 5, from: 0, steps: -1 };
  const last = only ?? STEPS - 1;
  const end = zoomAt(last + 1);
  const all = end > HANDS.town.from ? smalls(world, labels, { roads, scale, wide, end }) : [];

  const room = new Room();
  for (const b of castle(world.capital)) room.take([b]);
  // What is written, which takes up less the closer one comes: how to find out where it
  // is, and where it was last.
  const written = [];
  const put = (where, zoom) => {
    const list = where(zoom);
    written.push([where, list]);
    room.take(list);
  };
  put((zoom) => boxes(seat, zoom), 1);
  // Nothing may be in the way of a name that slides.
  for (const l of labels.list.filter((l) => l.rows)) put((zoom) => [1, ...slide(l)].map((z) => covered(l, Math.max(z, zoom))), 1);
  for (let step = 0; step <= last; step++) {
    const [zoom, next] = [zoomAt(step), zoomAt(step + 1)];
    for (const [where, list] of written) where(zoom).forEach((b, i) => (list[i] = b));
    for (const [m, places, fits = () => true] of all) {
      if (m.steps || !places.some((p) => p.from < next && fits(m, zoom) && room.free(boxes(Object.assign(m, p), zoom)))) continue;
      put((z) => boxes(m, z), zoom);
      m.steps = -1 << step;
    }
  }
  return [...greats(labels, wide), seat, ...all.map(([m]) => m)].filter((m) => m.steps && (only === null || m.steps & (1 << only)));
}

// ---- Writing ----

// The names that can be seen from somewhere: where, how large and how strong.
// With `dt`, the seconds since the last time, they come and go softly.
function* seen(marks, { view, fit, width, height, dt = Infinity }) {
  const zoom = view.k / fit;
  const step = stepAt(zoom);
  // Up close the names of realms step back, so that what is under them can be read.
  const near = Math.min(1, Math.max(0, 1.45 - zoom / 3.2));
  const larger = Object.fromEntries(Object.entries(HANDS).map(([kind, { grow }]) => [kind, fit * grow(zoom)]));
  for (const m of marks) {
    const there = m.kind === 'realm' ? Number(near > 0) : zoom < m.from ? 0 : (m.steps >>> step) & 1;
    if (!there && !m.shown) {
      m.shown = 0;
      continue;
    }
    const [a, b] = middle(m, zoom);
    const [x, y] = [a * view.k + view.x, b * view.k + view.y];
    const size = m.size * larger[m.kind];
    const reach = (m.w / 2 + Math.abs(m.shift ?? 0) + 2) * size;
    if (x + reach < 0 || x - reach > width || y + reach < 0 || y - reach > height) {
      m.shown = there; // nobody sees it come or go
      continue;
    }
    const was = m.shown ?? there;
    m.shown = there ? Math.min(1, was + dt / 0.22) : Math.max(0, was - dt / 0.16);
    const much = m.kind === 'realm' ? m.shown * near : m.shown;
    if (much) yield { m, x, y, size, much, changing: m.shown !== there };
  }
}

// Writes one name around its spot, `size` pixels high, where one unit of the map
// is `k` pixels. The answer is how far it reaches: left, top, right and low.
function pen(ctx, m, size, k, { pal, trunk, zoom }, much = 1) {
  const hand = HANDS[m.kind];
  const rows = m.rows ?? [m.text ?? trunk];
  const { shift = 0, drop = 0 } = m;
  const letters = m.run ? along(m, size / k).map(([c, x, y, turn]) => [c, (x - m.x) * k, (y - m.y) * k, turn]) : rows.map((t, i) => [t, shift * size, (drop + (i - (rows.length - 1) / 2) * 0.98) * size, m.turn ?? 0]);
  if (ctx) {
    ctx.font = `${size}px ${hand.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.fillStyle = pal[hand.color];
    ctx.strokeStyle = pal.land;
    ctx.lineWidth = size * hand.halo;
    // Where letters are large, a halo that lets the land through shows its seams.
    const halo = m.kind === 'realm' ? 0.7 : hand.grow === great && !m.run ? 0.82 + 0.18 * Math.min(1, Math.max(0, zoom - 1)) : 0.82;
    for (const pass of hand.halo ? ['strokeText', 'fillText'] : ['fillText']) {
      ctx.globalAlpha = much * (pass === 'strokeText' ? halo : { realm: 0.9, sea: 0.8 }[m.kind] ?? 1);
      for (const [c, x, y, turn] of letters) {
        ctx.save();
        ctx.translate(x, y);
        if (turn) ctx.rotate(turn);
        ctx[pass](c, 0, 0);
        ctx.restore();
      }
    }
  }
  const [xs, ys] = [letters.map(([, x]) => x), letters.map(([, , y]) => y)];
  const [side, high] = m.run ? [size, size] : m.turn === undefined ? [((m.w || 5) / 2 + 0.35) * size, 0.85 * size] : [size, size];
  return [Math.min(...xs) - side, Math.min(...ys) - high, Math.max(...xs) + side, Math.max(...ys) + high];
}

// Writes all of them on a canvas in pixels, once.
export function write(ctx, marks, how) {
  for (const { m, x, y, size, much } of seen(marks, how)) {
    ctx.save();
    ctx.translate(x, y);
    pen(ctx, m, size, how.view.k, { ...how, zoom: how.view.k / how.fit }, much);
    ctx.restore();
  }
}

// What is written within a box of the screen, cut out as a picture with `dpr` dots to a
// pixel. Whoever draws over it can show it again on top.
export function cutting(marks, [left, top, right, low], { width, height, ...how }, dpr) {
  const { view, fit } = how;
  const [west, north, east, south] = [Math.max(0, left), Math.max(0, top), Math.min(width, right), Math.min(height, low)];
  const about = { ...how, zoom: view.k / fit };
  const some = [];
  for (const n of seen(marks, { view, fit, width, height })) {
    const [a, b, c, d] = pen(null, n.m, n.size, view.k, about);
    const box = [Math.max(west, a + n.x), Math.max(north, b + n.y), Math.min(east, c + n.x), Math.min(south, d + n.y)];
    if (box[0] < box[2] && box[1] < box[3]) some.push([n, box]);
  }
  if (!some.length) return null;
  const [x, y] = [0, 1].map((i) => Math.floor(Math.min(...some.map(([, b]) => b[i]))));
  const [w, h] = [Math.max(...some.map(([, b]) => b[2])) - x, Math.max(...some.map(([, b]) => b[3])) - y].map(Math.ceil);
  const desk = new OffscreenCanvas(Math.round(w * dpr), Math.round(h * dpr));
  const ctx = desk.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.translate(-x, -y);
  for (const [n] of some) {
    ctx.save();
    ctx.translate(n.x, n.y);
    pen(ctx, n.m, n.size, view.k, about, n.much);
    ctx.restore();
  }
  return { picture: desk.transferToImageBitmap(), x, y, width: w, height: h };
}

// The names on the page. Cutting letters takes long, so each name is written
// just once. That picture is moved, and stretched a little while one zooms. It
// stays on the graphics card, which would keep copies of any other for long.
export class Names {
  pictures = new Map();
  page = []; // the pictures of the names one sees, where they are, how strong, whose and how high
  turn = 0;
  desk = new OffscreenCanvas(8, 8);
  ctx = this.desk.getContext('2d');

  picture(m, size, k, how) {
    if (m.kind === 'capital') {
      // Only the page knows what the trunk is called.
      this.ctx.font = `100px ${HANDS.capital.font}`;
      m.w = this.ctx.measureText(how.trunk).width / 100;
    }
    const [left, top, right, low] = pen(null, m, size, k, how).map((v, i) => (i < 2 ? Math.floor(v) : Math.ceil(v)));
    Object.assign(this.desk, { width: right - left, height: low - top });
    this.ctx.translate(-left, -top);
    pen(this.ctx, m, size, k, how);
    this.pictures.get(m)?.picture.close();
    const p = { picture: this.desk.transferToImageBitmap(), left, top, size, look: how.look, trunk: how.trunk };
    this.pictures.set(m, p);
    return p;
  }

  // Shows them on a canvas with `dpr` dots to a pixel. While one is `zooming`,
  // names only have to be about right. The answer is whether there is more to do.
  show(ctx, marks, how) {
    const { view, fit, dpr, zooming } = how;
    const about = { ...how, zoom: view.k / fit };
    // A few at a time, but all of them at once if none is there yet.
    let left = marks === this.marks ? 3 : Infinity;
    this.marks = marks;
    this.page = [];
    this.turn++;
    let busy = false;
    for (const { m, x, y, size, much, changing } of seen(marks, how)) {
      const large = size * dpr;
      let p = this.pictures.get(m);
      const off = p ? large / p.size : 0;
      const good = off && p.look === how.look && p.trunk === how.trunk && (zooming ? off > 0.8 && off < 1.25 : Math.abs(off - 1) < 0.002);
      if (!good) {
        if (left > 0) {
          const began = performance.now();
          p = this.picture(m, large, view.k * dpr, about);
          left -= performance.now() - began;
        } else busy = true;
      }
      if (!p) {
        m.shown = 0; // it comes as soon as it is written
        continue;
      }
      busy ||= changing;
      p.turn = this.turn;
      ctx.globalAlpha = much;
      const r = large / p.size;
      const { width, height } = p.picture;
      const exact = Math.abs(r - 1) < 0.002;
      const at = exact ? [Math.round(x * dpr) + p.left, Math.round(y * dpr) + p.top, width, height] : [x * dpr + p.left * r, y * dpr + p.top * r, width * r, height * r];
      ctx.drawImage(p.picture, ...at);
      busy ||= !exact; // it is written again once one has stopped
      this.page.push([p.picture, at, much, m, large]);
    }
    ctx.globalAlpha = 1;
    for (const [m, p] of this.pictures) {
      if (p.turn > this.turn - 40) continue;
      p.picture.close();
      this.pictures.delete(m);
    }
    return busy;
  }

  // The name that is written at a spot of the page, in its dots. The names of realms lie
  // across all of their lands, so nobody means them.
  at(x, y) {
    return this.page.findLast(([, [left, top, w, h], much, m, size]) => {
      const edge = 0.35 * size;
      return m.kind !== 'realm' && !m.run && much > 0.5 && x > left + edge && x < left + w - edge && y > top + edge && y < top + h - edge;
    })?.[3] ?? null;
  }

  // Shows the names once more on a canvas above, over what covers them there: only within
  // some boxes, in pixels, and only where something is drawn already.
  atop(ctx, boxes, dpr) {
    const all = boxes.map((b) => b.map((v) => v * dpr));
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    for (const [left, top, right, low] of all) ctx.rect(left, top, right - left, low - top);
    ctx.clip();
    ctx.globalCompositeOperation = 'source-atop';
    for (const [picture, [x, y, w, h], much] of this.page) {
      if (!all.some(([left, top, right, low]) => x < right && x + w > left && y < low && y + h > top)) continue;
      ctx.globalAlpha = much;
      ctx.drawImage(picture, x, y, w, h);
    }
    ctx.restore();
  }
}
