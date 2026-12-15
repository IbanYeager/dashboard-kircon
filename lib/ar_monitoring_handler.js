const { hasDatabase, getSnapshot, saveSnapshot } = require('../lib/db');

const OVERRIDES_KEY = 'ar_monitoring_kacab_v1';
const CONFIG_KEY = 'ar_apps_script_config_v1';

function readJsonBody(req) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (_) {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

async function getAppsScriptUrl() {
  if (process.env.AR_APPS_SCRIPT_URL && /^https:\/\/script\.google\.com\//i.test(process.env.AR_APPS_SCRIPT_URL.trim())) {
    return process.env.AR_APPS_SCRIPT_URL.trim();
  }
  if (hasDatabase()) {
    try {
      const snap = await getSnapshot(CONFIG_KEY);
      if (snap && snap.payload && snap.payload.appsScriptUrl) {
        return String(snap.payload.appsScriptUrl).trim();
      }
    } catch (_) {}
  }
  return '';
}

async function getOverrides() {
  const empty = { showroom: {}, bengkel: {} };
  if (!hasDatabase()) return empty;
  try {
    const snap = await getSnapshot(OVERRIDES_KEY);
    if (snap && snap.payload && typeof snap.payload === 'object') {
      return {
        showroom: (snap.payload.showroom && typeof snap.payload.showroom === 'object') ? snap.payload.showroom : {},
        bengkel: (snap.payload.bengkel && typeof snap.payload.bengkel === 'object') ? snap.payload.bengkel : {}
      };
    }
  } catch (_) {}
  return empty;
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
      const [url, overrides] = await Promise.all([getAppsScriptUrl(), getOverrides()]);
      return res.status(200).json({
        ok: true,
        appsScriptConfigured: Boolean(url),
        overrides
      });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);

      if (body.action === 'save_config') {
        const rawUrl = String(body.appsScriptUrl || '').trim();
        if (rawUrl && !/^https:\/\/script\.google\.com\//i.test(rawUrl)) {
          return res.status(400).json({
            ok: false,
            error: 'URL Web App Apps Script harus diawali https://script.google.com/'
          });
        }
        let saved = false;
        if (hasDatabase()) {
          saved = await saveSnapshot(CONFIG_KEY, {
            appsScriptUrl: rawUrl,
            updatedAt: new Date().toISOString()
          }, 'ar-monitoring-ui');
        }
        let syncedCount = 0;
        if (rawUrl) {
          const overrides = await getOverrides();
          for (const t of ['showroom', 'bengkel']) {
            for (const [inv, val] of Object.entries(overrides[t] || {})) {
              try {
                const resp = await fetch(rawUrl, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  redirect: 'follow',
                  body: JSON.stringify({ action: 'update_monitoring_kacab', type: t, inv_no: inv, value: val })
                });
                const j = await resp.json().catch(() => ({}));
                if (resp.ok && j && j.ok) syncedCount++;
              } catch (_) {}
            }
          }
        }
        return res.status(200).json({
          ok: true,
          saved,
          appsScriptConfigured: Boolean(rawUrl),
          syncedCount
        });
      }

      const type = body.type === 'bengkel' ? 'bengkel' : 'showroom';
      const invNo = String(body.inv_no || '').trim();
      const value = String(body.value ?? '').trim();

      if (!invNo) {
        return res.status(400).json({ ok: false, error: 'inv_no wajib diisi' });
      }

      const overrides = await getOverrides();
      if (!value || value === '-') {
        delete overrides[type][invNo];
      } else {
        overrides[type][invNo] = value;
      }

      let persistedDb = false;
      if (hasDatabase()) {
        persistedDb = await saveSnapshot(OVERRIDES_KEY, overrides, 'ar-monitoring-ui');
      }

      let syncedSheet = false;
      let sheetError = null;
      const appsScriptUrl = await getAppsScriptUrl();

      if (appsScriptUrl) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 12000);
          const resp = await fetch(appsScriptUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            redirect: 'follow',
            signal: controller.signal,
            body: JSON.stringify({
              action: 'update_monitoring_kacab',
              type,
              inv_no: invNo,
              value: value || ''
            })
          });
          clearTimeout(timer);
          if (resp.ok) {
            const json = await resp.json().catch(() => ({}));
            if (json && json.ok) {
              syncedSheet = true;
            } else {
              sheetError = (json && json.error) ? json.error : 'Apps Script mengembalikan error';
            }
          } else {
            sheetError = `HTTP ${resp.status}`;
          }
        } catch (err) {
          sheetError = err.message;
        }
      }

      return res.status(200).json({
        ok: true,
        type,
        inv_no: invNo,
        value: value || '-',
        persistedDb,
        syncedSheet,
        appsScriptConfigured: Boolean(appsScriptUrl),
        sheetError
      });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
