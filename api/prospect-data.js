const https = require('https');
const fs = require('fs');
const path = require('path');

const SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const GID_PROSPECT = '1612361470';

let memoryCache = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000;

const MONTH_ABBR_ID = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'ags', 'sep', 'okt', 'nov', 'des'];

function fetchUrl(url, maxRedirects = 5, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    if (maxRedirects <= 0) return reject(new Error('Too many redirects'));
    const req = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        return resolve(fetchUrl(res.headers.location, maxRedirects - 1, timeoutMs));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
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

function parseCSVLine(text) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  result.push(cur.trim());
  return result;
}

function normalizeSpv(raw) {
  const s = (raw || '').toUpperCase().trim();
  if (s.includes('RIVA') || s.includes('CAISARIVA')) return 'RIVA';
  if (s.includes('FERYANTO') || s.includes('RYAN')) return 'FERYANTO';
  if (s.includes('ALVIN')) return 'ALVIN';
  return s || 'LAINNYA';
}

function normalizePhone(raw) {
  let p = (raw || '').replace(/[^\d]/g, '');
  if (!p) return '';
  if (p.startsWith('62')) p = '0' + p.slice(2);
  else if (p.startsWith('8')) p = '0' + p;
  return p;
}

function parseDateParts(rawDate) {
  const m = (rawDate || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const day = m[1].padStart(2, '0');
  const monthNum = parseInt(m[2], 10);
  const year = parseInt(m[3], 10);
  if (monthNum < 1 || monthNum > 12) return null;
  return {
    iso: `${year}-${String(monthNum).padStart(2, '0')}-${day}`,
    year,
    month_num: monthNum,
    month: MONTH_ABBR_ID[monthNum - 1]
  };
}

function parseProspectCsv(csvText) {
  const lines = csvText.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];

  const records = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVLine(lines[i]);
    const id = (cols[1] || '').trim();
    if (!id) continue;

    const dt = parseDateParts(cols[0]);
    if (!dt) continue;

    const rawReason = (cols[4] || '').trim();
    const reasonLower = rawReason.toLowerCase();
    let status = 'Canceled';
    let statusReason = rawReason || 'Canceled';
    if (reasonLower === 'won' || reasonLower === 'out-sold') {
      status = 'Won';
      statusReason = 'Won';
    } else if (reasonLower === 'spk') {
      status = 'Won';
      statusReason = 'SPK';
    } else if (reasonLower === 'in progress') {
      status = 'In Progress';
      statusReason = 'In Progress';
    }

    const qtyParsed = parseInt(cols[16], 10);

    records.push({
      id,
      date: dt.iso,
      year: dt.year,
      month: dt.month,
      month_num: dt.month_num,
      customer_name: (cols[3] || '').trim(),
      phone: normalizePhone(cols[18]),
      topic: (cols[2] || '').trim(),
      status,
      status_reason: statusReason,
      rating: (cols[7] || '').trim() || 'Medium',
      sales_person: (cols[8] || '').trim().toUpperCase(),
      spv: normalizeSpv(cols[9]),
      gender: (cols[10] || '').trim(),
      model: (cols[11] || '').trim().toUpperCase(),
      model_detail: (cols[15] || '').trim(),
      lead_source: (cols[12] || '').trim(),
      demand_structure: (cols[14] || '').trim(),
      qty: Number.isFinite(qtyParsed) && qtyParsed > 0 ? qtyParsed : 1,
      kecamatan: (cols[17] || '').trim().toUpperCase(),
      keterangan: (cols[19] || '').trim()
    });
  }

  records.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.id || '').localeCompare(a.id || ''));
  return records;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');

  const forceRefresh = req.query && req.query.refresh === '1';
  const now = Date.now();
  if (!forceRefresh && memoryCache && (now - lastCacheTime < CACHE_TTL_MS)) {
    return res.status(200).json(memoryCache);
  }

  try {
    const csvUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_PROSPECT}&_t=${now}`;
    const csvText = await fetchUrl(csvUrl);
    if (csvText && !csvText.trim().startsWith('<')) {
      const records = parseProspectCsv(csvText);
      if (records.length > 0) {
        const payload = {
          meta: {
            total: records.length,
            source: 'Google Spreadsheet: Sheet Prospek (Live)',
            sheet_id: SHEET_ID,
            gid: GID_PROSPECT,
            last_updated: new Date().toISOString()
          },
          records
        };
        memoryCache = payload;
        lastCacheTime = now;
        return res.status(200).json(payload);
      }
    }
  } catch (err) {
    console.warn('Live fetch prospect CSV failed, fallback to static JSON:', err.message);
  }

  try {
    const fallbackPath = path.join(process.cwd(), 'data', 'prospect_data.json');
    let raw = fs.readFileSync(fallbackPath, 'utf8');
    if (raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1);
    const list = JSON.parse(raw);
    const records = Array.isArray(list) ? list : (list.records || []);
    return res.status(200).json({
      meta: {
        total: records.length,
        source: 'Static Fallback: data/prospect_data.json',
        last_updated: new Date().toISOString()
      },
      records
    });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to load prospect data', message: e.message });
  }
};

