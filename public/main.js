import { Scene, ease, W, H, X0, TOP, BOT, BAR } from './scene.js';
import { Ink, SIZE, crest } from './ink.js';
import { Rings } from './rings.js';
import { drawRings } from './draw-rings.js';
import { Loom } from './loom.js';
import { drawLoom } from './draw-loom.js';
import { drift, palette } from './palette.js';

const POLL = 5000;
const SHARPEST = 2; // most device pixels per pixel for the shaded prints
const PIXELS = 6e6; // and most of them in all, which matters on a 4K screen
const CALM = 30; // ms between frames while nothing is happening
const LIGHT = 100; // seconds for the light to go round once
const TAU = 2 * Math.PI;

const canvas = document.getElementById('print');
const ctx = canvas.getContext('2d');
const glass = document.getElementById('glass');
const still = matchMedia('(prefers-reduced-motion: reduce)');

// Each way of showing the repo. `v` goes to the next one and `o` switches to
// black for an OLED screen. The address remembers both:
// http://localhost:4321/#rings+oled
const VIEWS = {
  trunk: {
    Scene,
    size: [W, H],
    draw: drawTrunk,
    label: 'A vertical trunk with branches curving out of it, and circles where they merged back',
  },
  ink: {
    Scene: Ink,
    size: [SIZE, SIZE],
    draw: drawInk,
    label: 'Marbled ink: a ring for each merge, the newest in the middle, with open branches as drops around it',
  },
  rings: {
    Scene: Rings,
    shade: drawRings,
    label: 'Growth rings: a ring of wood for each merge, with open branches as knots at the edge',
  },
  loom: {
    Scene: Loom,
    shade: drawLoom,
    label: 'A loom: a band of cloth for each merge, with open branches as loose threads above it',
  },
};
let gl = null;
let oled = false;
let PAPER;
let PAPER_CSS;
let INK;
let INK_CSS;
let COLORS;
let view;
let scene;
let latest = null;
let running = false;
let before = 0;

const tint = (c, k) => `rgb(${COLORS[c].map((v, i) => Math.round(PAPER[i] + (v - PAPER[i]) * k))})`;

function trace(l) {
  const from = Math.max(l.f, scene.cam - H);
  ctx.beginPath();
  ctx.moveTo(X0 + scene.x(l, from), scene.y(from));
  for (let u = from + 2; u < l.tip; u += 2) ctx.lineTo(X0 + scene.x(l, u), scene.y(u));
  ctx.lineTo(X0 + scene.x(l, l.tip), scene.y(l.tip));
}

// A drawn-by-shader view keeps its paint between visits.
function shaded(v) {
  gl ??= glass.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  v.paint ??= v.shade(gl);
  return v.paint;
}

function dye() {
  const { paper, ink, colors } = palette(oled, Date.now() / 1000);
  [PAPER, INK, COLORS] = [paper, ink, colors];
  [PAPER_CSS, INK_CSS] = [`rgb(${paper})`, `rgb(${ink})`];
}

// The light, and on an OLED screen where things are, follow the clock on the
// wall. So a reload carries on from the same place.
function drawShaded() {
  const dpr = Math.min(SHARPEST, window.devicePixelRatio || 1, Math.sqrt(PIXELS / (innerWidth * innerHeight)));
  const width = Math.round(innerWidth * dpr);
  const height = Math.round(innerHeight * dpr);
  if (glass.width !== width || glass.height !== height) Object.assign(glass, { width, height });
  gl.viewport(0, 0, width, height);
  const now = Date.now() / 1000;
  const [across, down] = drift(oled, now);
  const flat = (c) => c.map((v) => v / 255);
  shaded(view)(scene, {
    width,
    height,
    clock: still.matches ? 0 : performance.now() / 1000,
    light: still.matches ? 2.2 : ((now % LIGHT) / LIGHT) * TAU,
    spin: oled ? ((now % 2400) / 2400) * TAU : 0,
    slide: oled ? (now / 6) % 384 : 0,
    fell: oled ? 0.24 + 0.1 * Math.sin((now / 780) * TAU) : 0.22,
    shift: [across * width, down * height],
    paper: flat(PAPER),
    ink: flat(INK),
    colors: COLORS.flatMap(flat),
    oled: oled ? 1 : 0,
  });
}

function draw() {
  dye();
  if (view.shade) return drawShaded();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(innerWidth * dpr);
  const h = Math.round(innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const [across, down] = view.size;
  const k = Math.min(w / across, h / down);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const [right, under] = drift(oled, Date.now() / 1000);
  ctx.setTransform(k, 0, 0, k, (w - across * k) / 2 + right * w, (h - down * k) / 2 + under * h);
  view.draw();
}

function drawTrunk() {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, BOT);
  ctx.clip();
  ctx.lineJoin = 'round';
  ctx.lineWidth = BAR;
  // Merged branches first, so open ones pass over them.
  const order = [...scene.lines].sort((a, b) => (a.m === null) - (b.m === null) || a.f - b.f);
  for (const l of order) {
    if (l.tip - l.f < 0.5) continue;
    trace(l);
    ctx.strokeStyle = tint(l.color, (0.4 + 0.6 * ease(l.p) * (1 - ease(l.k))) * ease(l.fade));
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = INK_CSS;
  ctx.fillRect(X0 - BAR / 2, TOP, BAR, BOT - TOP);

  for (const c of scene.circles) {
    const y = scene.y(c.u);
    const r = c.r * ease(c.t / 1.8) * ease((BOT - y) / 80);
    if (r < 0.1) continue;
    ctx.beginPath();
    ctx.arc(X0, y, r, 0, Math.PI * 2);
    ctx.fillStyle = tint(c.color, 1);
    ctx.fill();
  }
}

// A closed curve that passes smoothly through every point.
function loop(p) {
  const n = p.length;
  let [ax, ay, bx, by] = [p[n - 2], p[n - 1], p[0], p[1]];
  let before = Math.hypot(bx - ax, by - ay);
  let [hx, hy] = [0, 0]; // from the point to its handles, for a side of length 1
  const turn = (cx, cy, after) => {
    const k = 1 / (3 * (before + after) || 1);
    hx = (cx - ax) * k;
    hy = (cy - ay) * k;
  };
  let side = Math.hypot(p[2] - bx, p[3] - by);
  turn(p[2], p[3], side);
  ctx.beginPath();
  ctx.moveTo(bx, by);
  for (let i = 2; i <= n; i += 2) {
    const [ox, oy] = [bx + hx * side, by + hy * side];
    [ax, ay, bx, by] = [bx, by, p[i % n], p[(i + 1) % n]];
    before = side;
    const [cx, cy] = [p[(i + 2) % n], p[(i + 3) % n]];
    side = Math.hypot(cx - bx, cy - by);
    turn(cx, cy, side);
    ctx.bezierCurveTo(ox, oy, bx - hx * before, by - hy * before, bx, by);
  }
}

function dot(x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawInk() {
  ctx.translate(SIZE / 2, SIZE / 2);
  ctx.scale(scene.view.zoom, scene.view.zoom);
  ctx.translate(-scene.view.x, -scene.view.y);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = PAPER_CSS;
  for (const d of scene.drops) {
    const ink = tint(d.color, d.shade * d.s);
    scene.outlines(d).forEach((p, i) => {
      loop(p);
      ctx.fillStyle = i % 2 ? ink : PAPER_CSS;
      ctx.fill();
      // Ink squeezed too thin to draw evenly is better left out.
      if (i % 2 === 0) ctx.stroke();
    });
  }
  for (const m of scene.moves) {
    if (m.type !== 'ripple') continue;
    const { front, k } = crest(m);
    ctx.lineWidth = 1.4 * (1 - k);
    ctx.strokeStyle = m.color === null ? INK_CSS : tint(m.color, 1);
    ctx.globalAlpha = 0.7 * (1 - k);
    ctx.beginPath();
    ctx.arc(m.x, m.y, front, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const l of scene.floats) {
    const [x, y] = scene.spot(l);
    // Clear water around it, so it can be told from the ink it passes over.
    if (l.landing) dot(x, y, l.r + 3, PAPER_CSS);
    dot(x, y, l.r, tint(l.color, (0.4 + 0.6 * ease(l.p)) * ease(l.fade)));
  }
  dot(0, 0, scene.heart.r, INK_CSS);
}

function frame(now) {
  // Slow light needs fewer frames than a merge does.
  if (!scene.active && now - before < CALM) return requestAnimationFrame(frame);
  // Small steps keep the speed true on a slow screen. After a long pause, such
  // as a hidden tab, it carries on from where it was.
  let left = Math.min(1, Math.max(0, (now - before) / 1000));
  before = now;
  for (; left > 0; left -= 0.05) scene.tick(Math.min(0.05, left));
  draw();
  running = scene.active || alive();
  if (running) requestAnimationFrame(frame);
}

// Some prints keep moving when nothing happens, and on black they all do.
const alive = () => !still.matches && Boolean(view.shade || oled);

function wake() {
  if (still.matches) {
    for (let i = 0; scene.active && i < 8000; i++) scene.tick(0.05);
    draw();
  } else if (!running && (scene.active || alive())) {
    running = true;
    before = performance.now();
    requestAnimationFrame(frame);
  }
}

function show() {
  if (scene.apply(latest)) {
    draw();
    if (!still.matches) (view.shade ? glass : canvas).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1200, easing: 'ease' });
  }
  wake();
}

// Starts the view named in the address, laid out as things stand now.
function choose() {
  const [name, ...more] = location.hash.slice(1).split('+');
  view = VIEWS[name] ?? VIEWS.trunk;
  oled = more.includes('oled');
  if (view.shade) {
    try {
      shaded(view);
    } catch (error) {
      console.error(`This print needs WebGL 2: ${error.message}`);
      view = VIEWS.trunk;
    }
  }
  scene = new view.Scene();
  const used = view.shade ? glass : canvas;
  for (const c of [glass, canvas]) c.hidden = c !== used;
  used.setAttribute('aria-label', view.label);
  document.documentElement.classList.toggle('oled', oled);
  if (latest) show();
  else draw();
}
function go(name, black) {
  history.replaceState(null, '', `#${name}${black ? '+oled' : ''}`);
  choose();
}
const nameOf = (v) => Object.keys(VIEWS).find((name) => VIEWS[name] === v);
function nextView() {
  const names = Object.keys(VIEWS);
  go(names[(names.indexOf(nameOf(view)) + 1) % names.length], oled);
}

async function poll() {
  try {
    const res = await fetch('/api/snapshot', { cache: 'no-store' });
    if (res.ok) {
      latest = await res.json();
      show();
    }
  } catch {
    // The server is away: keep showing what is there and try again.
  }
  // Ask often until there is something to show.
  setTimeout(poll, scene.heard === null ? 1000 : POLL);
}

let idle;
function stir() {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  idle = setTimeout(() => document.body.classList.add('idle'), 2500);
}
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
}
addEventListener('mousemove', stir);
addEventListener('dblclick', toggleFullscreen);
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'f') toggleFullscreen();
  if (e.key === 'v') nextView();
  if (e.key === 'o') go(nameOf(view), !oled);
});
addEventListener('resize', draw);
addEventListener('hashchange', choose);
// With reduced motion a black print still moves along, a step each minute.
setInterval(() => oled && still.matches && draw(), 60000);

stir();
choose();
poll();
