#!/usr/bin/env node
// Minimal static server for dist/ (local preview, localhost only). Usage: node scripts/serve.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/editions.mjs';

const DIST = path.join(ROOT, 'dist');
const port = Number(process.argv[2]) || 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' };

/** Maps a request path to a regular file inside dist/, or null. */
function resolveFile(pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return null; // malformed %-escape
  }
  if (rel.includes('\0')) return null;
  let file = path.join(DIST, rel);
  const inside = (p, root) => p === root || p.startsWith(root + path.sep); // not a bare startsWith: "dist-x" must not pass
  if (!inside(file, DIST)) return null;
  try {
    if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    // resolve symlinks so a link inside dist/ cannot point out of it
    file = fs.realpathSync(file);
    return inside(file, fs.realpathSync(DIST)) && fs.statSync(file).isFile() ? file : null;
  } catch {
    return null;
  }
}

http
  .createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405, { allow: 'GET, HEAD' }).end();
    const file = resolveFile(new URL(req.url, 'http://localhost').pathname);
    const found = file !== null;
    const target = found ? file : path.join(DIST, '404.html');
    let body;
    try {
      body = fs.readFileSync(target);
    } catch {
      return res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found (run: node scripts/build.mjs)');
    }
    res.writeHead(found ? 200 : 404, { 'content-type': TYPES[path.extname(target)] || 'application/octet-stream', 'x-content-type-options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : body);
  })
  .listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/  (Ctrl+C ukončí)`));
