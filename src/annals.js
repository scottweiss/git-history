import { HELPERS, houses, mergedBranch } from './houses.js';
import { ground } from './survey.js';

const KINDS = { rock: 'r', wood: 'w', field: 'f', moor: 'm', waste: 'x' };

// Everything that ever landed on the trunk, oldest first, with how large each
// file was from then on. `tips` tells which branch a commit is the end of.
//
// paths    every file there ever was
// kinds    what ground each is, one letter per path
// houses   names, which deeds refer to by number
// deeds    [seconds, house, [path, size, path, size, …]], with the size in
//          tenths of a kilobyte, or -1 once a file is gone
export async function annals(repo, tip, tips = new Map()) {
  const out = await repo.git(
    'log', '--first-parent', '--diff-merges=first-parent', '--no-renames', '--no-ext-diff', '--no-abbrev', '--raw', '-z',
    `--format=%x01%ct%x02%an%x02%P%x02%s%x02${HELPERS}`, tip,
  );
  const told = out.split('\x01').slice(1).reverse().map((part) => {
    const [head, ...rows] = part.split('\0');
    const [at, author, parents, subject, helpers] = head.split('\x02');
    const second = parents.split(' ')[1];
    const files = [];
    // What changed and the path take turns. The first of them follows a line break.
    for (let i = 0; i + 1 < rows.length; i += 2) {
      const [, mode, , oid, how] = rows[i].trimStart().split(' ');
      if (!how) break;
      if (mode !== '160000') files.push([rows[i + 1], how === 'D' ? null : oid]);
    }
    return { at: Number(at), author, helpers, branch: second ? (mergedBranch(subject) ?? tips.get(second) ?? null) : null, files };
  });

  const oids = [...new Set(told.flatMap((d) => d.files.map((f) => f[1])))].filter(Boolean);
  const sizes = new Map();
  if (oids.length) {
    for (const row of (await repo.sizes(oids)).split('\n')) {
      const [oid, size] = row.split(' ');
      if (/^\d+$/.test(size)) sizes.set(oid, Math.round(Number(size) / 102.4));
    }
  }

  const houseOf = houses(new Set([...tips.values(), ...told.map((d) => d.branch).filter(Boolean)]), new Set(told.map((d) => d.author)));
  const number = (map, key) => map.get(key) ?? map.set(key, map.size).get(key);
  const [paths, names] = [new Map(), new Map()];
  let clock = 0;
  const deeds = told.map(({ at, author, helpers, branch, files }) => {
    clock = Math.max(clock, at); // commits may carry an older date than the one before
    return [clock, number(names, houseOf(branch, author, helpers)), files.flatMap(([path, oid]) => [number(paths, path), oid ? (sizes.get(oid) ?? 20) : -1])];
  });
  return { paths: [...paths.keys()], kinds: [...paths.keys()].map((p) => KINDS[ground(p)]).join(''), houses: [...names.keys()], deeds };
}
