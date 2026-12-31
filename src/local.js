import { mergedBranch, run } from './run.js';

const DAY = 864e5;
const F = '%x00';

// Reads a repo on this computer. It only runs commands that look: it never
// fetches, and it asks git not to take any lock.
export function local(path, config) {
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0' };
  const git = async (...args) => (await run('git', ['-C', path, ...args], { env })).trim();
  const rows = async (...args) =>
    (await git(...args)).split('\n').filter(Boolean).map((row) => row.split('\0'));
  const details = new Map();

  async function refs() {
    const found = await rows(
      'for-each-ref',
      '--sort=-committerdate',
      '--format=%(refname)%00%(objectname)%00%(committerdate:unix)%00%(authoremail)%00%(authorname)%00%(symref)',
      'refs/heads',
      'refs/remotes/origin',
    );
    return found
      .filter((r) => !r[5])
      .map(([ref, oid, at, email, name]) => ({
        ref,
        oid,
        at: at * 1000,
        name: ref.replace(/^refs\/(heads|remotes\/origin)\//, ''),
        ...person(email, name),
      }));
  }

  async function trunkName(all) {
    if (config.trunk) return config.trunk;
    const head = await git('symbolic-ref', '--quiet', 'refs/remotes/origin/HEAD').catch(() => '');
    if (head) return head.replace('refs/remotes/origin/', '');
    const names = new Set(all.map((r) => r.name));
    return (
      ['main', 'master', 'develop', 'trunk'].find((n) => names.has(n)) ??
      (await git('symbolic-ref', '--quiet', '--short', 'HEAD').catch(() => null))
    );
  }

  // When the work between two commits began, and who wrote its last commit.
  async function story(from, to) {
    const id = `${from}..${to}`;
    if (!details.has(id)) {
      const log = await rows('log', '--max-count=500', `--format=%at${F}%ae${F}%an`, id);
      const times = log.map((r) => r[0] * 1000);
      details.set(
        id,
        log.length && { began: Math.min(...times), commits: log.length, ...person(log[0][1], log[0][2]) },
      );
    }
    return details.get(id);
  }

  // The files that differ between two commits, with lines added and deleted.
  async function files(range) {
    const id = `files ${range}`;
    if (!details.has(id)) {
      const out = await git('diff', '--numstat', '--no-renames', '--no-ext-diff', '--no-textconv', range, '--');
      details.set(
        id,
        out.split('\n').filter(Boolean).map((row) => {
          const [added, deleted, path] = row.split('\t');
          return [path, Number(added) || 0, Number(deleted) || 0]; // "-" for binary files
        }),
      );
    }
    return details.get(id);
  }

  return async function read() {
    const all = await refs();
    if (!all.length) return { lines: [], merges: [], trunk: { head: null, ahead: 0 } };
    const trunk = await trunkName(all);
    // Newest first, so this takes the fresher of the local and origin copies.
    const tip = all.find((r) => r.name === trunk);
    if (!tip) throw new Error(`The branch "${trunk}" is not in ${path}`);

    const lines = [];
    const names = new Set([trunk, ...config.ignore]);
    for (const r of all) {
      if (names.has(r.name) || r.at < Date.now() - config.staleDays * DAY) continue;
      names.add(r.name);
      const work = await story(tip.oid, r.oid);
      if (!work) continue; // Nothing here that the trunk lacks.
      lines.push({
        key: `branch:${r.name}`,
        author: r.author,
        bot: r.bot,
        // A local repo knows nothing of pull requests; pushed is the nearest thing.
        pr: all.some((o) => o.name === r.name && o.ref.startsWith('refs/remotes/')),
        head: r.oid,
        commits: work.commits,
        openedAt: work.began,
        updatedAt: r.at,
        files: await files(`${tip.oid}...${r.oid}`).catch(() => []), // no shared history
      });
      if (lines.length >= config.maxLines) break;
    }

    const merges = [];
    let ahead = 0; // Commits made on the trunk itself since the last merge.
    const log = await rows(
      'log', '--first-parent', '--max-count=400',
      `--format=%H${F}%P${F}%ct${F}%ae${F}%an${F}%s`, tip.oid,
    );
    for (const [oid, parents, at, email, name, subject] of log) {
      if (merges.length >= 40) break;
      const [first, second] = parents.split(' ');
      const mergedAt = at * 1000;
      if (second) {
        const branch = mergedBranch(subject);
        if (branch === trunk) continue; // A pull, not a branch landing.
        const work = await story(first, second);
        merges.push({
          key: `commit:${oid}`,
          line: branch && `branch:${branch}`,
          ...(work ? { author: work.author, bot: work.bot } : person(email, name)),
          commits: work ? work.commits : 1,
          openedAt: work ? work.began : mergedAt,
          mergedAt,
          files: await files(`${first}..${oid}`),
        });
      } else if (/\(#\d+\)$/.test(subject)) {
        // GitHub's squash merges look like this.
        merges.push({
          key: `commit:${oid}`,
          line: null,
          ...person(email, name),
          commits: 1,
          openedAt: mergedAt - DAY / 4,
          mergedAt,
          files: first ? await files(`${first}..${oid}`) : [],
        });
      } else if (!merges.length) ahead++;
    }
    return { lines, merges, trunk: { head: tip.oid, ahead } };
  };
}

function person(email, name) {
  const id = (email ?? '').replace(/[<>]/g, '').toLowerCase() || name;
  return { author: id, bot: /\[bot\]/.test(`${name} ${id}`) };
}
