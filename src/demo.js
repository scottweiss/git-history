// Made-up activity, for looking at the print without a repo.
export function demo() {
  const HOUR = 36e5;
  const start = Date.now();
  const any = (n) => Math.floor(Math.random() * n);
  const people = ['ada', 'ben', 'cy', 'dot', 'eve'];
  const folders = ['app/pages', 'app/parts', 'app/style', 'server/api', 'server/jobs', 'docs', 'test'];
  // Mostly small changes near each other, and now and then a big one.
  const files = () => {
    const near = any(folders.length);
    return Array.from({ length: 1 + any(9) }, (_, i) => {
      const folder = folders[(near + (any(3) ? 0 : any(3))) % folders.length];
      const lines = Math.round(6 * 2 ** (Math.random() * 6));
      return [`${folder}/${i}`, lines, Math.round(lines * Math.random() ** 2)];
    });
  };
  let count = 0;
  const sha = () => `sha${++count}`;
  const branch = (more) => ({
    key: `branch:${++count}`,
    author: people[Math.min(any(6), 4)],
    bot: false,
    pr: false,
    head: sha(),
    commits: 1,
    openedAt: Date.now(),
    updatedAt: Date.now(),
    files: files(),
    ...more,
  });
  const land = (l, more) => ({ ...l, key: `merge:${l.key}`, line: l.key, ...more });
  const trunk = { head: sha(), ahead: 1 };
  const merges = Array.from({ length: 32 }, (_, i) => {
    const mergedAt = start - (i + 1) * 5 * HOUR;
    return land(branch({ commits: 1 + any(8) }), { openedAt: mergedAt - any(90) * HOUR, mergedAt });
  });
  let lines = [
    branch({ pr: true, commits: 6, updatedAt: start - HOUR }),
    branch({ commits: 3, updatedAt: start - 2 * HOUR }),
    branch({ pr: true, commits: 12, updatedAt: start - 3 * HOUR }),
  ];
  let next = start + 7000;

  return async function read() {
    if (Date.now() < next) return { lines, merges, trunk };
    next = Date.now() + 7000 + any(6000);
    const roll = Math.random();
    const l = lines[any(lines.length)];
    if (lines.length < 2 || (roll < 0.2 && lines.length < 5)) {
      lines = [...lines, branch()];
    } else if (roll < 0.6) {
      const grown = { ...l, head: sha(), commits: l.commits + 1, updatedAt: Date.now(), files: [...l.files, ...files()] };
      lines = lines.map((o) => (o === l ? grown : o));
    } else if (roll < 0.68) {
      trunk.head = sha();
    } else if (!l.pr) {
      lines = lines.map((o) => (o === l ? { ...l, pr: true } : o));
    } else {
      lines = lines.filter((o) => o !== l);
      merges.unshift(land(l, { openedAt: Date.now() - any(60) * HOUR, mergedAt: Date.now() }));
      trunk.head = sha();
    }
    return { lines, merges, trunk };
  };
}
