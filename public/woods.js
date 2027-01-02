// The trees: tests. In a forest each folder has its own kind. From afar a tree
// is an outline and a few strokes. Closer the outline breaks up into leaves or
// needles, and there is bark, a shadow, and now and then something to find.

import { among, clad, dyed, stand, warmth } from './folk.js';
import { dice } from './noise.js';
import { TAU, clamp, ease, mix } from './numbers.js';
import { flick, hatch, lash, spread, tinted, trace } from './pen.js';

// How wide a fine line is, in pixels. Wider ones take ten times as long.
const HAIR = 0.49;

// Where marks fall in a square from -1 to 1, and three numbers for each. All
// trees share them, and start at different places in the list.
const MANY = 4096;
const [LEFT, DOWN, PICK, TURN, LONG] = [1, 2, 3, 4, 5].map(() => new Float32Array(MANY));
const chance = dice('leaves');
for (let i = 0; i < MANY; i++) {
  LEFT[i] = (((i + 0.5) * 0.7548776662) % 1) * 2 - 1;
  DOWN[i] = (((i + 0.5) * 0.5698402911) % 1) * 2 - 1;
  for (const list of [PICK, TURN, LONG]) list[i] = chance();
}

// Leaves are lines of curves, with the stalk at (0, 0) and the tip at (0, 1).
// There are eight ways to scribble a few lobes in one go, and eight to draw the
// tip of a leaf.
const eight = (draw) => Array.from({ length: 8 }, (_, i) => {
  const roll = dice(`scribble ${i}`);
  return draw((a, b) => mix(a, b, roll()));
});
const LOBES = eight((pick) => {
  const [m, n, f] = [pick(-0.27, -0.14), pick(0.14, 0.27), pick(-0.1, 0.1)];
  return [-0.5, f, pick(-0.7, -0.55), pick(0.3, 0.55), m, pick(0.24, 0.36), pick(-0.2, 0.08), pick(0.8, 1.15), n, pick(0.24, 0.36), pick(0.55, 0.7), pick(0.35, 0.6), 0.5, -f];
});
const TIPS = eight((pick) => {
  const [w, b] = [pick(0.24, 0.36), pick(-0.12, 0.12)];
  return [-w, 0, -w - b, 0.6, 0, 1, w * 1.2 - b, 0.5, w * 0.9, 0];
});
const FLAMES = eight((pick) => {
  const [w, b] = [pick(0.15, 0.25), pick(-0.12, 0.12)];
  return [-w, 0, -w * 1.2 - b, 0.7, b, 1.25, w * 1.3 - b, 0.6, w, 0.05];
});
const LOBED = [0, 0, 0.16, 0.06, 0.1, 0.2, 0.36, 0.22, 0.18, 0.42, 0.48, 0.5, 0.22, 0.68, 0.36, 0.98, 0, 1, -0.36, 0.98, -0.22, 0.68, -0.48, 0.5, -0.18, 0.42, -0.36, 0.22, -0.1, 0.2, -0.16, 0.06, 0, 0];
const HEART = [0, 0, 0.5, -0.02, 0.38, 0.34, 0.24, 0.7, 0, 1, -0.24, 0.7, -0.38, 0.34, -0.5, -0.02, 0, 0];
const DROP = [0, 0, 0.34, 0.02, 0.3, 0.38, 0.18, 0.75, 0, 1.15, -0.18, 0.75, -0.3, 0.38, -0.34, 0.02, 0, 0];
const RIB = [0, -0.2, 0.05, 0.3, 0, 0.75];
const CONE = [0, 0, 0.32, 0.1, 0.25, 0.5, 0.18, 0.92, 0, 1, -0.18, 0.92, -0.25, 0.5, -0.32, 0.1, 0, 0];
const SCALES = [-0.24, 0.2, 0, 0.4, 0.26, 0.15, 0.22, 0.3, 0.26, 0.4, 0, 0.62, -0.25, 0.42, -0.2, 0.6, -0.2, 0.66, 0, 0.85, 0.2, 0.64, 0.05, 0.4, 0.1, 0.1];

// Puts one of them down at a spot, turned.
const stamp = (path, leaf, x, y, turn, size) => {
  const [c, s] = [Math.cos(turn) * size, Math.sin(turn) * size];
  path.moveTo(x + c * leaf[1] - s * leaf[0], y + s * leaf[1] + c * leaf[0]);
  for (let i = 2; i < leaf.length; i += 4) {
    const [a, b, d, e] = [leaf[i], leaf[i + 1], leaf[i + 2], leaf[i + 3]];
    path.quadraticCurveTo(x + c * b - s * a, y + s * b + c * a, x + c * e - s * d, y + s * e + c * d);
  }
};

// Five kinds. Their measures are parts of the size of a tree, those of leaves
// are map units.
const OAK = {
  crown: { wide: 1, high: 0.86, up: 1.45, puffs: 7, size: 0.42, inner: [[-0.34, -0.36], [0.3, -0.34], [-0.05, 0.02], [0.42, 0.2], [-0.42, 0.24], [0.06, 0.4]] },
  // How leaves are drawn, how large they are at the edge of a clump, how many
  // of each size go in a square unit of shade, and which way they point.
  leaves: { marks: LOBES, whole: LOBED, rim: 0.62, small: 0.34, twig: 0.44, sizes: [[5, 0.5], [15, 0.34], [43, 0.24]], way: (u, v, k) => Math.atan2(v + 0.25, u) + (k - 0.5) * 1.6 },
  // Half as wide as at the foot and at the neck, how tall, how far the roots
  // reach, and how far down it is dark under the crown.
  trunk: { foot: 0.125, neck: 0.095, tall: 0.95, roots: 0.15, dark: 0.5, bark: furrows },
  // What to find below the crown and in it, and how often.
  finds: { often: 0.24, low: [owl, swing, hive, squirrel, door], high: [nest] },
};
const PINE = {
  // How long a needle is, how far boughs are apart, the corners of the outline,
  // and how many rows of boughs each tier has.
  boughs: { tall: 2.7, wide: 1, needle: 0.55, every: 1.25, steps: [[0.42, 0.6], [0.24, 0.6], [0.72, 0.34], [0.4, 0.34], [0.95, 0.1]], rows: [4, 3, 3] },
  trunk: { foot: 0.1, neck: 0.075, tall: 0.6, roots: 0.11, dark: 0.36, bark: scales },
  finds: { often: 0.1, low: [logs, squirrel], high: [] },
};
const POPLAR = {
  leaves: { marks: FLAMES, whole: DROP, rim: 0.5, small: 0.32, twig: 0.24, sizes: [[7, 0.46], [15, 0.34], [38, 0.24]], way: (u, v, k) => -Math.PI / 2 + u * 0.5 + (k - 0.5) * 0.6 },
  trunk: { foot: 0.1, neck: 0.075, tall: 0.6, roots: 0.12, dark: 0.32, bark: furrows },
  finds: { often: 0.13, low: [], high: [mistletoe, mistletoe, nest] },
};
const BIRCH = {
  crown: { wide: 0.78, high: 0.95, up: 2.05, puffs: 5, size: 0.5, inner: [[-0.3, -0.3], [0.28, -0.42], [0.1, 0.05], [-0.36, 0.3], [0.4, 0.34]] },
  leaves: { marks: TIPS, whole: HEART, rim: 0.44, small: 0.26, twig: 0.21, sizes: [[9, 0.44], [18, 0.32], [48, 0.2]], way: (u, v, k) => Math.PI / 2 - u * 0.6 + (k - 0.5) * 1.3 },
  trunk: { foot: 0.1, neck: 0.075, tall: 1.6, roots: 0.09, dark: 0.62, bark: paper },
  finds: { often: 0.16, low: [woodpecker, heart, toadstools], high: [] },
};
const FIR = {
  boughs: { tall: 3.1, wide: 0.72, needle: 0.42, every: 1, steps: [[0.34, 0.74], [0.16, 0.71], [0.56, 0.52], [0.26, 0.49], [0.78, 0.3], [0.36, 0.27], [0.98, 0.08]], rows: [4, 3, 3, 3] },
  trunk: { foot: 0.085, neck: 0.065, tall: 0.6, roots: 0.1, dark: 0.42, bark: bars },
  finds: { often: 0.1, low: [toadstools, logs], high: [crow, crow] },
};
const KINDS = [OAK, PINE, POPLAR, BIRCH, FIR];
// Where needles hang from a row of boughs as long as there are but a few, and
// from the next row.
const NEEDLES = [[-0.8, 0.15, 0.7], [-0.35, 0.45, 0.88]];
// The same for leaves, in parts of the size of a tree: across, down, and where a
// stroke leads from there. There are few on the bright side.
const sown = (bright, leaf) => Array.from({ length: 34 }, (_, j) => [LEFT[j], DOWN[j], j % 3]).filter(([u, v, j]) => !(j && bright(u, v))).map(leaf);
POPLAR.sown = sown((u) => u < -0.2, ([u, v]) => [0.447 * u * Math.sin(Math.PI * (0.53 + 0.43 * v) ** 0.85), 1.08 * v - 1.7, 0.1 * u, -0.2, 0]);
for (const kind of [OAK, BIRCH]) {
  const { wide, high, up } = kind.crown;
  // Each of these is the lower edge of a few leaves. None of them crosses the strokes in
  // the shade, as that would look like letters.
  const free = (u, v) => Math.hypot(u, v) < 0.93 && (u < -0.2 || v < 0.58 * u - 0.5 || v > 0.84 - 0.75 * u);
  kind.sown = sown((u, v) => u + v < -0.7, ([u, v]) => (free(u, v) ? [wide * u - 0.13, high * v - up, 0.26, -0.02, 0.15] : null)).filter(Boolean);
}

// A line that is drawn twice, a hair apart, is thicker where it runs across the
// light. It costs far less than a wide one.
const twice = (ctx, path, by) => {
  ctx.stroke(path);
  ctx.translate(by * 0.6, by);
  ctx.stroke(path);
  ctx.translate(-by * 0.6, -by);
};

// A twig with leaves on both sides and one at its end.
function spray(ctx, { whole, twig }, x, y, turn, long, bend, from) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (t) => [x + (c * t - s * bend * t * t) * long, y + (s * t + c * bend * t * t) * long];
  ctx.moveTo(...at(0.25));
  ctx.quadraticCurveTo(...at(0.62), ...at(1));
  const many = Math.max(2, Math.round(long / twig));
  for (let i = 0; i <= many; i++) {
    const k = (from + i) % MANY;
    const last = i === many;
    const lean = last ? 0 : (i % 2 ? 1 : -1) * (0.85 + 0.45 * TURN[k]);
    stamp(ctx, whole, ...at(last ? 0.98 : (i + 0.5 + 0.4 * PICK[k]) / (many + 0.6)), turn + bend * 1.6 * (i / many) + lean, twig * (0.8 + 0.4 * LONG[k]));
  }
}

// Whether a spot is behind a clump further in front, or behind its edge.
const hidden = (front, x, y, edge = 1.3) => front.some((o) => ((x - o.x) / o.a) ** 2 + ((y - o.y) / o.b) ** 2 < edge);

// The paths of some clumps that are drawn together: their bodies, the leaves at
// their edges, large and small and with thin and bold lines, and their shade. Very close
// the leaves of the shade go down in `rows`, like shingles, and some are darker than others.
const [SHINGLES, TONES] = [9, 3];
const layer = ({ whole }) => ({ body: new Path2D(), large: [], tiny: [], dark: [[], [], []], rows: whole ? SHINGLES : 1, sides: whole ? 3 : 1 });
const onto = (list, i, ...leaf) => stamp((list[i] ??= new Path2D()), ...leaf);

// How well each size of leaves can be seen. Closer there are small ones instead
// of large ones at the edge, and more and more sizes in the shade. Very close a leaf
// is as `whole` as paper, and hides what is behind it.
const sizes = ({ rim, small, sizes: list }, eye) => ({ coarse: 1 - eye.see(rim, 7, 10), fine: eye.see(small, 3.3, 5.5), more: eye.see(rim, 2.2, 4.8), dark: list.map(([, size], i) => (i ? eye.see(size, 2.4, 4.6) : 1)), whole: eye.see(0.62, 14, 21) });

// The body of a clump, and the leaves at its edge. They get lost in the light,
// but not against the sky or before a gap.
function edge({ body, large, tiny, sides }, { x, y, a, b, sky, gap }, front, { marks, way, rim, small }, { coarse, fine, more }, roll, from) {
  const n = Math.round((Math.PI * (a + b)) / rim);
  const spots = [];
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5 * roll()) / n) * TAU;
    spots.push([x + Math.cos(t) * a, y + Math.sin(t) * b]);
  }
  body.moveTo(...spots[0]);
  for (let i = 0; i < n; i++) {
    const [[x0, y0], [x1, y1]] = [spots[i], spots[(i + 1) % n]];
    const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const [e, f, g, h] = [roll(), roll(), roll(), roll()];
    const [u, v] = [(mx - x) / a, (my - y) / b];
    const k = Math.hypot(u, v) || 1;
    const [c, s] = [u / k, v / k];
    const out = (0.8 + 0.8 * e) * rim;
    body.quadraticCurveTo(mx + c * out, my + s * out, x1, y1);
    if (hidden(front, mx, my)) continue;
    const dark = c * 0.6 + s * 0.8;
    const seen = (sky && c * sky[0] + s * sky[1] > 0.5) || (gap && c * Math.cos(gap.way) + s * Math.sin(gap.way) > 0.6);
    const lost = g > (seen ? 0.96 : mix(0.15 + dark * 0.8, 0.8 + dark * 0.4, more));
    if (coarse && !lost) onto(large, dark > 0.1 ? 1 : 0, marks[(e * 8) | 0], mx, my, way(c, s, f), Math.hypot(x1 - x0, y1 - y0) * (0.95 + 0.4 * h));
    if (!fine) continue;
    for (let q = 0; q < 3; q++) {
      const p = (from + i * 3 + q) % MANY;
      if (lost && PICK[p] < 0.75) continue;
      const t = (q + 0.5 + (PICK[p] - 0.5) * 0.8) / 3;
      const bulge = 1.7 * t * (1 - t) * out + (TURN[p] - 0.6) * 0.16;
      onto(tiny, 2 * (q % sides) + (dark > 0.1 && PICK[p] > 0.4 ? 1 : 0), marks[(TURN[p] * 8) | 0], mix(x0, x1, t) + c * bulge, mix(y0, y1, t) + s * bulge, way(c, s, TURN[p]), small * (0.75 + 0.6 * TURN[p]));
    }
  }
}

// Shade, by scribbled leaves: many of them below and to the right, and where
// the clump goes behind another one.
function shade({ dark, rows }, m, front, leaves, seen, from) {
  let i = from;
  for (const [j, [per, size]] of leaves.sizes.entries()) {
    if (!seen.dark[j]) break;
    for (let k = Math.round(m.a * m.b * 4 * per); k > 0; k--) {
      i = (i + 1) % MANY;
      const [u, v] = [LEFT[i], DOWN[i]];
      if (u * u + v * v > 0.96) continue;
      let tone = 0.05 + m.dark + 0.95 * ease((u * 0.5 + v * 0.75) / 0.95);
      if (tone < PICK[i] - m.deep) continue;
      const [x, y] = [m.x + u * m.a, m.y + v * m.b];
      for (const o of front) {
        const d = ((x - o.x) / o.a) ** 2 + ((y - o.y) / o.b) ** 2;
        if (d < 1.2) tone = -9;
        else if (d < 1.96) tone += m.deep * (1 - (Math.sqrt(d) - 1) / 0.4);
      }
      if (tone <= PICK[i]) continue;
      // The stalk of each is behind the tip of another, so those that reach out the
      // farthest go first.
      const way = leaves.way(u, v, TURN[i]);
      const row = Math.floor(clamp(0.5 - 0.5 * (u * Math.cos(way) + v * Math.sin(way)), 0, 0.999) * rows);
      onto(dark[j], row * TONES + Math.min(TONES - 1, Math.floor((1.1 * tone - 0.7 * PICK[i]) * TONES)), leaves.marks[(LONG[i] * 8) | 0], x, y, way, size * (0.8 + 0.5 * PICK[i]));
    }
  }
}

// A twig or two stand out in the light.
function twigs(path, leaves, m, front, roll, from) {
  for (let q = 0, left = 2; q < 6 && left; q++) {
    const [e, f] = [roll(), roll()];
    const [u, v] = [e * 1.2 - 0.85, f * 1.1 - 0.75];
    const [x, y] = [m.x + u * m.a, m.y + v * m.b];
    if (u * u + v * v > 0.7 || hidden(front, x, y, 1.5)) continue;
    spray(path, leaves, x, y, leaves.way(u, v, e), (0.6 + 0.4 * f) * (leaves.short ?? 1), (e - 0.5) * 0.7, from + q * 9);
    left--;
  }
}

// Puts a layer down.
function lay(ctx, { body, large, tiny, dark, rows }, near, seen, pal, eye) {
  const put = (path, how, tone, bold = false) => {
    if (!path) return;
    if (seen.whole) {
      ctx.globalAlpha = near * how * seen.whole;
      ctx.fillStyle = tone ? tinted(pal.shade, pal.land, tone) : pal.land;
      ctx.fill(path);
    }
    ctx.globalAlpha = near * how;
    if (bold) twice(ctx, path, 0.35 * eye.px);
    else ctx.stroke(path);
  };
  ctx.globalAlpha = near;
  ctx.fill(body);
  for (const [list, how] of [[large, seen.coarse], [tiny, seen.fine]]) {
    if (how) for (const [i, path] of list.entries()) put(path, how, 0, i % 2);
  }
  for (let i = 0; i < rows * TONES; i++) for (const [j, how] of seen.dark.entries()) if (how) put(dark[j][i], how, i % TONES);
  ctx.fillStyle = pal.land;
}

// A bough that gets thinner, dark on its lower side.
function limb(ctx, x0, y0, x1, y1, bend, w0, w1) {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const d = Math.hypot(dx, dy) || 1;
  const at = (t, c) => {
    const [k, w] = [bend * 4 * t * (1 - t), mix(w0, w1, t) * c];
    return [x0 + dx * t - dy * k - (dy / d) * w, y0 + dy * t + dx * k + (dx / d) * w];
  };
  const low = dx < 0 ? -1 : 1;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) ctx[i ? 'lineTo' : 'moveTo'](...at(i / 6, -1));
  for (let i = 6; i >= 0; i--) ctx.lineTo(...at(i / 6, 1));
  ctx.fill();
  for (const c of [0.72, 0.45, 0.15]) {
    ctx.moveTo(...at(0.05, c * low));
    for (let i = 1; i <= 5; i++) ctx.lineTo(...at((i / 5) * (0.55 + 0.4 * c), c * low));
  }
  ctx.stroke();
}

// Behind the upper edge of a clump one looks into the tree, where a bough goes
// up and leaves hang in from all sides. An oak is dark in there, but a birch
// lets the light through.
function inside(ctx, { r, near, kind }, { x, y, a, b, gap }, pal, eye) {
  const { way, long, from } = gap;
  const [c, s] = [Math.cos(way), Math.sin(way)];
  // Along the edge of the clump, and away from it.
  const at = (u, v) => [x + c * a - s * u * long + c * v * long, y + s * b + c * u * long + s * v * long];
  // The edge of the hole, a half circle that wavers.
  const brim = (t) => [-Math.cos(t * Math.PI), Math.sin(t * Math.PI) * (0.75 + 0.25 * Math.sin(from - 4 * Math.cos(t * Math.PI)))];
  const hole = Array.from({ length: 14 }, (_, i) => at(...brim(i / 10 - 0.15))).flat();
  ctx.beginPath();
  trace(ctx, hole);
  ctx.globalAlpha = near;
  ctx.fill();
  const dark = kind === OAK;
  if (dark) {
    ctx.fillStyle = pal.ink;
    ctx.globalAlpha = near * 0.35;
    ctx.fill();
    ctx.fillStyle = pal.land;
    ctx.globalAlpha = near;
    ctx.beginPath();
    hatch(ctx, hole, -1.1, eye.gap(0.9), { x, y });
    ctx.stroke();
  }
  const [p, lean] = [PICK[from] * 0.8 - 0.4, TURN[from] - 0.5];
  const end = (u) => at(...brim(Math.acos(-u) / Math.PI));
  limb(ctx, ...at(p, 0), ...end(clamp(p - Math.sign(lean) * 0.7, -0.9, 0.9)), 0.06, 0.012 * r, 0.006 * r);
  limb(ctx, ...at(p, -0.4), ...end(p + lean * 0.5), 0.06, 0.04 * r, 0.008 * r);
  const { whole, marks, small, way: hang } = kind.leaves;
  const seen = near * eye.see(small, 2, 4);
  if (!seen) return;
  ctx.globalAlpha = seen;
  const size = Math.min(small, 0.45 * long);
  const many = Math.round((7 * long) / size);
  // Before the dark they are close together, every other one in front of the
  // rest. In the light a few are enough.
  for (const first of dark ? [0, 1] : [0]) {
    ctx.beginPath();
    for (let i = first; i < many; i += 2) {
      const k = from + 20 + i;
      const [u, v] = brim(mix(-0.12, 1.12, (i + 0.5 * PICK[k]) / many));
      const turn = dark ? way + Math.atan2(-u, 0.15 - v) + (TURN[k] - 0.5) * 1.4 : hang(0, 0, TURN[k]);
      stamp(ctx, dark ? whole : marks[(LONG[k] * 8) | 0], ...at(u * 1.1, v * 1.1), turn, size * (0.8 + 0.5 * LONG[k]));
    }
    ctx.fill();
    ctx.stroke();
  }
}

// Light leaves of the clump stand before the dark behind it.
function fringe(ctx, { near, kind }, { x, y, a, b, gap }, from, eye) {
  const { whole, small } = kind.leaves;
  const seen = near * eye.see(small, 2, 4);
  if (!seen || kind !== OAK) return;
  ctx.globalAlpha = seen;
  for (const first of [0, 1]) {
    ctx.beginPath();
    for (let i = first; i < 12; i += 2) {
      const k = (from + i) % MANY;
      const t = gap.way + ((i - 5.5) * 0.2 * gap.long) / a + (PICK[k] - 0.5) * 0.1;
      stamp(ctx, whole, x + Math.cos(t) * a, y + Math.sin(t) * b, t + (TURN[k] - 0.5) * 2.4, small * (0.8 + 0.5 * LONG[k]));
    }
    ctx.fill();
    ctx.stroke();
  }
}

// A crown is clumps of leaves, one in front of the other. A gap goes between
// those behind it and those before it.
function crown(ctx, t, clumps, pal, eye) {
  const { seed, near, kind: { leaves } } = t;
  const seen = sizes(leaves, eye);
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.land;
  ctx.lineWidth = HAIR * eye.px;
  let now = layer(seen);
  const over = new Path2D();
  for (const [j, m] of clumps.entries()) {
    if (m.gap) {
      lay(ctx, now, near, seen, pal, eye);
      now = layer(seen);
    }
    if (!eye.near(m.x, m.y, Math.max(m.a, m.b) + 1.6 + (m.gap ? m.gap.long : 0))) continue;
    const roll = dice(seed + 307 + j * 17);
    const front = clumps.slice(j + 1).filter((o) => Math.abs(o.x - m.x) < o.a + m.a && Math.abs(o.y - m.y) < o.b + m.b);
    if (m.gap) inside(ctx, t, m, pal, eye);
    edge(now, m, front, leaves, seen, roll, seed + j * 97);
    const from = Math.floor(roll() * MANY);
    shade(now, m, front, leaves, seen, from);
    twigs(over, leaves, m, front, roll, from);
    if (m.gap || seen.whole) {
      lay(ctx, now, near, seen, pal, eye);
      if (m.gap) fringe(ctx, t, m, seed + j * 97, eye);
      now = layer(seen);
    }
  }
  lay(ctx, now, near, seen, pal, eye);
  ctx.globalAlpha = near * eye.see(leaves.twig, 4.2, 6);
  ctx.fill(over);
  ctx.stroke(over);
}

// A round crown has a clump for each puff of its outline, and more inside.
function round(ctx, t, pal, eye) {
  const { x, y, r, seed, turn, kind } = t;
  const { wide, high, up, puffs, size, inner } = kind.crown;
  const own = dice(seed + 101);
  const clumps = [];
  const add = (u, v, s, sky) => clumps.push({ x: x + u * wide * r, y: y + (v * high - up) * r, a: s * wide * r * 1.05, b: s * high * r, sky, dark: 0.35 * ease(u * 0.6 + v * 0.7), deep: 0.55 + 0.3 * v, at: u * 0.4 + v * 0.9 });
  for (let i = 0; i < puffs; i++) {
    const m = turn + ((i + 0.5) / puffs) * TAU;
    const s = size + 0.1 * own();
    add(Math.cos(m) * (1.07 - s), Math.sin(m) * (1.07 - s), s, [Math.cos(m), Math.sin(m)]);
  }
  for (const [u, v] of inner) add(u + (own() - 0.5) * 0.18, v + (own() - 0.5) * 0.18, 0.26 + 0.13 * own());
  clumps.sort((p, q) => p.at - q.at);
  const deep = clumps.filter((m) => !m.sky);
  for (const [k, often] of [[0, 0.7], [0.5, 0.6]]) {
    const m = deep[Math.floor(deep.length * (k + 0.49 * own()))];
    const gap = { way: Math.atan2(m.y - y + r * 0.5, m.x - x) * 0.5 - 0.79 + (own() - 0.5) * 0.8, long: (0.2 + 0.1 * own()) * r, from: Math.floor(own() * 3900) };
    if (own() < often) m.gap = gap;
  }
  crown(ctx, t, clumps, pal, eye);
  if (kind === BIRCH) threads(ctx, t, clumps.filter((m) => m.at > -0.2), 1, eye);
}

// The twigs of a birch hang down like threads, those of a poplar rise.
function threads(ctx, { seed, near, kind: { leaves } }, clumps, down, eye) {
  const seen = near * eye.see(leaves.twig, 1.4, 3.4);
  if (!seen) return;
  const own = dice(seed + 131);
  const { whole } = sizes(leaves, eye);
  const put = () => {
    ctx.globalAlpha = seen * whole;
    if (whole) ctx.fill();
    ctx.globalAlpha = seen;
    ctx.stroke();
    ctx.beginPath();
  };
  ctx.beginPath();
  for (const m of clumps) {
    for (const i of [-1, 1]) {
      const [e, f, g] = [own(), own(), own()];
      const u = i * 0.4 + (e - 0.5) * 0.6;
      spray(ctx, leaves, m.x + u * m.a, m.y + Math.sqrt(1 - u * u) * m.b * (0.5 + 0.35 * f), down * (Math.PI / 2 - u * 0.5), 0.7 + 0.7 * g, u * 0.35, Math.floor(e * MANY));
      if (whole) put();
    }
  }
  put();
}

// A poplar is a tall flame: narrow clumps in rows, with all leaves turned up.
// Each row is at a height and so wide, has so many clumps, and they are so tall.
const ROWS = [[0.89, 0.26, 1, 0.085], [0.8, 0.4, 2, 0.11], [0.69, 0.52, 3, 0.12], [0.57, 0.58, 3, 0.13], [0.46, 0.58, 4, 0.13], [0.35, 0.52, 3, 0.12], [0.25, 0.4, 2, 0.1]];

function flame(ctx, t, pal, eye) {
  const { x, y, r, seed, near } = t;
  const h = r * 3.1;
  const own = dice(seed + 101);
  const clumps = [];
  for (const [up, half, n, tall] of ROWS) {
    const w = half * r - 0.25;
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : -1 + (2 * i) / (n - 1);
      const a = Math.max(0.3, w * (n === 1 ? 0.95 : 1.25 / n + 0.12) * (0.85 + 0.3 * own()));
      const b = tall * h * (0.85 + 0.35 * own());
      clumps.push({ x: x + u * Math.max(0, w - a * 0.92) + (own() - 0.5) * 0.2, y: y - h * (up + (own() - 0.5) * 0.05 - Math.abs(u) * 0.02), a, b, sky: [u, u ? 0 : -1], dark: 0.16 * (u + 0.4), deep: 0.38 + 0.2 * u });
    }
  }
  clumps.sort((p, q) => p.y - q.y);
  crown(ctx, t, clumps, pal, eye);
  threads(ctx, t, clumps, -1, eye);
  // The very top.
  ctx.globalAlpha = near;
  ctx.beginPath();
  for (const [dx, long, turn] of [[-0.12, 0.075, -0.1], [0.1, 0.085, 0.08], [0, 0.1, 0]]) spray(ctx, POPLAR.leaves, x + dx, y - h * 0.92, turn - Math.PI / 2, long * h, 0.05, seed % MANY);
  ctx.fill();
  ctx.stroke();
}

// A needle on one side of a bough: where it grows, how far it reaches from there
// and how long it is. Those on top are short.
const above = (u, side) => (side ? u < -0.35 : u > 0.35);
function needle({ bx, by, mx, my, tx, ty, u, many, long, from }, q, side) {
  const t = (q + 0.6 * PICK[(from + q) % MANY]) / many;
  const k = (from + q * 2 + side) % MANY;
  const way = Math.atan2(mix(my - by, ty - my, t), mix(mx - bx, tx - mx, t)) + (1 - 0.6 * t) * (side ? 1 : -1) * (0.8 + 0.4 * TURN[k]);
  const l = long * (0.45 + 0.55 * Math.sin(Math.PI * (0.2 + 0.72 * t))) * (above(u, side) ? 0.55 : 1) * (0.7 + 0.5 * LONG[k]);
  return [mix(mix(bx, mx, t), mix(mx, tx, t), t), mix(mix(by, my, t), mix(my, ty, t), t), Math.cos(way) * l, (Math.sin(way) + 0.3) * l, l];
}

// The edge of a bough runs along the ends of those needles that are there from
// afar, or a bit further out.
function sleeve(ctx, b, more = 0) {
  b.ends ??= Array.from({ length: Math.ceil(b.many / 2) }, (_, i) => needle(b, 2 * i, i % 2));
  const far = more / (Math.hypot(b.tx - b.mx, b.ty - b.my) || 1);
  const go = (i) => {
    const end = b.ends[i];
    const long = 1 + more / end[4];
    ctx.lineTo(end[0] + end[2] * long, end[1] + end[3] * long);
  };
  ctx.moveTo(b.bx, b.by);
  for (let i = 0; i < b.ends.length; i += 2) go(i);
  ctx.lineTo(b.tx + (b.tx - b.mx) * far, b.ty + (b.ty - b.my) * far);
  for (let i = b.ends.length - 1 - (b.ends.length % 2); i > 0; i -= 2) go(i);
  ctx.closePath();
}

// One bough, from the trunk to its tip, with needles on both sides. The upper
// ones catch the light. From afar every fourth needle is enough.
const TURNS = [0, 2, 1, 3];
function bough(ctx, b, share, near) {
  const { u, many, from } = b;
  const dark = clamp(0.5 + 0.5 * u, 0, 1);
  const deep = Math.min(1, share * 3 - 0.36);
  ctx.beginPath();
  sleeve(ctx, b);
  ctx.globalAlpha = near;
  ctx.fill();
  ctx.beginPath();
  for (let q = 0; q < many; q++) for (let side = 0; side < 2; side++) {
    const turn = TURNS[(q + 2 * side) % 4];
    if (turn > share * 4.5) continue;
    const t = (q + 0.6 * PICK[(from + q) % MANY]) / many;
    const k = (from + q * 2 + side) % MANY;
    const [e, f, g] = [PICK[k], TURN[k], LONG[k]];
    const top = above(u, side);
    if (e > (top ? 0.35 + 0.5 * dark : 0.55 + 0.45 * dark) && t > 0.3) continue;
    const grow = clamp((share - (turn + f) * 0.22) * 6, 0, 1);
    if (!grow) continue;
    const end = turn ? needle(b, q, side) : b.ends[q / 2];
    const add = (off, start, stop) => {
      const till = mix(start, stop, grow);
      ctx.moveTo(end[0] + end[2] * start + off, end[1] + end[3] * start + off * 0.5);
      ctx.lineTo(end[0] + end[2] * till + off, end[1] + end[3] * till);
    };
    add(0, top || dark > 0.6 ? 0 : 0.45 * (1 - dark) * g, 1);
    // It is dark under the boughs above, and on the right.
    if (t < 0.62 && g < (1.5 - 1.6 * t) * deep) add(0.05, 0, 0.8);
    if (t < 0.5 && g < (1.5 - 1.6 * t) * deep) add(0.1, 0, 0.8);
    if (dark > 0.55 && g < dark * 0.7 * deep) add(0.03, 0, 1);
  }
  ctx.moveTo(b.bx, b.by);
  ctx.quadraticCurveTo(b.mx, b.my, b.tx, b.ty);
  ctx.stroke();
}

function cone(ctx, x, y, turn, size, seen) {
  ctx.globalAlpha = seen;
  ctx.beginPath();
  stamp(ctx, CONE, x, y, turn, size);
  ctx.fill();
  stamp(ctx, SCALES, x, y, turn, size);
  ctx.stroke();
}

// The rows of boughs of a pine or fir, from the top down: how far they reach to
// the sides, where they end, and how deep they are.
const tiers = ({ y, r, kind: { boughs: { tall, wide, steps, rows } } }) => rows.flatMap((n, i) => {
  const [[w0, up0], [w1, up1]] = [i ? steps[2 * i - 1] : [0, 1], steps[2 * i]];
  return Array.from({ length: n }, (_, j) => ({ w: r * wide * mix(w0, w1, (j + 1) / n), low: y - r * tall * mix(up0, up1, (j + 1) / n), deep: ((up0 - up1) * r * tall) / n }));
});

// The boughs of one row, those at the sides first, as the ones in the middle
// come towards us.
function across({ x, y, r, seed, kind }, { w, low, deep }, j) {
  const { tall, needle, every } = kind.boughs;
  const own = dice(seed + 503 + j * 13);
  const n = 2 + Math.round((2 * w) / every);
  const at = Array.from({ length: n }, (_, i) => -1 + (2 * i) / (n - 1) + (i && i < n - 1 ? ((own() - 0.5) * 0.8) / n : 0));
  return at.sort((a, b) => Math.abs(b) - Math.abs(a)).map((u) => {
    const [bx, by] = [x + u * w * 0.2, Math.max(low - deep * (1.3 + 0.3 * own()), y - r * tall + 0.3)];
    const [tx, ty] = [x + u * w * (1 + 0.05 * (own() - 0.5)), low + (1 - Math.abs(u)) * 0.3 + (own() - 0.5) * 0.12];
    const from = Math.floor(own() * MANY);
    // A pine lets its boughs hang, except near the top. A fir lifts the ends.
    const [out, sag] = kind === FIR ? [0.45, 0.86] : j < 4 ? [0.4, 0.62] : [0.62, 0.3];
    const many = Math.round((kind === PINE ? 15 : 18) * Math.max(0.6, Math.hypot(tx - bx, ty - by) / 1.5));
    return { bx, by, mx: mix(bx, tx, out), my: mix(by, ty, sag), tx, ty, u, many, long: needle * clamp(w / 1.1, 0.24, 1.1), from };
  });
}

const beside = ({ bx, by, tx, ty }, eye) => eye.near((bx + tx) / 2, (by + ty) / 2, Math.hypot(tx - bx, ty - by) * 0.5 + 0.8);

// Rows of boughs from the ground up, so that the upper ones hang over the lower.
function boughs(ctx, t, pal, eye) {
  const { x, y, r, near, kind, boughs: list } = t;
  const h = r * kind.boughs.tall;
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.land;
  ctx.lineWidth = HAIR * eye.px;
  // The closer one comes the more needles there are.
  const share = clamp((eye.k / eye.dim - 1) / 21, 0.12, 1);
  const cones = kind === FIR ? near * eye.see(0.4, 4, 8) : 0;
  for (let j = list.length - 1; j >= 0; j--) for (const b of list[j]) {
    if (!beside(b, eye)) continue;
    bough(ctx, b, share, near);
    const { mx, my, tx, ty, from } = b;
    if (cones && PICK[from] < 0.13 && j > 1 && j < 8) cone(ctx, mix(mx, tx, 0.75), mix(my, ty, 0.75) + 0.05, Math.PI / 2 + (TURN[from] - 0.5) * 0.4, 0.42, cones);
  }
  // The youngest twigs at the very top.
  ctx.globalAlpha = near;
  ctx.beginPath();
  ctx.moveTo(x, y - h + 1.2);
  ctx.lineTo(x, y - h - 0.05);
  for (let i = 0; i < 9; i++) {
    const [v, l] = [y - h + 0.95 - i * 0.094, (0.3 + 0.12 * PICK[i]) * (i % 2 ? 1 : -1)];
    ctx.moveTo(x, v);
    ctx.lineTo(x + l * (0.75 - 0.05 * i), v - Math.abs(l) * 0.6);
  }
  ctx.stroke();
}

// A line of bark follows the trunk. `at(t, c)` is a spot some way up it and
// across it, from -1 on the left to 1 on the right.
const along = (ctx, at, t0, c0, t1, c1, sway = 0) => {
  ctx.moveTo(...at(t0, c0));
  ctx.quadraticCurveTo(...at((t0 + t1) / 2, (c0 + c1) / 2 + sway), ...at(t1, c1));
};

// How many lines go on something, so many pixels apart.
const lines = (size, pixels, least, most, eye) => clamp((size * eye.k) / eye.dim / pixels, least, most);

// Oak and poplar: furrows that run up the trunk, close together in the dark.
function furrows(ctx, at, wide, from, eye) {
  const many = lines(wide, 1.7, 2, 22, eye);
  for (let i = 0; i < many; i++) {
    const grow = Math.min(1, many - i);
    const c = mix(-0.88, 0.96, spread(i));
    for (let q = 0; q < 4; q++) {
      const k = (from + i * 7 + q) % MANY;
      if (PICK[k] > 0.62 + 0.55 * c) continue;
      const t = (q + 0.5 * TURN[k]) / 4;
      along(ctx, at, t, c, t + (0.16 + 0.12 * LONG[k]) * grow, c + (TURN[k] - 0.5) * 0.24, (LONG[k] - 0.5) * 0.3);
    }
  }
}

// Pine: plates like the scales of a fish.
function scales(ctx, at, wide, from, eye) {
  const rows = 10 * eye.see(wide, 4, 9);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < 4; i++) {
      const k = (from + j * 5 + i) % MANY;
      const c = -1 + (i + (j % 2) * 0.5 + 0.2 * PICK[k]) * 0.5;
      if (TURN[k] > 0.8 + 0.5 * c || c > 0.8) continue;
      const [t, right] = [j / 10 + 0.02 * LONG[k], Math.min(0.98, c + 0.44)];
      ctx.moveTo(...at(t + 0.1, c));
      ctx.bezierCurveTo(...at(t - 0.02, c + 0.02), ...at(t - 0.02, right), ...at(t + 0.08, right));
    }
  }
  furrows(ctx, (t, c) => at(t, 0.5 + 0.5 * c), wide * 0.5, from + 99, eye);
}

// Fir: smooth, with small bars across.
function bars(ctx, at, wide, from, eye) {
  const many = lines(wide, 1.2, 3, 26, eye);
  for (let i = 0; i < many; i++) {
    const k = (from + i * 3) % MANY;
    const [t, c] = [spread(i), PICK[k] ** 0.6 * 1.9 - 0.95];
    along(ctx, at, t, c, t - 0.01, Math.min(1, c + 0.25 + 0.3 * TURN[k]));
  }
  furrows(ctx, (t, c) => at(t, 0.62 + 0.38 * c), wide * 0.38, from + 99, eye);
}

// Birch: white paper that peels off in curls, with dark bars, black and rough
// at the foot.
function paper(ctx, at, wide, from, eye) {
  const many = lines(wide, 0.55, 5, 34, eye);
  for (let i = 0; i < many; i++) {
    const t = 0.1 + 0.9 * spread(i);
    along(ctx, at, t, 0.99, t - 0.012, 0.45 + 0.4 * PICK[(from + i * 3) % MANY]);
  }
  for (let i = 0; i < 4; i++) {
    const k = (from + 300 + i * 5) % MANY;
    const side = TURN[k] < 0.5 ? -1 : 1;
    const [cx, cy] = at(0.25 + 0.7 * PICK[k], side);
    const l = 0.12 + 0.12 * LONG[k];
    ctx.moveTo(cx, cy - l);
    ctx.quadraticCurveTo(cx + side * l * 1.1, cy - l * 0.7, cx + side * l * 0.8, cy + l * 0.1);
    ctx.quadraticCurveTo(cx + side * l * 0.35, cy + l * 0.2, cx + side * l * 0.45, cy - l * 0.25);
  }
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const k = (from + i * 5) % MANY;
    const seen = eye.see(0.3 + 0.4 * PICK[k], 1.5, 5);
    if (!seen) continue;
    const [t, c] = [0.12 + 0.86 * spread(i), [-1, -0.2, 0.35][i % 3]];
    lash(ctx, ...at(t, c), ...at(t + (TURN[k] - 0.5) * 0.02, Math.min(1, c + 0.35 + 0.75 * PICK[k])), (0.05 + 0.07 * LONG[k]) * seen, -0.12);
  }
  for (let i = 0; i < 9; i++) {
    const k = (from + 200 + i * 5) % MANY;
    const c = -0.9 + 1.8 * PICK[k];
    flick(ctx, ...at(0, c), ...at(0.05 + 0.13 * TURN[k], c * 0.9), 0.1, 0.1);
  }
  ctx.fill();
  ctx.beginPath();
}

// A trunk, from its roots up to where it goes into the crown. Says where a spot
// on it is.
function trunk(ctx, { x, y, r, seed, near, kind }, pal, eye) {
  const { bark, dark, ...parts } = kind.trunk;
  const [foot, neck, tall, reach] = [parts.foot * r, parts.neck * r, parts.tall * r, parts.roots * r];
  const own = dice(seed + 151);
  const [lean, sway] = [(own() - 0.5) * 0.09 * r, (own() - 0.5) * 0.05 * r];
  const at = (t, c) => {
    const flare = Math.max(0, 1 - (t * tall) / (0.24 * r)) ** 2.5;
    const w = mix(foot, neck, t) * (1 + 0.45 * flare);
    return [x + lean * t * t + sway * Math.sin(3 * t) + c * w, y - t * tall + (1 - c * c) * foot * 0.4 * flare];
  };
  // The roots go into the ground in a point.
  const low = (0.14 * r) / tall;
  const body = new Path2D();
  trace(body, [1, 0.75, 0.5, 0.3, low].flatMap((t) => at(t, -1)));
  const places = [-1, -0.4, 0.3, 1].map((c) => c + (own() - 0.5) * 0.16);
  const roots = places.map((c, i) => {
    const long = reach * (0.7 + 0.6 * own()) * (0.55 + 0.45 * Math.abs(c));
    const [bx, by] = at(0, c);
    const [tx, ty] = [bx + c * long, by + long * (0.16 + 0.5 * (1 - Math.abs(c)))];
    if (!i) body.quadraticCurveTo(...at(low * 0.15, -1), tx, ty);
    else body.quadraticCurveTo(mix(bx, tx, 0.2) - foot * 0.12, mix(by, ty, 0.3), tx, ty);
    if (i < 3) body.quadraticCurveTo(mix(bx, tx, 0.4) + foot * 0.14, ty + 0.01 * r, ...at(0.05, (c + places[i + 1]) / 2));
    else body.quadraticCurveTo(...at(low * 0.15, 1), ...at(low, 1));
    return [tx, ty, ...at(0.1 + 0.25 * own(), c * 0.8)];
  });
  trace(body, [0.3, 0.5, 0.75, 1].flatMap((t) => at(t, 1)), true);
  ctx.globalAlpha = near;
  ctx.fillStyle = pal.land;
  ctx.fill(body);
  ctx.fillStyle = pal.ink;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = HAIR * eye.px;
  const from = Math.floor(own() * 3500);
  ctx.beginPath();
  bark(ctx, at, 2 * foot, from, eye);
  // It is dark under the crown.
  const many = lines(2 * neck, 1.3, 3, 24, eye);
  for (let i = 0; i < many; i++) {
    const c = 1.9 * spread(i) - 0.95;
    along(ctx, at, 1, c, 1 - (dark * r * (0.6 + 0.25 * c + 0.3 * PICK[from + i])) / tall, c * 0.98);
  }
  for (const [tx, ty, bx, by] of roots) {
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(mix(tx, bx, 0.7), mix(ty, by, 0.2), bx, by);
  }
  ctx.stroke();
  // And between the roots.
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const c = (places[i] + places[i + 1]) / 2;
    const [px, py] = at(0.02, c);
    for (const k of [-1, 0, 1]) flick(ctx, px + k * 0.15 * foot, py, ...at(0.05 + 0.07 * PICK[from + i * 3 + k + 1], c + k * 0.08), 0.1 * foot);
  }
  ctx.fill();
  twice(ctx, body, 0.35 * eye.px);
  return at;
}

// Its shadow falls to the right, in rows of dashes with light between them from
// the gaps in the leaves. It is darkest at the foot.
function shadow(ctx, { x, y, r, seed, near }, pal, eye) {
  const [a, b, line] = [r * 0.82, r * 0.19, r * 0.017];
  const [cx, cy] = [x + r * 0.62, y + r * 0.13];
  ctx.fillStyle = pal.shade;
  ctx.globalAlpha = near * 0.7;
  ctx.beginPath();
  for (let i = 0; i <= 18; i++) {
    const [t, k] = [(i / 18) * TAU, (seed + (i % 18)) % MANY];
    const spot = [cx + Math.cos(t) * a * (0.9 + 0.2 * PICK[k]), cy + Math.sin(t) * b * (0.85 + 0.4 * TURN[k])];
    if (!i) ctx.moveTo(...spot);
    else ctx.quadraticCurveTo(cx + Math.cos(t - 0.17) * a * 1.2, cy + Math.sin(t - 0.17) * b * 1.3, ...spot);
  }
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = HAIR * eye.px;
  // Closer there are more rows, between the others.
  for (const [from, to, half, row, off] of [[0, 26, 0.08, 8, 0], [26, 70, 0.065, 8, 4], [70, 170, 0.045, 4, 2], [170, 360, 0.03, 2, 1]]) {
    const seen = off ? eye.see(off * line, 1, 2) : 1;
    if (!seen) break;
    ctx.beginPath();
    for (let i = from; i < to; i++) {
      const k = (seed + i) % MANY;
      const [u, v] = [LEFT[k], DOWN[k]];
      const d = u * u + v * v;
      if (d > 1 || PICK[k] > 0.85 - 0.4 * d - 0.4 * u) continue;
      const long = r * half * (1 + 1.4 * TURN[k]);
      const [dx, dy] = [cx + u * a, cy + (Math.round((v * b) / line / row) * row + off) * line];
      ctx.moveTo(dx - long, dy);
      ctx.lineTo(dx + long, dy + (LONG[k] - 0.5) * 0.05);
    }
    ctx.globalAlpha = near * seen;
    ctx.stroke();
  }
}

// Tufts of grass, around the blades one sees from afar.
function tufts(ctx, { seed, near, grass }, pal, eye) {
  const more = eye.see(0.085, 0.4, 0.8);
  const wide = Math.min(Math.max(0.045, 0.5 * eye.px), 0.85 * eye.px);
  ctx.beginPath();
  for (const [j, [x, y]] of grass.entries()) {
    for (let i = 0; i < 11; i++) {
      if (i % 3 && !more) continue;
      const k = (seed + j * 50 + i) % MANY;
      const lean = (i - 5) * 0.11 + 0.25 * (LONG[k] - 0.5);
      const [a, b] = [x + 0.2 + (i - 5) * 0.085, y + 0.08 * PICK[k]];
      const tall = (0.35 + 0.85 * TURN[k] ** 1.6) * (i % 3 ? more : 1);
      flick(ctx, a, b, a + lean * tall * 1.3, b - tall, wide, lean * 0.35);
    }
  }
  ctx.globalAlpha = near;
  ctx.fillStyle = pal.ink;
  ctx.fill();
}

// What fell down: leaves and cones.
function litter(ctx, { x, y, r, seed, near, kind }, pal, eye) {
  const seen = near * eye.see(0.3, 5, 7);
  if (!seen) return;
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.land;
  ctx.lineWidth = HAIR * eye.px;
  for (let i = 0; i < (kind.leaves ? 8 : 5); i++) {
    const k = (seed + 900 + i * 3) % MANY;
    const spot = [x + mix(-1.25, 1.6, PICK[k]) * r, y + mix(0.02, 0.42, TURN[k]) * r, LONG[k] * TAU];
    if (!kind.leaves) {
      cone(ctx, ...spot, kind === PINE ? 0.28 : 0.34, seen);
      continue;
    }
    const size = (kind === OAK ? 0.36 : 0.24) * (0.8 + 0.4 * TURN[k]);
    ctx.globalAlpha = seen;
    ctx.beginPath();
    stamp(ctx, kind.leaves.whole, ...spot, size);
    ctx.fill();
    stamp(ctx, RIB, ...spot, size);
    ctx.stroke();
  }
}

// Now and then there is something to find in a tree or under it. Each is drawn
// around its foot, ten units long.
const find = (ctx, x, y, size, eye, draw) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 10, size / 10);
  ctx.lineWidth = (HAIR * eye.px * 10) / size;
  draw();
  ctx.restore();
};

const ink = (ctx, line, color) => {
  const path = new Path2D(line);
  ctx.fillStyle = color;
  ctx.fill(path);
  ctx.stroke(path);
};

const dot = (ctx, x, y, r, color) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
};

const ring = (ctx, x, y, r) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
};

const ways = (ctx, list) => {
  ctx.beginPath();
  for (const line of list) trace(ctx, line);
  ctx.stroke();
};

// An owl looks out of a hollow.
function owl(ctx, { at }, pal, eye) {
  find(ctx, ...at(0.36, -0.05), 0.78, eye, () => {
    ctx.fillStyle = pal.land;
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.6, 4.9, 0.1, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    ctx.ellipse(0.2, 0.2, 2.75, 4, 0.1, 0, TAU);
    ctx.fill();
    ink(ctx, 'M-2-2.4C-1.4-1.8 1.4-1.8 2-2.4C2.5-1 2.4 1.5 2.1 3.6C1 4.3-.9 4.3-1.9 3.6C-2.3 1.5-2.5-1-2-2.4Z', pal.dye('hound'));
    for (const x of [-0.95, 0.95]) dot(ctx, x, -0.7, 0.82, pal.dye('corn'));
    for (const x of [-0.95, 0.95]) {
      ring(ctx, x, -0.7, 0.82);
      dot(ctx, x, -0.7, 0.46, pal.ink);
    }
    ink(ctx, 'M-.3-.2L0 .65L.3-.2Z', pal.ink);
    ways(ctx, [[-1, 1.2], [0, 1.4], [1, 1.2], [-0.5, 2.2], [0.5, 2.2], [0, 3], [-1.1, 2.9], [1.1, 2.9]].map(([x, y]) => [x - 0.35, y, x, y + 0.4, x + 0.35, y]));
  });
}

// A child on a swing, who holds on with both hands.
const SWUNG = { hip: [-0.15, -0.55], tilt: -0.12, feet: [[2.0, 1.35], [2.25, 1.1]], hands: [[1.25, -2.7], [-1.3, -2.5]] };
const RIDES = among(
  clad({ hat: 'bare', hair: 'copper', young: true, sleeves: 'card' }, 'madder', SWUNG),
  clad({ hat: 'bare', hair: 'straw', young: true, hose: 'card' }, 'woad', SWUNG),
  clad({ hat: 'cap', cloth: 'russet', skin: 2, young: true, sleeves: 'card' }, 'moss', SWUNG),
);

// A swing, and often a child on it.
function swing(ctx, { x, y, r, seed }, pal, eye, roll) {
  const long = (0.95 * r - 0.55) / 0.075;
  const lean = 0.05 + 0.14 * roll();
  const [u, v] = [x - r * 0.62, y - 0.95 * r];
  const rides = roll() >= 0.35;
  find(ctx, u, v, 0.75, eye, () => {
    ctx.rotate(lean);
    ctx.translate(0, long);
    ways(ctx, [[-1.9, -long, -1.9, 0], [1.9, -long, 1.9, 0]]);
    ink(ctx, 'M-2.8-.3L2.8-.3L2.8.4L-2.8.4Z', pal.dye('pale'));
  });
  if (!rides || stand(ctx, RIDES, u - Math.sin(lean) * long * 0.075, v + Math.cos(lean) * long * 0.075, pal, eye, { size: 0.75, seed, wide: 0 })) return;
  find(ctx, u, v, 0.75, eye, () => {
    ctx.rotate(lean);
    ctx.translate(0, long);
    ink(ctx, 'M-.9-.4L1-.4C2.2-.2 2.9 1.4 3.3 3L4.3 3.2L4.2 3.8L2.4 3.8C2 2.2 1.6 1.2.8 1C-.2.9-1.1.5-.9-.4Z', pal.land);
    ink(ctx, 'M-1.3-.2C-1.4-2.4-1-4.3-.2-4.8C.8-4.7 1.3-2.5 1.4-.3Z', pal.land);
    ways(ctx, [[0.2, -4, 1.9, -3.5], [-0.5, -4, -1.8, -3.6], [0.5, -3.6, 0.9, -0.6], [0.7, -2.8, 1, -0.6], [0.9, -2, 1.2, -0.6]]);
    dot(ctx, 0.1, -6.1, 1.2, pal.land);
    ring(ctx, 0.1, -6.1, 1.2);
    ink(ctx, 'M1.1-6.8C.7-7.9-1-8-1.3-6.6C-1.9-5.9-2.6-5.7-3-5C-2-4.8-1.1-5-.9-5.8C-.7-6.7.3-7 1.1-6.8Z', pal.ink);
  });
}

// Wild bees and their hive.
function hive(ctx, { x, y, r }, pal, eye, roll) {
  find(ctx, x - r * 0.48, y - 0.52 * r, 0.8, eye, () => {
    ways(ctx, [[-0.7, -9, -0.5, 0.4], [0.7, -9, 0.5, 0.4]]);
    ink(ctx, 'M0 0C2.4 0 3.8 2 3.7 4.4C3.6 6.8 2 8.6 0 8.8C-2 8.6-3.6 6.8-3.7 4.4C-3.8 2-2.4 0 0 0Z', pal.dye('straw'));
    ctx.beginPath();
    for (const [v, w] of [[1.4, 2.7], [2.9, 3.5], [4.4, 3.7], [5.9, 3.3], [7.3, 2.3]]) {
      ctx.moveTo(-w, v);
      ctx.quadraticCurveTo(0, v + 1, w, v);
      for (let u = w * 0.15; u < w * 0.95; u += 0.55) {
        ctx.moveTo(u, v + 0.7 - 0.5 * (u / w) ** 2);
        ctx.lineTo(u - 0.2, v - 0.6);
      }
    }
    ctx.stroke();
    dot(ctx, -0.7, 6, 0.85, pal.ink);
    for (let i = 0; i < 9; i++) {
      const [a, d] = [roll() * TAU, 5 + 5 * roll()];
      const [u, v] = [Math.cos(a) * d, 5 + Math.sin(a) * d * 0.7];
      dot(ctx, u, v, 0.36, pal.ink);
      ways(ctx, [[u - 0.5, v - 0.75, u, v, u + 0.4, v - 0.8]]);
    }
  });
}

// A nest with young that cry for food.
function nest(ctx, { x, y, r, kind }, pal, eye, roll) {
  const [nx, ny] = kind === OAK ? [x - 0.3 * r, y - 1.6 * r] : [x - 0.1 * r, y - 1.75 * r];
  find(ctx, nx, ny, 1, eye, () => {
    for (const [u, s] of [[-1.9, 0.9], [1.7, 0.85], [0, 1]]) {
      const v = -3.1 * s - 0.6;
      dot(ctx, u, v, 1.15 * s, pal.dye('hound'));
      ring(ctx, u, v, 1.15 * s);
      ink(ctx, `M${u - 0.5} ${v - 0.8}L${u - 0.75} ${v - 2.7}L${u} ${v - 1.4}L${u + 0.75} ${v - 2.6}L${u + 0.5} ${v - 0.8}`, pal.dye('corn'));
      dot(ctx, u - 0.45, v - 0.2, 0.2, pal.ink);
    }
    ink(ctx, 'M-4.6-2.9C-4 .4-2 1.3 0 1.3C2.2 1.3 4.1 .3 4.6-2.9C2-2-2-2-4.6-2.9Z', pal.dye('pale'));
    ctx.beginPath();
    for (let i = 0; i < 26; i++) {
      const v = -2.7 + 3.9 * roll();
      const w = 4.6 * Math.sqrt(Math.max(0.05, 1 - ((v + 2.6) / 4.1) ** 2));
      const u = (roll() * 2 - 1.3) * w * 0.8;
      ctx.moveTo(u, v + roll() * 0.4);
      ctx.quadraticCurveTo(u + 1, v + 0.5, u + 2 + roll(), v - 0.5 + roll() * 0.6);
    }
    ctx.stroke();
    ways(ctx, [[-4.2, -2.6, -5.8, -3.4], [4.1, -2.4, 5.7, -3.5], [3.6, -0.6, 5.2, 0.2], [-3.6, -0.7, -5, 0.3]]);
  });
}

// A squirrel with an acorn.
function squirrel(ctx, { x, y, r }, pal, eye) {
  find(ctx, x - r * 0.55, y + 0.12 * r, 0.75, eye, () => {
    ink(ctx, 'M1.5-.2C4.1-.4 5-2.6 4.3-4.7C3.7-6.6 3.6-8 4.7-8.8C5.9-9.6 7.4-8.6 7.2-7C7.1-6.2 6.6-5.8 6.2-5.9C7.5-3.8 6.9.1 2.7.2Z', pal.dye('copper'));
    ink(ctx, 'M-3-6.5C-2.7-7.6-1.7-8.3-.9-8.1L-.7-9.3L0-7.9C.9-7.2.9-6.1.6-5.4C2.1-4.4 2.6-2 1.9-.1L-2.5 0C-2.8-.6-1.9-.9-1.2-.9C-1.5-1.7-1.5-2.5-1.3-3.1L-2.7-3.6C-3-4.1-2.5-4.6-1.5-4.6C-1.2-5.2-1.5-5.5-2-5.7C-2.6-5.7-3.1-6-3-6.5Z', pal.dye('copper'));
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const k = Math.sin((i / 8) * 3);
      ctx.moveTo(4.6 + 1.3 * k, -0.8 - i * 0.82);
      ctx.quadraticCurveTo(5.3 + k, -1.2 - i * 0.8, 5.7 + k, -1.9 - i * 0.75);
      if (i > 5) continue;
      ctx.moveTo(1 + 0.12 * i, -4.6 + i * 0.7);
      ctx.lineTo(1.7 + 0.1 * i, -3.9 + i * 0.66);
    }
    ctx.stroke();
    dot(ctx, -1.5, -7, 0.32, pal.ink);
    ink(ctx, 'M-3.6-4.9C-3.9-3.9-3.4-3.1-3-3C-2.6-3.1-2.3-3.9-2.6-4.9Z', pal.dye('corn'));
    ink(ctx, 'M-3.8-4.9C-3.6-5.7-2.6-5.7-2.4-4.9Z', pal.dye('walnut', pal.ink));
  });
}

// Somebody small lives between the roots.
function door(ctx, { at }, pal, eye) {
  find(ctx, ...at(0, -0.1), 0.8, eye, () => {
    ink(ctx, 'M-2.9.3L-2.9-3.6C-2.8-7.6 2.8-7.6 2.9-3.6L2.9.3Z', pal.dye('pale'));
    ink(ctx, 'M-2.1.2L-2.1-3.5C-2-6.4 2-6.4 2.1-3.5L2.1.2Z', pal.red);
    ways(ctx, [[-0.7, 0.2, -0.7, -5.5], [0.7, 0.2, 0.7, -5.5], [-2.9, -3.4, -2.1, -3.4], [2.1, -3.4, 2.9, -3.4], [-1.7, -6.3, -1.3, -5.3], [1.7, -6.3, 1.3, -5.3], [-2.1, -1.2, -0.9, -1.2], [-2.1, -4, -0.9, -4]]);
    dot(ctx, 1.4, -2.4, 0.32, pal.dye('corn'));
    ink(ctx, 'M-3.6.2L3.6.2L4 1.3L-4 1.3Z', pal.dye('stone'));
  });
}

// Logs, and the axe that made them.
function logs(ctx, { x, y, r }, pal, eye) {
  find(ctx, x - r * 0.75, y + 0.16 * r, 0.95, eye, () => {
    for (const [u, v] of [[-3.6, -1.5], [-0.5, -1.5], [2.6, -1.5], [-2, -4.1], [1.1, -4.1]]) {
      ink(ctx, `M${u - 0.3} ${v - 1.5}L${u + 3.7} ${v - 2.5}Q${u + 5.4} ${v - 1.2} ${u + 4} ${v + 0.5}L${u + 0.3} ${v + 1.5}Z`, pal.dye('pale'));
      ways(ctx, [[u + 1.7, v + 0.2, u + 4.1, v - 0.5], [u + 1.8, v + 0.7, u + 4.2, v], [u + 1.5, v - 0.5, u + 3.9, v - 1.2]]);
      dot(ctx, u, v, 1.42, pal.dye('cut'));
      for (const k of [1.42, 0.9, 0.42]) ring(ctx, u, v, k);
      ways(ctx, [[u, v, u + 0.9, v - 1]]);
    }
    ink(ctx, 'M-1.7-9.6L-1.1-9.8L1.3-5.2L.7-4.9Z', pal.dye('cut'));
    ink(ctx, 'M.2-5.9L2-6.5C2.6-5.4 2.5-4.4 1.9-3.7L.4-4.6Z', pal.dye('steel', pal.ink));
  });
}

// Mistletoe grows in balls where birds left the seed.
function mistletoe(ctx, { x, y, r }, pal, eye, roll) {
  for (const [u, up] of [[-0.24, 1.9], [0.22, 1.35], [-0.12, 1]]) {
    find(ctx, x + (u + 0.1 * roll()) * r, y - (up + 0.2 * roll()) * r, 0.75 + 0.35 * roll(), eye, () => {
      dot(ctx, 0, 0, 4.4, pal.dye('moss'));
      ctx.beginPath();
      for (let i = 0; i < 70; i++) {
        const [a, d] = [i * 2.4, 4.7 * Math.sqrt((i + 0.5) / 70)];
        const [c, s] = [Math.cos(a), Math.sin(a)];
        if (c * 0.6 + s * 0.8 < 0.1 && d < 3.3 && i % 3) continue;
        // Pairs of narrow leaves, all away from the middle.
        ctx.moveTo(c * (d + 1.3) - s * 0.75, s * (d + 1.3) + c * 0.75);
        ctx.quadraticCurveTo(c * (d + 0.3) - s * 0.5, s * (d + 0.3) + c * 0.5, c * (d - 0.6), s * (d - 0.6));
        ctx.quadraticCurveTo(c * (d + 0.3) + s * 0.5, s * (d + 0.3) - c * 0.5, c * (d + 1.3) + s * 0.75, s * (d + 1.3) - c * 0.75);
      }
      ctx.stroke();
      for (const [a, b] of [[-1.7, -1.2], [0.2, -2.3], [0.3, 0.6], [-2.4, 1.1]]) {
        dot(ctx, a, b, 0.55, pal.dye('linen', pal.card));
        ring(ctx, a, b, 0.55);
      }
    });
  }
}

// A woodpecker at work.
function woodpecker(ctx, { at }, pal, eye) {
  find(ctx, ...at(0.34, -1), 0.85, eye, () => {
    ink(ctx, 'M.6-7.3L-1-7.9C-1.6-9.1-3.4-8.8-3.6-7.3C-3.7-6.1-4.4-5.3-4.5-3.8C-4.6-2-3.3-.7-2-.1L.2 2.6L-.4-.6C-.8-1.8-.7-2.8-.9-4C-1-5.2-1.2-5.9-.9-6.6Z', pal.dye('linen'));
    ink(ctx, 'M-3.5-6.7C-4.6-5.4-4.9-3.4-3.9-1.8L-2-.1L.1 2.4C-1.5-.4-2.3-2.4-2.5-4.6Z', pal.ink);
    ink(ctx, 'M-1.2-8.1C-1.7-9.2-3.3-8.9-3.6-7.4C-2.9-8-2-8.3-1.2-8.1Z', pal.red);
    dot(ctx, -1.9, -7.4, 0.3, pal.ink);
    ways(ctx, [[-1.1, -2.2, 0.5, -2.5], [-1.1, -2.2, 0.4, -1.5]]);
    ctx.strokeStyle = pal.land;
    ways(ctx, [[-4.3, -4.5, -2.8, -4.85], [-4, -3.3, -2.5, -3.65], [-3.4, -2.1, -1.9, -2.45]]);
  });
}

// Two people were here, long ago.
function heart(ctx, { at }, pal, eye) {
  find(ctx, ...at(0.42, 0), 0.8, eye, () => {
    ctx.fillStyle = pal.land;
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.2, 3.6, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth *= 1.5;
    ink(ctx, 'M0 2.6C-1.6 1.2-2.5 0-2.4-1.2C-2.3-2.6-.8-2.8 0-1.4C.9-2.8 2.4-2.5 2.4-1.1C2.4 .1 1.5 1.3 0 2.6Z', pal.land);
    ctx.lineWidth /= 1.5;
    ways(ctx, [[-3.2, 1.5, -1.5, 0.6], [1.4, -0.9, 3.2, -1.8], [2.4, -2, 3.2, -1.8, 2.9, -1], [-3.3, 0.8, -2.7, 1.2, -2.7, 1.9]]);
  });
}

// Toadstools in the moss.
function toadstools(ctx, { x, y, r }, pal, eye, roll) {
  find(ctx, x - r * 0.42, y + 0.1 * r, 0.75, eye, () => {
    for (const [u, s] of [[-2.6, 0.8], [2.7, 0.66], [0, 1.15], [4.4, 0.42]]) {
      const v = 0.5 * roll();
      const at = (list) => list.map((k, i) => (i % 2 ? v : u) + k * s);
      const [a, b, c, d, e, f, g, h] = at([-0.45, -2.1, -0.35, -0.8, -0.75, 0, 0.75, 0]);
      ink(ctx, `M${a} ${b}Q${c} ${d} ${e} ${f}L${g} ${h}Q${u + 0.4 * s} ${d} ${u + 0.45 * s} ${b}Z`, pal.dye('linen'));
      ink(ctx, `M${u - 2.1 * s} ${v - 2.3 * s}C${u - 2 * s} ${v - 4.7 * s} ${u + 2 * s} ${v - 4.7 * s} ${u + 2.1 * s} ${v - 2.3 * s}Q${u} ${v - 1.7 * s} ${u - 2.1 * s} ${v - 2.3 * s}Z`, pal.red);
      for (const [p, q, k] of [[-0.9, -3.1, 0.3], [0.2, -3.6, 0.34], [1, -2.9, 0.26], [0, -2.6, 0.22]]) dot(ctx, u + p * s, v + q * s, k * s, pal.dye('linen'));
    }
  });
}

// A crow on the very top.
function crow(ctx, { x, y, r }, pal, eye) {
  find(ctx, x, y - 3.1 * r - 0.05, 0.75, eye, () => {
    ways(ctx, [[-0.6, -0.8, -0.5, 0.8], [0.7, -0.8, 0.6, 0.8]]);
    ink(ctx, 'M-5.4-6.2L-3.7-7C-3.2-8.1-1.7-8.3-1.1-7.3C-.4-6.3 1-5.7 2.2-4.3C3.4-2.9 5.2-1.7 6.8-.5L5-.7L5.3.2L3-.9C1.4-.2-.8-.4-1.8-1.7C-2.9-3.2-2.7-5-3.4-6Z', pal.ink);
    dot(ctx, -2.5, -7.1, 0.36, pal.land);
    ctx.strokeStyle = pal.land;
    ways(ctx, [[-0.9, -4.9, 1.2, -3.6, 3.6, -1.7], [-1, -3.6, 0.9, -2.5, 2.6, -1.4]]);
  });
}

// The find of this tree, if it has one: below the crown, or in it.
function look(ctx, t, where, pal, eye) {
  const seen = eye.see(0.6, 6, 11);
  if (!seen) return;
  const roll = dice(t.seed + 911);
  const { often, low, high } = t.kind.finds;
  if (roll() > often) return;
  const i = Math.floor(roll() * (low.length + high.length));
  const it = where === 'low' ? low[i] : high[i - low.length];
  if (!it) return;
  ctx.globalAlpha = seen;
  ctx.strokeStyle = pal.ink;
  // Each has the color of the tree at first, and its own up close.
  const warm = warmth(eye);
  it(ctx, t, { ...pal, dye: (name, flat = pal.land) => dyed(flat, name, warm, pal) }, eye, roll);
}

// The outline, as one sees it from afar. `lift` raises the foot of a pine, and `way` is
// -1 to go around it the other way.
function outline(ctx, { x, y, r, turn, kind }, slim = 1, lift = 0, way = 1) {
  const w = r * slim;
  if (kind.boughs) {
    const { tall, wide, steps } = kind.boughs;
    const h = r * tall;
    const foot = steps.length - 1;
    const go = (i, side) => ctx.lineTo(x + side * way * w * steps[i][0] * wide, y - h * (steps[i][1] + (i < foot ? 0 : lift)));
    ctx.moveTo(x, y - h);
    for (let i = 0; i <= foot; i++) go(i, 1);
    for (let i = foot; i >= 0; i--) go(i, -1);
    ctx.closePath();
  } else if (kind === POPLAR) {
    const [h, half] = [r * 3.1, way * w];
    ctx.moveTo(x, y - h);
    ctx.bezierCurveTo(x + half * 0.85, y - h * 0.72, x + half * 0.7, y - h * 0.2, x, y - h * 0.14);
    ctx.bezierCurveTo(x - half * 0.7, y - h * 0.2, x - half * 0.85, y - h * 0.72, x, y - h);
  } else {
    // Round crowns made of small puffs. A birch is slimmer, on a long pale trunk.
    const { wide, high, up, puffs } = kind.crown;
    const [rx, ry, cy] = [w * wide, w * high, y - r * up];
    for (let i = 0; i <= puffs; i++) {
      const a = turn + way * (i / puffs) * 2 * Math.PI;
      const [px, py] = [x + Math.cos(a) * rx, cy + Math.sin(a) * ry];
      if (!i) ctx.moveTo(px, py);
      else {
        const m = a - (way * Math.PI) / puffs;
        ctx.quadraticCurveTo(x + Math.cos(m) * rx * 1.42, cy + Math.sin(m) * ry * 1.42, px, py);
      }
    }
  }
}

// A rim of light keeps a tree apart from what is behind. Around a pine or a fir
// it is as thin as a needle and follows every bough, so that one sees through
// below and between them. Up close there is none: what is behind has another color there,
// and the leaves hide it.
function rim(ctx, t, eye) {
  const { x, y, r, kind, boughs: list } = t;
  const close = eye.see(0.62, 9, 16);
  ctx.globalAlpha = list ? eye.see(0.1, 0.5, 1) : t.near;
  if (!ctx.globalAlpha) return;
  ctx.beginPath();
  if (list) {
    const top = y - r * kind.boughs.tall;
    trace(ctx, [x, top - 0.25 + 0.2 * close, x + 0.4 - 0.15 * close, top + 1, x - 0.4 + 0.15 * close, top + 1]);
    ctx.closePath();
    // All but these have other boughs behind them.
    list.forEach((row, j) => (j < list.length - 1 ? row.slice(0, 2) : row).forEach((b) => beside(b, eye) && sleeve(ctx, b, 0.1 * (1 - close))));
  } else outline(ctx, t, 1 + 0.1 / r - 0.2 * close);
  ctx.fill();
}

// A few strokes for shade, and leaves on the bright side. From afar they are the same on
// every tree of a kind.
function strokes(ctx, { x, y, r, seed, kind }, roll, more) {
  ctx.beginPath();
  if (kind.boughs) {
    const { tall, wide } = kind.boughs;
    const h = r * tall;
    for (const b of [0.16, 0.26, 0.4, 0.5, 0.64]) {
      ctx.moveTo(x + r * 0.06, y - h * b);
      ctx.lineTo(x + r * wide * (0.72 - b * 0.7), y - h * (b - 0.02));
    }
  } else if (kind === POPLAR) {
    const h = r * 3.1;
    for (let i = 0; i < 5; i++) {
      const b = 0.26 + i * 0.12;
      ctx.moveTo(x + r * 0.05, y - h * b);
      ctx.quadraticCurveTo(x + r * 0.25, y - h * (b + 0.03), x + r * 0.46 * Math.sin(Math.PI * (b + 0.12)), y - h * (b + 0.08));
    }
  } else {
    const { wide, high, up } = kind.crown;
    const [rx, ry, cy] = [r * wide, r * high, y - r * up];
    const own = (i) => more * (PICK[(seed + i) % MANY] - 0.5);
    for (let i = 0; i < 4; i++) {
      const u = 0.24 * i + 0.16 * own(i);
      ctx.moveTo(x + rx * (0.05 + u), cy - ry * (0.4 - 0.14 * i + 0.44 * own(i + 7)));
      ctx.lineTo(x + rx * (-0.02 + u + 0.16 * own(i + 3)), cy + ry * (0.74 - 0.18 * i + 0.36 * own(i + 11)));
    }
    for (let i = 0; i < 2; i++) {
      const [a, b] = [x - rx * (0.25 + 0.35 * roll()), cy - ry * 0.4 * roll()];
      ctx.moveTo(a - 0.7, b);
      ctx.quadraticCurveTo(a, b - 0.9, a + 0.7, b);
    }
  }
}

// More of them grow as one comes closer, each in its own time, so that a tree
// does not look hollow before its leaves are there. Few are on the bright side.
function finer(ctx, { x, y, r, seed, kind, rows }, much) {
  let i = seed % MANY;
  const put = (px, py, dx, dy, sag) => {
    i = (i + 1) % MANY;
    const long = clamp(2.6 * much - 1.6 * PICK[i]) * (0.6 + 0.7 * LONG[i]);
    if (long < 0.05) return;
    ctx.moveTo(px, py);
    if (sag) ctx.quadraticCurveTo(px + 0.55 * dx * long, py + sag * long, px + dx * long, py + dy * long);
    else ctx.lineTo(px + dx * long, py + dy * long);
  };
  if (rows) rows.forEach(({ w, low, deep }, j) => NEEDLES[j % 2].forEach((u) => put(x + u * w * 0.72, low - 0.62 * deep, 0.2 * u * w, 0.62 * deep)));
  else for (const [u, v, dx, dy, sag] of kind.sown) put(x + u * r, y + v * r, dx * r, dy * r, sag * r);
}

// The foot from afar: a shadow, grass, and a trunk of a line or two.
function foot(ctx, { x, y, r, kind, grass, grown }, pen) {
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    ctx.moveTo(x + r * 0.15, y + 0.25 + i * 0.5);
    ctx.lineTo(x + r * (1.25 - i * 0.28), y + 0.25 + i * 0.5);
  }
  for (const [a, b] of grass) {
    ctx.moveTo(a, b);
    ctx.lineTo(a - 0.35 * grown, b - 1.2 * grown);
    ctx.moveTo(a + 0.45, b);
    ctx.lineTo(a + 0.45 + 0.45 * grown, b - grown);
  }
  ctx.lineWidth = 0.3 * pen;
  ctx.stroke();
  ctx.beginPath();
  if (kind === BIRCH) ctx.rect(x - r * 0.1, y - r * 1.4, r * 0.2, r * 1.4);
  else if (kind === OAK) {
    ctx.moveTo(x - r * 0.12, y);
    ctx.lineTo(x - r * 0.08, y - r * 0.8);
    ctx.moveTo(x + r * 0.14, y);
    ctx.lineTo(x + r * 0.08, y - r * 0.8);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - r * (kind === POPLAR ? 0.5 : 0.6));
  }
  ctx.lineWidth = 0.55 * pen;
  ctx.stroke();
}

// How large a tree is, and what its crown is like.
function grow({ x, y, w, kb = 4, seed, breed = 0 }) {
  const kind = KINDS[breed];
  const roll = dice(seed);
  const r = Math.min(5.6, w * 0.36) * (0.78 + 0.1 * Math.log2(1 + kb)) * (0.85 + 0.3 * roll());
  return { x, y, r, seed, kind, turn: kind.crown ? roll() * 6 : 0, roll };
}

// Adds to a path what a tree hides of those who pass behind it: its crown, and the trunk
// below that. It goes around them the same way as the coast goes around the land.
export function screen(path, f) {
  const t = grow(f);
  const { x, y, r, kind } = t;
  outline(path, t, kind.boughs ? 0.76 : 0.94, 0, -1);
  const low = kind.boughs ? r * kind.boughs.tall * Math.min(...kind.boughs.steps.map(([, b]) => b)) : kind === POPLAR ? 0.44 * r : r * (kind.crown.up - kind.crown.high);
  path.rect(x + 0.1 * r, y - low, -0.2 * r, low);
}

// `cut` is for one that is cut out and stood up, so nothing around its foot is drawn.
export function tree(ctx, f, pal, eye) {
  const { pen, zoom } = eye;
  const { x, y, r, seed, kind, turn, roll } = grow(f);
  // Grass grows around it as one comes closer.
  const grown = clamp((zoom - 1.6) / 0.6);
  const blade = dice(seed + 1);
  const grass = Array.from({ length: grown ? 3 : 0 }, () => [x + (blade() - 0.5) * r * 3.4, y + blade() * r * 0.7]);
  // The lines of old go as leaves can be made out.
  const seen = Math.min(eye.see(0.62, 1.5, 2.15), eye.see(r * 2.9, 19, 30));
  const [near, far] = [Math.min(1, seen * 1.25), Math.min(1, (1 - seen) * 1.25)];
  if (near && !eye.near(x, y - 0.9 * r, 2.35 * r + 1.6)) return;
  const more = Math.min(clamp((zoom - 2.05) / 1.35), eye.see(r * 2.9, 12, 21));
  const t = { x, y, r, seed, kind, turn, grass, grown, near, rows: (near || more) && kind.boughs && tiers({ y, r, kind }) };

  ctx.globalAlpha = far;
  ctx.strokeStyle = pal.ink;
  if (far) foot(ctx, t, pen);
  if (near) {
    if (!f.cut) shadow(ctx, t, pal, eye);
    tufts(ctx, t, pal, eye);
    if (!f.cut) litter(ctx, t, pal, eye);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = pal.land;
  ctx.beginPath();
  outline(ctx, t, 1 - (kind.boughs ? 0.4 : 0.16) * seen, 0.1 * seen);
  ctx.fill();
  if (near) {
    t.boughs = t.rows && t.rows.map((row, j) => across(t, row, j));
    rim(ctx, t, eye);
    t.at = trunk(ctx, t, pal, eye);
    look(ctx, t, 'low', pal, eye);
    (kind.boughs ? boughs : kind.crown ? round : flame)(ctx, t, pal, eye);
    look(ctx, t, 'high', pal, eye);
  }
  if (far) {
    ctx.globalAlpha = far;
    ctx.strokeStyle = pal.ink;
    if (near) {
      ctx.beginPath();
      outline(ctx, t);
    }
    ctx.lineWidth = 0.55 * pen;
    ctx.stroke();
    strokes(ctx, t, roll, more);
    if (more) finer(ctx, t, more);
    ctx.lineWidth = (kind.boughs ? 0.42 : 0.4) * pen;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// Large bushes have leaves like trees, only smaller ones, and down to the ground.
const HAZEL = { leaves: { ...OAK.leaves, rim: 0.44, small: 0.26, twig: 0.28, short: 0.6, sizes: [[7, 0.4], [30, 0.27], [84, 0.19]] } };
const PRIVET = { leaves: { ...BIRCH.leaves, rim: 0.38, small: 0.24, twig: 0.17, short: 0.6, sizes: [[8, 0.36], [26, 0.25], [58, 0.17]], way: (u, v, k) => Math.atan2(v - 0.3, u) + (k - 0.5) * 1.7 } };
// Where the clumps of a bush are, the ones behind first: across, up, and how large.
const HEAPS = [[0.05, 0.68, 0.24], [-0.21, 0.58, 0.22], [0.27, 0.53, 0.21], [-0.35, 0.33, 0.16], [0.37, 0.3, 0.16], [-0.1, 0.37, 0.2], [0.16, 0.28, 0.17]];

export function hazel(ctx, { x, y, w, h, seed }, near, pal, eye) {
  if (!eye.near(x + 0.15 * w, y - 0.4 * h, 0.7 * w + 0.5 * h)) return;
  const own = dice(seed + 401);
  const size = 0.55 * w + 0.72 * h;
  const clumps = HEAPS.map(([u, v, s], i) => {
    const [p, q, a] = [u + 0.1 * (own() - 0.5), v + 0.12 * (own() - 0.5), s * size * (0.86 + 0.28 * own())];
    const out = Math.hypot(u, v - 0.3);
    return { x: x + p * w, y: Math.min(y - q * h, y - 0.9 * a), a, b: a * 0.88, sky: i < 5 ? [u / out, (0.3 - v) / out] : null, dark: 0.7 * ease(0.34 + u - 0.45 * v), deep: 0.9 - 0.2 * v };
  });
  const t = { x, y, r: 0.55 * w, seed, near, kind: seed % 3 ? HAZEL : PRIVET, grass: [-0.42, 0.1, 0.38].map((u) => [x + (u + 0.1 * own()) * w, y + (0.02 + 0.08 * own()) * h]) };
  shadow(ctx, t, pal, eye);
  // The stems come up close together, and it is dark between them.
  ctx.globalAlpha = near;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (let i = 0; i < 9; i++) flick(ctx, x + (spread(i) - 0.5) * 0.5 * w, y, x + (spread(i) - 0.5) * 0.62 * w, y - (0.16 + 0.2 * own()) * h, 0.035 * w, 0.1 * (own() - 0.5));
  ctx.fill();
  ctx.fillStyle = pal.land;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = HAIR * eye.px;
  for (let i = 0; i < 6; i++) {
    const u = spread(i) - 0.45;
    limb(ctx, x + 0.3 * u * w, y + 0.03 * h * own(), x + 0.85 * u * w, y - 0.5 * h, -0.2 * u, 0.017 * w, 0.008 * w);
  }
  crown(ctx, t, clumps, pal, eye);
  tufts(ctx, t, pal, eye);
  // Some bear berries, and some are in blossom.
  const ripe = near * eye.see(0.12, 1, 2.2);
  if (!ripe || seed % 4 > 1) return;
  ctx.globalAlpha = ripe;
  ctx.fillStyle = seed % 4 ? pal.card : pal.red;
  ctx.beginPath();
  for (const m of clumps) for (let i = 0; i < 4; i++) {
    const [u, v] = [own() * 1.5 - 0.8, own() * 1.4 - 0.75];
    if (clumps.slice(clumps.indexOf(m) + 1).some((o) => Math.hypot((m.x + u * m.a - o.x) / o.a, (m.y + v * m.b - o.y) / o.b) < 1.15)) continue;
    const r = (seed % 4 ? 0.075 : 0.055) * (0.8 + 0.4 * own());
    ctx.moveTo(m.x + u * m.a + r, m.y + v * m.b);
    ctx.arc(m.x + u * m.a, m.y + v * m.b, r, 0, TAU);
  }
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.stroke();
}
