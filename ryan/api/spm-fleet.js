const fs = require('fs');
const path = require('path');

let memoryCache = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000;

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const isForceRefresh = req.query && (req.query.refresh === '1' || req.query.refresh === 'true');
  const now = Date.now();

  if (!isForceRefresh && memoryCache && (now - lastCacheTime < CACHE_TTL_MS)) {
    res.setHeader('X-Cache', 'HIT');
    return res.status(200).json(memoryCache);
  }

  try {
    const fleetPath = path.join(process.cwd(), 'data', 'spm_fleet.json');
    if (fs.existsSync(fleetPath)) {
      let raw = fs.readFileSync(fleetPath, 'utf8');
      if (raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1);
      const data = JSON.parse(raw);
      memoryCache = data;
      lastCacheTime = now;
      res.setHeader('X-Cache', 'MISS');
      return res.status(200).json(data);
    }
    return res.status(404).json({ error: 'Data SPM Fleet tidak ditemukan' });
  } catch (err) {
    console.error('API /api/spm-fleet Error:', err.message);
    return res.status(500).json({ error: 'Gagal membaca data SPM Fleet', message: err.message });
  }
};
