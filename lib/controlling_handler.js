const fs = require('fs');
const path = require('path');
const { hasDatabase, getSnapshot, saveSnapshot } = require('./db');

const SPREADSHEET_ID = '1mYMEPVXSJidgDAf7no-k5Nm-yMwhDtLwiWCgKIk88UA';
const DEFAULT_GID = '0';
const DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw1TfdyItbELYwP3ujqx2J4yIoECmicye5LW1FjqiaDwSQxjjZ-8qyMYYttHZmP6UWogg/exec';
const SNAPSHOT_KEY = 'controlling_data';
const CONFIG_KEY = 'controlling_config';
const LOCAL_CSV = path.join(__dirname, '..', 'data', 'Controlling Harian & Mingguan Sales - Cabang.csv');
const LOCAL_CONFIG = path.join(__dirname, '..', 'data', 'controlling_config.json');

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function parseBody(req) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    let raw = '';
    req.on('data', chunk => { raw += chunk; });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

async function getConfiguredAppsScriptUrl(explicitUrl) {
  if (explicitUrl && /^https:\/\/script\.google\.com\//i.test(explicitUrl.trim())) {
    return explicitUrl.trim();
  }
  if (process.env.CONTROLLING_APPS_SCRIPT_URL && /^https:\/\/script\.google\.com\//i.test(process.env.CONTROLLING_APPS_SCRIPT_URL.trim())) {
    return process.env.CONTROLLING_APPS_SCRIPT_URL.trim();
  }
  if (hasDatabase()) {
    try {
      const snap = await getSnapshot(CONFIG_KEY);
      if (snap && snap.payload && snap.payload.appsScriptUrl) {
        return String(snap.payload.appsScriptUrl).trim();
      }
    } catch (e) {}
  }
  try {
    if (fs.existsSync(LOCAL_CONFIG)) {
      const cfg = JSON.parse(fs.readFileSync(LOCAL_CONFIG, 'utf8'));
      if (cfg && cfg.appsScriptUrl) return String(cfg.appsScriptUrl).trim();
    }
  } catch (e) {}
  return DEFAULT_APPS_SCRIPT_URL;
}

async function saveConfiguredAppsScriptUrl(url) {
  const payload = { appsScriptUrl: url, updatedAt: new Date().toISOString() };
  let saved = false;
  if (hasDatabase()) {
    try {
      saved = await saveSnapshot(CONFIG_KEY, payload, 'controlling-ui');
    } catch (e) {}
  }
  try {
    const dir = path.dirname(LOCAL_CONFIG);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_CONFIG, JSON.stringify(payload, null, 2), 'utf8');
    saved = true;
  } catch (e) {}
  return saved;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  try {
    if (req.method === 'GET') {
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const queryScriptUrl = urlObj.searchParams.get('appsScriptUrl') || '';
      const appsScriptUrl = await getConfiguredAppsScriptUrl(queryScriptUrl);

      if (appsScriptUrl) {
        try {
          const resp = await fetchWithTimeout(appsScriptUrl, { method: 'GET', redirect: 'follow' }, 14000);
          if (resp.ok) {
            const json = await resp.json();
            if (json && json.ok && Array.isArray(json.sheets)) {
              const payload = {
                ok: true,
                mode: 'two_way_apps_script',
                appsScriptConfigured: true,
                spreadsheetId: SPREADSHEET_ID,
                spreadsheetName: json.spreadsheetName || 'Controlling Harian & Mingguan Sales',
                syncedAt: json.syncedAt || new Date().toISOString(),
                sheets: json.sheets
              };
              if (hasDatabase()) {
                saveSnapshot(SNAPSHOT_KEY, payload, 'apps_script').catch(() => {});
              }
              return res.end(JSON.stringify(payload));
            }
          }
        } catch (err) {
          console.warn('[controlling-data] Apps Script GET failed:', err.message);
        }
      }

      const FALLBACK_TABS = [
        { gid: '0', name: 'Cabang' },
        { gid: '1739126549', name: '8 Kecamatan' },
        { gid: '827320635', name: 'spv feryanto' },
        { gid: '1924433398', name: 'SPV ALVIN' },
        { gid: '316185457', name: 'DO DES' },
        { gid: '859567976', name: 'plan spk' },
        { gid: '894509998', name: 'spk outs nov' },
        { gid: '926427143', name: 'SPK DESEMBER' },
        { gid: '945597631', name: 'OLX' },
        { gid: '1241000435', name: 'TCO' },
        { gid: '411133540', name: 'ASURANSI' },
        { gid: '1589356775', name: 'biaya iklan alvin' },
        { gid: '828086999', name: 'BIAYA IKLAN RIAN' }
      ];

      try {
        let tabsToFetch = FALLBACK_TABS;
        try {
          const hvResp = await fetchWithTimeout(`https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/htmlview`, { method: 'GET', redirect: 'follow' }, 6000);
          if (hvResp.ok) {
            const hvHtml = await hvResp.text();
            const discovered = [];
            const re = /items\.push\(\{name:\s*"([^"]+)",\s*pageUrl:[^,]+,\s*gid:\s*"(\d+)"/g;
            let m;
            while ((m = re.exec(hvHtml)) !== null) {
              discovered.push({ name: m[1].trim(), gid: m[2] });
            }
            if (discovered.length > 0) tabsToFetch = discovered;
          }
        } catch (e) {}

        const sheetResults = await Promise.all(tabsToFetch.map(async (tab) => {
          try {
            const csvUrl = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv&gid=${tab.gid}`;
            const resp = await fetchWithTimeout(csvUrl, { method: 'GET', redirect: 'follow' }, 10000);
            if (!resp.ok) return null;
            const csvText = await resp.text();
            if (!csvText || csvText.trim().startsWith('<!DOCTYPE') || csvText.trim().startsWith('<html')) return null;
            const values = parseCsv(csvText);
            if (!values.length) return null;
            return {
              name: tab.name,
              gid: tab.gid,
              rows: values.length,
              cols: Math.max(...values.map(r => r.length)),
              values,
              formulas: []
            };
          } catch (e) {
            return null;
          }
        }));

        const validSheets = sheetResults.filter(Boolean);
        if (validSheets.length > 0) {
          const payload = {
            ok: true,
            mode: 'live_csv_readonly',
            appsScriptConfigured: Boolean(appsScriptUrl),
            spreadsheetId: SPREADSHEET_ID,
            spreadsheetName: 'Controlling Harian & Mingguan Sales',
            syncedAt: new Date().toISOString(),
            sheets: validSheets
          };
          return res.end(JSON.stringify(payload));
        }
      } catch (err) {
        console.warn('[controlling-data] Live CSV fetch failed:', err.message);
      }

      if (hasDatabase()) {
        try {
          const snap = await getSnapshot(SNAPSHOT_KEY);
          if (snap && snap.payload && Array.isArray(snap.payload.sheets)) {
            return res.end(JSON.stringify({
              ...snap.payload,
              mode: 'db_snapshot',
              appsScriptConfigured: Boolean(appsScriptUrl)
            }));
          }
        } catch (e) {}
      }

      if (fs.existsSync(LOCAL_CSV)) {
        const values = parseCsv(fs.readFileSync(LOCAL_CSV, 'utf8'));
        return res.end(JSON.stringify({
          ok: true,
          mode: 'local_csv_fallback',
          appsScriptConfigured: Boolean(appsScriptUrl),
          spreadsheetId: SPREADSHEET_ID,
          spreadsheetName: 'Controlling Harian & Mingguan Sales',
          syncedAt: new Date().toISOString(),
          sheets: [{
            name: 'Cabang',
            gid: DEFAULT_GID,
            rows: values.length,
            cols: Math.max(...values.map(r => r.length)),
            values,
            formulas: []
          }]
        }));
      }

      res.statusCode = 404;
      return res.end(JSON.stringify({ ok: false, error: 'Data controlling belum tersedia.' }));
    }

    if (req.method === 'POST') {
      const body = await parseBody(req);
      const action = body.action || 'updateCell';

      if (action === 'saveConfig') {
        const url = String(body.appsScriptUrl || '').trim();
        if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(url)) {
          res.statusCode = 400;
          return res.end(JSON.stringify({
            ok: false,
            error: 'URL Web App Apps Script harus diawali https://script.google.com/macros/s/.../exec'
          }));
        }
        await saveConfiguredAppsScriptUrl(url);
        return res.end(JSON.stringify({ ok: true, saved: true, appsScriptUrl: url }));
      }

      const appsScriptUrl = await getConfiguredAppsScriptUrl(body.appsScriptUrl);
      if (!appsScriptUrl) {
        return res.end(JSON.stringify({
          ok: false,
          needsAppsScript: true,
          error: 'Sync 2 arah belum dihubungkan. Klik "Setup Sync 2 Arah" untuk menempelkan Web App URL Google Apps Script.'
        }));
      }

      const resp = await fetchWithTimeout(appsScriptUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body)
      }, 15000);

      const text = await resp.text();
      let result = {};
      try {
        result = JSON.parse(text);
      } catch (e) {
        result = { ok: false, error: 'Respons Apps Script tidak valid JSON: ' + text.slice(0, 180) };
      }
      return res.end(JSON.stringify(result));
    }

    res.statusCode = 405;
    return res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
  } catch (err) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ ok: false, error: err.message || 'Internal server error' }));
  }
};
