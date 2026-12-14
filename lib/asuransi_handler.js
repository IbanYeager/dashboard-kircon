const https = require('https');

const SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const ASURANSI_GID = '138447456';

let memCache = null;
let memTime = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

function fetchUrl(url, maxRedirects = 5, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    if (maxRedirects <= 0) return reject(new Error('Too many redirects'));
    const req = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        return resolve(fetchUrl(res.headers.location, maxRedirects - 1, timeoutMs));
      }
      if (res.statusCode >= 400) return reject(new Error(`HTTP ${res.statusCode}`));
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      reject(new Error('Timeout fetching Asuransi CSV'));
    });
  });
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQ = false;
  const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; }
        else inQ = false;
      } else cell += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row); }
  return rows;
}

function classifyInsurance(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s || s === '-' || s.includes('TIDAK ASURANSI') || s === 'NO INSURANCE' || s === 'NONE') {
    return 'Tidak Asuransi';
  }
  if (s.includes('TOTAL BERSAMA')) {
    return 'Total Bersama';
  }
  if (s === 'AAB' || s.includes('ASTRA BUANA') || s.includes('GARDA OTO')) {
    return 'AAB';
  }
  return 'Other';
}

const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function extractYearAndMonth(dtStr) {
  const s = String(dtStr || '').trim();
  const dmy = s.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (dmy) {
    const mIdx = parseInt(dmy[2], 10) - 1;
    return { yr: dmy[3], mIdx: (mIdx >= 0 && mIdx < 12) ? mIdx : -1 };
  }
  const iso = s.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (iso) {
    const mIdx = parseInt(iso[2], 10) - 1;
    return { yr: iso[1], mIdx: (mIdx >= 0 && mIdx < 12) ? mIdx : -1 };
  }
  const yOnly = s.match(/(\d{4})/);
  return { yr: yOnly ? yOnly[1] : '', mIdx: -1 };
}

function summarizeYear(rows, iDate, iTxDate, iIns, targetYear) {
  const counts = {
    'Total Bersama': 0,
    'AAB': 0,
    'Tidak Asuransi': 0,
    'Other': 0
  };
  const monthly = MONTHS_ID.map(m => ({
    month: m,
    'Total Bersama': 0,
    'AAB': 0,
    'Tidak Asuransi': 0,
    'Other': 0,
    total: 0
  }));
  let total = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 2) continue;
    const dt = String((iDate >= 0 ? r[iDate] : '') || (iTxDate >= 0 ? r[iTxDate] : '') || '');
    const { yr, mIdx } = extractYearAndMonth(dt);
    if (targetYear !== 'all' && yr !== targetYear) continue;

    const bucket = classifyInsurance(iIns >= 0 ? r[iIns] : r[r.length - 1]);
    counts[bucket] = (counts[bucket] || 0) + 1;
    total++;
    if (mIdx >= 0 && monthly[mIdx]) {
      monthly[mIdx][bucket] = (monthly[mIdx][bucket] || 0) + 1;
      monthly[mIdx].total++;
    }
  }

  const pct = (n) => (total > 0 ? Number(((n / total) * 100).toFixed(1)) : 0);
  const collaboratedUnits = counts['Total Bersama'] + counts['AAB'];
  return {
    total,
    collaboratedPct: pct(collaboratedUnits),
    monthly,
    breakdown: [
      { id: 'ins-tb', partner: 'Total Bersama', category: 'Collaborated', sharePct: pct(counts['Total Bersama']), unitEst: counts['Total Bersama'], note: 'Total Bersama Insurance (Sheet Asuransi)' },
      { id: 'ins-aab', partner: 'AAB', category: 'Collaborated', sharePct: pct(counts['AAB']), unitEst: counts['AAB'], note: 'Asuransi Astra Buana / AAB (Sheet Asuransi)' },
      { id: 'ins-none', partner: 'Tidak Asuransi', category: 'Non-Collaborated', sharePct: pct(counts['Tidak Asuransi']), unitEst: counts['Tidak Asuransi'], note: 'Tanpa Asuransi / Kosong (Sheet Asuransi)' },
      { id: 'ins-other', partner: 'Other', category: 'Other', sharePct: pct(counts['Other']), unitEst: counts['Other'], note: 'Perusahaan asuransi lainnya (Sheet Asuransi)' }
    ]
  };
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const year = urlObj.searchParams.get('year') || '2026';
    const force = urlObj.searchParams.get('refresh') === '1';

    if (!force && memCache && memCache[year] && (Date.now() - memTime < CACHE_TTL_MS)) {
      return res.end(JSON.stringify(memCache[year]));
    }

    const csvUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${ASURANSI_GID}`;
    const csv = await fetchUrl(csvUrl);
    const rows = parseCSV(csv);
    const hdrs = (rows[0] || []).map(h => String(h || '').trim().toLowerCase());
    const iDate = hdrs.findIndex(h => h.includes('invoice posting'));
    const iTxDate = hdrs.findIndex(h => h.includes('transaction date'));
    const iIns = hdrs.findIndex(h => h.includes('insurance company'));

    const y2024 = summarizeYear(rows, iDate, iTxDate, iIns, '2024');
    const y2025 = summarizeYear(rows, iDate, iTxDate, iIns, '2025');
    const y2026 = summarizeYear(rows, iDate, iTxDate, iIns, '2026');
    const yAll = summarizeYear(rows, iDate, iTxDate, iIns, 'all');
    const cur = year === '2024' ? y2024 : (year === '2025' ? y2025 : (year === 'all' ? yAll : y2026));

    const payload = {
      ok: true,
      source: 'Google Sheet Asuransi (gid=138447456)',
      year,
      total: cur.total,
      collaboratedPct: cur.collaboratedPct,
      prevCollaboratedPct: y2025.collaboratedPct,
      breakdown: cur.breakdown,
      byYear: {
        '2024': y2024,
        '2025': y2025,
        '2026': y2026,
        'all': yAll
      }
    };

    if (!memCache) memCache = {};
    memCache[year] = payload;
    memTime = Date.now();
    return res.end(JSON.stringify(payload));
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
