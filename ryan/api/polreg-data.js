const https = require('https');
const fs = require('fs');
const path = require('path');

const SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const GID_POLREG_2026 = '1486668522';
const GID_POLREG_2025 = '1829836416';

let memoryCache = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000; // 60 seconds

function fetchUrl(url, maxRedirects = 5, timeoutMs = 12000) {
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

function normalizeKecamatan(name) {
  if (!name) return '';
  let s = name.trim().toUpperCase()
    .replace(/\s+/g, ' ')
    .replace(/^KECAMATAN\s+/, '')
    .replace(/^KEC\.\s+/, '');
  if (s === 'BUAH BATU') return 'BUAHBATU';
  if (s === 'UJUNG BERUNG') return 'UJUNGBERUNG';
  if (s === 'ASTANAANYAR') return 'ASTANA ANYAR';
  if (s === 'CIPONGKOR') return 'SINDANGKERTA';
  return s;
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

module.exports = async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const local = getLocalData();
  if (local) {
    return res.status(200).json(local);
  }

  return res.status(500).json({ status: 'error', message: 'Failed to load Polreg dataset' });
};
