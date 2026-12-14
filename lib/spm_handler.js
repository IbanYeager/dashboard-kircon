const https = require('https');
const fs = require('fs');
const path = require('path');
const { hasDatabase, getSnapshot, saveSnapshot } = require('./db');

const SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const SPM_2026_GID = '1018079446';
const LOCAL_JSON = path.join(__dirname, '..', 'data', 'spm_activity_data.json');

const SPM_MONTHS = [
  { key: 'Jan', gid: '2145812122' },
  { key: 'Feb', gid: '1451699851' },
  { key: 'Mar', gid: '306400307' },
  { key: 'Apr', gid: '1273153460' },
  { key: 'Mei', gid: '1071825843' },
  { key: 'Jun', gid: '122347418' },
  { key: 'Jul', gid: '1350554744' },
  { key: 'Agu', gid: '927251332' },
  { key: 'Sep', gid: '529201824' },
  { key: 'Okt', gid: '88616998' },
  { key: 'Nov', gid: '1404794509' },
  { key: 'Des', gid: '762558824' }
];

let memCache = null;
let memTime = 0;
const CACHE_TTL = 2 * 60 * 1000;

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
      reject(new Error('Timeout fetching SPM CSV'));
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

function parseUnifiedSpm2026Csv(csvText) {
  const grid = parseCSV(csvText);
  if (!grid || grid.length < 2) return null;
  const header = (grid[0] || []).map(h => String(h || '').trim().toLowerCase());
  if (!header[0] || !header[0].includes('bulan')) return null;

  const byMonth = {};
  const cleanVal = (v) => {
    const s = (v == null ? '' : String(v)).trim();
    return s === '' ? '0' : s;
  };

  for (let r = 1; r < grid.length; r++) {
    const row = grid[r] || [];
    const mKey = (row[0] || '').trim();
    const activity = (row[1] || '').trim();
    const subActivity = (row[2] || '').trim();
    const funnel = (row[3] || '').trim();
    if (!mKey || !funnel) continue;

    if (!byMonth[mKey]) {
      byMonth[mKey] = {
        isEmpty: false,
        targetPeriods: ['1-5', '6-10', '11-15', '16-20', '21-25', '26-31'],
        actualPeriods: ['1-5', '6-10', '11-15', '16-20', '21-25', '26-31'],
        rowCount: 0,
        rows: []
      };
    }

    byMonth[mKey].rows.push({
      activity: activity || subActivity || '-',
      activityRaw: activity,
      subActivity,
      funnel,
      target: {
        p1: cleanVal(row[4]), p2: cleanVal(row[5]), p3: cleanVal(row[6]),
        p4: cleanVal(row[7]), p5: cleanVal(row[8]), p6: cleanVal(row[9]),
        total: cleanVal(row[10])
      },
      actual: {
        p1: cleanVal(row[11]), p2: cleanVal(row[12]), p3: cleanVal(row[13]),
        p4: cleanVal(row[14]), p5: cleanVal(row[15]), p6: cleanVal(row[16]),
        total: cleanVal(row[17])
      }
    });
    byMonth[mKey].rowCount = byMonth[mKey].rows.length;
  }

  return Object.keys(byMonth).length > 0 ? byMonth : null;
}

function parseSpmCsvToMonthObj(csvText) {
  const grid = parseCSV(csvText);
  if (!grid || grid.length < 5) return null;

  let headerRowIdx = -1;
  for (let r = 0; r < Math.min(10, grid.length); r++) {
    const rowStr = (grid[r] || []).join('|').toLowerCase();
    if (rowStr.includes('1-5') || rowStr.includes('6-10')) {
      headerRowIdx = r;
      break;
    }
  }
  if (headerRowIdx === -1) return null;

  const hRow = grid[headerRowIdx] || [];
  const targetPeriods = [3, 4, 5, 6, 7, 8].map(i => (hRow[i] || '').trim()).filter(Boolean);
  const actualPeriods = [10, 11, 12, 13, 14, 15].map(i => (hRow[i] || '').trim()).filter(Boolean);

  const validFunnels = new Set(['leads', 'prospect', 'hot pros.', 'hot pros', 'hot prospect', 'spk firm', 'spk', 'rs']);
  let currentActivity = '';
  const rows = [];

  for (let r = headerRowIdx + 1; r < grid.length; r++) {
    const row = grid[r] || [];
    const colA = (row[0] || '').trim();
    const colB = (row[1] || '').trim();
    const colC = (row[2] || '').trim();
    if (colA) currentActivity = colA;

    const funnelLower = colC.toLowerCase();
    const hasNumbers = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].some(i => (row[i] || '').trim() !== '');
    if (!colC && !hasNumbers) continue;
    if (!colC && !validFunnels.has(funnelLower)) continue;
    if (/^total$/i.test(colA) || /^grand total$/i.test(colA)) continue;

    // Skip sub-header/blank separator rows without funnel
    if (!colC) continue;

    const cleanVal = (v) => {
      const s = (v == null ? '' : String(v)).trim();
      return s === '' ? '0' : s;
    };

    rows.push({
      activity: currentActivity || colB || '-',
      activityRaw: colA || currentActivity,
      subActivity: colB,
      funnel: colC,
      target: {
        p1: cleanVal(row[3]),
        p2: cleanVal(row[4]),
        p3: cleanVal(row[5]),
        p4: cleanVal(row[6]),
        p5: cleanVal(row[7]),
        p6: cleanVal(row[8]),
        total: cleanVal(row[9])
      },
      actual: {
        p1: cleanVal(row[10]),
        p2: cleanVal(row[11]),
        p3: cleanVal(row[12]),
        p4: cleanVal(row[13]),
        p5: cleanVal(row[14]),
        p6: cleanVal(row[15]),
        total: cleanVal(row[16])
      }
    });
  }

  return {
    isEmpty: rows.length === 0,
    targetPeriods: targetPeriods.length ? targetPeriods : ['1-5', '6-10', '11-15', '16-20', '21-25', '26-31'],
    actualPeriods: actualPeriods.length ? actualPeriods : ['1-5', '6-10', '11-15', '16-20', '21-25', '26-31'],
    rowCount: rows.length,
    rows
  };
}

function readLocalFallback() {
  try {
    if (fs.existsSync(LOCAL_JSON)) {
      return JSON.parse(fs.readFileSync(LOCAL_JSON, 'utf8'));
    }
  } catch (e) {}
  return {};
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const forceSync = urlObj.searchParams.get('sync') === 'true' || urlObj.searchParams.get('refresh') === '1';

    // 1. Normal load: read from Neon DB first (not directly from Google Sheets)
    if (!forceSync && hasDatabase()) {
      try {
        const snap = await getSnapshot('spm_data');
        if (snap && snap.payload && typeof snap.payload === 'object' && Object.keys(snap.payload).length > 0) {
          memCache = snap.payload;
          memTime = Date.now();
          return res.end(JSON.stringify({
            ok: true,
            source: 'neon_db',
            syncedAt: snap.updated_at || new Date().toISOString(),
            data: snap.payload
          }));
        }
      } catch (dbErr) {
        console.warn('[spm_handler] Neon DB read warning:', dbErr.message);
      }
    }

    if (!forceSync && memCache && (Date.now() - memTime) < CACHE_TTL) {
      return res.end(JSON.stringify({ ok: true, source: 'memory_cache', data: memCache }));
    }

    // 2. Sync requested (or DB empty): fetch live from unified SPM 2026 sheet first, fallback to monthly sheets
    const fallback = readLocalFallback();
    const result = { ...fallback };

    let loadedUnified = false;
    try {
      const unifiedUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${SPM_2026_GID}`;
      const unifiedCsv = await fetchUrl(unifiedUrl, 5, 12000);
      if (unifiedCsv && !unifiedCsv.trim().startsWith('<!DOCTYPE') && !unifiedCsv.trim().startsWith('<html')) {
        const parsedAll = parseUnifiedSpm2026Csv(unifiedCsv);
        if (parsedAll) {
          Object.assign(result, parsedAll);
          loadedUnified = true;
        }
      }
    } catch (err) {
      console.warn('[spm_handler] Unified SPM 2026 fetch warning:', err.message);
    }

    if (!loadedUnified) {
      await Promise.all(SPM_MONTHS.map(async (m) => {
        try {
          const csvUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${m.gid}`;
          const csv = await fetchUrl(csvUrl, 5, 12000);
          if (csv && !csv.trim().startsWith('<!DOCTYPE') && !csv.trim().startsWith('<html')) {
            const parsed = parseSpmCsvToMonthObj(csv);
            if (parsed && !parsed.isEmpty) {
              result[m.key] = parsed;
            }
          }
        } catch (err) {
          console.warn(`[spm_handler] Failed live fetch for ${m.key}:`, err.message);
        }
      }));
    }

    memCache = result;
    memTime = Date.now();
    let savedToDb = false;
    if (hasDatabase()) {
      savedToDb = await saveSnapshot('spm_data', result, forceSync ? 'google_sheets_sync' : 'initial_seed').catch(() => false);
    }

    return res.end(JSON.stringify({
      ok: true,
      source: savedToDb ? 'google_sheets_to_db' : 'google_sheets_live',
      savedToDb,
      syncedAt: new Date().toISOString(),
      data: result
    }));
  } catch (err) {
    const fallback = readLocalFallback();
    return res.end(JSON.stringify({
      ok: true,
      source: 'local_fallback',
      error: err.message,
      data: fallback
    }));
  }
};
