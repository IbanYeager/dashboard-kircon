const https = require('https');
const fs = require('fs');
const path = require('path');

const SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const GID_RINGKASAN_POLREG = '1893276697';
const GID_POLREG_2026 = '1486668522';
const GID_POLREG_2025 = '1829836416';

let memoryCache = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000; // 60 seconds

function fetchUrl(url, maxRedirects = 5, timeoutMs = 8000) {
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
  if (cell || row.length > 0) {
    row.push(cell.trim());
    if (row.some(c => c !== '')) rows.push(row);
  }
  return rows;
}

function getLocalData() {
  try {
    const rootDir = path.resolve(__dirname, '..');
    const districtsPath = path.join(rootDir, 'data', 'polreg_districts.json');
    const carsPath = path.join(rootDir, 'data', 'polreg_cars_by_district.json');
    const custPath = path.join(rootDir, 'data', 'polreg_toyota_customers.json');

    const districts = JSON.parse(fs.readFileSync(districtsPath, 'utf8')).districts || [];
    const cars = JSON.parse(fs.readFileSync(carsPath, 'utf8')) || {};
    const cust = JSON.parse(fs.readFileSync(custPath, 'utf8')) || {};

    let totalMarket = 0;
    let totalToyota = 0;
    districts.forEach(d => {
      totalMarket += (d.totalPolregMarket || 0);
      totalToyota += (d.toyotaVolume || 0);
    });

    return {
      status: 'success',
      source: 'local_cache',
      updatedAt: new Date().toISOString(),
      sheetUrl2026: `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit#gid=${GID_POLREG_2026}`,
      sheetUrl2025: `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit#gid=${GID_POLREG_2025}`,
      meta: {
        totalDistricts: districts.length,
        totalMarket: totalMarket,
        totalToyota: totalToyota,
        marketShare: totalMarket > 0 ? parseFloat((totalToyota / totalMarket * 100).toFixed(2)) : 0
      },
      districts: districts,
      carsByDistrict: cars,
      customers: cust
    };
  } catch (err) {
    console.error('Error reading local polreg cache:', err);
    return null;
  }
}

async function fetchLivePolregData() {
  const rootDir = path.resolve(__dirname, '..');
  const carsPath = path.join(rootDir, 'data', 'polreg_cars_by_district.json');
  const custPath = path.join(rootDir, 'data', 'polreg_toyota_customers.json');
  const cars = fs.existsSync(carsPath) ? JSON.parse(fs.readFileSync(carsPath, 'utf8')) : {};
  const cust = fs.existsSync(custPath) ? JSON.parse(fs.readFileSync(custPath, 'utf8')) : {};

  const csv = await fetchUrl(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_RINGKASAN_POLREG}`);
  const rows = parseCSV(csv);
  if (rows.length < 5) throw new Error('Live sheet returned insufficient rows');

  const districts = [];
  let totalMarket = 0;
  let totalToyota = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const rank = parseInt(r[0], 10);
    const id = r[1];
    const name = r[2];
    if (!id || !name || isNaN(rank)) continue;

    const city = r[3];
    const zone = r[4];
    const market = parseInt(r[5], 10) || 0;
    const toyota = parseInt(r[6], 10) || 0;
    const share = parseFloat((r[7] || '').replace(',', '.')) || (market > 0 ? parseFloat((toyota / market * 100).toFixed(1)) : 0);
    const targetEvolve = parseInt(r[8], 10) || 35;
    const status = r[9];

    totalMarket += market;
    totalToyota += toyota;

    districts.push({
      rank,
      id,
      name,
      city,
      zone,
      totalPolregMarket: market,
      toyotaVolume: toyota,
      marketShare: share,
      targetEvolve,
      statusPenetrasi: status,
      modelTerbanyakNo1: r[10] || '',
      volumeModelTerbanyakNo1: parseInt(r[11], 10) || 0,
      pangsaModelTerbanyakNo1: parseFloat((r[12] || '').replace(',', '.')) || 0,
      modelToyotaTerbanyakNo1: r[13] || '',
      volumeModelToyotaTerbanyakNo1: parseInt(r[14], 10) || 0,
      pangsaDariToyotaModelNo1: parseFloat((r[15] || '').replace(',', '.')) || 0,
      modelRekomendasiTAM: r[16] || '',
      kompetitorDominan: r[17] || '',
      segmenKompetitor: r[18] || '',
      targetSegmenKonsumen: r[19] || '',
      venueAktivitas: r[20] || '',
      actionableStrategy: r[21] || ''
    });
  }

  if (districts.length === 0) throw new Error('No valid district rows found in live CSV');

  // Preserve polygon & center geometry from existing data/polreg_districts.json
  const districtsPath = path.join(rootDir, 'data', 'polreg_districts.json');
  try {
    if (fs.existsSync(districtsPath)) {
      const existing = JSON.parse(fs.readFileSync(districtsPath, 'utf8'));
      const geoMap = {};
      (existing.districts || []).forEach(g => {
        if (g.id) geoMap[g.id] = g;
        if (g.name) geoMap[g.name.toLowerCase()] = g;
      });
      districts.forEach(d => {
        const g = geoMap[d.id] || geoMap[(d.name || '').toLowerCase()];
        if (g) {
          if (g.polygon && !d.polygon) d.polygon = g.polygon;
          if (g.center && !d.center) d.center = g.center;
          if (g.regency && !d.regency) d.regency = g.regency;
          if (g.regencyId && !d.regencyId) d.regencyId = g.regencyId;
        }
      });
    }
  } catch (eGeo) {}

  const payload = {
    status: 'success',
    source: 'Google Spreadsheet (Live Sync)',
    updatedAt: new Date().toISOString(),
    sheetUrl2026: `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit#gid=${GID_POLREG_2026}`,
    sheetUrl2025: `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit#gid=${GID_POLREG_2025}`,
    meta: {
      totalDistricts: districts.length,
      totalMarket: totalMarket,
      totalToyota: totalToyota,
      marketShare: totalMarket > 0 ? parseFloat((totalMarket / totalMarket * 100).toFixed(2)) : 0
    },
    districts: districts,
    carsByDistrict: cars,
    customers: cust
  };

  // Optionally cache to local file
  try {
    fs.writeFileSync(districtsPath, JSON.stringify({ districts }, null, 2), 'utf8');
  } catch (eFs) {}

  return payload;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const isForceRefresh = req.query && (req.query.refresh === '1' || req.query.sync === 'true');
  const now = Date.now();

  if (!isForceRefresh && memoryCache && (now - lastCacheTime < CACHE_TTL_MS)) {
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=120');
    return res.status(200).json(memoryCache);
  }

  // 1. Try live Google Sheets fetch
  try {
    const live = await fetchLivePolregData();
    if (live) {
      memoryCache = live;
      lastCacheTime = now;
      res.setHeader('X-Cache', isForceRefresh ? 'REFRESHED_LIVE' : 'LIVE');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=120');
      return res.status(200).json(live);
    }
  } catch (err) {
    console.warn('Live Polreg fetch failed, falling back to local cache:', err.message);
  }

  // 2. Fallback to local cache
  const local = getLocalData();
  if (local) {
    memoryCache = local;
    lastCacheTime = now;
    res.setHeader('X-Cache', 'FALLBACK_LOCAL');
    return res.status(200).json(local);
  }

  return res.status(500).json({ status: 'error', message: 'Failed to load Polreg dataset' });
};
