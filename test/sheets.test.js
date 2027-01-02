import assert from 'node:assert/strict';
import { test } from 'node:test';
import { survey } from '../src/survey.js';
import { everything, files } from './helpers.js';

const [WIDTH, HEIGHT] = [1600, 1000];
const nothing = () => new Proxy(function () {}, { get: (_, name) => (name === 'measureText' ? (t) => ({ width: t.length * 45 }) : nothing()), set: () => true, apply: () => nothing() });
const hands = [];
// Time only goes on when a test says so.
let clock = 1000;
performance.now = () => clock;
let naps = [];
globalThis.setTimeout = (run, ms) => {
  const nap = { run, at: clock + ms };
  naps.push(nap);
  return nap;
};
globalThis.clearTimeout = (nap) => {
  naps = naps.filter((n) => n !== nap);
};
function wait(ms) {
  clock += ms;
  const due = naps.filter((n) => n.at <= clock);
  naps = naps.filter((n) => n.at > clock);
  for (const n of due) n.run();
}
Object.assign(globalThis, {
  innerWidth: WIDTH, innerHeight: HEIGHT, devicePixelRatio: 1,
  OffscreenCanvas: class { getContext = nothing; transferToImageBitmap = () => ({ width: 1, height: 1, close() {} }); },
  DOMMatrix: class {},
  Worker: class {
    jobs = [];
    constructor() {
      hands.push(this);
    }
    postMessage(job) {
      if (job.id) this.jobs.push(job);
      else this.onmessage({ data: { ready: true } });
    }
    terminate() {
      hands.splice(hands.indexOf(this), 1);
    }
  },
});

const { CLOSEST, Names, ROOMY, covered, cutting, place, stepAt, write } = await import('../public/letters.js');
const { measured } = await import('../public/grid.js');
const { vent, visible } = await import('../public/heights.js');
const { letter } = await import('../public/names.js');
const { SQUARE, SQUARES, prints, soak } = await import('../public/paper.js');
const { Sheets, density } = await import('../public/sheets.js');
const { castle, covers, crowded, shape } = await import('../public/standing.js');
const { build } = await import('../public/world.js');

function chart(files) {
  const world = build({ name: 'Test', provinces: survey(files, null, 'Test').provinces });
  return [world, letter(nothing(), world)];
}
const [world, labels] = chart(everything());
const fit = 0.8;
const whole = { k: fit, x: 0, y: 0 };
const at = (x, y, zoom) => ({ k: fit * zoom, x: WIDTH / 2 - x * fit * zoom, y: HEIGHT / 2 - y * fit * zoom });

let told = 0;
const tell = (land, news) => land.hear({ ...news, told: ++told });
function open(more) {
  const canvas = { getContext: nothing, addEventListener() {}, ...more };
  hands.length = naps.length = told = 0;
  const [opened, asked, failed] = [[], [], []];
  const land = new Sheets(canvas, { postMessage: (m) => asked.push(m) }, { onready: () => opened.push(1), onfail: () => failed.push(1) });
  land.dress({ look: 'day' });
  tell(land, { world, labels, marks: [] });
  tell(land, { roads: [] });
  tell(land, { prints: new Uint32Array(SQUARES[0] * SQUARES[1]) });
  return { land, opened, asked, failed };
}
const picture = () => ({ open: true, close() { this.open = false; } });
// Lets all the hands work until there is nothing left to do. The answer is all
// that was drawn. Where `fails` says so, nothing comes of it.
function settle(land, view, fails = () => false) {
  const done = [];
  for (let n = 0; n < 400; n++) {
    const busy = land.show(view, { fit });
    for (const hand of hands) for (const job of hand.jobs.splice(0)) {
      done.push(job);
      hand.onmessage({ data: { id: job.id, ...(fails(job) ? { trouble: 'no ink' } : { picture: picture() }) } });
    }
    if (!busy) return done;
    clock += 16;
  }
  throw new Error('It never comes to rest');
}
// The part of the map a piece shows, and whether a spot is in it.
const part = (j) => ({ left: -j.x / j.k, top: -j.y / j.k, right: (j.width - j.x) / j.k, low: (j.height - j.y) / j.k });
const holds = (p, x, y) => x >= p.left - 1e-6 && x <= p.right + 1e-6 && y >= p.top - 1e-6 && y <= p.low + 1e-6;

test('the land is drawn for exactly as close as one looks', () => {
  const { land, opened } = open();
  settle(land, whole);
  assert.equal(opened.length, 1);
  for (const zoom of [2.3, 14, 40]) {
    const view = at(900, 600, zoom);
    const sharp = settle(land, view).filter((j) => Math.abs(j.k / view.k - 1) < 1e-6);
    for (const x of [1, 799, 1599]) for (const y of [1, 499, 999]) {
      assert.ok(sharp.some((j) => holds(part(j), (x - view.x) / view.k, (y - view.y) / view.k)), `${x}, ${y} is not sharp at ${zoom}x`);
    }
    assert.deepEqual(settle(land, view), []);
  }
});

test('only what changed is drawn again', () => {
  const { land } = open();
  const view = at(900, 600, 5);
  settle(land, view);
  tell(land, { prints: new Uint32Array(SQUARES[0] * SQUARES[1]) });
  assert.deepEqual(settle(land, view), [], 'nothing changed');
  const changed = new Uint32Array(SQUARES[0] * SQUARES[1]);
  changed[24 * SQUARES[0] + 36] = 7;
  tell(land, { prints: changed });
  const jobs = settle(land, view);
  assert.ok(jobs.length > 0);
  for (const j of jobs) {
    const p = part(j);
    assert.ok(p.left < 37 * SQUARE + 30 && p.right > 36 * SQUARE - 30 && p.top < 25 * SQUARE + 30 && p.low > 24 * SQUARE - 30, 'this piece has not changed');
  }
});

test('a spot that cannot be drawn does not hold up the rest', (t) => {
  t.mock.method(console, 'error', () => {});
  const { land, opened } = open();
  const bad = (j) => holds(part(j), 900, 600);
  assert.equal(settle(land, whole, bad).filter(bad).length, 1);
  assert.equal(opened.length, 1);
  // Up close it lies in several drawings, each of which is tried only once.
  const view = at(900, 600, 5);
  assert.ok(settle(land, view, bad).filter(bad).length < 6);
  assert.deepEqual(settle(land, view, bad), []);
});

test('the others do the work of a hand that is lost', (t) => {
  t.mock.method(console, 'error', () => {});
  const { land, opened, failed } = open();
  const lose = (hand) => hands.splice(hands.indexOf(hand), 1)[0].onerror({});
  land.show(whole, { fit });
  lose(hands.find((h) => h.jobs.length));
  settle(land, whole);
  assert.equal(opened.length, 1);
  while (hands.length) lose(hands[0]);
  assert.equal(failed.length, 1);
  assert.equal(land.show(at(900, 600, 3), { fit }), false, 'it waits for nobody');
});

test('there is a map even for someone who never stops zooming', () => {
  const { land, opened } = open();
  for (let zoom = 1.2; zoom < 9 && !opened.length; zoom *= 1.02, clock += 16) {
    land.show(at(900, 600, zoom), { fit });
    for (const hand of hands) for (const job of hand.jobs.splice(0)) hand.onmessage({ data: { id: job.id, picture: picture() } });
  }
  assert.equal(opened.length, 1);
});

test('a land waits for its roads and colors, but not for ever', () => {
  const { land } = open();
  tell(land, { world, labels, marks: [] });
  land.show(whole, { fit });
  assert.ok(hands.every((h) => !h.jobs.length));
  clock += 3000;
  land.show(whole, { fit });
  assert.ok(hands.some((h) => h.jobs.length));
});

test('names that come with the roads take the place of the others', () => {
  const { land } = open();
  settle(land, whole);
  const marks = [];
  tell(land, { roads: [], marks });
  assert.deepEqual(settle(land, whole), []);
  assert.equal(land.shown.marks, marks);
});

test('a new look shows everywhere at once', () => {
  const { land, asked } = open();
  const view = at(900, 600, 5);
  settle(land, view);
  land.dress({ look: 'moon' });
  land.show(view, { fit });
  assert.equal(land.shown.look, 'day');
  assert.deepEqual(asked.at(-1), { grain: 'moon' });
  while (land.shown.look === 'day') {
    clock += 16;
    land.show(view, { fit });
    for (const hand of hands) for (const job of hand.jobs.splice(0)) hand.onmessage({ data: { id: job.id, picture: picture() } });
  }
  const born = land.layers.filter((l) => l.edition === land.shown).flatMap((l) => [...l.pieces.values()].filter((p) => p.picture).map((p) => p.born));
  assert.ok(born.length > 4 && born.every((b) => b === clock));
});

// What is drawn again for a view, for exactly as close as it is, after a change.
function again(land, view, change) {
  settle(land, view);
  change();
  const jobs = settle(land, view);
  assert.ok(jobs.every((j) => j.heard === land.heard), 'a hand has to know which news to wait for');
  return jobs.filter((j) => Math.abs(j.k / view.k - 1) < 1e-6);
}

test('whatever changes on the land is drawn again', () => {
  const { land } = open();
  const [x, y] = [1040, 600];
  const [near, away] = [at(900, 600, 5), at(300, 300, 5)];
  const spot = { path: 'app/a.js', x, y };
  const changes = [
    ['a fire', near, () => land.dress({ fires: [spot] })],
    ['a lamp', near, () => land.dress({ lit: [spot] })],
    ['a road', near, () => tell(land, { roads: [{ worn: 0.5, parts: [{ line: [x, y, x + 4, y] }] }] })],
    ['the room for names', whole, () => land.dress({ bare: true })],
    ['the light', away, () => land.dress({ look: 'moon' })],
    ['the land', away, () => {
      tell(land, { world, labels, marks: [] });
      tell(land, { roads: [], prints: new Uint32Array(SQUARES[0] * SQUARES[1]) });
    }],
  ];
  for (const [what, view, change] of changes) {
    const [a, b] = view === near ? [x, y] : [(WIDTH / 2 - view.x) / view.k, (HEIGHT / 2 - view.y) / view.k];
    assert.ok(again(land, view, change).some((j) => holds(part(j), a, b)), `${what} is not drawn`);
  }
  land.dress({ bare: false });
  assert.ok(again(land, whole, () => land.dress({ made: ['today'] })).some((j) => holds(part(j), 70, 170)), 'the date is not drawn');
});

test('where a flight leads is drawn before one is there', () => {
  const { land } = open();
  const goal = at(900, 600, 14);
  land.show(whole, { fit, goal });
  assert.equal(hands.flatMap((h) => h.jobs).find((j) => j.id === 1).k, goal.k);
});

test('pictures are kept for a while, but not for ever', () => {
  const { land } = open({ width: WIDTH, height: HEIGHT });
  const sum = () => land.layers.reduce((n, l) => n + l.w * l.h * [...l.pieces.values()].filter((p) => p.picture).length, 0);
  const view = at(700, 600, 6);
  settle(land, view);
  settle(land, at(1400, 600, 6));
  assert.ok(!settle(land, view).some((j) => j.k === view.k && holds(part(j), 700, 600)), 'what was just seen is drawn again');
  for (let n = 0; n < 10; n++) settle(land, at(300 + n * 120, 600, 3 + n));
  assert.ok(sum() < 40e6, `${sum()} pixels are kept`);
});

test('after a while of peace most of the memory is given back', () => {
  const { land, asked } = open();
  const pixels = () => land.layers.reduce((n, l) => n + l.w * l.h * [...l.pieces.values()].filter((p) => p.picture).length, 0);
  settle(land, whole);
  const view = at(700, 600, 6);
  settle(land, view);
  const [many, held] = [hands.length, pixels()];
  // News that changes nothing does not keep it awake.
  wait(20000);
  land.dress({ look: 'day' });
  settle(land, view);
  wait(20000);
  assert.equal(hands.length, 1);
  assert.ok(pixels() < held && pixels() < 2.5 * WIDTH * HEIGHT, `${pixels()} pixels are kept`);
  assert.ok(land.ready(view), 'what one sees is gone');
  assert.ok(land.full(whole, land.size), 'the whole map is gone');
  const gone = asked.filter((m) => m.leave).map((m) => m.leave);
  assert.equal(new Set(gone).size, many - 1, 'the surveyor still tells those who left');
  // Later news does not wake them for what nobody sees, and one of them is enough for
  // what there is to see.
  land.dress({ look: 'day' });
  assert.deepEqual(settle(land, view), []);
  land.dress({ fires: [{ path: 'app/a.js', x: 700, y: 600 }] });
  assert.ok(settle(land, view).some((j) => j.k === view.k && holds(part(j), 700, 600)));
  assert.equal(hands.length, 1);
  // They come back as soon as there is something to do.
  const jobs = settle(land, at(1500, 700, 9));
  assert.equal(hands.length, many);
  assert.ok(jobs.length > 3 && land.ready(at(1500, 700, 9)));
});

test('the memory is given back in the middle of all the news, too', () => {
  const { land } = open();
  const view = at(700, 600, 6);
  settle(land, view);
  assert.ok(hands.length > 1);
  const news = (i) => land.dress({ fires: i % 2 ? [] : [{ path: 'app/a.js', x: 700, y: 600 }] });
  for (let i = 0; i < 5; i++) {
    wait(5000);
    news(i);
    assert.ok(settle(land, view).length);
  }
  // Somebody is at work when it is time to go home. The work gets done, and then one is left.
  news(5);
  land.show(view, { fit });
  const many = hands.length;
  assert.ok(many > 1 && hands.some((h) => h.jobs.length));
  wait(6000);
  settle(land, view);
  assert.equal(hands.length, 1);
  for (let i = 6; i < 9; i++) {
    news(i);
    assert.ok(settle(land, view).length && land.ready(view));
  }
  assert.equal(hands.length, 1);
  // For whoever keeps moving all of them stay.
  for (let i = 0; i < 9; i++) {
    settle(land, at(1500 - 20 * i, 700, 9));
    wait(5000);
    assert.equal(hands.length, many);
  }
  wait(26000);
  assert.equal(hands.length, 1);
});

test('the map comes back when the graphics card forgets it', () => {
  const on = {};
  const { land, asked } = open({ addEventListener: (what, run) => (on[what] = run) });
  settle(land, whole);
  const { names } = land;
  let painted = 0;
  const paint = land.paint;
  land.paint = (...args) => ++painted && paint.apply(land, args);
  land.show(whole, { fit });
  assert.equal(painted, 0);
  asked.length = 0;
  on.contextrestored();
  land.show(whole, { fit });
  assert.ok(settle(land, whole).length, 'the pictures are not drawn again');
  assert.notEqual(land.names, names);
  assert.deepEqual(asked, [{ grain: 'day' }]);
  painted = 0;
  tell(land, { grain: { look: 'day', fibers: {} } });
  land.show(whole, { fit });
  assert.equal(painted, 1);
  // Somebody may be drawing at that moment.
  const view = at(900, 600, 9);
  land.show(view, { fit });
  const hand = hands.find((h) => h.jobs.length);
  on.contextrestored();
  for (const job of hand.jobs.splice(0)) hand.onmessage({ data: { id: job.id, picture: picture() } });
  settle(land, view);
  assert.ok(land.ready(view));
});

test('every dot of the screen is drawn, unless there are too many of them', (t) => {
  t.after(() => Object.assign(globalThis, { innerWidth: WIDTH, innerHeight: HEIGHT, devicePixelRatio: 1 }));
  const dots = ([ratio, innerWidth, innerHeight]) => {
    Object.assign(globalThis, { innerWidth, innerHeight, devicePixelRatio: ratio });
    return density();
  };
  assert.deepEqual([[1, 1600, 1000], [2, 1600, 1000], [2.2, 1600, 1000], [3, 390, 844], [2, 3840, 2160]].map(dots), [1, 2, 2.2, 3, 2]);
  assert.ok(dots([3, 1600, 1000]) < 2.3);
});

test('what comes into view next is drawn while one drags the map', () => {
  const { land } = open();
  const view = at(900, 600, 14);
  settle(land, view);
  assert.ok(!settle(land, view).length);
  const before = land.jobs;
  let x = view.x;
  for (let n = 0; n < 6; n++) land.show({ ...view, x: (x -= 20) }, { fit });
  const jobs = hands.flatMap((h) => h.jobs).filter((j) => j.id > before && j.k === view.k);
  assert.ok(jobs.length && jobs.every((j) => part(j).right > (WIDTH - x) / view.k), 'nothing is drawn on the side one drags to');
});

test('names that can be read stay as one comes closer', () => {
  // Rivers run elsewhere on each of them, and other names are in the way.
  for (const more of [0, 90, 300, 700]) {
    const [world, labels] = chart([...everything(), ...files(more, 'lib/things')]);
    const marks = place(nothing(), world, labels);
    const seen = (step) => marks.filter((m) => (m.steps >>> step) & 1);
    for (const m of marks) for (let step = 1; step <= stepAt(CLOSEST); step++) {
      assert.ok(!((m.steps >>> (step - 1)) & 1) || (m.steps >>> step) & 1, `${m.text} goes away`);
    }
    assert.ok(seen(stepAt(CLOSEST)).length > seen(10).length && seen(10).length > seen(0).length && seen(0).length > 0);
    const hidden = new Set([...crowded(world)].map((f) => `${f.x} ${f.y + 1.4}`));
    assert.ok(hidden.size > 0 && marks.every((m) => m.kind !== 'file' || !hidden.has(`${m.x} ${m.y}`)), 'it names what is not there');
    // The replay asks for one distance alone.
    for (const step of [6, 13]) assert.deepEqual(place(nothing(), world, labels, { only: step }).map((m) => m.text), seen(step).map((m) => m.text));
  }
});

// A pen that follows where it is put, and calls `written` for all it writes.
function follower(written) {
  let at = { x: 0, y: 0, turn: 0 };
  const saved = [];
  return {
    font: '', save: () => saved.push({ ...at }), restore: () => (at = saved.pop()), clean: () => (at = { x: 0, y: 0, turn: 0 }),
    translate(x, y) {
      at.x += Math.cos(at.turn) * x - Math.sin(at.turn) * y;
      at.y += Math.sin(at.turn) * x + Math.cos(at.turn) * y;
    },
    rotate: (by) => (at.turn += by),
    scale() {}, // all of it is measured in dots of the page
    measureText: (text) => ({ width: text.length * 45 }),
    strokeText() {},
    fillText(text, x, y) {
      const size = parseFloat(this.font);
      const [cos, sin] = [Math.cos(at.turn), Math.sin(at.turn)];
      const side = (text.length * 0.45 * size) / 2;
      for (const u of [x - side, x + side]) for (const v of [y - size * 0.4, y + size * 0.4]) written(text, at.x + cos * u - sin * v, at.y + sin * u + cos * v);
    },
  };
}

// All that is written with a pen, letter by letter along a river: the text, and its left,
// top, right and low.
function boxed(draw) {
  const out = [];
  let corners = [];
  draw(follower((text, a, b) => {
    corners.push([a, b]);
    if (corners.length < 4) return;
    const [xs, ys] = [0, 1].map((i) => corners.map((c) => c[i]));
    corners = [];
    out.push([text, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
  }));
  return out;
}

// All that is written around a spot, and where on the map.
const how = (view) => ({ view, fit, width: WIDTH, height: HEIGHT, pal: {}, trunk: 'main' });
function words(marks, { x, y }, zoom) {
  const view = at(x, y, zoom);
  return boxed((ctx) => write(ctx, marks, how(view))).map(([text, ...b]) => [text, ...b.map((v, i) => (v - [view.x, view.y][i % 2]) / view.k)]);
}

test('no name is cut off at the edge of its picture', () => {
  const marks = place(nothing(), world, labels);
  let many = 0;
  for (const zoom of [1, 3, 9, 20, CLOSEST]) {
    const step = stepAt(zoom);
    const river = marks.filter((m) => m.kind === 'river' && (m.steps >>> step) & 1);
    for (const { x, y } of [world.capital, ...river, world.towns[0]]) {
      const names = new Names();
      names.ctx = follower((text, a, b) => {
        many++;
        assert.ok(a >= 0 && b >= 0 && a <= names.desk.width && b <= names.desk.height, `${text} is cut off at ${zoom}x`);
      });
      const start = names.picture;
      names.picture = (...about) => {
        names.ctx.clean();
        return start.apply(names, about);
      };
      names.show(nothing(), marks, { view: at(x, y, zoom), fit, width: WIDTH, height: HEIGHT, dpr: 2, look: 'day', pal: {}, trunk: 'release/2026.12' });
    }
  }
  assert.ok(many > 1000);
});

test('no name runs into another one, not even where they are larger in a small window', () => {
  const great = new Set(['realm', 'sea']);
  const many = [];
  for (const scale of [1, 1.6]) {
    const marks = place(nothing(), world, labels, { scale }).filter((m) => !great.has(m.kind));
    let [found, tall] = [0, 0];
    for (const spot of [world.capital, ...world.towns.slice(0, 3)]) for (const zoom of [1.5, 2.9, 5, 9, 16, 28, CLOSEST]) {
      // Letter by letter a river goes around bends, and so do the boxes of its letters.
      const boxes = words(marks.filter((m) => m.kind !== 'river'), spot, zoom);
      const dot = 1 / (fit * zoom);
      boxes.forEach(([text, left, top, right, low], i) => {
        const other = boxes.slice(i + 1).find((b) => left < b[3] - dot && b[1] < right - dot && top < b[4] - dot && b[2] < low - dot);
        // The rows of a great name belong together.
        const rows = other && marks.some((m) => m.rows?.includes(text) && m.rows.includes(other[0]));
        assert.ok(!other || rows, `${text} and ${other?.[0]} are written into each other at ${zoom}x`);
        if (world.towns.some((t) => t.name === text)) tall = Math.max(tall, (low - top) / dot);
      });
      found += boxes.length;
    }
    many.push([found, tall]);
  }
  const [[all, high], [fewer, higher]] = many;
  assert.ok(fewer > 120 && fewer < all, `${fewer} large ones, and ${all} small ones`);
  assert.ok(Math.abs(higher / high - 1.6) < 0.01, `${higher} instead of ${high}`);
});

const touches = ([left, top, right, low], [a, b, c, d]) => left < c && right > a && top < d && low > b;

test('nothing is written across the castle', () => {
  const [world, labels] = chart([...everything(), ...files(60, 'docs')].map((f, i) => ({ ...f, path: i % 9 ? f.path : f.path.split('/').at(-1) })));
  const marks = place(nothing(), world, labels).filter((m) => m.kind !== 'realm');
  let close = 0;
  for (let zoom = 1; zoom <= CLOSEST; zoom *= 1.25) for (const [text, ...box] of words(marks, world.capital, zoom)) {
    assert.ok(!castle(world.capital).some((b) => touches(box, b)), `${text} is written across the castle at ${zoom.toFixed(1)}x`);
    if (Math.hypot(box[0] - world.capital.x, box[1] - world.capital.y) < 45) close++;
  }
  assert.ok(close > 20, `there is little to write around it: ${close}`);
});

test('small names stay off buildings and summits, and those of rivers beside open water', () => {
  const named = (...kinds) => marks.filter((m) => kinds.includes(m.kind));
  let marks = place(nothing(), world, labels);
  const peaks = world.features.filter((f) => f.type === 'peak');
  const box = (f, type) => {
    const [half, up, low] = shape({ ...f, type });
    return [f.x - half, f.y - up, f.x + half, f.y + low];
  };
  const alone = world.features.filter((f) => f.type === 'mill' || f.type === 'pyramid');
  const settled = [...world.towns.map((t) => box(t, 'town')), ...world.hamlets.map((h) => box(h, 'hamlet')), ...alone.map((f) => box(f, f.type))];
  const summits = peaks.map((f) => [f, vent(f)[0], f.y - 0.95 * f.h]).filter(([f, x, y]) => !peaks.some((o) => o.y > f.y && covers(o, x, y)));
  const zooms = [3, 4.6, 7, 10, 15, 25, 40, CLOSEST];
  let many = 0;
  for (const spot of [...world.towns.slice(0, 4), ...world.hamlets.slice(0, 4), ...alone, ...peaks.filter((_, i) => i % 9 === 0)]) for (const zoom of zooms) {
    for (const [text, ...b] of words(named('hamlet', 'landmark', 'file'), spot, zoom)) {
      many++;
      assert.ok(!settled.some((o) => touches(b, o)), `${text} lies across houses at ${zoom}x`);
      assert.ok(!summits.some(([, x, y]) => touches(b, [x, y, x, y])), `${text} lies on a summit at ${zoom}x`);
    }
  }
  assert.ok(many > 1000, `only ${many} names are written`);

  // There is a bridge wherever they would be written without it.
  const bridges = named('river').filter((m) => m.steps & (1 << stepAt(40))).map((m) => [m.x, m.y, 0]);
  marks = place(nothing(), world, labels, { roads: [{ parts: [], bridges }] });
  const waters = world.rivers.map((r) => visible(r.line, peaks));
  let letters = 0;
  for (const spot of named('river')) for (const zoom of zooms) for (const [text, left, top, right, low] of words(named('river'), spot, zoom)) {
    letters++;
    const [x, y, size] = [(left + right) / 2, (top + low) / 2, low - top];
    const near = waters.some(({ run, parts }) => run.far.some((s, i) => Math.hypot(run.line[2 * i] - x, run.line[2 * i + 1] - y) < 5 + size && parts.some(({ from, to }) => s >= from - 3 && s <= to + 3)));
    assert.ok(near, `the ${text} at ${x}, ${y} is not beside open water at ${zoom}x`);
    assert.ok(![...peaks, ...world.towns.map((t) => ({ ...t, type: 'town' }))].some((f) => covers(f, x, y)), `the ${text} at ${x}, ${y} is on a mountain or a town at ${zoom}x`);
    assert.ok(!bridges.some(([a, b]) => Math.abs(a - x) < 3.5 && Math.abs(b - y) < 3), `the ${text} at ${x}, ${y} is on a bridge at ${zoom}x`);
  }
  assert.ok(letters > 100 && bridges.length, `${letters} letters beside rivers with ${bridges.length} bridges`);
});

test('no town has its name on the hamlets beside it, and nothing has its own on a mill', () => {
  const towns = ['web', 'kit', 'lib', 'srv', 'job', 'cli', 'api', 'ops'].flatMap((d) => ['pages', 'parts', 'forms'].flatMap((name) => ['', '/part0', '/part1'].flatMap((part) => files(part ? 2 : 4, `${d}/${name}${part}`))));
  const heavy = Array.from({ length: 6 }, (_, i) => [{ path: `docs/book${i}.md`, bytes: 1e5 * (1 + i) }, { path: `generated/data${i}.json`, bytes: 1e6 * (1 + i) }]).flat();
  const books = [...files(60, 'docs').map((f) => ({ ...f, path: f.path.replace('.js', '.md') })), ...files(60, 'generated'), ...heavy, ...files(40, 'app')];
  const box = (f, type) => {
    const [half, up, low] = shape({ ...f, type });
    return [f.x - half, f.y - up, f.x + half, f.y + low];
  };
  let [near, far] = [0, 0];
  const some = chart([...everything(), ...towns]);
  const names = place(nothing(), ...some).filter((m) => m.kind === 'town');
  for (const t of some[0].towns) for (const zoom of [3, 5, 9]) for (const [text, ...b] of words(names.filter((m) => m.path === t.path), t, zoom)) {
    near++;
    assert.ok(!some[0].hamlets.some((h) => touches(b, box(h, 'hamlet'))), `${text} lies on a hamlet at ${zoom}x`);
  }
  const other = chart(books);
  const little = place(nothing(), ...other).filter((m) => m.kind === 'landmark' || m.kind === 'file');
  const alone = other[0].features.filter((f) => f.type === 'mill' || f.type === 'pyramid');
  for (const f of alone) for (const zoom of [3, 7, 10, 15, 25, CLOSEST]) for (const [text, ...b] of words(little, f, zoom)) {
    far++;
    assert.ok(!alone.some((o) => touches(b, box(o, o.type))), `${text} lies on a mill or a pyramid at ${zoom}x`);
  }
  assert.ok(near > 60 && far > 300, `${near} names of towns and ${far} beside mills`);
});

test('a river keeps its name when a mountain hides a part of it', () => {
  const name = ({ line }, list) => list.find((l) => l.type === 'river' && [0, l.line.length - 2].some((i) => l.line[i] === line.at(-2) && l.line[i + 1] === line.at(-1)))?.text;
  const [first, second, ...rest] = [...world.rivers].sort((a, b) => b.whole - a.whole);
  let { line } = first;
  while (measured(line).long > measured(second.line).long - 5) line = line.slice(2);
  const less = letter(nothing(), { ...world, rivers: [...rest, second, { ...first, line }] }).list;
  assert.ok(name(first, labels.list) && name(second, labels.list));
  for (const r of [first, second, ...rest]) assert.equal(name(r, less), name(r, labels.list));
});

test('the name of a ruin makes way for it, little by little', () => {
  const named = (features) => {
    const all = letter(nothing(), { ...world, features });
    return [all.list.find((l) => l.rows && l.path === 'docs/old'), all];
  };
  const bare = world.features.filter((f) => !f.path.startsWith('docs/old/'));
  const [great] = named(bare);
  const ruin = { type: 'ruin', x: great.x + 3, y: great.y + 6, w: 22, path: great.path, seed: 1 };
  const features = [...bare, ruin].sort((a, b) => a.y - b.y);
  const [{ rows: text }, labels] = named(features);
  const marks = place(nothing(), { ...world, features }, labels).filter((m) => m.rows === text);
  const rows = (zoom) => {
    const all = words(marks, ruin, zoom);
    assert.equal(all.length, great.rows.length);
    return [all[0][2], all.at(-1)[4], all[0][4] - all[0][2]]; // top, low, and how high a row is
  };
  const [first, last] = rows(1);
  assert.ok(Math.abs((first + last) / 2 - great.y) < 0.01, 'on the whole map it stands where it always did');
  for (let zoom = 1, was = first; zoom < CLOSEST; zoom *= 1.05) {
    const [top, , size] = rows(zoom);
    assert.ok(Math.abs(top - was) < size, `it jumps at ${zoom.toFixed(2)}x`);
    if (zoom > 3) assert.ok(top > ruin.y + 0.4, `it lies across the ruin at ${zoom.toFixed(2)}x`);
    was = top;
  }
});

test('the name of a land makes way for houses, little by little', () => {
  const towns = ['web', 'kit', 'lib', 'srv', 'job', 'cli', 'api', 'ops'].flatMap((d) => ['pages', 'parts', 'forms'].flatMap((name) => ['', '/part0', '/part1'].flatMap((part) => files(part ? 2 : 4, `${d}/${name}${part}`))));
  const [world, labels] = chart([...everything(), ...towns]);
  const houses = [...world.towns.map((t) => ({ ...t, type: 'town' })), ...world.hamlets.map((h) => ({ ...h, type: 'hamlet' }))];
  // How much of a house lies under a name at most.
  const under = (l, zoom) => {
    const [left, top, right, low] = covered(l, zoom);
    return Math.max(...houses.map((h) => {
      const [half, up, down] = shape(h);
      const [wide, high] = [Math.min(right, h.x + half) - Math.max(left, h.x - half), Math.min(low, h.y + down) - Math.max(top, h.y - up)];
      return (Math.max(0, wide) * Math.max(0, high)) / (2 * half * (up + down));
    }));
  };
  let moved = 0;
  for (const l of labels.list.filter((l) => l.rows)) {
    const middle = (zoom) => {
      const [left, top, right, low] = covered(l, zoom);
      return [(left + right) / 2, (top + low) / 2, (low - top) / l.rows.length];
    };
    if (under({ ...l, aside: null }, 14) > 0.1) moved++;
    for (const zoom of [8, 14, 20, CLOSEST]) assert.ok(under(l, zoom) < 0.1, `${l.rows.join(' ')} lies across houses at ${zoom}x`);
    for (let zoom = 1, was = [l.x, l.y]; zoom < CLOSEST; zoom *= 1.05) {
      const [x, y, size] = middle(zoom);
      assert.ok(zoom > ROOMY || Math.hypot(x - l.x, y - l.y) < 0.01, `${l.rows.join(' ')} is not where it was at ${zoom.toFixed(2)}x`);
      assert.ok(Math.hypot(x - was[0], y - was[1]) < size, `${l.rows.join(' ')} jumps at ${zoom.toFixed(2)}x`);
      was = [x, y];
    }
  }
  assert.ok(moved > 2, `only ${moved} names were in the way`);
});

test('a long name keeps its beginning and its end, or what tells it apart', () => {
  const texts = (names, folder) => {
    const [world, labels] = chart([...files(30, folder), ...names.map((name) => ({ path: `${folder}/${name}`, bytes: 5000 }))]);
    return place(nothing(), world, labels).filter((m) => m.text).map((m) => m.text);
  };
  const long = ['apiSuccessResponseDiagnosticsDependencyGraphPayloadOfEverything.zod.ts', 'what-we-found-when-we-looked-at-all-of-the-names-2026-09-16.js', `${'x'.repeat(90)}.js`, `${'地図'.repeat(40)}.txt`];
  const found = texts(long, 'app');
  assert.ok(found.every((t) => t.length < 44) && found.includes('file020.js'));
  for (const name of long) {
    const [head, tail] = found.map((t) => t.split('…')).find(([a, b]) => b && name.startsWith(a) && name.endsWith(b)) ?? [];
    assert.ok(head?.length > 9 && tail.length > 1, `${name} became ${head}…${tail}`);
  }
  const alike = ['before', 'after', 'without'].map((when) => `the-long-list-of-everything-there-is-${when}-the-great-change-of-names-in-2026.js`);
  const three = texts(alike, 'test').filter((t) => t.includes('…')).sort();
  assert.deepEqual(three.map((t) => t.match(/…(.*)…/)?.[1]), ['after', 'before', 'without'], `one cannot tell them apart: ${three}`);
  assert.ok(three.every((t) => t.length < 44));
});

test('names can be read through the smoke of a mountain', () => {
  const marks = place(nothing(), world, labels);
  const names = new Names();
  names.desk.transferToImageBitmap = () => ({ width: names.desk.width, height: names.desk.height, close() {} });
  const [dpr, middle] = [2, [WIDTH / 2 - 30, HEIGHT / 2 - 10, WIDTH / 2 + 30, HEIGHT / 2 + 10]];
  const box = middle.map((v) => v * dpr);
  // What is drawn, or drawn again, and how.
  const canvas = () => {
    const ctx = { ...Object.fromEntries(['save', 'restore', 'beginPath', 'setTransform'].map((verb) => [verb, () => {}])), globalAlpha: 1, all: [], inside: [] };
    return Object.assign(ctx, { rect: (...r) => ctx.inside.push(r), clip: () => (ctx.clipped = ctx.inside), drawImage: (...about) => ctx.all.push([about, ctx.globalAlpha, ctx.globalCompositeOperation, ctx.clipped]) });
  };
  const over = (boxes) => {
    const sky = canvas();
    names.atop(sky, boxes, dpr);
    return sky.all;
  };
  const kinds = new Set();
  let count = 0;
  for (const great of marks.filter((m) => m.steps === -1 && m.kind !== 'realm')) {
    for (const [zoom, zooming] of [[1, false], [3.1, false], [3.4, true]]) {
      const land = canvas();
      names.show(land, marks, { view: at(great.x, great.y + (great.kind === 'capital' ? 9 : 0) / zoom, zoom), fit, width: WIDTH, height: HEIGHT, dpr, look: 'day', pal: {}, trunk: 'main', zooming });
      const found = over([middle]);
      const whose = (all) => all.map(([[picture]]) => [...names.pictures].find(([, p]) => p.picture === picture)[0]);
      if (!great.foot) assert.ok(whose(found).includes(great), `the smoke covers ${great.rows ?? 'the capital'} at ${zoom}x`);
      for (const [about, much, how, clipped] of found) {
        assert.ok(land.all.some(([there, strong]) => strong === much && there.every((v, i) => v === about[i])), 'it moves, or changes, where the smoke is');
        assert.equal(how, 'source-atop');
        assert.deepEqual(clipped, [[box[0], box[1], box[2] - box[0], box[3] - box[1]]]);
        const [, x, y, w, h] = about;
        assert.ok(x < box[2] && x + w > box[0] && y < box[3] && y + h > box[1], 'there is no smoke');
      }
      // All of them, as if the smoke were below.
      const all = over([[-WIDTH, -HEIGHT, 2 * WIDTH, 2 * HEIGHT]]);
      assert.deepEqual(all.map(([about, much]) => [about, much]), land.all.map(([about, much]) => [about, much]));
      for (const m of whose(all)) kinds.add(m.kind);
      count += all.length;
      assert.deepEqual(over([[-90, -90, -50, -50]]), []);
    }
  }
  assert.ok(kinds.size > 5 && count > 40, `${count} names: ${[...kinds]}`);
});

test('names in smoke are cut out whole, right where they are', () => {
  const marks = place(nothing(), world, labels);
  const desk = globalThis.OffscreenCanvas;
  const smoke = [WIDTH / 2 - 70, HEIGHT / 2 - 160, WIDTH / 2 + 130, HEIGHT / 2 + 10];
  let many = 0;
  for (const zoom of [1, 4, 12]) for (const { x, y } of [world.capital, world.towns[0], ...world.features.filter((f) => f.type === 'peak').slice(0, 9)]) {
    const view = at(x, y, zoom);
    const met = boxed((ctx) => write(ctx, marks, how(view))).filter(([, ...b]) => touches(b, smoke));
    let cut = null;
    const found = boxed((ctx) => {
      globalThis.OffscreenCanvas = class {
        constructor(...size) {
          this.size = size;
        }
        getContext = () => ctx;
        transferToImageBitmap = () => this.size;
      };
      cut = cutting(marks, smoke, how(view), 2);
      globalThis.OffscreenCanvas = desk;
    });
    if (cut) assert.deepEqual(cut.picture, [cut.width * 2, cut.height * 2]);
    for (const [text, ...b] of met) {
      many++;
      const edges = [cut.x, cut.y, cut.x + cut.width, cut.y + cut.height];
      assert.ok(b.every((v, i) => (i < 2 ? Math.max(v, smoke[i]) > edges[i] - 0.01 : Math.min(v, smoke[i]) < edges[i] + 0.01)), `${text} is cut off at ${zoom}x`);
      assert.ok(found.some(([other, ...o]) => other === text && o.every((v, i) => Math.abs(v + edges[i % 2] - b[i]) < 0.01)), `${text} moves at ${zoom}x`);
    }
    assert.equal(cutting(marks, [-90, -90, -50, -50], how(view), 2), null);
  }
  assert.ok(many > 40, `only ${many} names in smoke`);
});

test('all names are written on a slow computer too', () => {
  const marks = place(nothing(), world, labels);
  const names = new Names();
  const slow = { ...nothing(), drawImage: () => (clock += 4) };
  const how = { fit, width: WIDTH, height: HEIGHT, dpr: 2, look: 'day', pal: {}, trunk: 'main', dt: 0.1 };
  names.show(slow, marks, { ...how, view: whole });
  let frames = 0;
  while (names.show(slow, marks, { ...how, view: at(world.capital.x, world.capital.y, 6) })) assert.ok(++frames < 600, 'it never comes to rest');
});

test('color that hardly changes is left as it is', () => {
  const before = soak([[500, 500, 1, 0], [510, 505, 1, 1], [900, 700, 2, 1]]);
  const later = soak([[900, 700, 1.96, 1], [510, 505, 1, 1], [500, 500, 0.97, 0]], before);
  assert.deepEqual(prints(later), prints(before));
  const news = prints(soak([[500, 500, 0.97, 0], [510, 505, 1, 1], [900, 700, 3, 1]], before));
  const old = prints(before);
  const where = [...news.keys()].filter((i) => news[i] !== old[i]).map((i) => [(i % SQUARES[0]) * SQUARE, Math.floor(i / SQUARES[0]) * SQUARE]);
  assert.ok(where.length > 0);
  for (const [x, y] of where) assert.ok(Math.hypot(x - 900, y - 700) < 60, `${x}, ${y} has nothing to do with it`);
});
