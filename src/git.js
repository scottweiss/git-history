import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Runs git without ever stopping to ask for a password.
export function run(args, more = {}, timeout = 60000, input = null) {
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C', ...more };
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[name];
  return new Promise((resolve, reject) => {
    const child = execFile('git', args, { env, maxBuffer: 256e6, timeout }, (error, out, err) => {
      if (error?.killed) reject(new Error(`git ${args.find((a) => /^[a-z]/.test(a)) ?? ''} took too long`));
      else if (error && typeof error.code !== 'number') reject(error);
      else resolve({ code: error?.code ?? 0, out, err });
    });
    if (input === null) return;
    child.stdin.on('error', () => {}); // git may be gone before it has read it all
    child.stdin.end(input);
  });
}

// The first line of what git complained about, without any password in it.
export const complaint = (err) =>
  (err.trim().split('\n').find((l) => /^(fatal|error)/.test(l)) ?? err.trim().split('\n')[0] ?? '').replace(/\/\/[^@/\s]*@/g, '//');

export async function ask(args, more, timeout) {
  const { code, out, err } = await run(args, more, timeout);
  if (code) throw new Error(complaint(err) || 'git failed');
  return out;
}

// Reads a repo without ever changing it. Nothing is fetched and no lock is
// taken. Trying out a merge makes new objects, so those go to a folder of our
// own, which `close` removes. `also` is another place to find objects in.
export async function open(path, also = null) {
  const known = also ? { GIT_ALTERNATE_OBJECT_DIRECTORIES: also } : {};
  const git = (...args) => ask(['-C', path, ...args], known);
  const objects = (await git('rev-parse', '--path-format=absolute', '--git-path', 'objects')).trim();
  const scratch = mkdtempSync(join(tmpdir(), 'mini-git-viz-'));
  const apart = { GIT_OBJECT_DIRECTORY: scratch, GIT_ALTERNATE_OBJECT_DIRECTORIES: [also, objects].filter(Boolean).join(':') };

  return {
    git,
    objects,
    // What merging two commits would give: the tree, and the files in conflict.
    async merge(a, b) {
      const args = ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', a, b];
      const { code, out } = await run(['-C', path, ...args], apart);
      if (code > 1) return null; // no shared history, say
      const [tree, ...files] = out.split('\0').filter(Boolean);
      return { tree, files: code === 1 ? [...new Set(files)] : [] };
    },
    // What merging them would leave in one file, with git's marks around every quarrel.
    async torn(a, b, file) {
      const tried = await this.merge(a, b);
      if (!tried?.files.includes(file)) return null;
      const { code, out } = await run(['-C', path, 'cat-file', 'blob', `${tried.tree}:${file}`], apart);
      return code ? null : out;
    },
    // How large objects are, a row for each. Those that are missing stay so.
    async sizes(oids) {
      const { code, out, err } = await run(['-C', path, 'cat-file', '--batch-check=%(objectname) %(objectsize)'], { ...known, GIT_NO_LAZY_FETCH: '1' }, 60000, oids.join('\n'));
      if (code) throw new Error(complaint(err) || 'git failed');
      return out;
    },
    // The same questions, asked in one of the repo's other working folders.
    async inside(folder, ...args) {
      const { code, out } = await run(['-C', folder, ...args]);
      return code ? null : out;
    },
    close: () => rmSync(scratch, { recursive: true, force: true }),
  };
}

// Goes through a list a few at a time, keeping the order of the answers.
export async function each(list, work, atOnce = 6) {
  const out = new Array(list.length);
  let next = 0;
  const go = async () => {
    while (next < list.length) {
      const i = next++;
      out[i] = await work(list[i], i);
    }
  };
  await Promise.all(Array.from({ length: atOnce }, go));
  return out;
}
