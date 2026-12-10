const fs = require('fs');
const path = require('path');
const { hasDatabase, getSnapshot, saveSnapshot } = require('../lib/db');

const SNAPSHOT_KEY = 'cr_real_promotor_issues';
const LOCAL_FILE = path.join(__dirname, '..', 'data', 'cr_real_promotor_issues.json');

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
    savedDb = await saveSnapshot(SNAPSHOT_KEY, store, 'cr-issue-editor');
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
      return res.end(JSON.stringify({ success: true, data, persistedDb: hasDatabase() }));
    }

    if (req.method === 'POST') {
      const body = await parseBody(req);
      const action = String(body.action || 'save').trim();
      const year = String(body.year || '2026').trim();
      const month = String(body.month || '').trim();
      const store = await loadStore();

      if (action === 'reset') {
        if (year) delete store[year];
        await persistStore(store);
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: true, data: store }));
      }

      if (action === 'delete') {
        if (year && month && store[year] && store[year][month]) {
          delete store[year][month];
          if (Object.keys(store[year]).length === 0) delete store[year];
          await persistStore(store);
        }
        res.statusCode = 200;
        return res.end(JSON.stringify({ success: true, data: store }));
      }

      if (!year || !month) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ success: false, error: 'Parameter year dan month wajib diisi' }));
      }

      if (!store[year] || typeof store[year] !== 'object') store[year] = {};
      store[year][month] = {
        title: String(body.title || '').trim(),
        desc: String(body.desc || '').trim(),
        updatedAt: new Date().toISOString()
      };

      await persistStore(store);
      res.statusCode = 200;
      return res.end(JSON.stringify({ success: true, data: store }));
    }

    res.statusCode = 405;
    return res.end(JSON.stringify({ success: false, error: 'Method not allowed' }));
  } catch (err) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ success: false, error: err.message }));
  }
};
