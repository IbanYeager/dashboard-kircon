const https = require('https');
const { hasDatabase, getSnapshot, saveSnapshot } = require('./db');

const UPSTREAM_BENGKEL_URL = 'https://dashboard-bengkel-kiaracondong.vercel.app';

function fetchJson(url, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const req = https.get(url, { timeout: timeoutMs }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        return resolve(null);
      }
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(raw)); } catch (_) { resolve(null); }
      });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
  });
}

function parseBody(req) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    if (typeof req.body === 'string') {
      try { return resolve(JSON.parse(req.body)); } catch (_) { return resolve(null); }
    }
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : null); } catch (_) { resolve(null); }
    });
    req.on('error', () => resolve(null));
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    return res.end(JSON.stringify({ ok: true }));
  }

  const urlObj = new URL(req.url || '/', 'http://localhost');
  const key = String((req.query && req.query.key) || urlObj.searchParams.get('key') || '').trim();
  if (!key || !/^[a-z0-9_-]{2,64}$/i.test(key)) {
    res.statusCode = 400;
    return res.end(JSON.stringify({ error: 'Invalid or missing snapshot key' }));
  }

  if (req.method === 'GET') {
    const isLocalBengkelKey = key.startsWith('bengkel_');
    if (isLocalBengkelKey && hasDatabase()) {
      const snap = await getSnapshot(key);
      if (snap && snap.payload) {
        res.setHeader('X-Cache', 'DB-HIT');
        res.statusCode = 200;
        return res.end(JSON.stringify(snap.payload));
      }
      res.statusCode = 404;
      return res.end(JSON.stringify({ error: 'Snapshot not found' }));
    }

    // Prefer live upstream from dashboard-bengkel-kiaracondong.vercel.app so data stays identical
    const upstream = await fetchJson(`${UPSTREAM_BENGKEL_URL}/api/snapshot?key=${encodeURIComponent(key)}`, 8000);
    if (upstream && typeof upstream === 'object') {
      if (hasDatabase()) {
        await saveSnapshot(key, upstream, 'bengkel_upstream_sync').catch(() => {});
      }
      res.setHeader('X-Cache', 'UPSTREAM-HIT');
      res.statusCode = 200;
      return res.end(JSON.stringify(upstream));
    }

    if (hasDatabase()) {
      const snap = await getSnapshot(key);
      if (snap && snap.payload) {
        res.setHeader('X-Cache', 'DB-HIT');
        res.statusCode = 200;
        return res.end(JSON.stringify(snap.payload));
      }
    }

    res.statusCode = 404;
    return res.end(JSON.stringify({ error: 'Snapshot not found' }));
  }

  if (req.method === 'POST') {
    const body = await parseBody(req);
    if (!body || typeof body !== 'object') {
      res.statusCode = 400;
      return res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
    }
    const ok = hasDatabase() ? await saveSnapshot(key, body, 'bengkel_live_sync') : false;
    res.statusCode = ok ? 200 : 500;
    return res.end(JSON.stringify({ ok, key }));
  }

  res.statusCode = 405;
  return res.end(JSON.stringify({ error: 'Method not allowed' }));
};
