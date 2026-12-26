import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import worker from '../src/worker.ts';

await mkdir('.local', { recursive: true });
const sql = new DatabaseSync('.local/preview.sqlite');
sql.exec(await readFile('migrations/0001_initial.sql', 'utf8'));
const folder = resolve('dist');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const env = {
  ...process.env,
  DB: { prepare(query) { return {
    bind(...values) { return {
      async first() { return sql.prepare(query).get(...values) ?? null; },
      async run() { return sql.prepare(query).run(...values); },
    }; },
  }; } },
  ASSETS: { async fetch(req) {
    const url = new URL(req.url);
    const file = resolve(folder, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
    if (!file.startsWith(folder + sep)) return new Response('Page unavailable', { status: 404 });
    try {
      return new Response(await readFile(file), { headers: { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' } });
    } catch {
      return new Response('Page unavailable', { status: 404 });
    }
  } },
};
const port = Number(process.env.PORT ?? 4173);
createServer(async (req, res) => {
  try {
    const request = new Request('http://127.0.0.1:' + port + req.url, { method: req.method,
      headers: req.headers, ...(req.method === 'POST' ? { body: Readable.toWeb(req), duplex: 'half' } : {}) });
    const response = await worker.fetch(request, env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(res);
    else res.end();
  } catch {
    res.writeHead(500).end('Local preview failed');
  }
}).listen(port, '127.0.0.1', () => console.info('Preview ready at http://127.0.0.1:' + port));
