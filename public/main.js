import { sigil } from './camps.js';
import { drawLand } from './draw-land.js';
import { HOUR, Muster, clamp } from './muster.js';
import { dated, letter, name as nameOf, plain } from './names.js';
import { parchment, shallows, wash } from './paper.js';
import { PALETTES } from './pen.js';
import { Replay } from './replay.js';
import { HIGH, WIDE, node } from './world.js';

const POLL = 4000;
const SPARE = 0.16; // how far the land is drawn past the window, for dragging
const CLOSEST = 40;
const CALM = 33; // ms between frames when only flags and fires move

const $ = (id) => document.getElementById(id);
const landCanvas = $('land');
const lifeCanvas = $('life');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const muster = new Muster();
const worker = new Worker('/worker.js', { type: 'module' });

let world = null;
let life = null;
let labels = null;
let roads = [];
let sheets = {}; // drawn once: paper, water and the wash of color
let view = { k: 1, x: 0, y: 0 };
let drawn = null; // the view the land was last drawn for
let moon = false;
let names = true;
let over = null;
let pointer = null;
let flight = null;
const chronicle = [];

const pal = () => PALETTES[moon ? 'moon' : 'day'];
const fit = () => Math.min(innerWidth / WIDE, innerHeight / HIGH);
const zoom = () => view.k / fit();
// From afar banners are signs, which hardly grow as you come closer. Up close
// they stand on the land, as large as they are beside its trees and houses.
const LIFE = 0.214; // map units to a unit of what moves
function scale() {
  const sign = clamp(Math.min(innerWidth / 1500, innerHeight / 940), 0.72, 2) * clamp(zoom() ** 0.22, 0.9, 1.5);
  return (sign ** 4 + (view.k * LIFE) ** 4) ** 0.25;
}

function whole() {
  const k = fit();
  return { k, x: (innerWidth - WIDE * k) / 2, y: (innerHeight - HIGH * k) / 2 };
}
function hold(v) {
  const k = clamp(v.k, fit() * 0.9, fit() * CLOSEST);
  // Some of the sheet always stays in the window.
  const [w, h] = [WIDE * k, HIGH * k];
  return { k, x: clamp(v.x, innerWidth * 0.6 - w, innerWidth * 0.4), y: clamp(v.y, innerHeight * 0.6 - h, innerHeight * 0.4) };
}

// ---- The land ----

let later;
function redraw() {
  clearTimeout(later);
  if (!world || !labels) return;
  if (replay.on) return replay.refresh();
  const dpr = Math.min(2, devicePixelRatio || 1);
  const [mx, my] = [Math.round(innerWidth * SPARE), Math.round(innerHeight * SPARE)];
  const [w, h] = [innerWidth + 2 * mx, innerHeight + 2 * my];
  if (landCanvas.width !== Math.round(w * dpr) || landCanvas.height !== Math.round(h * dpr)) {
    Object.assign(landCanvas, { width: Math.round(w * dpr), height: Math.round(h * dpr) });
    Object.assign(landCanvas.style, { width: `${w}px`, height: `${h}px` });
  }
  const ctx = landCanvas.getContext('2d', { alpha: false });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const look = moon ? 'moon' : 'day';
  sheets[`paper ${look}`] ??= parchment(moon);
  sheets[`water ${look}`] ??= shallows(world, pal());
  if (life) sheets[`wash ${look}`] ??= wash(world, only(life.heat), muster.find, (house) => muster.color(house, pal()), pal());
  drawLand(ctx, world, { k: view.k, x: view.x + mx, y: view.y + my }, {
    width: w, height: h, pal: pal(), fit: fit(), names, labels, roads, made: made(), fires: signs.fires, lit: signs.lit,
    paper: sheets[`paper ${look}`], water: sheets[`water ${look}`], paint: sheets[`wash ${look}`],
  });
  drawn = { ...view, mx, my };
  slide();
}

// What the recent work says about each place: which peaks burn, which towns have
// their lamps lit, and how busy each province has been.
let signs = { fires: new Set(), lit: new Set(), files: new Map(), lands: new Map() };
function read() {
  const files = new Map(life.heat.map((h) => [h[0], h]));
  const lands = new Map();
  const lit = new Set();
  const day = Date.now() - 24 * HOUR;
  const towns = new Map(world.towns.map((t) => [t.path, t]));
  for (const [path, , , at, last, times, now] of life.heat) {
    const id = muster.find(path)[2];
    const land = lands.get(id) ?? { times: 0, now: 0, at: 0, last: null, houses: new Map() };
    land.times += times;
    land.now += now;
    land.houses.set(last, (land.houses.get(last) ?? 0) + times + now);
    if (at > land.at) [land.at, land.last] = [at, last];
    lands.set(id, land);
    if (at < day) continue;
    for (let cut = path.lastIndexOf('/'); cut > 0; cut = path.lastIndexOf('/', cut - 1)) if (towns.has(path.slice(0, cut))) lit.add(path.slice(0, cut));
  }
  const burning = world.features
    .filter((f) => f.type === 'peak' && (files.get(f.path)?.[5] ?? 0) >= 5)
    .sort((a, b) => files.get(b.path)[5] - files.get(a.path)[5])
    .slice(0, 4);
  muster.fires = burning;
  signs = { fires: new Set(burning.map((f) => f.path)), lit, files, lands };
}

const only = (heat) => (muster.only ? heat.filter((h) => h[2] === muster.only) : heat);

// Until the land is drawn again, the last drawing is moved to where it should be.
function slide() {
  if (!drawn) return;
  const k = view.k / drawn.k;
  landCanvas.style.transform = `translate(${view.x - (drawn.x + drawn.mx) * k}px, ${view.y - (drawn.y + drawn.my) * k}px) scale(${k})`;
}
function move(v) {
  view = hold(v);
  slide();
  clearTimeout(later);
  later = setTimeout(redraw, 130);
  wake();
}

function made() {
  const lands = world.provinces.filter((p) => p.count).length;
  return [`as it stood on the ${dated(Date.now())}`, `${world.files.toLocaleString('en')} places in ${lands} lands`];
}

// ---- What moves ----

function drawLife() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const [w, h] = [Math.round(innerWidth * dpr), Math.round(innerHeight * dpr)];
  if (lifeCanvas.width !== w || lifeCanvas.height !== h) Object.assign(lifeCanvas, { width: w, height: h });
  const ctx = lifeCanvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  if (!world || !life) return;
  if (replay.shown) return replay.draw(ctx, { scale: scale(), clock: still.matches ? 0 : performance.now() / 1000 });
  muster.draw(ctx, { ...view, height: innerHeight }, { pal: pal(), scale: scale(), clock: still.matches ? 0 : performance.now() / 1000, over, zoom: zoom() });
}

let running = false;
let before = 0;
function frame(now) {
  if (!flight && !muster.active && !replay.playing && now - before < CALM) return requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - before) / 1000));
  before = now;
  if (flight) {
    flight.t = Math.min(1, flight.t + dt / 1.1);
    const e = flight.t < 0.5 ? 4 * flight.t ** 3 : 1 - (-2 * flight.t + 2) ** 3 / 2;
    // Zoom evenly, and keep the way there straight on the map.
    const k = flight.from.k * (flight.to.k / flight.from.k) ** e;
    const s = Math.abs(flight.to.k - flight.from.k) < 1e-6 ? e : (1 / flight.from.k - 1 / k) / (1 / flight.from.k - 1 / flight.to.k);
    const mid = (v, axis, size) => (size / 2 - v[axis]) / v.k;
    const [x, y] = [['x', innerWidth], ['y', innerHeight]].map(([a, size]) => {
      const [p, q] = [mid(flight.from, a, size), mid(flight.to, a, size)];
      return size / 2 - (p + (q - p) * s) * k;
    });
    view = { k, x, y };
    slide();
    if (flight.t === 1) {
      flight = null;
      redraw();
    }
  }
  // Asked for first, so that one bad drawing cannot stop the map.
  running = !still.matches || Boolean(flight) || replay.on;
  if (running) requestAnimationFrame(frame);
  muster.tick(dt);
  replay.tick(dt);
  drawLife();
}
function wake() {
  if (running) return;
  running = true;
  before = performance.now();
  requestAnimationFrame(frame);
}

function fly(to) {
  if (still.matches) return move(to);
  clearTimeout(later);
  flight = { from: { ...view }, to: hold(to), t: 0 };
  wake();
}
function visit(x, y, close) {
  const k = fit() * close;
  fly({ k, x: innerWidth / 2 - x * k, y: innerHeight / 2 - y * k });
}

// ---- Words ----

const make = (tag, text, kind) => {
  const e = document.createElement(tag);
  if (kind) e.className = kind;
  e.textContent = text;
  return e;
};

const ago = (at) => {
  const m = Math.max(0, (Date.now() - at) / 6e4);
  if (m < 1.5) return 'just now';
  if (m < 90) return `${Math.round(m)} minutes ago`;
  if (m < 36 * 60) return `${Math.round(m / 60)} hours ago`;
  return `${Math.round(m / 1440)} days ago`;
};
const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
const file = (path) => path.split('/').at(-1);

function placeOf(path) {
  const p = world.provinces[muster.find(path)[2]];
  return p?.path ? nameOf(p, labels.kinds.get(p.id)).replace(/^The /, 'the ') : 'the Crown Lands';
}

function tell(e) {
  const where = placeOf(e.path);
  if (e.type === 'raised') return `A company of ${e.house} set out for ${where}`;
  if (e.type === 'pressed') return `${e.house} pressed on in ${where}`;
  if (e.type === 'scouting') return `Scouts of ${e.house} were seen in ${where}`;
  if (e.type === 'landed') return `${e.house} planted a banner in ${where}`;
  if (e.houses.length < 2) return `Civil war among ${e.houses[0] ?? 'wanderers'}, ${e.many} companies over ${file(e.path)}`;
  return `${e.houses.slice(0, -1).join(', ')} and ${e.houses.at(-1)} clash over ${file(e.path)}`;
}

function write(events) {
  for (const e of events) chronicle.unshift({ ...e, fresh: true });
  if (replay.shown) return;
  chronicle.sort((a, b) => b.at - a.at);
  chronicle.length = Math.min(chronicle.length, 40);
  const box = $('news');
  // The same thing said twice in a row is only worth saying once.
  const rows = [];
  for (const e of chronicle) {
    const text = tell(e);
    const same = rows.find((r) => r.text === text);
    if (same) same.times++;
    else if (rows.length < 5) rows.push({ e, text, times: 1 });
  }
  const again = make('button', 'See how it all came to be ▸', 'again');
  again.title = 'Or press R';
  again.onclick = begin;
  box.replaceChildren(make('h2', 'The Chronicle'), ...rows.map(({ e, text, times }) => {
    const fresh = Boolean(e.fresh);
    e.fresh = false;
    return entry(`${text}${times > 1 ? ` (${times} times)` : ''}`, ago(e.at), fresh, () => {
      const [x, y] = muster.find(e.path);
      visit(x, y, 3.4);
    });
  }), ...(replay.opening ? [] : [again]));
}
function entry(text, when, fresh, go) {
  const b = make('button', `${text} `, fresh ? 'new' : '');
  b.append(make('time', when));
  b.onclick = go;
  return b;
}

function legend() {
  if (replay.shown) return;
  // Work done elsewhere only shows once this clone has fetched it.
  const old = !life.fetched || Date.now() - life.fetched > 30 * 6e4;
  const said = life.fetched ? `Last word from afar ${ago(life.fetched)}` : 'No word from afar yet';
  const word = make('p', life.silent ? `${said}. The messengers are not getting through.` : said, old ? 'word old' : 'word');
  word.title = 'When the map last heard from the remote';
  const rows = life.houses.filter((h) => h.companies || h.landed).slice(0, 8);
  banners(rows.map((h) => ({ name: h.name, much: [h.companies && `${h.companies} afield`, h.landed && `${h.landed} landed`].filter(Boolean).join(', ') })), life.afar ? word : null);
}
function banners(list, last, color = (h) => muster.color(h, pal()), known = muster.houses) {
  const box = $('houses');
  const rows = list.map((h) => {
    const b = document.createElement('button');
    b.setAttribute('aria-pressed', String(muster.only === h.name));
    const c = document.createElement('canvas');
    Object.assign(c, { width: 48, height: 40 });
    const ctx = c.getContext('2d');
    ctx.scale(2, 2);
    ctx.beginPath();
    ctx.moveTo(1, 2);
    ctx.lineTo(23, 2);
    ctx.lineTo(18, 10);
    ctx.lineTo(23, 18);
    ctx.lineTo(1, 18);
    ctx.closePath();
    ctx.fillStyle = color(h.name);
    ctx.fill();
    ctx.strokeStyle = pal().ink;
    ctx.stroke();
    sigil(ctx, muster.sigil(h.name, known), 9, 10, 5, pal().card);
    b.append(c, h.name, make('em', h.much));
    b.onclick = () => {
      muster.only = muster.only === h.name ? null : h.name;
      repaint();
    };
    return b;
  });
  box.classList.toggle('some', Boolean(muster.only));
  box.replaceChildren(make('h2', 'Houses'), ...rows, ...(last ? [last] : []));
}

// ---- The past ----

const replay = new Replay($('past'), {
  muster, fit,
  view: () => view,
  pal: (dark = moon) => PALETTES[dark ? 'moon' : 'day'],
  moon: () => moon,
  names: () => names,
  still: () => still.matches,
  capital: () => world.capital,
  wake,
  houses: (rows, word, color, known) => banners(rows, make('p', word, 'word'), color, known),
  news: (rows) => $('news').replaceChildren(make('h2', 'The Annals'), ...rows.map((r) => entry(r.text, r.when, r.fresh, r.go))),
  onclose(was) {
    if (!was) return write([]);
    // The present is made ready before the past fades away.
    muster.only = null;
    lifeCanvas.classList.add('away');
    setTimeout(() => lifeCanvas.classList.remove('away'), 500);
    $('card').hidden = true;
    repaint();
    write([]);
  },
});
function begin() {
  if (!world || !life || replay.on || replay.opening) return;
  $('card').hidden = true;
  over = null;
  muster.only = null;
  repaint();
  replay.open(surveyed, labels, life.trunk.name).then(() => write([]));
}

// The colors on the land have changed.
function repaint() {
  read();
  delete sheets['wash day'];
  delete sheets['wash moon'];
  legend();
  redraw();
  wake();
}

function describe(what) {
  const out = [];
  const item = (code, rest) => {
    const li = document.createElement('li');
    li.append(make('code', code), ` ${rest}`);
    return li;
  };
  const list = (items, most = 7) => {
    const ul = document.createElement('ul');
    ul.append(...items.slice(0, most));
    if (items.length > most) ul.append(make('li', `and ${items.length - most} more`, 'soft'));
    out.push(ul);
  };
  if (what.type === 'army') {
    const { house, list: all } = what.of;
    if (all.length === 1) {
      const [c] = all;
      out.push(make('h3', `A company of ${house}`), make('p', c.id));
      out.push(make('p', `${count(c.commits, 'commit')}, ${count(c.touched, 'file')}, +${c.added.toLocaleString('en')} −${c.deleted.toLocaleString('en')}, ${ago(c.at)}`, 'soft'));
      if (c.clashes) out.push(make('p', `The road to ${life.trunk.name} is cut: ${count(c.clashes, 'file')} in conflict`, 'blood'));
      list((c.clashes ? c.clash : c.files).map((f) => item(f, '')), 5);
    } else {
      out.push(make('h3', `An army of ${house}`), make('p', `${count(all.length, 'company', 'companies')}, the last to move ${ago(Math.max(...all.map((c) => c.at)))}`, 'soft'));
      const cut = all.filter((c) => c.clashes).length;
      if (cut) out.push(make('p', `${cut} of them cannot merge into ${life.trunk.name} as they stand`, 'blood'));
      list(all.map((c) => item(c.id, `${c.clashes ? '✕ ' : ''}${ago(c.at)}`)));
    }
  } else if (what.type === 'scout') {
    out.push(make('h3', `Scouts of ${what.of.house}`), make('p', 'Edited, but not committed yet', 'soft'));
    for (const s of what.of.list.slice(0, 3)) {
      out.push(make('p', `${s.branch ?? s.id}: ${count(s.touched, 'file')}, ${ago(s.at)}`));
      list(s.files.map((f) => item(f, '')), 4);
    }
  } else if (what.type === 'battle') {
    const { list: all, sides } = what.of;
    const { houses } = muster.sides({ sides: [...sides] });
    out.push(make('h3', houses.length > 1 ? `${houses.join(' against ')}` : `Civil war among ${houses[0]}`));
    out.push(make('p', `${count(sides.size, 'branch', 'branches')}, each in conflict with at least one other`, 'soft'));
    if (what.of === muster.prey) out.push(make('p', 'It has drawn a dragon.', 'blood'));
    list([...new Set(all.flatMap((b) => b.paths))].map((p) => item(p, '')), 4);
    list([...sides].map((s) => make('li', s)), 9);
  } else if (what.type === 'flag') {
    out.push(make('h3', `Banner of ${what.of.house}`));
    list(what.of.list.map((d) => {
      const li = make('li', `${d.subject} `);
      li.append(make('span', ago(d.at), 'soft'));
      return li;
    }), 5);
  } else if (what.type === 'capital') {
    out.push(make('h3', `${plain(life?.trunk.name ?? '')}, the capital`), make('p', `The trunk. It last changed ${ago(life?.trunk.at ?? Date.now())}.`, 'soft'));
  } else if (what.type === 'town') {
    out.push(make('h3', `The town of ${plain(what.of.name)}`), make('p', `${what.of.path}/`), make('p', count(what.of.count, 'file'), 'soft'));
  } else if (what.type === 'file') {
    const [path, x] = [what.path, what.of];
    out.push(make('h3', file(path)), make('p', path));
    const seen = signs.files.get(path);
    const size = x?.kb ? `${x.kb < 10 ? x.kb : Math.round(x.kb)} KB. ` : '';
    const often = seen?.[5] ? `Changed ${count(seen[5], 'time')} in two weeks` : 'Not on the trunk in two weeks';
    out.push(make('p', `${size}${seen ? `${often}. ${seen[4]} was here last, ${ago(seen[3])}.` : 'All quiet here.'}`, 'soft'));
    if (seen?.[6]) out.push(make('p', `${count(seen[6], 'branch is', 'branches are')} on it now.`));
    if (signs.fires.has(path)) out.push(make('p', 'It burns: few files this big change as often.', 'blood'));
  } else if (what.type === 'then') {
    out.push(make('h3', what.name), make('p', what.path ? `${what.path}/` : 'Files that belong to no larger folder'));
    const today = what.lost ? 0 : world.provinces[what.id].count;
    out.push(make('p', `${count(what.count, 'file')} then, ${today ? `${today.toLocaleString('en')} today` : 'and none today'}`, 'soft'));
  } else if (what.type === 'land') {
    const p = what.of;
    const seen = signs.lands.get(p.id);
    out.push(make('h3', p.path ? nameOf(p, labels.kinds.get(p.id)) : 'The Crown Lands'), make('p', p.path ? `${p.path}/` : 'Files that belong to no larger folder'));
    out.push(make('p', `${count(p.count, 'file')}. ${seen ? `${count(seen.times, 'change')} landed in two weeks, ${seen.last} was here last, ${ago(seen.at)}.` : 'All quiet here.'}`, 'soft'));
    if (seen) {
      const top = [...seen.houses].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([h, n]) => `${h} ${n}`);
      out.push(make('p', `Work by house: ${top.join(', ')}`));
    }
  }
  return out;
}

// ---- The pointer ----

let near = null; // file spots by square, to find the nearest quickly
function index() {
  near = new Map();
  for (const [path, [x, y]] of Object.entries(world.spots)) {
    const key = `${Math.floor(x / 25)} ${Math.floor(y / 25)}`;
    if (!near.has(key)) near.set(key, []);
    near.get(key).push([path, x, y]);
  }
  world.sizes = new Map(world.features.map((f) => [f.path, f]));
}

function under(px, py) {
  if (!world || !life) return null;
  if (replay.shown) return replay.under((px - view.x) / view.k, (py - view.y) / view.k);
  const found = muster.hit(px, py, scale());
  if (found) return found;
  const [x, y] = [(px - view.x) / view.k, (py - view.y) / view.k];
  const reach = 13 / view.k;
  if (Math.abs(x - world.capital.x) < 22 && y < world.capital.y + 8 && y > world.capital.y - 40) return { type: 'capital', of: world.capital };
  const peak = world.features.findLast((f) => f.type === 'peak' && Math.abs(f.x - x) < f.w * 0.36 && y < f.y && y > f.y - f.h * 0.8);
  if (peak) return { type: 'file', path: peak.path, of: peak };
  const town = world.towns.find((t) => Math.hypot(t.x - x, t.y - y) < Math.max(9, 11 / view.k));
  if (town) return { type: 'town', of: town };
  let best = null;
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      for (const [path, a, b] of near.get(`${Math.floor(x / 25) + i} ${Math.floor(y / 25) + j}`) ?? []) {
        const far = Math.hypot(a - x, b - y);
        if (far < Math.max(4.5, reach * 0.8) && (!best || far < best.far)) best = { far, path };
      }
    }
  }
  if (best) return { type: 'file', path: best.path, of: world.sizes.get(best.path) };
  if (x < 0 || y < 0 || x > WIDE || y > HIGH) return null;
  const id = world.owner[node(x, y)];
  return id >= 0 ? { type: 'land', of: world.provinces[id] } : null;
}

function point(e) {
  over = under(e.clientX, e.clientY);
  lifeCanvas.classList.toggle('on', over !== null && !['file', 'land', 'then'].includes(over.type));
  const card = $('card');
  card.hidden = !over;
  if (over) {
    card.replaceChildren(...describe(over));
    const [w, h] = [card.offsetWidth, card.offsetHeight];
    const [x, y] = [e.clientX + 20, e.clientY + 18];
    card.style.left = `${x + w > innerWidth - 12 ? Math.max(12, e.clientX - w - 18) : x}px`;
    card.style.top = `${y + h > innerHeight - 12 ? Math.max(12, innerHeight - h - 12) : y}px`;
  }
  if (still.matches) drawLife();
}

const held = new Map();
let pinch = null;
lifeCanvas.addEventListener('pointerdown', (e) => {
  lifeCanvas.setPointerCapture(e.pointerId);
  held.set(e.pointerId, [e.clientX, e.clientY]);
  pointer = { x: e.clientX, y: e.clientY, moved: false };
  pinch = null;
  flight = null;
});
lifeCanvas.addEventListener('pointermove', (e) => {
  if (!held.has(e.pointerId)) return point(e);
  const [ox, oy] = held.get(e.pointerId);
  held.set(e.pointerId, [e.clientX, e.clientY]);
  if (Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 4) pointer.moved = true;
  if (held.size === 2) {
    const [[ax, ay], [bx, by]] = [...held.values()];
    const [far, cx, cy] = [Math.hypot(ax - bx, ay - by), (ax + bx) / 2, (ay + by) / 2];
    if (pinch) closer(cx, cy, far / pinch);
    pinch = far;
  } else if (pointer.moved) {
    lifeCanvas.classList.add('held');
    $('card').hidden = true;
    over = null;
    move({ k: view.k, x: view.x + e.clientX - ox, y: view.y + e.clientY - oy });
  }
});
const drop = (e) => {
  held.delete(e.pointerId);
  pinch = null;
  lifeCanvas.classList.remove('held');
};
lifeCanvas.addEventListener('pointercancel', drop);
lifeCanvas.addEventListener('pointerup', (e) => {
  drop(e);
  if (pointer.moved) return;
  const what = under(e.clientX, e.clientY);
  if (!what || ['file', 'land', 'then'].includes(what.type)) return;
  const [x, y] = [(e.clientX - view.x) / view.k, (e.clientY - view.y) / view.k];
  const at = what.type === 'battle' ? [what.of.mx, what.of.my] : what.type === 'army' ? [what.of.list[0].x, what.of.list[0].y] : [x, y];
  $('card').hidden = true;
  visit(...at, clamp(zoom() * 2.2, 2.6, 10));
});
lifeCanvas.addEventListener('pointerleave', () => {
  over = null;
  $('card').hidden = true;
});
function closer(x, y, much) {
  const k = clamp(view.k * much, fit() * 0.9, fit() * CLOSEST);
  move({ k, x: x - ((x - view.x) * k) / view.k, y: y - ((y - view.y) * k) / view.k });
}
lifeCanvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  flight = null;
  $('card').hidden = true;
  closer(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY, -60, 60) * (e.ctrlKey ? 0.012 : 0.0045)));
}, { passive: false });

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (replay.shown) {
    const then = { ' ': () => replay.toggle(), ArrowLeft: () => replay.step(-1), ArrowRight: () => replay.step(1), r: () => replay.close(), Escape: () => replay.close() }[e.key];
    if (then) {
      e.preventDefault();
      document.activeElement?.blur();
      return then();
    }
  }
  const does = {
    r: begin,
    f: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {})),
    m: () => remember(!moon, names),
    n: () => remember(moon, !names),
    0: () => fly(whole()),
    Escape: () => fly(whole()),
    '+': () => closer(innerWidth / 2, innerHeight / 2, 1.5),
    '=': () => closer(innerWidth / 2, innerHeight / 2, 1.5),
    '-': () => closer(innerWidth / 2, innerHeight / 2, 1 / 1.5),
  }[e.key];
  does?.();
});

// The address remembers how you like it: http://localhost:4322/#moon+bare
function remember(dark, named) {
  const words = [dark && 'moon', !named && 'bare'].filter(Boolean).join('+');
  history.replaceState(null, '', words ? `#${words}` : location.pathname);
  choose();
}
function choose() {
  const words = location.hash.slice(1).split('+');
  [moon, names] = [words.includes('moon'), !words.includes('bare')];
  document.documentElement.classList.toggle('moon', moon);
  document.body.classList.toggle('bare', !names);
  if (life && world) legend();
  if (replay.on) replay.dress();
  redraw();
  drawLife();
}
addEventListener('hashchange', choose);

let size = 0;
addEventListener('resize', () => {
  // Stay on the same part of the map, or on all of it.
  const all = !size || Math.abs(view.k / size - 1) < 0.02;
  view = all ? whole() : hold(view);
  size = fit();
  redraw();
  drawLife();
});

let idle;
function stir() {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  idle = setTimeout(() => document.body.classList.add('idle'), 3000);
}
addEventListener('mousemove', stir);

// ---- News from the repo ----

const seen = { land: '', life: '' };
async function ask(what) {
  const res = await fetch(`/api/${what}?seen=${encodeURIComponent(seen[what])}`, { cache: 'no-store' });
  const [fetched, silent] = JSON.parse(res.headers.get('x-heard') ?? '[null, 0]');
  if (life && fetched) Object.assign(life, { fetched, silent });
  if (res.status === 503 && $('wait')) {
    const { trouble } = await res.json();
    if (trouble) $('wait').textContent = `The surveyors turned back. ${trouble}`;
  }
  if (res.status !== 200) return null;
  const news = await res.json();
  seen[what] = news.mark;
  return news;
}

let surveyed = null;
worker.onmessage = ({ data }) => {
  if (data.roads) {
    roads = muster.roads = data.roads;
    return redraw();
  }
  const first = !world;
  world = Object.assign(data.world, { files: surveyed.files, trunk: life?.trunk.name });
  muster.chart(world);
  labels = letter(new OffscreenCanvas(8, 8).getContext('2d'), world);
  index();
  sheets = Object.fromEntries(Object.entries(sheets).filter(([k]) => k.startsWith('paper')));
  if (first) {
    view = whole();
    size = fit();
    $('wait').remove();
    if (life) arrive(life);
    if (!still.matches) for (const c of [landCanvas, lifeCanvas]) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1600, easing: 'ease' });
  } else if (life) {
    read();
    worker.postMessage({ roads: life.roads });
  }
  redraw();
};
worker.onerror = (e) => console.error(`The land could not be shaped: ${e.message}`);

function arrive(next) {
  const first = !muster.life;
  const old = life?.roads;
  life = next;
  if (!world) return;
  world.trunk = life.trunk.name;
  const news = muster.apply(life, still.matches);
  if (first) {
    // What has been going on, for whoever just walked in.
    const past = life.companies.map((c) => ({ type: 'pressed', house: c.house, at: c.at, path: c.files[0] }));
    past.push(...life.deeds.map((d) => ({ type: 'landed', house: d.house, at: d.at, path: d.path })));
    past.push(...life.scouts.map((s) => ({ type: 'scouting', house: s.house, at: s.at, path: s.files[0] })));
    for (const b of life.battles.slice(0, 2)) {
      const last = Math.max(...b.sides.map((id) => muster.companies.get(id)?.at ?? 0));
      past.push({ type: 'battle', ...muster.sides(b), at: last, path: b.paths[0] });
    }
    chronicle.push(...past);
  }
  write(news);
  if (first || JSON.stringify(old) !== JSON.stringify(life.roads)) worker.postMessage({ roads: life.roads });
  repaint();
  drawLife();
}

async function poll() {
  try {
    const [nextLand, nextLife] = await Promise.all([ask('land'), ask('life')]);
    if (nextLand) {
      surveyed = nextLand;
      document.title = nextLand.name;
      worker.postMessage({ land: nextLand });
    }
    if (nextLife) arrive(nextLife);
    else if (life && world) {
      write([]);
      legend();
    }
  } catch {
    // The server is away: keep showing what is there and try again.
  }
  setTimeout(poll, world && life ? POLL : 700);
}

stir();
choose();
await Promise.all(['Fell', 'Fell Italic', 'Fell Caps', 'Uncial'].map((f) => document.fonts.load(`20px "${f}"`))).catch(() => {});
poll();
wake();

// For looking around from the console.
window.map = { muster, replay, visit, get view() { return view; }, get world() { return world; }, HOUR };
