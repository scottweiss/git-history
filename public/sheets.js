// Puts the land together on the page. A few hands draw it in the background,
// piece by piece and for exactly as close as one looks, so the page never has
// to wait. Until a piece is ready, what was drawn before is shown in its place.

import { HIGH, WIDE } from './grid.js';
import { Names, ROOMY } from './letters.js';
import { hash } from './noise.js';
import { clamp } from './numbers.js';
import { SQUARE, SQUARES } from './paper.js';
import { PALETTES } from './pen.js';

const HANDS = 3;
const ABOUT = 800; // how many pixels a piece is wide and high
const KEEP = 16e6; // pixels of pictures to keep for later, or more if the window is large
const FADE = 200; // ms until a new piece is all there
const PAUSE = 70; // ms without zooming after which one has stopped
const REST = 30000; // ms without moving until most of the memory is given back
const DOTS = 8e6; // on a screen finer than twice the usual, draw each of its dots only if there are not more than that

// How many dots to draw for each pixel of the page.
export const density = () => Math.min(devicePixelRatio || 1, Math.max(2, Math.sqrt(DOTS / (innerWidth * innerHeight))));

export class Sheets {
  layers = []; // drawings of the land, each for one distance
  hands = new Map(); // those who draw, with their numbers
  idle = []; // those of them who have nothing to do
  hired = 0;
  drawing = new Map(); // what the others are busy with
  grains = {}; // of the paper, for each look, to lay over all of it
  names = new Names();
  signs = { look: 'day', bare: false, made: [], fires: [], lit: [], trunk: '' };
  land = null; // what the land is like: world, labels, marks, roads and prints
  heard = 0;
  edition = null; // the drawings on show all belong to one land and one look
  changed = 0; // when the closeness last changed
  way = 1;
  pull = [0, 0]; // how far the map is dragged from one picture to the next
  at = 0; // when it was last looked at
  turn = 0; // goes up when anything changes that can be seen on the land
  clock = 0;
  jobs = 0;
  rests = false; // whether all is drawn and shown, for now
  slimmed = false; // whether only what can be seen is kept, until somebody moves

  // `onready` is called once there is a map, and `onfail` if there will never be one.
  constructor(canvas, surveyor, { onready, onfail }) {
    Object.assign(this, { canvas, ctx: canvas.getContext('2d', { alpha: false }), surveyor, onready, onfail });
    // Now and then a graphics card forgets all it had.
    canvas.addEventListener('contextrestored', () => {
      this.edition = null;
      this.names = new Names();
      this.grains = {};
      this.dirty = true;
    });
    this.most = clamp((navigator.hardwareConcurrency || 4) - 2, 2, HANDS);
  }

  // The surveyor tells a new hand what the land is like, and it says when it is
  // ready to draw.
  hire() {
    const hand = new Worker('/limner.js', { type: 'module' });
    const { port1, port2 } = new MessageChannel();
    this.hands.set(hand, ++this.hired);
    hand.onmessage = ({ data }) => this.receive(hand, data);
    hand.onerror = (e) => this.lose(hand, e.message);
    this.surveyor.postMessage({ hand: { id: this.hired, port: port1 } }, [port1]);
    hand.postMessage({ port: port2, look: this.signs.look }, [port2]);
  }
  dismiss(hand) {
    hand.terminate();
    this.surveyor.postMessage({ leave: this.hands.get(hand) });
    this.hands.delete(hand);
    this.idle = this.idle.filter((h) => h !== hand);
  }

  // News of the land itself, which the hands get as well.
  hear(news) {
    this.heard = news.told;
    if (news.grain) {
      // It has to be on the graphics card, or it would go there again for every
      // single picture while one zooms.
      const { look, fibers } = news.grain;
      const card = new OffscreenCanvas(fibers.width, fibers.height);
      card.getContext('2d').drawImage(fibers, 0, 0);
      this.grains[look] = this.ctx.createPattern(card, 'repeat');
      this.dirty = true;
      return;
    }
    // A new land is not worth drawing before its roads and colors are known.
    this.land = news.world ? { ...news, turn: this.heard, since: performance.now() } : { ...this.land, ...news };
    if (news.roads) this.land.paths = squares(news.roads);
    // Names may change with the roads, which is no reason to draw all the land again.
    if (news.marks && this.edition?.land === this.land.turn) {
      this.edition.marks = news.marks;
      this.dirty = true;
    }
    this.turn++;
    this.rests = false;
  }
  // What else is to be seen on it.
  dress(signs) {
    this.signs = { ...this.signs, ...signs };
    // The hands make their paper while the land is still being shaped.
    if (!this.hired) while (this.hands.size < this.most) this.hire();
    this.turn++;
    this.dirty = true;
    this.rests = false;
  }

  // ---- What to draw ----

  // A drawing for one distance, cut into pieces from a corner of the window.
  layer(k, view, edition, { width, height, dpr }) {
    const found = this.layers.find((l) => l.edition === edition && Math.abs(l.k / k - 1) < 1e-7);
    if (found) return found;
    const [w, h] = [width, height].map((v) => Math.ceil(v / Math.max(1, Math.round(v / ABOUT))));
    const l = { edition, k, s: k * dpr, x: -Math.round((view.x * k * dpr) / view.k), y: -Math.round((view.y * k * dpr) / view.k), w, h, pieces: new Map() };
    this.layers.push(l);
    return l;
  }

  // The pieces of a drawing that a view shows, the ones around `focus` first.
  pieces(l, view, { width, height, dpr }, focus) {
    const r = (view.k * dpr) / l.s;
    const at = (v, offset, from, size) => ((v - offset * dpr) / r - from) / size;
    const [i0, i1] = [Math.floor(at(0, view.x, l.x, l.w) + 1e-3), Math.ceil(at(width, view.x, l.x, l.w) - 1e-3)];
    const [j0, j1] = [Math.floor(at(0, view.y, l.y, l.h) + 1e-3), Math.ceil(at(height, view.y, l.y, l.h) - 1e-3)];
    const [fx, fy] = [at(focus[0] * dpr, view.x, l.x, l.w) - 0.5, at(focus[1] * dpr, view.y, l.y, l.h) - 0.5];
    const out = [];
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        const key = `${i} ${j}`;
        if (!l.pieces.has(key)) l.pieces.set(key, { l, i, j, picture: null, old: null, born: 0, seen: 0, print: null, turn: -1 });
        out.push([Math.hypot((i - fx) * l.w, (j - fy) * l.h), l.pieces.get(key)]);
      }
    }
    return out.sort((a, b) => a[0] - b[0]).map((o) => o[1]);
  }

  // Changes when a piece would look different if it was drawn again.
  print({ l, i, j }) {
    const { bare, made, fires, lit } = this.signs;
    const { prints, paths } = this.land;
    const [left, top, right, low] = [(l.x + i * l.w) / l.s, (l.y + j * l.h) / l.s, (l.x + (i + 1) * l.w) / l.s, (l.y + (j + 1) * l.h) / l.s];
    const near = (x, y, far) => x > left - far && x < right + far && y > top - far && y < low + far;
    let h = 7;
    const add = (v) => (h = Math.imul(h ^ v, 16777619));
    if (l.k / l.edition.fit < ROOMY + 0.1 || (left < 1000 && top < 210)) add(bare ? 1 : 2);
    if (left < 1000 && top < 210) for (const row of made) for (const c of row) add(c.charCodeAt(0));
    // As far as fire and lamps can be seen.
    let sum = 0;
    for (const f of fires) if (near(f.x, f.y, 70)) sum += hash(f.path);
    for (const t of lit) if (near(t.x, t.y, 30)) sum += 3 * hash(t.path);
    add(sum);
    const from = (v) => clamp(Math.floor((v - 30) / SQUARE), 0, SQUARES[0] - 1);
    const to = (v, many) => clamp(Math.floor((v + 30) / SQUARE), 0, many - 1);
    for (let b = from(top); b <= to(low, SQUARES[1]); b++) {
      for (let a = from(left); a <= to(right, SQUARES[0]); a++) {
        const at = b * SQUARES[0] + a;
        if (prints?.[at]) add(prints[at]);
        if (paths?.has(at)) add(paths.get(at));
      }
    }
    return h || 1;
  }

  // Whether all that a view shows has been drawn for this distance.
  full(view, size, k = view.k) {
    const l = this.layers.find((o) => o.edition === this.edition && Math.abs(o.k / k - 1) < 1e-7);
    return Boolean(l) && this.pieces(l, view, size, [0, 0]).every((p) => p.print !== null);
  }
  // Whether what is shown is all that it should be.
  ready(view) {
    return Boolean(this.shown) && this.shown === this.edition && this.shown.look === this.signs.look && this.full(view, this.size);
  }

  // What is worth drawing now, the most urgent first.
  *wanted(view, goal, size, focus) {
    const { edition } = this;
    const fit = edition.fit;
    const whole = { k: fit, x: (size.width / size.dpr - WIDE * fit) / 2, y: (size.height / size.dpr - HIGH * fit) / 2 };
    const zooming = !goal && performance.now() - this.changed < PAUSE;
    const middle = [size.width / size.dpr / 2, size.height / size.dpr / 2];
    // What one sees on the way there from further off.
    const around = (v, from = 0) => {
      const k = v.k / 2.6;
      if (k < fit * 1.3 || k < from) return [];
      const wide = { k, x: middle[0] - (middle[0] - v.x) / 2.6, y: middle[1] - (middle[1] - v.y) / 2.6 };
      return this.pieces(this.layer(k, wide, edition, size), wide, size, middle);
    };
    if (goal) {
      yield* this.pieces(this.layer(goal.k, goal, edition, size), goal, size, middle);
      yield* around(goal, view.k);
    } else if (zooming) {
      // On the way something in between will do, a bit ahead of where one is.
      const [least, most, lean] = this.way > 0 ? [0.95, 1.75, 1.4] : [0.62, 1.3, 0.8];
      const good = this.layers.filter((l) => l.edition === edition && l.k > view.k * least && l.k < view.k * most).sort((a, b) => b.pieces.size - a.pieces.size)[0];
      const l = good ?? this.layer(clamp(view.k * lean, fit, 1e9), view, edition, size);
      yield* this.pieces(l, view, size, focus);
    } else yield* this.pieces(this.layer(view.k, view, edition, size), view, size, focus);
    yield* this.pieces(this.layer(fit, whole, edition, size), whole, size, focus);
    if (zooming || goal || this.slimmed) return;
    // What comes into view next, and what one sees when one steps back.
    const [x, y] = this.pull.map((v) => clamp(15 * v, -600, 600));
    if (Math.hypot(x, y) > 15) yield* this.pieces(this.layer(view.k, view, edition, size), { k: view.k, x: view.x + x, y: view.y + y }, size, focus);
    yield* around(view);
  }

  feed(...asked) {
    this.asked = asked;
    const [view, goal, size, focus] = asked;
    const { signs, heard, edition, land } = this;
    if (!edition || (!(land.paths && land.prints) && performance.now() - land.since < 2500)) return;
    const most = this.slimmed ? 1 : this.most;
    for (const p of this.wanted(view, goal, size, focus)) {
      p.seen = this.clock;
      if (p.job || (!this.idle.length && this.hands.size >= most)) continue;
      if (p.turn !== this.turn) [p.turn, p.next] = [this.turn, this.print(p)];
      if (p.print === p.next) continue;
      if (!this.idle.length) {
        this.hire();
        continue;
      }
      const { l, i, j } = p;
      p.job = p.next;
      p.hand = this.idle.pop();
      this.drawing.set(++this.jobs, p);
      p.hand.postMessage({
        id: this.jobs, heard, k: l.k, x: -(l.x + i * l.w), y: -(l.y + j * l.h), width: l.w, height: l.h, dpr: size.dpr, fit: edition.fit, look: edition.look,
        bare: signs.bare, made: signs.made, fires: new Set(signs.fires.map((f) => f.path)), lit: new Set(signs.lit.map((t) => t.path)),
      });
    }
  }

  receive(hand, { id, picture, trouble }) {
    if (this.slimmed && this.hands.size > 1) this.dismiss(hand);
    else this.idle.push(hand);
    const p = this.drawing.get(id);
    if (!p) return this.asked && this.feed(...this.asked); // it is only ready
    this.drawing.delete(id);
    if (trouble) console.error(trouble);
    // One that failed is not tried again until something about it changes.
    p.print = p.job;
    p.job = null;
    if (picture) {
      if (this.layers.includes(p.l)) {
        p.old?.close();
        [p.old, p.picture, p.born] = [p.picture, picture, performance.now()];
      } else picture.close();
    }
    this.dirty = true;
    if (this.asked) this.feed(...this.asked);
  }

  // The others take over the work of a hand that cannot be had.
  lose(hand, why = 'a file could not be loaded') {
    console.error(`One of those who draw the land is lost: ${why}`);
    this.most--;
    this.hands.delete(hand);
    this.idle = this.idle.filter((h) => h !== hand);
    for (const [id, p] of this.drawing) {
      if (p.hand !== hand) continue;
      this.drawing.delete(id);
      p.job = null;
    }
    if (!this.most) this.onfail();
    else if (this.asked) this.feed(...this.asked);
  }

  // Lets go of the pictures that were not needed for the longest time.
  tidy() {
    const now = performance.now();
    const keep = Math.max(KEEP, 4 * this.canvas.width * this.canvas.height);
    const all = [];
    let sum = 0;
    for (const l of this.layers) {
      const past = ![this.edition, this.shown, this.before].includes(l.edition);
      for (const [key, p] of l.pieces) {
        if (p.old && now - p.born > FADE) {
          p.old.close();
          p.old = null;
        }
        if (p.picture) sum += l.w * l.h * (p.old ? 2 : 1);
        if (!p.job && (past || p.print === null || p.seen < this.clock - 2)) all.push([past || !p.picture ? -1 : p.seen, l, key, p]);
      }
    }
    for (const [seen, l, key, p] of all.sort((a, b) => a[0] - b[0])) {
      if (seen >= 0 && sum < keep) break;
      if (p.picture) sum -= l.w * l.h * (p.old ? 2 : 1);
      p.picture?.close();
      p.old?.close();
      l.pieces.delete(key);
    }
    this.layers = this.layers.filter((l) => l.pieces.size);
  }

  // One hand is enough for all the news while nobody moves, and so is what can be seen.
  slim() {
    this.slimmed = true;
    for (const hand of this.idle.slice(1)) this.dismiss(hand);
    this.most = Math.max(this.most, 2); // some may only have been out of reach
    for (const l of this.layers) {
      const near = Math.abs(l.k / this.last.k - 1) < 1e-7 ? this.pieces(l, this.last, this.size, [0, 0]) : [];
      for (const [key, p] of l.pieces) {
        if (p.job || l.k === l.edition.fit || near.includes(p)) continue;
        p.picture?.close();
        p.old?.close();
        l.pieces.delete(key);
      }
    }
  }

  // ---- What to show ----

  // Draws the land as it looks from here. The answer is whether anything is
  // still on its way.
  show(view, { goal = null, focus = [innerWidth / 2, innerHeight / 2], fit, dt = 0, still = false }) {
    const { canvas, land, signs } = this;
    if (!land || !this.most) return false;
    const dpr = density();
    const size = (this.size = { width: Math.round(innerWidth * dpr), height: Math.round(innerHeight * dpr), dpr });
    if (canvas.width !== size.width || canvas.height !== size.height) {
      Object.assign(canvas, { width: size.width, height: size.height });
      this.dirty = true;
    }
    const now = performance.now();
    this.clock++;
    const { last } = this;
    // After a while away, for the replay say, one is somewhere else at once.
    if (last && now - this.at < 300 && Math.abs(view.k / last.k - 1) > 1e-7) [this.changed, this.way] = [now, view.k > last.k ? 1 : -1];
    this.at = now;
    const moved = !last || last.k !== view.k || last.x !== view.x || last.y !== view.y;
    if (moved) this.slimmed = false;
    this.pull = last?.k === view.k ? ['x', 'y'].map((a, i) => 0.7 * this.pull[i] + 0.3 * (view[a] - last[a])) : [0, 0];
    if (this.rests && !moved && !this.dirty && this.fit === fit) return false;
    this.last = { ...view };
    // While the window is being resized, what there is has to do.
    if (this.fit !== fit) [this.fit, this.sized] = [fit, now];
    const settled = !this.edition || now - this.sized > 150;

    const e = this.edition;
    if (settled && (!e || e.look !== signs.look || e.fit !== fit || e.dpr !== dpr || e.land !== land.turn)) {
      this.edition = { look: signs.look, fit, dpr, land: land.turn, marks: land.marks };
    }
    if (settled) this.feed(view, goal, size, focus);

    // A new edition is shown once all of it is there. For the first one it is
    // enough to see it from afar.
    if (this.shown !== this.edition && (this.full(view, size) || (!this.shown && this.full(view, size, fit)))) {
      for (const l of this.layers) if (l.edition === this.edition) for (const p of l.pieces.values()) p.born = this.shown ? now : 0;
      const first = !this.shown;
      [this.before, this.until, this.shown] = [this.shown, now + 2 * FADE, this.edition];
      this.dirty = true;
      if (first) this.onready();
    }
    if (this.before && now > this.until) this.before = null;
    // It takes a while, and nobody misses it on the first map, seen from afar.
    if (this.shown && !(this.edition.look in this.grains)) {
      this.grains[this.edition.look] = null;
      this.surveyor.postMessage({ grain: this.edition.look });
    }

    const waiting = this.hands.size > this.idle.length || !settled || now - this.changed < PAUSE + 50 || this.shown !== this.edition || Boolean(this.before);
    this.rests = !waiting;
    if (moved || this.shown !== this.edition) this.nap = clearTimeout(this.nap);
    this.nap ??= setTimeout(() => this.slim(), REST);
    if (!this.shown || !(moved || this.dirty || this.fading)) return waiting;
    this.dirty = false;
    this.fading = this.paint(view, size, now, still ? 0 : FADE);
    if (!signs.bare) {
      const { look, marks } = this.shown;
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      const busy = this.names.show(this.ctx, marks, {
        view, fit: this.shown.fit, width: innerWidth, height: innerHeight, dpr, look, pal: PALETTES[look], trunk: signs.trunk, dt: still ? Infinity : dt, zooming: now - this.changed < PAUSE,
      });
      this.fading ||= busy;
    }
    this.tidy();
    this.rests &&= !this.fading;
    return waiting || this.fading;
  }

  paint(view, size, now, fade) {
    const { ctx, shown } = this;
    const { width, height, dpr } = size;
    const [x, y, s] = [Math.round(view.x * dpr), Math.round(view.y * dpr), view.k * dpr];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTES[shown.look].sheet;
    ctx.fillRect(0, 0, width, height);

    // From the sharpest down, until nothing below could be seen.
    const far = (l) => (l.edition === shown ? 0 : 100) + (s > l.s ? Math.log2(s / l.s) : 0.6 * Math.log2(l.s / s));
    const stack = [];
    let fading = false;
    for (const l of this.layers.filter((l) => l.edition === shown || l.edition === this.before).sort((a, b) => far(a) - far(b))) {
      const r = s / l.s;
      // What is much finer than the screen would only glitter.
      const thin = clamp((Math.log2(r) + 2.5) / 1.1, 0, 1);
      if (!thin) continue;
      let all = thin === 1;
      const at = (offset, from, n, wide) => offset + Math.round((from + n * wide) * r);
      const list = [];
      const [i0, i1] = [Math.floor((-x / r - l.x) / l.w), Math.ceil(((width - x) / r - l.x) / l.w)];
      const [j0, j1] = [Math.floor((-y / r - l.y) / l.h), Math.ceil(((height - y) / r - l.y) / l.h)];
      for (let j = j0; j < j1; j++) {
        for (let i = i0; i < i1; i++) {
          const [x0, y0, x1, y1] = [at(x, l.x, i, l.w), at(y, l.y, j, l.h), at(x, l.x, i + 1, l.w), at(y, l.y, j + 1, l.h)];
          if (x1 <= 0 || y1 <= 0 || x0 >= width || y0 >= height) continue;
          const p = l.pieces.get(`${i} ${j}`);
          if (!p?.picture) {
            all = false;
            continue;
          }
          p.seen = this.clock;
          const much = fade ? clamp((now - p.born) / fade, 0, 1) : 1;
          if (much < 1) fading = true;
          if (much < 1 && !p.old) all = false;
          list.push([p, much, thin, x0, y0, x1 - x0, y1 - y0]);
        }
      }
      stack.push(list);
      if (all) break;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low';
    for (const list of stack.reverse()) {
      for (const [p, much, thin, ...box] of list) {
        if (p.old && much < 1) {
          ctx.globalAlpha = thin;
          ctx.drawImage(p.old, ...box);
        }
        ctx.globalAlpha = much * much * (3 - 2 * much) * thin;
        ctx.drawImage(p.picture, ...box);
      }
    }
    ctx.globalAlpha = 1;

    // The grain of the paper lies over all of it, and is as fine at any distance.
    const grain = this.grains[shown.look];
    const zoom = view.k / shown.fit;
    const much = clamp((zoom - 1.05) / 1.6, 0, 1);
    if (grain && much > 0) {
      const part = ((Math.log2(zoom) % 1) + 1) % 1;
      for (const [scale, alpha] of [[2 ** part, 1 - part], [2 ** (part - 1), part]]) {
        if (alpha < 0.02) continue;
        grain.setTransform(new DOMMatrix([scale, 0, 0, scale, x, y]));
        ctx.globalAlpha = much * Math.sqrt(alpha);
        ctx.fillStyle = grain;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.globalAlpha = 1;
    }
    return fading;
  }
}

// Which squares of the map each road goes through, to know what to draw again
// when one of them changes.
function squares(roads) {
  const out = new Map();
  for (const r of roads) {
    for (const { sea, line, worn } of r.parts ?? []) {
      for (let i = 0; i < line.length; i += 2) {
        const at = clamp(Math.floor(line[i + 1] / SQUARE), 0, SQUARES[1] - 1) * SQUARES[0] + clamp(Math.floor(line[i] / SQUARE), 0, SQUARES[0] - 1);
        out.set(at, Math.imul((out.get(at) ?? 5) ^ (Math.round(line[i] * 8) + Math.round(line[i + 1] * 8) * 65536 + Math.round(worn * 20) * 7 + (sea ? 1 : 0)), 16777619));
      }
    }
  }
  return out;
}
