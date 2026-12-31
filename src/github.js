import { mergedBranch, run } from './run.js';

const DAY = 864e5;
const PR = `number createdAt updatedAt mergedAt isDraft isCrossRepository headRefName headRefOid baseRefName additions deletions changedFiles commits{totalCount} author{__typename login}`;
const REFS = `refs(refPrefix:"refs/heads/",first:100,after:$after){
  pageInfo{hasNextPage endCursor}
  nodes{name target{...on Commit{oid committedDate author{name user{login}}}}}
}`;

const MAIN = `query($owner:String!,$name:String!,$trunk:String!,$after:String){
  repository(owner:$owner,name:$name){
    trunk:ref(qualifiedName:$trunk){target{...on Commit{history(first:50){nodes{
      oid committedDate messageHeadline parents(first:1){totalCount}
      author{name user{login}} associatedPullRequests(first:1){totalCount}
    }}}}}
    open:pullRequests(states:OPEN,first:50,orderBy:{field:UPDATED_AT,direction:DESC}){nodes{${PR}}}
    merged:pullRequests(states:MERGED,first:50,orderBy:{field:UPDATED_AT,direction:DESC}){nodes{${PR}}}
    ${REFS}
  }
}`;
const MORE = `query($owner:String!,$name:String!,$after:String){repository(owner:$owner,name:$name){${REFS}}}`;

// Asks GitHub through the `gh` command, so this app never handles a token.
async function graphql(query, fields) {
  const args = ['api', 'graphql', '-f', `query=${query}`];
  for (const [k, v] of Object.entries(fields)) if (v != null) args.push('-f', `${k}=${v}`);
  return JSON.parse(await run('gh', args)).data.repository;
}

const time = (iso) => Date.parse(iso);
const person = (a) => ({
  author: a?.login ?? a?.user?.login ?? a?.name ?? null,
  bot: a?.__typename === 'Bot' || /\[bot\]$/.test(a?.login ?? a?.user?.login ?? a?.name ?? ''),
});
const size = (pr) => ({
  number: pr.number,
  head: pr.headRefOid,
  added: pr.additions,
  deleted: pr.deletions,
  touched: pr.changedFiles,
});
// A branch keeps one key before, during and after its pull request.
const keyOf = (pr) => (pr.isCrossRepository ? `pr:${pr.number}` : `branch:${pr.headRefName}`);

export function parse(repo, refs, { trunk, ignore, staleDays }, now = Date.now()) {
  const open = repo.open.nodes;
  const merged = repo.merged.nodes.filter((pr) => pr.baseRefName === trunk);

  const lines = open.map((pr) => ({
    key: keyOf(pr),
    ...person(pr.author),
    pr: !pr.isDraft,
    ...size(pr),
    commits: pr.commits.totalCount,
    openedAt: time(pr.createdAt),
    updatedAt: time(pr.updatedAt),
  }));

  const merges = merged.map((pr) => ({
    key: `pr:${pr.number}`,
    line: keyOf(pr),
    ...person(pr.author),
    ...size(pr),
    commits: pr.commits.totalCount,
    openedAt: time(pr.createdAt),
    mergedAt: time(pr.mergedAt),
  }));
  // Merges pushed straight to the trunk, without a pull request.
  const history = repo.trunk?.target?.history?.nodes ?? [];
  for (const c of history) {
    if (c.parents.totalCount < 2 || c.associatedPullRequests.totalCount > 0) continue;
    const branch = mergedBranch(c.messageHeadline);
    if (branch === trunk) continue;
    merges.push({
      key: `commit:${c.oid}`,
      line: branch && `branch:${branch}`,
      head: c.oid,
      ...person(c.author),
      commits: 1,
      openedAt: time(c.committedDate) - DAY / 4,
      mergedAt: time(c.committedDate),
    });
  }

  // Branches without a pull request that may still hold unmerged work.
  const done = new Map();
  for (const m of merges) if (m.line) done.set(m.line, Math.max(m.mergedAt, done.get(m.line) ?? 0));
  const taken = new Set(lines.map((l) => l.key));
  const bare = refs
    .filter((r) => r.target?.committedDate && r.name !== trunk && !ignore.includes(r.name))
    .map((r) => ({
      name: r.name,
      key: `branch:${r.name}`,
      ...person(r.target.author),
      pr: false,
      head: r.target.oid,
      openedAt: time(r.target.committedDate),
      updatedAt: time(r.target.committedDate),
    }))
    .filter((b) => !taken.has(b.key) && b.updatedAt > (done.get(b.key) ?? 0))
    .filter((b) => b.updatedAt >= now - staleDays * DAY)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 10);
  // Commits made on the trunk itself since the last merge.
  const last = Math.max(0, ...merges.map((m) => m.mergedAt));
  const ahead = history.filter((c) => time(c.committedDate) > last + 6e4).length;
  return { lines, merges, bare, trunk: { head: history[0]?.oid ?? null, ahead } };
}

export function github(repo, config) {
  const [owner, name] = repo.split('/');
  const files = new Map(); // what was touched, by newest commit, so each is asked for once
  let trunk = config.trunk;

  // Fills in the files behind each line and merge. The print works without
  // them, so anything that fails is left for the next read.
  async function look(lines, merges, base) {
    const missing = [...lines, ...merges].filter((o) => o.head && !files.has(o.head));
    const prs = missing.filter((o) => o.number);
    const asks = [];
    for (let i = 0; i < prs.length; i += 25) {
      const some = prs.slice(i, i + 25);
      const fields = some
        .map((o) => `p${o.number}:pullRequest(number:${o.number}){files(first:100){nodes{path additions deletions}}}`)
        .join(' ');
      asks.push(
        graphql(`query($owner:String!,$name:String!){repository(owner:$owner,name:$name){${fields}}}`, { owner, name }).then(
          (found) => {
            for (const o of some) {
              const nodes = found[`p${o.number}`].files?.nodes ?? [];
              files.set(o.head, nodes.map((f) => [f.path, f.additions, f.deletions]));
            }
          },
        ),
      );
    }
    for (const o of missing.filter((o) => !o.number)) {
      const what = lines.includes(o) ? `compare/${base}...${o.head}` : `commits/${o.head}`;
      asks.push(
        run('gh', ['api', `repos/${owner}/${name}/${what}`]).then((text) => {
          files.set(o.head, (JSON.parse(text).files ?? []).map((f) => [f.filename, f.additions, f.deletions]));
        }),
      );
    }
    await Promise.allSettled(asks);
    for (const o of [...lines, ...merges]) o.files = files.get(o.head) ?? [];
  }

  return async function read() {
    trunk ??= (
      await graphql(
        'query($owner:String!,$name:String!){repository(owner:$owner,name:$name){defaultBranchRef{name}}}',
        { owner, name },
      )
    ).defaultBranchRef.name;

    const found = await graphql(MAIN, { owner, name, trunk: `refs/heads/${trunk}` });
    if (!found.trunk) throw new Error(`The branch "${trunk}" is not in ${repo}`);
    const refs = [...found.refs.nodes];
    let page = found.refs.pageInfo;
    for (let i = 0; page.hasNextPage && i < 9; i++) {
      const more = await graphql(MORE, { owner, name, after: page.endCursor });
      refs.push(...more.refs.nodes);
      page = more.refs.pageInfo;
    }

    const { lines, merges, bare, trunk: state } = parse(found, refs, { ...config, trunk });
    if (bare.length) {
      // `behindBy` is how many commits the branch has that the trunk lacks.
      const vars = bare.map((_, i) => `$b${i}:String!`).join(',');
      const asks = bare
        .map((_, i) => `r${i}:ref(qualifiedName:$b${i}){compare(headRef:$trunk){behindBy}}`)
        .join(' ');
      const fields = Object.fromEntries(bare.map((b, i) => [`b${i}`, `refs/heads/${b.name}`]));
      const compared = await graphql(
        `query($owner:String!,$name:String!,$trunk:String!,${vars}){repository(owner:$owner,name:$name){${asks}}}`,
        { owner, name, trunk: `refs/heads/${trunk}`, ...fields },
      );
      bare.forEach((b, i) => {
        const commits = compared[`r${i}`]?.compare?.behindBy;
        if (commits > 0) lines.push({ ...b, commits });
      });
    }
    await look(lines, merges, state.head);
    return { lines, merges, trunk: state };
  };
}
