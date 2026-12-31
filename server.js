import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Areas } from './src/areas.js';
import { demo } from './src/demo.js';
import { github } from './src/github.js';
import { local } from './src/local.js';
import { Palette, hash, shape } from './src/snapshot.js';

const here = (path) => new URL(path, import.meta.url);
const DEFAULTS = {
  repo: null,
  trunk: null,
  colorBy: 'auto',
  staleDays: 14,
  maxLines: 3,
  ignore: ['main', 'master', 'develop', 'dev', 'staging', 'production', 'gh-pages'],
  port: 4321,
};

function quit(message) {
  console.error(message);
  process.exit(1);
}

function settings() {
  let saved = {};
  try {
    saved = JSON.parse(readFileSync(here('config.json'), 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') quit(`config.json could not be read: ${error.message}`);
  }
  const config = { ...DEFAULTS, ...saved };
  const [arg] = process.argv.slice(2);
  if (arg) config.repo = arg;
  // There are eight lanes; two stay free for branches on their way back in.
  config.maxLines = Math.min(6, config.maxLines);
  return config;
}

function source(config) {
  const { repo } = config;
  if (repo === '--demo') return { name: 'made-up activity', read: demo(), every: 2000 };
  if (!repo) {
    quit('Which repo? Try:\n  npm start -- owner/name\n  npm start -- /path/to/repo\n  npm run demo');
  }
  const path = resolve(repo.replace(/^~(?=\/|$)/, process.env.HOME ?? '~'));
  if (statSync(path, { throwIfNoEntry: false })?.isDirectory()) {
    return { name: path, read: local(path, config), every: 5000 };
  }
  if (/^[\w.-]+\/[\w.-]+$/.test(repo)) return { name: repo, read: github(repo, config), every: 60000 };
  return quit(`"${repo}" is neither a folder nor an owner/name on GitHub.`);
}

const config = settings();
const { name, read, every } = source(config);
const palette = new Palette(
  config.repo === '--demo' ? null : fileURLToPath(here(`.state/${hash(name)}.json`)),
  config.colorBy,
);

const areas = new Areas();

let snapshot = null;
let trouble = null;
async function refresh() {
  try {
    snapshot = shape(await read(), { ...config, palette, areas });
    if (trouble) console.log('Reading again.');
    trouble = null;
  } catch (error) {
    // Keep serving the last good snapshot, and say each problem once.
    if (error.message !== trouble) console.error(`Could not read ${name}: ${error.message}`);
    trouble = error.message;
  }
  setTimeout(refresh, every);
}

const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/main.js': ['main.js', 'text/javascript; charset=utf-8'],
  '/scene.js': ['scene.js', 'text/javascript; charset=utf-8'],
  '/feed.js': ['feed.js', 'text/javascript; charset=utf-8'],
  '/ink.js': ['ink.js', 'text/javascript; charset=utf-8'],
  '/rings.js': ['rings.js', 'text/javascript; charset=utf-8'],
  '/draw-rings.js': ['draw-rings.js', 'text/javascript; charset=utf-8'],
  '/loom.js': ['loom.js', 'text/javascript; charset=utf-8'],
  '/draw-loom.js': ['draw-loom.js', 'text/javascript; charset=utf-8'],
  '/glass.js': ['glass.js', 'text/javascript; charset=utf-8'],
  '/palette.js': ['palette.js', 'text/javascript; charset=utf-8'],
};

const server = createServer(async (req, res) => {
  const host = (req.headers.host ?? '').replace(/:\d+$/, '');
  const pathname = req.url.split('?')[0];
  const send = (status, type, body) =>
    res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }).end(body);
  // Only answer to this computer's own names, so no other site can read it.
  if (!['localhost', '127.0.0.1'].includes(host)) return send(403, 'text/plain', 'Forbidden');
  if (pathname === '/api/snapshot') {
    return snapshot
      ? send(200, 'application/json', JSON.stringify(snapshot))
      : send(503, 'application/json', '{}');
  }
  const file = FILES[pathname];
  if (!file) return send(404, 'text/plain', 'Not found');
  send(200, file[1], await readFile(here(`public/${file[0]}`)));
});

server.on('error', (error) =>
  quit(error.code === 'EADDRINUSE' ? `Port ${config.port} is already in use.` : error.message),
);
server.listen(config.port, '127.0.0.1', () => {
  console.log(`Showing ${name}\nOpen http://localhost:${config.port}`);
  refresh();
});
