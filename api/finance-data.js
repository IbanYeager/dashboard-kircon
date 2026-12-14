const https = require('https');
const fs = require('fs');
const path = require('path');

const SHEET_ID = '1t9wzKG6-Fia6I61FiV_dAtkUw2_vTc_rMPzCWe7yZ7g';
const FALLBACK_SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const YEAR_GIDS = {
  '2024': '2040146563',
  '2025': '713490400',
  '2026': '603279558'
};
const FALLBACK_YEAR_GIDS = {
  '2024': '320111322',
  '2025': '1265089562',
  '2026': '1267605544'
};

const memoryCache = {};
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

function parseIndoNum(raw) {
  let s = String(raw || '').trim();
  if (!s || s === '-' || s === '#DIV/0!') return 0;
  let neg = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    neg = true;
    s = s.slice(1, -1);
  }
  if (s.startsWith('-')) {
    neg = true;
    s = s.slice(1);
  }
  // Remove Indonesian thousand separators (dots) and convert comma decimal if any
  s = s.replace(/\./g, '').replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const val = parseFloat(s) || 0;
  return neg ? -val : val;
}

const MONTH_META = {
  JANUARI:   { month: 'Jan',  monthName: 'Januari',   code: '01' },
  FEBRUARI:  { month: 'Feb',  monthName: 'Februari',  code: '02' },
  MARET:     { month: 'Mar',  monthName: 'Maret',     code: '03' },
  APRIL:     { month: 'Apr',  monthName: 'April',     code: '04' },
  MEI:       { month: 'Mei',  monthName: 'Mei',       code: '05' },
  JUNI:      { month: 'Jun',  monthName: 'Juni',      code: '06' },
  JULI:      { month: 'Juli', monthName: 'Juli',      code: '07' },
  AGUSTUS:   { month: 'Ags',  monthName: 'Agustus',   code: '08' },
  SEPTEMBER: { month: 'Sep',  monthName: 'September', code: '09' },
  OKTOBER:   { month: 'Okt',  monthName: 'Oktober',   code: '10' },
  NOVEMBER:  { month: 'Nov',  monthName: 'November',  code: '11' },
  DESEMBER:  { month: 'Des',  monthName: 'Desember',  code: '12' }
};

const EXPENSE_KEY_MAP = [
  { match: 'SALARIES', key: 'salaries', label: 'Salaries & Allowance' },
  { match: 'MAINTENANCE', key: 'maintenance', label: 'Repair & Maintenance' },
  { match: 'TRAVELLING', key: 'travelling', label: 'Travelling' },
  { match: 'STATIONERIES', key: 'stationeries', label: 'Stationeries' },
  { match: 'RENT', key: 'rent', label: 'Rent' },
  { match: 'COMMUNICATION', key: 'communication', label: 'Communication' },
  { match: 'ELECTRICITY', key: 'electricity', label: 'Electricity & Water' },
  { match: 'INSURANCE', key: 'insurance', label: 'Insurance' },
  { match: 'RECRUITMENT', key: 'recruitment', label: 'Recruitment & Training' },
  { match: 'LEGAL', key: 'legal_tax', label: 'Legal & Tax' },
  { match: 'DEPRECIATION', key: 'depreciation', label: 'Depreciation' },
  { match: 'CONSULTANT', key: 'consultant', label: 'Consultant' },
  { match: 'DOUBTFUL', key: 'doubtful', label: 'Allowance for Doubtful' },
  { match: 'ADVERTISING', key: 'advertising', label: 'Advertising' },
  { match: 'TOTAL SALES', key: 'sales_expense', label: 'Sales Expense' },
  { match: 'TOTAL OFFICE', key: 'office', label: 'Office Expense' },
  { match: 'TOTAL LOST', key: 'lost', label: 'Lost / Misc' }
];

function parseFinancePnlCsv(csvText, year) {
  const rows = parseCSV(csvText);
  if (rows.length < 10) throw new Error('Invalid P&L CSV');

  const monthHeaderRow = rows[0] || [];
  const subHeaderRow = rows[1] || [];

  const columns = [];
  for (let c = 0; c < monthHeaderRow.length; c++) {
    const hdr = String(monthHeaderRow[c] || '').trim().toUpperCase();
    if (MONTH_META[hdr] || hdr === 'GRAND TOTAL') {
      // Find Actual & Budget columns around c
      let actCol = c;
      let budCol = c + 1;
      for (let k = c; k < Math.min(c + 3, subHeaderRow.length); k++) {
        const sub = String(subHeaderRow[k] || '').trim().toUpperCase();
        if (sub === 'ACTUAL') actCol = k;
        if (sub === 'BUDGET') budCol = k;
      }
      columns.push({
        key: hdr,
        isTotal: hdr === 'GRAND TOTAL',
        meta: MONTH_META[hdr] || null,
        actCol,
        budCol
      });
    }
  }

  // Index rows by Section -> Item
  const dataGrid = {};
  let currentSection = '';
  for (let r = 2; r < rows.length; r++) {
    const c0 = String(rows[r][0] || '').trim().toUpperCase();
    const c1 = String(rows[r][1] || '').trim().toUpperCase();
    if (c0) currentSection = c0;
    if (!currentSection || !c1) continue;
    if (!dataGrid[currentSection]) dataGrid[currentSection] = {};
    dataGrid[currentSection][c1] = rows[r];
  }

  const getVal = (sec, item, colIdx) => {
    const row = dataGrid[sec] && dataGrid[sec][item];
    if (!row) return 0;
    return parseIndoNum(row[colIdx]);
  };

  const sumItems = (sec, items, colIdx) => items.reduce((acc, it) => acc + getVal(sec, it, colIdx), 0);

  const calcRatios = (obj) => {
    const rev = obj.revenue || 0;
    obj.ratioGp = rev ? Number(((obj.gp / rev) * 100).toFixed(2)) : 0;
    obj.ratioPbt = rev ? Number(((obj.pbt / rev) * 100).toFixed(2)) : 0;
    obj.ratioOpex = rev ? Number(((obj.opex / rev) * 100).toFixed(2)) : 0;
    obj.ratioOi = rev ? Number(((obj.oi / rev) * 100).toFixed(2)) : 0;
    return obj;
  };

  const buildPeriod = (actCol, budCol) => {
    const srItems = ['NEW VEHICLE UNIT', 'NEW VEHICLE BBN', 'NEW VEHICLE OPTIONAL'];
    const wsItems = ['WORKSHOP SERVICE', 'WORKSHOP PART', 'WORKSHOP MATERIAL', 'WORKSHOP OIL'];

    const showroom = calcRatios({
      units: Math.round(getVal('UNIT', 'NEW VEHICLE', actCol)),
      unitsBudget: Math.round(getVal('UNIT', 'NEW VEHICLE', budCol)),
      sales: sumItems('SALES', srItems, actCol),
      salesBudget: sumItems('SALES', srItems, budCol),
      revenue: sumItems('NET SALES', srItems, actCol),
      revenueBudget: sumItems('NET SALES', srItems, budCol),
      cogs: sumItems('COGS', srItems, actCol),
      gp: sumItems('GROSS PROFIT', srItems, actCol),
      gpBudget: sumItems('GROSS PROFIT', srItems, budCol),
      opex: getVal('EXPENSES', 'NEW VEHICLE', actCol),
      opexBudget: getVal('EXPENSES', 'NEW VEHICLE', budCol),
      oi: getVal('OTHER INCOME', 'NEW VEHICLE', actCol),
      oe: getVal('OTHER EXPENSE', 'NEW VEHICLE', actCol),
      pbt: getVal('EBT', 'NEW VEHICLE', actCol),
      pbtBudget: getVal('EBT', 'NEW VEHICLE', budCol)
    });

    const workshop = calcRatios({
      entries: Math.round(getVal('UNIT', 'ENTRY', actCol)),
      entriesBudget: Math.round(getVal('UNIT', 'ENTRY', budCol)),
      salesSvc: getVal('SALES', 'WORKSHOP SERVICE', actCol),
      salesPart: getVal('SALES', 'WORKSHOP PART', actCol),
      salesMat: getVal('SALES', 'WORKSHOP MATERIAL', actCol),
      salesOil: getVal('SALES', 'WORKSHOP OIL', actCol),
      sales: sumItems('SALES', wsItems, actCol),
      salesBudget: sumItems('SALES', wsItems, budCol),
      revenue: sumItems('NET SALES', wsItems, actCol),
      revenueBudget: sumItems('NET SALES', wsItems, budCol),
      cogs: sumItems('COGS', wsItems, actCol),
      gp: sumItems('GROSS PROFIT', wsItems, actCol),
      gpBudget: sumItems('GROSS PROFIT', wsItems, budCol),
      opex: getVal('EXPENSES', 'WORKSHOP', actCol),
      opexBudget: getVal('EXPENSES', 'WORKSHOP', budCol),
      oi: getVal('OTHER INCOME', 'WORKSHOP', actCol),
      oe: getVal('OTHER EXPENSE', 'WORKSHOP', actCol),
      pbt: getVal('EBT', 'WORKSHOP', actCol),
      pbtBudget: getVal('EBT', 'WORKSHOP', budCol)
    });

    const total = calcRatios({
      units: showroom.units,
      entries: workshop.entries,
      sales: getVal('SALES', 'TOTAL', actCol) || (showroom.sales + workshop.sales),
      salesBudget: getVal('SALES', 'TOTAL', budCol) || (showroom.salesBudget + workshop.salesBudget),
      revenue: getVal('NET SALES', 'TOTAL', actCol) || (showroom.revenue + workshop.revenue),
      revenueBudget: getVal('NET SALES', 'TOTAL', budCol) || (showroom.revenueBudget + workshop.revenueBudget),
      cogs: getVal('COGS', 'TOTAL', actCol) || (showroom.cogs + workshop.cogs),
      gp: getVal('GROSS PROFIT', 'TOTAL', actCol) || (showroom.gp + workshop.gp),
      gpBudget: getVal('GROSS PROFIT', 'TOTAL', budCol) || (showroom.gpBudget + workshop.gpBudget),
      opex: getVal('EXPENSES', 'TOTAL', actCol) || getVal('EXPENSE', 'TOTAL', actCol) || (showroom.opex + workshop.opex),
      opexBudget: getVal('EXPENSES', 'TOTAL', budCol) || getVal('EXPENSE', 'TOTAL', budCol) || (showroom.opexBudget + workshop.opexBudget),
      oi: getVal('OTHER INCOME', 'TOTAL', actCol) || (showroom.oi + workshop.oi),
      oe: getVal('OTHER EXPENSE', 'TOTAL', actCol) || (showroom.oe + workshop.oe),
      pbt: getVal('EBT', 'TOTAL', actCol) || (showroom.pbt + workshop.pbt),
      pbtBudget: getVal('EBT', 'TOTAL', budCol) || (showroom.pbtBudget + workshop.pbtBudget)
    });

    const expenseDetails = {};
    const expSec = dataGrid['EXPENSE DTL'] || {};
    EXPENSE_KEY_MAP.forEach(em => {
      const matchedRowKey = Object.keys(expSec).find(k => k.includes(em.match));
      expenseDetails[em.key] = {
        label: em.label,
        actual: matchedRowKey ? parseIndoNum(expSec[matchedRowKey][actCol]) : 0,
        budget: matchedRowKey ? parseIndoNum(expSec[matchedRowKey][budCol]) : 0
      };
    });

    return { showroom, workshop, total, expenseDetails };
  };

  const monthly = [];
  let grandTotalCol = null;

  columns.forEach(col => {
    if (col.isTotal) {
      grandTotalCol = col;
      return;
    }
    const p = buildPeriod(col.actCol, col.budCol);
    if (p.total.revenue !== 0 || p.total.units !== 0 || p.total.entries !== 0 || p.total.gp !== 0) {
      monthly.push({
        month: col.meta.month,
        monthName: col.meta.monthName,
        code: col.meta.code,
        showroom: p.showroom,
        workshop: p.workshop,
        total: p.total,
        expensesBreakdown: p.expenseDetails
      });
    }
  });

  let ytdPeriod = grandTotalCol ? buildPeriod(grandTotalCol.actCol, grandTotalCol.budCol) : null;
  if (!ytdPeriod && monthly.length > 0) {
    ytdPeriod = buildPeriod(columns[0].actCol, columns[0].budCol);
  }

  const firstMonthName = monthly.length > 0 ? monthly[0].monthName : 'Januari';
  const lastMonthName = monthly.length > 0 ? monthly[monthly.length - 1].monthName : 'Desember';

  return {
    meta: {
      title: 'Finance & Profit Loss Executive Dashboard',
      branch: 'TR BANDUNG - KIARACONDONG (#146)',
      year: String(year),
      period: `${firstMonthName} - ${lastMonthName} ${year}`,
      source: `Google Sheets Profit & Loss ${year} (Live Epicor KC)`,
      updatedAt: new Date().toISOString()
    },
    ytd: {
      showroom: ytdPeriod.showroom,
      workshop: ytdPeriod.workshop,
      total: ytdPeriod.total,
      expenseDetails: ytdPeriod.expenseDetails
    },
    monthly
  };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  const year = String((req.query && req.query.year) || '2026');
  const gid = YEAR_GIDS[year] || YEAR_GIDS['2026'];
  const forceRefresh = req.query && (req.query.refresh === '1' || req.query.refresh === 'true');
  const now = Date.now();

  if (!forceRefresh && memoryCache[year] && (now - memoryCache[year].time < CACHE_TTL_MS)) {
    return res.status(200).json(memoryCache[year].data);
  }

  const csvUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${gid}&_t=${now}`;
  const fallbackGid = FALLBACK_YEAR_GIDS[year] || FALLBACK_YEAR_GIDS['2026'];
  const fallbackCsvUrl = `https://docs.google.com/spreadsheets/d/${FALLBACK_SHEET_ID}/export?format=csv&gid=${fallbackGid}&_t=${now}`;
  try {
    let csvText = '';
    try {
      csvText = await fetchUrl(csvUrl);
      if (!csvText || /^\s*<!doctype|^\s*<html/i.test(csvText)) {
        throw new Error('Spreadsheet requires public link sharing; falling back');
      }
    } catch (_) {
      csvText = await fetchUrl(fallbackCsvUrl);
    }
    const parsed = parseFinancePnlCsv(csvText, year);

    // Preserve Tunas benchmarks (ytd & monthly) if local JSON exists (2024, 2025 & 2026)
    if (year === '2026' || year === '2025' || year === '2024') {
      try {
        const localYear = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', `finance_epicor_${year}.json`), 'utf8'));
        ['showroom', 'workshop', 'total'].forEach(s => {
          if (localYear.ytd && localYear.ytd[s] && localYear.ytd[s].tunasBenchmark && parsed.ytd && parsed.ytd[s]) {
            parsed.ytd[s].tunasBenchmark = localYear.ytd[s].tunasBenchmark;
          }
        });
        if (Array.isArray(localYear.monthly) && Array.isArray(parsed.monthly)) {
          parsed.monthly.forEach(pm => {
            const lm = localYear.monthly.find(x => x.month === pm.month || x.code === pm.code);
            if (lm) {
              ['showroom', 'workshop', 'total'].forEach(s => {
                if (lm[s] && lm[s].tunasBenchmark && pm[s]) {
                  pm[s].tunasBenchmark = lm[s].tunasBenchmark;
                }
              });
            }
          });
        }
      } catch (_) { /* ignore */ }
    }

    memoryCache[year] = { time: now, data: parsed };
    return res.status(200).json(parsed);
  } catch (err) {
    console.warn(`[api/finance-data] Live fetch failed for ${year}, falling back to local JSON:`, err.message);
    try {
      const localPath = path.join(__dirname, '..', 'data', `finance_epicor_${year}.json`);
      const fallback = JSON.parse(fs.readFileSync(localPath, 'utf8'));
      return res.status(200).json(fallback);
    } catch (e2) {
      return res.status(500).json({ error: err.message });
    }
  }
};

module.exports.parseFinancePnlCsv = parseFinancePnlCsv;

