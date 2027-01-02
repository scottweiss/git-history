import { sigil } from './camps.js';
import { HIGH, WIDE, level, node } from './grid.js';
import { CLOSEST } from './letters.js';
import { HOUR, LIFE, Muster } from './muster.js';
import { dated, name as nameOf, plain } from './names.js';
import { TAU, clamp } from './numbers.js';
import { PALETTES } from './pen.js';
import { Replay } from './replay.js';
import { Seeker, places } from './seek.js';
import { Sheets, density } from './sheets.js';
import { HAMLETS, castle, covers, crowded, within } from './standing.js';
import { Watcher } from './watcher.js';
import { TRADES } from './world.js';

const POLL = 4000;
const CALM = 33; // ms between frames when only flags and fires move

const $ = (id) => document.getElementById(id);
const lifeCanvas = $('life');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const muster = new Muster();
const worker = new Worker('/worker.js', { type: 'module' });

let world = null;
let life = null;
let labels = null;
let view = { k: 1, x: 0, y: 0 };
let stirred = 0; // when the view last changed
let focus = [innerWidth / 2, innerHeight / 2]; // where one looks, which is drawn first
let moon = false;
let names = true;
let over = null;
let pointer = null;
let flight = null;
let sought = null; // the place one asked for
let ride = null; // who one travels along with
let below = false; // whether one has stepped down into the realm
let realm = null;
const chronicle = [];

const pal = () => PALETTES[moon ? 'moon' : 'day'];
const fit = () => Math.min(innerWidth / WIDE, innerHeight / HIGH);
const zoom = () => view.k / fit();
// In a small window the small names are larger than the map would have them, or nobody
// could read them.
const lettering = () => Math.round(clamp(0.62 / fit(), 1, 1.9) * 10) / 10;
// From afar banners are signs, which hardly grow as you come closer. Up close
// they stand on the land, as large as they are beside its trees and houses.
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
  const close = k / fit();
  // Some of the sheet always stays in the window, and from afar it finds back to
  // the middle.
  const [x, y] = [['x', innerWidth, WIDE], ['y', innerHeight, HIGH]].map(([axis, room, size]) => {
    const middle = (room - size * k) / 2;
    const edge = Math.max(middle, Math.min(room * 0.4, ((room - size * fit()) / 2) * close + room * 0.6 * (close - 1)));
    return clamp(v[axis], room - edge - size * k, edge);
  });
  return { k, x, y };
}

// ---- The land ----

const land = new Sheets($('land'), worker, {
  onready() {
    $('wait')?.remove();
    $('watcher').hidden = false;
    if (!still.matches) for (const c of [$('land'), lifeCanvas]) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1600, easing: 'ease' });
  },
  onfail: () => fail('There is nobody left to draw the land'),
});
// If there will be no map, the page says so instead of waiting for it.
function fail(why) {
  console.error(why);
  if ($('wait')) $('wait').textContent = 'The land could not be drawn. The console says why.';
}

// What the recent work says about each place: which peaks burn, which towns have
// their lamps lit, and how busy each province has been.
let signs = { fires: new Set(), files: new Map(), lands: new Map(), lit: new Set() };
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
  signs = { fires: new Set(burning.map((f) => f.path)), files, lands, lit };
  land.dress({ fires: burning, lit: [...lit].map((path) => towns.get(path)), made: made(), trunk: life.trunk.name });
}

const only = (heat) => (muster.only ? heat.filter((h) => h[2] === muster.only) : heat);

// What was under the pointer is somewhere else once the map moves.
function hush() {
  over = null;
  $('card').hidden = true;
}

let later;
function move(v) {
  hush();
  view = hold(v);
  stirred = performance.now();
  // The past is drawn whole, once one has stopped moving.
  clearTimeout(later);
  if (replay.on) later = setTimeout(() => replay.refresh(), 130);
  wake();
}

function made() {
  const lands = world.provinces.filter((p) => p.count).length;
  return [`as it stood on the ${dated(Date.now())}`, `${world.files.toLocaleString('en')} places in ${lands} lands`];
}

// ---- What moves ----

function drawLife() {
  const dpr = density();
  const [w, h] = [Math.round(innerWidth * dpr), Math.round(innerHeight * dpr)];
  if (lifeCanvas.width !== w || lifeCanvas.height !== h) Object.assign(lifeCanvas, { width: w, height: h });
  const ctx = lifeCanvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  if (!world || !life || !land.shown) return;
  if (replay.shown) return replay.draw(ctx, { scale: scale(), clock: still.matches ? 0 : performance.now() / 1000 });
  muster.mate = ride?.of ?? null;
  // By the light that lies on the land, which takes a moment to change.
  muster.draw(ctx, { ...view, width: innerWidth, height: innerHeight }, {
    pal: PALETTES[land.shown.look], scale: scale(), clock: still.matches ? 0 : performance.now() / 1000, over, zoom: zoom(), still: still.matches,
    atop: names ? (...smoke) => land.names.atop(...smoke, dpr) : undefined,
  });
  if (sought) mark(ctx, PALETTES[land.shown.look], still.matches ? 0 : performance.now() / 1000);
  mutter();
}

// A surveyor's mark around the place that was asked for.
function mark(ctx, pal, clock) {
  const [x, y] = [sought.x * view.k + view.x, sought.y * view.k + view.y];
  const r = Math.max(20, sought.reach * view.k) + 1.2 * Math.sin(clock * 2.4);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = pal.red;
  ctx.lineCap = 'butt';
  for (const [wide, far, dash] of [[1.6, r, [7, 5]], [0.8, r + 4, []]]) {
    ctx.lineWidth = wide;
    ctx.setLineDash(dash);
    ctx.lineDashOffset = -clock * 6;
    ctx.beginPath();
    ctx.arc(0, 0, far, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // The points of a compass, each with a dark and a light half.
  for (let i = 0; i < 8; i++) {
    const [c, d] = [Math.cos((i * TAU) / 8), Math.sin((i * TAU) / 8)];
    const [foot, tip, half] = [r + 4, r + (i % 2 ? 9 : 16), i % 2 ? 2.2 : 3.6];
    for (const [side, color] of [[-1, pal.red], [1, pal.card]]) {
      ctx.beginPath();
      ctx.moveTo(c * foot, d * foot);
      ctx.lineTo(c * foot - side * d * half, d * foot + side * c * half);
      ctx.lineTo(c * tip, d * tip);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  }
  ctx.font = '17px "Fell Italic"';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = pal.card;
  ctx.lineWidth = 4;
  ctx.fillStyle = pal.red;
  ctx.strokeText(sought.name, 0, r + 32);
  ctx.fillText(sought.name, 0, r + 32);
  ctx.restore();
}

let running = false;
let before = 0;
let busy = false; // whether the land is still being drawn
function frame(now) {
  if (below) return (running = false);
  if (!flight && !ride && !busy && !muster.active && !replay.playing && now - stirred > 200 && now - before < CALM) return requestAnimationFrame(frame);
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
    view = flight.t < 1 ? { k, x, y } : flight.to;
    if (flight.t === 1) {
      flight = null;
      if (replay.on) replay.refresh();
    }
  }
  if (ride) follow(dt);
  // Asked for first, so that one bad drawing cannot stop the map.
  running = !still.matches || Boolean(flight) || busy || replay.on;
  if (running) requestAnimationFrame(frame);
  muster.tick(dt);
  replay.tick(dt);
  if (!replay.shown) {
    busy = land.show(view, { goal: flight?.to, focus, fit: fit(), dt, still: still.matches });
    if (busy && !running) wake();
  }
  drawLife();
  // Those who travel do not wait under the pointer.
  if (['traveller', 'rider', 'dragon'].includes(over?.type) && under(...spot)?.of !== over.of) look();
}
function wake() {
  if (running || below) return;
  running = true;
  before = performance.now();
  requestAnimationFrame(frame);
}

function fly(to) {
  if (still.matches) return move(to);
  hush();
  clearTimeout(later);
  ride = null;
  flight = { from: { ...view }, to: hold(to), t: 0 };
  wake();
}
// Travels along with whoever is on the move, until one moves the map oneself.
function join(of) {
  if (still.matches) return visit(of.mx, of.my, Math.max(zoom(), 6));
  hush();
  flight = null;
  ride = { of, k: Math.max(view.k, fit() * 6) };
  wake();
}
function follow(dt) {
  const { of, k } = ride;
  if (of.home) return (ride = null); // that was the way
  const ease = 1 - Math.exp(-3.2 * dt);
  const mid = [(innerWidth / 2 - view.x) / view.k, (innerHeight / 2 - view.y) / view.k];
  const [x, y] = [of.mx, of.my].map((v, i) => mid[i] + (v - mid[i]) * ease);
  const now = view.k * (k / view.k) ** ease;
  view = hold({ k: now, x: innerWidth / 2 - x * now, y: innerHeight / 2 - y * now });
  stirred = performance.now();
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
  const find = make('button', 'Find a place ▸', 'again');
  find.title = 'Or press /';
  find.onclick = seek;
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
  }), ...(replay.opening ? [] : [find, again]));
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
// Each house keeps its button: in the past this is called many times a second, and a click
// on one that is replaced is lost. There they also stay in order while one points at them.
const rows = new Map();
function banners(list, last, color = (h) => muster.color(h, pal()), known = muster.houses) {
  const box = $('houses');
  const listed = [...box.querySelectorAll('button')];
  const hold = replay.shown && box.past && box.matches(':hover');
  box.past = Boolean(replay.shown);
  const buttons = (hold ? listed.map(({ name }) => list.find((h) => h.name === name) ?? { name, much: '' }) : list).map(({ name, much }) => {
    if (!rows.has(name)) rows.set(name, banner(name));
    const b = rows.get(name);
    const flag = [color(name), pal().ink, pal().card, muster.sigil(name, known)];
    if (b.flag !== flag.join()) paintFlag(b.firstChild, ...flag);
    b.flag = flag.join();
    if (b.lastChild.textContent !== much) b.lastChild.textContent = much;
    b.setAttribute('aria-pressed', String(muster.only === name));
    return b;
  });
  box.classList.toggle('some', Boolean(muster.only));
  const word = box.querySelector('p');
  if (!listed.length || buttons.length !== listed.length || buttons.some((b, i) => b !== listed[i])) box.replaceChildren(make('h2', 'Houses'), ...buttons, ...(last ? [last] : []));
  else if ((word?.outerHTML ?? '') !== (last?.outerHTML ?? '')) {
    word?.remove();
    if (last) box.append(last);
  }
}
function banner(name) {
  const b = make('button');
  const c = Object.assign(document.createElement('canvas'), { width: 48, height: 40 });
  b.name = name;
  b.append(c, name, make('em'));
  b.onclick = () => {
    muster.show(muster.only === name ? null : name);
    repaint();
  };
  return b;
}
function paintFlag(canvas, color, ink, card, mark) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 24, 20);
  ctx.beginPath();
  ctx.moveTo(1, 2);
  ctx.lineTo(23, 2);
  ctx.lineTo(18, 10);
  ctx.lineTo(23, 18);
  ctx.lineTo(1, 18);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.stroke();
  sigil(ctx, mark, 9, 10, 5, card);
}

// ---- The past ----

const replay = new Replay($('past'), {
  muster, fit,
  view: () => view,
  pal: (dark = moon) => PALETTES[dark ? 'moon' : 'day'],
  moon: () => moon,
  names: () => names && lettering(),
  still: () => still.matches,
  ready: () => land.ready(view),
  capital: () => world.capital,
  wake,
  houses: (rows, word, color, known) => banners(rows, make('p', word, 'word'), color, known),
  news: (rows) => $('news').replaceChildren(make('h2', 'The Annals'), ...rows.map((r) => entry(r.text, r.when, r.fresh, r.go))),
  onclose(was) {
    if (!was) return write([]);
    muster.show(null);
    lifeCanvas.classList.add('away');
    setTimeout(() => lifeCanvas.classList.remove('away'), 500);
    hush();
    repaint();
    write([]);
  },
});
function begin() {
  if (!world || !life || replay.on || replay.opening) return;
  hush();
  sought = ride = null;
  muster.show(null);
  repaint();
  replay.open(surveyed, labels, life.trunk.name).then(() => write([]));
}

// The colors on the land have changed.
function repaint() {
  read();
  worker.postMessage({ spots: only(life.heat).map(([path, much, house]) => [...muster.find(path).slice(0, 2), much, muster.houses.get(house) ?? 8]) });
  legend();
  if (replay.on) replay.refresh();
  wake();
}

const WORK = { woodcutter: 'Woodcutters', farmer: 'Farmers', miner: 'Miners', mason: 'Masons', shepherd: 'Shepherds', digger: 'Diggers' };
const FOLK = { cart: 'A covered wagon', hay: 'A hay wagon', coach: 'A coach', mules: 'Pack mules', pilgrims: 'Pilgrims', flock: 'A flock of sheep', camels: 'A caravan' };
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
    const { houses } = muster.sides({ sides });
    out.push(make('h3', houses.length > 1 ? `${houses.join(' against ')}` : `Civil war among ${houses[0]}`));
    out.push(make('p', `${count(sides.size, 'branch', 'branches')}, each in conflict with at least one other`, 'soft'));
    if (what.of === muster.prey) out.push(make('p', 'It has drawn a dragon.', 'blood'));
    list([...new Set(all.flatMap((b) => b.paths))].map((p) => item(p, '')), 4);
    list([...sides].map((s) => make('li', s)), 9);
  } else if (what.type === 'tense') {
    const { sides, path } = what.of;
    const { houses } = muster.sides({ sides });
    out.push(make('h3', houses.length > 1 ? `${houses.slice(0, -1).join(', ')} and ${houses.at(-1)} cross paths` : `Companies of ${houses[0]} cross paths`), make('p', path));
    out.push(make('p', `${count(sides.size, 'branch', 'branches')} changed this file. As they stand, ${sides.size > 2 ? 'each would still merge with at least one other' : 'they would still merge'}.`, 'soft'));
    list([...sides].map((id) => make('li', id)));
  } else if (what.type === 'dragon') {
    const { houses, many } = muster.sides({ sides: what.of.prey.sides });
    out.push(make('h3', 'The dragon'), make('p', `Drawn by the largest battle: ${count(many, 'branch', 'branches')} of ${houses.join(', ')} that are in each other's way.`, 'soft'), make('p', 'Click to fly along.', 'soft'));
  } else if (what.type === 'rider') {
    const d = what.of;
    out.push(make('h3', `A rider of ${d.house}`), make('p', d.subject), make('p', `Landed ${ago(d.at)}, and the castle has to hear of it. Click to ride along.`, 'soft'));
  } else if (what.type === 'worker') {
    const w = what.of;
    out.push(make('h3', `${WORK[w.kind]} of ${w.house}`), make('p', w.path), make('p', `At work here since this file was changed, ${ago(w.at)}.`, 'soft'));
  } else if (what.type === 'traveller') {
    const { from, to } = what.of.road;
    const place = (path) => (path ? `${path}/` : 'the files that belong to no folder');
    out.push(make('h3', FOLK[what.of.kind]), make('p', `On the road between ${place(from)} and ${place(to)}`), make('p', 'They often change together. Click to travel along.', 'soft'));
  } else if (what.type === 'flag') {
    out.push(make('h3', `Banner of ${what.of.house}`));
    list(what.of.list.map((d) => {
      const li = make('li', `${d.subject} `);
      li.append(make('span', ago(d.at), 'soft'));
      return li;
    }), 5);
  } else if (what.type === 'capital') {
    out.push(make('h3', `${plain(life?.trunk.name ?? '')}, the capital`), make('p', `The trunk. It last changed ${ago(life?.trunk.at ?? Date.now())}.`, 'soft'));
  } else if (what.type === 'town' || what.type === 'hamlet') {
    out.push(make('h3', `The ${what.type} of ${plain(what.of.name)}`), make('p', `${what.of.path}/`));
    out.push(make('p', `${count(what.of.count, 'file')}${what.of.trade ? `. Home to ${TRADES[what.of.trade]}.` : ''}`, 'soft'));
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
  const add = (path, x, y) => {
    const key = `${Math.floor(x / 25)} ${Math.floor(y / 25)}`;
    if (!near.has(key)) near.set(key, []);
    near.get(key).push([path, x, y]);
  };
  // What can be seen comes before what only has a place.
  for (const f of world.features) if (world.spots[f.path]) add(f.path, f.x, f.y);
  for (const [path, [x, y]] of Object.entries(world.spots)) add(path, x, y);
  world.sizes = new Map(world.features.map((f) => [f.path, f]));
}

// What a name on the map is the name of.
function meant({ kind, path }) {
  if (kind === 'capital') return { type: 'capital', of: world.capital, at: world.capital };
  if (kind === 'sea') return null;
  if (kind === 'town' || kind === 'hamlet') {
    const of = world[`${kind}s`].find((o) => o.path === path);
    return of && { type: kind, path, of, at: of };
  }
  if (kind === 'landmark' || kind === 'file') return { type: 'file', path, of: world.sizes.get(path) };
  const of = world.provinces.find((p) => p.path === path);
  return of ? { type: 'land', of } : null;
}

function under(px, py) {
  if (!world || !life) return null;
  if (replay.shown) return replay.under((px - view.x) / view.k, (py - view.y) / view.k);
  const found = muster.hit(px, py, scale());
  if (found) return found;
  const [x, y] = [(px - view.x) / view.k, (py - view.y) / view.k];
  const reach = 13 / view.k;
  if (castle(world.capital).some(([left, top, right, low]) => x > left && x < right && y > top && y < low)) return { type: 'capital', of: world.capital };
  const written = names && land.names.at(px * density(), py * density());
  const named = written && meant(written);
  if (named) return named;
  // From afar towns stand out, and up close it is whatever is in front.
  const close = zoom() > HAMLETS;
  const town = !close && world.towns.find((t) => Math.hypot(t.x - x, t.y - y) < 11 / view.k);
  if (town) return { type: 'town', of: town };
  const hidden = crowded(world, muster.roads);
  const thing = within(world, { left: x, right: x, top: y, low: y }).findLast((f) => f.type !== 'ruin' && (close ? !hidden.has(f) : f.type !== 'hamlet') && covers(f, x, y));
  if (thing) return { type: ['town', 'hamlet'].includes(thing.type) ? thing.type : 'file', path: thing.path, of: thing };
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

// What they make of it when one looks at them for too long, as they look back. Not everybody
// says something.
const MUTTER = {
  worker: ['They have stopped. They would like it to look like a break.', 'One of them asks if the sky has always been this close.', 'They work faster when they feel looked at. Not better.', 'There is somebody up there, they say. Somebody large.'],
  traveller: ['They are sure that they are being followed. The road is empty.', 'They took the long way round, in case.', 'They ask each other if the sky has just moved.'],
  rider: ['The orders were to trust nobody, least of all from above.', 'The rider has looked up twice now.'],
  army: ['The sentries report a face in the sky. There is no drill for that.', 'They were told to act as if nobody was there.'],
  battle: ['Both sides agree on one thing: somebody is watching.'],
  tense: ['They lowered their voices just now.'],
  flag: ['They toast to absent friends, and look up as they do.'],
  town: ['A shutter has just closed.', 'The whole square went quiet for a moment.'],
  hamlet: ['Somebody in there has just put out the light.'],
  dragon: ['It does not mind being watched. It has always known.'],
};
const INDOORS = 9; // seconds until they feel it in their houses
let asked = null; // since when one has looked at the houses in the middle, if there are any
let home = null;
function indoors() {
  const { gaze, held } = muster;
  if (!gaze || ride || still.matches || performance.now() / 1000 - held.since < INDOORS) return null;
  if (asked === held) return home;
  asked = held;
  const what = under(gaze.x, gaze.y);
  return (home = ['town', 'hamlet'].includes(what?.type) ? { key: what.of.path, type: what.type, of: gaze } : null);
}
let felt = {}; // who looks at us, and what they say
function mutter() {
  const caught = muster.caught ?? indoors();
  const box = $('mutter');
  if (caught?.key !== felt.key) {
    const all = MUTTER[caught?.type];
    felt = { key: caught?.key, says: all && Math.random() < 0.6 ? all[Math.floor(Math.random() * all.length)] : '' };
    if (felt.says) box.textContent = felt.says;
    box.classList.toggle('on', Boolean(felt.says));
  }
  if (!felt.says) return;
  // Below their feet, wherever they go.
  const { x, y } = caught.of;
  box.style.transform = `translate(-50%, 0) translate(${Math.round(clamp(x, 170, innerWidth - 170))}px, ${Math.round(clamp(y + 4 * scale(), 24, innerHeight - 60))}px)`;
}

let spot = [0, 0]; // where the pointer was last
function showCard() {
  const card = $('card');
  card.replaceChildren(...describe(over));
  const [w, h] = [card.offsetWidth, card.offsetHeight];
  // Below the feet of people, so that one sees their faces.
  const feet = ['traveller', 'rider', 'worker'].includes(over.type) ? over.of.y + 5 * scale() : 0;
  const [x, y] = [spot[0] + 20, Math.max(spot[1] + 18, feet)];
  card.style.left = `${x + w > innerWidth - 12 ? Math.max(12, spot[0] - w - 18) : x}px`;
  card.style.top = `${y + h > innerHeight - 12 ? Math.max(12, innerHeight - h - 12) : y}px`;
}

function point(e) {
  spot = [e.clientX, e.clientY];
  look();
  if (still.matches) drawLife();
}
function look() {
  over = under(...spot);
  lifeCanvas.classList.toggle('on', over !== null && !['file', 'land', 'then'].includes(over.type));
  $('card').hidden = !over;
  if (over) showCard();
}

const held = new Map();
let pinch = null;
lifeCanvas.addEventListener('pointerdown', (e) => {
  lifeCanvas.setPointerCapture(e.pointerId);
  held.set(e.pointerId, [e.clientX, e.clientY]);
  pointer = { x: e.clientX, y: e.clientY, moved: false };
  pinch = null;
  if (flight && replay.on) replay.refresh(); // for where the flight ends now
  flight = ride = null;
});
lifeCanvas.addEventListener('pointermove', (e) => {
  focus = [e.clientX, e.clientY];
  if (!held.has(e.pointerId)) return flight ? undefined : point(e);
  const [ox, oy] = held.get(e.pointerId);
  held.set(e.pointerId, [e.clientX, e.clientY]);
  if (Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 4) pointer.moved = true;
  if (held.size === 2) {
    const [[ax, ay], [bx, by]] = [...held.values()];
    const [far, cx, cy] = [Math.hypot(ax - bx, ay - by), (ax + bx) / 2, (ay + by) / 2];
    if (pinch) {
      view = { ...view, x: view.x + cx - pinch[1], y: view.y + cy - pinch[2] };
      closer(cx, cy, far / pinch[0]);
    }
    pinch = [far, cx, cy];
  } else if (pointer.moved) {
    lifeCanvas.classList.add('held');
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
  sought = null;
  const what = under(e.clientX, e.clientY);
  if (plainly(what)) return wake();
  if (['dragon', 'rider', 'traveller'].includes(what.type)) return join(what.of);
  const [x, y] = [(e.clientX - view.x) / view.k, (e.clientY - view.y) / view.k];
  // Workers stand a little beside what they work on, and it is them one wants to see.
  const at = what.type === 'battle' ? [what.of.mx, what.of.my] : what.type === 'army' && zoom() < 18 ? [what.of.list[0].x, what.of.list[0].y] : what.type === 'worker' ? [(what.of.x - view.x) / view.k, (what.of.y - 3 * scale() - view.y) / view.k] : what.at ? [what.at.x, what.at.y] : [x, y];
  visit(...at, Math.max(zoom(), clamp(zoom() * 2.2, 2.6, FOLKSY.has(what.type) ? CLOSEST : 18)));
});
lifeCanvas.addEventListener('pointerleave', hush);
// Twice on open land or water brings one closer, right there.
lifeCanvas.addEventListener('dblclick', (e) => {
  if (!world || !plainly(under(e.clientX, e.clientY))) return;
  const k = Math.min(view.k * 2.2, fit() * CLOSEST);
  fly({ k, x: e.clientX - ((e.clientX - view.x) * k) / view.k, y: e.clientY - ((e.clientY - view.y) * k) / view.k });
});

// Where there are people, one can press again and again until one sees their faces.
const FOLKSY = new Set(['worker', 'flag', 'tense', 'army']);
// Whether there is nowhere to go if one presses there.
const plainly = (what) => !what || ['file', 'land', 'then'].includes(what.type);
function closer(x, y, much) {
  flight = ride = null;
  const k = clamp(view.k * much, fit() * 0.9, fit() * CLOSEST);
  move({ k, x: x - ((x - view.x) * k) / view.k, y: y - ((y - view.y) * k) / view.k });
}
lifeCanvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  focus = [e.clientX, e.clientY];
  closer(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY, -60, 60) * (e.ctrlKey ? 0.012 : 0.0045)));
}, { passive: false });

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (replay.on || replay.opening) {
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
    '/': seek,
    0: () => fly(whole()),
    Escape: () => fly(whole()),
    '+': () => closer(innerWidth / 2, innerHeight / 2, 1.5),
    '=': () => closer(innerWidth / 2, innerHeight / 2, 1.5),
    '-': () => closer(innerWidth / 2, innerHeight / 2, 1 / 1.5),
  }[e.key];
  if (!does) return;
  if (e.key === '/') e.preventDefault(); // some browsers would search the page
  if (e.key === 'Escape') sought = null;
  does();
});

const seeker = new Seeker($('seek'), {
  list: () => places(world, labels.kinds, [...muster.companies.values()]),
  go({ x, y, name, kind, close }) {
    // The castle stands above its spot, and houses have their name on the map already.
    sought = { x, y: kind === 'capital' ? y - 12 : y, name: ['file', 'branch'].includes(kind) ? name : '', reach: { capital: 32, town: 15, hamlet: 7 }[kind] ?? 0 };
    visit(x, y, close);
    wake();
  },
});
function seek() {
  if (!world || !life || replay.on || replay.opening) return;
  hush();
  seeker.open();
}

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
  land.dress({ look: moon ? 'moon' : 'day', bare: !names });
  watcher.dress();
  if (life && world) legend();
  if (replay.on) {
    replay.dress();
    replay.refresh();
  }
  wake();
}
addEventListener('hashchange', choose);

let written = 1;
function letter() {
  if (lettering() === written) return;
  written = lettering();
  worker.postMessage({ lettering: written });
}
letter();

let pane = null; // the size of the window, and the closeness that shows all in it
const measure = () => ({ width: innerWidth, height: innerHeight, fit: fit() });
addEventListener('resize', () => {
  // Stay on the same part of the map, or on all of it, and so on the way there.
  const was = pane ?? measure();
  pane = measure();
  const stay = (v) => (Math.abs(v.k / was.fit - 1) < 0.02 ? whole() : hold({ k: v.k, x: v.x + (pane.width - was.width) / 2, y: v.y + (pane.height - was.height) / 2 }));
  view = stay(view);
  if (flight) Object.assign(flight, { from: stay(flight.from), to: stay(flight.to) });
  letter();
  if (replay.on) replay.refresh();
  wake();
});

// ---- The way down ----

// The map stays just as it is while one is away, and only what moves on it rests.
async function descend(x, y) {
  hush();
  flight = ride = sought = null;
  below = true;
  const at = [(x - view.x) / view.k, (y - view.y) / view.k];
  document.body.classList.add('falling');
  try {
    const { Realm } = await import('./realm/realm.js');
    realm = await Realm.begin({
      world, life, muster, roads: muster.roads, lit: signs.lit, heat: signs.files, look: moon ? 'moon' : 'day', still: still.matches, surveyor: worker, at, view: { ...view },
      onleave: { view: hold, done: surface },
    });
    // Nobody sees the map from down there.
    setTimeout(() => realm && document.body.classList.add('below'), 800);
  } catch (error) {
    surface(view);
    console.error(error);
    // Without the libraries the map still works, but there is nothing below it.
    const there = await fetch('/lib/three/three.module.js', { method: 'HEAD' }).then((r) => r.ok, () => false);
    watcher.tell(there ? 'The way down is blocked. The console says why.' : 'The way down needs its libraries. Run npm install.');
  }
  document.body.classList.remove('falling');
}
function surface(at) {
  below = false;
  realm = null;
  document.body.classList.remove('below');
  view = hold(at);
  stirred = performance.now();
  repaint();
  wake();
}
const watcher = new Watcher($('watcher'), {
  pal, down: descend,
  may: () => Boolean(world && life && land.shown) && !below && !replay.on && !replay.opening,
  dry: (x, y) => level(world, (x - view.x) / view.k, (y - view.y) / view.k) > 0,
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
let ways = []; // the roads that the worker knows of
worker.onmessage = ({ data }) => {
  if (data.trouble) return fail(`The land could not be shaped: ${data.trouble}`);
  land.hear(data);
  if (data.roads) muster.roads = data.roads;
  if (data.world) {
    const first = !world;
    world = Object.assign(data.world, { files: surveyed.files, trunk: life?.trunk.name });
    labels = data.labels;
    muster.chart(world, labels.list.filter((l) => l.rows));
    index();
    if (first) {
      view = whole();
      pane = measure();
      if (life) arrive(life);
    } else if (life) repaint();
  }
  wake();
};
worker.onerror = (e) => fail(`The land could not be shaped: ${e.message ?? 'a file could not be loaded'}`);
// The browser may lose what is on a canvas, for example while the computer sleeps.
$('land').addEventListener('contextrestored', () => {
  land.dirty = true;
  wake();
});

function arrive(next) {
  const first = !muster.life;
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
  if (JSON.stringify(ways) !== JSON.stringify(life.roads)) worker.postMessage({ roads: ways = life.roads });
  repaint();
  drawLife();
}

async function poll() {
  try {
    const [nextLand, nextLife] = await Promise.all([ask('land'), ask('life')]);
    if (nextLand) {
      surveyed = nextLand;
      document.title = nextLand.name;
      ways = (nextLife ?? life)?.roads ?? [];
      worker.postMessage({ land: nextLand, roads: ways });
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
window.map = { land, muster, replay, visit, get realm() { return realm; }, get view() { return view; }, get world() { return world; }, get busy() { return busy || Boolean(flight); }, HOUR };
