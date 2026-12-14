import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  bookSession,
  cancelSession,
  completeSession,
  createOffer,
  rateSession,
} from './src/engine.js';
import { createSeedState } from './src/seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = path.join(__dirname, 'data', 'db.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function readDb(dbPath) {
  try {
    if (!fs.existsSync(dbPath)) {
      const seed = createSeedState();
      writeDb(dbPath, seed);
      return seed;
    }
    const raw = fs.readFileSync(dbPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.members) || !Array.isArray(parsed.offers)) {
      const seed = createSeedState();
      writeDb(dbPath, seed);
      return seed;
    }
    return parsed;
  } catch {
    const seed = createSeedState();
    writeDb(dbPath, seed);
    return seed;
  }
}

function writeDb(dbPath, state) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const tmpPath = `${dbPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpPath, dbPath);
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1024 * 1024) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      if (!data) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(reqPath, res) {
  const cleanPath = reqPath === '/' ? '/index.html' : reqPath;
  const resolved = path.resolve(__dirname, `.${cleanPath}`);

  // Prevent path traversal outside project root and disallow reading db.json directly
  if (!resolved.startsWith(__dirname) || resolved.startsWith(path.join(__dirname, 'data'))) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(resolved);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(resolved).pipe(res);
}

export function createAppServer({ dbPath = DEFAULT_DB_PATH } = {}) {
  // Serialize state-mutating requests so concurrent calls never overwrite each other
  let mutationChain = Promise.resolve();
  const withLock = (fn) => {
    const next = mutationChain.then(fn, fn);
    mutationChain = next.catch(() => {});
    return next;
  };

  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost');
    const pathname = url.pathname;
    const method = req.method || 'GET';

    try {
      if (pathname === '/api/health' && method === 'GET') {
        sendJson(res, 200, { ok: true });
        return;
      }

      if (pathname === '/api/state' && method === 'GET') {
        const state = readDb(dbPath);
        sendJson(res, 200, { ok: true, state });
        return;
      }

      if (pathname === '/api/reset' && method === 'POST') {
        const state = await withLock(() => {
          const fresh = createSeedState();
          writeDb(dbPath, fresh);
          return fresh;
        });
        sendJson(res, 200, { ok: true, state });
        return;
      }

      if (pathname === '/api/bookings' && method === 'POST') {
        const body = await readBody(req);
        const result = await withLock(() => {
          const current = readDb(dbPath);
          const out = bookSession(current, body, Date.now());
          if (out.ok) writeDb(dbPath, out.state);
          return out;
        });
        sendJson(res, result.ok ? 201 : 400, result);
        return;
      }

      const cancelMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/cancel$/);
      if (cancelMatch && method === 'POST') {
        const body = await readBody(req);
        const bookingId = decodeURIComponent(cancelMatch[1]);
        const result = await withLock(() => {
          const current = readDb(dbPath);
          const out = cancelSession(current, { ...body, bookingId }, Date.now());
          if (out.ok) writeDb(dbPath, out.state);
          return out;
        });
        sendJson(res, result.ok ? 200 : 400, result);
        return;
      }

      const completeMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/complete$/);
      if (completeMatch && method === 'POST') {
        const body = await readBody(req);
        const bookingId = decodeURIComponent(completeMatch[1]);
        const result = await withLock(() => {
          const current = readDb(dbPath);
          const out = completeSession(current, { ...body, bookingId }, Date.now());
          if (out.ok) writeDb(dbPath, out.state);
          return out;
        });
        sendJson(res, result.ok ? 200 : 400, result);
        return;
      }

      const rateMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/rate$/);
      if (rateMatch && method === 'POST') {
        const body = await readBody(req);
        const bookingId = decodeURIComponent(rateMatch[1]);
        const result = await withLock(() => {
          const current = readDb(dbPath);
          const out = rateSession(current, { ...body, bookingId }, Date.now());
          if (out.ok) writeDb(dbPath, out.state);
          return out;
        });
        sendJson(res, result.ok ? 200 : 400, result);
        return;
      }

      if (pathname === '/api/offers' && method === 'POST') {
        const body = await readBody(req);
        const result = await withLock(() => {
          const current = readDb(dbPath);
          const out = createOffer(current, body, Date.now());
          if (out.ok) writeDb(dbPath, out.state);
          return out;
        });
        sendJson(res, result.ok ? 201 : 400, result);
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { ok: false, error: 'API endpoint not found.' });
        return;
      }

      serveStatic(pathname, res);
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message || 'Bad request' });
    }
  });
}

// Start server when run directly
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 4173);
  const server = createAppServer();
  server.listen(port, () => {
    console.log(`SkillSwap server running at http://localhost:${port}`);
  });
}
