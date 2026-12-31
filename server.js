import { createServer } from 'node:http';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename, extname, resolve } from 'node:path';
import { open } from './src/git.js';
import { watch } from './src/life.js';
import { hash, survey } from './src/survey.js';

const here = (path) => new URL(path, import.meta.url);
const EVERY = 4000; // ms between looks at the repo
const DEFAULTS = {
  repo: null,
  trunk: null,
  title: null,
  days: 2,
  most: 60,
  fade: 36,
  ignore: ['main', 'master', 'develop', 'dev', 'staging', 'production', 'gh-pages'],
  port: 4322,
};

function quit(message) {
  console.error(message);
  process.exit(1);
}

function settings() {
  let saved = {};
  try {
    saved = JSON.parse(readFileSync(here('realm.json'), 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') quit(`realm.json could not be read: ${error.message}`);
  }
  const config = { ...DEFAULTS, ...saved };
  const full = (path) => path && resolve(path.replace(/^~(?=\/|$)/, process.env.HOME ?? '~'));
  config.repo = full(process.argv[2] ?? config.repo);
  config.port = Number(process.env.PORT) || config.port;
  if (!config.repo) quit('Which repo? Try:\n  npm start -- /path/to/repo');
  // The saved trunk and title are for the saved repo, not for another one.
  if (config.repo !== full(saved.repo)) Object.assign(config, { trunk: null, title: null });
  if (!statSync(config.repo, { throwIfNoEntry: false })?.isDirectory()) {
    quit(`There is no folder ${config.repo}. The map is drawn from a repo on this computer.`);
  }
  return config;
}

const config = settings();
const repo = await open(config.repo).catch((error) => quit(`${config.repo}: ${error.message}`));
// Uncommitted work belongs to whoever this clone commits as.
config.author = (await repo.git('config', 'user.name').catch(() => '')).trim();
const look = watch(repo, config);

// Where everything is on the map is remembered, so the land stays put.
const atlas = here(`.atlas/${hash(config.repo).toString(16)}.json`);
let memory = null;
try {
  memory = JSON.parse(readFileSync(atlas, 'utf8'));
} catch {
  // Never surveyed before.
}

let land = null;
let life = null;
let trouble = null;

async function chart(trunk) {
  const out = await repo.git('ls-tree', '-r', '-l', '-z', trunk);
  const files = out.split('\0').filter(Boolean).flatMap((row) => {
    const [about, path] = row.split('\t');
    const [, type, , bytes] = about.split(/\s+/);
    return type === 'blob' ? [{ path, bytes: Number(bytes) || 0 }] : [];
  });
  const mark = hash(files.map((f) => f.path).join('\0')).toString(16);
  if (land?.mark === mark) return;
  const name = config.title ?? basename(config.repo);
  const { provinces, memory: next } = survey(files, memory, name);
  // The same list as long as no province was added, so `look` can tell.
  const same = memory && memory.provinces.length === next.provinces.length;
  memory = { ...next, provinces: same ? memory.provinces : next.provinces };
  land = { mark, name, provinces, files: files.length };
  mkdirSync(here('.atlas/'), { recursive: true });
  writeFileSync(atlas, JSON.stringify(memory));
}

async function refresh() {
  try {
    if (!life) await chart(await trunkRef());
    const next = await look(memory.provinces);
    if (next !== life) {
      await chart(next.trunk.head);
      life = next;
      life.mark = `${next.trunk.head}-${Date.now()}`;
    }
    if (trouble) console.log('Reading again.');
    trouble = null;
  } catch (error) {
    // Keep serving what was there, and say each problem once.
    if (error.message !== trouble) console.error(`Could not read ${config.repo}: ${error.message}`);
    trouble = error.message;
  }
  setTimeout(refresh, EVERY);
}

// Only needed for the first survey, before anything has been looked at.
async function trunkRef() {
  const tries = config.trunk
    ? [`refs/remotes/origin/${config.trunk}`, `refs/heads/${config.trunk}`]
    : ['refs/remotes/origin/HEAD', 'HEAD'];
  for (const ref of tries) {
    const found = await repo.git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`).catch(() => null);
    if (found) return found.trim();
  }
  throw new Error(config.trunk ? `There is no branch "${config.trunk}" here` : 'There are no commits here yet');
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.ttf': 'font/ttf',
};

const server = createServer(async (req, res) => {
  const host = (req.headers.host ?? '').replace(/:\d+$/, '');
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const send = (status, type, body) => res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }).end(body);
  const news = (what) => {
    if (!what?.mark) return send(503, 'application/json', JSON.stringify({ trouble }));
    if (searchParams.get('seen') === what.mark) return res.writeHead(204).end();
    return send(200, 'application/json', JSON.stringify(what));
  };
  // Only answer to this computer's own names, so no other site can read it.
  if (!['localhost', '127.0.0.1'].includes(host)) return send(403, 'text/plain', 'Forbidden');
  if (pathname === '/api/land') return news(land);
  if (pathname === '/api/life') return news(life);
  const file = pathname === '/' ? 'index.html' : pathname.slice(1);
  if (!/^(fonts\/)?[\w-]+\.\w+$/.test(file) || !TYPES[extname(file)]) return send(404, 'text/plain', 'Not found');
  try {
    send(200, TYPES[extname(file)], await readFile(here(`public/${file}`)));
  } catch {
    send(404, 'text/plain', 'Not found');
  }
});

server.on('error', (error) => quit(error.code === 'EADDRINUSE' ? `Port ${config.port} is already in use.` : error.message));
server.listen(config.port, '127.0.0.1', () => {
  console.log(`Surveying ${config.repo}\nOpen http://localhost:${config.port}`);
  refresh();
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    repo.close();
    process.exit(0);
  });
}
