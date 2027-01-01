// Plays the history of the land. The scribe draws a picture of it every half
// second or so, and here they fade into each other, with the work of those days
// flying out from the capital.

import { HIGH, WIDE, node } from './grid.js';
import { HOUR, blaze } from './muster.js';
import { dated, name as nameOf } from './names.js';
import { TAU, clamp } from './numbers.js';
import { dateline } from './ornaments.js';
import { pace } from './past.js';
import { density } from './sheets.js';

const FLIGHT = 0.85; // seconds that a banner is on its way
const RING = 0.95; // seconds that a landing can be seen
const SEASON = 14 * 24 * HOUR; // how far back the houses are counted
const SPEEDS = [1, 2, 4, 0.5];

const $ = (id) => document.getElementById(id);
// Gives back the memory of a picture, and of the names that go over it.
const done = (p) => [p, ...p.above].forEach((o) => o.picture.close());
const short = (at, more = {}) => new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', ...more });

// `host` tells how the map is looked at: view, fit, pal, scale, moon, names,
// muster and still. `onclose` is called when the present is to come back, and
// `ready` tells whether it is there.
export class Replay {
  on = false;
  playing = false;

  constructor(canvas, host) {
    Object.assign(this, { canvas, host });
    $('play').onclick = () => this.toggle();
    $('today').onclick = () => this.close();
    $('pace').onclick = () => {
      this.speed = SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length];
      this.dress();
    };
    const bar = $('moment');
    bar.oninput = () => {
      this.held = true;
      this.seek(this.pace.when(this.pace.from + (bar.value / bar.max) * (this.pace.to - this.pace.from)));
    };
    bar.onchange = () => (this.held = false);
  }

  async open(land, labels, trunk) {
    if (this.on || this.opening) return;
    this.opening = true;
    const mine = (this.turn = (this.turn ?? 0) + 1);
    document.body.classList.add('past');
    $('annals').className = 'waiting';
    $('date').textContent = 'Unrolling the annals…';
    try {
      const res = await fetch('/api/annals', { cache: 'no-store' });
      const annals = await res.json();
      if (!res.ok) throw new Error(annals.trouble ?? 'The server is not ready yet');
      if (mine !== this.turn) return;
      if (annals.deeds.length < 2) throw new Error('There is no history to show yet');
      Object.assign(this, { annals, pace: pace(annals.deeds), head: 0, speed: 1, pictures: [], asked: [], id: 0, took: 300, only: null, last: null, said: -1 });
      this.tint(annals);
      this.scribe = new Worker('/scribe.js', { type: 'module' });
      this.scribe.onerror = (e) => this.fail(new Error(e.message || 'the scribe could not start'));
      this.scribe.onmessage = ({ data }) => this.hear(data);
      const colors = (moon) => annals.houses.map((h) => this.color(h, this.host.pal(moon)));
      this.scribe.postMessage({ open: { land, annals, labels, trunk, tints: { day: colors(false), moon: colors(true) } } });
    } catch (error) {
      this.fail(error);
    }
  }

  fail(error) {
    if (this.on) return console.error(error);
    $('date').textContent = `The annals cannot be read. ${error.message}`;
    this.opening = false;
    this.leaving = setTimeout(() => !this.opening && this.close(), 4000);
  }

  // The houses of today keep their colors, and those of the past get the rest.
  tint(annals) {
    const { muster } = this.host;
    const much = new Map();
    for (const [, h] of annals.deeds) much.set(h, (much.get(h) ?? 0) + 1);
    this.houses = new Map(muster.houses);
    for (const [h] of [...much].sort((a, b) => b[1] - a[1])) {
      const name = annals.houses[h];
      if (!this.houses.has(name) && this.houses.size < 8) this.houses.set(name, this.houses.size);
    }
  }
  color(house, pal) {
    return pal.houses[this.houses.get(house)] ?? pal.plain;
  }

  hear({ ready, picture, trouble }) {
    if (trouble) return this.fail(new Error(trouble));
    if (ready) {
      const { deeds } = this.annals;
      Object.assign(this, ready, {
        times: Float64Array.from(deeds, (d) => this.pace.when(d[0])),
        many: deeds.map((d) => d[2].length / 2),
        events: ready.events.map((e) => ({ ...e, s: this.pace.when(e.at) })),
        half: Math.max(86400, (0.65 / this.pace.long) * (this.pace.to - this.pace.from)),
      });
      // Of the deeds of one moment, only the largest gets a flight.
      const best = new Map();
      this.times.forEach((t, i) => {
        const key = Math.floor(t / 0.1);
        if (!best.has(key) || this.many[i] > this.many[best.get(key)]) best.set(key, i);
      });
      this.bold = [...best.values()].sort((a, b) => this.times[a] - this.times[b]);
      this.opening = false;
      this.on = true;
      this.ask(0);
      return this.host.wake();
    }
    const at = this.asked.findIndex((a) => a.id === picture.id);
    const [asked] = at < 0 ? [] : this.asked.splice(at, 1);
    if (!asked || !this.on) return done(picture);
    this.took += (picture.took - this.took) * 0.3;
    const p = { ...asked, ...picture };
    if (asked.stale) {
      // Better than nothing while the right one is being drawn.
      if (!this.last || Math.abs(p.s - this.head) < Math.abs(this.last.s - this.head)) this.keep(p);
      else done(p);
      if (!this.asked.length && !this.pictures.length) this.ask(this.head);
    } else {
      if (this.last) this.keep(null);
      this.pictures.push(p);
    }
    if (!this.shown) this.show();
    this.host.wake();
  }

  keep(p) {
    if (this.last) done(this.last);
    this.last = p;
  }

  show() {
    this.shown = true;
    $('annals').className = 'on';
    this.canvas.classList.add('on');
    this.chart();
    // The armies of today leave first.
    this.began = performance.now() + (this.host.still() ? 0 : 1300);
    this.playing = true;
    this.dress();
    this.words(true);
  }

  // Everything that was drawn no longer fits what is asked for.
  refresh() {
    if (!this.on || !this.shown) return;
    for (const a of this.asked) a.stale = true;
    const now = this.pictures.findLast((p) => p.s <= this.head) ?? this.pictures[0];
    for (const p of this.pictures) if (p !== now) done(p);
    if (now) this.keep(now);
    this.pictures = [];
    if (this.asked.length < 2) this.ask(this.head);
    this.chart();
    this.words(true);
    this.host.wake();
  }

  ask(s) {
    const { host, pace: p } = this;
    const a = { id: ++this.id, s, view: { ...host.view() }, width: innerWidth, height: innerHeight };
    this.asked.push(a);
    const only = this.host.muster.only ? this.annals.houses.indexOf(this.host.muster.only) : null;
    // While it plays, a machine that is slow at this gets smaller pictures.
    const dpr = this.playing && this.took > 420 ? Math.min(density(), 1.25) : density();
    this.scribe.postMessage({ draw: { ...a, at: p.at(s), half: this.half, only, dpr, fit: host.fit(), moon: host.moon(), names: host.names() } });
  }

  seek(s) {
    this.head = clamp(s, 0, this.pace.long);
    this.refresh();
  }
  toggle() {
    if (!this.shown) return;
    if (!this.playing && this.head >= this.pace.long) this.seek(0);
    this.playing = !this.playing;
    this.dress();
    if (!this.playing) this.refresh();
    this.host.wake();
  }
  // By a month at a time.
  step(way) {
    if (!this.shown) return;
    const at = new Date(this.pace.at(this.head) * 1000);
    at.setMonth(at.getMonth() + way);
    this.seek(this.pace.when(at / 1000));
  }

  tick(dt) {
    if (!this.shown) return;
    const { long } = this.pace;
    if (this.playing && !this.held && performance.now() > this.began) {
      const end = this.pictures.at(-1)?.s;
      if (end !== undefined) this.head = Math.min(this.head + dt * this.speed, Math.max(this.head, end));
    }
    while (this.pictures.length > 1 && this.pictures[1].s <= this.head) done(this.pictures.shift());
    if (this.playing) {
      const ahead = this.pictures.length + this.asked.length;
      const from = Math.max(this.pictures.at(-1)?.s ?? this.head, ...this.asked.filter((a) => !a.stale).map((a) => a.s));
      const gap = this.speed * Math.max(0.42, (this.took / 1000) * 1.2);
      if (ahead < 5 && this.asked.length < 2 && from < long) this.ask(Math.min(long, from + gap));
      if (this.head >= long) {
        this.playing = false;
        this.dress();
        this.leaving = setTimeout(() => this.on && !this.playing && this.head >= long && this.close(), 2200);
      }
    }
    this.words();
  }

  close() {
    clearTimeout(this.leaving);
    this.turn++;
    const was = this.shown;
    this.on = this.opening = this.playing = this.shown = false;
    document.body.classList.remove('past');
    $('annals').className = '';
    this.host.onclose(was);
    const { scribe, pictures = [] } = this;
    [this.scribe, this.pictures, this.asked] = [null, [], []];
    scribe?.terminate();
    this.last = null;
    const clear = () => {
      pictures.forEach(done);
      if (!this.on) this.canvas.width = this.canvas.height = 1;
    };
    // The last picture stays until the present is ready behind it, unless one
    // moves on, and then fades away.
    const [seen, until] = [this.host.view(), performance.now() + 1500];
    const fade = () => {
      if (this.on) return clear();
      if (this.host.view() === seen && !this.host.ready() && performance.now() < until) return setTimeout(fade, 40);
      this.canvas.classList.remove('on');
      setTimeout(clear, 1200);
    };
    setTimeout(fade, 40);
  }

  // ---- What moves ----

  draw(ctx, { scale, clock }) {
    const { canvas, host } = this;
    const view = host.view();
    const dpr = density();
    const [w, h] = [Math.round(innerWidth * dpr), Math.round(innerHeight * dpr)];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const land = canvas.getContext('2d', { alpha: false });
    land.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pal = host.pal();
    // What was drawn from elsewhere is moved to where one is now.
    const paint = (to, p, { picture, x = 0, y = 0, width, height } = p) => {
      const k = view.k / p.view.k;
      to.drawImage(picture, view.x + (x - p.view.x) * k, view.y + (y - p.view.y) * k, width * k, height * k);
    };
    const [a, b] = this.pictures.length ? this.pictures : [this.last];
    if (!a) return;
    land.globalAlpha = 1;
    land.fillStyle = pal.sheet;
    land.fillRect(0, 0, innerWidth, innerHeight);
    paint(land, a);
    const part = b && b.s > a.s ? clamp((this.head - a.s) / (b.s - a.s), 0, 1) : 0;
    land.globalAlpha = part;
    if (part) paint(land, b);
    if (host.names()) {
      const many = (n, one) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;
      land.save();
      land.globalAlpha = 1;
      land.translate(view.x, view.y);
      land.scale(view.k, view.k);
      dateline(land, pal, [`as it stood on the ${dated(this.pace.at(this.head) * 1000)}`, `${many(a.files, 'place')} in ${many(a.lands, 'land')}`]);
      land.restore();
    }

    const at = (x, y) => [x * view.k + view.x, y * view.k + view.y];
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const f of a.fires) blaze(ctx, f, view, pal, clock);
    // Names can be read through the smoke.
    ctx.globalCompositeOperation = 'source-atop';
    for (const [p, much] of [[a, 1], [b, part]]) {
      ctx.globalAlpha = much;
      if (much) for (const o of p.above) paint(ctx, p, o);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (host.still()) return;
    const { times, x, y, many, head, speed } = this;
    const only = host.muster.only;
    const houseOf = (i) => this.annals.houses[this.annals.deeds[i][1]];
    for (let i = first(times, head - RING * speed), n = 0; i < times.length && times[i] <= head && n < 700; i++, n++) {
      if (only && houseOf(i) !== only) continue;
      const t = (head - times[i]) / (RING * speed);
      const [px, py] = at(x[i], y[i]);
      ctx.globalAlpha = (1 - t) ** 1.5 * 0.85;
      ctx.strokeStyle = this.color(houseOf(i), pal);
      ctx.lineWidth = 1.9 * scale * (1 - t);
      ctx.beginPath();
      ctx.arc(px, py, scale * (2 + (5 + 3.2 * Math.log2(1 + many[i])) * (1 - (1 - t) ** 3)), 0, TAU);
      ctx.stroke();
    }
    const home = host.capital();
    for (const i of this.bold) {
      const t = 1 - (times[i] - head) / (FLIGHT * speed);
      if (t < 0) break;
      if (t > 1 || (only && houseOf(i) !== only)) continue;
      const color = this.color(houseOf(i), pal);
      const [sx, sy] = at(home.x, home.y - 22);
      const [ex, ey] = at(x[i], y[i]);
      const far = Math.hypot(ex - sx, ey - sy);
      if (far < 12) continue;
      const [mx, my] = [(sx + ex) / 2, (sy + ey) / 2 - Math.min(170 * scale, far * 0.42)];
      const spot = (u) => [(1 - u) ** 2 * sx + 2 * u * (1 - u) * mx + u * u * ex, (1 - u) ** 2 * sy + 2 * u * (1 - u) * my + u * u * ey];
      const go = t * t * (3 - 2 * t);
      ctx.strokeStyle = ctx.fillStyle = color;
      for (let k = 0; k < 10; k++) {
        const [u, v] = [go - k * 0.022, go - (k + 1) * 0.022];
        if (v < 0) break;
        ctx.globalAlpha = 0.75 * (1 - k / 10);
        ctx.lineWidth = scale * (3 - k * 0.26) * (0.8 + 0.12 * Math.log2(1 + many[i]));
        ctx.beginPath();
        ctx.moveTo(...spot(u));
        ctx.lineTo(...spot(v));
        ctx.stroke();
      }
      const [px, py] = spot(go);
      const s = scale * (0.8 + 0.1 * Math.log2(1 + many[i]));
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(px, py + 4 * s);
      ctx.lineTo(px, py - 9 * s);
      ctx.lineTo(px + (ex < sx ? -10 : 10) * s, py - 6 * s);
      ctx.lineTo(px, py - 2.6 * s);
      ctx.fill();
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 0.9 * scale;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ---- Words ----

  dress() {
    $('play').textContent = this.playing ? '❚❚' : '▶';
    $('play').setAttribute('aria-label', this.playing ? 'Pause' : 'Play');
    $('pace').textContent = `${this.speed === 0.5 ? '½' : this.speed}×`;
  }

  // The date, the houses of that season, and what has just happened.
  words(now = false) {
    if (!now && performance.now() - (this.wrote ?? 0) < 120) return;
    this.wrote = performance.now();
    const { from, to } = this.pace;
    const at = this.pace.at(this.head) * 1000;
    $('date').textContent = short(at);
    const part = (at / 1000 - from) / (to - from);
    $('now').style.left = `${100 * part}%`;
    $('ahead').style.left = `${100 * part}%`;
    if (!this.held) $('moment').value = Math.round(part * $('moment').max);
    $('moment').setAttribute('aria-valuetext', short(at));

    const { deeds, houses } = this.annals;
    const met = new Map();
    for (let i = first(this.times, this.pace.when((at - SEASON) / 1000)); i < deeds.length && deeds[i][0] * 1000 <= at; i++) {
      if (deeds[i][0] * 1000 > at - SEASON) met.set(deeds[i][1], (met.get(deeds[i][1]) ?? 0) + 1);
    }
    const rows = [...met].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([h, n]) => ({ name: houses[h], much: `${n.toLocaleString('en')} landed` }));
    this.host.houses(rows, 'in the two weeks before', (h) => this.color(h, this.host.pal()), this.houses);

    const said = this.events.findLastIndex((e) => e.s <= this.head);
    if (!now && said === this.said) return;
    const fresh = said - this.said;
    this.said = said;
    const list = this.events.slice(Math.max(0, said - 4), said + 1).reverse();
    this.host.news(list.map((e, i) => ({ text: e.text, when: short(e.at * 1000, { month: 'short' }), fresh: !now && i < fresh, go: () => this.seek(Math.max(0, e.s - 0.6)) })));
  }

  // The work of all days along the bottom, in the colors of the houses.
  chart() {
    const c = $('days');
    const [w, h] = [c.clientWidth, c.clientHeight];
    if (!w) return;
    Object.assign(c, { width: 2 * w, height: 2 * h });
    const ctx = c.getContext('2d');
    ctx.scale(2, 2);
    const pal = this.host.pal();
    const { deeds, houses } = this.annals;
    const { from, to } = this.pace;
    const foot = h - 13;
    const many = Math.floor(w / 3);
    const bins = Array.from({ length: many }, () => new Map());
    for (const [at, house] of deeds) {
      const bin = bins[Math.min(many - 1, Math.floor(((at - from) / (to - from)) * many))];
      bin.set(house, (bin.get(house) ?? 0) + 1);
    }
    const sum = (b) => [...b.values()].reduce((n, v) => n + v, 0);
    const most = Math.max(...bins.map(sum));
    const tall = (n) => Math.sqrt(n / most) * (foot - 2);
    bins.forEach((bin, i) => {
      const all = sum(bin);
      let y = foot;
      // The square root keeps small days in sight. Within a day, shares are true.
      for (const [house, n] of [...bin].sort((a, b) => b[1] - a[1])) {
        const part = (tall(all) * n) / all;
        ctx.fillStyle = this.color(houses[house], pal);
        ctx.fillRect(i * 3, y - part, 2.2, part);
        y -= part;
      }
    });
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, foot + 0.5);
    ctx.lineTo(w, foot + 0.5);
    ctx.fillStyle = pal.soft;
    ctx.font = "11px 'Fell'";
    ctx.textAlign = 'left';
    const month = new Date(from * 1000);
    month.setDate(1);
    month.setHours(0, 0, 0, 0);
    let free = 0;
    for (month.setMonth(month.getMonth() + 1); month / 1000 < to; month.setMonth(month.getMonth() + 1)) {
      const x = ((month / 1000 - from) / (to - from)) * w;
      ctx.moveTo(x, foot);
      ctx.lineTo(x, foot + 4);
      const text = month.getMonth() ? month.toLocaleString('en', { month: 'short' }) : String(month.getFullYear());
      if (x < free || x + ctx.measureText(text).width + 4 > w) continue;
      ctx.fillText(text, x + 3, h - 1.5);
      free = x + ctx.measureText(text).width + 12;
    }
    ctx.stroke();
  }

  // Whose land it was at a point of the map, and how much was there.
  under(x, y) {
    const p = this.pictures[0] ?? this.last;
    if (!p || x < 0 || y < 0 || x > WIDE || y > HIGH) return null;
    const id = this.owner[node(x, y)];
    const near = id >= 0 ? id : this.owner[node(x + 5, y)];
    if (near < 0 || !p.counts[near]) return null;
    const land = this.names[near];
    return { type: 'then', name: land.path ? nameOf(land, land.kind) : 'The Crown Lands', path: land.path, lost: land.lost, count: p.counts[near], id: near };
  }
}

// The first of some rising times that is later than one.
function first(times, than) {
  let [low, high] = [0, times.length];
  while (low < high) {
    const mid = (low + high) >> 1;
    if (times[mid] <= than) low = mid + 1;
    else high = mid;
  }
  return low;
}
