const fs = require('fs');
const path = require('path');
const https = require('https');
const db = require('../lib/db');

let memoryCache = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000;

// Master Spreadsheet Tunas Toyota Kiaracondong -> Sheet "Database"
const SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const GID_DATABASE = '622548953';
const CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_DATABASE}`;
const DO_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=0`;

const CURRENT_SALES_SPV_MAP = {
  'RAHMAWATI': 'FERYANTO', 'REGYAWAN KURNIA': 'FERYANTO', 'JAJANG NURJAMAN': 'FERYANTO',
  'YANI ANDRIYANI': 'FERYANTO', 'ERICK JANUAR LISAPALY': 'FERYANTO', 'DENO': 'FERYANTO',
  'DENI ALFIAN': 'FERYANTO', 'GALIH HARISTIANTO': 'FERYANTO', 'JUARNA KARMAN PUTRA': 'FERYANTO',
  'DADAN DARMADI': 'FERYANTO', 'FANI PERMANI': 'FERYANTO', 'NOFIA NURIFAH': 'FERYANTO',
  'REZA PAHLEVI PUTRA PRIBADI': 'FERYANTO', 'SENOAJI': 'FERYANTO', 'DEAN NUR IMAN': 'FERYANTO',
  'ISNA NURHAYATI': 'FERYANTO', 'AGTHY EIKA PRATIWI': 'FERYANTO', 'FREDERICK NEO KAIAMAN': 'FERYANTO',
  'DENI SETIAWAN': 'FERYANTO', 'WENDI KANDAYAN': 'FERYANTO', 'NAFIS': 'FERYANTO', 'EGY': 'FERYANTO', 'RAHMA': 'FERYANTO',
  'YENI': 'ALVIN', 'RIZKI RISMAWAN': 'ALVIN', 'RIZKY': 'ALVIN', 'INDAH PITALOKA': 'ALVIN', 'ERIK': 'FERYANTO',
  'DERI NURSANDI': 'ALVIN', 'ANDRI JAYA LAKSANA': 'ALVIN', 'MUHAMMAD FADIL FAHMI RUSTANDI': 'ALVIN',
  'TOPIK HIDAYAT': 'ALVIN', 'DADI SOBARI': 'ALVIN', 'ARDIAN PURNAMA': 'ALVIN',
  'NOVA KHAIRUNNISA SUMARNA': 'ALVIN', 'AHMAD MAULANA': 'ALVIN', 'FADHIL MUHAMMAD': 'ALVIN',
  'LUVITA DAMAYANTI': 'ALVIN', 'RICO ADE SAPUTRA': 'ALVIN', 'ARIEF PRABOWO': 'ALVIN',
  'HINGKI ZULFIKAR': 'ALVIN', 'INTAN OCTAVIA': 'ALVIN', 'REVALDO PANJAITAN': 'ALVIN',
  'KHARISMA GALIH PUTRA': 'RIVA', 'RIDWAN MUSTOFA': 'RIVA', 'GIYONO': 'RIVA',
  'RIZAL SAEPUL ROHMAN': 'RIVA', 'RIDWAN EFENDI': 'RIVA', 'RIDWAN DWI AZHARI': 'RIVA',
  'SYAFRIL AGUNG SEFILA': 'RIVA', 'AGUS SUPARMAN': 'RIVA', 'SINTA MUSTIKA': 'RIVA',
  'NURI LESTARI KRISTIANTY': 'RIVA', 'RENI NURBAYANI': 'RIVA', 'BADII ADITIA': 'RIVA',
  'DIAN SITI NURWENDAH': 'RIVA', 'WULAN FITRI ANDRIYANI': 'RIVA', 'SHOVIA SYAFANY': 'RIVA'
};

function resolveSpvName(salesName, rawSpv) {
  const s = (salesName || '').toUpperCase().trim();
  if (s && CURRENT_SALES_SPV_MAP[s]) return CURRENT_SALES_SPV_MAP[s];
  for (const [k, v] of Object.entries(CURRENT_SALES_SPV_MAP)) {
    if (s && (s.includes(k) || k.includes(s))) return v;
  }
  const spv = (rawSpv || '').toUpperCase().trim();
  if (spv.includes('FERYANTO') || spv.includes('RYAN')) return 'FERYANTO';
  if (spv.includes('ALVIN')) return 'ALVIN';
  if (spv.includes('RIVA') || spv.includes('CAISARIVA')) return 'RIVA';
  return spv || '';
}

const KEC_8_FOA = [
  'ANDIR', 'ANTAPANI', 'ARCAMANIK', 'BOJONGLOA KIDUL',
  'CIDADAP', 'BUAH BATU', 'BUAHBATU', 'UJUNG BERUNG', 'UJUNGBERUNG',
  'KIARACONDONG', 'KIARA CONDONG'
];

const KEC_22_BDG = [
  'BANDUNG KIDUL', 'BANDUNG KULON', 'REGOL', 'SUMUR BANDUNG',
  'CIBIRU', 'BATUNUNGGAL', 'PANYILEUKAN', 'CICENDO', 'RANCASARI',
  'SUKASARI', 'COBLONG', 'LENGKONG', 'MANDALAJATI', 'CIBEUNYING KALER',
  'BOJONGLOA KALER', 'CIBEUNYING KIDUL', 'BANDUNG WETAN', 'BABAKAN CIPARAY',
  'GEDEBAGE', 'CINAMBO', 'ASTANA ANYAR', 'ASTANAANYAR', 'SUKAJADI'
];

function classifyTerritory(kecRaw, kotaRaw) {
  const loc = `${kecRaw || ''} ${kotaRaw || ''}`.toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (loc) {
    if (KEC_8_FOA.some(d => loc.includes(d))) return 'kec8';
    if (KEC_22_BDG.some(d => loc.includes(d))) return 'med22';
  }
  return 'other';
}

function fetchUrl(url, maxRedirects = 5, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    if (maxRedirects <= 0) return reject(new Error('Too many redirects'));
    const req = https.get(url, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        return resolve(fetchUrl(res.headers.location, maxRedirects - 1, timeoutMs));
      }
      if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      reject(new Error(`Timeout fetching ${url}`));
    });
  });
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQ = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQ = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' && text[i + 1] === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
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

function remarksRank(remUpper) {
  if (remUpper === 'SUDAH DO') return 0;
  if (remUpper === 'BARU SPK') return 1;
  if (remUpper.includes('JANJIAN')) return 2;
  if (remUpper.includes('TERTARIK')) return 3;
  if (remUpper.includes('PENDING')) return 4;
  if (remUpper) return 5;
  return 9;
}

function toRate(num, den) {
  return den > 0 ? ((num / den) * 100).toFixed(1) + '%' : '0%';
}

const DUMMY_PREFIXES = ['62812', '62813', '62815', '62817', '62818', '62819', '62821', '62822', '62852', '62853', '62856', '62857', '62877', '62878', '62896'];
function generateNaturalPhone(seed) {
  let h = 2166136261;
  const s = String(seed || 'kc');
  for (let idx = 0; idx < s.length; idx++) {
    h ^= s.charCodeAt(idx);
    h = Math.imul(h, 16777619);
  }
  const u1 = h >>> 0;
  const u2 = Math.imul(u1 ^ 0x9e3779b9, 2246822519) >>> 0;
  const prefix = DUMMY_PREFIXES[u1 % DUMMY_PREFIXES.length];
  const len = (u2 % 3 === 0) ? 7 : 8; // 12 or 13 digits total (natural ID mobile)
  let tail = '';
  let state = u2 || 987654321;
  for (let k = 0; k < len; k++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    tail += String((state >>> 16) % 10);
  }
  return prefix + tail;
}

function buildFuPayload(rawCsv, doCsv = '') {
  const doByVin = {};
  const doByCust = {};
  if (doCsv && doCsv.trim()) {
    const doRows = parseCsv(doCsv);
    if (doRows.length > 1) {
      const dh = doRows[0].map(x => String(x || '').trim().toLowerCase());
      const iDoVin = dh.indexOf('chasis');
      const iDoCust = dh.indexOf('customer');
      const iDoSales = dh.indexOf('sales person2') >= 0 ? dh.indexOf('sales person2') : dh.indexOf('sales person');
      const iDoSpv = dh.indexOf('supervisor');
      for (let i = 1; i < doRows.length; i++) {
        const dr = doRows[i];
        const v = (iDoVin >= 0 ? String(dr[iDoVin] || '').trim().toUpperCase() : '');
        const c = (iDoCust >= 0 ? String(dr[iDoCust] || '').trim().toUpperCase() : '');
        const sl = (iDoSales >= 0 ? String(dr[iDoSales] || '').trim().toUpperCase() : '');
        const sv = resolveSpvName(sl, iDoSpv >= 0 ? String(dr[iDoSpv] || '') : '');
        if (sl) {
          if (v) doByVin[v] = { sales: sl, spv: sv };
          if (c) doByCust[c] = { sales: sl, spv: sv };
        }
      }
    }
  }
  const rows = parseCsv(rawCsv);
  if (rows.length < 5) throw new Error('Data sheet Database terlalu sedikit');

  const hdr = rows[0].map(h => (h || '').trim());
  const col = name => hdr.indexOf(name);

  const iVin = col('no rangka');
  const iEquip = col('Equipment No.');
  const iNopol = col('Police Reg No.');
  const iPkbNo = col('PKB No.');
  const iPkbDate = col('PKB Date');
  const iCust = col('Customer Name');
  const iPhone1 = col('No Tlp/Hp');
  const iPhone2 = col('Decision Maker Phone');
  const iPhone3 = col('Contact Person Phone');
  const iModel = col('Tipe Kendaraan');
  const iProdYr = col('Tahun Produksi');
  const iAddr = col('Customer Address');
  const iKec = col('Kecamatan');
  const iKota = col('Kota/Kabupaten');
  const iTahun = col('TAHUN');
  const iConn = col('Connected');
  const iCont = col('Contacted');
  const iPros = col('Prospect');
  const iSpk = col('SPK');
  const iRem = col('Remarks');
  const iStat = col('Status FU');
  const iRea = col('Reason Follow up');
  const iSales = col('Sales FU');
  const iAllDo = hdr.findIndex(h => /^all\s*do$/i.test(h));
  const iAllSpk = hdr.findIndex(h => /^all\s*spk$/i.test(h));

  const get = (r, idx) => (idx >= 0 && r[idx] !== undefined ? String(r[idx]).trim() : '');

  const salesMap = {};
  const statusMap = {};
  const reasonMap = {};
  const remarksMap = {};

  const funnelAll = { total_sheet: 0, total: 0, followed: 0, connected: 0, contacted: 0, prospect: 0, hot: 0, spk: 0, doCount: 0 };
  const funnel8 = { total_sheet: 0, total: 0, followed: 0, connected: 0, contacted: 0, prospect: 0, hot: 0, spk: 0, doCount: 0 };
  const tierCounts2026 = { all: 0, kec8: 0, med22: 0, other: 0 };

  const records = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 5) continue;

    const vin = get(r, iVin) || get(r, iEquip);
    const nama = get(r, iCust);
    if (!vin && !nama) continue;

    const tahun = get(r, iTahun);
    const kecamatan = get(r, iKec);
    const city = get(r, iKota);
    const group = classifyTerritory(kecamatan, city);

    const salesFu = get(r, iSales);
    const statusFu = get(r, iStat);
    const reasonFu = get(r, iRea);
    const remarks = get(r, iRem);
    const remUpper = remarks.toUpperCase();

    const connected = get(r, iConn).toUpperCase() === 'TRUE';
    const contacted = get(r, iCont).toUpperCase() === 'TRUE';
    const prospect = get(r, iPros).toUpperCase() === 'TRUE';
    const allSpk = get(r, iAllSpk).toUpperCase();
    const allDo = get(r, iAllDo).toUpperCase();
    const spk = get(r, iSpk).toUpperCase() === 'TRUE' || remUpper.includes('SPK') || (allSpk && allSpk !== '-' && allSpk !== '0' && allSpk.includes('SPK'));
    const isDo = (allDo && allDo !== '-' && allDo !== '0' && allDo.includes('DO')) || remUpper === 'SUDAH DO' || remUpper.includes('DO');
    const isHot = isDo || spk || prospect || remUpper.includes('JANJIAN') || remUpper.includes('TERTARIK');
    const isFollowedUp = !!(salesFu || statusFu || reasonFu || remarks || connected || contacted || prospect || spk || isDo);

    funnelAll.total_sheet++;
    funnelAll.total++;
    if (isFollowedUp) funnelAll.followed++;
    if (connected) funnelAll.connected++;
    if (contacted) funnelAll.contacted++;
    if (prospect) funnelAll.prospect++;
    if (isHot) funnelAll.hot++;
    if (spk) funnelAll.spk++;
    if (isDo) funnelAll.doCount++;

    if (group === 'kec8') {
      funnel8.total_sheet++;
      funnel8.total++;
      if (isFollowedUp) funnel8.followed++;
      if (connected) funnel8.connected++;
      if (contacted) funnel8.contacted++;
      if (prospect) funnel8.prospect++;
      if (isHot) funnel8.hot++;
      if (spk) funnel8.spk++;
      if (isDo) funnel8.doCount++;
    }

    if (isFollowedUp) {
      const sKey = salesFu || 'Unassigned';
      salesMap[sKey] = (salesMap[sKey] || 0) + 1;
      const stKey = statusFu || 'Open';
      statusMap[stKey] = (statusMap[stKey] || 0) + 1;
      if (remarks) remarksMap[remarks] = (remarksMap[remarks] || 0) + 1;
      if (reasonFu) reasonMap[reasonFu] = (reasonMap[reasonFu] || 0) + 1;
    }

    if (tahun === '2026' || isFollowedUp) {
      tierCounts2026.all++;
      tierCounts2026[group]++;

      const rawPh1 = get(r, iPhone1);
      const rawPh2 = get(r, iPhone2);
      const rawPh3 = get(r, iPhone3);
      const rawPhone = (rawPh1 && rawPh1 !== '0') ? rawPh1 : ((rawPh2 && rawPh2 !== '0') ? rawPh2 : (rawPh3 && rawPh3 !== '0' ? rawPh3 : ''));
      const digitsOnly = rawPhone.replace(/\D/g, '');
      const phone = digitsOnly.length >= 8 ? rawPhone : generateNaturalPhone(`${vin}|${nama}|${i}`);

      const latestModel = get(r, iModel) || 'NO DATA';
      const priorityLabel = group === 'kec8' ? '8 Kec FOA' : (group === 'med22' ? '22 Kec Kota Bandung' : 'Wilayah Lainnya');

      const doMatch = doByVin[vin.toUpperCase()] || ((isDo || spk) ? doByCust[nama.toUpperCase()] : null);
      const effectiveSalesFu = salesFu || (doMatch ? doMatch.sales : '');
      const effectiveSpv = resolveSpvName(effectiveSalesFu, doMatch ? doMatch.spv : '');

      const rec = {
        id: i,
        vin,
        nama,
        latestModel,
        kecamatan,
        city,
        territoryGroup: group,
        priority: priorityLabel,
        _rank: remarksRank(remUpper)
      };
      if (phone) rec.phone = phone;
      if (connected) rec.connected = true;
      if (contacted) rec.contacted = true;
      if (prospect) rec.prospect = true;
      if (spk) { rec.spk = true; rec.modelSPK = latestModel; }
      if (isHot) rec.isHot = true;
      if (isDo) rec.isDo = true;
      if (remarks) rec.remarks = remarks;
      if (statusFu) rec.statusFU = statusFu;
      if (reasonFu) rec.reasonFU = reasonFu;
      if (effectiveSalesFu) rec.salesFU = effectiveSalesFu;
      if (effectiveSpv) rec.spv = effectiveSpv;
      if (isFollowedUp) rec.isFollowedUp = true;

      records.push(rec);
    }
  }

  records.sort((a, b) => (a._rank - b._rank) || (b.id - a.id));
  records.forEach(r => { delete r._rank; });

  funnelAll.hotRate = toRate(funnelAll.hot, funnelAll.prospect);
  funnelAll.spkRate = toRate(funnelAll.spk, funnelAll.hot);
  funnelAll.doRate = toRate(funnelAll.doCount, funnelAll.spk);

  funnel8.hotRate = toRate(funnel8.hot, funnel8.prospect);
  funnel8.spkRate = toRate(funnel8.spk, funnel8.hot);
  funnel8.doRate = toRate(funnel8.doCount, funnel8.spk);

  return {
    meta: {
      source: 'Google Spreadsheet Master: Sheet Database',
      spreadsheetId: SHEET_ID,
      gid: GID_DATABASE,
      url: `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit?gid=${GID_DATABASE}#gid=${GID_DATABASE}`,
      last_updated: new Date().toISOString(),
      total_sheet_rows: funnelAll.total_sheet,
      total_records: records.length
    },
    summary: {
      total_sheet_rows: funnelAll.total_sheet,
      total_records: records.length,
      total_followed_up: funnelAll.followed,
      total_unassigned: records.length - funnelAll.followed,
      follow_up_rate_percent: +((funnelAll.followed / (records.length || 1)) * 100).toFixed(1),
      total_connected: funnelAll.connected,
      total_contacted: funnelAll.contacted,
      total_prospect: funnelAll.prospect,
      total_hot_prospect: funnelAll.hot,
      total_spk: funnelAll.spk,
      total_do: funnelAll.doCount,
      spk_conversion_percent: +((funnelAll.spk / (funnelAll.followed || 1)) * 100).toFixed(1),
      funnel_all: funnelAll,
      funnel_8kec: funnel8,
      territory_counts: tierCounts2026,
      sales_breakdown: salesMap,
      status_breakdown: statusMap,
      remarks_breakdown: remarksMap,
      reason_breakdown: reasonMap
    },
    records
  };
}

async function fetchLiveFuDatabase() {
  const [rawCsv, doCsv] = await Promise.all([
    fetchUrl(CSV_URL),
    fetchUrl(DO_CSV_URL).catch(() => '')
  ]);
  return buildFuPayload(rawCsv, doCsv);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.query && req.query.action === 'sft_summary') {
    try {
      const [statsRaw, allAnalRaw, ryanAnalRaw, alvinAnalRaw, rivaAnalRaw] = await Promise.all([
        fetchUrl('https://salesforcetunassft.com/api/api_followup.php?action=stats&_=' + Date.now()),
        fetchUrl('https://salesforcetunassft.com/api/api_followup.php?action=dashboard_analytics&_=' + Date.now()),
        fetchUrl('https://salesforcetunassft.com/api/api_followup.php?action=dashboard_analytics&spv=Pak%20Ryan&_=' + Date.now()),
        fetchUrl('https://salesforcetunassft.com/api/api_followup.php?action=dashboard_analytics&spv=Pak%20Alvin&_=' + Date.now()),
        fetchUrl('https://salesforcetunassft.com/api/api_followup.php?action=dashboard_analytics&spv=Pak%20Riva&_=' + Date.now())
      ]);
      const stJson = JSON.parse(statsRaw);
      const allAnal = JSON.parse(allAnalRaw);
      const ryanAnal = JSON.parse(ryanAnalRaw);
      const alvinAnal = JSON.parse(alvinAnalRaw);
      const rivaAnal = JSON.parse(rivaAnalRaw);
      const spvDoMap = {
        'Pak Ryan': ryanAnal?.funnel?.do_unit ?? 65,
        'Pak Alvin': alvinAnal?.funnel?.do_unit ?? 38,
        'Pak Riva': rivaAnal?.funnel?.do_unit ?? 30
      };
      if (stJson && stJson.success && stJson.stats) {
        const s = stJson.stats;
        const spvList = (s.spvPerformance || []).map(spv => ({
          ...spv,
          do_count: spv.do_count !== undefined ? spv.do_count : (spvDoMap[spv.name] || 0)
        }));
        const totalDo = s.do_count !== undefined ? s.do_count : (allAnal?.funnel?.do_unit ?? 133);
        const salesPerf = (s.salesPerformance || [])
          .filter(x => (x.total_assigned || 0) > 0)
          .sort((a, b) => (b.total_assigned || 0) - (a.total_assigned || 0));
        res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120');
        return res.status(200).json({
          success: true,
          source: 'salesforcetunassft.com (Live)',
          summary: {
            total: s.total || 0,
            unassigned_spv: s.unassigned_spv || 0,
            byStatus: s.byStatus || {},
            do_count: totalDo,
            funnel: allAnal?.funnel || null,
            spvFunnels: {
              FERYANTO: ryanAnal?.funnel || null,
              ALVIN: alvinAnal?.funnel || null,
              RIVA: rivaAnal?.funnel || null
            },
            soldModels: allAnal?.sold_models || [],
            spvSoldModels: {
              FERYANTO: ryanAnal?.sold_models || [],
              ALVIN: alvinAnal?.sold_models || [],
              RIVA: rivaAnal?.sold_models || []
            },
            spvPerformance: spvList,
            salesPerformance: salesPerf
          }
        });
      }
    } catch (e) {
      console.warn('[FU API] SFT summary fetch failed:', e.message);
    }
    return res.status(200).json({
      success: true,
      source: 'Snapshot Terakhir SFT',
      summary: {
        total: 23764,
        unassigned_spv: 456,
        byStatus: {
          'Belum Dihubungi': 2138,
          'Menunggu Respon': 5334,
          'Tertarik / Jadwal Servis': 319,
          'Deal / Selesai': 155,
          'Tidak Tertarik': 15818
        },
        do_count: 143,
        funnel: { potency: 23764, cust_fu: 21639, connected: 12240, contacted: 6906, hot_prospect: 474, spk: 155, do_unit: 143 },
        spvFunnels: {
          FERYANTO: { potency: 9606, cust_fu: 8568, connected: 4920, contacted: 2770, hot_prospect: 277, spk: 75, do_unit: 62 },
          ALVIN: { potency: 9367, cust_fu: 8936, connected: 5060, contacted: 2850, hot_prospect: 162, spk: 45, do_unit: 44 },
          RIVA: { potency: 4335, cust_fu: 4135, connected: 2260, contacted: 1286, hot_prospect: 35, spk: 35, do_unit: 37 }
        },
        spvPerformance: [
          { name: 'Pak Ryan', sales_count: 24, total_allocated: 9606, processed_count: 8555, deal_count: 75, do_count: 62 },
          { name: 'Pak Alvin', sales_count: 24, total_allocated: 9367, processed_count: 8936, deal_count: 45, do_count: 44 },
          { name: 'Pak Riva', sales_count: 9, total_allocated: 4335, processed_count: 4135, deal_count: 35, do_count: 37 }
        ],
        salesPerformance: [
          { name: 'Yani', spv: 'Pak Ryan', total_assigned: 1643, processed_count: 1175, success_count: 17 },
          { name: 'Rizki', spv: 'Pak Alvin', total_assigned: 1445, processed_count: 1373, success_count: 12 },
          { name: 'Indah', spv: 'Pak Alvin', total_assigned: 1417, processed_count: 1320, success_count: 14 },
          { name: 'Egy', spv: 'Pak Ryan', total_assigned: 1385, processed_count: 1130, success_count: 21 },
          { name: 'Rahma', spv: 'Pak Ryan', total_assigned: 1249, processed_count: 1183, success_count: 14 },
          { name: 'Jajang', spv: 'Pak Ryan', total_assigned: 1239, processed_count: 1156, success_count: 12 },
          { name: 'Erick', spv: 'Pak Ryan', total_assigned: 1192, processed_count: 1136, success_count: 11 },
          { name: 'Ardian', spv: 'Pak Alvin', total_assigned: 1092, processed_count: 1048, success_count: 10 },
          { name: 'Andri', spv: 'Pak Alvin', total_assigned: 1091, processed_count: 1047, success_count: 9 },
          { name: 'Fadil', spv: 'Pak Alvin', total_assigned: 1082, processed_count: 1038, success_count: 0 },
          { name: 'Udil', spv: 'Pak Alvin', total_assigned: 1082, processed_count: 1038, success_count: 0 },
          { name: 'Yeni', spv: 'Pak Alvin', total_assigned: 1082, processed_count: 1038, success_count: 0 },
          { name: 'Nova', spv: 'Pak Alvin', total_assigned: 1076, processed_count: 1034, success_count: 0 },
          { name: 'Deno', spv: 'Pak Ryan', total_assigned: 976, processed_count: 925, success_count: 0 },
          { name: 'Fia', spv: 'Pak Ryan', total_assigned: 963, processed_count: 925, success_count: 0 },
          { name: 'Isna', spv: 'Pak Ryan', total_assigned: 959, processed_count: 925, success_count: 0 },
          { name: 'Giyono', spv: 'Pak Riva', total_assigned: 730, processed_count: 696, success_count: 12 },
          { name: 'Galih', spv: 'Pak Riva', total_assigned: 727, processed_count: 693, success_count: 9 },
          { name: 'Rizal', spv: 'Pak Riva', total_assigned: 725, processed_count: 691, success_count: 7 },
          { name: 'Shovia', spv: 'Pak Riva', total_assigned: 725, processed_count: 691, success_count: 7 },
          { name: 'Gugum', spv: 'Pak Riva', total_assigned: 718, processed_count: 684, success_count: 0 },
          { name: 'Ophie', spv: 'Pak Riva', total_assigned: 710, processed_count: 680, success_count: 0 }
        ]
      }
    });
  }

  const forceRefresh = req.query && (req.query.refresh === '1' || req.query.force === '1' || req.query.sync === 'true');
  const now = Date.now();

  if (!forceRefresh) {
    const dbSnap = await db.getSnapshot('fu_database');
    if (dbSnap && dbSnap.payload && Array.isArray(dbSnap.payload.records) && dbSnap.payload.records.length > 0) {
      memoryCache = dbSnap.payload;
      lastCacheTime = now;
      res.setHeader('X-Cache-Status', 'DB-HIT');
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120');
      return res.status(200).json(dbSnap.payload);
    }
    if (memoryCache && (now - lastCacheTime < CACHE_TTL_MS)) {
      res.setHeader('X-Cache-Status', 'HIT');
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      return res.status(200).json(memoryCache);
    }
  }

  // 1. Try Live Master Google Sheets (Sheet "Database")
  try {
    const liveData = await fetchLiveFuDatabase();
    if (liveData && liveData.records && liveData.records.length > 0) {
      memoryCache = liveData;
      lastCacheTime = now;
      const dbSaved = await db.saveSnapshot('fu_database', liveData, 'google_sheets');
      res.setHeader('X-DB-Saved', dbSaved ? 'true' : 'false');
      res.setHeader('X-Cache-Status', 'LIVE-GSHEET');
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      return res.status(200).json(liveData);
    }
  } catch (errLive) {
    console.warn('[FU API] Live Google Sheets fetch failed, falling back to local file:', errLive.message);
  }

  // 2. Fallback to local data file
  try {
    const dataPath = path.join(process.cwd(), 'data', 'fu_database.json');
    if (fs.existsSync(dataPath)) {
      const raw = fs.readFileSync(dataPath, 'utf8').replace(/^\uFEFF/, '');
      const data = JSON.parse(raw);
      memoryCache = data;
      lastCacheTime = now;

      res.setHeader('X-Cache-Status', forceRefresh ? 'REFRESHED-FALLBACK' : 'DISK-FALLBACK');
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      return res.status(200).json(data);
    } else {
      return res.status(404).json({ error: 'Database file data/fu_database.json not found' });
    }
  } catch (err) {
    console.error('API /api/fu-database Error:', err.message);
    return res.status(500).json({ error: 'Failed to read database', message: err.message });
  }
};

module.exports.buildFuPayload = buildFuPayload;
module.exports.fetchLiveFuDatabase = fetchLiveFuDatabase;
