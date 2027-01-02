// Everything that moves on the map: companies, camps, battles and banners.
// Where they stand is in map units. How big they are drawn is up to the screen,
// and companies of one house that come close together march as one army.

import { arrow, camp, cross, crossed, fight, numbered, pairs, pennant, plume, scout, signed, starry } from './camps.js';
import { glow } from './figures.js';
import { along, encloses, level, measured, node, spot } from './grid.js';
import { outskirts, smoke } from './heights.js';
import { covered } from './letters.js';
import { lay } from './names.js';
import { hash } from './noise.js';
import { TAU, clamp } from './numbers.js';
import { path } from './roads.js';
import { HAMLETS, cover, crowded, shape, within } from './standing.js';
import { outlines } from './towns.js';
import { boat, courier, traveller } from './travellers.js';
import { screen } from './woods.js';
import { feast, parley, worker } from './works.js';
import { finder } from './world.js';
import { breathe, wyrm } from './wyrm.js';

export const HOUR = 36e5;
const MARCH = 9; // seconds from the capital to wherever they are going
const NEAR = 46; // pixels within which companies of a house join up
const CLOSER = Array.from({ length: 16 }, (_, i) => 2 ** (-i / 4)); // from the whole map to 13 times as close

const SIGILS = ['chevron', 'sun', 'cross', 'moon', 'pale', 'star', 'bend', 'ring'];

// What something on the land hides of whoever passes behind it, house by house: where that
// is, from where on to the back, and all of the map but that.
function screens(f) {
  const { type, x, y, w, h } = f;
  const but = (draw) => {
    const path = new Path2D();
    path.rect(-1e4, -1e4, 3e4, 3e4);
    draw(path);
    return path;
  };
  if (type === 'tree') {
    const [half, high] = shape(f);
    return [{ left: x - 1.3 * half, right: x + 1.3 * half, top: y - 1.25 * high, foot: y, path: but((p) => screen(p, f)) }];
  }
  const r = w / 2;
  const own = {
    peak: () => [{ foot: y, line: outskirts(f) }],
    pyramid: () => [{ foot: y, line: [x - r, y, x, y - w * 0.72, x + r, y] }],
    mill: () => [{ foot: y, line: [x - r * 0.42, y, x - r * 0.3, y - r * 1.2, x, y - r * 1.6, x + r * 0.3, y - r * 1.2, x + r * 0.42, y] }],
  }[type]?.() ?? outlines(f);
  return own.map(({ foot, line }) => {
    const [xs, ys] = [0, 1].map((n) => line.filter((_, i) => i % 2 === n));
    return {
      left: Math.min(...xs), right: Math.max(...xs), top: type === 'peak' ? y - h : Math.min(...ys), foot,
      path: but((p) => {
        for (let i = 0; i < line.length; i += 2) p[i ? 'lineTo' : 'moveTo'](line[i], line[i + 1]);
        p.closePath();
      }),
    };
  });
}
// How large a cart may be, to either side, to pass behind what is small. Trees and houses
// that are smaller than it would only cut holes into it.
const BEHIND = { tree: 7, mill: 7, town: 5, hamlet: 5 };
const HIDES = new Set([...Object.keys(BEHIND), 'peak', 'pyramid']);
const HIDDEN = new Set(['worker', 'traveller', 'rider']); // who passes behind them, as all else is in front

// Where one can work by something: how far out from its middle, in parts of its width and
// more, and how far down. All but the first are only there for people to be seen, as in a
// wood most of it is behind trees, so they are the worse the farther away they are.
const PLACES = [0, 1.5, 3, 4.5, 6].flatMap((down) => [[1, 0], [1, 2], [1, 4], [0.35, 0]].map(([part, more]) => ({ part, more, down, cost: 0.05 * (down + more + 4 * (1 - part)) }))).sort((a, b) => a.cost - b.cost);
// How many map units there are to a unit of them up close, and what one wants to see around
// where they stand: themselves above all, and what they work on to both sides.
export const LIFE = 0.214;
const SCENE = [-3, -1.8, -0.7, 0, 0.7, 1.8, 3].flatMap((u) => [0.2, 0.7, 1.3].map((v) => [u, v]));

// The fire on a peak that changes a lot. The answer is the part of the screen that its
// smoke takes up, if one sees it.
export function blaze(ctx, f, view, pal, clock) {
  const { x, y, s, box } = smoke(f, view);
  if (Math.abs(x - innerWidth / 2) > innerWidth / 2 + 60 * s || Math.abs(y - innerHeight / 2) > innerHeight / 2 + 60 * s) return null;
  glow(ctx, x, y, 24 * s, pal, 0.8 + 0.2 * Math.sin(clock * 3 + f.x));
  // All of them change from a haze to a drawing at the same distance.
  const near = clamp((view.k - 1.75) / 0.45, 0, 1);
  plume(ctx, x, y, s, clock + f.x, pal, near * near * (3 - 2 * near));
  return box;
}

// What people do on each kind of ground.
const TOO_LONG = 6; // seconds that one may look at somebody
const FACES = 8; // pixels to a unit from which on one sees faces, and they see us
const MIDDLE = 0.3; // how far from the middle one looks, in parts of the window
const TRADE = { tree: 'woodcutter', field: 'farmer', peak: 'miner', mill: 'farmer', hill: 'shepherd', tuft: 'shepherd', dune: 'digger', pyramid: 'digger', town: 'mason', hamlet: 'mason' };
const RIDERS = 5; // most of them that are on their way at once
const NEWS = 12 * HOUR; // for how long something that landed is worth a ride
const FEAST = 4 * HOUR; // and a feast

// Who travels on a road, and how much faster than a cart.
const PACE = { cart: 1, hay: 0.7, coach: 1.6, mules: 0.8, pilgrims: 0.8, flock: 0.6, camels: 0.8 };
const USUAL = ['cart', 'coach', 'hay', 'pilgrims', 'cart', 'mules', 'flock'];

// From how close there is so much room, in pixels, around each of a list, when those
// before it come first. So nobody appears or leaves as one moves, and as one comes closer
// there are only ever more.
function thinned(list, room) {
  list.forEach((a, i) => {
    a.from = 0;
    for (const b of list.slice(0, i)) a.from = Math.max(a.from, room / Math.max(1e-3, Math.hypot(a.mx - b.mx, a.my - b.my)));
  });
  return list;
}

// How much larger many are drawn than a single company, and how far their banner flies.
const sized = ({ list }) => Math.min(1.7, 1 + 0.14 * Math.log2(list.length));
const flying = (a) => (a.list.length > 9 ? 42 : a.list.length > 1 ? 36 : 24) * sized(a);
const touch = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

export class Muster {
  companies = new Map();
  bursts = [];
  armies = [];
  battles = [];
  flags = [];
  scouts = [];
  tense = []; // files that several work on, and it would still fit together
  life = null;
  world = null;
  houses = new Map(); // name -> its place in the palette
  roads = [];
  fires = []; // the peaks that change the most
  only = null; // the one house to show, if any
  placed = null; // what everything was last arranged for
  whole = 0.6; // pixels to a unit when one sees the whole map
  gone = 0; // how far the carts have come
  since = 0; // and up to when
  large = []; // what hides even a cart that is drawn large
  screens = new Map(); // of all that something passed behind
  stands = new Map(); // where the army of each company camps
  workers = []; // where files were changed lately
  riders = []; // who brings word of what has landed
  rode = 0; // how far riders have come since the page was opened
  walkers = []; // who is on the roads
  paved = null; // the roads they were sent out on
  flight = null; // where the dragon is
  gaze = null; // the part of the window that one looks at: its middle, and how far around
  held = null; // where one looks from, and since when
  caught = null; // who looks back at us right now, or the one nearest to the middle
  first = null; // and who that was a moment ago
  mate = null; // whoever one travels along with
  besides = new Map(); // where by a place people work
  hiders = new Map(); // what stands in front of others, and hides them
  moods = new Map(); // how each of them takes it
  known = null; // who of those at work, at talks and at a feast was there a moment ago

  // `names` are the great ones of the land.
  chart(world, names = []) {
    this.placed = null;
    Object.assign(this, { world, names });
    this.find = finder(world);
    this.large = world.features.filter((f) => f.type === 'peak' || f.type === 'pyramid');
    this.screens.clear();
    this.stands.clear();
    this.besides.clear();
    this.hiders.clear();
    this.moods.clear();
    for (const c of this.companies.values()) [c.x, c.y] = this.find(c.files[0]);
    this.riders = [];
    if (this.life) this.hire();
  }

  // Puts somebody to work wherever a file was changed in the last day, the latest first, and
  // sends out riders with the news.
  hire() {
    const { features, hamlets, towns } = this.world;
    const things = new Map(features.filter((f) => TRADE[f.type]).map((f) => [f.path, f]));
    const homes = new Map([...hamlets.map((f) => [f.path, { ...f, type: 'hamlet' }]), ...towns.map((f) => [f.path, { ...f, type: 'town' }])]);
    const at = new Map();
    for (const [path, , , when, house] of (this.life.heat ?? []).toSorted((a, b) => b[3] - a[3])) {
      if (when < Date.now() - 24 * HOUR || (this.only && house !== this.only)) continue;
      // A file that one cannot see is somewhere in the houses of its folder.
      const f = things.get(path) ?? homes.get(path.slice(0, path.lastIndexOf('/')));
      if (!f || at.has(f)) continue;
      if (!this.besides.has(f.path)) this.besides.set(f.path, this.beside(f));
      const place = this.besides.get(f.path);
      if (place) at.set(f, { path, house, at: when, kind: TRADE[f.type], seed: hash(path) % 997, ...place });
    }
    this.workers = thinned([...at.values()], 84);

    const old = new Map(this.riders.map((r) => [r.id, r]));
    const news = this.life.deeds.filter((d) => d.at > Date.now() - NEWS && (!this.only || d.house === this.only));
    this.riders = news.slice(0, RIDERS).map((d) => {
      if (old.has(d.id)) return old.get(d.id);
      const [x, y] = this.find(d.path);
      const run = measured(path(this.world, x, y));
      // Those that were under way before the page was opened are anywhere by now.
      return { ...d, run, seed: hash(d.id) % 997, since: this.rode - (this.seen?.has(d.id) === false ? 0 : (hash(d.id) % 100) / 100) * run.long };
    }).filter((r) => r.run.long > 20);
    this.seen = new Set(this.life.deeds.map((d) => d.id));
  }

  color(house, pal) {
    const i = this.houses.get(house);
    return i === undefined ? pal.plain : (pal.houses[i] ?? pal.plain);
  }

  sigil(house, houses = this.houses) {
    return SIGILS[(houses.get(house) ?? hash(house)) % SIGILS.length];
  }

  // Shows only the work of one house, or of all of them.
  show(house) {
    this.only = house;
    if (this.life) this.hire();
  }

  // Takes in the latest news and returns what is worth telling.
  apply(life, still = false) {
    const first = !this.life;
    const news = [];
    // A house keeps its color for as long as the page is open.
    for (const { name } of life.houses) if (!this.houses.has(name) && this.houses.size < 8) this.houses.set(name, this.houses.size);
    const old = this.companies;
    const seen = new Set(this.life?.deeds.map((d) => d.id));
    const out = new Map(this.life?.scouts.map((s) => [s.id, s]));
    const fought = new Set(this.life?.battles.map((b) => b.paths[0]));
    this.companies = new Map();
    for (const c of life.companies) {
      const [x, y] = this.find(c.files[0]);
      const was = old.get(c.id);
      const now = { ...c, x, y, route: was?.route ?? null, t: was?.t ?? 1 };
      if (!was && !first) {
        news.push({ type: 'raised', house: c.house, at: c.at, path: c.files[0], branch: c.id });
        if (!still) Object.assign(now, { route: path(this.world, x, y), t: 0 });
      } else if (was && was.head !== c.head) {
        news.push({ type: 'pressed', house: c.house, at: c.at, path: c.files[0], branch: c.id });
        this.burst(x, y, c.house, 0.6);
        if (!still && Math.hypot(was.x - x, was.y - y) > 12) Object.assign(now, { route: [x, y, was.x, was.y], t: 0 });
      }
      this.companies.set(c.id, now);
    }
    if (!first) {
      for (const d of life.deeds) {
        if (seen.has(d.id)) continue;
        const [x, y] = this.find(d.path);
        news.push({ type: 'landed', house: d.house, at: d.at, path: d.path, branch: d.branch, subject: d.subject });
        this.burst(x, y, d.house, 1.4);
      }
      for (const s of life.scouts) {
        if (!out.has(s.id)) news.push({ type: 'scouting', house: s.house, at: s.at, path: s.files[0] });
        else if (out.get(s.id).at !== s.at) this.burst(...this.find(s.files[0]).slice(0, 2), s.house, 0.35);
      }
      for (const b of life.battles) {
        if (fought.has(b.paths[0])) continue;
        const [x, y] = this.find(b.paths[0]);
        news.push({ type: 'battle', ...this.sides(b), at: Date.now(), path: b.paths[0] });
        this.burst(x, y, null, 1.6);
      }
    }
    this.life = life;
    this.placed = null;
    this.hire();
    return news;
  }

  sides(b) {
    const sides = [...b.sides];
    return { houses: [...new Set(sides.map((id) => this.companies.get(id)?.house).filter(Boolean))], many: sides.length };
  }

  burst(x, y, house, size) {
    this.bursts = [...this.bursts.slice(-11), { x, y, house, size, t: 0 }];
  }

  tick(dt) {
    for (const c of this.companies.values()) {
      if (c.t >= 1) continue;
      c.t = Math.min(1, c.t + dt / MARCH);
      if (c.t === 1) {
        c.route = null;
        this.placed = null; // now it pitches its tents
        this.burst(c.x, c.y, c.house, 0.8);
      }
    }
    for (const b of this.bursts) b.t += dt / 2.6;
    this.bursts = this.bursts.filter((b) => b.t < 1);
    for (const a of [...this.workers, ...this.tense, ...this.flags, ...this.walkers]) if (a.up !== undefined) a.up = clamp(a.up + (a.wanted ? dt : -dt) / 0.35);
    // Whoever has to camp elsewhere walks there.
    for (const { stand } of this.armies) if (stand) stand.lag = Math.hypot(...stand.lag) < 0.2 ? [0, 0] : stand.lag.map((v) => v * Math.exp(-9 * dt));
  }

  get active() {
    return this.bursts.length > 0 || [...this.companies.values()].some((c) => c.t < 1) || this.armies.some(({ stand }) => stand && (stand.lag[0] || stand.lag[1])) || [this.workers, this.tense, this.flags].some((list) => list.some((a) => a.up !== undefined && a.up !== Number(a.wanted)));
  }

  where(c) {
    if (c.t >= 1 || !c.route) return [c.x, c.y];
    const k = c.t * c.t * (3 - 2 * c.t);
    return along(c.route, 1 - k); // a route is written from its end
  }

  // From how many distances an army stands on dry land if it camps on this side of
  // its spot. The closer one looks the closer to the spot that is.
  dry({ mx, my }, turn, far) {
    const [dx, dy] = [(Math.cos(turn) * far) / this.whole, (Math.sin(turn) * far) / this.whole];
    return CLOSER.filter((part) => this.world.high[node(mx + part * dx, my + part * dy)] > 0).length;
  }

  // Decides who marches together and who has to step aside, on this screen.
  arrange(view, scale) {
    const now = [view.k, view.x, view.y, scale, this.only, Math.floor(Date.now() / 6e4)].join();
    if (now === this.placed && ![...this.companies.values()].some((c) => c.t < 1)) return;
    this.placed = now;
    const at = (x, y) => [x * view.k + view.x, y * view.k + view.y];
    const near = NEAR * scale;
    this.battles = [];
    for (const b of this.life.battles) {
      if (this.only && !this.sides(b).houses.includes(this.only)) continue;
      const [x, y] = this.find(b.paths[0]);
      const [sx, sy] = at(x, y);
      const join = this.battles.find((o) => Math.hypot(o.x - sx, o.y - sy) < near * 1.3);
      if (join) {
        join.list.push(b);
        for (const s of b.sides) join.sides.add(s);
      } else this.battles.push({ x: sx, y: sy, mx: x, my: y, list: [b], sides: new Set(b.sides) });
    }

    // Its number stands below it, or beside it where the name of a land would be in the way.
    for (const b of this.battles) b.aside = [1, 1.4, 2, 2.8].some((zoom) => {
      const [side, top, low] = [11, 14, 34].map((v) => v / (this.whole * zoom));
      return this.names.some((l) => touch(covered(l, zoom), [b.mx - side, b.my + top, b.mx + side, b.my + low]));
    });

    this.armies = [];
    for (const c of this.companies.values()) {
      if (this.only && c.house !== this.only) continue;
      const [mx, my] = this.where(c);
      const [x, y] = at(mx, my);
      const join = c.t < 1 ? null : this.armies.find((a) => a.house === c.house && !a.marching && Math.hypot(a.hx - x, a.hy - y) < near);
      if (join) join.list.push(c);
      else this.armies.push({ house: c.house, list: [c], x, y, mx, my, hx: x, hy: y, marching: c.t < 1 });
    }
    // Battles hold their ground and armies make room, the largest first.
    this.armies.sort((a, b) => b.list.length - a.list.length);
    this.pitch(view, scale);

    this.scouts = [];
    for (const c of this.life.scouts) {
      if (this.only && c.house !== this.only) continue;
      const [x, y] = at(...this.find(c.files[0]));
      const join = this.scouts.find((o) => o.house === c.house && Math.hypot(o.x - x, o.y - y) < 26 * scale);
      if (join) join.list.push(c);
      else this.scouts.push({ house: c.house, list: [c], x, y });
    }

    this.tense = [];
    for (const { sides, path: file } of view.k > 1.7 * this.whole ? this.life.tense : []) {
      if (!sides.every((id) => this.companies.has(id)) || (this.only && !this.sides({ sides }).houses.includes(this.only))) continue;
      const join = this.tense.find((t) => t.path === file);
      const [x, y] = at(...this.find(file));
      if (join) for (const id of sides) join.sides.add(id);
      else this.tense.push({ x, y, mx: (x - view.x) / view.k, my: (y - view.y) / view.k, path: file, sides: new Set(sides) });
    }
    thinned(this.tense, 62);

    this.flags = [];
    for (const d of this.life.deeds) {
      if (d.at < Date.now() - 24 * HOUR || (this.only && d.house !== this.only)) continue;
      const [mx, my] = this.find(d.path);
      const [x, y] = at(mx, my);
      const join = this.flags.find((f) => f.house === d.house && Math.hypot(f.x - x, f.y - y) < 20 * scale);
      if (join) join.list.push(d);
      else this.flags.push({ x, y, house: d.house, list: [d] });
    }
    this.employ(view, scale);
  }

  // Decides who of those at work, at talks and at a feast can be seen: there has to be room
  // for them, and they never stand in the way of armies and battles.
  employ(view, scale) {
    const close = view.k > HAMLETS * this.whole;
    const held = [...this.battles.map((b) => [b.x, b.y, 50]), ...this.armies.map((a) => [a.x, a.y - 8 * scale, 27])];
    const free = (x, y, more = []) => [...held, ...more].every(([a, b, far]) => Math.hypot(a - x, b - y) > far * scale);
    for (const f of this.flags) f.wanted = close && f.list.some((d) => d.at > Date.now() - FEAST) && free(f.x, f.y);
    const feasts = this.flags.filter((f) => f.wanted).map((f) => [f.x, f.y, 34]);
    for (const t of this.tense) t.wanted = view.k > 4.5 * this.whole && view.k / scale > t.from && free(t.x, t.y + 13 * scale, feasts);
    const talks = this.tense.filter((t) => t.wanted).map((t) => [t.x, t.y + 13 * scale, 32]);
    for (const w of this.workers) {
      w.x = w.mx * view.k + view.x + w.side * 8 * scale;
      w.y = w.my * view.k + view.y + 2 * scale;
      w.wanted = close && view.k / scale > w.from && free(w.x, w.y, feasts.concat(talks));
    }
    // Whoever was there a moment ago, still is.
    const { known } = this;
    this.known = new Map();
    for (const [name, list] of Object.entries({ flag: this.flags, tense: this.tense, worker: this.workers })) for (const a of list) {
      const key = `${name} ${a.path ?? a.list[0].id}`;
      a.up = known ? (known.get(key)?.up ?? 0) : Number(a.wanted);
      this.known.set(key, a);
    }
  }

  // Finds a place for every army. One that camps somewhere already keeps to that side
  // of its spot for as long as it can, or it would leap back and forth as one comes
  // closer. Only when one sees the whole map all of them choose anew.
  pitch(view, scale) {
    const camps = this.armies.filter((a) => !a.marching);
    // How much room a battle needs, and another army. An army stands on its spot with
    // its banner above, so it is measured from halfway up.
    const fights = this.battles.map((b) => [b, 52, -17, 1]);
    // To its sides it needs more if the red cross of one would be on the long banner of the
    // other, even where one of them stands a little higher.
    const reach = (a, b) => (b.list.some((c) => c.clashes) ? flying(a) + 15 * sized(b) : 0);
    const wider = (a, b) => Math.max(reach(a, b), reach(b, a)) / 43;
    const beside = (a, list) => list.map((b) => [b, 43, 0, wider(a, b) > 1 ? 1.15 * wider(a, b) : 1]);
    const gap = (x, y, [b, far, up, wide]) => Math.hypot((x - b.x) / wide, y + up * scale - b.y) / (far * scale);
    const clear = (x, y, others, much = 0.999) => others.every((o) => gap(x, y, o) >= much);
    const tight = (x, y, others) => others.reduce((least, o) => Math.min(least, gap(x, y, o)), 1);

    const known = view.k > 1.005 * this.whole ? camps.map((a) => this.stands.get(a.list[0].id)) : [];
    const sure = camps.filter((a, i) => known[i]);
    for (const [i, a] of camps.entries()) if (known[i]) [a.x, a.y] = [a.hx + known[i].at[0] * scale, a.hy + known[i].at[1] * scale];
    const fresh = camps.filter((a, i) => {
      if (!known[i]) return true;
      // It makes room for the larger ones, but goes where it is in nobody's way.
      const larger = [...fights, ...beside(a, camps.slice(0, i).filter((b) => sure.includes(b)))];
      const all = [...fights, ...beside(a, sure.filter((b) => b !== a))];
      const spot = this.stay(a, known[i], view, scale, (x, y, much) => clear(x, y, all, much), (x, y, much) => clear(x, y, larger, much));
      if (spot) [a.x, a.y] = spot;
      else {
        sure.splice(sure.indexOf(a), 1);
        [a.x, a.y] = [a.hx, a.hy];
      }
      return !spot;
    });

    const around = fresh.map((a, i) => [...fights, ...beside(a, [...sure, ...fresh.slice(0, i)])]);
    for (let n = 0; n < 14; n++) {
      fresh.forEach((a, i) => {
        for (const [b, far, up, wide] of around[i]) {
          let [dx, dy] = [(a.x - b.x) / wide, a.y + up * scale - b.y];
          const gap = Math.hypot(dx, dy);
          if (gap >= far * scale) continue;
          if (gap < 1) [dx, dy] = [Math.cos(camps.indexOf(a) * 2.4), Math.sin(camps.indexOf(a) * 2.4)];
          const push = (far * scale - gap) / (Math.hypot(dx, dy) || 1);
          a.x += dx * push * 0.6 * wide;
          a.y += dy * push * 0.6;
        }
      });
    }
    // If that puts them in the water, on this screen or from further away, they camp on
    // another side of their spot.
    for (const a of fresh) {
      const [dx, dy] = [a.x - a.hx, a.y - a.hy];
      const turn = Math.atan2(dy, dx);
      if ((!dx && !dy) || this.dry(a, turn, Math.hypot(dx, dy)) === CLOSER.length) continue;
      const others = [...fights, ...beside(a, camps.filter((b) => b !== a))].filter(([b]) => Math.hypot(b.x - a.hx, b.y - a.hy) < 190 * scale);
      let most = 0;
      for (let n = 0; n < 72 && most < CLOSER.length; n++) {
        const side = turn + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * (Math.PI / 36);
        for (let far = 30 * scale; far < 130 * scale; far += 5 * scale) {
          const [x, y] = [a.hx + far * Math.cos(side), a.hy + far * Math.sin(side)];
          if (!clear(x, y, others, 0.95)) continue;
          const dry = this.dry(a, side, far);
          if (dry > most) [most, a.x, a.y] = [dry, x, y];
          break;
        }
      }
    }

    // Each walks there from where it was seen last, and a company that parts from an
    // army sets out from there.
    const stands = new Map();
    for (const [i, a] of camps.entries()) {
      const { id } = a.list[0];
      const old = this.stands.get(id);
      const at = [(a.x - a.hx) / scale, (a.y - a.hy) / scale];
      const from = !old ? at : old.lead === id ? old.at.map((v, j) => v + old.lag[j]) : [((old.mx - a.mx) * view.k) / scale, ((old.my - a.my) * view.k) / scale];
      // In a crowd there may never be as much room as there should be.
      const room = tight(a.x, a.y, [...fights, ...beside(a, camps.slice(0, i))]);
      a.stand = { lead: id, at, lag: from.map((v, j) => v - at[j]), room };
      for (const c of a.list) stands.set(c.id, a.stand);
    }
    this.stands = stands;
  }

  // Where an army camps that keeps to its side. It comes closer to its spot as soon as
  // it can, and makes room if it has to. Nowhere, if that does not work any longer.
  // `free` tells whether nobody is at a place, and `fair` whether nobody larger is.
  stay(a, { lead, at: [x, y], room }, view, scale, free, fair) {
    const was = Math.hypot(x, y);
    // Where it is already, a little less room will do.
    const less = lead === a.list[0].id ? Math.min(0.95, 0.96 * room) : undefined;
    if (was ? free(a.hx, a.hy) : fair(a.hx, a.hy, less)) return [a.hx, a.hy];
    if (!was) return null;
    const spot = (far) => [a.hx + (x / was) * far * scale, a.hy + (y / was) * far * scale];
    const dry = ([u, v]) => this.world.high[node((u - view.x) / view.k, (v - view.y) / view.k)] > 0;
    const good = (far, much) => free(...spot(far), much) && dry(spot(far));
    // To the very edge of the free room, or it would go there by steps.
    const edge = (no, yes) => {
      for (let n = 0; n < 8; n++) {
        const half = (no + yes) / 2;
        if (good(half)) yes = half;
        else no = half;
      }
      return yes;
    };
    // There is no need to go far around others for a place that is only just free.
    for (let far = 10; far < was - 25; far += 5) if (good(far, 1.2)) return spot(far);
    for (let off = 0; off < 130; off += 2) {
      for (const far of off ? [was - off, was + off] : [was]) {
        if (far <= 0 || far > Math.max(130, was) || !good(far)) continue;
        if (far > was) return spot(edge(far - 2, far));
        let close = far;
        while (close > 2 && good(close - 2)) close -= 2;
        return spot(close > 2 ? edge(close - 2, close) : close);
      }
      // Even in the water, where it only is because all else was worse.
      if (!off && fair(...spot(was), less)) return spot(was);
    }
    return null;
  }

  // Where they are right now, as some are still on their way.
  walk(view, scale, still) {
    for (const a of this.armies) {
      const { stand } = a;
      if (!stand) continue;
      if (still) stand.lag = [0, 0];
      const [x, y] = stand.at.map((v, i) => (v + stand.lag[i]) * scale);
      [a.x, a.y] = [a.hx + x, a.hy + y];
      [stand.mx, stand.my] = [a.mx + x / view.k, a.my + y / view.k];
    }
  }

  // What is under the pointer.
  hit(x, y, scale) {
    const { flight } = this;
    if (flight && Math.hypot(flight.x - x, flight.y - y) < flight.far) return { type: 'dragon', of: flight };
    for (const b of this.battles) {
      // The star, and its number.
      const s = starry(b, scale);
      const [u, v] = numbered(b);
      if (Math.hypot(b.x - x, b.y - y) < 21 * s || (Math.abs(b.x + u * s - x) < 8 * s && Math.abs(b.y + v * s - y) < 7 * s)) return { type: 'battle', of: b };
    }
    for (const a of this.armies) if (x > a.x - 16 * scale * sized(a) && x < a.x + (flying(a) + 3) * scale && y < a.y + 10 * scale && y > a.y - 40 * scale * sized(a)) return { type: 'army', of: a };
    for (const c of this.scouts) if (Math.abs(c.x - x) < 11 * scale && y < c.y + 5 * scale && y > c.y - 24 * scale) return { type: 'scout', of: c };
    for (const f of this.flags) if (Math.abs(f.x + 4 * scale - x) < 9 * scale && y < f.y + 4 && y > f.y - 20 * scale) return { type: 'flag', of: f };
    for (const t of this.tense) if (Math.hypot(t.x - x, t.y - y) < 8 * scale || (t.up && Math.abs(t.x - x) < 11 * scale && y > t.y && y < t.y + 15 * scale)) return { type: 'tense', of: t };
    const on = (a, wide, high) => Math.abs(a.x - x) < wide * scale && y < a.y + 3 * scale && y > a.y - high * scale;
    for (const r of this.riders) if (r.seen && on(r, 11, 15)) return { type: 'rider', of: r };
    for (const w of this.workers) if (w.up && on(w, 10, 11)) return { type: 'worker', of: w };
    for (const w of this.walkers) if (w.seen && on(w, 12, 10)) return { type: 'traveller', of: w };
    return null;
  }

  draw(ctx, view, { pal, scale, clock, over, zoom, still = false, atop = () => {} }) {
    const now = Date.now();
    this.watch(view, scale, clock);
    this.whole = view.k / zoom;
    this.arrange(view, scale);
    this.walk(view, scale, still);
    const at = (x, y) => [x * view.k + view.x, y * view.k + view.y];
    const seen = (x, y, far = 90 * scale) => x > -far && y > -far && x < view.width + far && y < view.height + far;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (const t of this.tense) {
      const [a, b = a] = this.sides(t).houses.map((h) => this.color(h, pal));
      if (seen(t.x, t.y)) crossed(ctx, t.x, t.y, scale, [a, b], pal, clock);
    }
    if (still) for (const a of [...this.workers, ...this.tense, ...this.flags]) a.up = Number(a.wanted);
    this.traffic(ctx, { at, seen, view, zoom, pal, scale, clock, still });
    const smoke = this.fires.map((f) => blaze(ctx, f, view, pal, clock)).filter(Boolean);
    if (smoke.length) atop(ctx, smoke);
    for (const f of this.flags) {
      if (!seen(f.x, f.y)) continue;
      const color = this.color(f.house, pal);
      pennant(ctx, f, color, pal, scale, clock);
      if (!f.up) continue;
      const seed = hash(f.list[0].id) % 997;
      const { look } = this.mood(f.list[0].id, f, seed, { type: 'flag', scale, clock, still });
      feast(ctx, f.x, f.y, scale * f.up, { color, seed, look }, clock, pal);
    }

    // The road home, for the army under the pointer.
    if (over?.type === 'army') {
      for (const c of over.of.list.slice(0, 6)) {
        const line = path(this.world, c.x, c.y).map((v, i) => v * view.k + (i % 2 ? view.y : view.x));
        ctx.beginPath();
        ctx.moveTo(line[0], line[1]);
        for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i], line[i + 1]);
        ctx.setLineDash([7 * scale, 6 * scale]);
        ctx.lineDashOffset = clock * 14;
        ctx.strokeStyle = c.clashes ? pal.blood : this.color(c.house, pal);
        ctx.lineWidth = 2.4 * scale;
        ctx.stroke();
        ctx.setLineDash([]);
        if (c.clashes) cross(ctx, ...along(line, 0.5), 7 * scale, pal);
      }
    }

    for (const b of this.battles) this.charge(ctx, b, { pal, scale, clock, seen });
    for (const b of this.bursts) {
      const [x, y] = at(b.x, b.y);
      const k = 1 - (1 - b.t) ** 3;
      ctx.strokeStyle = b.house ? this.color(b.house, pal) : pal.blood;
      for (const [far, w] of [[1, 4], [0.7, 2]]) {
        ctx.globalAlpha = (1 - b.t) * 0.8;
        ctx.lineWidth = w * scale * (1 - b.t);
        ctx.beginPath();
        ctx.arc(x, y, 70 * scale * b.size * k * far, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    const feel = (type, key, a) => this.mood(key, a, a.seed ?? hash(key) % 997, { type, scale, clock, still });
    // In a battle every pair has a mood of its own. In a camp they all do as one, and they
    // stand in a row from which the nearest is looked at.
    const dry = (b) => (x, y) => clamp(level(this.world, b.mx + x / view.k, b.my + y / view.k) * 0.4);
    const strife = (b) => {
      if (!this.gaze) return undefined;
      const [id] = b.sides;
      const moods = new Map(pairs(b, scale, dry(b)).map((p) => [p.i, this.mood(`${id} ${p.i}`, p, hash(id) % 997 + p.i, { type: 'battle', scale, clock, still })]));
      return (i) => moods.get(i) ?? { lost: 0 };
    };
    const row = (a) => {
      const s = scale * sized(a);
      return { x: clamp(this.gaze?.x ?? 0, a.x - 15 * s, a.x + 20 * s), y: a.y + 10 * s };
    };
    const all = [
      ...this.scouts.map((c) => [c, () => scout(ctx, c, this.color(c.house, pal), pal, scale, clock, now)]),
      ...this.armies.map((a) => [a, () => camp(ctx, a, { color: this.color(a.house, pal), mark: this.sigil(a.house), pal, scale, clock, now, zoom, mood: feel('army', a.list[0].id, row(a)) })]),
      ...this.battles.map((b) => [b, () => fight(ctx, b, pal, scale, clock, this.sides(b).houses.map((h) => this.color(h, pal)), zoom, dry(b), strife(b))]),
      ...this.tense.filter((t) => t.up).map((t) => [t, () => parley(ctx, t.x, t.y + 13 * scale, scale * t.up, this.sides(t).houses.map((h) => this.color(h, pal)), clock, pal, feel('tense', t.path, t).look)]),
      ...this.workers.filter((w) => w.up).map((w) => [w, () => this.behind(ctx, (w.x - view.x) / view.k, (w.y - view.y) / view.k, view, (15 * scale) / view.k, () => {
        const { look, lost } = feel('worker', w.path, w);
        worker(ctx, w.x, w.y, scale * w.up, { kind: w.kind, color: this.color(w.house, pal), seed: w.seed, way: -w.side, look }, clock - lost, pal);
      })]),
    ];
    for (const [, show] of all.filter(([o]) => seen(o.x, o.y)).sort((a, b) => a[0].y - b[0].y)) show();
    this.dragon(ctx, view, pal, scale, clock);
    if (this.flight) this.mood('dragon', this.flight, 0, { type: 'dragon', scale, clock, still });
  }

  // Nobody feels a look from far away, or one that only passes over them: one has to see
  // their faces, and hold the map still or travel along.
  watch({ k, x, y, width, height }, scale, clock) {
    const { held } = this;
    if (!held || held.k !== k || held.x !== x || held.y !== y || clock < held.since) this.held = { k, x, y, since: clock };
    [this.first, this.caught] = [this.caught?.key, null];
    this.gaze = scale < FACES ? null : { x: width / 2, y: height / 2, wide: this.held.since < clock ? MIDDLE * width : 0, high: this.held.since < clock ? MIDDLE * height : 0 };
  }

  // Whoever is looked at for too long feels it: first a glance over the shoulder, and then
  // they stop and look back. If that does not help, they go on as if nothing was the matter,
  // but keep an eye on us. `lost` is how long they have stood still in all.
  mood(key, of, seed, { type, scale, clock, still }) {
    if (!this.moods.has(key)) this.moods.set(key, { lost: 0, eyed: 0, shy: 0 });
    const m = this.moods.get(key);
    const past = clamp(clock - (m.at ?? clock), 0, 0.25);
    m.at = clock;
    if (still) return m;
    const { gaze } = this;
    const [u, v] = gaze ? [of.x - gaze.x, of.y - 4 * scale - gaze.y] : [0, 0];
    let near = gaze && (of === this.mate || (Math.abs(u) < gaze.wide && Math.abs(v) < gaze.high));
    if (near && HIDDEN.has(type) && this.veiled(of, scale)) near = false;
    m.eyed = near ? m.eyed + past : 0;
    // Some feel it sooner than others.
    const t = m.eyed - TOO_LONG - (seed % 10) * 0.5;
    const caught = t > 1.7 && t < 9;
    // Once one looks away, it takes them a moment to go on.
    m.shy = caught ? 1.6 : Math.max(0, m.shy - past);
    if (m.shy > 0.9) m.lost += past;
    // Whoever was the first stays the one.
    const far = key === this.first ? -1 : Math.hypot(u, v);
    if (caught && !(this.caught?.far <= far)) this.caught = { key, type, of, far };
    if (caught || (t >= 9 && (t - 9) % 6 > 4.8)) m.look = 'us';
    else m.look = (t > 0 && t < 1.2) || (m.shy && m.shy < 0.8) ? 'back' : undefined;
    return m;
  }

  // All that hides others in a part of the map, house by house: how far down it stands, and
  // whether a spot is behind it.
  hiding(box) {
    return within(this.world, box).filter((f) => HIDES.has(f.type)).flatMap((f) => {
      if (!this.hiders.has(f)) this.hiders.set(f, f.type === 'town' || f.type === 'hamlet' ? outlines(f).map(({ foot, line }) => [foot, (x, y) => encloses(line, x, y)]) : [[f.y, cover(f)]]);
      return this.hiders.get(f);
    });
  }

  // Where by `f` one can work: on land, close by, and where one can be seen.
  beside(f) {
    const [half, , low] = shape(f);
    const dry = (x, y) => this.world.high[node(x, y)] > 0;
    const around = this.hiding({ left: f.x - half - 9, top: f.y - 2, right: f.x + half + 9, low: f.y + low + 7 });
    const ways = hash(f.path) % 2 ? [1, -1] : [-1, 1];
    let [best, least] = [null, Infinity];
    for (const { part, more, down, cost } of PLACES) {
      if (cost >= least) break;
      for (const side of ways) {
        // Before it means before all of it.
        const [mx, my] = [f.x + side * (half * part + more), f.y + down + (part < 1 ? low : 0)];
        if (!dry(mx + side * 8, my) || !dry(mx + side * 2, my)) continue;
        const [x, y] = [mx + side * 8 * LIFE, my + 2 * LIFE];
        const front = around.filter(([foot]) => foot > y);
        const veiled = SCENE.filter(([u, v]) => front.some(([, over]) => over(x + u, y - v))).length / SCENE.length;
        if (veiled + cost < least) [best, least] = [{ mx, my, side }, veiled + cost];
      }
    }
    return best;
  }

  // Whether somebody's face is behind something, so that they do not see us either.
  veiled({ x, y }, scale) {
    const { k, x: left, y: top } = this.held;
    const [mx, my] = [(x - left) / k, (y - top) / k];
    const face = my - (5.6 * scale) / k;
    return this.hiding({ left: mx, top: face, right: mx, low: my }).some(([foot, over]) => foot > my && over(mx, face));
  }

  // The largest battle, if it is large enough, has drawn a dragon.
  get prey() {
    const most = this.battles.reduce((a, b) => (b.sides.size > (a?.sides.size ?? 4) ? b : a), null);
    return most;
  }

  dragon(ctx, view, pal, scale, clock) {
    const { prey } = this;
    if (!prey) return (this.flight = null);
    const s = scale * (1.05 + 0.03 * Math.min(12, prey.sides.size));
    const at = (c) => {
      const a = c * 0.42;
      return [prey.x + Math.cos(a) * 82 * s + Math.sin(a * 2.3) * 12 * s, prey.y - 26 * s + Math.sin(a) * 44 * s];
    };
    const [x, y] = at(clock);
    const [nx, ny] = at(clock + 0.05);
    Object.assign((this.flight ??= {}), { x, y, mx: (x - view.x) / view.k, my: (y - view.y) / view.k, far: 30 * s, prey });
    const turn = Math.atan2(ny - y, nx - x);
    const mouth = [x + Math.cos(turn) * 21 * s, y + Math.sin(turn) * 21 * s];
    const aim = Math.atan2(prey.y - mouth[1], prey.x - mouth[0]);
    const beat = Math.sin(clock * 3.4);
    // Its shadow on the land tells how high it is.
    ctx.save();
    ctx.globalAlpha = 0.17;
    wyrm(ctx, x + 14 * s, y + 52 * s, turn, s * 0.8, beat, clock, '#000', null, aim);
    ctx.restore();
    // Now and then it breathes on the battle.
    const breath = (clock % 8.5) / 1.7;
    if (breath < 1) breathe(ctx, mouth, [prey.x, prey.y], s, breath, clock, pal);
    wyrm(ctx, x, y, turn, s, beat, clock, pal.dragon, pal, aim);
  }

  // Arrows from the armies in a battle to where it is fought.
  charge(ctx, b, { pal, scale, clock, seen }) {
    for (const a of this.armies) {
      if (!a.list.some((c) => b.sides.has(c.id))) continue;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const long = Math.hypot(dx, dy);
      if (long < 64 * scale || !seen((a.x + b.x) / 2, (a.y + b.y) / 2, long / 2 + 90 * scale)) continue;
      const [ux, uy] = [dx / long, dy / long];
      const bow = Math.min(60 * scale, long * 0.16);
      const large = signed(scale);
      const from = [a.x + ux * 24 * scale, a.y + uy * 20 * scale - 6 * scale];
      const to = [b.x - ux * 25 * large, b.y - uy * 25 * large];
      const by = [(from[0] + to[0]) / 2 - uy * bow, (from[1] + to[1]) / 2 + ux * bow];
      arrow(ctx, { from, by, to, far: clamp((long / scale - 120) / 500, 0, 1) }, this.color(a.house, pal), pal, large, clock);
    }
  }

  // Draws what passes behind mountains, trees and houses without the part that they hide.
  behind(ctx, mx, my, view, room, draw) {
    const all = this.large.filter((f) => f.y > my && f.y - (f.h ?? f.w) < my && Math.abs(f.x - mx) < f.w / 2 + room);
    if (room < 7) {
      const gone = crowded(this.world, this.roads);
      for (const f of within(this.world, { left: mx - room, top: my - room, right: mx + room, low: my })) if (BEHIND[f.type] >= room && !gone.has(f)) all.push(f);
    }
    const front = all.flatMap((f) => {
      if (!this.screens.has(f)) this.screens.set(f, screens(f));
      return this.screens.get(f).filter((s) => s.foot > my && s.top < my && s.left < mx + room && s.right > mx - room);
    });
    if (!front.length) return draw();
    ctx.save();
    const upright = ctx.getTransform();
    ctx.translate(view.x, view.y);
    ctx.scale(view.k, view.k);
    for (const { path } of front) ctx.clip(path, 'evenodd');
    ctx.setTransform(upright);
    draw();
    ctx.restore();
  }

  // Sends people out on the busiest roads. The longer and busier one is, the more there are.
  populate() {
    this.paved = this.roads;
    const grounds = lay(this.world.features);
    this.walkers = this.roads.filter((r) => r.worn >= 0.42).flatMap((road, i) => {
      const run = measured(road.line);
      const sandy = [0.2, 0.5, 0.8].filter((t) => grounds.get(this.world.owner[node(...spot(run, t * run.long))]) === 'waste').length > 1;
      return Array.from({ length: road.worn > 0.8 ? 4 : 3 }, (_, n) => ({
        road, run, n, kind: sandy && n !== 1 ? 'camels' : USUAL[(i + 3 * n) % USUAL.length], seed: 7 * i + n, off: i * 0.37 + n * (n > 1 ? 0.53 : 1),
      }));
    });
  }

  // They go back and forth, by ship where there is a ferry, and riders bring news to the
  // castle. All go as fast as they are large, or up close they would slide along.
  traffic(ctx, { at, seen, view, zoom, pal, scale, clock, still }) {
    if (this.paved !== this.roads) this.populate();
    const gone = (clamp(clock - this.since, 0, 0.25) * (3 + 2.2 / zoom) * scale) / view.k;
    this.gone += gone;
    this.rode += 5.5 * gone;
    this.since = clock;
    const room = (22 * scale) / view.k;
    for (const w of this.walkers) {
      // From afar only the busiest have two, and up close there is room for more.
      w.wanted = w.n < (w.road.worn > 0.8 ? 2 : 1) || w.run.long * view.k > 420 * w.n * scale;
      if (still) w.up = Number(w.wanted);
      w.up ??= Number(w.wanted);
      const { run, road } = w;
      const go = (this.gone * PACE[w.kind]) / run.long + w.off;
      const there = Math.floor(go) % 2 === 0;
      const t = there ? go % 1 : 1 - (go % 1);
      [w.mx, w.my] = spot(run, t * run.long);
      [w.x, w.y] = at(w.mx, w.my);
      // They keep to their side of the road, and at its end they go into the town.
      const left = (Math.min(t, 1 - t) * run.long * view.k) / scale;
      w.y += (there ? 2.4 : -2.4) * scale * clamp(left / 24);
      w.size = scale * w.up * clamp(left / 9);
      w.seen = w.size > 0.05 * scale && seen(w.x, w.y, 20 * scale);
      if (!w.seen) continue;
      const [nx] = spot(run, (t + (there ? 0.01 : -0.01)) * run.long);
      const way = nx < w.mx ? -1 : 1;
      const { look } = this.mood(w, w, w.seed, { type: 'traveller', scale, clock, still });
      const wet = road.ferries.some(([from, to]) => t * run.long > from && t * run.long < to);
      w.show = () => this.behind(ctx, w.mx, w.my, view, room, () => (wet ? boat(ctx, w.x, w.y, w.size, way, clock + w.seed, pal, w.seed, look) : traveller(ctx, w.x, w.y, w.size, way, clock + w.seed, pal, { ...w, look })));
    }
    for (const w of this.walkers.filter((w) => w.seen).sort((a, b) => a.y - b.y)) w.show();
    for (const r of this.riders) {
      // At the castle they rest for a while, and then the story is told again.
      const gone = (this.rode - r.since) % (1.2 * r.run.long + 80);
      r.home = gone >= r.run.long;
      r.seen = false;
      if (r.home) continue;
      [r.mx, r.my] = spot(r.run, gone);
      [r.x, r.y] = at(r.mx, r.my);
      r.seen = seen(r.x, r.y, 30 * scale);
      if (!r.seen) continue;
      const way = spot(r.run, gone + 3)[0] < r.mx ? -1 : 1;
      const color = this.color(r.house, pal);
      const { look } = this.mood(r, r, r.seed, { type: 'rider', scale, clock, still });
      const wet = this.world.high[node(r.mx, r.my)] <= 0;
      this.behind(ctx, r.mx, r.my, view, room, () => (wet ? boat(ctx, r.x, r.y, scale, way, clock + r.seed, pal, r.seed, look) : courier(ctx, r.x, r.y, scale, way, clock, pal, { color, seed: r.seed, look })));
    }
  }
}
