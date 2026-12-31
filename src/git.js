import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Runs git on a repo without ever changing it. Nothing is fetched and no lock
// is taken. Trying out a merge makes new objects, so those go to a folder of
// our own, which `close` removes.
export async function open(path) {
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0', LC_ALL: 'C' };
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY']) delete env[name];
  const run = (args, more) =>
    new Promise((resolve, reject) => {
      const options = { env: { ...env, ...more }, maxBuffer: 256e6, timeout: 60000 };
      execFile('git', ['-C', path, ...args], options, (error, out, err) => {
        if (error && typeof error.code !== 'number') reject(error);
        else resolve({ code: error?.code ?? 0, out, err });
      });
    });
  const git = async (...args) => {
    const { code, out, err } = await run(args);
    if (code) throw new Error(err.trim().split('\n')[0] || `git ${args[0]} failed`);
    return out;
  };

  const objects = (await git('rev-parse', '--path-format=absolute', '--git-path', 'objects')).trim();
  const scratch = mkdtempSync(join(tmpdir(), 'mini-git-viz-'));
  const apart = { GIT_OBJECT_DIRECTORY: scratch, GIT_ALTERNATE_OBJECT_DIRECTORIES: objects };

  return {
    git,
    // What merging two commits would give: the tree, and the files in conflict.
    async merge(a, b) {
      const args = ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', a, b];
      const { code, out } = await run(args, apart);
      if (code > 1) return null; // no shared history, say
      const [tree, ...files] = out.split('\0').filter(Boolean);
      return { tree, files: code === 1 ? [...new Set(files)] : [] };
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
export async function each(list, ask, atOnce = 6) {
  const out = new Array(list.length);
  let next = 0;
  const work = async () => {
    while (next < list.length) {
      const i = next++;
      out[i] = await ask(list[i], i);
    }
  };
  await Promise.all(Array.from({ length: atOnce }, work));
  return out;
}
