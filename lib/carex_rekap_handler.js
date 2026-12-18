const https = require('https');
const fs = require('fs');
const path = require('path');

const SHEET_ID = '12MTilr_UnNUIS-mt7qMA_NAgUBInz2HT';
const GID_REKAP = '868811077';
const GID_NOT_CAI = '1034879371';
const GID_RETENSI = '57620963';

const FOA_KEC_LIST = [
  'CIDADAP',
  'ARCAMANIK',
  'ANDIR',
  'BUAHBATU',
  'UJUNGBERUNG',
  'ANTAPANI',
  'KIARACONDONG',
  'BOJONGLOA KIDUL'
];
function normKecKey(val) {
  return String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
const FOA_KEC_SET = new Set(FOA_KEC_LIST.map(normKecKey));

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
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      reject(new Error(`Timeout fetching ${url}`));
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
      if (inQuotes && text[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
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

function toNum(v) {
  if (v === null || v === undefined || v === '') return 0;
  const n = parseFloat(String(v).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function parseCarexRekapCsv(csvText) {
  const rows = csvText.split(/\r?\n/).map(parseCSVLine);
  const r0 = rows[0] || [];
  const r1 = rows[1] || [];

  const programs = [
    { key: 'carex', label: 'Care-X', headerMatch: /care-?x/i, fallbackStart: 1 },
    { key: 'winback', label: 'Win Back', headerMatch: /win\s*back/i, fallbackStart: 21 },
    { key: 'tcarextra', label: 'T-Care Xtra', headerMatch: /t-?care\s*xtra/i, fallbackStart: 41 },
    { key: 'leadsolx', label: 'Leads OLX', headerMatch: /leads\s*olx/i, fallbackStart: 61 }
  ];

  // Locate each program block start column dynamically from row 0 (where "Care-X", "Win Back", etc. sit)
  programs.forEach(p => {
    const idx = r0.findIndex(c => p.headerMatch.test(c || ''));
    p.startCol = idx >= 0 ? idx : p.fallbackStart;
    // Detect months for this block from row 1
    p.months = [];
    for (let c = p.startCol + 1; c < p.startCol + 20 && c < r1.length; c += 3) {
      const mName = (r1[c] || '').trim();
      if (mName && !/^kec/i.test(mName)) {
        p.months.push({ name: mName, col: c });
      }
    }
    if (p.months.length === 0) {
      ['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'].forEach((m, i) => {
        p.months.push({ name: m, col: p.startCol + 1 + i * 3 });
      });
    }
  });

  const data = {};
  programs.forEach(p => {
    const districtRows = [];
    let foaTotalRow = null;

    for (let r = 3; r < rows.length; r++) {
      const row = rows[r] || [];
      const noRaw = (row[0] || '').trim();
      const kec = (row[p.startCol] || '').trim();
      if (!kec) continue;
      if (/^Fokus 8/i.test(kec) || /^by QTY/i.test(kec) || /^By Rasio/i.test(kec) || /^(Care-X|Win Back|T-Care Xtra|Kec\.)$/i.test(kec)) {
        break;
      }

      const isTotalFoa = /TOTAL\s*8\s*TARGET\s*FOA/i.test(kec);
      const monthsObj = {};
      let totPotensi = 0;
      let totCai = 0;

      p.months.forEach(m => {
        const pot = toNum(row[m.col]);
        const cai = toNum(row[m.col + 1]);
        const pct = pot > 0 ? Math.round((cai / pot) * 100) : 0;
        monthsObj[m.name] = { potensi: pot, cai, pct };
        totPotensi += pot;
        totCai += cai;
      });

      const entry = {
        no: isTotalFoa ? null : (toNum(noRaw) || districtRows.length + 1),
        kecamatan: kec,
        isFoa: !isTotalFoa && (toNum(noRaw) >= 1 && toNum(noRaw) <= 8),
        isTotalFoa,
        months: monthsObj,
        totalPotensi: totPotensi,
        totalCai: totCai,
        totalPct: totPotensi > 0 ? Math.round((totCai / totPotensi) * 100) : 0
      };

      if (isTotalFoa) foaTotalRow = entry;
      else districtRows.push(entry);
    }

    // Compute overall total across all 30 districts
    const grandMonths = {};
    let grandPot = 0;
    let grandCai = 0;
    p.months.forEach(m => {
      const mPot = districtRows.reduce((s, d) => s + (d.months[m.name]?.potensi || 0), 0);
      const mCai = districtRows.reduce((s, d) => s + (d.months[m.name]?.cai || 0), 0);
      grandMonths[m.name] = {
        potensi: mPot,
        cai: mCai,
        pct: mPot > 0 ? Math.round((mCai / mPot) * 100) : 0
      };
      grandPot += mPot;
      grandCai += mCai;
    });

    data[p.key] = {
      key: p.key,
      label: p.label,
      valueLabel: p.key === 'leadsolx' ? 'Leads' : 'Potensi',
      months: p.months.map(m => m.name),
      foaTotalRow,
      grandTotalRow: {
        kecamatan: 'TOTAL KESELURUHAN (30 KECAMATAN)',
        months: grandMonths,
        totalPotensi: grandPot,
        totalCai: grandCai,
        totalPct: grandPot > 0 ? Math.round((grandCai / grandPot) * 100) : 0
      },
      rows: districtRows
    };
  });

  return {
    source: 'Google Spreadsheet Live (REKAP Care-X / Win Back / T-Care Xtra)',
    sheet_id: SHEET_ID,
    gid: GID_REKAP,
    gid_not_cai: GID_NOT_CAI,
    updated_at: new Date().toISOString(),
    programs: data
  };
}

function parseNotCaiReasonsCsv(csvText) {
  const rows = csvText.split(/\r?\n/).map(parseCSVLine);
  const result = {
    carex: {},
    winback: {},
    tcarextra: {},
    leadsolx: {}
  };

  const ensureBucket = (progKey, kecKey) => {
    if (!result[progKey][kecKey]) {
      result[progKey][kecKey] = {
        totalNotCai: 0,
        hasilCounts: {},
        records: []
      };
    }
    return result[progKey][kecKey];
  };

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 11) continue;
    const kecRaw = (r[5] || '').trim();
    const kecKey = normKecKey(kecRaw);
    if (!FOA_KEC_SET.has(kecKey)) continue;

    // Not CAI marker in gid=1034879371 col 10 is '#N/A'
    const caiMarker = (r[10] || '').trim().toUpperCase();
    if (caiMarker !== '#N/A') continue;

    const vin = (r[4] || '').trim();
    const potAtc = (r[6] || '').trim();
    const potWb = (r[7] || '').trim();
    const potTx = (r[8] || '').trim();
    const bulan = (r[9] || '').trim();
    const hasilFu = (r[11] || '').trim() || 'Belum Ada Keterangan';
    const rawReason = (r[12] || '').trim();
    const reasonFu = (!rawReason || rawReason === '0') ? '-' : rawReason;

    const matchedProgs = [];
    if (/^care-?x$/i.test(potAtc)) matchedProgs.push('carex');
    if (/^win\s*back$/i.test(potWb)) matchedProgs.push('winback');
    if (/^t-?care\s*xtra$/i.test(potTx)) matchedProgs.push('tcarextra');

    matchedProgs.forEach(pk => {
      const bucket = ensureBucket(pk, kecKey);
      bucket.totalNotCai += 1;
      bucket.hasilCounts[hasilFu] = (bucket.hasilCounts[hasilFu] || 0) + 1;
      bucket.records.push({
        vin,
        kecamatan: kecRaw,
        bulan,
        hasilFu,
        reasonFu
      });
    });
  }

  return result;
}

function attachNotCaiReasons(payload, notCaiByProg) {
  if (!payload || !payload.programs || !notCaiByProg) return payload;
  Object.keys(payload.programs).forEach(pk => {
    const prog = payload.programs[pk];
    const kecMap = notCaiByProg[pk] || {};
    let totalFoaNotCai = 0;
    const totalFoaHasil = {};

    (prog.rows || []).forEach(row => {
      if (!row.isFoa) return;
      const key = normKecKey(row.kecamatan);
      const bucket = kecMap[key];
      if (!bucket) {
        row.notCaiCount = 0;
        row.notCaiTopReasons = [];
        row.notCaiRecords = [];
        return;
      }
      const sortedHasil = Object.entries(bucket.hasilCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([label, count]) => ({ label, count }));
      row.notCaiCount = bucket.totalNotCai;
      row.notCaiTopReasons = sortedHasil;
      row.notCaiRecords = bucket.records;

      totalFoaNotCai += bucket.totalNotCai;
      sortedHasil.forEach(({ label, count }) => {
        totalFoaHasil[label] = (totalFoaHasil[label] || 0) + count;
      });
    });

    if (prog.foaTotalRow) {
      prog.foaTotalRow.notCaiCount = totalFoaNotCai;
      prog.foaTotalRow.notCaiTopReasons = Object.entries(totalFoaHasil)
        .sort((a, b) => b[1] - a[1])
        .map(([label, count]) => ({ label, count }));
    }
  });
  return payload;
}

function toPctNum(v) {
  if (v === null || v === undefined || v === '') return null;
  const s = String(v).replace(',', '.').replace(/[^0-9.-]/g, '');
  if (!s) return null;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

function parseRetensiTcareCsv(csvText) {
  const rows = csvText.split(/\r?\n/).map(parseCSVLine);
  let visitLabels = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
  let sameOutletVisits = [];
  let ownSalesVisits = [];
  const districts = [];
  let totalFoa = null;
  let inCfamTam = false;
  let cfamTam = null;

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] || [];
    const c0 = (r[0] || '').trim();
    const c1 = (r[1] || '').trim();

    if (/DATA\s+TARIKAN\s+CFAM\s+TAM/i.test(c0)) {
      inCfamTam = true;
      const periodCell = r.slice(1).find(x => String(x || '').trim() !== '') || '';
      cfamTam = {
        period: String(periodCell).trim(),
        labels: ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'],
        ownSales: []
      };
      continue;
    }

    if (/^1st$/i.test(c1) && rows[i + 1]) {
      const lbls = r.slice(1, 9).map(x => (x || '').trim()).filter(Boolean);
      const next = rows[i + 1] || [];
      const nextLabel = (next[0] || '').trim().toUpperCase();
      if (inCfamTam && cfamTam) {
        if (lbls.length) cfamTam.labels = lbls;
        if (nextLabel === 'OWN SALES') {
          cfamTam.ownSales = cfamTam.labels.map((_, idx) => toPctNum(next[1 + idx]));
        }
      } else {
        if (lbls.length) visitLabels = lbls;
        if (nextLabel === 'SAME OUTLET') {
          sameOutletVisits = visitLabels.map((_, idx) => toPctNum(next[1 + idx]));
        } else if (nextLabel === 'OWN SALES') {
          ownSalesVisits = visitLabels.map((_, idx) => toPctNum(next[1 + idx]));
        }
      }
      continue;
    }

    if (/^(1|2|3|4|5|6|7|8)$/.test(c0) && c1) {
      districts.push({
        no: Number(c0),
        kecamatan: c1,
        sameOutlet: {
          tcare: toPctNum(r[2]),
          lite: toPctNum(r[3]),
          litePlus: toPctNum(r[4]),
          total: toPctNum(r[5])
        },
        ownSales: {
          tcare: toPctNum(r[6]),
          lite: toPctNum(r[7]),
          litePlus: toPctNum(r[8]),
          total: toPctNum(r[9])
        }
      });
    } else if (/^TOTAL\s*8\s*TARGET\s*FOA/i.test(c1)) {
      totalFoa = {
        kecamatan: c1,
        sameOutlet: {
          tcare: toPctNum(r[2]),
          lite: toPctNum(r[3]),
          litePlus: toPctNum(r[4]),
          total: toPctNum(r[5])
        },
        ownSales: {
          tcare: toPctNum(r[6]),
          lite: toPctNum(r[7]),
          litePlus: toPctNum(r[8]),
          total: toPctNum(r[9])
        }
      };
    }
  }

  return {
    gid: GID_RETENSI,
    visits: {
      labels: visitLabels,
      sameOutlet: sameOutletVisits,
      ownSales: ownSalesVisits
    },
    districts,
    totalFoa,
    cfamTam
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const isForce = req.query && (req.query.refresh === '1' || req.query.refresh === 'true' || req.query.sync === 'true');
  const now = Date.now();

  if (!isForce && memoryCache && (now - lastCacheTime < CACHE_TTL_MS)) {
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=120');
    return res.status(200).json(memoryCache);
  }

  try {
    const csvUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_REKAP}`;
    const notCaiUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_NOT_CAI}`;
    const retensiUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_RETENSI}`;
    const [rekapRes, notCaiRes, retensiRes] = await Promise.allSettled([
      fetchUrl(csvUrl, 5, 10000),
      fetchUrl(notCaiUrl, 5, 15000),
      fetchUrl(retensiUrl, 5, 10000)
    ]);
    const csvData = rekapRes.status === 'fulfilled' ? rekapRes.value : '';
    const notCaiCsv = notCaiRes.status === 'fulfilled' ? notCaiRes.value : '';
    const retensiCsv = retensiRes.status === 'fulfilled' ? retensiRes.value : '';
    if (csvData && csvData.length > 100) {
      let payload = parseCarexRekapCsv(csvData);
      if (notCaiCsv && notCaiCsv.length > 100) {
        const notCaiByProg = parseNotCaiReasonsCsv(notCaiCsv);
        payload = attachNotCaiReasons(payload, notCaiByProg);
      }
      if (retensiCsv && retensiCsv.length > 50) {
        payload.retensiTcare = parseRetensiTcareCsv(retensiCsv);
      }
      memoryCache = payload;
      lastCacheTime = now;
      try {
        const localPath = path.join(process.cwd(), 'data', 'carex_rekap.json');
        fs.writeFileSync(localPath, JSON.stringify(payload, null, 2), 'utf8');
      } catch (eFs) {}
      res.setHeader('X-Cache', 'LIVE');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=120');
      return res.status(200).json(payload);
    }
  } catch (err) {
    console.warn('Live Care-X REKAP fetch failed:', err.message);
  }

  try {
    const localPath = path.join(process.cwd(), 'data', 'carex_rekap.json');
    if (fs.existsSync(localPath)) {
      const cached = JSON.parse(fs.readFileSync(localPath, 'utf8'));
      res.setHeader('X-Cache', 'FALLBACK');
      return res.status(200).json(cached);
    }
  } catch (e) {}

  return res.status(500).json({ error: 'Gagal memuat data REKAP Care-X' });
};
