const https = require('https');
const fs = require('fs');
const path = require('path');

const SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const GID_TOTAL_DO_2026 = '0';

const FOA_8_DISTRICTS = [
  'KIARACONDONG',
  'ANTAPANI',
  'UJUNGBERUNG',
  'ANDIR',
  'BUAHBATU',
  'BOJONGLOAKIDUL',
  'CIDADAP',
  'MANDALAJATI'
];

let memoryCache = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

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
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < csvText.length && csvText[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\r') {
        // ignore
      } else if (ch === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function normalizeDistrictKey(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/^KEC\.?\s*/i, '')
    .replace(/[^A-Z0-9]/g, '');
}

function isFoa8District(rawDistrict) {
  const key = normalizeDistrictKey(rawDistrict);
  return FOA_8_DISTRICTS.some(k => key.includes(k));
}

function parsePameranCsv(csvText) {
  const rows = parseCSV(csvText);
  if (rows.length < 2) throw new Error('Invalid Total DO 2026 CSV');

  const hdr = rows[0].map(h => String(h || '').trim());
  const findCol = (regex) => hdr.findIndex(h => regex.test(h));

  const idxSource = findCol(/SUMB.*PROSPEK/i);
  const idxMonth = findCol(/^Month$/i);
  const idxYear = findCol(/^Thn$/i);
  const idxModel = findCol(/^Model1$/i) >= 0 ? findCol(/^Model1$/i) : findCol(/^Model2$/i);
  const idxMop = findCol(/^Method Of Payment$/i);
  const idxLeasing = findCol(/^Nama Leasing$/i);
  const idxPma = findCol(/^PMA$/i);
  const idxSales = findCol(/^Sales Person$/i);
  const idxSpv = findCol(/^Supervisor$/i);
  const idxCustomer = findCol(/^Customer$/i);
  const idxDist = findCol(/^Owner District$/i);
  const idxCity = findCol(/^Owner City$/i);
  const idxSpk = findCol(/^SPK No/i);
  const idxInvDate = findCol(/^Invoice Date$/i);
  const idxQty = findCol(/^Qty$/i);

  const records = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || idxSource < 0) continue;
    const src = String(r[idxSource] || '').trim().toUpperCase();
    if (src !== 'PAMERAN') continue;

    const district = String(r[idxDist] || '').trim();
    const city = String(r[idxCity] || '').trim();
    const pma = String(r[idxPma] || '').trim().toUpperCase();
    const mop = String(r[idxMop] || '').trim().toUpperCase();
    const qty = idxQty >= 0 ? (parseInt(r[idxQty], 10) || 1) : 1;

    records.push({
      month: String(r[idxMonth] || '').trim(),
      year: String(r[idxYear] || '2026').trim(),
      model: String(r[idxModel] || '').trim(),
      mop,
      leasing: String(r[idxLeasing] || '').trim(),
      pma,
      sales: String(r[idxSales] || '').trim(),
      spv: String(r[idxSpv] || '').trim(),
      customer: String(r[idxCustomer] || '').trim(),
      district,
      city,
      spkNo: String(r[idxSpk] || '').trim(),
      invoiceDate: String(r[idxInvDate] || '').trim(),
      qty,
      is8Kec: isFoa8District(district)
    });
  }

  return {
    meta: {
      source: 'Total DO 2026 (Google Sheets gid=0, Sumber Prospek = PAMERAN)',
      updatedAt: new Date().toISOString(),
      totalRecords: records.length,
      total8Kec: records.filter(x => x.is8Kec).length
    },
    records
  };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  const forceRefresh = req.query && (req.query.refresh === '1' || req.query.refresh === 'true');
  const now = Date.now();

  if (!forceRefresh && memoryCache && (now - lastCacheTime < CACHE_TTL_MS)) {
    return res.status(200).json(memoryCache);
  }

  const csvUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_TOTAL_DO_2026}&_t=${now}`;
  try {
    const csvText = await fetchUrl(csvUrl);
    const parsed = parsePameranCsv(csvText);
    memoryCache = parsed;
    lastCacheTime = now;
    return res.status(200).json(parsed);
  } catch (err) {
    console.warn('[api/pameran-data] Live fetch failed, falling back to local JSON:', err.message);
    try {
      const localPath = path.join(__dirname, '..', 'data', 'pameran_data.json');
      const fallback = JSON.parse(fs.readFileSync(localPath, 'utf8'));
      return res.status(200).json(fallback);
    } catch (e2) {
      return res.status(500).json({ error: err.message });
    }
  }
};

module.exports.parsePameranCsv = parsePameranCsv;

