const fs = require('fs');
const path = require('path');

const LOCAL_JSON = path.join(__dirname, '..', 'data', 'target_per_model.json');
const SPREADSHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const OAP_MODEL_GID = '2025071468';
const CSV_URL = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv&gid=${OAP_MODEL_GID}`;
const M_KEYS = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQ = !inQ;
      }
    } else if (ch === ',' && !inQ) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function toNum(v) {
  const s = String(v == null ? '' : v).replace(/[^\d.-]/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function sumMonths(monthly, count) {
  return M_KEYS.slice(0, count).reduce((s, k) => s + (Number(monthly[k]) || 0), 0);
}

function combineMonthly(modelsMap, keys) {
  const monthly = {};
  const monthlyActual = {};
  M_KEYS.forEach(k => {
    monthly[k] = keys.reduce((s, name) => s + (modelsMap[name]?.monthly?.[k] || 0), 0);
    monthlyActual[k] = keys.reduce((s, name) => s + (modelsMap[name]?.monthlyActual?.[k] || 0), 0);
  });
  return {
    name: keys[0],
    monthly,
    monthlyActual,
    ytd10: sumMonths(monthly, 10),
    ytd11: sumMonths(monthly, 11),
    fullYear: sumMonths(monthly, 12),
    actualYtd: M_KEYS.reduce((s, k) => s + (monthlyActual[k] || 0), 0)
  };
}

async function fetchLiveOapModels(baseData) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), 5500);
  try {
    const res = await fetch(CSV_URL, { cache: 'no-store', signal: ctrl.signal });
    clearTimeout(tid);
    if (!res.ok) return null;
    const csvText = await res.text();
    const lines = csvText.split(/\r?\n/).filter(l => l.trim().length > 0);

    const headerIdx = lines.findIndex(l => l.toUpperCase().startsWith('MODEL,JANUARY'));
    if (headerIdx < 0) return null;

    const models = {};
    const monthlyTotals = {};
    const monthlyActualTotals = {};
    M_KEYS.forEach(k => { monthlyTotals[k] = 0; monthlyActualTotals[k] = 0; });

    for (let i = headerIdx + 2; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const name = String(cols[0] || '').trim();
      if (!name) continue;
      const upper = name.toUpperCase();
      if (upper === 'GRAND TOTAL' || upper === 'TOTAL') {
        M_KEYS.forEach((mk, mi) => {
          monthlyTotals[mk] = toNum(cols[1 + mi * 2]);
          monthlyActualTotals[mk] = toNum(cols[2 + mi * 2]);
        });
        continue;
      }

      const monthly = {};
      const monthlyActual = {};
      M_KEYS.forEach((mk, mi) => {
        monthly[mk] = toNum(cols[1 + mi * 2]);
        monthlyActual[mk] = toNum(cols[2 + mi * 2]);
      });

      const ytd10 = sumMonths(monthly, 10);
      const ytd11 = sumMonths(monthly, 11);
      const fullYear = sumMonths(monthly, 12);
      const actualYtd = toNum(cols[26]) || M_KEYS.reduce((s, k) => s + (monthlyActual[k] || 0), 0);

      models[name] = {
        name,
        monthly,
        monthlyActual,
        ytd10,
        ytd11,
        fullYear,
        actualYtd
      };
    }

    if (Object.keys(models).length === 0) return null;

    // Combined keys expected by dashboard.js
    models['AGYA_COMBINED'] = combineMonthly(models, ['AGYA', 'AGYA GR-S']);
    models['HIACE_COMBINED'] = combineMonthly(models, ['HIACE', 'HIACE PREMIO']);
    models['HILUX_COMBINED'] = combineMonthly(models, ['HILUX D-CAB', 'HILUX S-CAB', 'HILUX S-CAB 4X4']);
    models['FORTUNER_COMBINED'] = combineMonthly(models, ['FORTUNER 4X2', 'FORTUNER 4X4']);

    const topModelMap = {
      'AVANZA': 'AVANZA NEW',
      'CALYA': 'CALYA',
      'VELOZ': 'VELOZ HV',
      'INNOVA ZENIX HYBRID': 'Innova Zenix Hybrid',
      'INNOVA REBORN': 'INNOVA',
      'INNOVA': 'INNOVA',
      'HIACE': 'HIACE_COMBINED',
      'RUSH': 'RUSH',
      'HILUX': 'HILUX_COMBINED',
      'AGYA': 'AGYA_COMBINED',
      'RAIZE': 'RAIZE',
      'FORTUNER': 'FORTUNER_COMBINED',
      'ALPHARD HYBRID': 'Alphard Hybrid',
      'YARIS CROSS GAS': 'YARIS CROSS GAS',
      'YARIS CROSS HYBRID': 'YARIS CROSS HYBRID',
      'INNOVA ZENIX GAS': 'Innova Zenix',
      'LANDCRUISER 300': 'LANDCRUISER 300',
      'VELLFIRE HYBRID': 'Vellfire Hybrid',
      'HILUX RANGGA': 'HILUX RANGGA'
    };

    const topModelTargets = {};
    const topModelTargetsFullYear = {};
    const topModelTargetsYtd10 = {};
    const topModelTargetsYtd11 = {};
    Object.entries(topModelMap).forEach(([dashKey, sheetKey]) => {
      const m = models[sheetKey];
      if (m) {
        topModelTargets[dashKey] = m.fullYear;
        topModelTargetsFullYear[dashKey] = m.fullYear;
        topModelTargetsYtd10[dashKey] = m.ytd10;
        topModelTargetsYtd11[dashKey] = m.ytd11;
      }
    });

    const hybridTargets = {
      'Innova Zenix Hybrid': models['Innova Zenix Hybrid']?.ytd11 || 0,
      'Veloz Hybrid (HV)': models['VELOZ HV']?.ytd11 || 0,
      'Innova Reborn': models['INNOVA']?.ytd11 || 0,
      'Fortuner': models['FORTUNER_COMBINED']?.ytd11 || 0,
      'Hilux Rangga': models['HILUX RANGGA']?.ytd11 || 0,
      'Yaris Cross Gas': models['YARIS CROSS GAS']?.ytd11 || 0
    };

    return {
      ...(baseData || {}),
      meta: {
        source: 'Google Spreadsheet: OAP TARGET & BY MODEL (Live)',
        spreadsheet_id: SPREADSHEET_ID,
        gid: OAP_MODEL_GID,
        spreadsheet_url: `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/edit#gid=${OAP_MODEL_GID}`,
        last_updated: new Date().toISOString()
      },
      monthlyTotals,
      monthlyActualTotals,
      models,
      topModelTargets,
      topModelTargetsFullYear,
      topModelTargetsYtd10,
      topModelTargetsYtd11,
      hybridTargets,
      syncedAt: new Date().toISOString(),
      sourceLive: true
    };
  } catch (e) {
    clearTimeout(tid);
    return null;
  }
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  try {
    let baseData = null;
    if (fs.existsSync(LOCAL_JSON)) {
      baseData = JSON.parse(fs.readFileSync(LOCAL_JSON, 'utf8'));
    }
    const liveData = await fetchLiveOapModels(baseData);
    if (liveData) {
      return res.end(JSON.stringify(liveData));
    }
    if (baseData) {
      return res.end(JSON.stringify({
        ...baseData,
        syncedAt: new Date().toISOString(),
        sourceLive: false
      }));
    }
    res.statusCode = 404;
    return res.end(JSON.stringify({ ok: false, error: 'target_per_model.json not found' }));
  } catch (err) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ ok: false, error: err.message }));
  }
};
