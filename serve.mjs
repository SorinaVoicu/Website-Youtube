import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('./', import.meta.url));
const PORT = Number(process.env.PORT) || 3001;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.mjs':  'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.webp': 'image/webp',
  '.ico':  'image/x-icon',
  '.woff': 'font/woff',
  '.woff2':'font/woff2',
  '.ttf':  'font/ttf',
  '.otf':  'font/otf',
};

const server = http.createServer(async (req, res) => {
  try {
    let urlPath = decodeURIComponent(req.url.split('?')[0]);
    if (urlPath === '/') urlPath = '/index.html';

    // Try serving from /site/ first (current build), then root
    const candidates = [
      join(ROOT, 'site', urlPath),
      join(ROOT, urlPath),
    ];

    let filePath = null;
    let st = null;
    for (const c of candidates) {
      const normalized = normalize(c);
      if (!normalized.startsWith(ROOT)) continue;
      try {
        st = await stat(normalized);
        if (st.isDirectory()) {
          const idx = join(normalized, 'index.html');
          const idxStat = await stat(idx).catch(() => null);
          if (idxStat?.isFile()) { filePath = idx; break; }
          continue;
        }
        filePath = normalized;
        break;
      } catch { /* try next */ }
    }

    if (!filePath) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end(`404 — ${urlPath}`);
      return;
    }

    const ext = extname(filePath).toLowerCase();
    const body = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(body);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end(`500 — ${err.message}`);
  }
});

server.listen(PORT, () => {
  console.log(`Serving http://localhost:${PORT}`);
  console.log(`Roots: ./site (primary), ./ (fallback)`);
});
