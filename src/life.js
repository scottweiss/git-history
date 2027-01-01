import { stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { each } from './git.js';
import { HELPERS, houses, mergedBranch } from './houses.js';
import { finder } from './survey.js';

const HOUR = 36e5;
const DAY = 24 * HOUR;
const LOOK_BACK = 14; // days of merges to learn heat and roads from
const PATROL = 20000; // ms between looks into the working folders
const PAIRS = 400; // most merges to try out for one look
const F = '%x00';

const lines = (text) => text.split('\n').filter(Boolean);

// Watches what moves in a repo: who works where, what landed, and which
// branches would conflict if they met.
export function watch(repo, config, afar = null) {
  const { git, merge } = repo;
  const known = new Map(); // answers about commits, which never change
  const once = async (key, ask) => {
    if (!known.has(key)) known.set(key, await ask());
    return known.get(key);
  };
  let before = null;

  async function refs() {
    const format = ['refname', 'objectname', 'committerdate:unix', 'authorname', 'symref'].map((f) => `%(${f})`).join('%00');
    // Our own mirror knows best what is on the remote, as long as it is fresh.
    const ours = afar?.at && afar.at > (await heard()) - 10 * 6e4;
    const out = [
      await git('for-each-ref', `--format=${format}`, 'refs/heads', ...(ours ? [] : ['refs/remotes/origin'])),
      ours ? await afar.refs(format) : '',
    ].join('\n');
    return lines(out)
      .map((row) => row.split('\0'))
      .filter((r) => !r[4])
      .map(([ref, oid, at, author]) => ({ name: ref.replace(/^refs\/(heads|remotes\/origin)\//, ''), afar: ref.startsWith('refs/remotes/'), oid, at: at * 1000, author }))
      .sort((a, b) => b.at - a.at || b.afar - a.afar);
  }

  async function trunkOf(all) {
    if (!all.length) throw new Error('There are no commits here yet');
    let name = config.trunk;
    if (!name) {
      const head = await git('symbolic-ref', '--quiet', 'refs/remotes/origin/HEAD').catch(() => '');
      const names = new Set(all.map((r) => r.name));
      name =
        head.trim().replace('refs/remotes/origin/', '') ||
        ['main', 'master', 'develop', 'trunk'].find((n) => names.has(n)) ||
        (await git('symbolic-ref', '--quiet', '--short', 'HEAD').catch(() => '')).trim();
    }
    // Newest first, so this takes the fresher of the local and origin copies.
    const tip = all.find((r) => r.name === name);
    if (!tip) throw new Error(`There is no branch "${name}" here`);
    return tip;
  }

  // What was merged or committed to the trunk lately, with the files it changed.
  const landed = (tip, tips, houseOf) =>
    once(`log ${tip.oid}`, async () => {
      const out = await git(
        'log', '--first-parent', '--diff-merges=first-parent', '--no-renames', '--no-ext-diff', '--no-textconv',
        `--since=${LOOK_BACK}.days`, '--max-count=3000', '--numstat', `--format=%x01%H${F}%P${F}%ct${F}%an${F}%s${F}${HELPERS}`, tip.oid,
      );
      return out.split('\x01').filter(Boolean).map((part) => {
        const [head, ...rows] = part.split('\n');
        const [oid, parents, at, author, subject, helpers] = head.split('\0');
        const second = parents.split(' ')[1];
        const branch = second ? (mergedBranch(subject) ?? tips.get(second) ?? null) : null;
        return {
          id: oid.slice(0, 12), at: at * 1000, branch, subject, house: houseOf(branch, author, helpers),
          merge: Boolean(second) || /\(#\d+\)/.test(subject), files: numbers(rows),
        };
      });
    });

  async function company(ref, tip, tree) {
    return once(`${tip.oid} ${ref.oid}`, async () => {
      const tried = await merge(tip.oid, ref.oid);
      // Nothing would change, so all of it has landed already.
      if (!tried || tried.tree === tree) return null;
      const [ahead, diff] = await Promise.all([
        git('rev-list', '--left-right', '--count', `${tip.oid}...${ref.oid}`),
        git('diff', '--numstat', '--no-renames', '--no-ext-diff', '--no-textconv', `${tip.oid}...${ref.oid}`, '--'),
      ]);
      const [behind, commits] = ahead.trim().split(/\s+/).map(Number);
      const files = numbers(diff.split('\n'));
      return commits && files.length ? { behind, commits, files, clash: tried.files } : null;
    });
  }

  // Goes from the newest branch back until there are enough with work in them.
  async function companies(all, tip, houseOf) {
    const tree = (await once(`tree ${tip.oid}`, () => git('rev-parse', `${tip.oid}^{tree}`))).trim();
    const skip = new Set([tip.name, ...config.ignore]);
    const oids = new Set([tip.oid]);
    const fresh = all.filter((r) => {
      if (r.at < Date.now() - config.days * DAY || skip.has(r.name) || oids.has(r.oid)) return false;
      skip.add(r.name);
      oids.add(r.oid);
      return true;
    });
    const found = [];
    for (let i = 0; i < Math.min(fresh.length, 6 * config.most) && found.length < config.most; i += 24) {
      const some = fresh.slice(i, i + 24);
      const looked = await each(some, (r) => company(r, tip, tree));
      looked.forEach((c, j) => {
        const { name, oid, at, author } = some[j];
        if (c) found.push({ id: name, house: houseOf(name, author), head: oid, at, ...c });
      });
    }
    return found.slice(0, config.most);
  }

  // Tries to merge every two branches that touch the same files.
  async function battles(found) {
    const sets = found.map((c) => new Set(c.files.map((f) => f[0])));
    const pairs = [];
    found.forEach((a, i) => {
      for (let j = i + 1; j < found.length; j++) {
        const [few, many] = sets[i].size < sets[j].size ? [sets[i], sets[j]] : [sets[j], sets[i]];
        const both = [...few].filter((f) => many.has(f));
        if (both.length) pairs.push({ a, b: found[j], both });
      }
    });
    const tried = await each(pairs.slice(0, PAIRS), ({ a, b }) =>
      once([a.head, b.head].sort().join(' '), async () => (await merge(a.head, b.head))?.files ?? []),
    );
    const sites = new Map();
    const tense = [];
    tried.forEach((files, i) => {
      const { a, b, both } = pairs[i];
      if (!files.length) tense.push({ sides: [a.id, b.id], path: both[0], more: both.length - 1 });
      for (const f of files) {
        if (!sites.has(f)) sites.set(f, new Set());
        sites.get(f).add(a.id).add(b.id);
      }
    });
    return { battles: gather(sites), tense: tense.slice(0, 80) };
  }

  // Files that were edited but not committed, in every working folder of this
  // repo. Only what was touched lately counts, not what someone left behind.
  // It can take seconds, so nothing waits for it.
  let patrol = { next: 0, found: [] };
  function scouts() {
    if (Date.now() >= patrol.next) {
      patrol.next = Infinity;
      ride().catch(() => (patrol.next = Date.now() + 10 * PATROL));
    }
    return patrol.found;
  }
  async function ride() {
    const began = Date.now();
    const trees = (await git('worktree', 'list', '--porcelain')).split('\n\n').flatMap((part) => {
      const folder = /^worktree (.+)$/m.exec(part)?.[1];
      const branch = /^branch refs\/heads\/(.+)$/m.exec(part)?.[1] ?? null;
      return folder && !/^(bare|prunable)/m.test(part) ? [{ folder, branch }] : [];
    });
    const since = Date.now() - config.days * DAY;
    const found = await each(trees, async ({ folder, branch }) => {
      const out = await repo.inside(folder, 'status', '--porcelain', '-z', '--no-renames', '-unormal').catch(() => null);
      const paths = (out ?? '').split('\0').filter(Boolean).map((row) => row.slice(3)).slice(0, 200);
      const files = [];
      for (const path of paths) {
        // A deleted file has no time of its own.
        const at = await stat(join(folder, path)).then((s) => s.mtimeMs, () => 0);
        if (at > since) files.push([path, Math.round(at)]);
      }
      if (!files.length) return null;
      files.sort((a, b) => b[1] - a[1]);
      return { id: basename(folder), branch, at: files[0][1], touched: files.length, files: files.slice(0, 12).map((f) => f[0]) };
    }, 4);
    // With many large folders it goes round less often, to leave the computer be.
    const next = Date.now() + Math.max(PATROL, 25 * (Date.now() - began));
    patrol = { next, found: found.filter(Boolean).sort((a, b) => b.at - a.at).slice(0, 40) };
  }

  // When the clone itself last fetched.
  let letters = null;
  async function heard() {
    letters ??= (await git('rev-parse', '--path-format=absolute', '--git-common-dir')).trim();
    return stat(join(letters, 'FETCH_HEAD')).then((s) => Math.round(s.mtimeMs), () => 0);
  }

  async function look(provinces) {
    const all = await refs();
    const tip = await trunkOf(all);
    const afoot = scouts();
    const fetched = Math.max(await heard(), afar?.at ?? 0) || null;
    const mark = [
      ...all.map((r) => r.oid), ...afoot.map((s) => `${s.id} ${s.at} ${s.touched}`), Math.floor(Date.now() / (10 * 6e4)),
    ].join();
    if (before?.mark === mark && before.provinces === provinces) return Object.assign(before.life, { fetched });

    const houseOf = houses(new Set(all.map((r) => r.name)), new Set(all.map((r) => r.author)));
    const deeds = await landed(tip, new Map(all.map((r) => [r.oid, r.name])), houseOf);
    const found = await companies(all, tip, houseOf);
    const wars = await battles(found);

    const now = Date.now();
    const life = {
      trunk: { name: tip.name, head: tip.oid.slice(0, 12), at: tip.at },
      houses: rank(found, deeds, now),
      companies: found.map(({ files, head, clash, ...c }) => ({
        ...c,
        head: head.slice(0, 12),
        clash: clash.slice(0, 8),
        clashes: clash.length,
        added: files.reduce((n, f) => n + f[1], 0),
        deleted: files.reduce((n, f) => n + f[2], 0),
        touched: files.length,
        files: [...files].sort((a, b) => b[1] + b[2] - a[1] - a[2]).slice(0, 12).map((f) => f[0]),
      })),
      ...wars,
      scouts: afoot.map((s) => ({ ...s, house: houseOf(s.branch ?? s.id, config.author) })),
      afar: all.some((r) => r.afar), // false if this repo lives only here
      fetched,
      deeds: deeds.filter((d) => d.files.length).slice(0, 60).map(({ files, ...d }) => ({
        ...d,
        subject: d.subject.slice(0, 140),
        touched: files.length,
        path: files.reduce((a, b) => (b[1] + b[2] > a[1] + a[2] ? b : a))[0],
      })),
      heat: heat(found, deeds, now, config.fade * HOUR),
      roads: roads(deeds, provinces),
    };
    // Forget answers about commits that have moved on.
    if (known.size > 6000) for (const key of [...known.keys()].slice(0, 3000)) known.delete(key);
    before = { mark, provinces, life, heads: found.map(({ id, head, house }) => ({ id, head, house })) };
    return life;
  }
  // What the sides of a battle quarrel about in one of its files: the lines of either side.
  async function quarrel(path) {
    const battle = before?.life.battles.find((b) => b.paths.includes(path));
    const sides = before?.heads.filter((c) => battle?.sides.includes(c.id)) ?? [];
    for (const [i, a] of sides.entries()) {
      for (const b of sides.slice(i + 1)) {
        const fought = await once([a.head, b.head].sort().join(' '), async () => (await merge(a.head, b.head))?.files ?? []);
        if (!fought.includes(path)) continue;
        const text = await repo.torn(a.head, b.head, path);
        const hunks = text && !text.includes('\0') ? quarrels(text) : [];
        return { path, ours: { branch: a.id, house: a.house }, theirs: { branch: b.id, house: b.house }, hunks: hunks.slice(0, 3), more: Math.max(0, hunks.length - 3) };
      }
    }
    return null;
  }

  return Object.assign(look, {
    quarrel,
    tips: async () => new Map((await refs()).map((r) => [r.oid, r.name])),
    trunk: async () => (await trunkOf(await refs())).oid,
  });
}

function numbers(rows) {
  return rows.filter(Boolean).map((row) => {
    const [added, deleted, path] = row.split('\t');
    return [path, Number(added) || 0, Number(deleted) || 0]; // "-" for binary files
  });
}

// One battle for each set of branches that fight over the same files.
export function gather(sites) {
  const met = new Map();
  for (const [path, sides] of sites) {
    const key = [...sides].sort().join('\0');
    if (!met.has(key)) met.set(key, { id: key, sides: [...sides], paths: [] });
    met.get(key).paths.push(path);
  }
  return [...met.values()]
    .sort((a, b) => b.sides.length - a.sides.length || b.paths.length - a.paths.length)
    .map((b) => ({ ...b, id: b.sides.join(' '), paths: b.paths.slice(0, 12), more: Math.max(0, b.paths.length - 12) }));
}

// The houses, the busiest first.
export function rank(found, deeds, now) {
  const met = new Map();
  const add = (name, n, more = {}) => {
    const h = met.get(name) ?? { name, companies: 0, landed: 0, score: 0 };
    h.score += n;
    for (const [k, v] of Object.entries(more)) h[k] += v;
    met.set(name, h);
  };
  for (const c of found) add(c.house, 1 + 2 * 0.5 ** ((now - c.at) / (6 * HOUR)), { companies: 1 });
  for (const d of deeds) add(d.house, 0.5 ** ((now - d.at) / DAY), { landed: d.at > now - DAY ? 1 : 0 });
  return [...met.values()].sort((a, b) => b.score - a.score).slice(0, 12).map(({ score, ...h }) => h);
}

// How recently each file was worked on, and by which house the most.
export function heat(found, deeds, now, half) {
  const met = new Map();
  const add = (path, house, n, at, now) => {
    const seen = met.get(path) ?? { houses: new Map(), at: 0, last: house, times: 0, now: 0 };
    seen.houses.set(house, (seen.houses.get(house) ?? 0) + n);
    if (at > seen.at) [seen.at, seen.last] = [at, house];
    seen[now ? 'now' : 'times']++;
    met.set(path, seen);
  };
  // A change to hundreds of files says less about each one.
  const thin = (files) => Math.min(1, Math.sqrt(24 / files.length));
  for (const d of deeds) for (const [path] of d.files) add(path, d.house, thin(d.files) * 0.5 ** ((now - d.at) / half), d.at, false);
  for (const c of found) for (const [path] of c.files) add(path, c.house, 1.4 * thin(c.files) * 0.5 ** ((now - c.at) / half), c.at, true);
  return [...met]
    .map(([path, seen]) => {
      const [house] = [...seen.houses].sort((a, b) => b[1] - a[1])[0];
      const all = [...seen.houses.values()].reduce((a, b) => a + b, 0);
      // path, how hot, whose, last touched when and by whom, changes landed, branches on it now
      return [path, Math.round(100 * (1 - Math.exp(-all))) / 100, house, seen.at, seen.last, seen.times, seen.now];
    })
    .filter((h) => h[1] >= 0.04 || h[5] > 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5000);
}

// Provinces that change together have a road between them, worn deeper the
// more often it happens.
export function roads(deeds, provinces) {
  const find = finder(provinces);
  const met = new Map();
  for (const d of deeds) {
    const all = [...new Set(d.files.map((f) => find(f[0])))].sort();
    if (all.length < 2 || all.length > 9) continue;
    all.forEach((a, i) => {
      for (const b of all.slice(i + 1)) {
        const key = `${a}\0${b}`;
        met.set(key, (met.get(key) ?? 0) + 1 / (all.length - 1));
      }
    });
  }
  const list = [...met].sort((a, b) => b[1] - a[1]).slice(0, 26);
  const most = list[0]?.[1] ?? 1;
  return list.map(([key, n]) => [...key.split('\0'), Math.round(100 * Math.sqrt(n / most)) / 100]);
}

// The places where git could not decide, as the lines of one side and of the other.
const LONGEST = 12; // lines of a quarrel that are worth reading
export function quarrels(text) {
  const out = [];
  let now = null;
  let side = null;
  for (const line of text.split(/\r?\n/)) {
    if (/^<{7}( |$)/.test(line)) [now, side] = [{ ours: [], theirs: [] }, 'ours'];
    else if (now && /^\|{7}( |$)/.test(line)) side = 'base';
    else if (now && /^={7}$/.test(line)) side = 'theirs';
    else if (now && /^>{7}( |$)/.test(line)) {
      out.push(now);
      now = null;
    } else if (now && side !== 'base') now[side].push(line.slice(0, 160));
  }
  return out.map((q) => Object.fromEntries(Object.entries(q).map(([who, lines]) => [who, lines.length > LONGEST ? [...lines.slice(0, LONGEST), `… and ${lines.length - LONGEST} more`] : lines])));
}
