// Whose branch is it? Agents tend to put their name in front of a branch, as
// in `pip/faster-tests`, so that is the house it belongs to. Prefixes that say
// what kind of work it is are not names, and there the author counts.

const KINDS = new Set(
  `feature features feat fix fixes bug bugfix hotfix chore docs doc test tests refactor perf ci build style
  release releases wip revert experiment spike dev main backup archive integration promotion frontend backend
  user users temp tmp draft pr pull issue task`.split(/\s+/),
);

const FEWEST = 3; // branches before a prefix counts as a name

export function houses(names) {
  const met = new Map();
  for (const name of names) {
    const prefix = first(name);
    if (prefix) met.set(prefix, (met.get(prefix) ?? 0) + 1);
  }
  return (branch, author) => {
    const prefix = first(branch ?? '');
    if (prefix && met.get(prefix) >= FEWEST) return title(prefix);
    return title((author ?? '').split(/[\s@<]/)[0] || 'Wanderers');
  };
}

function first(name) {
  const cut = name.indexOf('/');
  const prefix = name.slice(0, Math.max(0, cut)).toLowerCase();
  // Something like crew-346 is a ticket.
  return prefix && !KINDS.has(prefix) && !/\d/.test(prefix) ? prefix : null;
}

const title = (word) => word[0].toUpperCase() + word.slice(1);

// The branch a merge commit brought in, read from its subject.
export function mergedBranch(subject) {
  const m =
    /^Merge (?:remote-tracking )?branch '([^']+)'/.exec(subject) ??
    /^Merge pull request #\d+ from [^/\s]+\/(\S+)/.exec(subject);
  return m ? m[1].replace(/^origin\//, '') : null;
}
