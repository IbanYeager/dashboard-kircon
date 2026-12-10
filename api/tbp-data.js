const https = require('https');
const fs = require('fs');
const path = require('path');

const SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const GID_TBP = '227870091'; // Data TBP Kontes

let memoryCache = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000;

function fetchUrl(url, maxRedirects = 5, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    if (maxRedirects <= 0) return reject(new Error('Too many redirects'));
    const req = https.get(url, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        return resolve(fetchUrl(res.headers.location, maxRedirects - 1, timeoutMs));
      }
      if (res.statusCode >= 400) {
        return reject(new Error(`HTTP ${res.statusCode} fetching ${url}`));
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      reject(new Error(`Timeout fetching ${url} after ${timeoutMs}ms`));
    });
  });
}

function parseCSV(csvText) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (ch === '"') {
      if (inQuotes && next === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(cell.trim());
      cell = '';
    } else if ((ch === '\r' || ch === '\n') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell.trim());
      if (row.some(c => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell.trim());
    if (row.some(c => c !== '')) rows.push(row);
  }
  return rows;
}

function toNum(val, fallback = 0) {
  if (val === undefined || val === null || val === '' || val === '-') return fallback;
  const cleaned = String(val).replace(/[%Rp\s,]/g, (m) => (m === ',' ? '.' : ''));
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : fallback;
}

function toInt(val, fallback = 0) {
  if (val === undefined || val === null || val === '' || val === '-') return fallback;
  const cleaned = String(val).replace(/[^0-9-]/g, '');
  const num = parseInt(cleaned, 10);
  return Number.isFinite(num) ? num : fallback;
}

function parseTbpCsv(csvText) {
  const rows = parseCSV(csvText);
  const result = {
    source: 'live-sheets',
    spreadsheetId: SHEET_ID,
    gid: GID_TBP,
    sheetUrl: `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit#gid=${GID_TBP}`,
    updatedAt: new Date().toISOString(),
    kpiPriority: [],
    marketBrand: [],
    energyShare: [],
    evOutlets: [],
    fuelInfra: [],
    bandungDemo: [],
    foa8Retention: [],
    priorityQuads: [],
    kaizenSalesFunnel: [],
    foa8RsImpact: [],
    winbackFunnel: [],
    winbackTradein: [],
    cxActivity: [],
    roiCost: [],
    roiBenefit: []
  };

  for (const r of rows) {
    const code = (r[0] || '').trim().toUpperCase();
    switch (code) {
      case 'KPI_PRIORITY':
        result.kpiPriority.push({
          period: r[1] || '',
          department: r[2] || '',
          indicator: r[3] || '',
          actual: r[4] || '',
          target: r[5] || '',
          gap: r[6] || '',
          eval: (r[7] || '').toUpperCase()
        });
        break;
      case 'MARKET_BRAND':
        result.marketBrand.push({
          rank: toInt(r[1]),
          brand: r[2] || '',
          rs2024: toInt(r[3]),
          ms2024: toNum(r[4]),
          rs2025: toInt(r[5]),
          ms2025: toNum(r[6]),
          rsDiff: toInt(r[7]),
          msDiff: toNum(r[8]),
          trend: r[9] || ''
        });
        break;
      case 'ENERGY_SHARE':
        result.energyShare.push({
          segment: r[2] || '',
          val2024: toNum(r[3]),
          val2025: toNum(r[4]),
          val2026: r[5] || '-',
          note: r[6] || ''
        });
        break;
      case 'EV_OUTLET':
        result.evOutlets.push({
          brand: r[2] || '',
          y2024: toInt(r[3]),
          y2025: toInt(r[4]),
          y2026: toInt(r[5]),
          note: r[6] || ''
        });
        break;
      case 'FUEL_INFRA':
        result.fuelInfra.push({
          item: r[2] || '',
          y2024: toInt(r[3]),
          y2025: toInt(r[4]),
          y2026: toInt(r[5]),
          unit: r[6] || ''
        });
        break;
      case 'BANDUNG_DEMO':
        result.bandungDemo.push({
          category: r[1] || '',
          item: r[2] || '',
          v1: r[3] || '',
          v2: r[4] || '',
          v3: r[5] || '',
          note: r[6] || ''
        });
        break;
      case 'FOA8_RETENTION':
        result.foa8Retention.push({
          district: r[1] || '',
          quadrant: r[2] || '',
          criteria: r[3] || '',
          ncs2025: toInt(r[4]),
          ret1_7_2025: toNum(r[5]),
          ret8_2025: toNum(r[6]),
          ncs2026: toInt(r[7]),
          ret1_7_2026: toNum(r[8]),
          ret8_2026: toNum(r[9])
        });
        break;
      case 'PRIORITY_QUAD':
        result.priorityQuads.push({
          quadrant: r[1] || '',
          criteria: r[2] || '',
          count: toInt(r[3]),
          districts: r[4] || '',
          strategy: r[5] || ''
        });
        break;
      case 'KAIZEN_SALES_FUNNEL':
        result.kaizenSalesFunnel.push({
          program: r[1] || '',
          segment: r[2] || '',
          prospect: toInt(r[3]),
          hot: toInt(r[4]),
          spk: toInt(r[5]),
          doCount: toInt(r[6]),
          convRate: r[7] || '',
          note: r[8] || ''
        });
        break;
      case 'FOA8_RS_IMPACT':
        result.foa8RsImpact.push({
          label: r[1] || '',
          units: toInt(r[2]),
          share: r[3] || '',
          comparison: r[4] || '',
          note: r[5] || ''
        });
        break;
      case 'WINBACK_FUNNEL':
        result.winbackFunnel.push({
          stage: r[1] || '',
          potency: toInt(r[2]),
          p1: toInt(r[3]),
          p2: toInt(r[4]),
          connected: r[5] === '-' ? null : toInt(r[5]),
          contacted: r[6] === '-' ? null : toInt(r[6]),
          booking: r[7] === '-' ? null : toInt(r[7]),
          cai: toInt(r[8]),
          convRate: r[9] || '',
          note: r[10] || ''
        });
        break;
      case 'WINBACK_TRADEIN':
        result.winbackTradein.push({
          stage: r[1] || '',
          units: toInt(r[2]),
          ratio: r[3] || '',
          districts: r[4] || ''
        });
        break;
      case 'CX_ACTIVITY':
        result.cxActivity.push({
          month: r[1] || '',
          realPromotor: r[2] === '-' ? null : toNum(r[2]),
          nps: r[3] === '-' ? null : toNum(r[3]),
          mToyotaPct: toNum(r[4]),
          targetPct: toNum(r[5], 5),
          mToyotaUsers: toInt(r[6]),
          tIntouchUsers: toInt(r[7])
        });
        break;
      case 'ROI_COST':
        result.roiCost.push({
          no: toInt(r[2]),
          item: r[3] || '',
          qty: toInt(r[4]),
          amount: toInt(r[5]),
          period: r[8] || 'Annual'
        });
        break;
      case 'ROI_BENEFIT':
        result.roiBenefit.push({
          no: toInt(r[2]),
          item: r[3] || '',
          units: toInt(r[4]),
          revenue: toInt(r[5]),
          gpRatio: r[6] || '',
          grossProfit: toInt(r[7]),
          note: r[8] || ''
        });
        break;
      default:
        break;
    }
  }

  return result;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const forceRefresh = req.query && (req.query.refresh === '1' || req.query.refresh === 'true');
  const now = Date.now();

  if (!forceRefresh && memoryCache && (now - lastCacheTime < CACHE_TTL_MS)) {
    return res.status(200).json(memoryCache);
  }

  const csvUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_TBP}&_t=${now}`;
  try {
    const csvText = await fetchUrl(csvUrl);
    if (!csvText || !csvText.includes('KPI_PRIORITY')) {
      throw new Error('CSV response invalid or missing KPI_PRIORITY rows');
    }
    const parsed = parseTbpCsv(csvText);
    if (!parsed.marketBrand2020_2026) {
      try {
        const localPath = path.join(__dirname, '..', 'data', 'tbp_kontes.json');
        const localRaw = JSON.parse(fs.readFileSync(localPath, 'utf8'));
        if (localRaw && localRaw.marketBrand2020_2026) {
          parsed.marketBrand2020_2026 = localRaw.marketBrand2020_2026;
        }
      } catch (mergeErr) {
        console.warn('[api/tbp-data] Failed to merge marketBrand2020_2026:', mergeErr.message);
      }
    }
    memoryCache = parsed;
    lastCacheTime = now;
    return res.status(200).json(parsed);
  } catch (err) {
    console.warn('[api/tbp-data] Live fetch failed, falling back to local JSON:', err.message);
    try {
      const localPath = path.join(__dirname, '..', 'data', 'tbp_kontes.json');
      const raw = fs.readFileSync(localPath, 'utf8');
      const fallback = JSON.parse(raw);
      fallback.source = 'local-fallback';
      return res.status(200).json(fallback);
    } catch (e2) {
      return res.status(500).json({ error: err.message });
    }
  }
};

module.exports.parseTbpCsv = parseTbpCsv;
