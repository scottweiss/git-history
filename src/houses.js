// Whose branch is it? Agents tend to put their name in front of a branch, as
// in `pip/faster-tests`, so that is the house it belongs to. Prefixes that say
// what kind of work it is are not names. There the agent that a commit thanks as
// its co-author counts, or else the author.

const KINDS = new Set(
  `feature features feat fix fixes bug bugfix hotfix chore docs doc test tests refactor perf ci build style
  release releases wip revert experiment spike dev main backup archive integration promotion frontend backend
  user users temp tmp draft pr pull issue task`.split(/\s+/),
);

const FEWEST = 3; // branches before a prefix counts as a name

// Agents that sign as co-authors, by the first word of their name.
const AGENTS = /^(aider|amp|claude|codex|copilot|cursor|devin|gemini|jules|windsurf)\b/i;

export function houses(names, authors = []) {
  const met = new Map();
  for (const name of names) {
    const prefix = first(name);
    if (prefix) met.set(prefix, (met.get(prefix) ?? 0) + 1);
  }
  // "adalovelace" and "Ada Lovelace" are one person.
  const whole = new Map([...authors].filter((a) => /\s/.test(a)).map((a) => [a.replace(/\s/g, '').toLowerCase(), a]));
  return (branch, author, helpers = '') => {
    const prefix = first(branch ?? '');
    if (prefix && met.get(prefix) >= FEWEST) return title(prefix);
    const agent = [...helpers.split('\x03'), author ?? ''].map((h) => AGENTS.exec(h.trim())?.[1]).find(Boolean);
    if (agent) return title(agent.toLowerCase());
    return title((whole.get((author ?? '').toLowerCase()) ?? author ?? '').split(/[\s@<]/)[0] || 'Wanderers');
  };
}

function first(name) {
  const cut = name.indexOf('/');
  const prefix = name.slice(0, Math.max(0, cut)).toLowerCase();
  // Something like crew-346 is a ticket.
  return prefix && !KINDS.has(prefix) && !/\d/.test(prefix) ? prefix : null;
}

const title = (word) => word[0].toUpperCase() + word.slice(1);

// Asks git for the co-authors of a commit, in the form that the above expects.
export const HELPERS = '%(trailers:key=Co-authored-by,valueonly,separator=%x03)';

// The branch a merge commit brought in, read from its subject.
export function mergedBranch(subject) {
  const m =
    /^Merge (?:remote-tracking )?branch '([^']+)'/.exec(subject) ??
    /^Merge pull request #\d+ from [^/\s]+\/(\S+)/.exec(subject);
  return m ? m[1].replace(/^origin\//, '') : null;
}
