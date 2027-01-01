// The land as it was. Every file there ever was has a spot on today's map, or
// on an island of its own if all of its folder is gone. Where files were alive
// there was land, so the realm rises from the sea in the places it still has.

import { CELL, COLS, HIGH, ROWS, WIDE, contour, crinkle, distance, node, patches, scaled, soften } from './grid.js';
import { lay, name as nameOf } from './names.js';
import { dice, hash, noise } from './noise.js';
import { clamp } from './numbers.js';
import { build, cliffs, realmOf } from './world.js';

const DAY = 86400; // all times here are in seconds
const SHORE = 13; // land around a file that stands alone
const ISLES = 12;
const FIERY = 14 * DAY; // how far back a mountain remembers what made it burn
const CORNERS = [[0, 0, 610, 225], [0, 960, 410, HIGH], [1530, 900, WIDE, HIGH], [380, 1130, 1560, HIGH]];
const GROUNDS = { r: 'rock', w: 'wood', f: 'field', m: 'moor', x: 'waste' };
const SIGHTS = new Set(['compass', 'ship', 'serpent', 'sea']);

export class Past {
  constructor(world, land, annals, labels = { list: [] }, letter = null) {
    Object.assign(this, { world, annals, labels });
    const { paths, kinds, deeds } = annals;
    this.from = deeds[0]?.[0] ?? 0;
    this.to = deeds.at(-1)?.[0] ?? 0;
    const { spots } = world;

    // Whose land each file is on. Of what has no land left, the larger folders
    // get an island and the rest belongs to the crown.
    const known = new Map(world.provinces.map((p) => [p.path, p.id]));
    const main = new Map();
    for (const p of world.provinces) {
      if (p.path && !(world.provinces[main.get(p.realm)]?.r > p.r)) main.set(p.realm, p.id);
    }
    const lost = new Map();
    this.home = Int32Array.from(paths, (path, i) => {
      if (spots[path]) return spots[path][2];
      for (let cut = path.lastIndexOf('/'); cut > 0; cut = path.lastIndexOf('/', cut - 1)) {
        if (known.has(path.slice(0, cut))) return known.get(path.slice(0, cut));
      }
      if (!path.includes('/')) return 0;
      const realm = realmOf(path);
      if (main.has(realm)) return main.get(realm);
      if (!lost.has(realm)) lost.set(realm, []);
      lost.get(realm).push(i);
      return -1;
    });
    const most = this.heights(lost, land);
    const isles = this.moor(lost, land);
    const away = build({
      name: `${world.name} lost`,
      provinces: [{ path: '', x: -900, y: -900, r: 1, files: [] }, ...isles.map(({ path, x, y, r, own }) => ({
        path, x, y, r, files: own.map((i, k) => [paths[i], GROUNDS[kinds[i]], most[i], (k + 0.5) / own.length]),
      }))],
    });
    const base = world.provinces.length - 1;
    isles.forEach(({ own }, k) => {
      for (const i of own) this.home[i] = base + 1 + k;
    });
    for (let i = 0; i < paths.length; i++) if (this.home[i] < 0) this.home[i] = 0;
    this.provinces = [...world.provinces, ...away.provinces.slice(1).map((p) => ({ ...p, id: base + p.id, lost: true }))];

    // One height for all, with a strait around what is lost.
    this.high = Float32Array.from(world.high, (h, i) => (h > 0 || world.offshore[i] < 11 ? h : Math.max(h, away.high[i])));
    this.owner = Int16Array.from(world.owner, (o, i) => (o >= 0 || this.high[i] <= 0 ? o : away.owner[i] + base));
    this.settle(land, isles, away);

    const ashore = ({ province, ...f }) => ({ ...f, province: base + province });
    const site = (f) => ({ ...f, site: this.siteOf.get(f.path) ?? -1 });
    this.features = [...world.features, ...away.features.map(ashore)].map(site).sort((a, b) => a.y - b.y);
    this.towns = [...world.towns, ...away.towns.map(ashore)];
    this.hamlets = [...world.hamlets, ...away.hamlets];
    this.inhabit();

    this.kinds = new Map([...lay(world.features), ...[...lay(away.features)].map(([p, k]) => [base + p, k])]);
    const names = isles.length && letter ? letter(away).list.filter((l) => l.rows) : [];
    // Nothing is written under the timeline, or where an island will be.
    const clear = (l) => !SIGHTS.has(l.type) || (l.type !== 'sea' || l.y < 1080) && !isles.some((o) => Math.hypot(o.x - l.x, o.y - l.y) < o.r + 26 + (l.w ?? 2 * l.size) / 2);
    this.names = [...labels.list.filter(clear), ...names];
    const ids = new Map(this.provinces.map((p) => [p.path, p.id]));
    for (const l of this.names) {
      if (!l.rows) continue;
      l.home = ids.get(l.path);
      // Most names stand on dry land, and a few of them beside it.
      l.dry = this.footing(l, (x, y) => world.high[node(x, y)] > 0);
    }

    // A stream without the river it runs into would end nowhere.
    this.into = world.rivers.map((r) => {
      const [x, y] = r.line.slice(-2);
      if (world.high[node(x, y)] <= 0) return null;
      const far = (o) => {
        let least = Infinity;
        for (let i = 0; i < o.line.length; i += 2) least = Math.min(least, Math.hypot(o.line[i] - x, o.line[i + 1] - y));
        return least;
      };
      return world.rivers.filter((o) => o !== r).reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
    });

    this.room = new Int32Array(this.provinces.length);
    for (const o of this.owner) if (o >= 0) this.room[o]++;
    this.reset();
    this.events = this.tell();
  }

  // On how much dry land a name stands, from none to three.
  footing({ x, y, w }, dry) {
    return [-0.3, 0, 0.3].filter((k) => dry(x + k * w, y)).length;
  }

  // The most each file ever weighed, and how many of each lost folder there
  // were at once.
  heights(lost, land) {
    const most = new Float32Array(this.annals.paths.length);
    const group = new Map([...lost].flatMap(([realm, own]) => own.map((i) => [i, realm])));
    const alive = new Set();
    this.crowd = new Map([...lost.keys()].map((k) => [k, { now: 0, most: 0 }]));
    for (const [, , list] of this.annals.deeds) {
      for (let k = 0; k < list.length; k += 2) {
        const [i, size] = [list[k], list[k + 1]];
        most[i] = Math.max(most[i], size / 10);
        const c = this.crowd.get(group.get(i));
        if (!c || alive.has(i) === size >= 0) continue;
        if (size >= 0) alive.add(i);
        else alive.delete(i);
        c.now += size >= 0 ? 1 : -1;
        c.most = Math.max(c.most, c.now);
      }
    }
    const files = land.provinces.reduce((n, p) => n + p.files.length, 0) || 1;
    this.each = clamp(this.world.areas.reduce((n, a) => n + a.size, 0) / files, 60, 900); // ground for one file
    return most;
  }

  // Finds open water for the islands, the largest first, near the shore and
  // clear of the title and the panels.
  moor(lost) {
    const { world, crowd, each } = this;
    const list = [...lost].filter(([k]) => crowd.get(k).most >= 5).sort((a, b) => crowd.get(b[0]).most - crowd.get(a[0]).most).slice(0, ISLES);
    const rose = this.labels.list.find((l) => l.type === 'compass');
    const out = [];
    for (const [path, own] of list) {
      for (let r = clamp(Math.sqrt((crowd.get(path).most * each) / Math.PI), 24, 92); r > 19; r *= 0.86) {
        let best = null;
        for (let y = 45 + r; y < HIGH - 45 - r; y += 12) {
          for (let x = 45 + r; x < WIDE - 45 - r; x += 12) {
            const shore = world.offshore[node(x, y)];
            if (shore < r + 20) continue;
            if (CORNERS.some(([a, b, c, d]) => Math.hypot(x - clamp(x, a, c), y - clamp(y, b, d)) < r + 12)) continue;
            if (out.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 24)) continue;
            if (rose && Math.hypot(rose.x - x, rose.y - y) < rose.size * 1.15 + r) continue;
            const cost = shore + 0.25 * Math.hypot((x - WIDE / 2) / 1.6, y - HIGH / 2) + 40 * dice(hash(`${path} ${x} ${y}`))();
            if (!best || cost < best.cost) best = { cost, x, y };
          }
        }
        if (!best) continue;
        const { paths } = this.annals;
        out.push({ path, x: best.x, y: best.y, r, own: own.sort((a, b) => (paths[a] < paths[b] ? -1 : 1)) });
        break;
      }
    }
    return out;
  }

  // Sites are the spots of the files of today and of the islands. What is gone
  // from a land that is still there had one of today's sites, near the others
  // of its folder.
  settle(land, isles, away) {
    const { world, annals: { paths } } = this;
    const [xs, ys, homes] = [[], [], []];
    this.siteOf = new Map();
    const by = this.provinces.map(() => []);
    const add = (path, x, y, id) => {
      this.siteOf.set(path, xs.length);
      by[id].push(xs.length);
      xs.push(x);
      ys.push(y);
      homes.push(id);
    };
    land.provinces.forEach((p, id) => {
      const list = [...p.files].sort((a, b) => a[3] - b[3]);
      for (const [path] of list) add(path, world.spots[path][0], world.spots[path][1], id);
      if (!list.length) add(p.path || '\0crown', p.x, p.y, id);
    });
    isles.forEach(({ own }, k) => {
      for (const i of own) add(paths[i], ...away.spots[paths[i]].slice(0, 2), world.provinces.length + k);
    });
    this.x = Float32Array.from(xs);
    this.y = Float32Array.from(ys);
    this.homes = homes;

    this.site = new Int32Array(paths.length);
    const ever = this.provinces.map(() => []);
    paths.forEach((path, i) => ever[this.home[i]].push(i));
    ever.forEach((list, id) => {
      list.sort((a, b) => (paths[a] < paths[b] ? -1 : 1));
      list.forEach((i, k) => {
        this.site[i] = this.siteOf.get(paths[i]) ?? by[id][Math.floor(((k + 0.5) / list.length) * by[id].length)];
      });
    });
    this.whole = distance(this.seeds(() => true), (v) => v > 0);
  }

  // The cells where a site is taken. The capital always stands.
  seeds(taken) {
    const out = new Uint8Array(COLS * ROWS);
    for (let s = 0; s < this.x.length; s++) if (taken(s)) out[node(this.x[s], this.y[s])] = 1;
    const { x, y } = this.world.capital;
    for (let a = 0; a < 12; a++) out[node(x + 17 * Math.cos(a), y + 11 * Math.sin(a) - 4)] = 1;
    out[node(x, y)] = 1;
    return out;
  }

  // Who lives in each town and hamlet.
  inhabit() {
    const towns = new Map(this.towns.map((t, i) => [t.path, i]));
    const huts = new Map(this.hamlets.map((h, i) => [h.path, i]));
    this.folk = this.towns.map(() => []);
    this.kin = this.hamlets.map(() => []);
    this.annals.paths.forEach((path, i) => {
      const cut = path.lastIndexOf('/');
      if (huts.has(path.slice(0, Math.max(0, cut)))) this.kin[huts.get(path.slice(0, cut))].push(i);
      for (let c = cut; c > 0; c = path.lastIndexOf('/', c - 1)) if (towns.has(path.slice(0, c))) this.folk[towns.get(path.slice(0, c))].push(i);
    });
  }

  reset() {
    const n = this.annals.paths.length;
    this.at = -Infinity;
    this.next = 0; // the first deed that is still to come
    this.tail = 0; // the first deed that mountains still remember
    this.size = new Float32Array(n).fill(-1); // in kilobytes, -1 if there is no such file
    this.warm = new Float32Array(n);
    this.when = new Float64Array(n);
    this.whose = new Int16Array(n);
    this.often = new Int32Array(n);
  }

  // Goes to a moment. `half` is how long the color of work takes to fade by half.
  go(at, half = 5 * DAY) {
    if (at < this.at) this.reset();
    this.at = at;
    const { deeds } = this.annals;
    for (; this.next < deeds.length && deeds[this.next][0] <= at; this.next++) {
      const [then, house, list] = deeds[this.next];
      const thin = Math.min(1, Math.sqrt(48 / list.length));
      for (let k = 0; k < list.length; k += 2) {
        const i = list[k];
        this.size[i] = list[k + 1] < 0 ? -1 : list[k + 1] / 10;
        this.warm[i] = this.warm[i] * 0.5 ** ((then - this.when[i]) / half) + thin;
        this.when[i] = then;
        this.whose[i] = house;
        this.often[i]++;
      }
    }
    for (; this.tail < this.next && deeds[this.tail][0] < at - FIERY; this.tail++) {
      const list = deeds[this.tail][2];
      for (let k = 0; k < list.length; k += 2) this.often[list[k]]--;
    }
  }

  // The map at a moment, in the form that the land is drawn from.
  frame(at, half = 5 * DAY, only = null) {
    this.go(at, half);
    const { world, size, site, x } = this;
    const tall = new Float32Array(x.length).fill(-1); // the largest file on each site
    const counts = new Int32Array(this.provinces.length);
    let files = 0;
    for (let i = 0; i < size.length; i++) {
      if (size[i] < 0) continue;
      files++;
      counts[this.home[i]]++;
      tall[site[i]] = Math.max(tall[site[i]], size[i]);
    }

    // A place is land if the site nearest to it is taken, or any is close by.
    const far = distance(this.seeds((s) => tall[s] >= 0), (v) => v > 0);
    const rough = (this.rough ??= grain());
    const high = new Float32Array(this.high.length);
    for (let i = 0; i < high.length; i++) {
      if (this.high[i] <= 0) high[i] = this.high[i];
      else high[i] = Math.min(this.high[i], 2.4 * Math.max(SHORE - far[i], this.whole[i] - far[i] + 4) + rough[i]);
    }
    for (const { cells, land, rim } of patches(high)) {
      if (!land && !rim && cells.length < 60) for (const i of cells) if (this.high[i] > 0) high[i] = Math.min(this.high[i], 1.5);
    }
    const dry = (px, py, least = 0) => high[node(px, py)] > least;
    const offshore = distance(high, (h) => h > 0);
    const coast = contour(high, COLS, ROWS, 0).map((l) => crinkle(scaled(l), 1.5, 2));
    const ground = new Int32Array(this.room.length);
    for (let i = 0; i < high.length; i++) if (high[i] > 0 && this.owner[i] >= 0) ground[this.owner[i]]++;

    const features = [];
    for (const f of this.features) {
      if (f.site >= 0 ? tall[f.site] < 0 : counts[f.province] > 0) continue;
      if (!dry(f.x, f.y, 0.5)) continue;
      if (f.type !== 'peak') features.push(f);
      else {
        // Mountains grow with the file, up to what they are today.
        const kb = tall[f.site];
        const w = Math.min(f.w, 15 + 6.4 * Math.log2(1 + kb / 5));
        if (kb < 4) features.push({ ...f, type: 'hill', w: 14 });
        else features.push({ ...f, w, h: (f.h * w) / f.w, kb });
      }
    }
    const people = (list) => list.reduce((n, i) => n + (size[i] >= 0), 0);
    const towns = this.towns.flatMap((t, i) => {
      const count = people(this.folk[i]);
      return count >= 4 && dry(t.x, t.y, 0.5) ? [{ ...t, count, size: Math.min(4, 1 + Math.log10(count) * 1.3) }] : [];
    });

    const heat = [];
    const busy = [];
    for (let i = 0; i < size.length; i++) {
      const much = this.warm[i] * 0.5 ** ((at - this.when[i]) / half);
      if (much > 0.08 && (only === null || this.whose[i] === only)) heat.push([site[i], 0.62 * (1 - Math.exp(-much)), this.whose[i]]);
      if (this.often[i] >= 5 && size[i] >= 0) busy.push([site[i], this.often[i]]);
    }
    const hot = new Map(busy.sort((a, b) => a[1] - b[1]));
    const fires = features.filter((f) => f.type === 'peak' && hot.has(f.site)).sort((a, b) => hot.get(b.site) - hot.get(a.site)).slice(0, 4);

    const whole = (line, least) => {
      let n = 0;
      for (let i = 0; i < line.length; i += 2) n += dry(line[i], line[i + 1], 0.5);
      return n >= (line.length / 2) * least;
    };
    const flows = new Set(world.rivers.filter((r) => whole(r.line, 0.9)));
    for (let n = 0; n < 4; n++) world.rivers.forEach((r, i) => this.into[i] && !flows.has(this.into[i]) && flows.delete(r));
    const share = (id) => ground[id] / (this.room[id] || 1);
    const shown = (l) => {
      if (l.type === 'river') return whole(l.line, 0.9) && flows.size > 0;
      if (l.type === 'realm') {
        const own = this.provinces.filter((p) => p.realm === l.path && !p.lost);
        return own.reduce((n, p) => n + ground[p.id], 0) > 0.4 * own.reduce((n, p) => n + this.room[p.id], 0);
      }
      if (!l.rows) return true;
      if (!counts[l.home] || share(l.home) <= 0.3) return false;
      // There has to be something to write on, but no more than there is today. The name
      // of an island may be written beside it.
      return this.provinces[l.home].lost || this.footing(l, dry) >= Math.min(2, l.dry);
    };

    return {
      counts, files, fires, heat,
      lands: counts.reduce((n, c) => n + (c > 0), 0),
      labels: { ...this.labels, list: this.names.filter(shown) },
      world: {
        ...world, high, offshore, coast, features, towns,
        hamlets: this.hamlets.filter((h, i) => people(this.kin[i]) > 1 && dry(h.x, h.y, 0.5)),
        cliffs: cliffs(coast),
        waves: [5, 11, 18.5, 28].map((d) => contour(offshore, COLS, ROWS, d).map((l) => soften(scaled(l), 3))),
        rivers: [...flows],
        bounds: world.bounds.flatMap((l) => ashore(l, dry)),
        frontiers: world.frontiers.flatMap((l) => ashore(l, dry)),
      },
    };
  }

  // What is worth a line in the chronicle.
  tell() {
    const { paths, deeds, houses } = this.annals;
    const alive = new Uint8Array(paths.length);
    const counts = new Int32Array(this.provinces.length);
    const peak = new Int32Array(this.provinces.length);
    const risen = new Uint8Array(this.provinces.length);
    const own = new Map();
    for (const d of deeds) own.set(d[1], (own.get(d[1]) ?? 0) + 1);
    const title = (id) => (id ? nameOf(this.provinces[id], this.kinds.get(id)) : 'the Crown Lands');
    const inside = (id) => title(id).replace(/^The /, 'the ');
    const list = (ids) => {
      const all = [...ids].sort((a, b) => this.room[b] - this.room[a]).map(title);
      return all.length < 3 ? all.join(' and ') : `${all[0]}, ${all[1]} and ${all.length === 3 ? 'one more land' : `${all.length - 2} more lands`}`;
    };
    const out = [];
    const marks = [100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];
    const [met, twice] = [new Set(), new Set()];
    const rises = new Map(); // the line that tells of the last rise of a land
    let [files, before] = [0, null];
    for (const [at, house, changes] of deeds) {
      const say = (text, id) => out.push({ at, text, x: this.provinces[id]?.x ?? 0, y: this.provinces[id]?.y ?? 0 });
      const [up, down] = [new Map(), new Map()];
      for (let k = 0; k < changes.length; k += 2) {
        const [i, now] = [changes[k], changes[k + 1] >= 0];
        if (Boolean(alive[i]) === now) continue;
        alive[i] = now;
        const id = this.home[i];
        counts[id] += now ? 1 : -1;
        files += now ? 1 : -1;
        const side = now ? up : down;
        side.set(id, (side.get(id) ?? 0) + 1);
      }
      if (before !== null && at - before > 14 * DAY) say(`After ${Math.round((at - before) / DAY)} days of peace, ${houses[house]} took up the work again`, 0);
      before = at;
      const most = (side) => [...side].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
      const sum = (side) => [...side.values()].reduce((a, b) => a + b, 0);
      if (sum(down) >= 150 && sum(down) > 1.5 * sum(up)) say(`${houses[house]} razed ${sum(down).toLocaleString('en')} places, most of them in ${inside(most(down))}`, most(down));
      const fell = [...down.keys()].filter((id) => id && counts[id] === 0 && peak[id] >= 5).filter((id) => {
        // What was only there for a day or two is not worth telling.
        const rise = rises.get(id);
        if (!rise || at - rise.at > 2 * DAY) return true;
        rise.ids = rise.ids.filter((other) => other !== id);
        if (!rise.again) twice.delete(id);
        rises.delete(id);
        peak[id] = risen[id] = 0;
        return false;
      });
      const rose = [...up.keys()].filter((id) => id && !risen[id] && counts[id] >= 3);
      for (const id of fell) peak[id] = risen[id] = 0;
      if (fell.length) say(`${list(fell)} sank beneath the waves`, fell[0]);
      for (const id of rose) risen[id] = 1;
      for (const id of rose) {
        // Lands that rise on the same day share a line.
        const again = twice.has(id);
        let rise = out.findLast((e) => e.ids && e.again === again);
        if (!rise || at - rise.at > DAY) out.push((rise = { at, ids: [], again }));
        rise.ids.push(id);
        rises.set(id, rise);
        twice.add(id);
      }
      if (sum(up) >= 400 && !rose.length) say(`${houses[house]} settled ${sum(up).toLocaleString('en')} places in ${inside(most(up))}`, most(up));
      for (const id of up.keys()) peak[id] = Math.max(peak[id], counts[id]);
      if (!met.has(house) && own.get(house) >= 5) {
        met.add(house);
        say(met.size === 1 ? `${houses[house]} came ashore and built the capital` : `The banner of ${houses[house]} was seen for the first time`, most(up.size ? up : down));
      }
      while (files >= marks[0]) say(`The realm now counts ${marks.shift().toLocaleString('en')} places`, 0);
    }
    return out.flatMap((e) => {
      if (!e.ids) return [e];
      const p = this.provinces[e.ids[0]];
      return p ? [{ at: e.at, text: `${list(e.ids)} ${e.again ? 'rose again' : 'rose from the sea'}`, x: p.x, y: p.y }] : [];
    });
  }
}

// The parts of a line that are on dry land.
function ashore(line, dry) {
  const out = [];
  let part = [];
  for (let i = 0; i < line.length; i += 2) {
    if (dry(line[i], line[i + 1], 1)) part.push(line[i], line[i + 1]);
    else {
      if (part.length > 6) out.push(part);
      part = [];
    }
  }
  if (part.length > 6) out.push(part);
  return out;
}

function grain() {
  const n = noise('shore');
  return Float32Array.from({ length: COLS * ROWS }, (_, i) => 5 * n(((i % COLS) * CELL) / 24, (Math.floor(i / COLS) * CELL) / 24, 2));
}

// How the hours of the past are spread over the show. Busy days take longer
// than quiet ones. `at` turns seconds of the show into a moment and `when` is
// the other way round.
export function pace(deeds) {
  const from = deeds[0]?.[0] ?? 0;
  const to = Math.max(from + 1, deeds.at(-1)?.[0] ?? 0);
  const many = clamp(Math.ceil((to - from) / DAY), 1, 4000);
  const days = new Float64Array(many);
  const day = (at) => clamp(Math.floor(((at - from) / (to - from)) * many), 0, many - 1);
  for (const d of deeds) days[day(d[0])]++;
  const sums = [0];
  for (const n of days) sums.push(sums.at(-1) + 0.2 + n / (n + 8));
  const long = clamp(8 + 0.22 * sums.at(-1), 10, 80);
  const scale = long / sums.at(-1);
  return {
    from, to, long,
    when: (at) => {
      const k = clamp((at - from) / (to - from), 0, 1) * many;
      const i = Math.min(many - 1, Math.floor(k));
      return scale * (sums[i] + (sums[i + 1] - sums[i]) * (k - i));
    },
    at: (s) => {
      const want = clamp(s / scale, 0, sums[many]);
      let [low, high] = [0, many];
      while (low + 1 < high) {
        const mid = (low + high) >> 1;
        if (sums[mid] <= want) low = mid;
        else high = mid;
      }
      return from + ((low + (want - sums[low]) / (sums[low + 1] - sums[low])) / many) * (to - from);
    },
  };
}
