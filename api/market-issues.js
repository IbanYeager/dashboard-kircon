const fs = require('fs');
const path = require('path');
const { hasDatabase, isDbHealthy, getLastDbError, getSnapshot, saveSnapshot } = require('../lib/db');

const SNAPSHOT_KEY = 'market_issues';
const LOCAL_FILE = path.join(__dirname, '..', 'data', 'market_issues.json');

function readLocalStore() {
  try {
    if (fs.existsSync(LOCAL_FILE)) {
      const raw = fs.readFileSync(LOCAL_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    }
  } catch (e) {}
  return {};
}

function writeLocalStore(store) {
  try {
    const dir = path.dirname(LOCAL_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(store, null, 2), 'utf8');
    return true;
  } catch (e) {
    return false;
  }
}

async function loadStore() {
  if (hasDatabase()) {
    const snap = await getSnapshot(SNAPSHOT_KEY);
    if (snap && snap.payload && typeof snap.payload === 'object') {
      return snap.payload;
    }
  }
  return readLocalStore();
}

async function persistStore(store) {
  let savedDb = false;
  if (hasDatabase()) {
    savedDb = await saveSnapshot(SNAPSHOT_KEY, store, 'manual-editor');
  }
  const savedLocal = writeLocalStore(store);
  return savedDb || savedLocal;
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

module.exports = async (req, res) => {
  const reqUrl = String(req.url || '');
  if (reqUrl.includes('__controlling=1')) {
    return require('../lib/controlling_handler')(req, res);
  }
  if (reqUrl.includes('__spm=1')) {
    return require('../lib/spm_handler')(req, res);
  }
  if (reqUrl.includes('__sales=1')) {
    return require('../lib/sales_handler')(req, res);
  }
  if (reqUrl.includes('__target=1')) {
    return require('../lib/target_model_handler')(req, res);
  }
  if (reqUrl.includes('__tiktok=1')) {
    return require('../lib/tiktok_handler')(req, res);
  }
  if (reqUrl.includes('__snapshot=1')) {
    return require('../lib/snapshot_handler')(req, res);
  }
  if (reqUrl.includes('__asuransi=1')) {
    return require('../lib/asuransi_handler')(req, res);
  }
  if (reqUrl.includes('__summary_foa_2025=1')) {
    return require('../lib/summary_foa_2025_handler')(req, res);
  }
  if (reqUrl.includes('__customer_profiling=1')) {
    return require('../lib/customer_profiling_handler')(req, res);
  }
  if (reqUrl.includes('__carex=1')) {
    return require('../lib/carex_rekap_handler')(req, res);
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    return res.end(JSON.stringify({ success: true }));
  }

  try {
    if (req.method === 'GET') {
      const data = await loadStore();
      res.statusCode = 200;
      return res.end(JSON.stringify({ success: true, data, persistedDb: isDbHealthy(), dbError: getLastDbError() }));
    }

    if (req.method === 'POST') {
      const body = await parseBody(req);
      const action = String(body.action || 'save').trim();
      const year = String(body.year || '').trim();
      const store = await loadStore();

      if (action === 'reset') {
        if (year) delete store[year];
        await persistStore(store);
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: true, data: store }));
      }

      if (action === 'delete') {
        const kind = String(body.kind || 'monthly').trim();
        const key = String(body.key || '').trim();
        if (year && store[year] && store[year][kind] && key) {
          delete store[year][kind][key];
          if (Object.keys(store[year].quarterly || {}).length === 0 && Object.keys(store[year].monthly || {}).length === 0) {
            delete store[year];
          }
          await persistStore(store);
        }
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: true, data: store }));
      }

      if (action === 'chart_issues_save') {
        store.__chart_issues__ = body.chartIssues && typeof body.chartIssues === 'object' ? body.chartIssues : {};
        const ok = await persistStore(store);
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: ok, data: store.__chart_issues__, persistedDb: hasDatabase() }));
      }
      if (action === 'chart_issue_update') {
        const chartId = String(body.chartId || '').trim();
        const monthKey = String(body.monthKey || '').trim();
        if (!chartId || !monthKey) {
          res.statusCode = 400;
          return res.end(JSON.stringify({ success: false, message: 'chartId dan monthKey wajib diisi.' }));
        }
        if (!store.__chart_issues__ || typeof store.__chart_issues__ !== 'object') {
          store.__chart_issues__ = {};
        }
        if (!store.__chart_issues__[chartId] || typeof store.__chart_issues__[chartId] !== 'object') {
          store.__chart_issues__[chartId] = {};
        }
        if (body.value === null || body.value === undefined) {
          delete store.__chart_issues__[chartId][monthKey];
          if (Object.keys(store.__chart_issues__[chartId]).length === 0) {
            delete store.__chart_issues__[chartId];
          }
        } else {
          store.__chart_issues__[chartId][monthKey] = body.value;
        }
        const ok = await persistStore(store);
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: ok, data: store.__chart_issues__, persistedDb: hasDatabase() }));
      }
      if (action === 'chart_targets_save') {
        store.__chart_targets__ = body.chartTargets && typeof body.chartTargets === 'object' ? body.chartTargets : {};
        const ok = await persistStore(store);
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: ok, data: store.__chart_targets__, persistedDb: hasDatabase() }));
      }
      if (action === 'chart_target_update') {
        const key = String(body.key || '').trim();
        if (!key) {
          res.statusCode = 400;
          return res.end(JSON.stringify({ success: false, message: 'Parameter key wajib diisi.' }));
        }
        if (!store.__chart_targets__ || typeof store.__chart_targets__ !== 'object') {
          store.__chart_targets__ = {};
        }
        if (body.value === null || body.value === undefined) {
          delete store.__chart_targets__[key];
        } else {
          store.__chart_targets__[key] = body.value;
        }
        const ok = await persistStore(store);
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: ok, data: store.__chart_targets__, persistedDb: hasDatabase() }));
      }
      if (action === 'sheet_link_update') {
        const key = String(body.key || '').trim();
        if (!key) {
          res.statusCode = 400;
          return res.end(JSON.stringify({ success: false, message: 'Parameter key wajib diisi.' }));
        }
        if (!store.__sheet_links__ || typeof store.__sheet_links__ !== 'object') {
          store.__sheet_links__ = {};
        }
        if (!body.url) {
          delete store.__sheet_links__[key];
        } else {
          store.__sheet_links__[key] = String(body.url).trim();
        }
        const ok = await persistStore(store);
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: ok, data: store.__sheet_links__, persistedDb: hasDatabase() }));
      }
      if (action === 'action_plan_save') {
        store.__action_plan__ = body.actionPlan && typeof body.actionPlan === 'object' ? body.actionPlan : {};
        const ok = await persistStore(store);
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: ok, data: store.__action_plan__, persistedDb: hasDatabase() }));
      }
      if (action === 'insurance_share_save') {
        store.__insurance_share__ = body.insuranceShare && typeof body.insuranceShare === 'object' ? body.insuranceShare : {};
        const ok = await persistStore(store);
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: ok, data: store.__insurance_share__, persistedDb: hasDatabase() }));
      }
      if (action === 'nps_improvement_save') {
        store.__nps_improvement__ = body.npsImprovement && typeof body.npsImprovement === 'object' ? body.npsImprovement : {};
        const ok = await persistStore(store);
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: ok, data: store.__nps_improvement__, persistedDb: hasDatabase() }));
      }

      // action === 'save'
      const kind = body.kind === 'quarterly' ? 'quarterly' : 'monthly';
      const key = String(body.key || '').trim();
      const title = String(body.title || '').trim();
      const desc = String(body.desc || '').trim();
      const isDeleted = !!body.deleted;

      if (!year || !key || (!desc && !isDeleted)) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ success: false, message: 'Parameter year, key, dan desc wajib diisi.' }));
      }

      if (!store[year] || typeof store[year] !== 'object') {
        store[year] = { quarterly: {}, monthly: {} };
      }
      if (!store[year].quarterly) store[year].quarterly = {};
      if (!store[year].monthly) store[year].monthly = {};

      if (kind === 'quarterly') {
        store[year].quarterly[key] = isDeleted ? '' : desc;
      } else {
        store[year].monthly[key] = isDeleted ? { _deleted: true } : { title: title || `Catatan ${key}`, desc };
      }

      const ok = await persistStore(store);
      res.statusCode = 200;
      return res.end(JSON.stringify({ success: ok, data: store, persistedDb: hasDatabase() }));
    }

    res.statusCode = 405;
    return res.end(JSON.stringify({ success: false, message: 'Method not allowed' }));
  } catch (err) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ success: false, message: err.message }));
  }
};

