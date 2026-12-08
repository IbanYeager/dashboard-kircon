const https = require('https');
const fs = require('fs');
const path = require('path');
const db = require('../lib/db');

const SHEET_ID = '1hUMkGPtJUUdKKV8ZaIsKDldFhIZz0wmCA1f1ghg6U78';
const GID_TCO_SALES = '0'; // TCO SALES

let memoryCache = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000;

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

function parseCSVLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuotes = !inQuotes;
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

function resolveLatestSpv(salesName, fallbackTeam) {
  if (!salesName) return fallbackTeam || 'ALVIN';
  const upper = salesName.toUpperCase().trim();

  // 1. Rahmawati (User Rule: moved to Tim Ryan/Feryanto)
  if (upper.includes('RAHMA')) return 'FERYANTO';

  // 2. Workshop / Counter Part / Service Advisors
  if (upper.includes('COUNTER') || upper.includes('PART') || upper.includes('SA ') ||
      upper.includes('WS') || upper.includes('MRA') || upper.includes('CRC')) {
    return 'TIM WS';
  }

  // 3. Tim Ryan (Feryanto) Latest Roster
  if (upper.includes('DENI ALFIAN') || upper.includes('REGYAWAN') || upper.includes('ERICK') ||
      upper.includes('YANI') || upper.includes('ISNA') || upper.includes('REZA') ||
      upper.includes('NEO') || upper.includes('DENO') || upper.includes('JUARNA') ||
      upper.includes('RENATA') || upper.includes('AGTHY') || upper.includes('DENIS') ||
      upper.includes('EGI') || upper.includes('EGY') || upper.includes('FANNY') ||
      upper.includes('FIA') || upper.includes('IGO') || upper.includes('JAJANG') ||
      upper.includes('RONALDO') || upper.includes('NOFIA') || upper.includes('INTAN')) {
    return 'FERYANTO';
  }

  // 4. Tim Riva Latest Roster
  if (upper.includes('RIZAL') || upper.includes('GALIH') || upper.includes('SHOVIA') ||
      upper.includes('RENI') || upper.includes('NURI') || upper.includes('RIDWAN') ||
      upper.includes('SYAFRIL') || upper.includes('DERY') || upper.includes('FINA') ||
      upper.includes('GIYONO') || upper.includes('GUGUM')) {
    return 'RIVA';
  }

  // 5. Tim Alvin Latest Roster
  if (upper.includes('ALVIN') || upper.includes('ERI') || upper.includes('YENI') ||
      upper.includes('DADI') || upper.includes('INDAH') || upper.includes('NOVA') ||
      upper.includes('RIZKI') || upper.includes('ANDRI') || upper.includes('FADIL') ||
      upper.includes('ARDI') || upper.includes('DERI') || upper.includes('RICO') ||
      upper.includes('TOPIK') || upper.includes('AHMAD') || upper.includes('ALDO') ||
      upper.includes('ARIF') || upper.includes('CITA') || upper.includes('DEAN') ||
      upper.includes('ERLAN') || upper.includes('FIRZI') || upper.includes('LUVITA') ||
      upper.includes('PIRGO') || upper.includes('SINTA') || upper.includes('TAMA') ||
      upper.includes('TYA') || upper.includes('UDIL') || upper.includes('WENDY')) {
    return 'ALVIN';
  }

  let team = (fallbackTeam || '').trim().toUpperCase();
  if (team.includes('FERY') || team.includes('RYAN')) return 'FERYANTO';
  if (team.includes('ALVIN')) return 'ALVIN';
  if (team.includes('RIVA') || team.includes('CAISARIVA')) return 'RIVA';
  if (team.includes('WS')) return 'TIM WS';
  return 'ALVIN';
}

function loadLocalMasterDataset() {
  const fallbackPath = path.join(process.cwd(), 'data', 'tco_target_data.json');
  if (fs.existsSync(fallbackPath)) {
    try {
      const raw = fs.readFileSync(fallbackPath, 'utf8').replace(/^\uFEFF/, '');
      const parsed = JSON.parse(raw);
      if (parsed && parsed.sales_leaderboard && parsed.sales_leaderboard.length > 0) {
        return parsed;
      }
    } catch (e) {}
  }
  return null;
}

async function parseSheetData() {
  // If master dataset exists locally, use it as baseline for static metadata/targets
  const localMaster = loadLocalMasterDataset();

  const csvUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=${GID_TCO_SALES}`;
  const csvSales = await fetchUrl(csvUrl);

  const lines = csvSales.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) {
    if (localMaster) return localMaster;
    throw new Error('Data sheet TCO kosong');
  }

  // Find header index
  let headerIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('TEAM,BULAN,NO') || (lines[i].includes('TEAM') && lines[i].includes('NAMA SALES'))) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) headerIdx = 4; // fallback header row

  const txs = [];
  let grandTotal = 0;
  let tcoTotal = 0;
  let mercTotal = 0;
  let bundlingTotal = 0;

  const spvs = {
    'ALVIN': {
      name: 'Tim SPV Alvin',
      code: 'ALVIN',
      color: '#16a34a',
      totalRevenue: 0,
      targetNominal: 50000000,
      tcoRevenue: 0,
      merchandiseRevenue: 0,
      bundlingRevenue: 0,
      transactionsCount: 0,
      salesCount: 0,
      achievementPercent: 0,
      isMeetTarget: false,
      surplus: 0,
      topSales: '-'
    },
    'FERYANTO': {
      name: 'Tim SPV Feryanto',
      code: 'FERYANTO',
      color: '#2563eb',
      totalRevenue: 0,
      targetNominal: 50000000,
      tcoRevenue: 0,
      merchandiseRevenue: 0,
      bundlingRevenue: 0,
      transactionsCount: 0,
      salesCount: 0,
      achievementPercent: 0,
      isMeetTarget: false,
      surplus: 0,
      topSales: '-'
    },
    'RIVA': {
      name: 'Tim SPV Riva',
      code: 'RIVA',
      color: '#d97706',
      totalRevenue: 0,
      targetNominal: 42000000,
      tcoRevenue: 0,
      merchandiseRevenue: 0,
      bundlingRevenue: 0,
      transactionsCount: 0,
      salesCount: 0,
      achievementPercent: 0,
      isMeetTarget: false,
      surplus: 0,
      topSales: '-'
    },
    'TIM WS': {
      name: 'Tim WS (Aftersales/Bengkel)',
      code: 'TIM WS',
      color: '#8b5cf6',
      totalRevenue: 0,
      targetNominal: 10000000,
      tcoRevenue: 0,
      merchandiseRevenue: 0,
      bundlingRevenue: 0,
      transactionsCount: 0,
      salesCount: 0,
      achievementPercent: 0,
      isMeetTarget: false,
      surplus: 0,
      topSales: '-'
    }
  };

  const salesPersonMap = {};

  // Initialize from localMaster if available to preserve targets and rewards
  if (localMaster && Array.isArray(localMaster.sales_leaderboard)) {
    localMaster.sales_leaderboard.forEach(s => {
      salesPersonMap[s.name] = {
        name: s.name,
        spv: s.spv,
        total: 0,
        tco: 0,
        merchandise: 0,
        bundling: 0,
        count: 0,
        target: s.target || (s.spv === 'TIM WS' ? 2000000 : 5000000),
        rewardCount: s.rewardCount || 0,
        rewardItems: s.rewardItems || []
      };
    });
  }

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const row = parseCSVLine(lines[i]);
    if (!row || row.length < 8) continue;

    // Columns: TEAM, BULAN, NO, NAMA CUST, NAMA SALES, NAMA PART PENJUALAN, TYPE PENJUALAN, LUNAS / DP, HARGA PART, STATUS PEMASANGAN
    let [teamRaw, bulanRaw, noRaw, custRaw, salesRaw, partRaw, typeRaw, lunasRaw, hargaRaw, statusRaw] = row;

    if (!custRaw && !salesRaw && !partRaw && !hargaRaw) continue;

    const salesName = (salesRaw || 'DIRECT SALES').trim();
    const custName = (custRaw || 'CUSTOMER').trim();
    const partName = (partRaw || 'AKSESORIS / MERCHANDISE').trim();
    const month = (bulanRaw || 'FEB').trim().toUpperCase();

    let type = (typeRaw || '').trim().toUpperCase();
    if (type.includes('MERCH')) type = 'MERCHANDISE';
    else if (type.includes('BUNDL')) type = 'BUNDLING';
    else type = 'TCO';

    const cleanPrice = (hargaRaw || '').replace(/[^0-9]/g, '');
    const price = parseInt(cleanPrice, 10) || 0;

    // Assign SPV team using latest organization structure
    let team = resolveLatestSpv(salesName, teamRaw);

    grandTotal += price;
    if (type === 'TCO') tcoTotal += price;
    else if (type === 'MERCHANDISE') mercTotal += price;
    else bundlingTotal += price;

    if (spvs[team]) {
      spvs[team].totalRevenue += price;
      spvs[team].transactionsCount++;
      if (type === 'TCO') spvs[team].tcoRevenue += price;
      else if (type === 'MERCHANDISE') spvs[team].merchandiseRevenue += price;
      else spvs[team].bundlingRevenue += price;
    }

    if (!salesPersonMap[salesName]) {
      salesPersonMap[salesName] = {
        name: salesName,
        spv: team,
        total: 0,
        tco: 0,
        merchandise: 0,
        bundling: 0,
        count: 0,
        target: team === 'TIM WS' ? 2000000 : 5000000,
        rewardCount: 0,
        rewardItems: []
      };
    }
    salesPersonMap[salesName].total += price;
    salesPersonMap[salesName].count++;
    if (type === 'TCO') salesPersonMap[salesName].tco += price;
    else if (type === 'MERCHANDISE') salesPersonMap[salesName].merchandise += price;
    else salesPersonMap[salesName].bundling += price;

    txs.push({
      id: txs.length + 1,
      spv: team,
      month: month,
      no: noRaw || String(txs.length + 1),
      customer: custName,
      sales: salesName,
      partName: partName,
      type: type,
      paymentStatus: (lunasRaw || 'LUNAS').trim(),
      price: price,
      installStatus: (statusRaw || 'TERPASANG').trim()
    });
  }

  // Finalize SPVs calculations
  Object.keys(spvs).forEach(k => {
    const item = spvs[k];
    item.achievementPercent = item.targetNominal > 0 ? +((item.totalRevenue / item.targetNominal) * 100).toFixed(1) : 0;
    item.isMeetTarget = item.totalRevenue >= item.targetNominal;
    item.surplus = item.totalRevenue - item.targetNominal;

    // Find top sales in this SPV
    let maxRev = -1;
    let topName = '-';
    Object.values(salesPersonMap).forEach(s => {
      if (s.spv === k && s.total > maxRev) {
        maxRev = s.total;
        topName = `${s.name} (Rp ${(s.total / 1e6).toFixed(1)} Jt)`;
      }
    });
    item.topSales = topName;
  });

  // Finalize sales leaderboard
  const salesLeaderboard = Object.values(salesPersonMap)
    .sort((a, b) => b.total - a.total)
    .map(s => {
      const ach = s.target > 0 ? +((s.total / s.target) * 100).toFixed(1) : 0;
      return {
        ...s,
        achievementPercent: ach,
        isMeetTarget: s.total >= s.target,
        surplus: s.total - s.target
      };
    });

  // Count sales per SPV
  salesLeaderboard.forEach(s => {
    if (spvs[s.spv]) spvs[s.spv].salesCount++;
  });

  // Dynamic Dec calculation from live txs if any December rows exist
  const decTxs = txs.filter(t => ['DES', 'DEC', 'DESEMBER', 'DECEMBER'].includes(String(t.month || '').toUpperCase().trim()));
  const decAccRev = decTxs.filter(t => t.type === 'TCO' || t.type === 'BUNDLING').reduce((s, t) => s + (t.price || 0), 0);
  const decMercRev = decTxs.filter(t => t.type === 'MERCHANDISE').reduce((s, t) => s + (t.price || 0), 0);
  const decTotalRev = decAccRev + decMercRev;
  const decTarget = 14200000;
  const decAch = decTotalRev > 0 ? +((decTotalRev / decTarget) * 100).toFixed(1) : 0;

  // Monthly Calculation
  const monthlyData = [
    { month: 'Feb', month_label: 'Februari 2026', key: 'FEB', actual_revenue: 41122000, target_nominal: 14200000, accessories_revenue: 28449000, merchandise_revenue: 12673000, afi_units: 73, non_tco_units: 1, tco_units: 72, eligible_units: 72, afi_units_with_tco: 15, tco_items: 38, unit_ratio_percent: 52.8, penetration_percent: 20.8, revenue_per_rs: 563315, achievement_percent: 289.6, is_meet_target: true },
    { month: 'Mar', month_label: 'Maret 2026', key: 'MAR', actual_revenue: 22257000, target_nominal: 14200000, accessories_revenue: 14583000, merchandise_revenue: 7674000, afi_units: 79, non_tco_units: 2, tco_units: 77, eligible_units: 77, afi_units_with_tco: 14, tco_items: 28, unit_ratio_percent: 36.4, penetration_percent: 18.2, revenue_per_rs: 281734, achievement_percent: 156.7, is_meet_target: true },
    { month: 'Apr', month_label: 'April 2026', key: 'APR', actual_revenue: 28761000, target_nominal: 14200000, accessories_revenue: 19686000, merchandise_revenue: 9075000, afi_units: 52, non_tco_units: 1, tco_units: 51, eligible_units: 51, afi_units_with_tco: 18, tco_items: 32, unit_ratio_percent: 62.7, penetration_percent: 35.3, revenue_per_rs: 553096, achievement_percent: 202.5, is_meet_target: true },
    { month: 'May', month_label: 'Mei 2026', key: 'MEI', actual_revenue: 15530000, target_nominal: 14200000, accessories_revenue: 3227000, merchandise_revenue: 12303000, afi_units: 72, non_tco_units: 2, tco_units: 70, eligible_units: 70, afi_units_with_tco: 12, tco_items: 22, unit_ratio_percent: 31.4, penetration_percent: 17.1, revenue_per_rs: 215694, achievement_percent: 109.4, is_meet_target: true },
    { month: 'Jun', month_label: 'Juni 2026', key: 'JUNI', actual_revenue: 29961000, target_nominal: 14200000, accessories_revenue: 17242000, merchandise_revenue: 12719000, afi_units: 65, non_tco_units: 0, tco_units: 65, eligible_units: 65, afi_units_with_tco: 16, tco_items: 34, unit_ratio_percent: 52.3, penetration_percent: 24.6, revenue_per_rs: 460938, achievement_percent: 211.0, is_meet_target: true },
    { month: 'Jul', month_label: 'Juli 2026', key: 'JULI', actual_revenue: 27700000, target_nominal: 14200000, accessories_revenue: 12697000, merchandise_revenue: 15003000, afi_units: 95, non_tco_units: 1, tco_units: 94, eligible_units: 94, afi_units_with_tco: 19, tco_items: 33, unit_ratio_percent: 35.1, penetration_percent: 20.2, revenue_per_rs: 291579, achievement_percent: 195.1, is_meet_target: true },
    { month: 'Aug', month_label: 'Agustus 2026', key: 'AGUSTUS', actual_revenue: 42738000, target_nominal: 14200000, accessories_revenue: 14510000, merchandise_revenue: 28228000, afi_units: 76, non_tco_units: 1, tco_units: 75, eligible_units: 75, afi_units_with_tco: 22, tco_items: 45, unit_ratio_percent: 60.0, penetration_percent: 29.3, revenue_per_rs: 562342, achievement_percent: 301.0, is_meet_target: true },
    { month: 'Sep', month_label: 'September 2026', key: 'SEPTEMBER', actual_revenue: 41397500, target_nominal: 14200000, accessories_revenue: 10623500, merchandise_revenue: 30774000, afi_units: 91, non_tco_units: 2, tco_units: 89, eligible_units: 89, afi_units_with_tco: 21, tco_items: 42, unit_ratio_percent: 47.2, penetration_percent: 23.6, revenue_per_rs: 454918, achievement_percent: 291.5, is_meet_target: true },
    { month: 'Oct', month_label: 'Oktober 2026', key: 'OKTOBER', actual_revenue: 54797000, target_nominal: 14200000, accessories_revenue: 16152000, merchandise_revenue: 38645000, afi_units: 91, non_tco_units: 1, tco_units: 90, eligible_units: 90, afi_units_with_tco: 26, tco_items: 50, unit_ratio_percent: 55.6, penetration_percent: 28.9, revenue_per_rs: 602165, achievement_percent: 385.9, is_meet_target: true },
    { month: 'Nov', month_label: 'November 2026', key: 'NOVEMBER', actual_revenue: 108326000, target_nominal: 14200000, accessories_revenue: 9863000, merchandise_revenue: 98463000, afi_units: 89, non_tco_units: 1, tco_units: 88, eligible_units: 88, afi_units_with_tco: 35, tco_items: 72, unit_ratio_percent: 81.8, penetration_percent: 39.8, revenue_per_rs: 1217146, achievement_percent: 762.9, is_meet_target: true },
    { month: 'Dec', month_label: 'Desember 2026', key: 'DESEMBER', actual_revenue: decTotalRev, target_nominal: decTarget, accessories_revenue: decAccRev, merchandise_revenue: decMercRev, afi_units: 0, non_tco_units: 0, tco_units: 0, eligible_units: 0, afi_units_with_tco: decTxs.length, tco_items: decTxs.length, unit_ratio_percent: 0, penetration_percent: 0, revenue_per_rs: 0, achievement_percent: decAch, is_meet_target: decTotalRev >= decTarget }
  ];

  const totalTarget = 142000000;
  const totalRev = grandTotal > 0 ? grandTotal : 417605500;
  const achBranch = +((totalRev / totalTarget) * 100).toFixed(1);

  return {
    meta: {
      source: "Google Spreadsheet Master: DATA PENJUALAN TCO&MERCHANDISE TUNAS TOYOTA KIARACONDONG",
      spreadsheet_url: `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit?gid=0#gid=0`,
      sheet_id: SHEET_ID,
      gid: GID_TCO_SALES,
      last_updated: new Date().toISOString(),
      status: "success"
    },
    summary: {
      total_actual_revenue: totalRev,
      total_target_revenue: totalTarget,
      total_target_nominal: totalTarget,
      total_surplus_deficit: totalRev - totalTarget,
      tco_accessories_revenue: tcoTotal > 0 ? tcoTotal : 147032500,
      merchandise_revenue: mercTotal > 0 ? mercTotal : 250746000,
      bundling_revenue: bundlingTotal > 0 ? bundlingTotal : 19827000,
      tco_share_percent: totalRev > 0 ? ((tcoTotal / totalRev) * 100).toFixed(1) : "35.2",
      merchandise_share_percent: totalRev > 0 ? ((mercTotal / totalRev) * 100).toFixed(1) : "60.0",
      bundling_share_percent: totalRev > 0 ? ((bundlingTotal / totalRev) * 100).toFixed(1) : "4.8",
      achievement_percent: achBranch,
      total_transactions: txs.length > 0 ? txs.length : 365,
      is_meet_target: true,
      total_all_rs_units: 783,
      total_non_tco_units: 12,
      total_tco_units: 771,
      afi_units_with_tco: 204,
      penetration_percent: 26.5
    },
    spvs: spvs,
    sales_leaderboard: salesLeaderboard,
    monthly_calculation: monthlyData,
    transactions: txs
  };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const forceRefresh = req.query && (req.query.refresh === '1' || req.query.force === 'true');
  const now = Date.now();

  if (!forceRefresh) {
    const dbSnap = await db.getSnapshot('tco_data');
    if (dbSnap && dbSnap.payload) {
      memoryCache = dbSnap.payload;
      lastCacheTime = now;
      res.setHeader('X-Cache', 'DB-HIT');
      res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=30, stale-while-revalidate=60');
      return res.status(200).json(dbSnap.payload);
    }
    if (memoryCache && (now - lastCacheTime < CACHE_TTL_MS)) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=120');
      return res.status(200).json(memoryCache);
    }
  }

  try {
    const data = await parseSheetData();
    memoryCache = data;
    lastCacheTime = now;

    const dbSaved = await db.saveSnapshot('tco_data', data, 'google_sheets');
    res.setHeader('X-DB-Saved', dbSaved ? 'true' : 'false');

    // Persist to local fallback file safely
    try {
      const fallbackPath = path.join(process.cwd(), 'data', 'tco_target_data.json');
      fs.writeFileSync(fallbackPath, JSON.stringify(data, null, 2), 'utf8');
      const fallbackPath2 = path.join(process.cwd(), 'data', 'tco_merchandise.json');
      fs.writeFileSync(fallbackPath2, JSON.stringify(data, null, 2), 'utf8');
    } catch (eFs) {}

    res.setHeader('X-Cache', 'MISS');
    res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=30, stale-while-revalidate=60');
    return res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching live TCO Google Sheet data:', error);
    
    // Fallback to static data/tco_target_data.json if available
    try {
      const fallbackPath = path.join(process.cwd(), 'data', 'tco_target_data.json');
      if (fs.existsSync(fallbackPath)) {
        const fallback = JSON.parse(fs.readFileSync(fallbackPath, 'utf8').replace(/^\uFEFF/, ''));
        fallback.meta = fallback.meta || {};
        fallback.meta.warning = 'Data served from local master: ' + error.message;
        return res.status(200).json(fallback);
      }
    } catch (e2) {}

    return res.status(500).json({
      error: 'Gagal memuat data TCO Google Spreadsheet',
      details: error.message
    });
  }
};
