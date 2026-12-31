// Turns the files of a repo into land. Folders become provinces, each a circle
// on the sheet, and every file gets a place along its province. What was
// surveyed before never moves: new files squeeze in between their neighbors and
// new folders rise from the sea.

export const WIDE = 2000;
export const HIGH = 1250;

const PROVINCES = 46;
const REALMS = 18;
const EDGE = 74; // clear sea around the sheet
const SMALLEST = 27; // least radius of a province
// Open sea for the title, the houses and the chronicle: left, top, right, low.
const CORNERS = [[0, 0, 590, 205], [0, 985, 385, HIGH], [1555, 930, WIDE, HIGH]];

const GENERATED = /(^|\/)(generated|__generated__|dist|vendor|node_modules|fixtures|__snapshots__|[^/]*_results)\/|\.min\.|\.(lock|snap|map)$|-lock\./;
const TESTS = /(^|\/)(tests?|__tests__|e2e|specs?)\/|[._-](test|spec)\.|(^|\/)test_/;
const DOCS = /\.(md|mdx|rst|adoc|txt)$|(^|\/)(license|readme)/i;
const CODE = /\.(c|cc|cpp|cs|css|dart|ex|exs|go|h|hpp|html|java|jl|js|jsx|cjs|mjs|kt|less|lua|m|ml|php|pl|py|r|rb|rs|scala|scss|sh|sql|svelte|swift|ts|tsx|vue|zig)$/i;
const SETTINGS = /\.(json|ya?ml|toml|ini|conf|cfg|env|xml|properties|tf)$|(^|\/)(dockerfile|makefile|\.[^/]+)[^/]*$/i;

// What kind of ground a file is.
export function ground(path) {
  if (GENERATED.test(path)) return 'waste';
  if (TESTS.test(path)) return 'wood';
  if (DOCS.test(path)) return 'field';
  if (CODE.test(path)) return 'rock';
  if (SETTINGS.test(path)) return 'moor';
  return 'waste';
}

// How much ground it takes. More code needs more room.
export function footprint({ kind, kb }) {
  const more = Math.log2(1 + kb / 4);
  return { rock: 1 + 1.3 * more, wood: 1 + 0.35 * more, field: 1.1 + 0.3 * more, moor: 0.8, waste: 0.45 }[kind];
}

export const realmOf = (path) => path.split('/')[0];

// The province that holds a file: the deepest folder around it or, failing
// that, the largest province of the same realm. The last resort is the crown's
// own land, whose path is empty.
export function finder(provinces) {
  const known = new Set(provinces.map((p) => p.path));
  const main = new Map();
  for (const p of provinces) {
    const realm = realmOf(p.path);
    if (!main.has(realm) || p.r > main.get(realm).r) main.set(realm, p);
  }
  return (path) => {
    for (let cut = path.lastIndexOf('/'); cut > 0; cut = path.lastIndexOf('/', cut - 1)) {
      if (known.has(path.slice(0, cut))) return path.slice(0, cut);
    }
    return path.includes('/') ? (main.get(realmOf(path))?.path ?? '') : '';
  };
}

// Starts from the whole repo and keeps splitting the heaviest folder.
function divide(files) {
  const root = { path: '', kids: new Map(), weight: 0, count: 0 };
  for (const f of files) {
    const parts = f.path.split('/').slice(0, -1);
    let node = root;
    for (let i = 0; ; i++) {
      node.weight += f.weight;
      node.count++;
      if (i === parts.length) break;
      if (!node.kids.has(parts[i])) {
        node.kids.set(parts[i], { path: parts.slice(0, i + 1).join('/'), kids: new Map(), weight: 0, count: 0 });
      }
      node = node.kids.get(parts[i]);
    }
  }
  const heavy = (kids, least) =>
    [...kids.values()].filter((k) => k.count >= 3 && k.weight >= least).sort((a, b) => b.weight - a.weight);
  let leaves = heavy(root.kids, 0).slice(0, REALMS).map((node) => ({ node, left: node.weight }));
  const done = [];
  while (leaves.length + done.length < PROVINCES) {
    leaves.sort((a, b) => b.left - a.left);
    const leaf = leaves.shift();
    if (!leaf || leaf.left < (1.1 * root.weight) / PROVINCES) {
      if (leaf) leaves.push(leaf);
      break;
    }
    const kids = heavy(leaf.node.kids, root.weight * 0.006).slice(0, 9);
    const left = leaf.left - kids.reduce((n, k) => n + k.weight, 0);
    leaves.push(...kids.map((node) => ({ node, left: node.weight })));
    // What is not in those folders stays a province if there is enough of it.
    if (!kids.length || left > root.weight * 0.006) done.push({ node: leaf.node, left });
  }
  return ['', ...[...leaves, ...done].map((l) => l.node.path)];
}

export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}
const chance = (...text) => hash(text.join('~')) / 2 ** 32;

// Finds room for a circle beside those already there: near the middle, and
// near the rest of its realm. Gulfs keep the coast from being round.
function settle(circle, placed, gulfs, gap) {
  const kin = placed.filter((c) => realmOf(c.path) === realmOf(circle.path) && c.path);
  const home = kin.length
    ? { x: kin.reduce((n, c) => n + c.x, 0) / kin.length, y: kin.reduce((n, c) => n + c.y, 0) / kin.length }
    : null;
  const lean = chance(circle.path, 'lean') * 2 * Math.PI;
  let best = null;
  const attempt = (around, space) => {
    for (const c of around) {
      for (let i = 0; i < 60; i++) {
        const angle = (i / 60) * 2 * Math.PI;
        const x = c.x + Math.cos(angle) * (c.r + circle.r + space);
        const y = c.y + Math.sin(angle) * (c.r + circle.r + space);
        const edge = EDGE + circle.r;
        if (x < edge || y < edge || x > WIDE - edge || y > HIGH - edge) continue;
        if (placed.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + circle.r + space - 1)) continue;
        if (gulfs.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + circle.r)) continue;
        if (CORNERS.some(([l, t, r, b]) => Math.hypot(x - Math.max(l, Math.min(r, x)), y - Math.max(t, Math.min(b, y))) < circle.r + 6)) continue;
        const [dx, dy] = [(x - WIDE / 2) / 1.75, y - HIGH / 2];
        let cost = Math.hypot(dx, dy);
        if (home) cost = 0.45 * cost + Math.hypot(x - home.x, y - home.y);
        else cost *= 1 - 0.32 * Math.cos(Math.atan2(dy, dx) - lean);
        if (!best || cost < best.cost) best = { cost, x, y };
      }
    }
  };
  if (!placed.length) best = { x: WIDE / 2, y: HIGH / 2 };
  if (kin.length && !gap) attempt(kin, 0);
  if (!best) attempt(placed, gap);
  if (!best) attempt(placed, 0);
  return { ...circle, x: best?.x ?? WIDE / 2, y: best?.y ?? HIGH / 2, fits: Boolean(best) };
}

function chart(paths, files, seed) {
  const weight = new Map(paths.map((p) => [p, 0]));
  // Sizes are not known yet, so any will do to find each file's province.
  const find = finder(paths.map((path) => ({ path, r: files.filter((f) => f.path.startsWith(`${path}/`)).length })));
  for (const f of files) weight.set(find(f.path), weight.get(find(f.path)) + f.weight);
  const share = 0.2 + 0.17 * Math.min(1, Math.log10(1 + files.length / 30) / 2.3);
  const soft = new Map([...weight].map(([p, w]) => [p, w ** 0.82]));
  const all = [...soft.values()].reduce((a, b) => a + b, 0) || 1;
  const realms = new Map();
  for (const [p, w] of weight) if (p) realms.set(realmOf(p), (realms.get(realmOf(p)) ?? 0) + w);
  const total = files.reduce((n, f) => n + f.weight, 0);
  const order = [...weight.keys()]
    .filter(Boolean)
    .sort((a, b) => realms.get(realmOf(b)) - realms.get(realmOf(a)) || weight.get(b) - weight.get(a));

  // If it does not all fit on the sheet, try again a little smaller.
  for (let size = 1; ; size *= 0.93) {
    const radius = (p) => Math.max(SMALLEST, size * Math.sqrt(((soft.get(p) / all) * share * WIDE * HIGH) / Math.PI));
    const gulfs = [0, 1, 2].map((i) => {
      const angle = (chance(seed, 'gulf') + i / 3 + 0.1 * chance(seed, 'turn', i)) * 2 * Math.PI;
      const far = 0.9 + 0.5 * chance(seed, 'far', i);
      const r = (70 + 60 * chance(seed, 'wide', i)) * size;
      return { x: WIDE / 2 + Math.cos(angle) * 390 * far * size, y: HIGH / 2 + Math.sin(angle) * 235 * far * size, r };
    });
    const placed = [settle({ path: '', r: Math.max(44, radius('')) }, [], [], 0)];
    for (const path of order) {
      const island = order.length > 6 && realms.get(realmOf(path)) < 0.013 * total;
      placed.push(settle({ path, r: radius(path) }, placed, gulfs, island ? 20 + 26 * chance(path, 'gap') : 0));
    }
    const fits = placed.every((c, i) => !placed.some((o, j) => j < i && Math.hypot(o.x - c.x, o.y - c.y) < 0.9 * (o.r + c.r)));
    if (fits || size < 0.4) return placed;
  }
}

const ORDER = { rock: 0, wood: 1, field: 2, moor: 3, waste: 4 };
const folder = (path) => path.slice(0, Math.max(0, path.lastIndexOf('/')));

// `files` are `{ path, bytes }` and `saved` is what an earlier survey returned
// as `memory`, if there was one.
export function survey(files, saved = null, seed = '') {
  files = files.map((f) => {
    const file = { ...f, kind: ground(f.path), kb: f.bytes / 1024 };
    return { ...file, weight: footprint(file) };
  });
  // A map made when hardly anything was there yet is drawn anew.
  if (saved && 4 * files.filter((f) => f.path in saved.places).length < files.length) saved = null;
  const places = new Map(Object.entries(saved?.places ?? {}));
  let provinces = saved?.provinces;
  if (!provinces) provinces = chart(divide(files), files, seed);
  else provinces = raise(provinces, files, places, seed);

  const find = finder(provinces);
  const held = new Map(provinces.map((p) => [p.path, []]));
  for (const f of files) held.get(find(f.path)).push(f);
  for (const list of held.values()) stake(list, places);

  const round = (n) => Math.round(n * 10) / 10;
  provinces = provinces.map(({ path, x, y, r }) => ({ path, x: round(x), y: round(y), r: round(r) }));
  return {
    provinces: provinces.map((p) => ({
      ...p,
      files: held.get(p.path).map((f) => [f.path, f.kind, Math.round(f.kb * 10) / 10, places.get(f.path)]),
    })),
    memory: { provinces, places: Object.fromEntries(files.map((f) => [f.path, places.get(f.path)])) },
  };
}

// New land for new folders, but only where none of the files had a place yet.
function raise(provinces, files, places, seed) {
  const known = new Set(provinces.map((p) => p.path));
  const all = files.reduce((n, f) => n + f.weight, 0);
  const fresh = new Map();
  for (const f of files) {
    const parts = f.path.split('/').slice(0, -1);
    parts.forEach((_, i) => {
      const path = parts.slice(0, i + 1).join('/');
      if (!fresh.has(path)) fresh.set(path, { path, weight: 0, count: 0, old: false });
      const seen = fresh.get(path);
      seen.weight += f.weight;
      seen.count++;
      seen.old ||= places.has(f.path);
    });
  }
  const area = provinces.reduce((n, p) => n + p.r * p.r, 0);
  const out = [...provinces];
  for (const { path, weight, count, old } of fresh.values()) {
    const top = !path.includes('/');
    if (old || count < 3 || known.has(path) || (!top && weight < 0.012 * all)) continue;
    if (out.some((p) => p.path && path.startsWith(`${p.path}/`) && !known.has(p.path))) continue;
    // As large as there is room for. If there is none at all, its files stay
    // with the land around them.
    for (let r = Math.max(SMALLEST, Math.sqrt((area * weight) / all)); r >= SMALLEST; r = r > SMALLEST ? Math.max(SMALLEST, r * 0.88) : 0) {
      const { fits, ...land } = settle({ path, r }, out, [], top ? 14 + 16 * chance(seed, path) : 0);
      if (!fits) continue;
      out.push(land);
      break;
    }
  }
  return out;
}

// Gives every file in a province a place from 0 to 1, in the order of the
// folders, with the biggest of each kind first.
function stake(list, places) {
  list.sort((a, b) => {
    const [x, y] = [folder(a.path), folder(b.path)];
    if (x !== y) return x < y ? -1 : 1;
    return ORDER[a.kind] - ORDER[b.kind] || b.kb - a.kb || (a.path < b.path ? -1 : 1);
  });
  const old = list.filter((f) => places.has(f.path));
  if (!old.length) {
    const all = list.reduce((n, f) => n + f.weight, 0);
    let at = 0;
    for (const f of list) {
      places.set(f.path, Math.round(((at + f.weight / 2) / all) * 1e6) / 1e6);
      at += f.weight;
    }
    return;
  }
  const taken = old.map((f) => places.get(f.path)).sort((a, b) => a - b);
  for (const f of list) {
    if (places.has(f.path)) continue;
    // Beside a file of the same folder, or of the nearest one.
    const near = old.reduce((a, b) => (shared(b.path, f.path) > shared(a.path, f.path) ? b : a));
    const from = places.get(near.path);
    const to = taken.find((t) => t > from) ?? 1;
    const at = from + (to - from) * (0.25 + 0.5 * chance(f.path, 'stake'));
    places.set(f.path, Math.round(at * 1e6) / 1e6);
    taken.push(at);
    taken.sort((a, b) => a - b);
    old.push(f);
  }
}

// How much of the way down two paths go together.
export function shared(a, b) {
  let i = 0;
  let cut = 0;
  for (; i < a.length && i < b.length && a[i] === b[i]; i++) if (a[i] === '/') cut = i + 1;
  return cut;
}
