const https = require('https');
const fs = require('fs');
const path = require('path');
const { hasDatabase, getSnapshot, saveSnapshot } = require('./db');

const SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const LOCAL_JSON = path.join(__dirname, '..', 'data', 'live_tiktok_data.json');
const SNAPSHOT_KEY = 'tiktok_data';
const CONFIG_KEY = 'tiktok_sheet_config';

function fetchUrl(url, maxRedirects = 5, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    if (maxRedirects <= 0) return reject(new Error('Too many redirects'));
    const req = https.get(url, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        return resolve(fetchUrl(res.headers.location, maxRedirects - 1, timeoutMs));
      }
      if (res.statusCode >= 400) return reject(new Error(`HTTP ${res.statusCode}`));
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      reject(new Error('Timeout fetching Live TikTok CSV'));
    });
  });
}

function parseCSV(csvText) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  const src = String(csvText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row); }
  return rows;
}

function parseBody(req) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    let raw = '';
    req.on('data', c => { raw += c; });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

function readLocalSeed() {
  try {
    if (fs.existsSync(LOCAL_JSON)) {
      const raw = fs.readFileSync(LOCAL_JSON, 'utf8').replace(/^\uFEFF/, '');
      return JSON.parse(raw);
    }
  } catch (e) {}
  return { meta: { spreadsheet_id: SHEET_ID, gid: '' }, months: [] };
}

function parseSheetCsvToTiktokData(csvText, gid) {
  const grid = parseCSV(csvText);
  if (!grid || grid.length < 2) return null;
  const monthMap = {
    januari: 'Jan', februari: 'Feb', maret: 'Mar', april: 'Apr', mei: 'May',
    juni: 'Jun', juli: 'Jul', agustus: 'Aug', september: 'Sep', oktober: 'Oct', november: 'Nov', desember: 'Dec'
  };
  const months = [];
  for (let r = 1; r < grid.length; r++) {
    const row = grid[r] || [];
    const label = String(row[0] || '').trim();
    if (!label) continue;
    const key = monthMap[label.toLowerCase()] || label.slice(0, 3);
    const num = (i) => parseInt(String(row[i] || '0').replace(/[^0-9-]/g, ''), 10) || 0;
    const totCab = num(11);
    const doAct = num(9);
    const modelsStr = String(row[13] || '').trim();
    const models = modelsStr
      ? modelsStr.split(';').map(part => {
          const [m, q] = part.split(':');
          return m ? { model: m.trim(), qty: parseInt(q, 10) || 0 } : null;
        }).filter(Boolean)
      : [];

    months.push({
      month: key,
      label,
      actual: { leads: num(1), prospek: num(3), hot: num(5), spk: num(7), do: doAct },
      target: { leads: num(2), prospek: num(4), hot: num(6), spk: num(8), do: num(10) },
      total_do_cabang: totCab,
      share_pct: totCab > 0 ? Math.round((doAct / totCab) * 1000) / 10 : 0,
      models
    });
  }
  if (months.length === 0) return null;
  return {
    meta: {
      source: 'Google Spreadsheet Live TikTok',
      spreadsheet_id: SHEET_ID,
      gid: String(gid),
      last_updated: new Date().toISOString()
    },
    months
  };
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  try {
    if (req.method === 'POST') {
      const body = await parseBody(req);
      if (body.action === 'setGid') {
        const gid = String(body.gid || '').trim().replace(/[^0-9]/g, '');
        if (!gid) {
          res.statusCode = 400;
          return res.end(JSON.stringify({ ok: false, error: 'GID tidak valid (harus angka).' }));
        }
        if (hasDatabase()) {
          await saveSnapshot(CONFIG_KEY, { gid, updatedAt: new Date().toISOString() }, 'tiktok-config');
        }
        return res.end(JSON.stringify({ ok: true, gid }));
      }
    }

    const urlObj = new URL(req.url || '/', 'http://localhost');
    const forceSync = urlObj.searchParams.get('sync') === 'true' || urlObj.searchParams.get('refresh') === '1';

    let configuredGid = urlObj.searchParams.get('gid') || '';
    if (!configuredGid && hasDatabase()) {
      try {
        const cfg = await getSnapshot(CONFIG_KEY);
        if (cfg && cfg.payload && cfg.payload.gid) configuredGid = String(cfg.payload.gid);
      } catch (e) {}
    }

    if (!forceSync && hasDatabase()) {
      try {
        const snap = await getSnapshot(SNAPSHOT_KEY);
        if (snap && snap.payload && Array.isArray(snap.payload.months) && snap.payload.months.length > 0) {
          return res.end(JSON.stringify({
            ok: true,
            source: 'neon_db',
            gid: configuredGid || snap.payload.meta?.gid || '',
            data: snap.payload
          }));
        }
      } catch (e) {}
    }

    let payload = null;
    if (configuredGid) {
      try {
        const csvUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${configuredGid}`;
        const csv = await fetchUrl(csvUrl, 5, 12000);
        if (csv && !csv.trim().startsWith('<!DOCTYPE') && !csv.trim().startsWith('<html')) {
          payload = parseSheetCsvToTiktokData(csv, configuredGid);
        }
      } catch (err) {
        console.warn('[tiktok_handler] Live CSV fetch failed:', err.message);
      }
    }

    if (!payload) {
      payload = readLocalSeed();
      if (configuredGid && payload.meta) payload.meta.gid = configuredGid;
    }

    if (hasDatabase()) {
      await saveSnapshot(SNAPSHOT_KEY, payload, forceSync ? 'google_sheets_sync' : 'initial_seed').catch(() => {});
    }

    return res.end(JSON.stringify({
      ok: true,
      source: configuredGid ? 'google_sheets_to_db' : 'seed_to_db',
      gid: configuredGid || payload.meta?.gid || '',
      data: payload
    }));
  } catch (err) {
    const seed = readLocalSeed();
    return res.end(JSON.stringify({ ok: true, source: 'local_fallback', data: seed }));
  }
};
