// The map is drawn piece by piece. Here the pieces have to go together.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Canvas, Trail, Witness } from './canvas.js';
import { DRAW, FIT, HEIGHT, WHOLE, WIDTH, finds, kinds, labels, paper, roads, swimmers, world } from './land.js';

const { drawLand } = await import('../public/draw-land.js');
const { FIGURE } = await import('../public/folk.js');
const { CLOSEST } = await import('../public/letters.js');
const { soak } = await import('../public/paper.js');
const { Eye, PALETTES } = await import('../public/pen.js');
const { within } = await import('../public/standing.js');

for (const [kind, all] of Object.entries(kinds)) {
  if (!['dune', 'field', 'hamlet', 'hill', 'mill', 'peak', 'pyramid', 'ruin', 'town', 'tree', 'tuft'].includes(kind)) continue;
  test(`no ${kind} is cut off where two pieces of the map meet`, () => {
    const some = [...all.filter((_, i) => i % Math.ceil(all.length / 20) === 0), ...(finds[kind] ?? [])];
    // Large files cast long shadows, and the largest dunes have as much on them as small ones.
    // From close up a mountain reaches no farther than before, unless there is something to find.
    for (const f of [...some, ...some.slice(0, 3).map((f) => ({ ...f, kb: 5000, ...(kind === 'peak' && { w: 130, h: 130 }) })), ...(kind === 'dune' ? finds.dune.map((f) => ({ ...f, w: 14 })) : [])]) for (const zoom of kind === 'peak' && !finds.peak.includes(f) ? [3, 20, 40] : [3, 20, 40, CLOSEST]) {
      const pen = new Canvas().getContext();
      DRAW[kind](pen, { ...f, lit: true, fire: true }, PALETTES.day, new Eye(FIT * zoom, FIT, { box: WHOLE }));
      const [left, top, right, low] = pen.ink;
      const alone = { features: [f], hamlets: [], towns: [] };
      const beside = { left: { left: left - 9, right: left + 0.01 }, right: { left: right - 0.01, right: right + 9 }, top: { top: top - 9, low: top + 0.01 }, bottom: { top: low - 0.01, low: low + 9 } };
      for (const [side, edge] of Object.entries(beside)) {
        assert.ok(within(alone, { left, top, right, low, ...edge }).length, `${kind} ${f.path} is cut off on the ${side} at ${zoom}x`);
      }
    }
  });
}

// Draws what is on both sides of an edge, piece by piece, and compares the lines that go
// over it: each one that leaves a piece has to go on in the next.
const TILE = 400; // dots
function together(name, zoom, way, edge, middle, paint) {
  const [k, size] = [FIT * zoom, TILE / (FIT * zoom)];
  const [before, after] = [edge - size, edge].map((from) => {
    const [a, b] = [from, middle - size / 2];
    const box = way ? { left: b, right: b + size, top: a, low: a + size } : { left: a, right: a + size, top: b, low: b + size };
    const pen = new Trail();
    paint(pen, new Eye(k, FIT, { box }));
    return pen.over(way, edge, middle - size * 0.46, middle + size * 0.46, 1.5 / k);
  });
  const told = (list, other) => list.filter((o) => !other.some((p) => p.color === o.color && Math.abs(p.at - o.at) < 0.05 / k)).map((o) => `${o.color} at ${o.at.toFixed(2)}`);
  const lost = [...told(before, after), ...told(after, before)];
  assert.ok(!lost.length, `${name} at ${zoom}x: ${lost.length} of ${before.length} lines end at the edge at ${way ? 'y' : 'x'} ${edge.toFixed(2)}: ${lost.slice(0, 3).join(', ')}`);
  return before.length;
}

const trail = (paint, zoom) => {
  const pen = new Trail();
  paint(pen, new Eye(FIT * zoom, FIT, { box: WHOLE }));
  return pen.lines;
};
// Tears the map apart where something is, in three places each way, and says how many lines
// that is good for.
function torn(name, zoom, paint) {
  // How far it goes can be seen from afar.
  const spots = trail(paint, Math.min(zoom, 18)).flatMap(({ own }) => own);
  if (!spots.length) return 0;
  const [[left, right], [top, low]] = [0, 1].map((i) => spots.reduce((a, p) => [Math.min(a[0], p[i]), Math.max(a[1], p[i])], [Infinity, -Infinity]));
  return [0.12, 0.5, 0.86].reduce((sum, t) => sum + together(name, zoom, 0, left + (right - left) * t, (top + low) / 2, paint) + together(name, zoom, 1, top + (low - top) * t, (left + right) / 2, paint), 0);
}
const mountains = kinds.peak.map((f, i) => ({ ...f, fire: i % 2 > 0, gates: i % 3 ? [] : [{ peak: f.path, x: f.x, y: DRAW.sole(f, f.x), half: 1.3, worn: 0.8 }] }));

for (const [kind, all] of Object.entries({ ...kinds, peak: mountains })) {
  test(`every line of a ${kind} goes on in the next piece of the map`, () => {
    const some = all.filter((_, i) => i % Math.ceil(all.length / 7) === 0);
    // What there is to find is small, and only there from close by.
    let many = 0;
    for (const [f, zooms] of [...some.map((f) => [f, [6, 18, 40, CLOSEST]]), ...(finds[kind] ?? []).map((f) => [f, [30, CLOSEST]])]) for (const zoom of zooms) {
      many += torn(`${kind} ${f.path ?? ''}`, zoom, (pen, eye) => DRAW[kind](pen, { ...f, lit: true }, PALETTES.day, eye));
    }
    assert.ok(many > 150, `only ${many} lines go over an edge`);
  });
}

test('so does all that swims, and whatever stands beside a road', () => {
  // Edges that run right through what swims.
  const wet = trail((pen, eye) => swimmers(pen, PALETTES.day, new Eye(eye.k, FIT, { box: { left: 0, top: 0, right: 900, low: 600 } })), 14);
  let cut = 0;
  for (let i = 0; i < wet.length; i += Math.ceil(wet.length / 40)) for (const zoom of [8, 24, CLOSEST]) for (const way of [0, 1]) {
    const at = wet[i].own[0];
    cut += together('what swims', zoom, way, at[way] + 0.3, at[1 - way], (pen, eye) => swimmers(pen, PALETTES.day, eye));
  }
  assert.ok(cut > 1000, `only ${cut} lines of what swims go over an edge`);
  // Nor is there half a signpost.
  const beside = (pen, eye) => DRAW.wayside(world, roads, eye).forEach((o) => o.draw(pen, PALETTES.day));
  const small = DRAW.wayside(world, roads, new Eye(FIT * 40, FIT, { box: WHOLE }));
  for (const { x, y } of small.filter((_, i) => i % Math.ceil(small.length / 30) === 0)) for (const zoom of [18, 40, CLOSEST]) for (const off of [-0.4, 0.4]) {
    together(`what stands at ${x}, ${y}`, zoom, 0, x + off, y, beside);
    together(`what stands at ${x}, ${y}`, zoom, 1, y - 0.8 + off, x, beside);
  }
});

// Animals and other rare things out on the open ground, without the ground.
function guests(pen, eye) {
  const later = [];
  DRAW.cover(pen, world, PALETTES.day, eye, roads, later);
  if (pen.lines) pen.lines = [];
  for (const draw of later) draw(() => PALETTES.day);
}

test('up close the color of recent work is on the ground, and under all who are out there', () => {
  const k = FIT * CLOSEST;
  const met = [];
  for (const { x, y } of world.features) {
    if (met.length > 15) break;
    const pen = new Witness(FIGURE);
    guests(pen, new Eye(k, FIT, { box: { left: x - 14, top: y - 9, right: x + 14, low: y + 9 } }));
    met.push(...pen.met);
  }
  assert.ok(met.length > 15, `only ${met.length} are out there`);
  // All of them go on in the next piece of the map.
  let many = 0;
  for (const [i, { x, y }] of met.entries()) {
    const off = i % 2 ? 0.25 : -0.25;
    many += together(`whoever is at ${x}, ${y}`, CLOSEST, 0, x + off, y - 0.4, guests) + together(`whoever is at ${x}, ${y}`, CLOSEST, 1, y - 0.4 + off, x, guests);
  }
  assert.ok(many > 100, `only ${many} lines of them go over an edge`);
  // There was work right where they are.
  for (const { x, y } of met.slice(0, 5)) {
    const view = { k, x: WIDTH / 2 - x * k, y: HEIGHT / 2 - y * k };
    const pen = new Witness(FIGURE, [view.x, view.y, k]);
    drawLand(pen, world, view, {
      width: WIDTH, height: HEIGHT, pal: PALETTES.day, paper, stains: soak([[x, y, 2, PALETTES.day.houses[0]]]), labels, roads, bare: true, fit: FIT, made: ['once', 'here'], fires: new Set(), lit: new Set(),
    });
    assert.ok(pen.met.some((m) => Math.hypot(m.x - x, m.y - y) < 0.1), `nobody is at ${x}, ${y}`);
    assert.ok(pen.met.every((m) => m.colored), `somebody near ${x}, ${y} has the color of the work on them`);
  }
});
