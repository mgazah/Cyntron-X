const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8080;
const API_URL = (process.env.PAIRING_API_URL || '').replace(/\/+$/, '');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

function safePath(requestUrl) {
  const pathname = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
  const requested = pathname === '/' ? '/index.html' : pathname;
  const file = path.resolve(ROOT, `.${requested}`);
  return file.startsWith(`${ROOT}${path.sep}`) ? file : null;
}

const server = http.createServer((req, res) => {
  const file = safePath(req.url || '/');
  if (!file) {
    res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
    return res.end('Bad request');
  }

  fs.readFile(file, 'utf8', (error, text) => {
    if (error) {
      if (error.code === 'ENOENT') {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        return res.end('Not found');
      }
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('Internal server error');
    }

    const ext = path.extname(file).toLowerCase();
    const body = ext === '.js' && path.basename(file) === 'script.js'
      ? text.replaceAll('__PAIRING_API_URL__', API_URL)
      : text;
    res.writeHead(200, {
      'content-type': MIME[ext] || 'application/octet-stream',
      'cache-control': ext === '.html' || ext === '.js' ? 'no-cache' : 'public, max-age=3600',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin'
    });
    res.end(body);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[pairing-site] listening on ${PORT}`);
  if (!API_URL) console.warn('[pairing-site] PAIRING_API_URL is empty; configure it in Railway Variables.');
});
