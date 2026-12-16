const https = require('https');
const fs = require('fs');
const path = require('path');

const SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const GID_OLX = '1623989443';
const SHEET_ID_DES = '1mYMEPVXSJidgDAf7no-k5Nm-yMwhDtLwiWCgKIk88UA';
const GID_OLX_DES = '945597631';

let memoryCache = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000; // 1 menit cache

function fetchUrl(url, maxRedirects = 5, timeoutMs = 8000) {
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

const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function parseOlxCsv(csvText, csvDesText = '') {
  const monthMap = {};
  const items = [];
  const brandCounts = {};
  const statusCounts = {};

  function processCsv(text, options = {}) {
    if (!text) return;
    const { skipDesember = false, defaultMonth = null } = options;
    const lines = text.split(/\r?\n/);
    let currentMonth = defaultMonth;
    let colOffset = 0;

    if (currentMonth && !monthMap[currentMonth]) {
      monthMap[currentMonth] = {
        bulan: currentMonth,
        year: 2026,
        alvin: 0,
        ryan: 0,
        riva: 0,
        other: 0,
        total: 0,
        appraisals: 0
      };
    }

    lines.forEach((line) => {
      if (!line.trim()) return;
      const cols = parseCSVLine(line);
      const rowText = cols.join(' ');
      const monthMatch = rowText.match(/(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\s*(\d{4})?/i);

      const isMonthHeader = monthMatch && (cols.filter(c => c).length <= 4 || /Hasil/i.test(rowText)) && !/^(Toyota|Daihatsu|Honda|Mitsubishi|Nissan|Hyundai|Wuling|Suzuki|Kia|Mazda)/i.test(cols[colOffset + 2] || '');

      if (isMonthHeader) {
        const rawM = monthMatch[1];
        const normMonth = rawM.charAt(0).toUpperCase() + rawM.slice(1).toLowerCase();
        currentMonth = normMonth;
        if (skipDesember && currentMonth === 'Desember') return;
        if (!monthMap[currentMonth]) {
          monthMap[currentMonth] = {
            bulan: currentMonth,
            year: monthMatch[2] ? parseInt(monthMatch[2]) : 2026,
            alvin: 0,
            ryan: 0,
            riva: 0,
            other: 0,
            total: 0,
            appraisals: 0
          };
        }
        return;
      }

      if (skipDesember && currentMonth === 'Desember') return;

      // Auto-detect column offset from header row ("Sales", "Spv")
      const salesIdx = cols.findIndex(c => /^Sales$/i.test((c || '').trim()));
      if (salesIdx >= 0 && /^Spv$/i.test((cols[salesIdx + 1] || '').trim())) {
        colOffset = salesIdx;
        return;
      }

      const sales = (cols[colOffset] || '').trim();
      const spv = (cols[colOffset + 1] || '').trim();
      const merk = (cols[colOffset + 2] || '').trim();
      const type = (cols[colOffset + 3] || '').trim();

      if (currentMonth && sales && spv && (merk || type)) {
        const tahun = (cols[colOffset + 4] || '').trim();
        const warna = (cols[colOffset + 5] || '').trim();
        const rawPrice = cols[colOffset + 6] || '0';
        const cleanPrice = parseFloat(rawPrice.replace(/\./g, '').replace(/[^0-9]/g, '')) || 0;
        const km = (cols[colOffset + 7] || '').trim();
        const pajak = (cols[colOffset + 8] || '').trim();
        const ket = (cols[colOffset + 10] || '').trim();
        const hasil = (cols[colOffset + 11] || '').trim();
        const note = (cols[colOffset + 12] || '').trim();

        // Normalize SPV
        let normSpv = 'OTHER';
        const uSpv = spv.toUpperCase();
        if (uSpv.includes('RYAN') || uSpv.includes('FERY')) normSpv = 'RYAN';
        else if (uSpv.includes('ALVIN')) normSpv = 'ALVIN';
        else if (uSpv.includes('RIVA') || uSpv.includes('CAISARIVA')) normSpv = 'RIVA';

        // Deal Detection
        const statusLower = ket.toLowerCase();
        const hasilLower = hasil.toLowerCase();
        const hasDeal = statusLower.includes('deal') || hasilLower.includes('deal');
        const isNegated = statusLower.includes('tidak') || hasilLower.includes('tidak') || statusLower.includes('cancel') || hasilLower.includes('cancel');
        const isDeal = hasDeal && !isNegated;

        // Normalize Brand
        let normMerk = merk.toUpperCase();
        if (normMerk.includes('TOYOTA')) normMerk = 'TOYOTA';
        else if (normMerk.includes('DAIHATSU') || normMerk.includes('DHAIHATSU')) normMerk = 'DAIHATSU';
        else if (normMerk.includes('HONDA')) normMerk = 'HONDA';
        else if (normMerk.includes('MITSUBISHI') || normMerk.includes('MITSUBSHI')) normMerk = 'MITSUBISHI';
        else if (normMerk.includes('HYUNDAI')) normMerk = 'HYUNDAI';
        else if (normMerk.includes('NISSAN')) normMerk = 'NISSAN';
        else if (normMerk.includes('SUZUKI') || normMerk.includes('SUZUKLI')) normMerk = 'SUZUKI';
        else if (normMerk.includes('WULING')) normMerk = 'WULING';
        else if (normMerk.includes('KIA')) normMerk = 'KIA';
        else if (normMerk.includes('MAZDA')) normMerk = 'MAZDA';

        brandCounts[normMerk] = (brandCounts[normMerk] || 0) + 1;
        const st = isDeal ? 'Deal' : (hasil || ket || 'Appraisal');
        statusCounts[st] = (statusCounts[st] || 0) + 1;

        monthMap[currentMonth].appraisals++;
        if (isDeal) {
          monthMap[currentMonth].total++;
          if (normSpv === 'ALVIN') monthMap[currentMonth].alvin++;
          else if (normSpv === 'RYAN') monthMap[currentMonth].ryan++;
          else if (normSpv === 'RIVA') monthMap[currentMonth].riva++;
          else monthMap[currentMonth].other++;
        }

        items.push({
          id: items.length + 1,
          bulan: currentMonth,
          sales,
          spv: normSpv,
          spv_display: normSpv === 'RYAN' ? 'Pak Ryan' : normSpv === 'ALVIN' ? 'Pak Alvin' : normSpv === 'RIVA' ? 'Pak Riva' : spv,
          merk: normMerk,
          type,
          tahun,
          warna,
          harga: cleanPrice,
          harga_formatted: cleanPrice > 0 ? 'Rp ' + cleanPrice.toLocaleString('id-ID') : '-',
          km,
          pajak,
          status: ket,
          hasil,
          keterangan: note,
          is_deal: isDeal
        });
      }
    });
  }

  const hasDesOverride = Boolean(csvDesText && csvDesText.length > 50);
  processCsv(csvText, { skipDesember: hasDesOverride });
  if (hasDesOverride) {
    processCsv(csvDesText, { skipDesember: false, defaultMonth: 'Desember' });
  }

  const TARGET_SPV = 2;
  const TARGET_CABANG = 6;

  // Sorted monthly trend
  const sortedMonths = Object.keys(monthMap).sort((a, b) => {
    return MONTH_NAMES_ID.indexOf(a) - MONTH_NAMES_ID.indexOf(b);
  });

  let totAlvin = 0, totRyan = 0, totRiva = 0, totAll = 0;
  let alvinMetCount = 0, ryanMetCount = 0, rivaMetCount = 0;
  let scoreAlvin = 0, scoreRyan = 0, scoreRiva = 0;
  let monthsTargetCount = 0;
  let cabangMetCount = 0;
  let totCabangTargetPeriod = 0;

  const monthly_trend = sortedMonths.map(mKey => {
    const m = monthMap[mKey];
    const isPreTarget = (mKey === 'Januari' || mKey === 'Februari');

    totAlvin += m.alvin;
    totRyan += m.ryan;
    totRiva += m.riva;
    totAll += m.total;

    let score_alvin = 0, score_ryan = 0, score_riva = 0;
    let cabang_status = 'pre-target';

    if (!isPreTarget) {
      monthsTargetCount++;
      totCabangTargetPeriod += m.total;

      const aPass = m.alvin >= TARGET_SPV;
      const ryPass = m.ryan >= TARGET_SPV;
      const rvPass = m.riva >= TARGET_SPV;
      const cPass = m.total >= TARGET_CABANG;

      if (aPass) { scoreAlvin += 1; alvinMetCount++; score_alvin = 1; }
      else { scoreAlvin -= 1; score_alvin = -1; }

      if (ryPass) { scoreRyan += 1; ryanMetCount++; score_ryan = 1; }
      else { scoreRyan -= 1; score_ryan = -1; }

      if (rvPass) { scoreRiva += 1; rivaMetCount++; score_riva = 1; }
      else { scoreRiva -= 1; score_riva = -1; }

      if (cPass) { cabangMetCount++; cabang_status = 'tercapai'; }
      else { cabang_status = 'kurang'; }
    }

    return {
      bulan: mKey,
      alvin: m.alvin,
      ryan: m.ryan,
      riva: m.riva,
      other: m.other,
      total: m.total,
      appraisals: m.appraisals,
      target_spv: TARGET_SPV,
      target_cabang: TARGET_CABANG,
      score_alvin,
      score_ryan,
      score_riva,
      cabang_status,
      is_pre_target: isPreTarget
    };
  });

  const totalDealVal = items.filter(it => it.is_deal).reduce((acc, it) => acc + (it.harga || 0), 0);

  const kpi = {
    total_deal_ytd: totAll,
    total_deal_alvin: totAlvin,
    total_deal_ryan: totRyan,
    total_deal_riva: totRiva,
    spv_monthly_target: TARGET_SPV,
    branch_monthly_target: TARGET_CABANG,
    target_start_month: 'Maret',
    target_months_count: monthsTargetCount,
    score_alvin: scoreAlvin,
    score_ryan: scoreRyan,
    score_riva: scoreRiva,
    alvin_met_count: alvinMetCount,
    ryan_met_count: ryanMetCount,
    riva_met_count: rivaMetCount,
    cabang_met_count: cabangMetCount,
    cabang_target_period: totCabangTargetPeriod,
    cabang_total_target: monthsTargetCount * TARGET_CABANG,
    total_appraisals_sheet: items.length,
    deals_in_sheet: totAll,
    win_rate_sheet: items.length > 0 ? Number(((totAll / items.length) * 100).toFixed(1)) : 0,
    total_deal_value_sheet: totalDealVal,
    avg_deal_value_sheet: totAll > 0 ? Math.round(totalDealVal / totAll) : 0
  };

  return {
    source: 'Google Spreadsheet Live (Trade-In OLX)',
    sheet_id: SHEET_ID,
    gid: GID_OLX,
    updated_at: new Date().toISOString(),
    kpi,
    monthly_trend,
    brand_counts: brandCounts,
    status_counts: statusCounts,
    items
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const isForceRefresh = req.query && (req.query.refresh === '1' || req.query.refresh === 'true' || req.query.sync === 'true');
  const now = Date.now();

  if (!isForceRefresh && memoryCache && (now - lastCacheTime < CACHE_TTL_MS)) {
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=120');
    return res.status(200).json(memoryCache);
  }

  // 1. Try Live Google Sheets Export first (Jan-Nov from main sheet, Desember from Controlling sheet)
  try {
    const csvUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_OLX}`;
    const csvDesUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID_DES}/export?format=csv&gid=${GID_OLX_DES}`;
    const [resMain, resDes] = await Promise.allSettled([
      fetchUrl(csvUrl, 5, 8000),
      fetchUrl(csvDesUrl, 5, 8000)
    ]);
    const csvData = resMain.status === 'fulfilled' ? resMain.value : '';
    const csvDesData = resDes.status === 'fulfilled' ? resDes.value : '';

    if (csvData && csvData.length > 100) {
      const parsedPayload = parseOlxCsv(csvData, csvDesData);
      memoryCache = parsedPayload;
      lastCacheTime = now;

      // Persist to local fallback file safely
      try {
        const localPath = path.join(process.cwd(), 'data', 'olx_tradein_analytics.json');
        fs.writeFileSync(localPath, JSON.stringify(parsedPayload, null, 2), 'utf8');
      } catch (eFs) {}

      res.setHeader('X-Cache', 'LIVE');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=120');
      return res.status(200).json(parsedPayload);
    }
  } catch (errLive) {
    console.warn('Live Google Sheets fetch failed/timed out, using local fallback:', errLive.message);
  }

  // 2. Fallback to Local Cached JSON
  try {
    const localPath = path.join(process.cwd(), 'data', 'olx_tradein_analytics.json');
    if (fs.existsSync(localPath)) {
      let raw = fs.readFileSync(localPath, 'utf8');
      if (raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1);
      const data = JSON.parse(raw);
      memoryCache = data;
      lastCacheTime = now;

      res.setHeader('X-Cache', 'FALLBACK');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=120');
      return res.status(200).json(data);
    }
  } catch (errFallback) {}

  return res.status(500).json({ error: 'Gagal memuat data Trade-In OLX Autos' });
};
