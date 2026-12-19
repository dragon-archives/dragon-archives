// Local preview server with rebuild on page load.
// Run: bun serve.js   (then open http://127.0.0.1:4321)

import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { build, ROOT } from './build.js';

const PORT = Number(process.env.PORT || 4321);
const DIST = join(ROOT, 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
};

build();

const server = Bun.serve({
  hostname: '127.0.0.1',
  port: PORT,
  async fetch(request) {
    const url = new URL(request.url);
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return new Response('Bad request', { status: 400 });
    }

    // Page requests rebuild first so content edits show up on refresh.
    const looksLikeFile = /\.[a-z0-9]+$/i.test(pathname);
    if (!looksLikeFile) {
      try {
        build({ quiet: true });
      } catch (error) {
        return new Response(
          `<pre style="padding:24px;font:14px/1.5 Consolas,monospace;white-space:pre-wrap">build error:\n\n${String(
            error?.message || error
          )
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')}</pre>`,
          { status: 500, headers: { 'content-type': 'text/html; charset=utf-8' } }
        );
      }
    }

    let filePath = join(DIST, pathname);
    if (!filePath.startsWith(DIST)) return new Response('Forbidden', { status: 403 });

    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = join(filePath, 'index.html');
    }
    if (!existsSync(filePath) && existsSync(`${filePath}.html`)) {
      filePath = `${filePath}.html`;
    }

    if (!existsSync(filePath)) {
      return new Response('Not found', { status: 404 });
    }

    const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase();
    const headers = new Headers({
      'content-type': MIME[ext] || 'application/octet-stream',
      'cache-control': 'no-store',
    });
    return new Response(Bun.file(filePath), { headers });
  },
});

console.log(`preview: http://127.0.0.1:${server.port}`);
