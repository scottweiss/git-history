import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Canvas, Trail, tidy } from './canvas.js';
import { DRAW, FIT, HEIGHT, WHOLE, WIDTH, finds, kinds, labels, paper, roads, swimmers, worked, world } from './land.js';

const { drawLand, rising, upright } = await import('../public/draw-land.js');
const { level } = await import('../public/grid.js');
const { CLOSEST } = await import('../public/letters.js');
const { soak } = await import('../public/paper.js');
const { Eye, PALETTES } = await import('../public/pen.js');
const { covers, crowded, shape } = await import('../public/standing.js');
const { TRADES } = await import('../public/world.js');

// Lets `paint` draw around a spot. The answer changes when anything else is drawn.
function drawn(look, zoom, [x, y], paint) {
  const pen = new Canvas(WIDTH, HEIGHT).getContext();
  const k = FIT * zoom;
  const view = { k, x: WIDTH / 2 - x * k, y: HEIGHT / 2 - y * k };
  paint(pen, PALETTES[look], view);
  tidy(pen);
  assert.ok(pen.marks > 2, 'nothing is drawn');
  return `${pen.marks} marks, ${pen.sum}`;
}
// By day twice, as it is drawn piece by piece and has to come out the same.
function check(name, zoom, spot, paint) {
  try {
    assert.equal(drawn('day', zoom, spot, paint), drawn('day', zoom, spot, paint), 'it changes');
    drawn('moon', zoom, spot, paint);
  } catch (e) {
    e.message = `${name} at ${zoom}x: ${e.message}`;
    throw e;
  }
}

test('the land to try things on has one of everything', () => {
  assert.deepEqual(Object.keys(kinds).sort(), ['capital', 'compass', 'dune', 'field', 'hamlet', 'hill', 'mill', 'peak', 'pyramid', 'ruin', 'serpent', 'ship', 'town', 'tree', 'tuft']);
  assert.ok(roads.some((r) => r.parts.some((p) => p.sea)) && roads.some((r) => r.parts.some((p) => !p.sea)) && world.rivers.length);
});

for (const [kind, all] of Object.entries(kinds)) {
  test(`each ${kind} can be drawn from near and far, and always the same way`, () => {
    const some = all.filter((_, i) => i % Math.ceil(all.length / 12) === 0);
    for (const f of some) for (const zoom of [1, 3, 7, 15, 40, CLOSEST]) {
      check(f.path ?? kind, zoom, [f.x, f.y - 4], (pen, pal, view) => {
        const box = { left: -view.x / view.k, top: -view.y / view.k, right: (WIDTH - view.x) / view.k, low: (HEIGHT - view.y) / view.k };
        DRAW[kind](pen, { ...f, lit: true, fire: true }, pal, new Eye(view.k, FIT, { box }));
      });
    }
  });
}

test('no two trades look alike, nor do a hamlet and its mirror image', () => {
  const [h] = kinds.hamlet;
  const at = (look) => (pen, pal, view) => {
    const box = { left: -view.x / view.k, top: -view.y / view.k, right: (WIDTH - view.x) / view.k, low: (HEIGHT - view.y) / view.k };
    DRAW.hamlet(pen, { ...h, ...look }, pal, new Eye(view.k, FIT, { box }));
  };
  const seen = new Set();
  for (const trade of Object.keys(TRADES)) for (const side of [1, -1]) {
    for (const zoom of [3, 8, 18, 40, CLOSEST]) check(`a hamlet (${trade}, ${side})`, zoom, [h.x, h.y - 2], at({ trade, side }));
    seen.add(drawn('day', 18, [h.x, h.y - 2], at({ trade, side })));
  }
  assert.equal(seen.size, 2 * Object.keys(TRADES).length);
});

test('a road that runs into a mountain has a gate there', () => {
  const some = kinds.peak.filter((_, i) => i % Math.ceil(kinds.peak.length / 8) === 0);
  for (const f of some) for (const out of [-0.3, 0.05, 0.28]) {
    const x = f.x + out * f.w;
    const gate = { peak: f.path, x, y: DRAW.sole(f, x), half: 1.3, worn: 0.8 };
    const at = (gates) => (pen, pal, view) => {
      const box = { left: -view.x / view.k, top: -view.y / view.k, right: (WIDTH - view.x) / view.k, low: (HEIGHT - view.y) / view.k };
      DRAW.peak(pen, { ...f, gates }, pal, new Eye(view.k, FIT, { box }));
    };
    for (const zoom of [3, 7, 15, 40, CLOSEST]) check(`a gate in ${f.path}`, zoom, [x, gate.y], at([gate]));
    assert.notEqual(drawn('day', 20, [x, gate.y], at([gate])), drawn('day', 20, [x, gate.y], at([])), `there is no gate in ${f.path}`);
  }
});

test('whatever there is to find can be drawn from near and far, and always the same way', () => {
  assert.deepEqual([finds.dune.length, finds.peak.length], [13, 10]);
  const everywhere = (name, zooms, box, paint) => {
    for (const zoom of zooms) {
      const draw = (look) => {
        const pen = new Canvas().getContext();
        paint(pen, PALETTES[look], new Eye(FIT * zoom, FIT, { box }));
        tidy(pen);
        return [pen.sum, pen.marks];
      };
      assert.deepEqual(draw('day'), draw('day'), `${name} changes at ${zoom}x`);
      assert.ok(draw('moon')[1] > 2, `there is no ${name} at ${zoom}x`);
    }
  };
  for (const [kind, all] of Object.entries(finds)) for (const f of all) everywhere(f.path, [3, 9, 20, 40, CLOSEST], WHOLE, (pen, pal, eye) => DRAW[kind](pen, f, pal, eye));
  everywhere('whale', [4, 12, 40, CLOSEST], { left: 0, top: 0, right: 900, low: 600 }, swimmers);
});

const ends = (parts) => parts.line.slice(0, 2);
const layers = {
  deep: [[20, 1100], (pen, pal, eye) => DRAW.deep(pen, world, labels, pal, eye)],
  surf: [world.coast[0].slice(0, 2), (pen, pal, eye) => DRAW.surf(pen, world, pal, eye)],
  cliffs: [world.cliffs[0].slice(0, 2), (pen, pal, eye) => DRAW.cliffs(pen, world, pal, eye)],
  rim: [world.coast[0].slice(0, 2), (pen, pal, eye) => DRAW.rim(pen, world, DRAW.coast(world, eye), pal, eye)],
  coastline: [world.coast[0].slice(0, 2), (pen, pal, eye) => DRAW.coastline(pen, world, DRAW.coast(world, eye), pal, eye)],
  cover: [[world.capital.x, world.capital.y], (pen, pal, eye) => DRAW.cover(pen, world, pal, eye, roads)],
  rivers: [world.rivers[0].line.slice(-2), (pen, pal, eye) => DRAW.rivers(pen, world, pal, eye)],
  borders: [world.frontiers[0].slice(0, 2), (pen, pal, eye) => DRAW.borders(pen, world, pal, eye)],
  roads: [ends(roads.flatMap((r) => r.parts).find((p) => !p.sea)), (pen, pal, eye) => DRAW.roads(pen, roads, pal, eye)],
};
for (const [name, [spot, paint]] of Object.entries(layers)) {
  test(`the ${name} can be drawn from near and far, and always the same way`, () => {
    // What covers the ground can only be seen from close by.
    for (const zoom of name === 'cover' ? [4, 12, 38, CLOSEST] : [1, 4, 12, 38, CLOSEST]) check(name, zoom, spot, (pen, pal, view) => {
      const box = { left: -view.x / view.k, top: -view.y / view.k, right: (WIDTH - view.x) / view.k, low: (HEIGHT - view.y) / view.k };
      paint(pen, pal, new Eye(view.k, FIT, { box }));
    });
  });
}

test('what people have put up beside roads and borders stands where there is room, in front of what is behind it', () => {
  const eye = new Eye(FIT * 38, FIT, { box: WHOLE });
  const small = DRAW.wayside(world, roads, eye);
  assert.ok(small.length > 20, `${small.length} things beside the roads`);
  for (const { x, y, draw } of small) check(`what stands at ${x}, ${y}`, 38, [x, y], (pen, pal, { x: left, y: top, k }) => {
    pen.save();
    pen.translate(left, top);
    pen.scale(k, k);
    draw(pen, pal);
    pen.restore();
  });
  const hidden = crowded(world, roads);
  const all = upright(world, roads, eye, hidden);
  assert.ok(all.every((f, i) => !i || f.y >= all[i - 1].y), 'something is in front of what should hide it');
  const there = all.filter((f) => f.draw);
  assert.ok(there.length > 0.6 * small.length, `only ${there.length} of ${small.length} are there`);
  const yards = all.filter((f) => ['field', 'hamlet', 'town'].includes(f.type));
  for (const { x, y } of there) assert.ok(!yards.some((f) => covers(f, x, y)), `something stands in a yard at ${x}, ${y}`);
});

test('nothing that belongs to a town or a hamlet stands in water', () => {
  for (const kind of ['town', 'hamlet']) {
    let [all, left, widest] = [0, 0, 0];
    for (const f of kinds[kind].slice(0, 30)) {
      const lines = (dry) => {
        const pen = new Trail();
        DRAW[kind](pen, { ...f, dry }, PALETTES.day, new Eye(FIT * 30, FIT, { box: WHOLE }));
        return pen.lines;
      };
      // Only the houses are there when all around them is water.
      const houses = new Set(lines(() => false).map((l) => JSON.stringify(l)));
      const around = (dry) => lines(dry).filter((l) => !houses.has(JSON.stringify(l)));
      all += around(() => true).length;
      // The sea begins right of the middle. Trees may hang over it.
      const dry = (x, y, half) => {
        widest = Math.max(widest, half);
        return x + half < f.x;
      };
      for (const { own } of around(dry)) {
        left++;
        assert.ok(own.every(([x]) => x < f.x + 3), `something of ${f.path} is in the water`);
      }
    }
    assert.ok(left > 90 && all > 1.5 * left, `${left} of ${all} lines around each ${kind} are on land`);
    // All of a fence has to be on land, and not only its middle.
    if (kind === 'hamlet') assert.ok(widest > 1.6, `nobody asks for more than ${widest}`);
  }
});

test('color goes up with the trees and mountains at the shore', () => {
  // A mountain right behind the shore in the north, where it stands out against the sea.
  const [peak] = kinds.peak;
  const line = world.coast.flat();
  const n = line.findIndex((x, i) => i % 2 === 0 && level(world, x, line[i + 1] + 3) > 0 && level(world, x, line[i + 1] - 0.5 * peak.h) <= 0);
  let [away, over] = [0, 0];
  for (const f of [...kinds.tree, ...kinds.peak, { ...peak, x: line[n], y: line[n + 1] + 3 }]) {
    const [half, up] = shape(f);
    const land = new Path2D();
    rising(land, world, [f]);
    if ([-1, 0, 1].every((a) => [0, 0.5, 1].every((b) => level(world, f.x + a * half, f.y - b * up) > 0))) {
      away++;
      assert.equal(land.marks, 0, `${f.path} is not at the shore`);
    } else if (level(world, f.x, f.y - 0.9 * up) <= 0) {
      over++;
      assert.ok(land.ink[1] < f.y - 0.8 * up, `the color of ${f.path} ends halfway up`);
    }
  }
  assert.ok(away > 99 && over > 4, `${away} are on land and ${over} stand out against the sea`);
});

test('so can the land around it', () => {
  const sights = {
    'the whole map': [1000, 625], 'the castle': [world.capital.x, world.capital.y - 6], 'the title': [200, 90], 'a road': ends(roads.flatMap((r) => r.parts).find((p) => !p.sea)),
    'a sea lane': ends(roads.flatMap((r) => r.parts).find((p) => p.sea)), 'the mouth of a river': world.rivers[0].line.slice(-2), 'a coast': world.coast[0].slice(0, 2), 'the open sea': [20, 1100],
  };
  for (const [name, spot] of Object.entries(sights)) for (const zoom of name === 'the whole map' ? [1] : [4, 12, 38, CLOSEST]) {
    check(name, zoom, spot, (pen, pal, view) => drawLand(pen, world, view, {
      width: WIDTH, height: HEIGHT, pal, paper, stains: soak(worked.map(([a, b, much, i]) => [a, b, much, pal.houses[i]])), labels, roads, bare: false, fit: FIT, made: ['once', 'here'], fires: new Set(), lit: new Set(),
    }));
  }
});
