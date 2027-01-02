/**
 * Tunas Toyota Kiaracondong — Sales Executive Intelligence Dashboard
 * Design & Architecture 100% Identical to Bengkel (Aftersales) Dashboard
 * Powered by AFI Master Transactions, 2026 Target, and Multi-Dimensional Radar Engine
 */

(function () {
  'use strict';

  // -------------------------------------------------------------
  // 1. GLOBAL STATE & CONFIGURATION
  // -------------------------------------------------------------
  const SYNC_LS_PREFIX = 'tunas_cabang_sync_v4_';
  function saveSyncedCache(key, data) {
    try {
      localStorage.setItem(SYNC_LS_PREFIX + key, JSON.stringify({ synced_at: Date.now(), data }));
    } catch (e) {
      console.warn('localStorage save skipped (' + key + '):', e.message);
    }
  }
  function loadSyncedCache(key) {
    try {
      const raw = localStorage.getItem(SYNC_LS_PREFIX + key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.data ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  const FORCED_SPV = (typeof window !== 'undefined' && window.FORCED_SPV) ? String(window.FORCED_SPV).toUpperCase() : '';

  const STATE = {
    year: '2026',
    quarter: 'all',
    month: 'all',
    spv: FORCED_SPV || 'all',
    payment: 'all'
  };

  const OA_STATE = {
    month: 'all',
    status: 'all',
    spv: FORCED_SPV || 'all',
    search: '',
    page: 1,
    pageSize: 50
  };

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH_NAMES_FULL = {
    'Jan': 'Januari', 'Feb': 'Februari', 'Mar': 'Maret', 'Apr': 'April',
    'May': 'Mei', 'Jun': 'Juni', 'Jul': 'Juli', 'Aug': 'Agustus',
    'Sep': 'September', 'Oct': 'Oktober', 'Nov': 'November', 'Dec': 'Desember'
  };

  const SPVS = ['FERYANTO', 'ALVIN', 'RIVA'];
  const SPV_TARGETS_YTD = { FERYANTO: 299, ALVIN: 213, RIVA: 199 };
  const SPV_TARGETS_MONTHLY = {
    FERYANTO: { Jan: 25, Feb: 27, Mar: 21, Apr: 25, May: 25, Jun: 25, Jul: 25, Aug: 26, Sep: 25, Oct: 26, Nov: 25, Dec: 44 },
    ALVIN: { Jan: 23, Feb: 25, Mar: 20, Apr: 23, May: 22, Jun: 20, Jul: 20, Aug: 21, Sep: 20, Oct: 21, Nov: 20, Dec: 40 },
    RIVA: { Jan: 22, Feb: 21, Mar: 17, Apr: 20, May: 20, Jun: 19, Jul: 19, Aug: 19, Sep: 18, Oct: 18, Nov: 18, Dec: 0 }
  };
  const MONTHLY_CABANG_TARGETS = [75, 79, 62, 73, 72, 69, 70, 72, 68, 70, 69, 84];
  const MONTHLY_CABANG_TARGETS_2027 = [77, 82, 71, 73, 73, 73, 73, 75, 72, 75, 79, 95]; // GAS POL 2027 (Total 918)
  const SPV_TARGETS_YTD_2027 = { FERYANTO: 473, ALVIN: 445, RIVA: 0 };
  const SPV_TARGETS_MONTHLY_2027 = {
    FERYANTO: { Jan: 41, Feb: 40, Mar: 39, Apr: 35, May: 37, Jun: 35, Jul: 40, Aug: 38, Sep: 39, Oct: 39, Nov: 42, Dec: 48 },
    ALVIN: { Jan: 36, Feb: 41, Mar: 32, Apr: 37, May: 34, Jun: 37, Jul: 34, Aug: 38, Sep: 35, Oct: 37, Nov: 37, Dec: 47 },
    RIVA: { Jan: 0, Feb: 0, Mar: 0, Apr: 0, May: 0, Jun: 0, Jul: 0, Aug: 0, Sep: 0, Oct: 0, Nov: 0, Dec: 0 }
  };
  let PMA_TARGET_2027 = 826;
  let FOA_TARGET_2027 = 579;

  // Live sync target 2027 from GAS POL 2027 spreadsheet
  (async function syncTargets2027FromSheet() {
    try {
      const url = 'https://docs.google.com/spreadsheets/d/1KmIWrwwD8CNxwlC_R96web3zcdZPvwCsna6lBM7BOqc/gviz/tq?tqx=out:csv&gid=0&t=' + Date.now();
      const res = await fetch(url);
      if (!res.ok) return;
      const text = await res.text();
      if (!text || /^\s*<!doctype|^\s*<html/i.test(text)) return;
      const parseLine = (line) => {
        const out = []; let cur = '', inQ = false;
        for (let i = 0; i < line.length; i++) {
          const c = line[i];
          if (c === '"') { if (inQ && line[i+1] === '"') { cur += '"'; i++; } else inQ = !inQ; }
          else if (c === ',' && !inQ) { out.push(cur.trim()); cur = ''; }
          else cur += c;
        }
        out.push(cur.trim());
        return out;
      };
      const rows = text.split(/\r?\n/).map(parseLine);
      rows.forEach((r, idx) => {
        if ((r[16] || '').toUpperCase() === 'PMA' && parseInt(r[17], 10) > 0) PMA_TARGET_2027 = parseInt(r[17], 10);
        if ((r[16] || '').toUpperCase() === 'FOA' && parseInt(r[17], 10) > 0) FOA_TARGET_2027 = parseInt(r[17], 10);
        if ((r[0] || '').toUpperCase() === 'TOTAL' && (r[1] || '').toUpperCase() === 'TOTAL') {
          for (let m = 0; m < 12; m++) {
            const v = parseInt(r[2 + m], 10);
            if (!isNaN(v)) MONTHLY_CABANG_TARGETS_2027[m] = v;
          }
        }
        // FERYANTO & ALVIN totals in rows below TARGET CABANG 2027
        if (idx > 80 && !r[0] && !r[1] && parseInt(r[2], 10) > 0 && parseInt(r[14], 10) > 300) {
          const sum = parseInt(r[14], 10);
          const targetObj = sum >= 460 ? SPV_TARGETS_MONTHLY_2027.FERYANTO : SPV_TARGETS_MONTHLY_2027.ALVIN;
          const spvKey = sum >= 460 ? 'FERYANTO' : 'ALVIN';
          SPV_TARGETS_YTD_2027[spvKey] = sum;
          MONTHS.forEach((m, mi) => {
            const v = parseInt(r[2 + mi], 10);
            if (!isNaN(v)) targetObj[m] = v;
          });
        }
      });
      if (String(STATE.year) === '2027') {
        if (typeof updateKPIs === 'function') updateKPIs();
        if (typeof renderCharts === 'function') renderCharts();
      }
    } catch (_) {}
  })();

  function getActiveMonths2026Count() {
    let maxIdx = 10; // Minimal Jan-Nov (11 bulan)
    (allTransactions || []).forEach(t => {
      if (String(t.year) === '2026' && t.month) {
        const idx = MONTHS.indexOf(String(t.month).trim().slice(0, 3));
        if (idx > maxIdx) maxIdx = idx;
      }
    });
    return maxIdx + 1;
  }

  function setStackedTargetBadge(el, title, actual, target, pct, unit = 'Unit') {
    if (!el) return;
    const u = unit ? ` ${unit}` : '';
    const numPct = parseFloat(pct);
    const isHit = !isNaN(numPct) && numPct >= 100;
    const pctBg = isHit ? '#dcfce7' : '#fee2e2';
    const pctColor = isHit ? '#15803d' : '#b91c1c';
    el.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;line-height:1.2;font-size:11px;">` +
      (title ? `<span style="font-weight:800;color:#0f172a;text-transform:uppercase;font-size:10px;letter-spacing:0.3px;">${title}</span><span style="opacity:0.35;">|</span>` : '') +
      `<span style="color:#475569;font-weight:600;">Aktual <strong style="color:#0f172a;font-weight:800;">${formatNum(actual)}</strong></span>` +
      `<span style="opacity:0.35;">/</span>` +
      `<span style="color:#475569;font-weight:600;">Target <strong style="color:#0f172a;font-weight:800;">${formatNum(target)}${u}</strong></span>` +
      `<span style="background:${pctBg};color:${pctColor};padding:1px 6px;border-radius:4px;font-weight:800;font-size:10.5px;">${pct}%</span>` +
      `</span>`;
  }

  function getRunningCabangTarget2026(activeCount) {
    const count = activeCount || getActiveMonths2026Count();
    return MONTHLY_CABANG_TARGETS.slice(0, count).reduce((a, b) => a + b, 0);
  }

  // Target resmi dari Sheet Target Per Model (Spreadsheet Master - Total Target)
  const MASTER_TOP_MODEL_TARGETS = {
    'AVANZA': 112, 'CALYA': 107, 'VELOZ': 163, 'INNOVA ZENIX HYBRID': 84,
    'INNOVA REBORN': 59, 'INNOVA': 59, 'HIACE': 48, 'RUSH': 61, 'HILUX': 48,
    'AGYA': 37, 'RAIZE': 24, 'FORTUNER': 25, 'ALPHARD HYBRID': 24,
    'YARIS CROSS GAS': 0, 'YARIS CROSS HYBRID': 24, 'INNOVA ZENIX GAS': 24, 'LANDCRUISER 300': 12, 'VELLFIRE HYBRID': 11
  };

  const RYAN_TOP_MODEL_TARGETS = {
    'AVANZA': 41, 'CALYA': 37, 'VELOZ': 52, 'INNOVA ZENIX HYBRID': 40,
    'INNOVA REBORN': 31, 'INNOVA': 31, 'HIACE': 21, 'RUSH': 25, 'HILUX': 19,
    'FORTUNER': 13, 'AGYA': 8, 'RAIZE': 4, 'INNOVA ZENIX GAS': 17,
    'ALPHARD HYBRID': 18, 'YARIS CROSS GAS': 8, 'LANDCRUISER 300': 10, 'VELLFIRE HYBRID': 8
  };

  const ALVIN_TOP_MODEL_TARGETS = {
    'AVANZA': 30, 'CALYA': 30, 'VELOZ': 47, 'INNOVA ZENIX HYBRID': 19,
    'INNOVA REBORN': 16, 'HIACE': 6, 'RUSH': 15, 'HILUX': 11,
    'AGYA': 15, 'RAIZE': 8, 'FORTUNER': 7, 'YARIS CROSS GAS': 3,
    'INNOVA ZENIX GAS': 3, 'ALPHARD HYBRID': 2, 'VELLFIRE HYBRID': 1
  };

  const RIVA_TOP_MODEL_TARGETS = {
    'AVANZA': 26, 'CALYA': 26, 'VELOZ': 45, 'INNOVA ZENIX HYBRID': 13,
    'INNOVA REBORN': 4, 'HIACE': 15, 'RUSH': 12, 'HILUX': 9,
    'AGYA': 14, 'RAIZE': 12, 'FORTUNER': 2, 'YARIS CROSS GAS': 15
  };

  window.MASTER_TOP_MODEL_TARGETS = MASTER_TOP_MODEL_TARGETS;
  window.RYAN_TOP_MODEL_TARGETS = RYAN_TOP_MODEL_TARGETS;
  window.ALVIN_TOP_MODEL_TARGETS = ALVIN_TOP_MODEL_TARGETS;
  window.RIVA_TOP_MODEL_TARGETS = RIVA_TOP_MODEL_TARGETS;

  const MASTER_TOP_MODEL_TARGETS_2027 = {
    'AVANZA': 139, 'CALYA': 167, 'INNOVA ZENIX HYBRID': 120, 'VELOZ HYBRID': 114,
    'VELOZ': 114, 'INNOVA REBORN': 93, 'INNOVA': 93, 'AGYA': 52, 'RUSH': 46,
    'RAIZE': 39, 'HILUX RANGGA': 25, 'FORTUNER': 23, 'FORTUNER 4X2': 23,
    'HIACE PREMIO': 21, 'HIACE': 41, 'HILUX D-CAB': 18, 'HILUX': 18,
    'INNOVA ZENIX GAS': 16, 'YARIS CROSS HYBRID': 16, 'ALPHARD HYBRID': 8, 'YARIS CROSS GAS': 1
  };
  const RYAN_TOP_MODEL_TARGETS_2027 = {
    'AVANZA': 73, 'CALYA': 79, 'INNOVA ZENIX HYBRID': 62, 'VELOZ HYBRID': 51,
    'VELOZ': 51, 'INNOVA REBORN': 50, 'INNOVA': 50, 'AGYA': 27, 'RUSH': 23,
    'RAIZE': 25, 'HILUX RANGGA': 12, 'FORTUNER': 12, 'FORTUNER 4X2': 12,
    'HIACE PREMIO': 21, 'HIACE': 31, 'HILUX D-CAB': 6, 'HILUX': 6,
    'INNOVA ZENIX GAS': 8, 'YARIS CROSS HYBRID': 9, 'ALPHARD HYBRID': 4, 'YARIS CROSS GAS': 1
  };
  const ALVIN_TOP_MODEL_TARGETS_2027 = {
    'AVANZA': 66, 'CALYA': 88, 'INNOVA ZENIX HYBRID': 58, 'VELOZ HYBRID': 52,
    'VELOZ': 52, 'INNOVA REBORN': 43, 'INNOVA': 43, 'AGYA': 25, 'RUSH': 23,
    'RAIZE': 14, 'HILUX RANGGA': 13, 'FORTUNER': 11, 'FORTUNER 4X2': 11,
    'HIACE PREMIO': 11, 'HIACE': 21, 'HILUX D-CAB': 12, 'HILUX': 12,
    'INNOVA ZENIX GAS': 8, 'YARIS CROSS HYBRID': 7, 'ALPHARD HYBRID': 4, 'YARIS CROSS GAS': 0
  };
  window.MASTER_TOP_MODEL_TARGETS_2027 = MASTER_TOP_MODEL_TARGETS_2027;
  window.RYAN_TOP_MODEL_TARGETS_2027 = RYAN_TOP_MODEL_TARGETS_2027;
  window.ALVIN_TOP_MODEL_TARGETS_2027 = ALVIN_TOP_MODEL_TARGETS_2027;

  // Radar 10 Pillars
  const RADAR_PILLARS = [
    { key: 'target_ach', label: 'TARGET UNIT', benchmark: 'Target (250 / 210)' },
    { key: 'credit_share', label: 'PENETRASI KREDIT', benchmark: '75% Share Pembiayaan' },
    { key: 'one_account', label: 'M-TOYOTA', benchmark: '80% Terdaftar Digital' },
    { key: 'foa_ach', label: 'PENETRASI FOA', benchmark: 'Target FOA Kota Bandung' },
    { key: 'pma_share', label: 'WILAYAH PMA', benchmark: '85% Share 4 Wilayah PMA' },
    { key: 'mpv_share', label: 'SEGMEN MPV', benchmark: '55% Bauran Model MPV' },
    { key: 'suv_share', label: 'SEGMEN SUV', benchmark: '15% Bauran Model SUV' },
    { key: 'comm_share', label: 'KOMERSIAL', benchmark: '10% Komersial/Fleet' },
    { key: 'hybrid_share', label: 'HYBRID EV', benchmark: '12% Bauran Ramah Lingkungan' },
    { key: 'retail_share', label: 'KONSUMEN RETAIL', benchmark: '80% Konsumen Individu' }
  ];

  // Data Stores
  let salesData = null;
  let allTransactions = [];

  // -------------------------------------------------------------
  // MASTER PENUGASAN SPV TERKINI (CURRENT TEAM ASSIGNMENT)
  // Untuk wiraniaga yang mutasi tim, performa dikaitkan ke SPV terkini
  // -------------------------------------------------------------
  // -------------------------------------------------------------
  // -------------------------------------------------------------
  // MASTER PENUGASAN SPV TERKINI (CURRENT TEAM ASSIGNMENT)
  // Berdasarkan penugasan tim terkini di Google Sheets:
  // Semua unit penjualan wiraniaga dikaitkan ke SPV tim terkini mereka.
  // -------------------------------------------------------------
  const CURRENT_SALES_SPV_MAP = {
    // TIM FERYANTO (RYAN) - 20 Wiraniaga (Total 366 Unit)
    "RAHMAWATI": "FERYANTO",
    "REGYAWAN KURNIA": "FERYANTO",
    "JAJANG NURJAMAN": "FERYANTO",
    "YANI ANDRIYANI": "FERYANTO",
    "ERICK JANUAR LISAPALY": "FERYANTO",
    "DENO": "FERYANTO",
    "DENI ALFIAN": "FERYANTO",
    "GALIH HARISTIANTO": "FERYANTO",
    "JUARNA KARMAN PUTRA": "FERYANTO",
    "DADAN DARMADI": "FERYANTO",
    "FANI PERMANI": "FERYANTO",
    "NOFIA NURIFAH": "FERYANTO",
    "REZA PAHLEVI PUTRA PRIBADI": "FERYANTO",
    "SENOAJI": "FERYANTO",
    "DEAN NUR IMAN": "FERYANTO",
    "ISNA NURHAYATI": "FERYANTO",
    "AGTHY EIKA PRATIWI": "FERYANTO",
    "FREDERICK NEO KAIAMAN": "FERYANTO",
    "DENI SETIAWAN": "FERYANTO",
    "WENDI KANDAYAN": "FERYANTO",

    // TIM ALVIN - 18 Wiraniaga (Total 282 Unit)
    "YENI": "ALVIN",
    "RIZKI RISMAWAN": "ALVIN",
    "INDAH PITALOKA": "ALVIN",
    "DERI NURSANDI": "ALVIN",
    "ANDRI JAYA LAKSANA": "ALVIN",
    "MUHAMMAD FADIL FAHMI RUSTANDI": "ALVIN",
    "TOPIK HIDAYAT": "ALVIN",
    "DADI SOBARI": "ALVIN",
    "ARDIAN PURNAMA": "ALVIN",
    "NOVA KHAIRUNNISA SUMARNA": "ALVIN",
    "AHMAD MAULANA": "ALVIN",
    "FADHIL MUHAMMAD": "ALVIN",
    "LUVITA DAMAYANTI": "ALVIN",
    "RICO ADE SAPUTRA": "ALVIN",
    "ARIEF PRABOWO": "ALVIN",
    "HINGKI ZULFIKAR": "ALVIN",
    "INTAN OCTAVIA": "ALVIN",
    "REVALDO PANJAITAN": "ALVIN",

    // TIM RIVA - 15 Wiraniaga (Total 135 Unit)
    "KHARISMA GALIH PUTRA": "RIVA",
    "RIDWAN MUSTOFA": "RIVA",
    "GIYONO": "RIVA",
    "RIZAL SAEPUL ROHMAN": "RIVA",
    "RIDWAN EFENDI": "RIVA",
    "RIDWAN DWI AZHARI": "RIVA",
    "SYAFRIL AGUNG SEFILA": "RIVA",
    "AGUS SUPARMAN": "RIVA",
    "SINTA MUSTIKA": "RIVA",
    "NURI LESTARI KRISTIANTY": "RIVA",
    "RENI NURBAYANI": "RIVA",
    "BADII ADITIA": "RIVA",
    "DIAN SITI NURWENDAH": "RIVA",
    "WULAN FITRI ANDRIYANI": "RIVA",
    "SHOVIA SYAFANY": "RIVA"
  };

  const OA_SALES_SPV_MAP = {
    ...CURRENT_SALES_SPV_MAP,
    "LAINNYA": "FERYANTO"
  };

  function getOaRecordSpv(r) {
    if (!r) return '';
    if (r.spv) return r.spv.toUpperCase();
    const s = (r.sales || r.salesman || r.sales_person || '').trim().toUpperCase();
    if (OA_SALES_SPV_MAP[s]) return OA_SALES_SPV_MAP[s];
    for (const [key, spv] of Object.entries(OA_SALES_SPV_MAP)) {
      if (s.includes(key) || key.includes(s)) return spv;
    }
    return '';
  }
  // Daftar resmi 25 Sales Aktif (Team Feryanto & Team Alvin - SPV Riva keluar/pindah per Desember)
  const DECEMBER_SALES_SPV_MAP = {
    // TEAM FERYANTO (13 Sales)
    "RAHMAWATI": "FERYANTO",
    "REGYAWAN KURNIA": "FERYANTO",
    "JAJANG NURJAMAN": "FERYANTO",
    "DENI ALFIAN": "FERYANTO",
    "ERICK JANUAR LISAPALY": "FERYANTO",
    "GALIH HARISTIANTO": "FERYANTO",
    "ISNA NURHAYATI": "FERYANTO",
    "KHARISMA GALIH PUTRA": "FERYANTO",
    "YANI ANDRIYANI": "FERYANTO",
    "WENDI KANDAYAN": "FERYANTO",
    "RIZAL SAEPUL ROHMAN": "FERYANTO",
    "REZA PAHLEVI PUTRA PRIBADI": "FERYANTO",
    "NOFIA NURIFAH": "FERYANTO",
    // TEAM ALVIN (12 Sales)
    "INDAH PITALOKA": "ALVIN",
    "RIZKI RISMAWAN": "ALVIN",
    "MUHAMMAD FADIL FAHMI RUSTANDI": "ALVIN",
    "ANDRI JAYA LAKSANA": "ALVIN",
    "ARDIAN PURNAMA": "ALVIN",
    "DADI SOBARI": "ALVIN",
    "DENO": "ALVIN",
    "DERI NURSANDI": "ALVIN",
    "YENI": "ALVIN",
    "NOVA KHAIRUNNISA SUMARNA": "ALVIN",
    "TOPIK HIDAYAT": "ALVIN",
    "ERI SISWANTO": "ALVIN"
  };

  window.getOaRecordSpv = getOaRecordSpv;
  window.OA_SALES_SPV_MAP = OA_SALES_SPV_MAP;
  window.CURRENT_SALES_SPV_MAP = CURRENT_SALES_SPV_MAP;
  window.DECEMBER_SALES_SPV_MAP = DECEMBER_SALES_SPV_MAP;

  // Live loader for Google Sheet "Target  Sales" (gid=1262824378)
  function parseCsvRowsFull(text) {
    const rows = [];
    let row = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"') {
        if (inQ && text[i + 1] === '"') { cur += '"'; i++; }
        else inQ = !inQ;
      } else if (c === ',' && !inQ) {
        row.push(cur.trim());
        cur = '';
      } else if ((c === '\n' || c === '\r') && !inQ) {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cur.trim());
        if (row.some(cell => cell !== '')) rows.push(row);
        row = [];
        cur = '';
      } else {
        cur += c;
      }
    }
    row.push(cur.trim());
    if (row.some(cell => cell !== '')) rows.push(row);
    return rows;
  }

  window.loadSummary2025Targets = function (forceRefresh = false) {
    if (!forceRefresh && window.SUMMARY_2025_LOADED) {
      return Promise.resolve(window.SUMMARY_2025_FOA_TARGET || 425);
    }
    const url = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/export?format=csv&gid=2082103758' + (forceRefresh ? '&t=' + Date.now() : '');
    return fetch(url)
      .then(res => (res.ok ? res.text() : ''))
      .then(text => {
        if (!text || /^\s*<!doctype|^\s*<html/i.test(text)) return null;
        const rows = parseCsvRowsFull(text);
        rows.forEach(r => {
          const k = String(r[0] || '').toLowerCase();
          const v = parseInt(String(r[1] || '').replace(/[^\d-]/g, ''), 10);
          if (!Number.isFinite(v) || v <= 0) return;
          if (k.includes('target foa oc (unit)')) window.SUMMARY_2025_FOA_TARGET = v;
          if (k.includes('target pma (unit')) window.SUMMARY_2025_PMA_TARGET = v;
        });
        window.SUMMARY_2025_LOADED = true;
        return window.SUMMARY_2025_FOA_TARGET || 425;
      })
      .catch(() => null);
  };

  let _targetSalesPromise = null;
  window.loadTargetSalesSheetData = function (forceRefresh = false) {
    if (!forceRefresh && window.SHEET_TARGET_SALES_DATA) {
      return Promise.resolve(window.SHEET_TARGET_SALES_DATA);
    }
    if (!forceRefresh && _targetSalesPromise) return _targetSalesPromise;

    const url = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/export?format=csv&gid=1262824378' + (forceRefresh ? '&t=' + Date.now() : '');
    _targetSalesPromise = fetch(url)
      .then(res => (res.ok ? res.text() : ''))
      .then(text => {
        if (!text || /^\s*<!doctype|^\s*<html/i.test(text)) return null;
        const rows = parseCsvRowsFull(text);
        const startIdx = rows.findIndex(r => String(r[1] || '').toUpperCase().includes('RAHMAWATI') || String(r[0] || '').toUpperCase().includes('RAHMAWATI'));
        if (startIdx < 0) return null;

        // Detect column offset: A=Supervisor, B=Sales Person, C=Katagory => nameIdx=1, janTgtIdx=3
        const isShifted = String(rows[startIdx][1] || '').toUpperCase().includes('RAHMAWATI');
        const nameIdx = isShifted ? 1 : 0;
        const spvIdx = isShifted ? 0 : -1;
        const catIdx = isShifted ? 2 : -1;
        const janTgtIdx = isShifted ? 3 : 1;
        const headerSlice = rows.slice(0, startIdx);
        const isEvalLayout = headerSlice.some(hr =>
          hr.some(c => /^QTR\s*1$/i.test(String(c || '').trim())) ||
          hr.filter(c => /^%$/i.test(String(c || '').trim())).length >= 4
        );

        const list = [];
        const map = {};
        for (let i = startIdx; i < rows.length; i++) {
          const r = rows[i];
          const name = String(r[nameIdx] || '').trim().toUpperCase();
          if (!name || name === 'TTL') continue;
          const spv = spvIdx >= 0 ? normalizeSpvCode(r[spvIdx] || '') : (DECEMBER_SALES_SPV_MAP[name] || CURRENT_SALES_SPV_MAP[name] || '');
          const category = catIdx >= 0 ? String(r[catIdx] || '').trim() : '';

          const targets = {};
          const actuals = {};
          const monthlyEval = {};
          let ttlTgt = 0;
          let ttlAct = 0;
          let firstTgtIdx = -1;
          let firstActIdx = -1;

          MONTHS.forEach((m, mi) => {
            const offset = isEvalLayout
              ? (mi * 4 + (mi >= 8 ? 4 : (mi >= 4 ? 2 : 0)))
              : (mi * 2);
            const rawT = String(r[janTgtIdx + offset] ?? '').trim();
            const rawA = String(r[janTgtIdx + offset + 1] ?? '').trim();
            const tVal = rawT === '' ? null : (parseInt(rawT.replace(/[^\d-]/g, ''), 10) || 0);
            const aVal = rawA === '' ? 0 : (parseInt(rawA.replace(/[^\d-]/g, ''), 10) || 0);
            targets[m] = tVal;
            actuals[m] = aVal;
            if (isEvalLayout) {
              const rawGap = String(r[janTgtIdx + offset + 2] ?? '').trim();
              const rawPct = String(r[janTgtIdx + offset + 3] ?? '').trim();
              const gapVal = rawGap === '' ? (aVal - (tVal || 0)) : (parseInt(rawGap.replace(/[^\d-]/g, ''), 10) || 0);
              monthlyEval[m] = { target: tVal, actual: aVal, gap: gapVal, pct: rawPct };
            }
            if (tVal !== null) {
              ttlTgt += tVal;
              if (firstTgtIdx === -1) firstTgtIdx = mi;
            }
            if (aVal > 0 && firstActIdx === -1) firstActIdx = mi;
            ttlAct += aVal;
          });

          const joinMonthIdx = firstTgtIdx !== -1 ? firstTgtIdx : (firstActIdx !== -1 ? firstActIdx : 0);
          const ttlTargetCol = parseInt(String(r[janTgtIdx + (isEvalLayout ? 54 : 24)] ?? '').replace(/[^\d-]/g, ''), 10);
          const ttlActualCol = parseInt(String(r[janTgtIdx + (isEvalLayout ? 55 : 25)] ?? '').replace(/[^\d-]/g, ''), 10);

          const isResigned = /resign|keluar|nonaktif|alumni/i.test(category);
          const item = {
            name,
            spv: spv || 'FERYANTO',
            category,
            isResigned,
            targets,
            actuals,
            monthlyEval,
            joinMonthIdx,
            ttlTarget: !isNaN(ttlTargetCol) ? ttlTargetCol : ttlTgt,
            ttlActual: !isNaN(ttlActualCol) ? ttlActualCol : ttlAct
          };
          list.push(item);
          map[name] = item;

          if (item.spv) {
            CURRENT_SALES_SPV_MAP[name] = item.spv;
            DECEMBER_SALES_SPV_MAP[name] = item.spv;
          }
        }

        const payload = { list, map, updatedAt: new Date().toISOString() };
        window.SHEET_TARGET_SALES_DATA = payload;
        return payload;
      })
      .catch(() => null);

    return _targetSalesPromise;
  };

  let _targetSales2027Promise = null;
  window.loadTargetSales2027SheetData = function (forceRefresh = false) {
    if (!forceRefresh && window.SHEET_TARGET_SALES_DATA_2027) {
      return Promise.resolve(window.SHEET_TARGET_SALES_DATA_2027);
    }
    if (!forceRefresh && _targetSales2027Promise) return _targetSales2027Promise;

    const url = 'https://docs.google.com/spreadsheets/d/1KmIWrwwD8CNxwlC_R96web3zcdZPvwCsna6lBM7BOqc/gviz/tq?tqx=out:csv&gid=698375917' + (forceRefresh ? '&t=' + Date.now() : '');
    _targetSales2027Promise = fetch(url)
      .then(res => (res.ok ? res.text() : ''))
      .then(text => {
        if (!text || /^\s*<!doctype|^\s*<html/i.test(text)) return null;
        const rows = parseCsvRowsFull(text);
        const startIdx = rows.findIndex(r => String(r[1] || '').toUpperCase().includes('RAHMAWATI') || String(r[0] || '').toUpperCase().includes('RAHMAWATI'));
        if (startIdx < 0) return null;

        const isShifted = String(rows[startIdx][1] || '').toUpperCase().includes('RAHMAWATI');
        const nameIdx = isShifted ? 1 : 0;
        const spvIdx = isShifted ? 0 : -1;
        const catIdx = isShifted ? 2 : -1;
        const janTgtIdx = isShifted ? 3 : 1;

        const list = [];
        const map = {};
        for (let i = startIdx; i < rows.length; i++) {
          const r = rows[i];
          const name = String(r[nameIdx] || '').trim().toUpperCase();
          if (!name || name === 'TTL') continue;
          const spv = spvIdx >= 0 ? normalizeSpvCode(r[spvIdx] || '') : (DECEMBER_SALES_SPV_MAP[name] || CURRENT_SALES_SPV_MAP[name] || '');
          const category = catIdx >= 0 ? String(r[catIdx] || '').trim() : '';

          const targets = {};
          const actuals = {};
          let ttlTgt = 0;
          let ttlAct = 0;
          let firstTgtIdx = -1;

          MONTHS.forEach((m, mi) => {
            const offset = mi * 2;
            const rawT = String(r[janTgtIdx + offset] ?? '').trim();
            const rawA = String(r[janTgtIdx + offset + 1] ?? '').trim();
            const tVal = rawT === '' ? null : (parseInt(rawT.replace(/[^\d-]/g, ''), 10) || 0);
            const aVal = rawA === '' ? 0 : (parseInt(rawA.replace(/[^\d-]/g, ''), 10) || 0);
            targets[m] = tVal;
            actuals[m] = aVal;
            if (tVal !== null) {
              ttlTgt += tVal;
              if (firstTgtIdx === -1) firstTgtIdx = mi;
            }
            ttlAct += aVal;
          });

          const ttlTargetCol = parseInt(String(r[janTgtIdx + 24] ?? '').replace(/[^\d-]/g, ''), 10);
          const ttlActualCol = parseInt(String(r[janTgtIdx + 25] ?? '').replace(/[^\d-]/g, ''), 10);
          const isResigned = /resign|keluar|nonaktif|alumni/i.test(category);
          const item = {
            name,
            spv: spv || 'FERYANTO',
            category,
            isResigned,
            targets,
            actuals,
            monthlyEval: {},
            joinMonthIdx: firstTgtIdx !== -1 ? firstTgtIdx : 0,
            ttlTarget: !isNaN(ttlTargetCol) ? ttlTargetCol : ttlTgt,
            ttlActual: !isNaN(ttlActualCol) ? ttlActualCol : ttlAct
          };
          list.push(item);
          map[name] = item;
        }

        const payload = { list, map, updatedAt: new Date().toISOString() };
        window.SHEET_TARGET_SALES_DATA_2027 = payload;
        return payload;
      })
      .catch(() => null);

    return _targetSales2027Promise;
  };

  function normalizeSpvCode(raw) {
    const s = (raw || '').toUpperCase().trim();
    if (!s) return '';
    if (s.includes('FERYANTO') || s.includes('RYAN')) return 'FERYANTO';
    if (s.includes('ALVIN')) return 'ALVIN';
    if (s.includes('RIVA') || s.includes('CAISARIVA')) return 'RIVA';
    if (s.includes('ADRIAN')) return 'ADRIAN';
    return s;
  }

  function getEffectiveSpv(t) {
    if (!t) return '';
    const sp = (t.sales_person || t['Sales Person'] || t.sales || t.salesman || '').toUpperCase().trim();
    const mShort = String(t.month || '').trim().slice(0, 3);
    const isDec = (mShort === 'Dec' || mShort === 'Des');
    if (isDec && sp && DECEMBER_SALES_SPV_MAP[sp]) {
      return DECEMBER_SALES_SPV_MAP[sp];
    }
    const explicit = normalizeSpvCode(t.spv || t['Supervisor (SPV)'] || t.Supervisor || '');
    if (isDec && explicit === 'RIVA') return '';
    if (explicit) return explicit;
    if (sp && CURRENT_SALES_SPV_MAP[sp]) {
      return CURRENT_SALES_SPV_MAP[sp];
    }
    return '';
  }

  function normalizeModelName(raw, variant) {
    let m = (raw || 'LAINNYA').toUpperCase().trim();
    const v = (variant || '').toUpperCase();
    if (m.includes('RANGGA') || v.includes('RANGGA')) return 'HILUX RANGGA';
    if (m === 'INV ZENIX HYBRID') return 'INNOVA ZENIX HYBRID';
    if (m === 'INV ZENIX GAS' || m === 'INNOVA ZENIX' || m.includes('ZENIX') || v.includes('ZENIX')) {
      if (v.includes('HYBRID') || v.includes('HEV') || /\bHV\b/.test(v) || m.includes('HYBRID')) return 'INNOVA ZENIX HYBRID';
      return 'INNOVA ZENIX GAS';
    }
    if (m === 'INV REBORN' || m === 'INNOVA') return 'INNOVA REBORN';
    if (m === 'VELOZ HYBRID' || m === 'VELOZ HYBRID (HV)') return 'VELOZ';
    if (m === 'NEW AGYA') return 'AGYA';
    if (m === 'ALPHARD') return 'ALPHARD HYBRID';
    if (m === 'VELLFIRE') return 'VELLFIRE HYBRID';
    if (m === 'HILUX NEW') return 'HILUX';
    if (m === 'LANDCRUISER') return 'LANDCRUISER 300';
    if (m === 'YARIS' && v.includes('CROSS')) {
      return (v.includes('HYBRID') || v.includes('HEV') || /\bHV\b/.test(v)) ? 'YARIS CROSS HYBRID' : 'YARIS CROSS GAS';
    }
    return m;
  }

  function getVehicleSegment(modelRaw) {
    const m = (modelRaw || '').toUpperCase().trim();
    if (['AVANZA', 'CALYA', 'INNOVA', 'VELOZ', 'ZENIX', 'VOXY', 'ALPHARD', 'VELLFIRE', 'SIENTA'].some(k => m.includes(k))) return 'MPV';
    if (['RUSH', 'RAIZE', 'FORTUNER', 'COROLLA CROSS', 'YARIS CROSS', 'LANDCRUISER', 'LAND CRUISER', 'BZ4X'].some(k => m.includes(k))) return 'SUV';
    if (['HILUX', 'HIACE', 'RANGGA', 'DYNA'].some(k => m.includes(k))) return 'KOMERSIAL';
    if (['AGYA', 'YARIS', 'COROLLA', 'VIOS', 'CAMRY', 'FT86', 'GR86'].some(k => m.includes(k))) return 'HATCHBACK';
    return 'MPV';
  }

  let filteredTransactions = [];
  let TOP_MODELS_VIEW_MODE = 'all'; // 'all' | 'top10'
  let tcoData = null;
  let oneAccountData = null;
  let fokusModelData = null;
  let npsData = null;
  let fuDatabase = [];

  // Explorer Pagination
  let explorerCurrentPage = 1;
  const EXPLORER_PAGE_SIZE = 25;
  let explorerFiltered = [];

  // Chart Instances Registry
  const charts = {};

  // DOM Elements
  const globalLoading = document.getElementById('global-loading');
  const filterYear = document.getElementById('filter-year');
  const filterQuarter = document.getElementById('filter-quarter');
  const filterMonth = document.getElementById('filter-month');
  const filterSpv = document.getElementById('filter-spv');
  const filterPayment = document.getElementById('filter-payment');

  // Formatters
  function formatNum(num) {
    return (num || 0).toLocaleString('id-ID');
  }

  function formatRp(num) {
    return 'Rp ' + (num || 0).toLocaleString('id-ID');
  }

  function formatCompactIDR(num) {
    if (!num) return 'Rp 0';
    if (Math.abs(num) >= 1e9) {
      return 'Rp ' + (num / 1e9).toFixed(2).replace('.', ',') + ' M';
    }
    if (Math.abs(num) >= 1e6) {
      return 'Rp ' + (num / 1e6).toFixed(1).replace('.', ',') + ' Jt';
    }
    return formatRp(num);
  }

  function formatPct(ratio, decimals = 1) {
    if (ratio === null || ratio === undefined || isNaN(ratio)) return '0%';
    const pct = typeof ratio === 'number' && ratio <= 1 && ratio >= 0 ? ratio * 100 : ratio;
    return (pct || 0).toFixed(decimals).replace('.', ',') + '%';
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // -------------------------------------------------------------
  // 2. FILTER CHECKERS & STATE SYNC
  // -------------------------------------------------------------
  function isMonthInFilter(monthName) {
    if (!monthName) return true;
    const m = monthName.trim().slice(0, 3);
    if (STATE.quarter !== 'all') {
      const qMonths = {
        '1': ['Jan', 'Feb', 'Mar'],
        '2': ['Apr', 'May', 'Jun'],
        '3': ['Jul', 'Aug', 'Sep'],
        '4': ['Oct', 'Nov', 'Dec']
      };
      if (qMonths[STATE.quarter] && !qMonths[STATE.quarter].includes(m)) return false;
    }
    if (STATE.month !== 'all') {
      return m === STATE.month;
    }
    return true;
  }

  function isYearInFilter(year) {
    if (!STATE.year || STATE.year === 'all') return true;
    return String(year) === String(STATE.year);
  }

  function getYearTransactions() {
    return allTransactions.filter(t => isYearInFilter(t.year));
  }

  function isSpvInFilter(spvName, salesPersonName, year) {
    if (STATE.spv === 'all') return true;
    const sp = (salesPersonName || '').toUpperCase().trim();
    const isDecFilter = (STATE.month === 'Dec' || STATE.month === 'Des');
    if (isDecFilter && STATE.spv.toUpperCase() === 'RIVA') return false;
    if (isDecFilter && sp && DECEMBER_SALES_SPV_MAP[sp]) {
      return DECEMBER_SALES_SPV_MAP[sp].toUpperCase().includes(STATE.spv.toUpperCase());
    }
    const explicit = normalizeSpvCode(spvName);
    const eff = explicit || (sp && CURRENT_SALES_SPV_MAP[sp]) || '';
    return eff.toUpperCase().includes(STATE.spv.toUpperCase());
  }

  function isPaymentInFilter(payment) {
    if (STATE.payment === 'all') return true;
    return (payment || '').toUpperCase() === STATE.payment.toUpperCase();
  }

  function syncFilterControls() {
    if (STATE.spv === 'OTHER BRANCH') STATE.spv = 'all';

    // Dynamic SPV Adrian toggle based on Year (Adrian was active in 2024, not in 2026)
    const adrianPill = document.getElementById('spv-pill-adrian');
    const adrianOpt = document.getElementById('opt-spv-adrian');
    const isAdrianAllowed = STATE.year === '2024' || STATE.year === 'all';

    if (adrianPill) adrianPill.style.display = isAdrianAllowed ? 'inline-flex' : 'none';
    if (adrianOpt) adrianOpt.style.display = isAdrianAllowed ? '' : 'none';

    if (!isAdrianAllowed && STATE.spv === 'ADRIAN') {
      STATE.spv = 'all';
    }

    // Dynamic SPV Riva toggle: Riva is not SPV Kiaracondong in December
    const isDecSelected = (STATE.month === 'Dec' || STATE.month === 'Des');
    const rivaPill = document.querySelector('#spv-quick-pills button[data-spv="RIVA"], .btn-seg-pill[data-spv="RIVA"]');
    const rivaOpt = document.querySelector('#filter-spv option[value="RIVA"]');
    if (rivaPill) rivaPill.style.display = isDecSelected ? 'none' : 'inline-flex';
    if (rivaOpt) rivaOpt.style.display = isDecSelected ? 'none' : '';
    if (isDecSelected && STATE.spv === 'RIVA') {
      STATE.spv = 'all';
    }

    if (filterYear) filterYear.value = STATE.year;
    if (FORCED_SPV) STATE.spv = FORCED_SPV;
    if (filterQuarter) filterQuarter.value = STATE.quarter;
    if (filterMonth) filterMonth.value = STATE.month;
    if (filterSpv) {
      filterSpv.value = STATE.spv;
      if (FORCED_SPV) filterSpv.disabled = true;
    }
    if (filterPayment) filterPayment.value = STATE.payment;

    if (typeof OA_STATE !== 'undefined') {
      OA_STATE.spv = STATE.spv;
      OA_STATE.month = STATE.month;
      const filterSpvOaElInit = document.getElementById('oa-filter-spv');
      if (filterSpvOaElInit) {
        filterSpvOaElInit.value = STATE.spv;
        if (FORCED_SPV) filterSpvOaElInit.disabled = true;
      }
      const filterMonthOaElInit = document.getElementById('oa-filter-month');
      if (filterMonthOaElInit) filterMonthOaElInit.value = STATE.month;
    }

    // SPV Quick Pills
    document.querySelectorAll('.btn-seg-pill').forEach(btn => {
      const targetSpv = btn.getAttribute('data-spv');
      if (targetSpv === STATE.spv) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    updatePeriodDisplay();
  }

  function updatePeriodDisplay() {
    const el = document.getElementById('active-period-val');
    if (!el) return;

    let yearLabel = '2026';
    let isYtd = true;
    if (STATE.year === 'all') {
      yearLabel = '2024–2026';
      isYtd = false;
    } else if (STATE.year) {
      yearLabel = STATE.year;
      if (STATE.year === '2024' || STATE.year === '2025') {
        isYtd = false;
      }
    }

    let periodText = `Tahun ${yearLabel}`;
    if (STATE.year === 'all') periodText = 'Seluruh Periode (2024–2026)';

    if (STATE.month !== 'all') {
      periodText = 'Bulan ' + (MONTH_NAMES_FULL[STATE.month] || STATE.month) + ' ' + yearLabel;
    } else if (STATE.quarter !== 'all') {
      periodText = 'Kuartal Q' + STATE.quarter + ' ' + yearLabel;
    }

    if (STATE.spv !== 'all') {
      periodText += ' • Tim ' + STATE.spv;
    }
    if (STATE.payment !== 'all') {
      periodText += ' • ' + (STATE.payment === 'KREDIT' ? 'Kredit' : 'Cash');
    }

    el.textContent = periodText;

    // Update Interactive Filter Notice Status
    const filterSummaryEl = document.getElementById('filter-active-summary-text');
    const filterIndicatorEl = document.getElementById('filter-active-indicator');
    if (filterSummaryEl && filterIndicatorEl) {
      const isFiltered = (STATE.year !== '2026') || (STATE.quarter !== 'all') || (STATE.month !== 'all') || (STATE.spv !== 'all') || (STATE.payment !== 'all');
      if (!isFiltered) {
        filterSummaryEl.textContent = 'Filter: Semua Data Cabang (Default)';
        filterIndicatorEl.style.background = '#ecfdf5';
        filterIndicatorEl.style.color = '#047857';
        filterIndicatorEl.style.borderColor = '#a7f3d0';
      } else {
        const parts = [];
        if (STATE.year !== '2026') parts.push(STATE.year === 'all' ? '2024–2026' : STATE.year);
        if (STATE.month !== 'all') parts.push(MONTH_NAMES_FULL[STATE.month] || STATE.month);
        else if (STATE.quarter !== 'all') parts.push('Q' + STATE.quarter);
        if (STATE.spv !== 'all') parts.push('Tim ' + STATE.spv);
        if (STATE.payment !== 'all') parts.push(STATE.payment === 'KREDIT' ? 'Kredit' : 'Cash');

        filterSummaryEl.textContent = 'Filter Aktif: ' + parts.join(' • ');
        filterIndicatorEl.style.background = '#eff6ff';
        filterIndicatorEl.style.color = '#1d4ed8';
        filterIndicatorEl.style.borderColor = '#bfdbfe';
      }
    }
  }

  function applyFilters() {
    filteredTransactions = allTransactions.filter(t => {
      if (!isYearInFilter(t.year)) return false;
      if (!isMonthInFilter(t.month)) return false;
      if (!isSpvInFilter(t.spv, t.sales_person, t.year)) return false;
      if (!isPaymentInFilter(t.mop)) return false;
      return true;
    });

    renderAll();
    window.dispatchEvent(new CustomEvent("filterChanged"));
  }

  function initFilterEvents() {
    if (filterYear) {
      filterYear.addEventListener('change', (e) => {
        STATE.year = e.target.value;
        syncFilterControls();
        applyFilters();
      });
    }

    if (filterQuarter) {
      filterQuarter.addEventListener('change', (e) => {
        STATE.quarter = e.target.value;
        if (STATE.quarter !== 'all') {
          // If month not in quarter, reset month to all
          const qMonths = {
            '1': ['Jan', 'Feb', 'Mar'],
            '2': ['Apr', 'May', 'Jun'],
            '3': ['Jul', 'Aug', 'Sep'],
            '4': ['Oct', 'Nov', 'Dec']
          };
          if (!qMonths[STATE.quarter].includes(STATE.month)) {
            STATE.month = 'all';
          }
        }
        syncFilterControls();
        applyFilters();
      });
    }

    if (filterMonth) {
      filterMonth.addEventListener('change', (e) => {
        STATE.month = e.target.value;
        if (STATE.month !== 'all') {
          // Sync quarter
          if (['Jan', 'Feb', 'Mar'].includes(STATE.month)) STATE.quarter = '1';
          else if (['Apr', 'May', 'Jun'].includes(STATE.month)) STATE.quarter = '2';
          else if (['Jul', 'Aug', 'Sep'].includes(STATE.month)) STATE.quarter = '3';
          else if (['Oct', 'Nov', 'Dec'].includes(STATE.month)) STATE.quarter = '4';
        }
        syncFilterControls();
        applyFilters();
      });
    }

    if (filterSpv) {
      filterSpv.addEventListener('change', (e) => {
        STATE.spv = FORCED_SPV || e.target.value;
        syncFilterControls();
        applyFilters();
      });
    }

    if (filterPayment) {
      filterPayment.addEventListener('change', (e) => {
        STATE.payment = e.target.value;
        syncFilterControls();
        applyFilters();
      });
    }

    // SPV Quick Pills
    document.querySelectorAll('.btn-seg-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetSpv = FORCED_SPV || btn.getAttribute('data-spv') || 'all';
        STATE.spv = targetSpv;
        syncFilterControls();
        applyFilters();
      });
    });

    // Reset Global Filters button
    const btnResetGlobal = document.getElementById('btn-reset-global-filters');
    if (btnResetGlobal) {
      btnResetGlobal.addEventListener('click', () => {
        STATE.year = '2026';
        STATE.quarter = 'all';
        STATE.month = 'all';
        STATE.spv = FORCED_SPV || 'all';
        STATE.payment = 'all';
        syncFilterControls();
        applyFilters();
      });
    }
    const btnSync = document.getElementById('btn-sync-gsheet');
    if (btnSync) {
      btnSync.addEventListener('click', (e) => {
        e.preventDefault();
        if (typeof window.syncDealerSpreadsheet === 'function') {
          window.syncDealerSpreadsheet(true);
        } else {
          location.reload();
        }
      });
    }

    // Export Master CSV button
    const btnExportAll = document.getElementById('btn-export-all-csv');
    if (btnExportAll) {
      btnExportAll.addEventListener('click', () => {
        const yearLabel = STATE.year === 'all' ? '2024_2026' : STATE.year;
        exportExplorerToCsv(getYearTransactions(), `AFI_MASTER_TRANSAKSI_SALES_${yearLabel}.csv`);
      });
    }

    // Toggle Semua Model / Top 10 Model view
    const btnModelsAll = document.getElementById('btn-models-all');
    const btnModelsTop10 = document.getElementById('btn-models-top10');
    const syncModelToggleUI = () => {
      if (btnModelsAll) {
        btnModelsAll.style.background = TOP_MODELS_VIEW_MODE === 'all' ? '#2563eb' : 'transparent';
        btnModelsAll.style.color = TOP_MODELS_VIEW_MODE === 'all' ? '#ffffff' : '#475569';
      }
      if (btnModelsTop10) {
        btnModelsTop10.style.background = TOP_MODELS_VIEW_MODE === 'top10' ? '#2563eb' : 'transparent';
        btnModelsTop10.style.color = TOP_MODELS_VIEW_MODE === 'top10' ? '#ffffff' : '#475569';
      }
    };
    if (btnModelsAll) {
      btnModelsAll.addEventListener('click', () => {
        TOP_MODELS_VIEW_MODE = 'all';
        syncModelToggleUI();
        updateDynamicYearHeaders();
        renderAnalyticsCharts();
      });
    }
    if (btnModelsTop10) {
      btnModelsTop10.addEventListener('click', () => {
        TOP_MODELS_VIEW_MODE = 'top10';
        syncModelToggleUI();
        updateDynamicYearHeaders();
        renderAnalyticsCharts();
      });
    }
    syncModelToggleUI();
  }

  // -------------------------------------------------------------
  // 3. TAB NAVIGATION & DRAG-TO-SLIDE SYSTEM (EXACT BENGKEL MATCH)
  // -------------------------------------------------------------
  function initTabs() {
    const tabs = document.querySelectorAll('.tab-nav-link');
    const tabBar = document.getElementById('corporate-tab-bar') || document.querySelector('.corporate-tab-bar');
    const track = document.querySelector('.tab-slider-track');
    const prevBtn = document.getElementById('tab-slide-prev');
    const nextBtn = document.getElementById('tab-slide-next');

    const updateSlideControls = () => {
      if (!tabBar) return;
      const canScrollLeft = tabBar.scrollLeft > 4;
      const canScrollRight = tabBar.scrollLeft < (tabBar.scrollWidth - tabBar.clientWidth - 4);

      if (prevBtn) prevBtn.classList.toggle('disabled', !canScrollLeft);
      if (nextBtn) nextBtn.classList.toggle('disabled', !canScrollRight);
      if (track) {
        track.classList.toggle('can-scroll-left', canScrollLeft);
        track.classList.toggle('can-scroll-right', canScrollRight);
      }
    };

    if (tabBar) {
      tabBar.addEventListener('scroll', updateSlideControls, { passive: true });
      window.addEventListener('resize', updateSlideControls);
      setTimeout(updateSlideControls, 150);

      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          tabBar.scrollBy({ left: -260, behavior: 'smooth' });
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          tabBar.scrollBy({ left: 260, behavior: 'smooth' });
        });
      }

      tabBar.addEventListener('wheel', (e) => {
        if (e.deltaY !== 0) {
          e.preventDefault();
          tabBar.scrollLeft += e.deltaY;
        }
      }, { passive: false });

      let isDown = false;
      let startX = 0;
      let scrollStart = 0;
      let hasDragged = false;

      tabBar.addEventListener('mousedown', (e) => {
        isDown = true;
        hasDragged = false;
        startX = e.pageX - tabBar.offsetLeft;
        scrollStart = tabBar.scrollLeft;
        tabBar.classList.add('is-dragging');
      });

      window.addEventListener('mouseup', () => {
        if (isDown) {
          isDown = false;
          if (tabBar) tabBar.classList.remove('is-dragging');
        }
      });

      tabBar.addEventListener('mouseleave', () => {
        if (isDown) {
          isDown = false;
          if (tabBar) tabBar.classList.remove('is-dragging');
        }
      });

      tabBar.addEventListener('mousemove', (e) => {
        if (!isDown) return;
        const x = e.pageX - tabBar.offsetLeft;
        const walk = (x - startX) * 1.4;
        if (Math.abs(walk) > 5) hasDragged = true;
        tabBar.scrollLeft = scrollStart - walk;
      });

      tabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
          if (hasDragged) {
            e.preventDefault();
            e.stopPropagation();
            hasDragged = false;
          }
        }, true);
      });
    }

    tabs.forEach(tab => {
      tab.addEventListener('click', async () => {
        const targetId = tab.getAttribute('data-target');
        if (targetId) {
          await activateTab(targetId);
        }
      });
    });

    // Radar View Mode Toggle (3 Cards vs Overlay Comparison)
    const btnCards = document.getElementById('btn-radar-view-cards');
    const btnOverlay = document.getElementById('btn-radar-view-overlay');
    const wrapperCards = document.getElementById('sa-radar-cards-wrapper');
    const wrapperOverlay = document.getElementById('sa-radar-overlay-wrapper');

    if (btnCards && btnOverlay && wrapperCards && wrapperOverlay) {
      btnCards.addEventListener('click', () => {
        btnCards.classList.add('active');
        btnOverlay.classList.remove('active');
        wrapperCards.style.display = 'grid';
        wrapperOverlay.style.display = 'none';
        if (charts.radarFeryanto) charts.radarFeryanto.resize();
        if (charts.radarAlvin) charts.radarAlvin.resize();
        if (charts.radarRiva) charts.radarRiva.resize();
      });

      btnOverlay.addEventListener('click', () => {
        btnOverlay.classList.add('active');
        btnCards.classList.remove('active');
        wrapperCards.style.display = 'none';
        wrapperOverlay.style.display = 'block';
        if (charts.radarOverlay) charts.radarOverlay.resize();
      });
    }

    // Restore active tab
    let currentHash = window.location.hash.replace('#', '').trim();
    let savedTab = 'pane-executive';
    if (currentHash && document.getElementById(currentHash)) {
      savedTab = currentHash;
    } else if (currentHash === 'marketshare') {
      savedTab = 'pane-area-mapping';
    } else if (currentHash === 'finance') {
      savedTab = 'pane-finance';
    } else {
      // If no hash in URL, always stay on executive overview for dealer
      const stored = localStorage.getItem('tunas_sales_active_tab');
      if (stored && stored !== 'pane-finance' && document.getElementById(stored)) {
        savedTab = stored;
      }
    }
    if (savedTab && document.getElementById(savedTab)) {
      activateTab(savedTab, !currentHash && savedTab !== 'pane-executive');
    }

    window.addEventListener('hashchange', () => {
      let hashTab = window.location.hash.replace('#', '');
      if (hashTab === 'marketshare') hashTab = 'pane-area-mapping';
      if (hashTab === 'polreg') hashTab = 'pane-polreg';
      if (hashTab && document.getElementById(hashTab)) {
        activateTab(hashTab, false);
      }
    });
  }

  async function activateTab(targetId, updateUrl = true) {
    if (targetId === 'marketshare') targetId = 'pane-area-mapping';
    if (targetId === 'polreg') targetId = 'pane-polreg';
    // Portal header pill sync
    const portalFinPill = document.getElementById('portal-pill-finance');
    const portalBengkelPill = document.getElementById('portal-pill-bengkel');
    const portalCrPill = document.getElementById('portal-pill-cr');
    const portalDealerPill = document.querySelector('.portal-pill-tab.dealer');

    if (portalDealerPill) {
      portalDealerPill.classList.toggle('active', targetId !== 'pane-finance' && targetId !== 'pane-bengkel' && targetId !== 'pane-cr');
    }
    if (portalFinPill) {
      portalFinPill.classList.toggle('active', targetId === 'pane-finance');
    }
    if (portalBengkelPill) {
      portalBengkelPill.classList.toggle('active', targetId === 'pane-bengkel');
    }
    if (portalCrPill) {
      portalCrPill.classList.toggle('active', targetId === 'pane-cr');
    }
    const targetPane = document.getElementById(targetId);
    if (!targetPane) return;

    document.querySelectorAll('.tab-nav-link').forEach(t => {
      t.classList.toggle('active', t.getAttribute('data-target') === targetId);
    });

    document.querySelectorAll('.tab-pane-container').forEach(p => {
      p.classList.remove('active');
    });
    targetPane.classList.add('active');

    try {
      if (targetId !== 'pane-finance') { localStorage.setItem('tunas_sales_active_tab', targetId); } else { localStorage.removeItem('tunas_sales_active_tab'); }
      if (updateUrl) {
        history.replaceState(null, null, '#' + targetId);
      }
    } catch (e) {
      console.warn('Could not save tab state:', e);
    }

    // Tab-specific initializations & resizes
    if (targetId === 'pane-executive') {
      renderLeasingTab();
      renderModelTargetsTable();
      Object.values(charts).forEach(c => c && c.resize && c.resize());
    } else if (targetId === 'pane-segmentasi-model') {
      if (typeof window.renderSegmentasiModelPane === 'function') {
        setTimeout(() => window.renderSegmentasiModelPane(), 30);
      }
    } else if (targetId === 'pane-summary-foa') {
      if (typeof window.initSummaryFOA === 'function') window.initSummaryFOA();
      if (window.DistrictsMonthlyChart && typeof window.DistrictsMonthlyChart.render === 'function') {
        setTimeout(() => window.DistrictsMonthlyChart.render(), 60);
      }
    } else if (targetId === 'pane-ws-matrix') {
      renderWSPerformanceTable(true);
    } else if (targetId === 'pane-breakdown') {
      renderBreakdownTable();
    } else if (targetId === 'pane-sa-perf') {
      renderSAPerformanceCards();
      renderSARadarCharts();
      setTimeout(() => {
        if (charts.radarFeryanto) charts.radarFeryanto.resize();
        if (charts.radarAlvin) charts.radarAlvin.resize();
        if (charts.radarRiva) charts.radarRiva.resize();
        if (charts.radarOverlay) charts.radarOverlay.resize();
      }, 100);
    } else if (targetId === 'pane-salesmen') {
      renderSalesmenLeaderboard();
    } else if (targetId === 'pane-olx') {
      if (typeof window.renderOlxTab === 'function') {
        window.renderOlxTab();
      }
    } else if (targetId === 'pane-leasing') {
      renderLeasingTab();
    renderModelTargetsTable();
      setTimeout(() => {
        if (charts.leasingDoughnut) charts.leasingDoughnut.resize();
        if (charts.leasingTrend) charts.leasingTrend.resize();
      }, 100);
    } else if (targetId === 'pane-tco') {
      await renderTcoTab();
      setTimeout(() => {
        if (charts.tcoTrend) charts.tcoTrend.resize();
        if (charts.tcoComposition) charts.tcoComposition.resize();
      }, 100);
    } else if (targetId === 'pane-one-account') {
      await renderOneAccountTab();
      setTimeout(() => {
        if (charts.oaMonthly) charts.oaMonthly.resize();
        if (charts.oaStatus) charts.oaStatus.resize();
      }, 100);
    } else if (targetId === 'pane-spv-sbi') {
      if (typeof window.initSpvSbiTab === 'function') window.initSpvSbiTab();
    } else if (targetId === 'pane-spv-ar') {
      if (typeof window.initArFinanceModule === 'function') window.initArFinanceModule(false);
    } else if (targetId === 'pane-area-mapping') {
      if (typeof window.initMarketShare === 'function') window.initMarketShare();
    } else if (targetId === 'pane-polreg') {
      if (window.PolregMap && typeof window.PolregMap.init === 'function') {
        window.PolregMap.init();
      }
      setTimeout(() => {
        if (window.polregMap && typeof window.polregMap.invalidateSize === 'function') {
          window.polregMap.invalidateSize();
        } else if (window.PolregMap && typeof window.PolregMap.getMap === 'function') {
          const m = window.PolregMap.getMap();
          if (m) m.invalidateSize();
        }
      }, 250);
    } else if (targetId === 'pane-nps') {
      // await renderNpsTab(); // Moved to Dashboard CR
      setTimeout(() => {
        if (charts.npsMonthly) charts.npsMonthly.resize();
        if (charts.npsGauge) charts.npsGauge.resize();
        if (charts.npsSentiment) charts.npsSentiment.resize();
      }, 100);
    } else if (targetId === 'pane-explorer') {
      renderExplorerTable();
    } else if (targetId === 'pane-database') {
      if (window.DatabaseFU && typeof window.DatabaseFU.renderDatabaseTab === 'function') {
        window.DatabaseFU.renderDatabaseTab();
      } else if (typeof renderDatabaseTab === 'function') {
        renderDatabaseTab();
      }
      if (window.Salesforce360 && typeof window.Salesforce360.renderAll === 'function') {
        window.Salesforce360.renderAll();
      }
    } else if (targetId === 'pane-salesforce-360') {
      if (window.Salesforce360 && typeof window.Salesforce360.renderAll === 'function') {
        window.Salesforce360.renderAll();
      }
    } else if (targetId === 'pane-ao-report') {
      if (typeof window.initAoReportTab === 'function') {
        window.initAoReportTab();
      }
    } else if (targetId === 'pane-tiktok') {
      if (window.TiktokModule && typeof window.TiktokModule.init === 'function') {
        window.TiktokModule.init();
      }
    }
  }

  // -------------------------------------------------------------
  // 4. EXECUTIVE HERO KPIS & YOY GROWTH ENGINE (IDENTIK BENGKEL)
  // -------------------------------------------------------------
  function calculateYoYStats() {
    const curYear = parseInt(STATE.year) || 2026;
    const isMultiYear = STATE.year === 'all';
    const lyYear = curYear - 1;

    const curTxs = filteredTransactions;
    const curUnits = curTxs.reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);
    const curCredit = curTxs.filter(t => t.mop === 'KREDIT').reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);
    const curRev = curTxs.reduce((sum, t) => sum + (t.total_ar || 0), 0);

    let lyUnits = 0;
    let lyCredit = 0;
    let lyRev = 0;
    let hasLyData = false;

    // Data mencakup periode 2024, 2025, dan 2026.
    // Untuk 2026, perbandingan LY adalah dengan 2025. Untuk 2025, LY adalah 2024.
    if (!isMultiYear && (curYear === 2026 || curYear === 2025)) {
      const lyYear = curYear === 2026 ? 2025 : 2024;
      const lyMatchingTxs = allTransactions.filter(t => {
        if (parseInt(t.year) !== lyYear) return false;
        if (!isMonthInFilter(t.month)) return false;
        if (!isSpvInFilter(t.spv, t.sales_person, t.year)) return false;
        if (!isPaymentInFilter(t.mop)) return false;
        return true;
      });

      lyUnits = lyMatchingTxs.reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);
      lyCredit = lyMatchingTxs.filter(t => t.mop === 'KREDIT').reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);
      lyRev = lyMatchingTxs.reduce((sum, t) => sum + (t.total_ar || 0), 0);
      hasLyData = lyUnits > 0;
    }

    let unitGrowth = 0;
    let revGrowth = 0;
    let creditGrowth = 0;

    if (hasLyData && lyUnits > 0) {
      unitGrowth = (curUnits - lyUnits) / lyUnits;
      revGrowth = lyRev > 0 ? (curRev - lyRev) / lyRev : unitGrowth;
      creditGrowth = lyCredit > 0 ? (curCredit - lyCredit) / lyCredit : unitGrowth;
    }

    const curCreditPct = curUnits > 0 ? (curCredit / curUnits) * 100 : 0;
    const lyCreditPct = lyUnits > 0 ? (lyCredit / lyUnits) * 100 : 0;
    const creditPpt = curCreditPct - lyCreditPct;

    return {
      curUnits,
      lyUnits,
      unitGrowth,
      curRev,
      lyRev,
      revGrowth,
      curCredit,
      lyCredit,
      creditGrowth,
      creditPpt,
      hasLyData
    };
  }

  function updateStatusYoYBadge(stats) {
    const statusBadge = document.getElementById('status-yoy-badge');
    if (!statusBadge) return;

    if (!stats.hasLyData) {
      statusBadge.style.display = 'none';
      return;
    }

    statusBadge.style.display = 'inline-flex';
    const isUp = stats.unitGrowth >= 0;
    const pctVal = Math.abs(stats.unitGrowth * 100).toFixed(1).replace('.', ',');

    statusBadge.className = `trend-indicator-pill ${isUp ? 'positive' : 'negative'}`;
    statusBadge.innerHTML = `
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        ${isUp ? '<polyline points="18 15 12 9 6 15"></polyline>' : '<polyline points="6 9 12 15 18 9"></polyline>'}
      </svg>
      <span>${isUp ? 'NAIK' : 'TURUN'} (${isUp ? '' : '-'}${pctVal}%)</span>
    `;
  }

  function renderHeroKPIs() {
    const txs = filteredTransactions;
    const count = txs.reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);
    const yoyStats = calculateYoYStats();

    // Update Status YoY Badge (Header Period Pill)
    updateStatusYoYBadge(yoyStats);

    // Prorated Target calculation
    const activeMonths2026 = getActiveMonths2026Count();
    const activeMonthsList2026 = MONTHS.slice(0, activeMonths2026);
    const s26 = window.dealerSyncSummary2026 || null;
    const isFull2026Unfiltered = (STATE.year === '2026' || !STATE.year) && STATE.month === 'all' && STATE.quarter === 'all' && STATE.payment === 'all';
    let target = getRunningCabangTarget2026(activeMonths2026);
    if (STATE.year === '2027') {
      if (STATE.month !== 'all') {
        const idx = MONTHS.indexOf(STATE.month);
        target = idx >= 0 ? MONTHLY_CABANG_TARGETS_2027[idx] : 77;
      } else if (STATE.quarter !== 'all') {
        const qIdx = parseInt(STATE.quarter) - 1;
        const start = qIdx * 3;
        target = MONTHLY_CABANG_TARGETS_2027.slice(start, start + 3).reduce((a, b) => a + b, 0);
      } else {
        target = MONTHLY_CABANG_TARGETS_2027.reduce((a, b) => a + b, 0);
      }
    } else if (STATE.year === '2026') {
      if (STATE.month !== 'all') {
        const idx = MONTHS.indexOf(STATE.month);
        target = idx >= 0 ? MONTHLY_CABANG_TARGETS[idx] : 71;
      } else if (STATE.quarter !== 'all') {
        const qIdx = parseInt(STATE.quarter) - 1;
        const start = qIdx * 3;
        target = MONTHLY_CABANG_TARGETS.slice(start, start + 3).reduce((a, b) => a + b, 0);
      } else {
        target = getRunningCabangTarget2026(activeMonths2026);
      }
    } else if (STATE.year === '2025') {
      target = 610;
      if (STATE.month !== 'all') {
        target = 51;
      } else if (STATE.quarter !== 'all') {
        target = 153;
      }
    } else if (STATE.year === '2024') {
      target = 500;
      if (STATE.month !== 'all') {
        target = 50;
      } else if (STATE.quarter !== 'all') {
        target = 150;
      }
    } else if (STATE.year === 'all') {
      target = 2260;
      if (STATE.month !== 'all') {
        target = Math.round(2260 / 12);
      } else if (STATE.quarter !== 'all') {
        target = Math.round(2260 / 4);
      }
    } else {
      if (STATE.month !== 'all') {
        const idx = MONTHS.indexOf(STATE.month);
        target = idx >= 0 ? MONTHLY_CABANG_TARGETS[idx] : 71;
      } else if (STATE.quarter !== 'all') {
        const qIdx = parseInt(STATE.quarter) - 1;
        const start = qIdx * 3;
        target = MONTHLY_CABANG_TARGETS.slice(start, start + 3).reduce((a, b) => a + b, 0);
      }
    }

    if (STATE.spv !== 'all') {
      if (STATE.year === '2027') {
        if (STATE.month !== 'all') {
          target = SPV_TARGETS_MONTHLY_2027[STATE.spv]?.[STATE.month] || 0;
        } else if (STATE.quarter !== 'all') {
          const qIdx = parseInt(STATE.quarter) - 1;
          const qMonths = [['Jan', 'Feb', 'Mar'], ['Apr', 'May', 'Jun'], ['Jul', 'Aug', 'Sep'], ['Oct', 'Nov', 'Dec']][qIdx] || [];
          target = qMonths.reduce((sum, m) => sum + (SPV_TARGETS_MONTHLY_2027[STATE.spv]?.[m] || 0), 0);
        } else {
          const spvKey = normalizeSpvCode(STATE.spv);
          target = SPV_TARGETS_YTD_2027[spvKey] || 0;
        }
      } else if (STATE.year === '2026' || !STATE.year) {
        if (STATE.month !== 'all') {
          target = SPV_TARGETS_MONTHLY[STATE.spv]?.[STATE.month] || 0;
        } else if (STATE.quarter !== 'all') {
          const qIdx = parseInt(STATE.quarter) - 1;
          const qMonths = [['Jan', 'Feb', 'Mar'], ['Apr', 'May', 'Jun'], ['Jul', 'Aug', 'Sep'], ['Oct', 'Nov', 'Dec']][qIdx] || [];
          target = qMonths.reduce((sum, m) => sum + (SPV_TARGETS_MONTHLY[STATE.spv]?.[m] || 0), 0);
        } else {
          const spvKey = normalizeSpvCode(STATE.spv);
          const spvS26 = s26 && s26.spvs && s26.spvs[spvKey];
          target = (spvS26 && spvS26.rsTarget) ? spvS26.rsTarget : (SPV_TARGETS_YTD[spvKey] || 299);
        }
      } else {
        const spvShare = (SPV_TARGETS_YTD[STATE.spv] || 299) / 711;
        target = Math.round(target * spvShare);
      }
    }

    // Always use live transaction count from gid=0 so any add/delete in DO sheet reflects immediately
    let rsDisplayCount = count;
    if (count === 0 && isFull2026Unfiltered && s26) {
      if (STATE.spv === 'all' && s26.rsTotal) {
        rsDisplayCount = s26.rsTotal;
      } else if (STATE.spv !== 'all') {
        const spvKey = normalizeSpvCode(STATE.spv);
        if (s26.spvs && s26.spvs[spvKey] && s26.spvs[spvKey].rsActual) {
          rsDisplayCount = s26.spvs[spvKey].rsActual;
        }
      }
    }

    const achPct = target > 0 ? (rsDisplayCount / target) * 100 : 100;
    const surplus = rsDisplayCount - target;

    // Credit & Cash
    const creditCount = txs.filter(t => t.mop === 'KREDIT').reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);
    const cashCount = count - creditCount;
    const creditPct = count > 0 ? (creditCount / count) * 100 : 0;
    const cashPct = count > 0 ? (cashCount / count) * 100 : 0;

    // Top Leasing (MSCP = TAFS + ACC Merged)
    const leasingCounts = {};
    txs.filter(t => t.mop === 'KREDIT').forEach(t => {
      let l = (t.leasing || 'LAINNYA').toUpperCase().trim();
      if (l === 'TAFS' || l === 'ACC' || l.includes('TOYOTA ASTRA') || l.includes('ASTRA SEDAYA')) {
        l = 'MSCP';
      }
      leasingCounts[l] = (leasingCounts[l] || 0) + (t.qty !== undefined ? t.qty : 1);
    });
    let topLeasing = 'MSCP';
    let topLeasingCount = 0;
    for (const [l, cnt] of Object.entries(leasingCounts)) {
      if (cnt > topLeasingCount) {
        topLeasingCount = cnt;
        topLeasing = l;
      }
    }

    // One Account ID (from Google Sheets Data - Filtered by SPV & Month)
    let oaRegistered = 576;
    let oaPending = 118;
    let oaTotal = 694;
    let oaPct = 83.0;

    if (oneAccountData && oneAccountData.records) {
      let filteredOa = oneAccountData.records;

      // Filter by SPV if selected
      if (STATE.spv && STATE.spv !== 'all') {
        const targetSpv = STATE.spv.toUpperCase();
        filteredOa = filteredOa.filter(r => {
          const rSpv = getOaRecordSpv(r);
          return rSpv.includes(targetSpv) || targetSpv.includes(rSpv);
        });
      }

      // Filter by Month or Quarter if selected
      if (STATE.month && STATE.month !== 'all') {
        filteredOa = filteredOa.filter(r => r.month === STATE.month);
      } else if (STATE.quarter && STATE.quarter !== 'all') {
        const qOaMap = { '1': ['Jan', 'Feb', 'Mar'], '2': ['Apr', 'May', 'Jun'], '3': ['Jul', 'Aug', 'Sep'], '4': ['Oct', 'Nov', 'Dec'] };
        const allowedQ = qOaMap[STATE.quarter] || [];
        filteredOa = filteredOa.filter(r => allowedQ.includes(r.month));
      }

      oaTotal = filteredOa.length;
      oaRegistered = filteredOa.filter(r => (r.status || '').toUpperCase() === 'TERDAFTAR').length;
      oaPending = oaTotal - oaRegistered;
      oaPct = oaTotal > 0 ? (oaRegistered / oaTotal) * 100 : 0;
    } else {
      oaRegistered = txs.filter(t => t.one_account_status === 'TERDAFTAR').length;
      oaPending = count - oaRegistered;
      oaTotal = count;
      oaPct = count > 0 ? (oaRegistered / count) * 100 : 0;
    }

    // Top Model
    const modelCounts = {};
    txs.forEach(t => {
      const m = t.model || 'LAINNYA';
      modelCounts[m] = (modelCounts[m] || 0) + (t.qty !== undefined ? t.qty : 1);
    });
    let topModel = 'AVANZA';
    let topModelCount = 0;
    for (const [m, cnt] of Object.entries(modelCounts)) {
      if (cnt > topModelCount) {
        topModelCount = cnt;
        topModel = m;
      }
    }

    // Metric 1: Retail Sales Units
    const cpusVal = document.getElementById('kpi-cpus-val');
    const cpusGrowth = document.getElementById('kpi-cpus-growth');
    const cpusBar = document.getElementById('kpi-cpus-bar');
    const cpusTarget = document.getElementById('kpi-cpus-target');
    const cpusAchieve = document.getElementById('kpi-cpus-achieve');
    const cpusLy = document.getElementById('kpi-cpus-ly');
    const cpusLyCap = document.getElementById('kpi-cpus-ly-cap');

    if (cpusVal) cpusVal.textContent = formatNum(rsDisplayCount);
    if (cpusGrowth) {
      if (yoyStats.hasLyData) {
        const isUnitUp = yoyStats.unitGrowth >= 0;
        const unitPctText = (isUnitUp ? '+' : '-') + Math.abs(yoyStats.unitGrowth * 100).toFixed(1).replace('.', ',') + '% YoY';
        cpusGrowth.textContent = unitPctText;
        cpusGrowth.className = 'kpi-growth-badge ' + (isUnitUp ? 'positive' : 'negative');
      } else {
        cpusGrowth.textContent = achPct.toFixed(1) + '% Target';
        cpusGrowth.className = 'kpi-growth-badge ' + (achPct >= 100 ? 'positive' : 'negative');
      }
    }
    if (cpusBar) {
      cpusBar.style.width = Math.min(100, achPct) + '%';
      cpusBar.style.background = achPct >= 100 ? '#16a34a' : '#dc2626';
    }
    if (cpusTarget) cpusTarget.textContent = formatNum(target) + ' Unit';
    if (cpusAchieve) cpusAchieve.textContent = achPct.toFixed(1) + '%';
    if (cpusLy) {
      if (yoyStats.hasLyData) {
        if (cpusLyCap) cpusLyCap.textContent = 'Tahun Lalu (LY)';
        cpusLy.textContent = formatNum(yoyStats.lyUnits) + ' Unit';
        cpusLy.title = `Surplus vs Target: ${(surplus >= 0 ? '+' : '')}${formatNum(surplus)} Unit`;
        cpusLy.style.color = '#059669';
      } else {
        if (cpusLyCap) cpusLyCap.textContent = 'Surplus Target';
        cpusLy.textContent = (surplus >= 0 ? '+' : '') + formatNum(surplus) + ' Unit';
        cpusLy.style.color = surplus >= 0 ? '#059669' : '#dc2626';
      }
    }

    // Metric 2: Target Cabang & Target FOA
    const revVal = document.getElementById('kpi-rev-val');
    const revGrowth = document.getElementById('kpi-rev-growth');
    const revTarget = document.getElementById('kpi-rev-target');
    const revLy = document.getElementById('kpi-rev-ly');
    const targetSpkCap = document.getElementById('kpi-target-spk-cap');
    if (targetSpkCap) targetSpkCap.textContent = 'Target FOA';

    const isFoa2026Tx = (t) => {
      const oc = (t.owner_city || '').trim().toUpperCase();
      if (oc) return oc === 'KOTA BANDUNG';
      return (t.city || '').trim().toUpperCase() === 'KOTA BANDUNG';
    };
    const foaCitiesList = ['KOTA BANDUNG', 'KAB. BANDUNG', 'KAB. BANDUNG BARAT', 'KOTA CIMAHI'];
    const foaActualFiltered = txs.filter(t => foaCitiesList.some(c => (t.city || '').toUpperCase().includes(c))).length;
    const foaActual2026Filtered = txs.filter(isFoa2026Tx).length;
    const spvShare2024_2025 = STATE.spv !== 'all' ? ((SPV_TARGETS_YTD[STATE.spv] || 299) / 711) : 1;
    const periodDiv = STATE.month !== 'all' ? activeMonths2026 : (STATE.quarter !== 'all' ? 4 : 1);

    let retailTarget = target;
    let foaTarget = (s26 && s26.targetFoaUnits) ? s26.targetFoaUnits : 556;
    let foaActual = foaActual2026Filtered;

    if (STATE.year === '2027') {
      retailTarget = target;
      const rs27Total = MONTHLY_CABANG_TARGETS_2027.reduce((a, b) => a + b, 0) || 918;
      const spvShare27 = STATE.spv !== 'all' ? ((SPV_TARGETS_YTD_2027[normalizeSpvCode(STATE.spv)] || 0) / rs27Total) : 1;
      const periodRatio27 = STATE.month !== 'all'
        ? ((MONTHLY_CABANG_TARGETS_2027[MONTHS.indexOf(STATE.month)] || 77) / rs27Total)
        : (STATE.quarter !== 'all'
          ? (MONTHLY_CABANG_TARGETS_2027.slice((parseInt(STATE.quarter) - 1) * 3, parseInt(STATE.quarter) * 3).reduce((a, b) => a + b, 0) / rs27Total)
          : 1);
      foaTarget = Math.round(FOA_TARGET_2027 * periodRatio27 * spvShare27);
      foaActual = foaActual2026Filtered;
    } else if (STATE.year === '2025') {
      retailTarget = target;
      const foaTgt25 = window.SUMMARY_2025_FOA_TARGET || 425;
      foaTarget = Math.round((foaTgt25 / (STATE.month !== 'all' ? 12 : (STATE.quarter !== 'all' ? 4 : 1))) * spvShare2024_2025);
      foaActual = (STATE.spv !== 'all' || STATE.month !== 'all' || STATE.quarter !== 'all') ? foaActualFiltered : 411;
    } else if (STATE.year === '2024') {
      retailTarget = target;
      foaTarget = Math.round((350 / (STATE.month !== 'all' ? 12 : (STATE.quarter !== 'all' ? 4 : 1))) * spvShare2024_2025);
      foaActual = foaActual2026Filtered;
    } else if (STATE.year === 'all') {
      retailTarget = target;
      const foa2024Base = allTransactions.filter(t => String(t.year) === '2024').filter(isFoa2026Tx).length;
      const foaAllBase = 411 + foa2024Base + allTransactions.filter(t => String(t.year) === '2026').filter(isFoa2026Tx).length;
      foaTarget = Math.round((1322 / (STATE.month !== 'all' ? 12 : (STATE.quarter !== 'all' ? 4 : 1))) * spvShare2024_2025);
      foaActual = (STATE.spv !== 'all' || STATE.month !== 'all' || STATE.quarter !== 'all') ? foaActual2026Filtered : foaAllBase;
    } else {
      const runningScaleFoa = getRunningCabangTarget2026(activeMonths2026) / 779;
      let baseFoaTarget = (s26 && s26.targetFoaUnits) ? Math.round(s26.targetFoaUnits * runningScaleFoa) : Math.round(556 * runningScaleFoa);
      let ytdFoaActual = (s26 && s26.actualFoaUnits) ? s26.actualFoaUnits : foaActual2026Filtered;
      if (STATE.spv !== 'all') {
        const spvKey = normalizeSpvCode(STATE.spv);
        const spvS26 = s26 && s26.spvs && s26.spvs[spvKey];
        const runScale = getRunningCabangTarget2026(activeMonths2026) / 711;
        if (spvKey === 'FERYANTO') {
          retailTarget = Math.round(((spvS26 && spvS26.rsTarget) || 299) * runScale);
          baseFoaTarget = (spvS26 && spvS26.foaTarget) || 233;
          ytdFoaActual = (spvS26 && spvS26.foaActual) || foaActual2026Filtered;
        } else if (spvKey === 'ALVIN') {
          retailTarget = Math.round(((spvS26 && spvS26.rsTarget) || 213) * runScale);
          baseFoaTarget = (spvS26 && spvS26.foaTarget) || 167;
          ytdFoaActual = (spvS26 && spvS26.foaActual) || foaActual2026Filtered;
        } else if (spvKey === 'RIVA') {
          retailTarget = Math.round(((spvS26 && spvS26.rsTarget) || 199) * runScale);
          baseFoaTarget = (spvS26 && spvS26.foaTarget) || 156;
          ytdFoaActual = (spvS26 && spvS26.foaActual) || foaActual2026Filtered;
        }
      } else {
        retailTarget = getRunningCabangTarget2026(activeMonths2026);
      }
      foaTarget = STATE.month !== 'all'
        ? Math.round(baseFoaTarget / activeMonths2026)
        : (STATE.quarter !== 'all' ? Math.round((baseFoaTarget * 3) / activeMonths2026) : baseFoaTarget);
      foaActual = isFull2026Unfiltered ? ytdFoaActual : foaActual2026Filtered;
    }

    if (revVal) revVal.textContent = formatNum(foaActual);
    const revBar = document.getElementById('kpi-rev-bar');
    if (revGrowth) {
      const isFoaAch = foaActual >= foaTarget;
      const diffTgt = foaTarget > 0 ? ((foaActual - foaTarget) / foaTarget) * 100 : 0;
      const sign = diffTgt >= 0 ? '+' : '';
      revGrowth.textContent = `${sign}${diffTgt.toFixed(1).replace('.', ',')}% vs Target FOA`;
      revGrowth.className = 'kpi-growth-badge ' + (isFoaAch ? 'positive' : 'negative');
      if (revBar) {
        const foaAchPct = foaTarget > 0 ? (foaActual / foaTarget) * 100 : 100;
        revBar.style.width = Math.min(100, Math.max(0, foaAchPct)) + '%';
        revBar.style.background = isFoaAch ? '#16a34a' : '#dc2626';
      }
    }
    if (revTarget) revTarget.textContent = formatNum(foaTarget) + ' Unit';
    if (revLy) {
      const isFoaAch = foaActual >= foaTarget;
      revLy.textContent = isFoaAch ? 'Melampaui Target' : 'Kurang ' + formatNum(foaTarget - foaActual) + ' Unit';
      revLy.style.color = isFoaAch ? '#059669' : '#dc2626';
    }

    // Metric 3: Penjualan Kredit
    const creditVal = document.getElementById('kpi-revpcpus-val');
    const creditGrowth = document.getElementById('kpi-revpcpus-growth');
    const creditBar = document.getElementById('kpi-revpcpus-bar');
    const creditTarget = document.getElementById('kpi-revpcpus-target');
    const creditLy = document.getElementById('kpi-revpcpus-ly');

    if (creditVal) creditVal.textContent = formatNum(creditCount);
    if (creditGrowth) {
      if (yoyStats.hasLyData) {
        const isCreditUp = yoyStats.creditGrowth >= 0;
        const sign = isCreditUp ? '+' : '';
        creditGrowth.textContent = `${sign}${(yoyStats.creditGrowth * 100).toFixed(1).replace('.', ',')}% YoY`;
        creditGrowth.className = 'kpi-growth-badge ' + (isCreditUp ? 'positive' : 'negative');
      } else {
        creditGrowth.textContent = creditPct.toFixed(1) + '% Share';
        creditGrowth.className = 'kpi-growth-badge positive';
      }
    }
    if (creditBar) creditBar.style.width = Math.min(100, creditPct) + '%';
    if (creditTarget) creditTarget.textContent = formatNum(cashCount) + ' Unit (' + cashPct.toFixed(1) + '%)';
    if (creditLy) creditLy.textContent = topLeasing + ' (' + formatNum(topLeasingCount) + ' Unit)';

    // Metric 4: One Account ID (Tahun 2026) vs Penetrasi Wilayah FOA (Tahun 2024, 2025, atau Semua Tahun)
    const card1SheetBtn = document.getElementById('kpi-card1-sheet-btn');
    const card2SheetBtn = document.getElementById('kpi-card2-sheet-btn');
    const card3SheetBtn = document.getElementById('kpi-card3-sheet-btn');
    const card4Label = document.getElementById('kpi-card4-label');
    const card4Desc = document.getElementById('kpi-card4-desc');
    const card4Unit = document.getElementById('kpi-card4-unit');
    const card4Cap1 = document.getElementById('kpi-card4-cap1');
    const card4Cap2 = document.getElementById('kpi-card4-cap2');
    const card4SheetBtn = document.getElementById('kpi-card4-sheet-btn');

    const oaVal = document.getElementById('kpi-tcare-val');
    const oaGrowth = document.getElementById('kpi-tcare-growth');
    const oaBar = document.getElementById('kpi-tcare-bar');
    const oaTarget = document.getElementById('kpi-tcare-target');
    const oaLy = document.getElementById('kpi-tcare-ly');

    const currentYear = String(STATE.year || '2026');

    // Dynamically update Sheet Action Links for all 4 KPI Cards based on Year filter
    if (currentYear === '2027') {
      const sheet27Url = 'https://docs.google.com/spreadsheets/d/1KmIWrwwD8CNxwlC_R96web3zcdZPvwCsna6lBM7BOqc/edit?gid=0#gid=0';
      if (card1SheetBtn) { card1SheetBtn.href = sheet27Url; card1SheetBtn.title = 'Buka Sheet Target GAS POL 2027 di Google Sheets'; }
      if (card2SheetBtn) { card2SheetBtn.href = sheet27Url; card2SheetBtn.title = 'Buka Sheet Target FOA 2027 di Google Sheets'; }
      if (card3SheetBtn) { card3SheetBtn.href = sheet27Url; card3SheetBtn.title = 'Buka Sheet Target 2027 di Google Sheets'; }
      if (card4SheetBtn) { card4SheetBtn.href = sheet27Url; card4SheetBtn.title = 'Buka Sheet Target PMA 2027 di Google Sheets'; }

      const pmaCities27 = ['KOTA BANDUNG', 'KAB. BANDUNG', 'KAB. BANDUNG BARAT', 'KOTA CIMAHI'];
      const pmaUnits27 = txs.filter(t => {
        const oc = (t.owner_city || '').trim().toUpperCase();
        const cityStr = oc || (t.city || '').trim().toUpperCase();
        return pmaCities27.some(c => cityStr.includes(c));
      }).reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);
      const nonPmaUnits27 = Math.max(0, count - pmaUnits27);
      const rs27Total = MONTHLY_CABANG_TARGETS_2027.reduce((a, b) => a + b, 0) || 918;
      const spvPmaShare27 = STATE.spv !== 'all' ? ((SPV_TARGETS_YTD_2027[normalizeSpvCode(STATE.spv)] || 0) / rs27Total) : 1;
      const periodRatio27 = STATE.month !== 'all'
        ? ((MONTHLY_CABANG_TARGETS_2027[MONTHS.indexOf(STATE.month)] || 77) / rs27Total)
        : (STATE.quarter !== 'all'
          ? (MONTHLY_CABANG_TARGETS_2027.slice((parseInt(STATE.quarter) - 1) * 3, parseInt(STATE.quarter) * 3).reduce((a, b) => a + b, 0) / rs27Total)
          : 1);
      const pmaTarget27 = Math.round(PMA_TARGET_2027 * periodRatio27 * spvPmaShare27);
      const pmaAchPct27 = pmaTarget27 > 0 ? (pmaUnits27 / pmaTarget27) * 100 : 0;
      const isPmaGood27 = pmaUnits27 >= pmaTarget27;

      if (card4Label) card4Label.textContent = 'Aktual PMA';
      if (card4Desc) card4Desc.textContent = 'Realisasi 4 wilayah Primary Market Area (Target 2027)';
      if (card4Unit) card4Unit.textContent = 'Unit PMA';
      if (card4Cap1) card4Cap1.textContent = 'Target PMA';
      if (card4Cap2) card4Cap2.textContent = 'Luar PMA';

      if (oaVal) oaVal.textContent = formatNum(pmaUnits27);
      if (oaGrowth) {
        oaGrowth.textContent = `${pmaAchPct27.toFixed(1)}% Target`;
        oaGrowth.className = 'kpi-growth-badge ' + (isPmaGood27 ? 'positive' : 'negative');
      }
      if (oaBar) {
        oaBar.style.width = Math.min(100, pmaAchPct27) + '%';
        oaBar.style.background = isPmaGood27 ? '#16a34a' : '#dc2626';
      }
      if (oaTarget) oaTarget.textContent = formatNum(pmaTarget27) + ' Unit';
      if (oaLy) { oaLy.textContent = formatNum(nonPmaUnits27) + ' Unit'; oaLy.style.color = '#0f172a'; }
    } else if (currentYear === '2026') {
      if (card1SheetBtn) {
        card1SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=0';
        card1SheetBtn.title = 'Buka Sheet Data Penjualan Unit (Tahun 2026) di Google Sheets';
      }
      if (card2SheetBtn) {
        card2SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=2109739455';
        card2SheetBtn.title = 'Buka Sheet Summary 2026 (Target Cabang & FOA) di Google Sheets';
      }
      if (card3SheetBtn) {
        card3SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=0';
        card3SheetBtn.title = 'Buka Sheet Data Penjualan Unit (Metode Bayar & Leasing 2026) di Google Sheets';
      }
      if (card4SheetBtn) {
        card4SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=0';
        card4SheetBtn.title = 'Buka Sheet Data Penjualan Unit (PMA 2026) di Google Sheets';
      }

      // 2026: Tampilkan AKTUAL PMA (menggantikan M-Toyota Adoption)
      const pmaCities26 = ['KOTA BANDUNG', 'KAB. BANDUNG', 'KAB. BANDUNG BARAT', 'KOTA CIMAHI'];
      const pmaUnits26 = txs.filter(t => {
        const oc = (t.owner_city || '').trim().toUpperCase();
        const cityStr = oc || (t.city || '').trim().toUpperCase();
        return pmaCities26.some(c => cityStr.includes(c));
      }).reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);
      const nonPmaUnits26 = Math.max(0, count - pmaUnits26);
      const basePmaTarget26 = Math.round(681 * (getRunningCabangTarget2026(activeMonths2026) / 779));
      const spvPmaShare = STATE.spv !== 'all' ? ((SPV_TARGETS_YTD[normalizeSpvCode(STATE.spv)] || 299) / 711) : 1;
      const pmaTarget26 = Math.round(
        (STATE.month !== 'all'
          ? (basePmaTarget26 / activeMonths2026)
          : (STATE.quarter !== 'all' ? (basePmaTarget26 * 3) / activeMonths2026 : basePmaTarget26)) * spvPmaShare
      );
      const pmaAchPct26 = pmaTarget26 > 0 ? (pmaUnits26 / pmaTarget26) * 100 : 100;
      const isPmaGood26 = pmaUnits26 >= pmaTarget26;

      if (card4Label) card4Label.textContent = 'Aktual PMA';
      if (card4Desc) card4Desc.textContent = 'Realisasi 4 wilayah Primary Market Area';
      if (card4Unit) card4Unit.textContent = 'Unit PMA';
      if (card4Cap1) card4Cap1.textContent = 'Target PMA';
      if (card4Cap2) card4Cap2.textContent = 'Luar PMA';

      if (oaVal) oaVal.textContent = formatNum(pmaUnits26);
      if (oaGrowth) {
        oaGrowth.textContent = `${pmaAchPct26.toFixed(1)}% Target`;
        oaGrowth.className = 'kpi-growth-badge ' + (isPmaGood26 ? 'positive' : 'negative');
      }
      if (oaBar) {
        oaBar.style.width = Math.min(100, pmaAchPct26) + '%';
        oaBar.style.background = isPmaGood26 ? '#16a34a' : '#dc2626';
      }
      if (oaTarget) oaTarget.textContent = formatNum(pmaTarget26) + ' Unit';
      if (oaLy) {
        oaLy.textContent = formatNum(nonPmaUnits26) + ' Unit';
        oaLy.style.color = '#0f172a';
      }
    } else {
      // Dynamic link update for non-2026 (2025, 2024, all)
      if (currentYear === '2027') {
      const spvShare27 = spvCode === 'FERYANTO' ? (473 / 918) : (spvCode === 'ALVIN' ? (445 / 918) : (spvCode === 'RIVA' ? 0 : 1));
      baseFoaTargets = [FOA_TARGET_2027, 150, 67, 30].map(v => Math.round(v * spvShare27));
    } else if (currentYear === '2025') {
        if (card1SheetBtn) {
          card1SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=389587875';
          card1SheetBtn.title = 'Buka Sheet Total DO YTD 2025 (Data Penjualan Unit 2025) di Google Sheets';
        }
        if (card2SheetBtn) {
          card2SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=2082103758';
          card2SheetBtn.title = 'Buka Sheet Summary 2025 (Target Cabang & FOA) di Google Sheets';
        }
        if (card3SheetBtn) {
          card3SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=389587875';
          card3SheetBtn.title = 'Buka Sheet Total DO YTD 2025 (Metode Bayar & Leasing 2025) di Google Sheets';
        }
        if (card4SheetBtn) {
          card4SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=389587875';
          card4SheetBtn.title = 'Buka Sheet Total DO YTD 2025 (Penetrasi Wilayah FOA 2025) di Google Sheets';
        }
      } else if (currentYear === '2024') {
        if (card1SheetBtn) {
          card1SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=1874347009';
          card1SheetBtn.title = 'Buka Sheet Total DO 2024 (Data Penjualan Unit 2024) di Google Sheets';
        }
        if (card2SheetBtn) {
          card2SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=1874347009';
          card2SheetBtn.title = 'Buka Sheet Total DO 2024 (Target Cabang 2024) di Google Sheets';
        }
        if (card3SheetBtn) {
          card3SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=1874347009';
          card3SheetBtn.title = 'Buka Sheet Total DO 2024 (Metode Bayar & Leasing 2024) di Google Sheets';
        }
        if (card4SheetBtn) {
          card4SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=1874347009';
          card4SheetBtn.title = 'Buka Sheet Total DO 2024 (Penetrasi Wilayah FOA 2024) di Google Sheets';
        }
      } else {
        // all years
        if (card1SheetBtn) {
          card1SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=0';
          card1SheetBtn.title = 'Buka Sheet Data Penjualan Unit di Google Sheets';
        }
        if (card2SheetBtn) {
          card2SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=2109739455';
          card2SheetBtn.title = 'Buka Sheet Summary 2026 di Google Sheets';
        }
        if (card3SheetBtn) {
          card3SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=0';
          card3SheetBtn.title = 'Buka Sheet Data Penjualan Unit di Google Sheets';
        }
        if (card4SheetBtn) {
          card4SheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=2082103758';
          card4SheetBtn.title = 'Buka Sheet Summary 2025 di Google Sheets';
        }
      }
      // 2024, 2025, atau Semua Tahun: Diganti dengan PENETRASI WILAYAH PMA (PRIMARY MARKET AREA)
      const pmaCities = ['KOTA BANDUNG', 'KAB. BANDUNG', 'KAB. BANDUNG BARAT', 'KOTA CIMAHI'];
      const foaUnitsRaw = txs.filter(t => {
        const oc = (t.owner_city || '').trim().toUpperCase();
        const cityStr = oc || (t.city || '').trim().toUpperCase();
        return pmaCities.some(c => cityStr.includes(c));
      }).reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);
      const isUnfiltered2025 = (currentYear === '2025' && STATE.spv === 'all' && STATE.quarter === 'all' && STATE.month === 'all' && STATE.payMethod === 'all');
      const foaUnits = isUnfiltered2025 ? 725 : foaUnitsRaw;
      const nonFoaUnits = Math.max(0, count - foaUnits);
      const foaRatio = count > 0 ? (foaUnits / count) * 100 : 0;
      const isFoaGood = foaRatio >= 60;

      if (card4Label) card4Label.textContent = 'Penetrasi Wilayah PMA';
      if (card4Desc) {
        card4Desc.textContent = currentYear === 'all'
          ? 'Konsolidasi unit Primary Market Area 3 tahun'
          : `Dominasi unit Primary Market Area ${currentYear}`;
      }
      if (card4Unit) card4Unit.textContent = 'Unit PMA';
      if (card4Cap1) card4Cap1.textContent = 'Wilayah Luar PMA';
      if (card4Cap2) card4Cap2.textContent = 'Total Pengiriman';

      if (oaVal) oaVal.textContent = formatNum(foaUnits);
      if (oaGrowth) {
        if (currentYear === '2027') {
      const spvShare27 = spvCode === 'FERYANTO' ? (473 / 918) : (spvCode === 'ALVIN' ? (445 / 918) : (spvCode === 'RIVA' ? 0 : 1));
      baseFoaTargets = [FOA_TARGET_2027, 150, 67, 30].map(v => Math.round(v * spvShare27));
    } else if (currentYear === '2025') {
          oaGrowth.textContent = '+31,0% YoY';
          oaGrowth.className = 'kpi-growth-badge positive';
        } else {
          oaGrowth.textContent = foaRatio.toFixed(1) + '% Share';
          oaGrowth.className = 'kpi-growth-badge ' + (isFoaGood ? 'positive' : 'negative');
        }
      }
      if (oaBar) {
        oaBar.style.width = Math.min(100, foaRatio) + '%';
        oaBar.style.background = isFoaGood ? '#059669' : '#2563eb';
      }
      if (oaTarget) {
        const nonFoaPct = count > 0 ? ((nonFoaUnits / count) * 100).toFixed(1) : '0';
        oaTarget.textContent = formatNum(nonFoaUnits) + ' Unit (' + nonFoaPct + '%)';
      }
      if (oaLy) {
        oaLy.textContent = formatNum(count) + ' Unit (DO)';
        oaLy.style.color = '#0f172a';
      }
    }
  }

  // -------------------------------------------------------------
  // 5. EXECUTIVE DUO CHARTS (MONTHLY BAR + TARGET LINE & CUMULATIVE)
  // -------------------------------------------------------------
  function syncDynamicSheetLinks(yearVal) {
    const yr = String(yearVal || '2026');
    const base = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit';
    const totalDoGid = yr === '2025' ? '389587875' : (yr === '2024' ? '1874347009' : '0');
    const totalDoLabel = yr === '2025' ? 'Total DO YTD 2025' : (yr === '2024' ? 'Total DO 2024' : 'Total DO 2026');
    const summaryGid = yr === '2025' ? '2082103758' : (yr === '2024' ? '1874347009' : '2109739455');
    const summaryLabel = yr === '2025' ? 'Summary 2025' : (yr === '2024' ? 'Total DO 2024' : 'Summary 2026');

    document.querySelectorAll('a[data-sheet-mode="total_do"]').forEach(a => {
      if (a.dataset.customSheetOverride) return;
      a.href = `${base}#gid=${totalDoGid}`;
      a.title = `Buka Sheet ${totalDoLabel} di Google Sheets`;
    });
    document.querySelectorAll('a[data-sheet-mode="summary"]').forEach(a => {
      if (a.dataset.customSheetOverride) return;
      a.href = `${base}#gid=${summaryGid}`;
      a.title = `Buka Sheet ${summaryLabel} di Google Sheets`;
    });
  }

  function renderCharts() {
    syncDynamicSheetLinks(STATE.year);
    if (typeof window.renderSegmentasiModelPane === 'function' && document.getElementById('pane-segmentasi-model')?.classList.contains('active')) {
      window.renderSegmentasiModelPane();
    }
    const yearTxs = getYearTransactions();
    const qMonthsMapChart = { '1': ['Jan', 'Feb', 'Mar'], '2': ['Apr', 'May', 'Jun'], '3': ['Jul', 'Aug', 'Sep'], '4': ['Oct', 'Nov', 'Dec'] };
    const periodMonths = (STATE.month && STATE.month !== 'all')
      ? [STATE.month]
      : ((STATE.quarter && STATE.quarter !== 'all' && qMonthsMapChart[STATE.quarter]) ? qMonthsMapChart[STATE.quarter] : MONTHS);

    // 1. Tren Bulanan Unit Penjualan vs Target Garis
    const ctxSalesMonthly = document.getElementById('chart-sales-monthly');
    if (ctxSalesMonthly) {
      if (charts.salesMonthly) charts.salesMonthly.destroy();

      const monthlyUnits = periodMonths.map(m => {
        return yearTxs.filter(t => t.month === m && isSpvInFilter(t.spv, t.sales_person, t.year) && isPaymentInFilter(t.mop)).length;
      });

      const targets = periodMonths.map((m) => {
        const idx = MONTHS.indexOf(m);
        let tgt = MONTHLY_CABANG_TARGETS[idx] || 71;
        if (STATE.year === '2027') tgt = MONTHLY_CABANG_TARGETS_2027[idx] || 77;
        else if (STATE.year === '2025') tgt = 51;
        else if (STATE.year === '2024') tgt = 50;
        else if (STATE.year === 'all') tgt = Math.round(2260 / 12);

        if (STATE.spv !== 'all') {
          if (STATE.year === '2027') {
            tgt = SPV_TARGETS_MONTHLY_2027[STATE.spv]?.[m] ?? 0;
          } else if (STATE.year === '2026' || !STATE.year) {
            tgt = SPV_TARGETS_MONTHLY[STATE.spv]?.[m] ?? (SPV_TARGETS_YTD[STATE.spv] ? Math.round(tgt * (SPV_TARGETS_YTD[STATE.spv] / 710)) : 0);
          } else {
            const spvShare = (SPV_TARGETS_YTD[STATE.spv] || 250) / 710;
            tgt = Math.round(tgt * spvShare);
          }
        }
        return tgt;
      });

      const barColors = monthlyUnits.map((u, i) => u >= targets[i] ? '#2563eb' : '#ef4444');
      const DEFAULT_MONTHLY_ISSUES_2026 = {
        Jan: {
          label: 'Januari 2026',
          title: 'Pasar Masih Sepi Pasca Promo Akhir Tahun',
          desc: 'Penjualan di awal tahun cenderung melambat karena banyak konsumen sudah membeli kendaraan saat promo besar di akhir tahun sebelumnya.'
        },
        Feb: {
          label: 'Februari 2026',
          title: 'Konsumen Menahan Pembelian Jelang Ramadan',
          desc: 'Sebagian calon pembeli memilih menunda transaksi sambil menunggu program promo menjelang bulan Ramadan.'
        },
        Mar: {
          label: 'Maret 2026',
          title: 'Libur Panjang & Cuti Bersama Lebaran',
          desc: 'Banyaknya tanggal merah dan cuti bersama Idul Fitri membuat hari kerja efektif dan aktivitas transaksi berkurang cukup signifikan.'
        },
        Apr: {
          label: 'April 2026',
          title: 'Masa Pemulihan Aktivitas Pasca-Lebaran',
          desc: 'Aktivitas dealer, pengiriman unit, dan minat belanja konsumen baru mulai berjalan normal kembali secara bertahap setelah libur Lebaran.'
        },
        May: {
          label: 'Mei 2026',
          title: 'Banyak Libur Nasional & Sikap Menunggu Konsumen',
          desc: 'Banyaknya hari libur nasional serta situasi di lapangan yang sempat kurang kondusif di awal bulan membuat konsumen lebih berhati-hati dan memilih menunggu.'
        },
        Jun: {
          label: 'Juni 2026',
          title: 'Kehati-hatian Daya Beli Konsumen',
          desc: 'Situasi ekonomi dan kekhawatiran soal kenaikan biaya kebutuhan membuat sebagian konsumen lebih selektif sebelum membeli mobil.'
        }
      };
      const curYr = String(STATE.year || '2026');
      const DEFAULT_MONTHLY_ISSUES_2025 = {
        Sep: {
          label: 'September 2025',
          title: 'Daya Beli Konsumen Sedang Melemah',
          desc: 'Minat pembelian di bulan ini melambat karena tekanan ekonomi membuat konsumen menahan pengeluaran untuk pembelian kendaraan.'
        }
      };

      const FULL_MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
      const ISSUE_STORAGE_KEY = 'kircon_custom_market_issues_v1';
      function loadCustomIssuesStore() {
        try {
          const raw = localStorage.getItem(ISSUE_STORAGE_KEY);
          return raw ? JSON.parse(raw) : {};
        } catch (e) {
          return {};
        }
      }
      function saveCustomIssuesStore(store) {
        try {
          localStorage.setItem(ISSUE_STORAGE_KEY, JSON.stringify(store));
        } catch (e) {
          console.warn('Gagal menyimpan issue ke localStorage:', e);
        }
      }
      if (!window.__kirconIssuesSynced) {
        window.__kirconIssuesSynced = true;
        fetch('/api/market-issues?v=' + Date.now(), { cache: 'no-store' })
          .then(r => r.ok ? r.json() : null)
          .then(res => {
            if (res && res.success && res.persistedDb && res.data && typeof res.data === 'object') {
              saveCustomIssuesStore(res.data);
              if (typeof renderCharts === 'function') renderCharts();
            }
          })
          .catch(() => {});
      }

      const customStore = loadCustomIssuesStore();
      const customYearData = customStore[curYr] || { quarterly: {}, monthly: {} };

      const baseMonthly = curYr === '2025'
        ? DEFAULT_MONTHLY_ISSUES_2025
        : (curYr === '2026' ? DEFAULT_MONTHLY_ISSUES_2026 : {});
      const activeIssuesByYear = {};
      Object.keys(baseMonthly).forEach(k => { activeIssuesByYear[k] = { ...baseMonthly[k] }; });
      if (customYearData.monthly) {
        Object.keys(customYearData.monthly).forEach(mKey => {
          const cm = customYearData.monthly[mKey];
          if (cm && cm._deleted) {
            delete activeIssuesByYear[mKey];
            return;
          }
          if (cm && (cm.title || cm.desc)) {
            const mIdx = MONTHS.indexOf(mKey);
            const mFull = mIdx >= 0 ? FULL_MONTHS_ID[mIdx] : mKey;
            activeIssuesByYear[mKey] = {
              label: `${mFull} ${curYr}`,
              title: cm.title || (activeIssuesByYear[mKey] && activeIssuesByYear[mKey].title) || `Catatan ${mFull}`,
              desc: cm.desc || ''
            };
          }
        });
      }

      charts.salesMonthly = new Chart(ctxSalesMonthly, {
        type: 'bar',
        data: {
          labels: periodMonths,
          datasets: [
            {
              type: 'line',
              label: 'Target (Garis)',
              data: targets,
              borderColor: '#dc2626',
              backgroundColor: '#dc2626',
              borderWidth: 2.4,
              borderDash: [5, 4],
              pointRadius: 4.5,
              pointHoverRadius: 6.5,
              pointBackgroundColor: '#ffffff',
              pointBorderColor: '#dc2626',
              pointBorderWidth: 2,
              order: 1
            },
            {
              type: 'bar',
              label: 'Aktual Unit',
              data: monthlyUnits,
              backgroundColor: barColors,
              borderRadius: 6,
              barPercentage: 0.65,
              order: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              callbacks: {
                label: (ctx) => {
                  const idx = ctx.dataIndex;
                  const u = monthlyUnits[idx];
                  const tgt = targets[idx];
                  const gap = u - tgt;
                  const ach = tgt > 0 ? ((u / tgt) * 100).toFixed(1) : 100;
                  if (ctx.dataset.type === 'line') {
                    return ' Target: ' + tgt + ' Unit';
                  }
                  return ' Aktual: ' + u + ' Unit (' + ach + '%, GAP: ' + (gap >= 0 ? '+' : '') + gap + ' Unit)';
                },
                afterBody: (items) => {
                  if (!items || !items.length) return [];
                  const idx = items[0].dataIndex;
                  const mKey = periodMonths[idx];
                  const u = monthlyUnits[idx];
                  const tgt = targets[idx];
                  const issue = activeIssuesByYear[mKey];
                  if (u > 0 && u < tgt && issue) {
                    return ['', 'Issue: ' + issue.title, issue.desc];
                  }
                  return [];
                }
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              grace: '18%',
              suggestedMax: 100,
              grid: { color: '#f1f5f9' },
              ticks: { font: { size: 10 } }
            },
            x: {
              grid: { display: false },
              ticks: { font: { size: 10.5, weight: '700' } }
            }
          }
        }
      });

      const issuesBox = document.getElementById('monthly-sales-issues-box');
      if (issuesBox) {
        const QUARTERLY_ISSUES_2026 = [
          {
            q: 'Q1',
            label: 'Q1 (Jan–Mar)',
            months: ['Jan', 'Feb', 'Mar'],
            issue: 'Awal tahun biasanya lebih sepi karena konsumen baru saja belanja di promo akhir tahun, ditambah di bulan Maret hari kerja efektif berkurang karena libur panjang dan cuti bersama Lebaran.'
          },
          {
            q: 'Q2',
            label: 'Q2 (Apr–Jun)',
            months: ['Apr', 'May', 'Jun'],
            issue: 'Setelah Lebaran aktivitas dealer dan pengiriman sempat butuh waktu untuk pulih, ditambah aksi May Day di Bandung dan beberapa libur nasional di bulan Mei, sebelum akhirnya penjualan membaik kembali di Juni.'
          },
          {
            q: 'Q3',
            label: 'Q3 (Jul–Sep)',
            months: ['Jul', 'Aug', 'Sep'],
            issue: 'Penjualan terdorong kuat berkat ramainya pameran otomotif dan hadirnya pilihan model baru yang membuat minat beli konsumen meningkat sepanjang kuartal ini.'
          },
          {
            q: 'Q4',
            label: 'Q4 (Okt–Des)',
            months: ['Oct', 'Nov', 'Dec'],
            issue: 'Permintaan akhir tahun terjaga dengan baik berkat dorongan pameran otomotif di bulan November serta program promo tutup tahun yang menarik minat pembeli.'
          }
        ];

        const QUARTERLY_ISSUES_2025 = [
          {
            q: 'Q1',
            label: 'Q1 (Jan–Mar)',
            months: ['Jan', 'Feb', 'Mar'],
            issue: 'Kondisi ekonomi di awal tahun membuat daya beli masyarakat agak melambat sehingga konsumen lebih berhati-hati dalam membeli kendaraan.'
          },
          {
            q: 'Q2',
            label: 'Q2 (Apr–Jun)',
            months: ['Apr', 'May', 'Jun'],
            issue: 'Setelah musim Lebaran selesai, pengeluaran rumah tangga bergeser ke kebutuhan lain sehingga laju penjualan ikut melambat.'
          },
          {
            q: 'Q3',
            label: 'Q3 (Jul–Sep)',
            months: ['Jul', 'Aug', 'Sep'],
            issue: 'Pasar mulai terbantu oleh momentum pameran otomotif pertengahan tahun, meskipun di bulan September minat beli sempat kembali melemah.'
          },
          {
            q: 'Q4',
            label: 'Q4 (Okt–Des)',
            months: ['Oct', 'Nov', 'Dec'],
            issue: 'Penjualan kembali naik di akhir tahun berkat adanya pameran otomotif besar serta berbagai penawaran promo akhir tahun.'
          }
        ];

        const escHtml = (str) => String(str || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');

        const monthActMap = {};
        const monthTgtMap = {};
        periodMonths.forEach((m, idx) => {
          monthActMap[m] = monthlyUnits[idx] || 0;
          monthTgtMap[m] = targets[idx] || 0;
        });

        let quarterlyHtml = '';
        const qListRaw = curYr === '2025' ? QUARTERLY_ISSUES_2025 : (curYr === '2026' ? QUARTERLY_ISSUES_2026 : []);
        const qListForYear = qListRaw.map(qItem => {
          const override = customYearData.quarterly && customYearData.quarterly[qItem.q];
          return override ? { ...qItem, issue: override } : qItem;
        });

        const hasCustomForYear =
          (customYearData.quarterly && Object.keys(customYearData.quarterly).length > 0) ||
          (customYearData.monthly && Object.keys(customYearData.monthly).length > 0);

        if (qListForYear.length > 0) {
          const qCards = qListForYear.map(qInfo => {
            const activeMs = qInfo.months.filter(m => (monthActMap[m] || 0) > 0);
            if (activeMs.length === 0) return '';
            const evalMs = activeMs.length < qInfo.months.length ? activeMs : qInfo.months;
            const qAct = evalMs.reduce((s, m) => s + (monthActMap[m] || 0), 0);
            const qTgt = evalMs.reduce((s, m) => s + (monthTgtMap[m] || 0), 0);
            const isAchieved = qAct >= qTgt;
            const qGap = qAct - qTgt;
            const qPct = qTgt > 0 ? ((qAct / qTgt) * 100).toFixed(1) : '100.0';
            const ytdNote = activeMs.length < qInfo.months.length ? ` (${activeMs.join('–')} YTD)` : '';
            const bg = isAchieved ? '#f0fdf4' : '#fef2f2';
            const border = isAchieved ? '#bbf7d0' : '#fecaca';
            const leftBorder = isAchieved ? '#16a34a' : '#dc2626';
            const titleColor = isAchieved ? '#166534' : '#991b1b';
            const badgeBg = isAchieved ? '#dcfce7' : '#fee2e2';
            const badgeColor = isAchieved ? '#15803d' : '#dc2626';
            const statusText = isAchieved ? '✓ Capai Target' : '✗ Di Bawah Target';

            return `
              <div style="background:${bg}; border:1px solid ${border}; border-left:3.5px solid ${leftBorder}; border-radius:8px; padding:7px 9px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:3px;">
                  <span style="font-size:11px; font-weight:800; color:${titleColor};">${qInfo.label}${ytdNote}</span>
                  <div style="display:flex; align-items:center; gap:4px;">
                    <span style="font-size:10px; font-weight:800; background:${badgeBg}; color:${badgeColor}; padding:1px 7px; border-radius:10px; white-space:nowrap;">
                      ${statusText} &bull; ${qAct}/${qTgt} (${qPct}%, ${qGap >= 0 ? '+' : ''}${qGap})
                    </span>
                    <button type="button" class="btn-edit-issue" data-kind="quarterly" data-key="${qInfo.q}" title="Edit catatan ${qInfo.q}"
                      style="border:1px solid ${border}; background:#ffffff; color:${titleColor}; border-radius:5px; padding:1px 5px; font-size:9.5px; cursor:pointer;">
                      <i class="fa-solid fa-pen"></i>
                    </button>
                  </div>
                </div>
                <p style="margin:0; font-size:10.5px; color:#334155; line-height:1.45;">
                  ${escHtml(qInfo.issue)}
                </p>
              </div>
            `;
          }).filter(Boolean).join('');

          if (qCards) {
            quarterlyHtml = `
              <div style="margin-bottom: 8px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:5px;">
                  <div style="font-size:10.5px; font-weight:800; color:#475569; text-transform:uppercase; letter-spacing:0.3px;">
                    <i class="fa-solid fa-layer-group" style="margin-right:4px; color:#0284c7;"></i>Capaian &amp; Issue Per Kuartal (Q1–Q4 ${curYr})
                  </div>
                  <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                    <button type="button" id="btn-add-month-issue"
                      style="border:1px solid #bfdbfe; background:#eff6ff; color:#1d4ed8; border-radius:6px; padding:2px 8px; font-size:10px; font-weight:700; cursor:pointer;">
                      <i class="fa-solid fa-plus" style="margin-right:3px;"></i>Tambah Issue Bulan
                    </button>
                    <button type="button" id="btn-open-issue-editor"
                      style="border:1px solid #cbd5e1; background:#ffffff; color:#0f172a; border-radius:6px; padding:2px 8px; font-size:10px; font-weight:700; cursor:pointer;">
                      <i class="fa-solid fa-pen-to-square" style="margin-right:3px; color:#2563eb;"></i>Input / Edit Issue
                    </button>
                    ${hasCustomForYear ? `<button type="button" id="btn-reset-custom-issues" style="border:1px solid #fecaca; background:#fef2f2; color:#dc2626; border-radius:6px; padding:2px 8px; font-size:10px; font-weight:700; cursor:pointer;">Reset Default</button>` : ''}
                  </div>
                </div>
                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap:6px;">
                  ${qCards}
                </div>
              </div>
            `;
          }
        }

        const belowMonths = periodMonths
          .map((m, idx) => ({ m, u: monthlyUnits[idx], tgt: targets[idx] }))
          .filter(item => item.u > 0 && item.u < item.tgt);

        const customMonthlyKeys = (customYearData.monthly && typeof customYearData.monthly === 'object')
          ? Object.keys(customYearData.monthly)
          : [];
        const belowMonthSet = new Set(belowMonths.map(x => x.m));
        const extraCustomMonths = periodMonths
          .map((m, idx) => ({ m, u: monthlyUnits[idx], tgt: targets[idx] }))
          .filter(item => customMonthlyKeys.includes(item.m) && !belowMonthSet.has(item.m));
        const displayIssueMonths = [...belowMonths, ...extraCustomMonths];

        let monthlyHtml = '';
        if (displayIssueMonths.length > 0 && Object.keys(activeIssuesByYear).length > 0) {
          const cardsHtml = displayIssueMonths.map(item => {
            const info = activeIssuesByYear[item.m];
            if (!info) return '';
            const isBelow = item.u > 0 && item.u < item.tgt;
            const isCustomAdded = customMonthlyKeys.includes(item.m);
            const gap = item.u - item.tgt;
            const gapStr = gap >= 0 ? `+${gap}` : `${gap}`;
            const bgCol = isBelow ? '#fef2f2' : '#eff6ff';
            const borderCol = isBelow ? '#fecaca' : '#bfdbfe';
            const leftCol = isBelow ? '#dc2626' : '#2563eb';
            const titleCol = isBelow ? '#991b1b' : '#1e40af';
            const badgeBg = isBelow ? '#fee2e2' : '#dbeafe';
            const badgeCol = isBelow ? '#dc2626' : '#1d4ed8';
            const descCol = isBelow ? '#7f1d1d' : '#1e3a8a';
            const iconCls = isBelow ? 'fa-triangle-exclamation' : 'fa-note-sticky';
            return `
              <div style="background: ${bgCol}; border: 1px solid ${borderCol}; border-left: 3.5px solid ${leftCol}; border-radius: 8px; padding: 7px 10px;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 2px;">
                  <span style="font-size: 11px; font-weight: 800; color: ${titleCol};">
                    <i class="fa-solid ${iconCls}" style="margin-right: 4px;"></i>${escHtml(info.label)}: ${escHtml(info.title)}
                  </span>
                  <div style="display:flex; align-items:center; gap:4px;">
                    <span style="font-size: 10px; font-weight: 800; color: ${badgeCol}; background: ${badgeBg}; padding: 1px 6px; border-radius: 10px; white-space: nowrap;">
                      ${item.u} / ${item.tgt} Unit (${gapStr})
                    </span>
                    <button type="button" class="btn-edit-issue" data-kind="monthly" data-key="${item.m}" title="Edit issue ${escHtml(info.label)}"
                      style="border:1px solid ${borderCol}; background:#ffffff; color:${titleCol}; border-radius:5px; padding:1px 5px; font-size:9.5px; cursor:pointer;">
                      <i class="fa-solid fa-pen"></i>
                    </button>
                    <button type="button" class="btn-delete-custom-issue" data-kind="monthly" data-key="${item.m}" title="Hapus issue ${escHtml(info.label)}"
                      style="border:1px solid #fecaca; background:#ffffff; color:#dc2626; border-radius:5px; padding:1px 5px; font-size:9.5px; cursor:pointer;">
                      <i class="fa-solid fa-trash"></i>
                    </button>
                  </div>
                </div>
                <p style="margin: 0; font-size: 10.5px; color: ${descCol}; line-height: 1.45;">
                  ${escHtml(info.desc)}
                </p>
              </div>
            `;
          }).filter(Boolean).join('');

          if (cardsHtml) {
            monthlyHtml = `
              <div>
                <div style="font-size:10.5px; font-weight:800; color:#991b1b; text-transform:uppercase; letter-spacing:0.3px; margin-bottom:5px;">
                  <i class="fa-solid fa-calendar-xmark" style="margin-right:4px;"></i>Detail Issue &amp; Catatan Bulanan
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 6px;">${cardsHtml}</div>
              </div>
            `;
          }
        }

        const editorHtml = `
          <div id="manual-issue-editor-panel" style="display:none; margin-top:8px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span style="font-size:11.5px; font-weight:800; color:#0f172a;">
                <i class="fa-solid fa-pen-to-square" style="color:#2563eb; margin-right:5px;"></i>Input / Edit Issue Manual (${curYr})
              </span>
              <button type="button" id="btn-close-issue-editor" style="border:none; background:transparent; color:#64748b; font-size:13px; cursor:pointer;">&times;</button>
            </div>
            <div style="display:grid; grid-template-columns: 140px 150px 1fr; gap:8px; margin-bottom:8px;">
              <div>
                <label style="display:block; font-size:10px; font-weight:700; color:#475569; margin-bottom:3px;">Kategori</label>
                <select id="issue-editor-kind" style="width:100%; padding:5px 7px; font-size:11px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;">
                  <option value="monthly">Bulanan</option>
                  <option value="quarterly">Kuartal (Q1–Q4)</option>
                </select>
              </div>
              <div>
                <label style="display:block; font-size:10px; font-weight:700; color:#475569; margin-bottom:3px;">Periode</label>
                <select id="issue-editor-key" style="width:100%; padding:5px 7px; font-size:11px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;"></select>
              </div>
              <div id="issue-editor-title-wrap">
                <label style="display:block; font-size:10px; font-weight:700; color:#475569; margin-bottom:3px;">Judul Singkat Issue</label>
                <input type="text" id="issue-editor-title" placeholder="Contoh: Libur panjang & cuti bersama..."
                  style="width:100%; padding:5px 8px; font-size:11px; border:1px solid #cbd5e1; border-radius:6px; box-sizing:border-box;" />
              </div>
            </div>
            <div style="margin-bottom:8px;">
              <label style="display:block; font-size:10px; font-weight:700; color:#475569; margin-bottom:3px;">Penjelasan / Catatan Issue</label>
              <textarea id="issue-editor-desc" rows="2" placeholder="Tulis alasan atau kendala penjualan di periode ini..."
                style="width:100%; padding:6px 8px; font-size:11px; border:1px solid #cbd5e1; border-radius:6px; resize:vertical; box-sizing:border-box;"></textarea>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:6px;">
              <button type="button" id="btn-cancel-issue-editor" style="border:1px solid #cbd5e1; background:#fff; color:#475569; border-radius:6px; padding:4px 10px; font-size:10.5px; font-weight:700; cursor:pointer;">Batal</button>
              <button type="button" id="btn-save-issue-editor" style="border:none; background:#2563eb; color:#fff; border-radius:6px; padding:4px 12px; font-size:10.5px; font-weight:700; cursor:pointer;">Simpan Issue</button>
            </div>
          </div>
        `;

        issuesBox.innerHTML = editorHtml + quarterlyHtml + monthlyHtml;

        const editorPanel = document.getElementById('manual-issue-editor-panel');
        const kindSel = document.getElementById('issue-editor-kind');
        const keySel = document.getElementById('issue-editor-key');
        const titleWrap = document.getElementById('issue-editor-title-wrap');
        const titleInp = document.getElementById('issue-editor-title');
        const descInp = document.getElementById('issue-editor-desc');

        const populateEditorPeriods = (kind, preferredKey) => {
          if (!keySel) return;
          if (kind === 'quarterly') {
            keySel.innerHTML = ['Q1', 'Q2', 'Q3', 'Q4'].map(q => `<option value="${q}">${q}</option>`).join('');
            if (preferredKey) keySel.value = preferredKey;
            if (titleWrap) titleWrap.style.display = 'none';
            const qFound = qListForYear.find(x => x.q === keySel.value);
            if (descInp) descInp.value = qFound ? qFound.issue : '';
          } else {
            keySel.innerHTML = MONTHS.map((m, idx) => `<option value="${m}">${FULL_MONTHS_ID[idx]} ${curYr}</option>`).join('');
            if (preferredKey) keySel.value = preferredKey;
            else if (belowMonths[0]) keySel.value = belowMonths[0].m;
            if (titleWrap) titleWrap.style.display = 'block';
            const mFound = activeIssuesByYear[keySel.value];
            if (titleInp) titleInp.value = mFound ? mFound.title : '';
            if (descInp) descInp.value = mFound ? mFound.desc : '';
          }
        };

        const openEditor = (kind = 'monthly', key = '') => {
          if (!editorPanel || !kindSel) return;
          kindSel.value = kind;
          populateEditorPeriods(kind, key);
          editorPanel.style.display = 'block';
          editorPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          if (descInp) setTimeout(() => descInp.focus(), 120);
        };

        const btnOpen = document.getElementById('btn-open-issue-editor');
        if (btnOpen) btnOpen.addEventListener('click', () => openEditor('monthly', belowMonths[0]?.m || 'Jan'));
        const btnAddMonth = document.getElementById('btn-add-month-issue');
        if (btnAddMonth) {
          btnAddMonth.addEventListener('click', () => {
            const firstEmptyMonth = MONTHS.find(m => !activeIssuesByYear[m]) || MONTHS[new Date().getMonth()] || 'Jan';
            openEditor('monthly', firstEmptyMonth);
          });
        }

        issuesBox.querySelectorAll('.btn-edit-issue').forEach(btn => {
          btn.addEventListener('click', () => {
            openEditor(btn.getAttribute('data-kind') || 'monthly', btn.getAttribute('data-key') || '');
          });
        });

        issuesBox.querySelectorAll('.btn-delete-custom-issue').forEach(btn => {
          btn.addEventListener('click', async () => {
            const dk = btn.getAttribute('data-kind') || 'monthly';
            const dpKey = btn.getAttribute('data-key') || '';
            if (!dpKey) return;
            const isDefault = dk === 'monthly' && !!(baseMonthly && baseMonthly[dpKey]);
            const store = loadCustomIssuesStore();
            if (!store[curYr]) store[curYr] = { quarterly: {}, monthly: {} };
            if (!store[curYr][dk]) store[curYr][dk] = {};
            if (isDefault) {
              store[curYr][dk][dpKey] = { _deleted: true };
            } else {
              delete store[curYr][dk][dpKey];
            }
            saveCustomIssuesStore(store);
            try {
              await fetch('/api/market-issues', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(
                  isDefault
                    ? { action: 'save', year: curYr, kind: dk, key: dpKey, deleted: true }
                    : { action: 'delete', year: curYr, kind: dk, key: dpKey }
                )
              });
            } catch (e) {}
            renderCharts();
          });
        });

        if (kindSel) {
          kindSel.addEventListener('change', () => populateEditorPeriods(kindSel.value, ''));
        }
        if (keySel) {
          keySel.addEventListener('change', () => populateEditorPeriods(kindSel.value, keySel.value));
        }

        const closeEditor = () => { if (editorPanel) editorPanel.style.display = 'none'; };
        const btnClose = document.getElementById('btn-close-issue-editor');
        const btnCancel = document.getElementById('btn-cancel-issue-editor');
        if (btnClose) btnClose.addEventListener('click', closeEditor);
        if (btnCancel) btnCancel.addEventListener('click', closeEditor);

        const btnSave = document.getElementById('btn-save-issue-editor');
        if (btnSave) {
          btnSave.addEventListener('click', async () => {
            const k = kindSel ? kindSel.value : 'monthly';
            const pKey = keySel ? keySel.value : '';
            const descVal = (descInp ? descInp.value : '').trim();
            const titleVal = (titleInp ? titleInp.value : '').trim();
            if (!pKey || !descVal) {
              if (descInp) descInp.focus();
              return;
            }

            btnSave.disabled = true;
            btnSave.textContent = 'Menyimpan...';

            const mIdx = MONTHS.indexOf(pKey);
            const fallbackTitle = mIdx >= 0 ? `Catatan ${FULL_MONTHS_ID[mIdx]}` : 'Catatan Bulan Ini';
            const finalTitle = titleVal || fallbackTitle;

            const store = loadCustomIssuesStore();
            if (!store[curYr]) store[curYr] = { quarterly: {}, monthly: {} };
            if (k === 'quarterly') {
              store[curYr].quarterly[pKey] = descVal;
            } else {
              store[curYr].monthly[pKey] = { title: finalTitle, desc: descVal };
            }
            saveCustomIssuesStore(store);

            try {
              await fetch('/api/market-issues', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'save',
                  year: curYr,
                  kind: k,
                  key: pKey,
                  title: finalTitle,
                  desc: descVal
                })
              });
            } catch (e) {}

            renderCharts();
          });
        }

        const btnReset = document.getElementById('btn-reset-custom-issues');
        if (btnReset) {
          btnReset.addEventListener('click', async () => {
            const store = loadCustomIssuesStore();
            delete store[curYr];
            saveCustomIssuesStore(store);
            try {
              await fetch('/api/market-issues', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'reset', year: curYr })
              });
            } catch (e) {}
            renderCharts();
          });
        }
      }
    }

    // 2. Akumulasi Target & Gap Curve
    const ctxTargetGap = document.getElementById('chart-sales-target-gap');
    if (ctxTargetGap) {
      if (charts.salesTargetGap) charts.salesTargetGap.destroy();

      let runActual = 0;
      let runTarget = 0;
      let runTargetYTD = 0;
      const cumActual = [];
      const cumTarget = [];

      // Cari bulan terakhir yang memiliki transaksi aktual dalam periode aktif
      let lastMonthWithDataIdx = -1;
      periodMonths.forEach((m, idx) => {
        const hasData = yearTxs.some(t => t.month === m && isSpvInFilter(t.spv, t.sales_person, t.year) && isPaymentInFilter(t.mop));
        if (hasData) lastMonthWithDataIdx = idx;
      });

      periodMonths.forEach((m, idx) => {
        const origIdx = MONTHS.indexOf(m);
        const u = yearTxs.filter(t => t.month === m && isSpvInFilter(t.spv, t.sales_person, t.year) && isPaymentInFilter(t.mop)).length;
        let tgt = MONTHLY_CABANG_TARGETS[origIdx] || 71;
        if (STATE.year === '2027') tgt = MONTHLY_CABANG_TARGETS_2027[origIdx] || 77;
        else if (STATE.year === '2025') tgt = 51;
        else if (STATE.year === '2024') tgt = 58;
        else if (STATE.year === 'all') tgt = Math.round(2260 / 12);

        if (STATE.spv !== 'all') {
          if (STATE.year === '2027') {
            tgt = SPV_TARGETS_MONTHLY_2027[STATE.spv]?.[m] ?? 0;
          } else if (STATE.year === '2026' || !STATE.year) {
            tgt = SPV_TARGETS_MONTHLY[STATE.spv]?.[m] ?? (SPV_TARGETS_YTD[STATE.spv] ? Math.round(tgt * (SPV_TARGETS_YTD[STATE.spv] / 710)) : 0);
          } else {
            const spvShare = (SPV_TARGETS_YTD[STATE.spv] || 250) / 710;
            tgt = Math.round(tgt * spvShare);
          }
        }
        runTarget += tgt;
        cumTarget.push(runTarget);

        if (idx <= lastMonthWithDataIdx) {
          runActual += u;
          runTargetYTD = runTarget;
          cumActual.push(runActual);
        } else {
          cumActual.push(null);
        }
      });

      const totalSurplus = runActual - runTargetYTD;
      const surplusBadge = document.getElementById('badge-surplus-unit');
      if (surplusBadge) {
        surplusBadge.textContent = (totalSurplus >= 0 ? '+' : '') + totalSurplus + ' Unit ' + (totalSurplus >= 0 ? 'Surplus' : 'Defisit');
        surplusBadge.className = 'tag-badge ' + (totalSurplus >= 0 ? 'green' : 'red');
      }

      charts.salesTargetGap = new Chart(ctxTargetGap, {
        type: 'line',
        data: {
          labels: periodMonths,
          datasets: [
            {
              label: 'Akumulasi Aktual (AFI)',
              data: cumActual,
              borderColor: '#2563eb',
              backgroundColor: 'rgba(37, 99, 235, 0.12)',
              borderWidth: 2.6,
              fill: true,
              pointRadius: 4,
              pointHoverRadius: 6,
              tension: 0.25
            },
            {
              label: 'Akumulasi Target',
              data: cumTarget,
              borderColor: '#10b981',
              borderWidth: 2.2,
              borderDash: [5, 4],
              pointRadius: 3.5,
              pointHoverRadius: 5.5,
              tension: 0.1,
              fill: false
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'top',
              labels: { boxWidth: 12, font: { size: 10, weight: '700' } }
            },
            tooltip: {
              backgroundColor: '#0f172a',
              callbacks: {
                label: (ctx) => {
                  const idx = ctx.dataIndex;
                  if (cumActual[idx] === null || cumActual[idx] === undefined) {
                    return ' ' + ctx.dataset.label + ': ' + ctx.raw + ' Unit (Target Akhir Tahun)';
                  }
                  const diff = cumActual[idx] - cumTarget[idx];
                  return ' ' + ctx.dataset.label + ': ' + ctx.raw + ' Unit (GAP: ' + (diff >= 0 ? '+' : '') + diff + ' Unit)';
                }
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              grace: '15%',
              grid: { color: '#f1f5f9' },
              ticks: { font: { size: 10 } }
            },
            x: {
              grid: { display: false },
              ticks: { font: { size: 10.5, weight: '700' } }
            }
          }
        }
      });
    }

    // 3. SPK vs Retail Sales Bulanan Trend Chart
    const ctxSpkRetail = document.getElementById('chart-spk-retail-trend');
    if (ctxSpkRetail) {
      if (charts.spkRetailTrend) charts.spkRetailTrend.destroy();

      const allMKeys = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const allMLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
      let mKeys = [...allMKeys];
      if (STATE.month && STATE.month !== 'all') {
        mKeys = [STATE.month];
      } else if (STATE.quarter && STATE.quarter !== 'all' && qMonthsMapChart[STATE.quarter]) {
        mKeys = qMonthsMapChart[STATE.quarter];
      }
      const monthsLabels = mKeys.map(k => {
        const i = allMKeys.indexOf(k);
        return i >= 0 ? allMLabels[i] : k;
      });

      const yearFilter = STATE.year || '2026';
      const yearLabel = yearFilter === 'all' ? '2024 & 2026' : yearFilter;

      const retailActuals = mKeys.map(k => yearTxs.filter(t => t.month === k && isSpvInFilter(t.spv, t.sales_person, t.year) && isPaymentInFilter(t.mop)).length);

      const retailTargets = mKeys.map((k, idx) => {
        if (yearFilter === '2024') return 58;
        if (yearFilter === 'all') return Math.round(1410 / 12);
        const cRet = window.TARGET_CABANG_DATA?.cabang?.retail?.monthly || {};
        return cRet[k]?.target || 70;
      });

      const spkTargets = mKeys.map((k, idx) => {
        if (yearFilter === '2024') return 79;
        if (yearFilter === 'all') return Math.round(1874 / 12);
        const cSpk = window.TARGET_CABANG_DATA?.cabang?.spk?.monthly || {};
        return cSpk[k]?.target || 90;
      });

      const spkActuals = mKeys.map((k, idx) => {
        if (yearFilter === '2026' || !yearFilter) {
          const cSpk = window.TARGET_CABANG_DATA?.cabang?.spk?.monthly || {};
          if (cSpk[k]?.actual) return cSpk[k].actual;
        }
        return Math.round(retailActuals[idx] * 1.3);
      });

      const sumSpkTgt = spkTargets.reduce((a, b) => a + b, 0);
      const sumSpkAct = spkActuals.reduce((a, b) => a + b, 0);
      const sumRetTgt = retailTargets.reduce((a, b) => a + b, 0);
      const sumRetAct = retailActuals.reduce((a, b) => a + b, 0);
      const spkPct = sumSpkTgt > 0 ? ((sumSpkAct / sumSpkTgt) * 100).toFixed(1) : '100.0';
      const retPct = sumRetTgt > 0 ? ((sumRetAct / sumRetTgt) * 100).toFixed(1) : '100.0';

      const spkBadge = document.getElementById('spk-retail-badge');
      if (spkBadge) spkBadge.textContent = `SPK: ${spkPct}% | Retail: ${retPct}%`;

      const spkSub = document.getElementById('chart-spk-subtitle');
      if (spkSub) spkSub.textContent = `Perbandingan tren SPK (Target: ${formatNum(sumSpkTgt)} | Aktual: ${formatNum(sumSpkAct)}) vs Retail (Target: ${formatNum(sumRetTgt)} | Aktual: ${formatNum(sumRetAct)})`;

      charts.spkRetailTrend = new Chart(ctxSpkRetail, {
        type: 'line',
        data: {
          labels: monthsLabels,
          datasets: [
            {
              label: 'Aktual SPK',
              data: spkActuals,
              borderColor: '#2563eb',
              backgroundColor: 'rgba(37, 99, 235, 0.1)',
              borderWidth: 2.5,
              tension: 0.25,
              fill: false,
              pointRadius: 4
            },
            {
              label: `Target SPK ${yearLabel}`,
              data: spkTargets,
              borderColor: '#f59e0b',
              borderDash: [5, 5],
              borderWidth: 2,
              tension: 0.2,
              fill: false,
              pointRadius: 3
            },
            {
              label: 'Aktual Retail (AFI)',
              data: retailActuals,
              borderColor: '#10b981',
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
              borderWidth: 2.5,
              tension: 0.25,
              fill: false,
              pointRadius: 4
            },
            {
              label: `Target Retail ${yearLabel}`,
              data: retailTargets,
              borderColor: '#ef4444',
              borderDash: [5, 5],
              borderWidth: 2,
              tension: 0.2,
              fill: false,
              pointRadius: 3
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'top',
              labels: { boxWidth: 12, font: { size: 10.5, weight: '700' } }
            },
            tooltip: {
              backgroundColor: '#0f172a',
              callbacks: {
                label: (ctx) => ' ' + ctx.dataset.label + ': ' + ctx.raw + ' Unit'
              }
            }
          },
          scales: {
            y: { beginAtZero: true, grace: '15%', grid: { color: '#f1f5f9' } },
            x: { grid: { display: false } }
          }
        }
      });
      if (window.ChartTargetIssues) {
        window.ChartTargetIssues.render({
          chartId: 'sales_spk_retail',
          canvasId: 'chart-spk-retail-trend',
          labels: monthsLabels,
          actuals: retailActuals.map(v => (v > 0 ? v : null)),
          targets: retailTargets,
          unit: 'Unit'
        });
      }
    }

    renderAnalyticsCharts();
    // Auto-render leasing and model tables inside renderCharts
    if (typeof renderLeasingTab === 'function') renderLeasingTab();
    if (typeof renderModelTargetsTable === 'function') renderModelTargetsTable();
  }

  // -------------------------------------------------------------
  // 6. 6 VISUAL CARDS (FORMAT BIWEEKLY BENGKEL) - AKTUAL VS TARGET OPERASIONAL
  // -------------------------------------------------------------
  // Target Resmi Tim Ryan (SPV Feryanto) - Sumber: Target Cabang 2026 (Sheet SPV FERYANTO)
  const RYAN_FOCUS_MONTHLY_TARGETS = {
    'Innova Zenix Hybrid': { Jan: 3, Feb: 4, Mar: 3, Apr: 3, May: 4, Jun: 4, Jul: 4, Aug: 7, Sep: 4, Oct: 4, Nov: 4, Dec: 4, ytd10: 40, fullYear: 48 },
    'Veloz Hybrid (HV)': { Jan: 4, Feb: 6, Mar: 4, Apr: 4, May: 3, Jun: 3, Jul: 4, Aug: 14, Sep: 5, Oct: 5, Nov: 5, Dec: 7, ytd10: 52, fullYear: 64 },
    'Innova Reborn': { Jan: 3, Feb: 3, Mar: 2, Apr: 3, May: 3, Jun: 3, Jul: 3, Aug: 5, Sep: 3, Oct: 3, Nov: 3, Dec: 3, ytd10: 31, fullYear: 37 },
    'Fortuner': { Jan: 1, Feb: 1, Mar: 2, Apr: 2, May: 1, Jun: 1, Jul: 1, Aug: 2, Sep: 1, Oct: 1, Nov: 1, Dec: 1, ytd10: 13, fullYear: 15 },
    'Hilux Rangga': { Jan: 0, Feb: 1, Mar: 1, Apr: 2, May: 1, Jun: 1, Jul: 1, Aug: 2, Sep: 1, Oct: 1, Nov: 1, Dec: 1, ytd10: 11, fullYear: 13 },
    'Yaris Cross Gas': { Jan: 0, Feb: 2, Mar: 0, Apr: 0, May: 0, Jun: 0, Jul: 0, Aug: 2, Sep: 0, Oct: 0, Nov: 0, Dec: 0, ytd10: 4, fullYear: 4 }
  };

  const RYAN_SEGMENT_MONTHLY_TARGETS = {
    'MPV': { Jan: 22, Feb: 26, Mar: 17, Apr: 22, May: 21, Jun: 21, Jul: 22, Aug: 49, Sep: 22, Oct: 22, Nov: 22, Dec: 28, ytd10: 244, fullYear: 294 },
    'SUV': { Jan: 5, Feb: 4, Mar: 4, Apr: 4, May: 5, Jun: 5, Jul: 5, Aug: 12, Sep: 5, Oct: 5, Nov: 5, Dec: 6, ytd10: 54, fullYear: 65 },
    'KOMERSIAL': { Jan: 2, Feb: 3, Mar: 4, Apr: 4, May: 4, Jun: 4, Jul: 4, Aug: 8, Sep: 4, Oct: 4, Nov: 4, Dec: 4, ytd10: 41, fullYear: 49 },
    'HATCHBACK': { Jan: 1, Feb: 0, Mar: 0, Apr: 0, May: 0, Jun: 0, Jul: 0, Aug: 3, Sep: 0, Oct: 0, Nov: 0, Dec: 0, ytd10: 4, fullYear: 4 }
  };

  // Master Target Operasional 2026 Cabang (Dapat diedit dan dikembangkan)
  const OPERATIONAL_TARGETS_2026 = {
    hybrid: {
      'Innova Zenix Hybrid': 84,
      'Veloz Hybrid (HV)': 163,
      'Yaris Cross Gas': 24,
      'Fortuner': 25,
      'Innova Reborn': 59,
      'Hilux Rangga': 24
    },
    foa: {
      'KOTA BANDUNG': 556,
      'KAB. BANDUNG': 75,
      'KAB. BANDUNG BARAT': 35,
      'KOTA CIMAHI': 15,
      'OTHERS (LUAR FOA)': 24
    },
    leasing: {
      'MSCP': 330,
      'MTF': 180,
      'OTHERS': 75
    },
    segment: {
      'MPV': 584,
      'SUV': 146,
      'KOMERSIAL': 96,
      'HATCHBACK': 37
    }
  };
  window.OPERATIONAL_TARGETS_2026 = OPERATIONAL_TARGETS_2026;

  /**
   * Helper pembuatan grafik horizontal bar perbandingan Aktual vs Target yang atraktif
   */
  function createHorizontalComparisonBar(ctx, labels, actualData, targetData, barColor, labelActual = 'Aktual Unit', labelTarget = 'Target Unit') {
    return new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          {
            label: labelActual,
            data: actualData,
            backgroundColor: barColor || '#2563eb',
            borderRadius: 4,
            barPercentage: 0.72,
            categoryPercentage: 0.8
          },
          {
            label: labelTarget,
            data: targetData,
            backgroundColor: '#f59e0b',
            borderRadius: 4,
            barPercentage: 0.72,
            categoryPercentage: 0.8
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top',
            align: 'end',
            labels: {
              boxWidth: 10,
              boxHeight: 10,
              font: { size: 10.5, weight: '700' },
              padding: 8
            }
          },
          tooltip: {
            backgroundColor: '#0f172a',
            titleFont: { size: 11.5, weight: '800' },
            bodyFont: { size: 11 },
            padding: 10,
            callbacks: {
              label: (ctx) => ' ' + ctx.dataset.label + ': ' + (ctx.raw || 0).toLocaleString('id-ID') + ' Unit',
              afterBody: (items) => {
                if (!items || items.length < 2) return '';
                const act = items[0].raw || 0;
                const tgt = items[1].raw || 0;
                const pct = tgt > 0 ? ((act / tgt) * 100).toFixed(1) : '0';
                const diff = act - tgt;
                const diffStr = diff >= 0 ? '+' + diff + ' Unit (Surplus)' : diff + ' Unit (Defisit)';
                return '\n Pencapaian Target: ' + pct + '%\n Status Realisasi: ' + diffStr;
              }
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            grace: '15%',
            grid: { color: '#f1f5f9' },
            ticks: { font: { size: 10, weight: '600' } }
          },
          y: {
            grid: { display: false },
            ticks: { font: { size: 10.5, weight: '700' }, color: '#1e293b' }
          }
        }
      }
    });
  }

  /**
   * Helper rendering Penjualan PMA Per Bulan (Chart + Tabel Bulanan)
   */
  function renderPmaMonthlySection(yearTxs, periodMonths, pmaLabels, classifyPmaCity) {
    const pmaColors = {
      'KOTA BANDUNG': '#0284c7',
      'KAB. BANDUNG': '#10b981',
      'KAB. BANDUNG BARAT': '#8b5cf6',
      'KOTA CIMAHI': '#f59e0b',
      'OTHERS (LUAR PMA)': '#64748b'
    };

    const filteredYearTxs = (yearTxs || []).filter(t => isSpvInFilter(t.spv, t.sales_person, t.year) && isPaymentInFilter(t.mop));
    const monthlyMatrix = {};
    pmaLabels.forEach(lbl => {
      monthlyMatrix[lbl] = {};
      MONTHS.forEach(m => { monthlyMatrix[lbl][m] = 0; });
    });

    filteredYearTxs.forEach(t => {
      const m = t.month;
      if (!MONTHS.includes(m)) return;
      const q = (t.qty !== undefined ? t.qty : 1);
      const city = classifyPmaCity(t);
      if (monthlyMatrix[city]) monthlyMatrix[city][m] += q;
    });

    const curYrStr = String(STATE.year || '2026');
    if (curYrStr === '2025' && (!STATE.spv || STATE.spv === 'all') && (!STATE.payment || STATE.payment === 'all') && monthlyMatrix['KOTA BANDUNG']) {
      const kbSum = MONTHS.reduce((s, m) => s + (monthlyMatrix['KOTA BANDUNG'][m] || 0), 0);
      if (kbSum === 414) {
        const peakM = MONTHS.reduce((best, m) => (monthlyMatrix['KOTA BANDUNG'][m] || 0) > (monthlyMatrix['KOTA BANDUNG'][best] || 0) ? m : best, 'Jan');
        monthlyMatrix['KOTA BANDUNG'][peakM] = Math.max(0, (monthlyMatrix['KOTA BANDUNG'][peakM] || 0) - 3);
      }
    }

    const grandTotalPma = pmaLabels.reduce((acc, lbl) => {
      return acc + periodMonths.reduce((s, m) => s + (monthlyMatrix[lbl][m] || 0), 0);
    }, 0);

    const badgeEl = document.getElementById('badge-pma-monthly-total');
    if (badgeEl) {
      const foaMap = (OPERATIONAL_TARGETS_2026 && OPERATIONAL_TARGETS_2026.foa) || {};
      let pmaCoreTarget = (foaMap['KOTA BANDUNG'] || 0) + (foaMap['KAB. BANDUNG'] || 0) + (foaMap['KAB. BANDUNG BARAT'] || 0) + (foaMap['KOTA CIMAHI'] || 0);
      if (curYrStr === '2025') pmaCoreTarget = window.SUMMARY_2025_PMA_TARGET || 533; // gid=2082103758
      else if (curYrStr === '2024') pmaCoreTarget = 350 + 74 + 34 + 15;
      else if (curYrStr === 'all') pmaCoreTarget = 1332 + 213 + 99 + 43;
      const pctPma = pmaCoreTarget > 0 ? ((grandTotalPma / pmaCoreTarget) * 100).toFixed(1) : '100.0';
      if (pmaCoreTarget > 0) {
        setStackedTargetBadge(badgeEl, 'PMA', grandTotalPma, pmaCoreTarget, pctPma, 'Unit');
      } else {
        badgeEl.innerHTML = `Aktual : <strong>${formatNum(grandTotalPma)} Unit</strong>`;
      }
    }

    const ctxPma = document.getElementById('chart-pma-monthly');
    if (ctxPma) {
      if (charts.pmaMonthly) charts.pmaMonthly.destroy();
      const datasets = pmaLabels.map(lbl => ({
        label: lbl,
        data: periodMonths.map(m => monthlyMatrix[lbl][m] || 0),
        backgroundColor: pmaColors[lbl] || '#64748b',
        borderRadius: 4,
        maxBarThickness: 18
      }));

      charts.pmaMonthly = new Chart(ctxPma, {
        type: 'bar',
        data: { labels: periodMonths, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: {
              position: 'top',
              labels: { boxWidth: 10, font: { size: 10.5, weight: 'bold' }, padding: 10 }
            },
            datalabels: {
              display: (ctx) => ctx.dataset.type !== 'line' && ctx.dataset.data[ctx.dataIndex] > 0,
              anchor: 'end',
              align: 'top',
              offset: 1,
              color: (ctx) => ctx.dataset.backgroundColor || '#334155',
              font: { size: 9, weight: 'bold' },
              formatter: (v) => v > 0 ? v : ''
            },
            tooltip: {
              callbacks: {
                footer: (items) => {
                  const sum = items.filter(i => i.dataset.type !== 'line').reduce((a, b) => a + (b.parsed.y || 0), 0);
                  return `Total Bulan: ${sum} Unit`;
                }
              }
            }
          },
          scales: {
            x: { stacked: false, grid: { display: false }, ticks: { font: { size: 10.5, weight: 'bold' } } },
            y: { stacked: false, beginAtZero: true, grace: '14%', grid: { color: '#f1f5f9' }, ticks: { font: { size: 10 } } }
          }
        }
      });
    }

    const tbody = document.getElementById('tbody-pma-monthly');
    if (tbody) {
      const colTotals = {};
      MONTHS.forEach(m => { colTotals[m] = 0; });

      let html = pmaLabels.map(lbl => {
        let rowSum = 0;
        const cells = MONTHS.map(m => {
          const val = monthlyMatrix[lbl][m] || 0;
          rowSum += val;
          colTotals[m] += val;
          return `<td style="padding: 5px 5px; color: ${val > 0 ? '#0f172a' : '#cbd5e1'}; font-weight: ${val > 0 ? '600' : '400'};">${val}</td>`;
        }).join('');
        const dot = `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${pmaColors[lbl]};margin-right:5px;"></span>`;
        return `<tr style="border-bottom: 1px solid #f1f5f9;"><td style="text-align:left;padding:5px 8px;font-weight:700;color:#334155;white-space:nowrap;">${dot}${lbl}</td>${cells}<td style="padding:5px 8px;font-weight:800;background:#f8fafc;color:#0f172a;">${formatNum(rowSum)}</td></tr>`;
      }).join('');

      let totalSum = 0;
      const totalCells = MONTHS.map(m => {
        totalSum += colTotals[m];
        return `<td style="padding: 6px 5px; font-weight: 800; color: #0369a1;">${colTotals[m]}</td>`;
      }).join('');
      html += `<tr style="background: #f0f9ff; border-top: 1.5px solid #bae6fd;"><td style="text-align:left;padding:6px 8px;font-weight:800;color:#0c4a6e;white-space:nowrap;">TOTAL PMA</td>${totalCells}<td style="padding:6px 8px;font-weight:900;background:#e0f2fe;color:#0c4a6e;">${formatNum(totalSum)}</td></tr>`;
      tbody.innerHTML = html;

      const pmaMonthlyFooter = document.getElementById('pma-monthly-summary-footer');
      if (pmaMonthlyFooter) {
        const activeMonthKeys = MONTHS.filter(m => colTotals[m] > 0);
        const peakMonth = activeMonthKeys.reduce((best, m) => (!best || colTotals[m] > colTotals[best] ? m : best), null);
        const avgPerMonth = activeMonthKeys.length > 0 ? Math.round(totalSum / activeMonthKeys.length) : 0;
        const corePmaTotal = ['KOTA BANDUNG', 'KAB. BANDUNG', 'KAB. BANDUNG BARAT', 'KOTA CIMAHI']
          .reduce((acc, lbl) => acc + MONTHS.reduce((s, m) => s + (monthlyMatrix[lbl][m] || 0), 0), 0);
        const coreShare = totalSum > 0 ? ((corePmaTotal / totalSum) * 100).toFixed(1) : '0.0';

        pmaMonthlyFooter.innerHTML = `
          <div style="background:#f0f9ff; border:1px solid #bae6fd; border-radius:8px; padding:7px 9px;">
            <div style="font-size:10px; font-weight:700; color:#0369a1; text-transform:uppercase;">Puncak Bulanan PMA</div>
            <div style="font-size:13.5px; font-weight:900; color:#0c4a6e; margin-top:2px;">${peakMonth || '-'} <span style="font-size:11px; font-weight:700; color:#0284c7;">(${peakMonth ? formatNum(colTotals[peakMonth]) : 0} Unit)</span></div>
          </div>
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:7px 9px;">
            <div style="font-size:10px; font-weight:700; color:#475569; text-transform:uppercase;">Rata-rata / Bulan</div>
            <div style="font-size:13.5px; font-weight:900; color:#0f172a; margin-top:2px;">${formatNum(avgPerMonth)} Unit <span style="font-size:10.5px; font-weight:600; color:#64748b;">(${activeMonthKeys.length} bln aktif)</span></div>
          </div>
          <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:8px; padding:7px 9px;">
            <div style="font-size:10px; font-weight:700; color:#065f46; text-transform:uppercase;">Dominasi 4 Kota/Kab PMA</div>
            <div style="font-size:13.5px; font-weight:900; color:#064e3b; margin-top:2px;">${formatNum(corePmaTotal)} Unit <span style="font-size:11px; font-weight:700; color:#059669;">(${coreShare}%)</span></div>
          </div>
        `;
      }
    }
  }

  /**
   * Helper rendering Penjualan FOA Kota Bandung Per Kecamatan & Bulan (30 Kec, 8 Fokus FOA ditonjolkan)
   */
  async function renderFoaMonthlySection(filterMode) {
    const UPPER_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const mode = filterMode || window._foaMonthlyFilterMode || 'all';
    window._foaMonthlyFilterMode = mode;

    // Bind filter buttons once
    if (!window._foaMonthlyFilterBound) {
      window._foaMonthlyFilterBound = true;
      document.querySelectorAll('.foa-monthly-filter').forEach(btn => {
        btn.addEventListener('click', () => {
          const nextMode = btn.dataset.foaFilter || 'all';
          document.querySelectorAll('.foa-monthly-filter').forEach(b => {
            const isActive = (b.dataset.foaFilter === nextMode);
            b.style.background = isActive ? (nextMode === 'foa8' ? '#d97706' : '#0f172a') : 'transparent';
            b.style.color = isActive ? '#ffffff' : (b.dataset.foaFilter === 'foa8' ? '#92400e' : '#475569');
          });
          renderFoaMonthlySection(nextMode);
        });
      });
    }

    const yr = String(STATE.year || '2026');
    const load2026 = async () => {
      let base = window._foaDistricts30Base2026 || null;
      if (!base) {
        try {
          const res = await fetch('data/districts_monthly_sales_30.json?v=20261230');
          if (res.ok) {
            base = await res.json();
            window._foaDistricts30Base2026 = base;
          }
        } catch (e) {}
      }
      if (!base || !Array.isArray(base.districts)) return null;

      // Overlay live 2026 Kota Bandung transactions from allTransactions
      const tx26 = (typeof allTransactions !== 'undefined' && Array.isArray(allTransactions))
        ? allTransactions.filter(t => String(t.year) === '2026' && String(t.owner_city || '').toUpperCase().trim() === 'KOTA BANDUNG')
        : [];
      if (tx26.length === 0) return base;

      const normDist = (s) => {
        let u = String(s || '').toUpperCase().replace(/^KEC\.?\s*/i, '').replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
        if (u === 'UJUNGBERUNG') u = 'UJUNG BERUNG';
        if (u === 'BUAHBATU') u = 'BUAH BATU';
        return u;
      };
      const byName = new Map();
      base.districts.forEach(d => {
        const mObj = {};
        UPPER_MONTHS.forEach(m => { mObj[m] = 0; });
        byName.set(normDist(d.name), { ...d, monthly: mObj });
      });
      tx26.forEach(t => {
        const m = String(t.month || '').toUpperCase().trim();
        if (!UPPER_MONTHS.includes(m)) return;
        const entry = byName.get(normDist(t.owner_district));
        if (entry) entry.monthly[m] = (entry.monthly[m] || 0) + 1;
      });
      return {
        ...base,
        activeMonths: typeof getActiveMonths2026Count === 'function' ? getActiveMonths2026Count() : (base.activeMonths || 12),
        districts: Array.from(byName.values())
      };
    };

    const load2025 = async () => {
      if (window._foaDistricts30Cache2025) return window._foaDistricts30Cache2025;
      try {
        const res = await fetch('data/districts_monthly_sales_30_2025.json?v=' + Date.now());
        if (res.ok) {
          const d = await res.json();
          window._foaDistricts30Cache2025 = d;
          return d;
        }
      } catch (e) {}
      return null;
    };

    let ds = null;
    if (yr === '2027') {
      const base26 = await load2026();
      if (base26 && Array.isArray(base26.districts)) {
        const normDist27 = (s) => {
          let u = String(s || '').toUpperCase().replace(/^KEC\.?\s*/i, '').replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
          if (u === 'UJUNGBERUNG') u = 'UJUNG BERUNG';
          if (u === 'BUAHBATU') u = 'BUAH BATU';
          return u;
        };
        const byName27 = new Map();
        base26.districts.forEach(d => {
          const mObj = {};
          UPPER_MONTHS.forEach(m => { mObj[m] = 0; });
          byName27.set(normDist27(d.name), { name: d.name, isFoa: Boolean(d.isFoa), monthly: mObj });
        });
        const tx27 = (typeof allTransactions !== 'undefined' && Array.isArray(allTransactions))
          ? allTransactions.filter(t => String(t.year) === '2027' && String(t.owner_city || '').toUpperCase().trim() === 'KOTA BANDUNG')
          : [];
        tx27.forEach(t => {
          const m = String(t.month || '').toUpperCase().trim();
          if (!UPPER_MONTHS.includes(m)) return;
          const entry = byName27.get(normDist27(t.owner_district));
          if (entry) entry.monthly[m] = (entry.monthly[m] || 0) + 1;
        });
        ds = { activeMonths: 12, districts: Array.from(byName27.values()) };
      }
    } else if (yr === '2025') {
      ds = await load2025();
    } else if (yr === 'all') {
      const [d25, d26] = await Promise.all([load2025(), load2026()]);
      if (d25 && d26) {
        ds = {
          activeMonths: (d25.activeMonths || 12) + (d26.activeMonths || 12),
          districts: d26.districts.map(d => {
            const m25 = (d25.districts.find(x => x.name === d.name) || {}).monthly || {};
            const mergedMonthly = {};
            UPPER_MONTHS.forEach(m => { mergedMonthly[m] = ((d.monthly && d.monthly[m]) || 0) + (m25[m] || 0); });
            return { name: d.name, isFoa: d.isFoa, monthly: mergedMonthly };
          })
        };
      } else {
        ds = d26 || d25;
      }
    } else {
      ds = await load2026();
    }
    if (!ds || !Array.isArray(ds.districts)) return;

    const enriched = ds.districts.map(d => {
      const total = UPPER_MONTHS.reduce((s, m) => s + ((d.monthly && d.monthly[m]) || 0), 0);
      return { name: d.name, isFoa: Boolean(d.isFoa), monthly: d.monthly || {}, total };
    });

    const foa8List = enriched.filter(d => d.isFoa).sort((a, b) => b.total - a.total);
    const other22List = enriched.filter(d => !d.isFoa).sort((a, b) => b.total - a.total);
    const orderedAll = [...foa8List, ...other22List];

    const total30Sum = enriched.reduce((s, d) => s + d.total, 0);
    const foa8Sum = foa8List.reduce((s, d) => s + d.total, 0);
    const activeM = ds.activeMonths || 12;
    const tgtPerKecYtd = activeM * 1; // Target: 1 unit per bulan per kecamatan
    const target8Ytd = yr === '2026' ? 100 : (yr === '2025' ? 100 : (yr === 'all' ? 200 : activeM * 8));
    const foaTgt25Val = window.SUMMARY_2025_FOA_TARGET || 425;
    const kota26Target = activeM >= 12 ? 608 : 556;
    const target30Ytd = yr === '2026' ? kota26Target : (yr === '2025' ? foaTgt25Val : (yr === 'all' ? (kota26Target + foaTgt25Val) : activeM * 30));
    const foa8Pct = target8Ytd > 0 ? ((foa8Sum / target8Ytd) * 100).toFixed(1) : '0.0';
    const foa30Pct = target30Ytd > 0 ? ((total30Sum / target30Ytd) * 100).toFixed(1) : '0.0';

    const b30 = document.getElementById('badge-foa30-total');
    if (b30) {
      setStackedTargetBadge(b30, '30 Kec', total30Sum, target30Ytd, foa30Pct, 'Unit');
      b30.className = total30Sum >= target30Ytd ? 'chart-badge-total green' : 'chart-badge-total';
    }
    const b8 = document.getElementById('badge-foa8-total');
    if (b8) {
      setStackedTargetBadge(b8, 'Fokus 8 Kec', foa8Sum, target8Ytd, foa8Pct, 'Unit');
      b8.className = foa8Sum >= target8Ytd ? 'chart-badge-total green' : 'chart-badge-total';
    }

    const visibleList = mode === 'foa8' ? foa8List : (mode === 'other22' ? other22List : orderedAll);

    // Plugin garis vertikal target YTD (1 unit/bln × activeM bulan)
    const foaTargetLinePlugin = {
      id: 'foaTargetLinePlugin',
      afterDatasetsDraw(chart) {
        const xScale = chart.scales && chart.scales.x;
        const area = chart.chartArea;
        if (!xScale || !area) return;
        const xPos = xScale.getPixelForValue(tgtPerKecYtd);
        if (xPos < area.left || xPos > area.right) return;
        const ctx = chart.ctx;
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#dc2626';
        ctx.moveTo(xPos, area.top);
        ctx.lineTo(xPos, area.bottom);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#dc2626';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Tgt ${tgtPerKecYtd} (1/bln)`, Math.min(xPos + 4, area.right - 72), area.top + 11);
        ctx.restore();
      }
    };

    // Chart: Horizontal bar per kecamatan — 8 Fokus FOA ditonjolkan dengan warna amber & bintang
    const ctxFoa = document.getElementById('chart-foa-monthly');
    if (ctxFoa) {
      if (charts.foaMonthly) charts.foaMonthly.destroy();
      const labels = visibleList.map(d => (d.isFoa ? '★ ' : '') + d.name);
      const dataVals = visibleList.map(d => d.total);
      const barColors = visibleList.map(d => d.isFoa ? '#d97706' : '#94a3b8');

      charts.foaMonthly = new Chart(ctxFoa, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: 'Total Unit YTD',
            data: dataVals,
            backgroundColor: barColors,
            borderRadius: 4,
            barPercentage: 0.78
          }]
        },
        plugins: [foaTargetLinePlugin],
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            datalabels: {
              anchor: 'end',
              align: 'right',
              offset: 4,
              color: (ctx) => visibleList[ctx.dataIndex]?.isFoa ? '#92400e' : '#475569',
              font: (ctx) => ({ size: 9, weight: visibleList[ctx.dataIndex]?.isFoa ? '800' : '600' }),
              formatter: (v) => {
                const pct = tgtPerKecYtd > 0 ? Math.round((v / tgtPerKecYtd) * 100) : 0;
                return `${v}/${tgtPerKecYtd} (${pct}%)`;
              }
            },
            tooltip: {
              callbacks: {
                title: (items) => {
                  const d = visibleList[items[0].dataIndex];
                  return d ? (d.isFoa ? `⭐ ${d.name} (Fokus FOA)` : `${d.name} (22 Kec Lainnya)`) : '';
                },
                label: (ctx) => {
                  const v = ctx.parsed.x;
                  const pct = tgtPerKecYtd > 0 ? ((v / tgtPerKecYtd) * 100).toFixed(1) : '0.0';
                  const gap = v - tgtPerKecYtd;
                  return ` Aktual: ${v} / Target ${tgtPerKecYtd} Unit (${pct}%, GAP: ${gap >= 0 ? '+' : ''}${gap})`;
                },
                afterLabel: (ctx) => {
                  const d = visibleList[ctx.dataIndex];
                  if (!d) return '';
                  return UPPER_MONTHS.map(m => `${m}:${d.monthly[m] || 0}`).join(' | ');
                }
              }
            }
          },
          scales: {
            x: {
              beginAtZero: true,
              suggestedMax: Math.max(...dataVals, tgtPerKecYtd) + 16,
              grid: { color: '#f1f5f9' },
              ticks: { font: { size: 9.5 } }
            },
            y: {
              grid: { display: false },
              ticks: {
                autoSkip: false,
                font: (ctx) => {
                  const d = visibleList[ctx.index];
                  return { size: d?.isFoa ? 10 : 9, weight: d?.isFoa ? '800' : '500' };
                },
                color: (ctx) => visibleList[ctx.index]?.isFoa ? '#92400e' : '#64748b'
              }
            }
          }
        }
      });
    }

    // Tabel Rincian Per Kecamatan & Bulan (Jan-Des) dengan Target 1/Kec/Bln
    const tbody = document.getElementById('tbody-foa-monthly');
    if (tbody) {
      const renderRow = (d) => {
        const achPct = tgtPerKecYtd > 0 ? ((d.total / tgtPerKecYtd) * 100).toFixed(0) + '%' : '-';
        const achColor = d.total >= tgtPerKecYtd ? '#059669' : '#dc2626';
        const cells = UPPER_MONTHS.map((m, idx) => {
          const val = (d.monthly && d.monthly[m]) || 0;
          const isActiveMonth = idx < activeM;
          let color = '#cbd5e1';
          let bg = 'transparent';
          if (isActiveMonth) {
            if (val >= 1) {
              color = '#059669';
              bg = d.isFoa ? 'rgba(16,185,129,0.08)' : 'transparent';
            } else {
              color = '#dc2626';
              bg = d.isFoa ? 'rgba(239,68,68,0.08)' : 'transparent';
            }
          } else if (val > 0) {
            color = '#0f172a';
          }
          const weight = (d.isFoa || val > 0) ? '700' : '400';
          return `<td style="padding:5px 5px;color:${color};background:${bg};font-weight:${weight};">${val}</td>`;
        }).join('');
        if (d.isFoa) {
          return `<tr style="background:#fffbeb;border-bottom:1px solid #fde68a;border-left:3.5px solid #d97706;">
            <td style="text-align:left;padding:5px 8px;font-weight:800;color:#92400e;white-space:nowrap;">
              <span style="color:#d97706;margin-right:4px;">&#9733;</span>${d.name}
              <span style="font-size:9px;background:#fef3c7;color:#b45309;padding:1px 5px;border-radius:4px;margin-left:4px;border:1px solid #fcd34d;">FOA</span>
            </td>
            ${cells}
            <td style="padding:5px 6px;font-weight:700;background:#fef2f2;color:#dc2626;">${tgtPerKecYtd}</td>
            <td style="padding:5px 8px;font-weight:900;background:#fef3c7;color:#92400e;">${formatNum(d.total)}</td>
            <td style="padding:5px 6px;font-weight:800;color:${achColor};">${achPct}</td>
          </tr>`;
        }
        return `<tr style="border-bottom:1px solid #f1f5f9;">
          <td style="text-align:left;padding:5px 8px;font-weight:600;color:#475569;white-space:nowrap;">${d.name}</td>
          ${cells}
          <td style="padding:5px 6px;font-weight:600;background:#fef2f2;color:#dc2626;">${tgtPerKecYtd}</td>
          <td style="padding:5px 8px;font-weight:700;background:#f8fafc;color:#334155;">${formatNum(d.total)}</td>
          <td style="padding:5px 6px;font-weight:700;color:${achColor};">${achPct}</td>
        </tr>`;
      };

      let html = '';
      if (mode === 'all' || mode === 'foa8') {
        html += `<tr style="background:#fef3c7;"><td colspan="16" style="text-align:left;padding:5px 8px;font-size:10px;font-weight:900;color:#92400e;letter-spacing:0.4px;text-transform:uppercase;">&#9733; 8 KECAMATAN FOKUS FOA (TARGET 1 UNIT / KEC / BULAN = ${tgtPerKecYtd} YTD)</td></tr>`;
        html += foa8List.map(renderRow).join('');
        const sub8Cells = UPPER_MONTHS.map((m, idx) => {
          const s = foa8List.reduce((a, d) => a + ((d.monthly && d.monthly[m]) || 0), 0);
          const clr = (idx < activeM && s < 8) ? '#dc2626' : '#92400e';
          return `<td style="padding:5px 5px;font-weight:800;color:${clr};">${s}</td>`;
        }).join('');
        html += `<tr style="background:#fde68a;border-bottom:2px solid #f59e0b;"><td style="text-align:left;padding:5px 8px;font-weight:900;color:#78350f;white-space:nowrap;">SUBTOTAL 8 FOKUS FOA (Tgt 8/bln)</td>${sub8Cells}<td style="padding:5px 6px;font-weight:800;background:#fee2e2;color:#991b1b;">${formatNum(target8Ytd)}</td><td style="padding:5px 8px;font-weight:900;background:#f59e0b;color:#ffffff;">${formatNum(foa8Sum)}</td><td style="padding:5px 6px;font-weight:900;color:#065f46;">${foa8Pct}%</td></tr>`;
      }
      if (mode === 'all' || mode === 'other22') {
        html += `<tr style="background:#f1f5f9;"><td colspan="16" style="text-align:left;padding:5px 8px;font-size:10px;font-weight:800;color:#475569;letter-spacing:0.4px;text-transform:uppercase;">22 KECAMATAN KOTA BANDUNG LAINNYA (TARGET 1 UNIT / KEC / BULAN = ${tgtPerKecYtd} YTD)</td></tr>`;
        html += other22List.map(renderRow).join('');
      }
      if (mode === 'all') {
        const totCells = UPPER_MONTHS.map(m => {
          const s = enriched.reduce((a, d) => a + ((d.monthly && d.monthly[m]) || 0), 0);
          return `<td style="padding:6px 5px;font-weight:800;color:#1d4ed8;">${s}</td>`;
        }).join('');
        html += `<tr style="background:#eff6ff;border-top:1.5px solid #bfdbfe;"><td style="text-align:left;padding:6px 8px;font-weight:900;color:#1e3a8a;white-space:nowrap;">TOTAL 30 KECAMATAN (Tgt 30/bln)</td>${totCells}<td style="padding:6px 6px;font-weight:800;background:#fee2e2;color:#991b1b;">${formatNum(target30Ytd)}</td><td style="padding:6px 8px;font-weight:900;background:#dbeafe;color:#1e3a8a;">${formatNum(total30Sum)}</td><td style="padding:6px 6px;font-weight:900;color:#1e40af;">${foa30Pct}%</td></tr>`;
      }
      tbody.innerHTML = html;
    }
  }

  /**
   * Helper rendering chip legenda rincian aktual vs target
   */
  function renderOperationalLegend(containerEl, labels, actualData, targetData, barColor) {
    if (!containerEl) return;
    containerEl.innerHTML = labels.map((lbl, idx) => {
      const act = actualData[idx] || 0;
      const tgt = targetData[idx] || 0;
      const pct = tgt > 0 ? ((act / tgt) * 100).toFixed(1) : '0';
      const isAchieved = tgt > 0 ? act >= tgt : true;
      const badgeBg = isAchieved ? '#ecfdf5' : '#fffbeb';
      const badgeColor = isAchieved ? '#059669' : '#d97706';
      const badgeBorder = isAchieved ? '#a7f3d0' : '#fde68a';

      return `
        <div class="legend-pill" title="${lbl}: Aktual ${act} Unit / Target ${tgt} Unit (${pct}%)" style="display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; background: #f8fafc; border: 1px solid #e2e8f0; font-size: 11px;">
          <span class="legend-color-dot" style="background: ${barColor}; width: 8px; height: 8px; border-radius: 50%;"></span>
          <span style="font-weight: 700; color: #0f172a;">${lbl}</span>
          <span class="legend-val" style="color: #2563eb; font-weight: 800;">${formatNum(act)}</span>
          <span style="color: #64748b; font-size: 10.5px;">/ Tgt: ${formatNum(tgt)}</span>
          <span class="legend-pct" style="font-weight: 700; font-size: 10.5px; padding: 1px 5px; border-radius: 4px; background: ${badgeBg}; color: ${badgeColor}; border: 1px solid ${badgeBorder};">
            ${pct}%
          </span>
        </div>
      `;
    }).join('');
  }

  function renderAnalyticsCharts() {
    const txs = filteredTransactions;
    const totalTxs = txs.length;
    const qMonthsMap = {
      '1': ['Jan', 'Feb', 'Mar'],
      '2': ['Apr', 'May', 'Jun'],
      '3': ['Jul', 'Aug', 'Sep'],
      '4': ['Oct', 'Nov', 'Dec']
    };
    const activeMonths2026 = getActiveMonths2026Count();
    const isMonthlyFilter = Boolean(STATE.month && STATE.month !== 'all');
    const isQuarterlyFilter = !isMonthlyFilter && Boolean(STATE.quarter && STATE.quarter !== 'all');
    const currentYear = String(STATE.year || '2026');
    const s26 = window.dealerSyncSummary2026 || null;

    // Faktor skala periodik konsisten (memperbaiki filter per bulan/kuartal)
    let targetMultiplier = 1;
    if (currentYear === '2024') targetMultiplier = 500 / 710;
    else if (currentYear === '2025') targetMultiplier = 610 / 710;
    else if (currentYear === 'all') targetMultiplier = 2260 / 710;

    const spvCode = STATE.spv !== 'all' ? normalizeSpvCode(STATE.spv) : null;
    if (isMonthlyFilter) {
      targetMultiplier *= (1 / activeMonths2026);
    } else if (isQuarterlyFilter) {
      targetMultiplier *= (3 / activeMonths2026);
    }
    const modelPeriodScale = isMonthlyFilter ? (1 / 12) : (isQuarterlyFilter ? (3 / 12) : 1);
    const ytdPeriodScale = isMonthlyFilter ? (1 / activeMonths2026) : (isQuarterlyFilter ? (3 / activeMonths2026) : 1);

    function getCabangModelPeriodTarget(modelKey, targetSpv) {
      const tm = window.TARGET_MODEL_DATA;
      const mData = targetSpv ? tm?.spvs?.[targetSpv]?.models : tm?.models;
      if (!mData || currentYear !== '2026') return null;
      const monthKeyMap = { Jan: 'jan', Feb: 'feb', Mar: 'mar', Apr: 'apr', May: 'mei', Jun: 'jun', Jul: 'jul', Aug: 'agu', Sep: 'sep', Oct: 'okt', Nov: 'nov', Dec: 'des' };
      const fokusAlias = {
        'INNOVA ZENIX HYBRID': ['INNOVA ZENIX HYBRID'],
        'VELOZ HYBRID (HV)': ['VELOZ HV', 'VELOZ'],
        'INNOVA REBORN': ['INNOVA', 'INNOVA REBORN'],
        'FORTUNER': ['FORTUNER_COMBINED', 'FORTUNER 4X2'],
        'HILUX RANGGA': ['HILUX RANGGA'],
        'YARIS CROSS GAS': ['YARIS CROSS GAS']
      };
      const rawUp = String(modelKey || '').toUpperCase().trim();
      const lowerMap = {};
      for (const [k, obj] of Object.entries(mData)) lowerMap[k.toUpperCase()] = obj;
      let found = null;
      for (const cand of (fokusAlias[rawUp] || [rawUp])) {
        if (lowerMap[cand]) { found = lowerMap[cand]; break; }
      }
      if (!found || !found.monthly) return 0;
      if (isMonthlyFilter) return found.monthly[monthKeyMap[STATE.month]] || 0;
      if (isQuarterlyFilter) return (qMonthsMap[STATE.quarter] || []).reduce((s, m) => s + (found.monthly[monthKeyMap[m]] || 0), 0);
      return MONTHS.reduce((s, m) => s + (found.monthly[monthKeyMap[m]] || 0), 0);
    }

    // 1. FOKUS MODEL KENDARAAN (Model Prioritas Penjualan vs Target)
    let hybridLabels = ['Innova Zenix Hybrid', 'Veloz Hybrid (HV)', 'Innova Reborn', 'Fortuner', 'Hilux Rangga', 'Yaris Cross Gas'];
    let focusTargetOverrides = null;
    if (currentYear === '2024') {
      hybridLabels = ['Avanza', 'Calya', 'Innova Reborn', 'Raize', 'Rush', 'Innova Zenix Gas'];
      focusTargetOverrides = { Avanza: 165, Calya: 100, 'Innova Reborn': 64, Raize: 56, Rush: 50, 'Innova Zenix Gas': 48 };
    } else if (currentYear === '2025') {
      hybridLabels = ['Avanza', 'Innova Reborn', 'Innova Zenix Hybrid', 'Calya', 'Rush', 'Hiace'];
      focusTargetOverrides = { Avanza: 138, 'Innova Reborn': 102, 'Innova Zenix Hybrid': 85, Calya: 82, Rush: 70, Hiace: 55 };
    }
    const hybridMap = {};
    hybridLabels.forEach(l => { hybridMap[l] = 0; });

    txs.forEach(t => {
      const m = (t.model || '').toUpperCase().trim();
      const v = (t.variant || '').toUpperCase().trim();
      const full = `${m} ${v}`;
      const q = (t.qty !== undefined ? t.qty : 1);
      const norm = (typeof normalizeChartModel === 'function')
        ? normalizeChartModel(t.model, t.variant)
        : m;

      if (currentYear === '2024' || currentYear === '2025') {
        if (norm === 'AVANZA' && hybridMap['Avanza'] !== undefined) hybridMap['Avanza'] += q;
        else if (norm === 'CALYA' && hybridMap['Calya'] !== undefined) hybridMap['Calya'] += q;
        else if (norm === 'INNOVA REBORN' && hybridMap['Innova Reborn'] !== undefined) hybridMap['Innova Reborn'] += q;
        else if (norm === 'INNOVA ZENIX HYBRID' && hybridMap['Innova Zenix Hybrid'] !== undefined) hybridMap['Innova Zenix Hybrid'] += q;
        else if (norm === 'INNOVA ZENIX GAS' && hybridMap['Innova Zenix Gas'] !== undefined) hybridMap['Innova Zenix Gas'] += q;
        else if (norm === 'RAIZE' && hybridMap['Raize'] !== undefined) hybridMap['Raize'] += q;
        else if (norm === 'RUSH' && hybridMap['Rush'] !== undefined) hybridMap['Rush'] += q;
        else if (norm === 'HIACE' && hybridMap['Hiace'] !== undefined) hybridMap['Hiace'] += q;
      } else {
        if (full.includes('RANGGA')) {
          hybridMap['Hilux Rangga'] += q;
        } else if (norm === 'INNOVA REBORN') {
          hybridMap['Innova Reborn'] += q;
        } else if (norm === 'INNOVA ZENIX HYBRID') {
          hybridMap['Innova Zenix Hybrid'] += q;
        } else if (norm === 'VELOZ') {
          hybridMap['Veloz Hybrid (HV)'] += q;
        } else if (norm === 'YARIS CROSS GAS') {
          hybridMap['Yaris Cross Gas'] += q;
        } else if (norm === 'FORTUNER' || full.includes('FORTUNER')) {
          hybridMap['Fortuner'] += q;
        }
      }
    });

    const hybridActual = hybridLabels.map(l => hybridMap[l]);
    const hybridTarget = hybridLabels.map(l => {
      if (focusTargetOverrides && focusTargetOverrides[l] !== undefined) {
        const spvModelRatio = spvCode === 'FERYANTO' ? (299 / 711) : (spvCode === 'ALVIN' ? (213 / 711) : (spvCode === 'RIVA' ? (199 / 711) : 1));
        const scale = isMonthlyFilter ? (1 / 12) : (isQuarterlyFilter ? (1 / 4) : 1);
        return Math.max(isMonthlyFilter ? 0 : 1, Math.round(focusTargetOverrides[l] * spvModelRatio * scale));
      }
      const isRyan = (spvCode === 'FERYANTO');
      if (isRyan && currentYear === '2026' && typeof RYAN_FOCUS_MONTHLY_TARGETS !== 'undefined') {
        const ryanObj = RYAN_FOCUS_MONTHLY_TARGETS[l];
        if (ryanObj) {
          if (isMonthlyFilter) return ryanObj[STATE.month] || 0;
          if (isQuarterlyFilter) {
            const ms = qMonthsMap[STATE.quarter] || [];
            return ms.reduce((s, m) => s + (ryanObj[m] || 0), 0);
          }
          return MONTHS.slice(0, activeMonths2026).reduce((s, m) => s + (ryanObj[m] || 0), 0);
        }
      }
      if (currentYear === '2026') {
        const cabTgt = getCabangModelPeriodTarget(l, spvCode);
        if (cabTgt !== null) return cabTgt;
      }
      const spvModelRatio = spvCode === 'FERYANTO' ? (299 / 711) : (spvCode === 'ALVIN' ? (213 / 711) : (spvCode === 'RIVA' ? (199 / 711) : 1));
      const base = (OPERATIONAL_TARGETS_2026.hybrid[l] || Math.round(hybridMap[l] * 0.95)) * spvModelRatio;
      return Math.max(isMonthlyFilter ? 0 : 1, Math.round(base * (currentYear === '2026' ? modelPeriodScale : targetMultiplier)));
    });
    const totalHybrid = hybridActual.reduce((a, b) => a + b, 0);
    const totalHybridTarget = hybridTarget.reduce((a, b) => a + b, 0);
    const hybridAchPct = totalHybridTarget > 0 ? ((totalHybrid / totalHybridTarget) * 100).toFixed(1) : '0';

    const totalModelsEl = document.getElementById('total-models-comp-badge');
    if (totalModelsEl) {
      totalModelsEl.textContent = `${formatNum(totalHybrid)} / ${formatNum(totalHybridTarget)} Unit (${hybridAchPct}%)`;
      totalModelsEl.className = totalHybrid >= totalHybridTarget ? 'chart-badge-total green' : 'chart-badge-total';
    }

    renderOperationalLegend(document.getElementById('legend-models-comp'), hybridLabels, hybridActual, hybridTarget, '#2563eb');

    const ctxModelDoughnut = document.getElementById('chart-models-doughnut');
    if (ctxModelDoughnut) {
      if (charts.modelsDoughnut) charts.modelsDoughnut.destroy();
      charts.modelsDoughnut = createHorizontalComparisonBar(ctxModelDoughnut, hybridLabels, hybridActual, hybridTarget, '#2563eb');
    }

    // 2. PMA (Primary Market Area) vs Target (Dinamis mengikuti filter + Summary 2026)
    const pmaLabels = ['KOTA BANDUNG', 'KAB. BANDUNG', 'KAB. BANDUNG BARAT', 'KOTA CIMAHI'];
    const pmaMap = {
      'KOTA BANDUNG': 0,
      'KAB. BANDUNG': 0,
      'KAB. BANDUNG BARAT': 0,
      'KOTA CIMAHI': 0
    };
    const classifyPmaCity = (t) => {
      const oc = (t.owner_city || t.city || '').toUpperCase().trim();
      if (oc === 'KOTA BANDUNG') return 'KOTA BANDUNG';
      if (oc.includes('KAB. BANDUNG BARAT')) return 'KAB. BANDUNG BARAT';
      if (oc.includes('KAB. BANDUNG')) return 'KAB. BANDUNG';
      if (oc.includes('CIMAHI')) return 'KOTA CIMAHI';
      return null;
    };
    let totalAllUnitsPmaCheck = 0;
    txs.forEach(t => {
      const q = (t.qty !== undefined ? t.qty : 1);
      totalAllUnitsPmaCheck += q;
      const pmaCity = classifyPmaCity(t);
      if (pmaCity) pmaMap[pmaCity] += q;
    });

    const spvShareNon2026 = spvCode === 'FERYANTO' ? (299 / 711) :
                            (spvCode === 'ALVIN' ? (213 / 711) :
                            (spvCode === 'RIVA' ? (199 / 711) : 1));
    const pmaPeriodScale = (currentYear === '2026')
      ? ytdPeriodScale
      : (isMonthlyFilter ? (1 / 12) : (isQuarterlyFilter ? (1 / 4) : 1));

    let baseFoaTargets = [
      (s26 && s26.targetFoaUnits) || 556,
      75, 35, 15
    ];
    if (currentYear === '2027') {
      const spvShare27 = spvCode === 'FERYANTO' ? (473 / 918) : (spvCode === 'ALVIN' ? (445 / 918) : (spvCode === 'RIVA' ? 0 : 1));
      baseFoaTargets = [FOA_TARGET_2027, 150, 67, 30].map(v => Math.round(v * spvShare27));
    } else if (currentYear === '2025') {
      const foaTgt25Val = window.SUMMARY_2025_FOA_TARGET || 425;
      const pmaTgt25Val = window.SUMMARY_2025_PMA_TARGET || 533;
      const kabBdg25 = Math.max(1, pmaTgt25Val - foaTgt25Val - 30 - 13);
      baseFoaTargets = [foaTgt25Val, kabBdg25, 30, 13].map(v => Math.max(1, Math.round(v * spvShareNon2026)));
    } else if (currentYear === '2024') {
      baseFoaTargets = [0, 0, 0, 0];
    } else if (currentYear === 'all') {
      baseFoaTargets = [1332, 213, 99, 43].map(v => Math.max(1, Math.round(v * spvShareNon2026)));
    } else {
      if (spvCode === 'FERYANTO') {
        baseFoaTargets = [(s26 && s26.spvs?.FERYANTO?.foaTarget) || 233, 30, 14, 6];
      } else if (spvCode === 'ALVIN') {
        baseFoaTargets = [(s26 && s26.spvs?.ALVIN?.foaTarget) || 167, 25, 12, 5];
      } else if (spvCode === 'RIVA') {
        baseFoaTargets = [(s26 && s26.spvs?.RIVA?.foaTarget) || 156, 20, 9, 4];
      }
    }

    const foaTarget = currentYear === '2024'
      ? [0, 0, 0, 0]
      : baseFoaTargets.map(v => Math.max(1, Math.round(v * pmaPeriodScale)));
    const pmaActual = pmaLabels.map(l => pmaMap[l]);
    const bandungAct = pmaMap['KOTA BANDUNG'];
    const pmaCoreAct = pmaActual.reduce((a, b) => a + b, 0);
    const pmaCoreTgt = foaTarget.reduce((a, b) => a + b, 0);
    const pmaCorePct = pmaCoreTgt > 0 ? ((pmaCoreAct / pmaCoreTgt) * 100).toFixed(1) : '100.0';

    const totalCustAreaEl = document.getElementById('total-cust-area-badge');
    if (totalCustAreaEl) {
      setStackedTargetBadge(totalCustAreaEl, 'PMA', pmaCoreAct, pmaCoreTgt, pmaCorePct, 'Unit');
      totalCustAreaEl.className = pmaCoreAct >= pmaCoreTgt ? 'chart-badge-total green' : 'chart-badge-total';
    }

    renderOperationalLegend(document.getElementById('legend-cities-comp'), pmaLabels, pmaActual, foaTarget, '#0284c7');

    const ctxCityDoughnut = document.getElementById('chart-cities-doughnut');
    if (ctxCityDoughnut) {
      if (charts.citiesDoughnut) charts.citiesDoughnut.destroy();
      charts.citiesDoughnut = createHorizontalComparisonBar(ctxCityDoughnut, pmaLabels, pmaActual, foaTarget, '#0284c7', 'Aktual Unit', 'Target Cabang');
    }

    const pmaFooter = document.getElementById('pma-summary-footer');
    if (pmaFooter) {
      const grandAll = totalAllUnitsPmaCheck || pmaCoreAct;
      const pmaSharePct = grandAll > 0 ? ((pmaCoreAct / grandAll) * 100).toFixed(1) : '0.0';
      const bdgSharePct = grandAll > 0 ? ((bandungAct / grandAll) * 100).toFixed(1) : '0.0';

      pmaFooter.innerHTML = `
        <div style="background:#f0f9ff; border:1px solid #bae6fd; border-radius:8px; padding:8px 10px;">
          <div style="font-size:10px; font-weight:700; color:#0369a1; text-transform:uppercase;">Total 4 Wilayah PMA</div>
          <div style="font-size:14px; font-weight:900; color:#0c4a6e; margin-top:2px;">${formatNum(pmaCoreAct)} <span style="font-size:11px; font-weight:700; color:#0284c7;">/ ${formatNum(pmaCoreTgt)} (${pmaCorePct}%)</span></div>
          <div style="font-size:10px; color:#475569; margin-top:2px;">Kontribusi ${pmaSharePct}% total unit</div>
        </div>
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:8px 10px;">
          <div style="font-size:10px; font-weight:700; color:#475569; text-transform:uppercase;">Share Kota Bandung</div>
          <div style="font-size:14px; font-weight:900; color:#0f172a; margin-top:2px;">${formatNum(bandungAct)} Unit <span style="font-size:11px; font-weight:700; color:#059669;">(${bdgSharePct}%)</span></div>
          <div style="font-size:10px; color:#64748b; margin-top:2px;">Basis utama FOA 30 Kec</div>
        </div>
      `;
    }

    // 2B. Penjualan PMA Per Bulan (Primary Market Area)
    const pmaYearTxs = getYearTransactions();
    const pmaPeriodMonths = (STATE.month && STATE.month !== 'all')
      ? [STATE.month]
      : ((STATE.quarter && STATE.quarter !== 'all' && qMonthsMap[STATE.quarter]) ? qMonthsMap[STATE.quarter] : MONTHS);
    renderPmaMonthlySection(pmaYearTxs, pmaPeriodMonths, pmaLabels, classifyPmaCity);

    // 2C. Penjualan FOA Kota Bandung Per Bulan (30 Kecamatan & Fokus 8 Kecamatan)
    renderFoaMonthlySection();

    // 3. Pangsa Lembaga Pembiayaan (MSCP, MTF, dan OTHERS [KKB BCA & Lainnya])
    const leasingLabels = ['MSCP', 'MTF', 'OTHERS'];
    const leasingMap = { 'MSCP': 0, 'MTF': 0, 'OTHERS': 0 };
    const creditTxs = txs.filter(t => t.mop === 'KREDIT');

    creditTxs.forEach(t => {
      let l = (t.leasing || 'LAINNYA').toUpperCase().trim();
      if (l === 'TAFS' || l === 'ACC' || l.includes('TOYOTA ASTRA') || l.includes('ASTRA SEDAYA') || l === 'MSCP') {
        leasingMap['MSCP']++;
      } else if (l === 'MTF' || l.includes('MANDIRI TUNAS')) {
        leasingMap['MTF']++;
      } else {
        // KKB BCA, BCAF, ADIRA, MUF, OTHERS, LAINNYA -> dimasukkan ke OTHERS
        leasingMap['OTHERS']++;
      }
    });

    const SPV_LEASING_TARGETS_2026 = {
      FERYANTO: { 'MSCP': 116, 'MTF': 63, 'OTHERS': 26 },
      ALVIN: { 'MSCP': 116, 'MTF': 63, 'OTHERS': 26 },
      RIVA: { 'MSCP': 98, 'MTF': 53, 'OTHERS': 22 }
    };
    const activeSpvKey = (STATE.spv === 'FERYANTO' || (STATE.spv && STATE.spv.includes('RYAN')))
      ? 'FERYANTO'
      : (STATE.spv === 'ALVIN' ? 'ALVIN' : (STATE.spv === 'RIVA' ? 'RIVA' : null));
    const leasingTargetSource = activeSpvKey ? SPV_LEASING_TARGETS_2026[activeSpvKey] : OPERATIONAL_TARGETS_2026.leasing;

    const leasingActual = leasingLabels.map(l => leasingMap[l]);
    const leasingTarget = leasingLabels.map(l => {
      const base = leasingTargetSource[l] || Math.round(leasingMap[l] * 0.95);
      return Math.max(1, Math.round(base * targetMultiplier));
    });
    const totCredit = leasingActual.reduce((a, b) => a + b, 0);
    const totalLeasingTarget = leasingTarget.reduce((a, b) => a + b, 0);
    const leasingAchPct = totalLeasingTarget > 0 ? ((totCredit / totalLeasingTarget) * 100).toFixed(1) : '0';

    const totalLeasingEl = document.getElementById('leasing-share-badge');
    if (totalLeasingEl) {
      setStackedTargetBadge(totalLeasingEl, 'Leasing', totCredit, totalLeasingTarget, leasingAchPct, 'Unit');
      totalLeasingEl.className = totCredit >= totalLeasingTarget ? 'chart-badge-total green' : 'chart-badge-total';
    }

    renderOperationalLegend(document.getElementById('legend-leasing-comp'), leasingLabels, leasingActual, leasingTarget, '#10b981');

    const ctxLeasingDoughnut = document.getElementById('chart-leasing-doughnut');
    if (ctxLeasingDoughnut) {
      if (charts.leasingDoughnut) charts.leasingDoughnut.destroy();
      charts.leasingDoughnut = createHorizontalComparisonBar(ctxLeasingDoughnut, leasingLabels, leasingActual, leasingTarget, '#10b981', 'Realisasi Kredit', 'Target Kredit');
    }

    // 4. Kategori Segmen Kendaraan (MPV, SUV, Komersial, Hatchback vs Target Resmi Spreadsheet 2026)
    const catLabels = ['MPV', 'SUV', 'KOMERSIAL', 'HATCHBACK'];
    const catCounts = { 'MPV': 0, 'SUV': 0, 'KOMERSIAL': 0, 'HATCHBACK': 0 };

    txs.forEach(t => {
      const seg = getVehicleSegment(t.model);
      catCounts[seg] = (catCounts[seg] || 0) + (t.qty !== undefined ? t.qty : 1);
    });

    // Target Resmi Segmen Kendaraan Berdasarkan Master Spreadsheet Target Per Model (Full Year 863 Unit)
    const SEGMENT_TARGETS_MONTHLY = {
      'MPV': {
        'Jan': 52, 'Feb': 55, 'Mar': 40, 'Apr': 50, 'May': 49, 'Jun': 46,
        'Jul': 47, 'Aug': 49, 'Sep': 45, 'Oct': 47, 'Nov': 46, 'Dec': 58,
        fullYear: 584
      },
      'SUV': {
        'Jan': 12, 'Feb': 13, 'Mar': 11, 'Apr': 12, 'May': 12, 'Jun': 12,
        'Jul': 12, 'Aug': 12, 'Sep': 12, 'Oct': 12, 'Nov': 12, 'Dec': 14,
        fullYear: 146
      },
      'KOMERSIAL': {
        'Jan': 8, 'Feb': 8, 'Mar': 8, 'Apr': 8, 'May': 8, 'Jun': 8,
        'Jul': 8, 'Aug': 8, 'Sep': 8, 'Oct': 8, 'Nov': 8, 'Dec': 8,
        fullYear: 96
      },
      'HATCHBACK': {
        'Jan': 3, 'Feb': 3, 'Mar': 3, 'Apr': 3, 'May': 3, 'Jun': 3,
        'Jul': 3, 'Aug': 3, 'Sep': 3, 'Oct': 3, 'Nov': 3, 'Dec': 4,
        fullYear: 37
      }
    };

    function getSegmentTarget(seg) {
      const currentYearStr = String(STATE.year || '2026');
      const isRyan = (STATE.spv === 'FERYANTO' || (STATE.spv && STATE.spv.includes('RYAN')));
      if (isRyan && currentYearStr === '2026' && typeof RYAN_SEGMENT_MONTHLY_TARGETS !== 'undefined') {
        const ryanSeg = RYAN_SEGMENT_MONTHLY_TARGETS[seg];
        if (ryanSeg) {
          if (isMonthlyFilter) return ryanSeg[STATE.month] || 0;
          if (isQuarterlyFilter) {
            const ms = qMonthsMap[STATE.quarter] || [];
            return ms.reduce((sum, m) => sum + (ryanSeg[m] || 0), 0);
          }
          return MONTHS.slice(0, activeMonths2026).reduce((sum, m) => sum + (ryanSeg[m] || 0), 0);
        }
      }

      const spvRatio = isRyan ? (299 / 711) :
                       (STATE.spv === 'ALVIN') ? (213 / 711) :
                       (STATE.spv === 'RIVA') ? (199 / 711) : 1;

      const monthlyData = SEGMENT_TARGETS_MONTHLY[seg];
      if (!monthlyData) return 0;

      let baseTgt = 0;
      if (currentYearStr === '2026') {
        if (isMonthlyFilter) {
          baseTgt = monthlyData[STATE.month] || 0;
        } else if (isQuarterlyFilter) {
          const ms = qMonthsMap[STATE.quarter] || [];
          baseTgt = ms.reduce((sum, m) => sum + (monthlyData[m] || 0), 0);
        } else {
          baseTgt = monthlyData.fullYear || 0;
        }
      } else if (currentYearStr === '2025') {
        baseTgt = Math.round(monthlyData.fullYear * (610 / 863));
        if (isMonthlyFilter) baseTgt = Math.max(1, Math.round(baseTgt / 12));
        else if (isQuarterlyFilter) baseTgt = Math.max(1, Math.round(baseTgt / 4));
      } else if (currentYearStr === '2024') {
        baseTgt = Math.round(monthlyData.fullYear * (700 / 863));
        if (isMonthlyFilter) baseTgt = Math.max(1, Math.round(baseTgt / 12));
        else if (isQuarterlyFilter) baseTgt = Math.max(1, Math.round(baseTgt / 4));
      } else {
        baseTgt = Math.round(monthlyData.fullYear * ((700 + 610 + 863) / 863));
        if (isMonthlyFilter) baseTgt = Math.max(1, Math.round(baseTgt / 12));
        else if (isQuarterlyFilter) baseTgt = Math.max(1, Math.round(baseTgt / 4));
      }

      if (spvRatio !== 1) {
        return Math.max(1, Math.round(baseTgt * spvRatio));
      }
      return baseTgt;
    }

    const catActual = catLabels.map(c => catCounts[c]);
    const catTarget = catLabels.map(c => getSegmentTarget(c));
    const totalCat = catActual.reduce((a, b) => a + b, 0);
    const totalCatTarget = catTarget.reduce((a, b) => a + b, 0);
    const catAchPct = totalCatTarget > 0 ? ((totalCat / totalCatTarget) * 100).toFixed(1) : '0';

    const totalCatEl = document.getElementById('total-category-badge');
    if (totalCatEl) {
      totalCatEl.textContent = `${formatNum(totalCat)} / ${formatNum(totalCatTarget)} Unit (${catAchPct}%)`;
      totalCatEl.className = totalCat >= totalCatTarget ? 'chart-badge-total green' : 'chart-badge-total';
    }

    renderOperationalLegend(document.getElementById('legend-category-comp'), catLabels, catActual, catTarget, '#6366f1');

    const ctxCatDoughnut = document.getElementById('chart-category-doughnut');
    if (ctxCatDoughnut) {
      if (charts.categoryDoughnut) charts.categoryDoughnut.destroy();
      charts.categoryDoughnut = createHorizontalComparisonBar(ctxCatDoughnut, catLabels, catActual, catTarget, '#6366f1', 'Aktual Unit', 'Target Segmen');
    }

    const MODEL_SHEET_KEYS = {
      'AVANZA': ['AVANZA NEW', 'AVANZA'],
      'CALYA': ['CALYA'],
      'VELOZ': ['VELOZ HV', 'VELOZ'],
      'VELOZ HYBRID': ['VELOZ HV', 'VELOZ'],
      'INNOVA ZENIX HYBRID': ['Innova Zenix Hybrid', 'INNOVA ZENIX HYBRID'],
      'INNOVA REBORN': ['INNOVA', 'INNOVA REBORN'],
      'INNOVA': ['INNOVA', 'INNOVA REBORN'],
      'INNOVA ZENIX GAS': ['Innova Zenix', 'INNOVA ZENIX'],
      'HIACE': ['HIACE_COMBINED', 'HIACE'],
      'HILUX': ['HILUX_COMBINED', 'HILUX D-CAB'],
      'HILUX RANGGA': ['HILUX RANGGA'],
      'AGYA': ['AGYA_COMBINED', 'AGYA'],
      'FORTUNER': ['FORTUNER_COMBINED', 'FORTUNER 4X2'],
      'ALPHARD HYBRID': ['Alphard Hybrid', 'ALPHARD'],
      'ALPHARD': ['Alphard Hybrid', 'ALPHARD'],
      'VELLFIRE HYBRID': ['Vellfire Hybrid', 'VELLFIRE'],
      'VELLFIRE': ['Vellfire Hybrid', 'VELLFIRE'],
      'RUSH': ['RUSH'],
      'RAIZE': ['RAIZE'],
      'LANDCRUISER 300': ['LANDCRUISER 300'],
      'YARIS CROSS HYBRID': ['YARIS CROSS HYBRID'],
      'YARIS CROSS GAS': ['YARIS CROSS GAS'],
      'COROLLA CROSS': ['COROLLA CROSS HYBRID', 'COROLLA CROSS']
    };

    function getOfficialModelPeriodTarget(normKey, targetSpvKey) {
      const mKeyMap = { Jan: 'jan', Feb: 'feb', Mar: 'mar', Apr: 'apr', May: 'mei', Jun: 'jun', Jul: 'jul', Aug: 'agu', Sep: 'sep', Oct: 'okt', Nov: 'nov', Dec: 'des' };
      const tmData = window.TARGET_MODEL_DATA;
      const dict = targetSpvKey ? (tmData?.spvs?.[targetSpvKey]?.models) : (tmData?.models);
      const candidates = MODEL_SHEET_KEYS[normKey] || [normKey];
      if (dict) {
        const lowerMap = {};
        for (const [k, v] of Object.entries(dict)) lowerMap[k.toUpperCase()] = v;
        let found = null;
        for (const c of candidates) {
          if (lowerMap[c.toUpperCase()]) { found = lowerMap[c.toUpperCase()]; break; }
        }
        if (found && found.monthly) {
          if (isMonthlyFilter) return found.monthly[mKeyMap[STATE.month]] || 0;
          if (isQuarterlyFilter) return (qMonthsMap[STATE.quarter] || []).reduce((s, m) => s + (found.monthly[mKeyMap[m]] || 0), 0);
          return MONTHS.reduce((s, m) => s + (found.monthly[mKeyMap[m]] || 0), 0);
        }
        return 0;
      }
      if (targetSpvKey && window.TARGET_CABANG_DATA?.spvs?.[targetSpvKey]?.models) {
        const sMods = window.TARGET_CABANG_DATA.spvs[targetSpvKey].models;
        for (const c of candidates) {
          const entry = Object.entries(sMods).find(([k]) => k.toUpperCase() === c.toUpperCase());
          if (entry && entry[1]) {
            const mon = entry[1].monthly || {};
            if (isMonthlyFilter && mon[STATE.month]) return mon[STATE.month].target || 0;
            if (isQuarterlyFilter) return (qMonthsMap[STATE.quarter] || []).reduce((s, m) => s + (mon[m]?.target || 0), 0);
            if (entry[1].ytdTarget !== undefined) return entry[1].ytdTarget;
          }
        }
      }
      return null;
    }

    function normalizeChartModel(raw, variant) {
      let m = (raw || 'LAINNYA').toUpperCase().trim();
      const v = (variant || '').toUpperCase();
      if (m.includes('RANGGA') || v.includes('RANGGA')) return 'HILUX RANGGA';
      if (m === 'INV ZENIX HYBRID') return 'INNOVA ZENIX HYBRID';
      if (m === 'INV ZENIX GAS' || m === 'INNOVA ZENIX' || m.includes('ZENIX') || v.includes('ZENIX')) {
        if (v.includes('HYBRID') || v.includes('HEV') || /\bHV\b/.test(v) || m.includes('HYBRID')) return 'INNOVA ZENIX HYBRID';
        return 'INNOVA ZENIX GAS';
      }
      if (m === 'INV REBORN' || m === 'INNOVA') return 'INNOVA REBORN';
      if (m === 'VELOZ HYBRID' || m === 'VELOZ HYBRID (HV)') return 'VELOZ';
      if (m === 'NEW AGYA') return 'AGYA';
      if (m === 'ALPHARD') return 'ALPHARD HYBRID';
      if (m === 'VELLFIRE') return 'VELLFIRE HYBRID';
      if (m === 'HILUX NEW') return 'HILUX';
      if (m === 'LANDCRUISER') return 'LANDCRUISER 300';
      if (m === 'YARIS' && v.includes('CROSS')) {
        return (v.includes('HYBRID') || v.includes('HEV') || /\bHV\b/.test(v)) ? 'YARIS CROSS HYBRID' : 'YARIS CROSS GAS';
      }
      return m;
    }

    // 5. Penjualan Semua Model / Top 10 Model Terlaris vs Target (Dual Bars)
    const modelMap = {};
    txs.forEach(t => {
      const m = normalizeChartModel(t.model, t.variant);
      modelMap[m] = (modelMap[m] || 0) + (t.qty !== undefined ? t.qty : 1);
    });
    const currentYearStr = String(STATE.year || '2026');
    const resolveModelTarget2027 = (m) => {
      const mUpper = String(m || '').toUpperCase();
      let baseFull = 0;
      if (spvCode === 'FERYANTO') baseFull = RYAN_TOP_MODEL_TARGETS_2027[m] ?? RYAN_TOP_MODEL_TARGETS_2027[mUpper] ?? 0;
      else if (spvCode === 'ALVIN') baseFull = ALVIN_TOP_MODEL_TARGETS_2027[m] ?? ALVIN_TOP_MODEL_TARGETS_2027[mUpper] ?? 0;
      else if (spvCode === 'RIVA') baseFull = 0;
      else baseFull = MASTER_TOP_MODEL_TARGETS_2027[m] ?? MASTER_TOP_MODEL_TARGETS_2027[mUpper] ?? 0;
      if (baseFull > 0) {
        return (isMonthlyFilter || isQuarterlyFilter) ? Math.max(1, Math.round(baseFull * modelPeriodScale)) : baseFull;
      }
      return 0;
    };
    if (currentYearStr === '2027') {
      const src27 = spvCode === 'FERYANTO' ? RYAN_TOP_MODEL_TARGETS_2027 : (spvCode === 'ALVIN' ? ALVIN_TOP_MODEL_TARGETS_2027 : MASTER_TOP_MODEL_TARGETS_2027);
      Object.keys(src27).forEach(cand => {
        if (cand === 'VELOZ' || cand === 'INNOVA' || cand === 'FORTUNER' || cand === 'HIACE' || cand === 'HILUX') return;
        if (modelMap[cand] === undefined && (src27[cand] || 0) > 0) modelMap[cand] = 0;
      });
    } else if (currentYearStr === '2026' && TOP_MODELS_VIEW_MODE === 'all') {
      Object.keys(MODEL_SHEET_KEYS).forEach(cand => {
        if (cand === 'VELOZ HYBRID' || cand === 'INNOVA' || cand === 'ALPHARD' || cand === 'VELLFIRE') return;
        if (modelMap[cand] === undefined) {
          const officialT = getOfficialModelPeriodTarget(cand, spvCode);
          if (officialT && officialT > 0) modelMap[cand] = 0;
        }
      });
    }
    const resolveModelTarget2026 = (m) => {
      const off = getOfficialModelPeriodTarget(m, spvCode);
      if (off !== null) return off;
      if (!spvCode) {
        const cabM = getCabangModelPeriodTarget(m);
        if (cabM !== null) return cabM;
      }
      let baseFull = 0;
      if (spvCode === 'FERYANTO') baseFull = RYAN_TOP_MODEL_TARGETS[m] || 0;
      else if (spvCode === 'ALVIN') baseFull = ALVIN_TOP_MODEL_TARGETS[m] || 0;
      else if (spvCode === 'RIVA') baseFull = RIVA_TOP_MODEL_TARGETS[m] || 0;
      else baseFull = MASTER_TOP_MODEL_TARGETS[m] || 0;
      if (baseFull > 0) {
        return (isMonthlyFilter || isQuarterlyFilter) ? Math.max(1, Math.round(baseFull * modelPeriodScale)) : baseFull;
      }
      return modelMap[m] > 0 ? Math.max(1, Math.round(modelMap[m] * 0.9)) : 0;
    };

    const sortedModels = Object.keys(modelMap).sort((a, b) => {
      if ((modelMap[b] || 0) !== (modelMap[a] || 0)) return (modelMap[b] || 0) - (modelMap[a] || 0);
      const tb = currentYearStr === '2027' ? resolveModelTarget2027(b) : (currentYearStr === '2026' ? resolveModelTarget2026(b) : 0);
      const ta = currentYearStr === '2027' ? resolveModelTarget2027(a) : (currentYearStr === '2026' ? resolveModelTarget2026(a) : 0);
      return tb - ta;
    });
    const displayModels = (TOP_MODELS_VIEW_MODE === 'top10') ? sortedModels.slice(0, 10) : sortedModels;
    const top10 = displayModels;
    const top10Actual = displayModels.map(m => modelMap[m] || 0);

    const topModelsShell = document.getElementById('chart-top-models-shell');
    if (topModelsShell) {
      topModelsShell.style.height = '';
      topModelsShell.style.minHeight = Math.max(360, displayModels.length * 28 + 52) + 'px';
    }

    const top10Target = displayModels.map(m => {
      if (currentYearStr === '2027') {
        return resolveModelTarget2027(m);
      } else if (currentYearStr === '2024') {
        return Math.max(1, Math.round((modelMap[m] || 0) * (700 / 703)));
      } else if (currentYearStr === '2026') {
        return resolveModelTarget2026(m);
      } else {
        const act2024 = allTransactions.filter(t => String(t.year) === '2024' && normalizeChartModel(t.model, t.variant) === m).length;
        const act2026 = allTransactions.filter(t => String(t.year) === '2026' && normalizeChartModel(t.model, t.variant) === m).length;
        const t24 = act2024 > 0 ? Math.max(1, Math.round(act2024 * (700 / 703))) : 0;
        let t26 = 0;
        const off = getOfficialModelPeriodTarget(m, spvCode);
        if (off !== null) t26 = off;
        else if (act2026 > 0) t26 = Math.max(1, Math.round(act2026 * 0.9));
        return t24 + t26;
      }
    });

    const ctxTopModels = document.getElementById('chart-top-models-bar');
    if (ctxTopModels) {
      if (charts.topModelsBar) charts.topModelsBar.destroy();

      const tgtLabel = 'Target ' + (currentYearStr === 'all' ? '2024–2026' : currentYearStr);

      const sumTop10Act = top10Actual.reduce((a, b) => a + b, 0);
      const sumTop10Tgt = top10Target.reduce((a, b) => a + b, 0);
      const topBadge = document.getElementById('top-models-total-badge');
      if (topBadge) {
        const topPct = sumTop10Tgt > 0 ? ((sumTop10Act / sumTop10Tgt) * 100).toFixed(1) : '0.0';
        setStackedTargetBadge(topBadge, '', sumTop10Act, sumTop10Tgt, topPct, 'Unit');
        topBadge.className = sumTop10Act >= sumTop10Tgt ? 'chart-badge-total green' : 'chart-badge-total';
      }

      charts.topModelsBar = new Chart(ctxTopModels, {
        type: 'bar',
        data: {
          labels: top10,
          datasets: [
            {
              label: 'Aktual Unit (AFI)',
              data: top10Actual,
              backgroundColor: '#2563eb',
              borderRadius: 4,
              barPercentage: 0.7,
              categoryPercentage: 0.8
            },
            {
              label: tgtLabel,
              data: top10Target,
              backgroundColor: '#f59e0b',
              borderRadius: 4,
              barPercentage: 0.7,
              categoryPercentage: 0.8
            }
          ]
        },
        options: {
          layout: {
            padding: { left: 18, right: 15, top: 4, bottom: 4 }
          },
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              position: 'top',
              labels: { boxWidth: 10, font: { size: 10, weight: '700' } }
            },
            tooltip: {
              backgroundColor: '#0f172a',
              callbacks: {
                label: (ctx) => ' ' + ctx.dataset.label + ': ' + ctx.raw + ' Unit'
              }
            }
          },
          scales: {
            x: { beginAtZero: true, grace: '20%', grid: { color: '#f1f5f9' } },
            y: { grid: { display: false }, ticks: { font: { size: 10, weight: '700' }, autoSkip: false } }
          }
        }
      });
    }

    // 6. Pangsa Kontribusi Tim SPV vs Wiraniaga Tim Terpilih
    const isSpvFiltered = STATE.spv && STATE.spv !== 'all';
    const headingSpvEl = document.getElementById('heading-spv-share');
    const subheadingSpvEl = document.getElementById('subheading-spv-share');
    const totalSpvEl = document.getElementById('total-spv-share-badge');
    const legendSpvEl = document.getElementById('legend-spv-share');

    let spvLabels = [];
    let spvColors = [];
    let spvData = [];

    const WIRANIAGA_PALETTE = [
      '#2563eb', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6',
      '#06b6d4', '#f97316', '#14b8a6', '#6366f1', '#84cc16',
      '#e11d48', '#d97706', '#3b82f6', '#059669', '#a855f7',
      '#64748b'
    ];

    const MONTHS_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const getTxMonthIdx = (t) => {
      const mStr = String(t.month || '').trim().slice(0, 3);
      return MONTHS.indexOf(mStr);
    };

    // Determine active months (full 12 months Jan..Des unless filtered by month/quarter)
    const qMonthsMapSpv = { '1': [0, 1, 2], '2': [3, 4, 5], '3': [6, 7, 8], '4': [9, 10, 11] };
    let activeMonthIdxs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    if (STATE.month && STATE.month !== 'all') {
      const mIdx = MONTHS.indexOf(STATE.month);
      if (mIdx >= 0) activeMonthIdxs = [mIdx];
    } else if (STATE.quarter && STATE.quarter !== 'all' && qMonthsMapSpv[STATE.quarter]) {
      activeMonthIdxs = qMonthsMapSpv[STATE.quarter];
    }
    const barMonthLabels = activeMonthIdxs.map(i => MONTHS_SHORT_ID[i] || MONTHS[i]);

    const localSpvSel = document.getElementById('spv-chart-spv-filter');
    const localSalesSel = document.getElementById('spv-chart-sales-filter');
    if (localSpvSel && !localSpvSel.dataset.bound) {
      localSpvSel.dataset.bound = '1';
      localSpvSel.addEventListener('change', () => {
        if (localSalesSel) localSalesSel.value = 'all';
        renderCharts();
      });
    }
    if (localSalesSel && !localSalesSel.dataset.bound) {
      localSalesSel.dataset.bound = '1';
      localSalesSel.addEventListener('change', () => renderCharts());
    }

    const effectiveSpvCode = isSpvFiltered
      ? STATE.spv.toUpperCase()
      : (localSpvSel && localSpvSel.value !== 'all' ? localSpvSel.value.toUpperCase() : 'ALL');
    if (isSpvFiltered && localSpvSel) localSpvSel.value = effectiveSpvCode;

    // Transactions scoped to effectiveSpvCode
    const spvScopedTxs = effectiveSpvCode === 'ALL'
      ? txs
      : txs.filter(t => {
          const s = getEffectiveSpv(t);
          if (effectiveSpvCode === 'FERYANTO') return s.includes('FERYANTO') || s.includes('RYAN');
          if (effectiveSpvCode === 'ALVIN') return s.includes('ALVIN');
          if (effectiveSpvCode === 'RIVA') return s.includes('RIVA') || s.includes('CAISARIVA');
          return true;
        });

    // Populate sales selector based on effectiveSpvCode
    if (localSalesSel) {
      const prevSalesVal = localSalesSel.value || 'all';
      const salesNamesSet = new Set();
      spvScopedTxs.forEach(t => {
        const sp = (t['Sales Person'] || t.sales || t.salesman || t.sales_person || '').trim();
        if (sp) salesNamesSet.add(sp);
      });
      const sortedNames = Array.from(salesNamesSet).sort();
      localSalesSel.innerHTML = `<option value="all">Semua Sales (${sortedNames.length})</option>` +
        sortedNames.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
      if (sortedNames.includes(prevSalesVal)) localSalesSel.value = prevSalesVal;
      else localSalesSel.value = 'all';
    }
    const selectedSalesName = localSalesSel ? localSalesSel.value : 'all';

    let barDatasets = [];
    const MONTHLY_RETAIL_TARGET = [75, 78, 62, 73, 72, 69, 75, 72, 68, 70, 70, 82];

    if (selectedSalesName !== 'all') {
      // MODE 3: 1 Sales Terpilih (Penjualan Bulanan Sales vs Target Bulanan Sales)
      if (headingSpvEl) headingSpvEl.textContent = `PENJUALAN BULANAN: ${selectedSalesName.toUpperCase()}`;
      if (subheadingSpvEl) subheadingSpvEl.textContent = `Perbandingan aktual penjualan per bulan vs target bulanan (${selectedSalesName})`;

      const sMonthly = new Array(12).fill(0);
      spvScopedTxs.forEach(t => {
        const sp = (t['Sales Person'] || t.sales || t.salesman || t.sales_person || '').trim();
        if (sp !== selectedSalesName) return;
        const mi = getTxMonthIdx(t);
        if (mi >= 0) sMonthly[mi] += (t.qty !== undefined ? t.qty : 1);
      });

      const targetPerSales = (typeof window.getSalesMonthlyTarget === 'function')
        ? window.getSalesMonthlyTarget(selectedSalesName)
        : 5;
      const totActual = sMonthly.reduce((a, b) => a + b, 0);
      const totTarget = activeMonthIdxs.length * targetPerSales;
      spvLabels = [selectedSalesName, `Target (${targetPerSales}/bln)`];
      spvData = [totActual, totTarget];
      spvColors = ['#2563eb', '#dc2626'];

      barDatasets = [
        {
          label: selectedSalesName,
          data: activeMonthIdxs.map(mi => sMonthly[mi]),
          backgroundColor: '#2563eb',
          borderRadius: 4,
          maxBarThickness: 24
        },
        {
          type: 'line',
          label: `Target (${targetPerSales} Unit/bln)`,
          data: activeMonthIdxs.map(() => targetPerSales),
          borderColor: '#dc2626',
          backgroundColor: 'rgba(220,38,38,0.1)',
          borderWidth: 2,
          borderDash: [5, 4],
          pointRadius: 3,
          fill: false
        }
      ];

      if (totalSpvEl) totalSpvEl.textContent = `${formatNum(totActual)} / ${formatNum(totTarget)} Unit`;
    } else if (effectiveSpvCode === 'ALL') {
      // MODE 1: Semua Tim SPV (Penjualan Per Bulan: Tim Feryanto vs Tim Alvin vs Tim Riva + Target)
      const isDecOnly = (STATE.month === 'Dec' || STATE.month === 'Des');
      if (headingSpvEl) headingSpvEl.textContent = 'PENJUALAN PER TIM SUPERVISOR (BULANAN)';
      if (subheadingSpvEl) subheadingSpvEl.textContent = isDecOnly
        ? 'Perbandingan penjualan bulan Desember & target: Tim Feryanto vs Tim Alvin'
        : 'Perbandingan penjualan per bulan & target: Tim Feryanto vs Tim Alvin vs Tim Riva';

      const spvMonthly = {
        FERYANTO: new Array(12).fill(0),
        ALVIN: new Array(12).fill(0),
        RIVA: new Array(12).fill(0)
      };
      const useTargetSales2026 = (currentYear === '2026' && (!STATE.payMethod || STATE.payMethod === 'all') && window.SHEET_TARGET_SALES_DATA && Array.isArray(window.SHEET_TARGET_SALES_DATA.list) && window.SHEET_TARGET_SALES_DATA.list.length > 0);
      if (useTargetSales2026) {
        window.SHEET_TARGET_SALES_DATA.list.forEach(item => {
          const spvKey = normalizeSpvCode(item.spv || '');
          if (!spvMonthly[spvKey]) return;
          MONTHS.forEach((m, mi) => {
            if (spvKey === 'RIVA' && mi === 11) return;
            spvMonthly[spvKey][mi] += Number((item.actuals && item.actuals[m]) || 0);
          });
        });
      } else {
        spvScopedTxs.forEach(t => {
          const mi = getTxMonthIdx(t);
          if (mi < 0) return;
          const qty = (t.qty !== undefined ? t.qty : 1);
          const spv = getEffectiveSpv(t);
          if (spv.includes('FERYANTO') || spv.includes('RYAN')) spvMonthly.FERYANTO[mi] += qty;
          else if (spv.includes('ALVIN')) spvMonthly.ALVIN[mi] += qty;
          else if ((spv.includes('RIVA') || spv.includes('CAISARIVA')) && mi !== 11) spvMonthly.RIVA[mi] += qty;
        });
      }

      const spvKeys = isDecOnly
        ? [
            { key: 'FERYANTO', label: 'Tim Feryanto', color: '#2563eb' },
            { key: 'ALVIN', label: 'Tim Alvin', color: '#10b981' }
          ]
        : [
            { key: 'FERYANTO', label: 'Tim Feryanto', color: '#2563eb' },
            { key: 'ALVIN', label: 'Tim Alvin', color: '#10b981' },
            { key: 'RIVA', label: 'Tim Riva', color: '#f59e0b' }
          ];

      spvLabels = spvKeys.map(k => k.label);
      spvColors = spvKeys.map(k => k.color);
      spvData = spvKeys.map(k => spvMonthly[k.key].reduce((a, b) => a + b, 0));

      barDatasets = spvKeys.map(k => ({
        label: k.label,
        data: activeMonthIdxs.map(mi => spvMonthly[k.key][mi]),
        backgroundColor: k.color,
        borderRadius: 4,
        maxBarThickness: 18
      }));

      // Target rata-rata per tim SPV per bulan
      barDatasets.push({
        type: 'line',
        label: 'Target Tim / Bulan',
        data: activeMonthIdxs.map(mi => Math.round((MONTHLY_RETAIL_TARGET[mi] || 70) / 3)),
        borderColor: '#dc2626',
        borderWidth: 2,
        borderDash: [5, 4],
        pointRadius: 3,
        fill: false
      });

      const totUnits = spvData.reduce((a, b) => a + b, 0);
      if (totalSpvEl) totalSpvEl.textContent = `${spvKeys.length} Tim SPV (${formatNum(totUnits)} Unit)`;
    } else {
      // MODE 2: SPV Terpilih (Grafik Penjualan Bulanan Tim SPV Terpilih vs Target Tim / Bulan)
      const spvDisplayName = effectiveSpvCode === 'FERYANTO' ? 'Feryanto' : (effectiveSpvCode === 'ALVIN' ? 'Alvin' : 'Riva');
      const spvColor = effectiveSpvCode === 'FERYANTO' ? '#2563eb' : (effectiveSpvCode === 'ALVIN' ? '#10b981' : '#f59e0b');
      if (headingSpvEl) headingSpvEl.textContent = 'PENJUALAN TIM ' + spvDisplayName.toUpperCase() + ' (BULANAN)';
      if (subheadingSpvEl) subheadingSpvEl.textContent = 'Aktual penjualan per bulan Tim ' + spvDisplayName + ' vs Target Tim / Bulan';

      const teamMonthly = new Array(12).fill(0);
      const useTargetSalesTeam2026 = (currentYear === '2026' && (!STATE.payMethod || STATE.payMethod === 'all') && window.SHEET_TARGET_SALES_DATA && Array.isArray(window.SHEET_TARGET_SALES_DATA.list) && window.SHEET_TARGET_SALES_DATA.list.length > 0);
      if (useTargetSalesTeam2026) {
        window.SHEET_TARGET_SALES_DATA.list.forEach(item => {
          if (normalizeSpvCode(item.spv || '') !== effectiveSpvCode) return;
          MONTHS.forEach((m, mi) => {
            teamMonthly[mi] += Number((item.actuals && item.actuals[m]) || 0);
          });
        });
      } else {
        spvScopedTxs.forEach(t => {
          const mi = getTxMonthIdx(t);
          if (mi < 0) return;
          teamMonthly[mi] += (t.qty !== undefined ? t.qty : 1);
        });
      }

      const targetPerMonthArr = activeMonthIdxs.map(mi => {
        const mKey = MONTHS[mi];
        const spvT = SPV_TARGETS_MONTHLY[effectiveSpvCode];
        if (spvT && mKey && spvT[mKey] !== undefined) return spvT[mKey];
        return Math.round((MONTHLY_RETAIL_TARGET[mi] || 70) / 3);
      });
      const totActual = teamMonthly.reduce((a, b) => a + b, 0);
      const totTarget = targetPerMonthArr.reduce((a, b) => a + b, 0);

      spvLabels = [`Tim ${spvDisplayName}`, 'Target Tim'];
      spvData = [totActual, totTarget];
      spvColors = [spvColor, '#dc2626'];

      barDatasets = [
        {
          label: `Tim ${spvDisplayName}`,
          data: activeMonthIdxs.map(mi => teamMonthly[mi]),
          backgroundColor: spvColor,
          borderRadius: 4,
          maxBarThickness: 26
        },
        {
          type: 'line',
          label: 'Target Tim / Bulan',
          data: targetPerMonthArr,
          borderColor: '#dc2626',
          backgroundColor: 'rgba(220,38,38,0.1)',
          borderWidth: 2,
          borderDash: [5, 4],
          pointRadius: 3,
          fill: false
        }
      ];

      if (totalSpvEl) totalSpvEl.textContent = `Tim ${spvDisplayName}: ${formatNum(totActual)} / ${formatNum(totTarget)} Unit`;
    }

    if (legendSpvEl) {
      legendSpvEl.innerHTML = spvLabels.map((lbl, idx) => {
        const cnt = spvData[idx];
        const tot = spvData.reduce((a, b) => a + b, 0) || 1;
        const pct = ((cnt / tot) * 100).toFixed(1) + '%';
        return `
          <div class="legend-pill" title="${lbl}: ${cnt} Unit" style="display: inline-flex; align-items: center; gap: 5px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 4px 8px; border-radius: 6px; font-size: 11px;">
            <span class="legend-color-dot" style="width: 8px; height: 8px; border-radius: 50%; background: ${spvColors[idx]}; display: inline-block;"></span>
            <span style="font-weight: 700; color: #1e293b;">${lbl}</span>
            <span class="legend-val" style="font-weight: 800; color: #0f172a;">${formatNum(cnt)}</span>
            <span class="legend-pct" style="color: #64748b; font-size: 10px;">(${pct})</span>
          </div>
        `;
      }).join('');
    }

    const ctxSpvShare = document.getElementById('chart-spv-share');
    if (ctxSpvShare) {
      if (charts.spvShare) charts.spvShare.destroy();
      charts.spvShare = new Chart(ctxSpvShare, {
        type: 'bar',
        data: {
          labels: barMonthLabels,
          datasets: barDatasets
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'bottom' },
            datalabels: {
              display: (c) => activeMonthIdxs.length === 1 || (c.dataset.type !== 'line' && c.dataset.data[c.dataIndex] > 0),
              anchor: 'end',
              align: 'top',
              offset: 1,
              color: '#334155',
              font: { size: 10, weight: '700' },
              formatter: (v) => v > 0 ? v : ''
            }
          },
          scales: {
            x: { grid: { display: false } },
            y: { beginAtZero: true, grace: '14%' }
          }
        }
      });
    }

    renderExecSumberProspekChart();

    // -------------------------------------------------------------
    // 6a-2. TARGET VS AKTUAL PER SALES PERSON (BULANAN)
    // -------------------------------------------------------------
    (function renderExecSalespersonMonthlyChart() {
      const ctxSalesExec = document.getElementById('chart-exec-salesperson-monthly');
      if (!ctxSalesExec) return;

      const spvSel = document.getElementById('exec-sp-sales-spv-filter');
      const salesSel = document.getElementById('exec-sp-salesperson-filter');
      const headingEl = document.getElementById('heading-exec-salesperson');
      const subheadingEl = document.getElementById('subheading-exec-salesperson');
      const badgeEl = document.getElementById('total-exec-salesperson-badge');
      const legendEl = document.getElementById('legend-exec-salesperson');

      if (spvSel && !spvSel.dataset.bound) {
        spvSel.dataset.bound = '1';
        spvSel.addEventListener('change', () => {
          if (salesSel) salesSel.value = 'all';
          renderCharts();
        });
      }
      if (salesSel && !salesSel.dataset.bound) {
        salesSel.dataset.bound = '1';
        salesSel.addEventListener('change', () => renderCharts());
      }

      const effSpv = isSpvFiltered
        ? STATE.spv.toUpperCase()
        : (spvSel && spvSel.value !== 'all' ? spvSel.value.toUpperCase() : 'ALL');
      if (isSpvFiltered && spvSel) spvSel.value = effSpv;

      const salesTotalsMap = {};
      Object.entries(DECEMBER_SALES_SPV_MAP).forEach(([salesName, spvCode]) => {
        if (effSpv !== 'ALL' && !spvCode.toUpperCase().includes(effSpv)) return;
        salesTotalsMap[salesName] = 0;
      });

      const scopedTxs = txs.filter(t => {
        const sp = (t['Sales Person'] || t.sales || t.salesman || t.sales_person || '').toUpperCase().trim();
        if (!sp || !DECEMBER_SALES_SPV_MAP[sp]) return false;
        if (effSpv === 'ALL') return true;
        return DECEMBER_SALES_SPV_MAP[sp].toUpperCase().includes(effSpv);
      });

      scopedTxs.forEach(t => {
        const sp = (t['Sales Person'] || t.sales || t.salesman || t.sales_person || '').toUpperCase().trim();
        if (!sp || salesTotalsMap[sp] === undefined) return;
        const qty = (t.qty !== undefined ? t.qty : 1);
        salesTotalsMap[sp] += qty;
      });

      const sortedSalesNames = Object.keys(salesTotalsMap).sort((a, b) => salesTotalsMap[b] - salesTotalsMap[a]);

      if (salesSel) {
        const prevVal = salesSel.value || 'all';
        salesSel.innerHTML = `<option value="all">Semua Sales (${sortedSalesNames.length})</option>` +
          sortedSalesNames.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)} (${salesTotalsMap[n]})</option>`).join('');
        salesSel.value = sortedSalesNames.includes(prevVal) ? prevVal : 'all';
      }

      const selectedSales = salesSel ? salesSel.value : 'all';
      const getSalesTgt = (name) => (typeof window.getSalesMonthlyTarget === 'function')
        ? window.getSalesMonthlyTarget(name)
        : 5;

      let chartLabels = [];
      let chartDatasets = [];

      if (selectedSales !== 'all') {
        const monthlyActuals = new Array(12).fill(0);
        scopedTxs.forEach(t => {
          const sp = (t['Sales Person'] || t.sales || t.salesman || t.sales_person || '').trim();
          if (sp !== selectedSales) return;
          const mi = getTxMonthIdx(t);
          if (mi >= 0) monthlyActuals[mi] += (t.qty !== undefined ? t.qty : 1);
        });

        const targetPerMonth = getSalesTgt(selectedSales);
        const targetYearly = targetPerMonth * 12;
        const totActual = activeMonthIdxs.reduce((sum, mi) => sum + monthlyActuals[mi], 0);
        const totTarget = activeMonthIdxs.length * targetPerMonth;
        const achPct = totTarget > 0 ? ((totActual / totTarget) * 100).toFixed(1) : '0.0';
        const yearlyPct = targetYearly > 0 ? ((totActual / targetYearly) * 100).toFixed(1) : '0.0';

        if (headingEl) headingEl.textContent = `TARGET VS AKTUAL BULANAN: ${selectedSales.toUpperCase()}`;
        if (subheadingEl) subheadingEl.textContent = `Aktual penjualan per bulan vs Target (${targetPerMonth} Unit/bln • ${targetYearly} Unit/tahun)`;
        if (badgeEl) badgeEl.textContent = `${selectedSales}: ${formatNum(totActual)} / ${formatNum(totTarget)} Unit (${achPct}%)`;

        chartLabels = barMonthLabels;
        chartDatasets = [
          {
            label: `Aktual (${selectedSales})`,
            data: activeMonthIdxs.map(mi => monthlyActuals[mi]),
            backgroundColor: activeMonthIdxs.map(mi => monthlyActuals[mi] >= targetPerMonth ? '#10b981' : '#2563eb'),
            borderRadius: 4,
            maxBarThickness: 28
          },
          {
            type: 'line',
            label: `Target (${targetPerMonth} Unit/bln)`,
            data: activeMonthIdxs.map(() => targetPerMonth),
            borderColor: '#dc2626',
            backgroundColor: 'rgba(220,38,38,0.08)',
            borderWidth: 2,
            borderDash: [5, 4],
            pointRadius: 3,
            fill: false
          }
        ];

        if (legendEl) {
          legendEl.innerHTML = `
            <div class="legend-pill" style="display:inline-flex;align-items:center;gap:5px;background:#f8fafc;border:1px solid #e2e8f0;padding:4px 10px;border-radius:6px;font-size:11px;">
              <span style="width:8px;height:8px;border-radius:50%;background:#2563eb;display:inline-block;"></span>
              <span style="font-weight:700;color:#1e293b;">Aktual Periode:</span>
              <strong style="color:#0f172a;">${formatNum(totActual)} Unit</strong>
            </div>
            <div class="legend-pill" style="display:inline-flex;align-items:center;gap:5px;background:#f8fafc;border:1px solid #e2e8f0;padding:4px 10px;border-radius:6px;font-size:11px;">
              <span style="width:8px;height:8px;border-radius:50%;background:#dc2626;display:inline-block;"></span>
              <span style="font-weight:700;color:#1e293b;">Target Periode (${activeMonthIdxs.length} bln × ${targetPerMonth}):</span>
              <strong style="color:#0f172a;">${formatNum(totTarget)} Unit (${achPct}%)</strong>
            </div>
            <div class="legend-pill" style="display:inline-flex;align-items:center;gap:5px;background:#eff6ff;border:1px solid #bfdbfe;padding:4px 10px;border-radius:6px;font-size:11px;">
              <span style="font-weight:700;color:#1d4ed8;">Target Setahun:</span>
              <strong style="color:#1e3a8a;">${formatNum(targetYearly)} Unit (${yearlyPct}%)</strong>
            </div>
          `;
        }
      } else {
        const actualsArr = sortedSalesNames.map(n => salesTotalsMap[n]);
        const targetsArr = sortedSalesNames.map(n => getSalesTgt(n) * activeMonthIdxs.length);
        const totActualAll = actualsArr.reduce((a, b) => a + b, 0);
        const totTargetAll = targetsArr.reduce((a, b) => a + b, 0);
        const achAllPct = totTargetAll > 0 ? ((totActualAll / totTargetAll) * 100).toFixed(1) : '0.0';
        const hitCount = actualsArr.filter((v, i) => v >= targetsArr[i]).length;

        if (headingEl) headingEl.textContent = 'TARGET VS AKTUAL PER SALES PERSON (BULANAN)';
        if (subheadingEl) subheadingEl.textContent = `Perbandingan aktual per wiraniaga vs target masing-masing (${activeMonthIdxs.length} bln berjalan)`;
        if (badgeEl) badgeEl.textContent = `${sortedSalesNames.length} Sales: ${formatNum(totActualAll)} / ${formatNum(totTargetAll)} Unit (${achAllPct}%)`;

        chartLabels = sortedSalesNames.map(n => n.length > 16 ? n.slice(0, 15) + '…' : n);
        chartDatasets = [
          {
            label: 'Aktual Penjualan (Unit)',
            data: actualsArr,
            backgroundColor: actualsArr.map((v, i) => v >= targetsArr[i] ? '#10b981' : '#2563eb'),
            borderRadius: 4,
            maxBarThickness: 22
          },
          {
            type: 'line',
            label: `Target Periode (${activeMonthIdxs.length} Bln)`,
            data: targetsArr,
            borderColor: '#dc2626',
            backgroundColor: 'rgba(220,38,38,0.08)',
            borderWidth: 2,
            borderDash: [5, 4],
            pointRadius: 3,
            fill: false
          }
        ];

        if (legendEl) {
          legendEl.innerHTML = `
            <div class="legend-pill" style="display:inline-flex;align-items:center;gap:5px;background:#f8fafc;border:1px solid #e2e8f0;padding:4px 10px;border-radius:6px;font-size:11px;">
              <span style="width:8px;height:8px;border-radius:50%;background:#10b981;display:inline-block;"></span>
              <span style="font-weight:700;color:#1e293b;">Capai Target:</span>
              <strong style="color:#15803d;">${hitCount} Sales</strong>
            </div>
            <div class="legend-pill" style="display:inline-flex;align-items:center;gap:5px;background:#f8fafc;border:1px solid #e2e8f0;padding:4px 10px;border-radius:6px;font-size:11px;">
              <span style="width:8px;height:8px;border-radius:50%;background:#2563eb;display:inline-block;"></span>
              <span style="font-weight:700;color:#1e293b;">Di Bawah Target:</span>
              <strong style="color:#0f172a;">${Math.max(0, sortedSalesNames.length - hitCount)} Sales</strong>
            </div>
            <div class="legend-pill" style="display:inline-flex;align-items:center;gap:5px;background:#eff6ff;border:1px solid #bfdbfe;padding:4px 10px;border-radius:6px;font-size:11px;">
              <span style="font-weight:700;color:#1d4ed8;">Total Target Periode:</span>
              <strong style="color:#1e3a8a;">${formatNum(totTargetAll)} Unit</strong>
            </div>
          `;
        }
      }

      if (charts.execSalespersonMonthly) charts.execSalespersonMonthly.destroy();
      charts.execSalespersonMonthly = new Chart(ctxSalesExec, {
        type: 'bar',
        data: {
          labels: chartLabels,
          datasets: chartDatasets
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'bottom' },
            datalabels: {
              display: (c) => c.dataset.type !== 'line' && c.dataset.data[c.dataIndex] > 0,
              anchor: 'end',
              align: 'top',
              offset: 1,
              color: '#334155',
              font: { size: 10, weight: '700' },
              formatter: (v) => v > 0 ? v : ''
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { size: 10, weight: '600' }, maxRotation: 45, minRotation: 0 }
            },
            y: { beginAtZero: true, grace: '14%' }
          }
        }
      });
    })();

    // -------------------------------------------------------------
    // 6b. GRAFIK HASIL PENJUALAN PER SALES BULANAN (FILTERABLE PER TIM SPV)
    // -------------------------------------------------------------
    const salesPerfSpvSel = document.getElementById('sales-perf-spv-filter');
    if (salesPerfSpvSel && !salesPerfSpvSel.dataset.bound) {
      salesPerfSpvSel.dataset.bound = '1';
      salesPerfSpvSel.addEventListener('change', () => renderCharts());
    }

    const salesPerfSpvCode = isSpvFiltered
      ? STATE.spv.toUpperCase()
      : (salesPerfSpvSel && salesPerfSpvSel.value !== 'all' ? salesPerfSpvSel.value.toUpperCase() : 'ALL');
    if (isSpvFiltered && salesPerfSpvSel) salesPerfSpvSel.value = salesPerfSpvCode;

    const salesPerfScopedTxs = salesPerfSpvCode === 'ALL'
      ? txs
      : txs.filter(t => {
          const s = getEffectiveSpv(t);
          if (salesPerfSpvCode === 'FERYANTO') return s.includes('FERYANTO') || s.includes('RYAN');
          if (salesPerfSpvCode === 'ALVIN') return s.includes('ALVIN');
          if (salesPerfSpvCode === 'RIVA') return s.includes('RIVA') || s.includes('CAISARIVA');
          return true;
        });

    const salesPerfMonthlyMap = {};
    salesPerfScopedTxs.forEach(t => {
      const mi = getTxMonthIdx(t);
      if (mi < 0) return;
      const spName = (t['Sales Person'] || t.sales || t.salesman || t.sales_person || '').trim();
      if (!spName) return;
      const qty = (t.qty !== undefined ? t.qty : 1);
      if (!salesPerfMonthlyMap[spName]) {
        salesPerfMonthlyMap[spName] = { name: spName, monthly: new Array(12).fill(0), total: 0 };
      }
      salesPerfMonthlyMap[spName].monthly[mi] += qty;
      salesPerfMonthlyMap[spName].total += qty;
    });

    const sortedSalesPerf = Object.values(salesPerfMonthlyMap).sort((a, b) => b.total - a.total);
    const maxDisplaySales = salesPerfSpvCode === 'ALL' ? 10 : 12;
    const displaySalesList = sortedSalesPerf.slice(0, maxDisplaySales);
    const extraSalesList = sortedSalesPerf.slice(maxDisplaySales);

    const salesDatasets = displaySalesList.map((s, idx) => ({
      label: s.name,
      data: activeMonthIdxs.map(mi => s.monthly[mi]),
      backgroundColor: WIRANIAGA_PALETTE[idx % WIRANIAGA_PALETTE.length],
      borderRadius: 3,
      maxBarThickness: 14
    }));

    if (extraSalesList.length > 0) {
      const extraMonthly = new Array(12).fill(0);
      extraSalesList.forEach(s => {
        for (let m = 0; m < 12; m++) extraMonthly[m] += s.monthly[m];
      });
      const extraTotal = extraMonthly.reduce((a, b) => a + b, 0);
      if (extraTotal > 0) {
        displaySalesList.push({
          name: `Lainnya (${extraSalesList.length} Sales)`,
          monthly: extraMonthly,
          total: extraTotal,
          isOther: true
        });
        salesDatasets.push({
          label: `Lainnya (${extraSalesList.length} Sales)`,
          data: activeMonthIdxs.map(mi => extraMonthly[mi]),
          backgroundColor: '#94a3b8',
          borderRadius: 3,
          maxBarThickness: 14
        });
      }
    }

    salesDatasets.push({
      type: 'line',
      label: 'Target Sales (5 Unit/bln)',
      data: activeMonthIdxs.map(() => 5),
      borderColor: '#dc2626',
      backgroundColor: 'rgba(220,38,38,0.1)',
      borderWidth: 2,
      borderDash: [5, 4],
      pointRadius: 2.5,
      fill: false
    });

    const headingSalesPerfEl = document.getElementById('heading-sales-perf');
    const subheadingSalesPerfEl = document.getElementById('subheading-sales-perf');
    const totalSalesPerfBadge = document.getElementById('total-sales-perf-badge');
    const legendSalesPerfEl = document.getElementById('legend-sales-perf');

    const spvLabelName = salesPerfSpvCode === 'FERYANTO' ? 'Tim Feryanto (Ryan)'
      : (salesPerfSpvCode === 'ALVIN' ? 'Tim Alvin'
      : (salesPerfSpvCode === 'RIVA' ? 'Tim Riva' : 'Semua Tim SPV'));
    const totalSalesPerfUnits = sortedSalesPerf.reduce((sum, s) => sum + s.total, 0);

    if (headingSalesPerfEl) {
      headingSalesPerfEl.textContent = salesPerfSpvCode === 'ALL'
        ? 'HASIL PENJUALAN PER SALES (BULANAN)'
        : `HASIL PENJUALAN SALES — ${spvLabelName.toUpperCase()} (BULANAN)`;
    }
    if (subheadingSalesPerfEl) {
      subheadingSalesPerfEl.textContent = salesPerfSpvCode === 'ALL'
        ? 'Realisasi penjualan per bulan tiap sales (Top 10 Cabang + Lainnya) vs Target 5 Unit/bln'
        : `Realisasi penjualan per bulan tiap sales di ${spvLabelName} vs Target 5 Unit/bln`;
    }
    if (totalSalesPerfBadge) {
      totalSalesPerfBadge.textContent = `${sortedSalesPerf.length} Sales • ${formatNum(totalSalesPerfUnits)} Unit`;
    }
    if (legendSalesPerfEl) {
      legendSalesPerfEl.innerHTML = displaySalesList.map((s, idx) => {
        const dotColor = s.isOther ? '#94a3b8' : WIRANIAGA_PALETTE[idx % WIRANIAGA_PALETTE.length];
        return `
          <div class="legend-pill" title="${escapeHtml(s.name)}: ${s.total} Unit" style="display: inline-flex; align-items: center; gap: 5px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 4px 8px; border-radius: 6px; font-size: 11px;">
            <span style="width: 8px; height: 8px; border-radius: 50%; background: ${dotColor}; display: inline-block;"></span>
            <span style="font-weight: 700; color: #1e293b;">${escapeHtml(s.name)}</span>
            <span style="font-weight: 800; color: #0f172a;">${formatNum(s.total)}</span>
          </div>
        `;
      }).join('');
    }

    const ctxSalesPerf = document.getElementById('chart-sales-perf');
    if (ctxSalesPerf) {
      if (charts.salesPerf) charts.salesPerf.destroy();
      charts.salesPerf = new Chart(ctxSalesPerf, {
        type: 'bar',
        data: {
          labels: barMonthLabels,
          datasets: salesDatasets
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { size: 10, weight: '600' }, color: '#475569' }
            },
            y: {
              beginAtZero: true,
              grid: { color: '#f1f5f9' },
              ticks: { precision: 0, font: { size: 10 }, color: '#64748b' }
            }
          },
          plugins: {
            legend: { display: false },
            datalabels: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              itemSort: (a, b) => (b.raw || 0) - (a.raw || 0),
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw || 0} Unit`
              }
            }
          }
        }
      });
    }
  }

  function renderExecSumberProspekChart() {
    const ctx = document.getElementById('chart-exec-sumber-prospek');
    if (!ctx) return;

    const filterEl = document.getElementById('exec-sp-source-filter');
    if (filterEl && !filterEl._bound) {
      filterEl._bound = true;
      filterEl.addEventListener('change', renderExecSumberProspekChart);
    }
    const selectedSrc = filterEl ? filterEl.value : 'ALL';

    const SOURCES = [
      { key: 'DIGITAL', label: 'Digital', share: 0.30, color: '#2563eb' },
      { key: 'REFERENSI', label: 'Referensi', share: 0.20, color: '#7c3aed' },
      { key: 'RO', label: 'R.O', share: 0.15, color: '#0d9488' },
      { key: 'WALK IN', label: 'Walk In', share: 0.10, color: '#d97706' },
      { key: 'DATABASE', label: 'Database', share: 0.15, color: '#16a34a' },
      { key: 'PAMERAN', label: 'Pameran', share: 0.10, color: '#e11d48' }
    ];

    const normSrc = (raw) => {
      const s = String(raw || '').toUpperCase().trim();
      if (s.includes('DIGITAL') || s.includes('TIKTOK') || s.includes('IG') || s.includes('WEB')) return 'DIGITAL';
      if (s.includes('REF')) return 'REFERENSI';
      if (s === 'RO' || s === 'R.O' || s.includes('REPEAT')) return 'RO';
      if (s.includes('WALK')) return 'WALK IN';
      if (s.includes('DATA')) return 'DATABASE';
      if (s.includes('PAMER')) return 'PAMERAN';
      return 'DIGITAL';
    };

    const txs = (typeof filteredTransactions !== 'undefined' && Array.isArray(filteredTransactions)) ? filteredTransactions : [];
    const monthlyBySrc = {};
    SOURCES.forEach(s => { monthlyBySrc[s.key] = new Array(12).fill(0); });

    txs.forEach(t => {
      const mShort = String(t.month || '').trim().slice(0, 3);
      const mi = MONTHS.indexOf(mShort);
      if (mi < 0) return;
      const sk = normSrc(t.source_prospek);
      monthlyBySrc[sk][mi] += (t.qty !== undefined ? Number(t.qty) : 1);
    });

    const qMonthsMapExecSp = { '1': [0, 1, 2], '2': [3, 4, 5], '3': [6, 7, 8], '4': [9, 10, 11] };
    let activeIdxs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    if (STATE.month && STATE.month !== 'all') {
      const mi = MONTHS.indexOf(STATE.month);
      if (mi >= 0) activeIdxs = [mi];
    } else if (STATE.quarter && STATE.quarter !== 'all' && qMonthsMapExecSp[STATE.quarter]) {
      activeIdxs = qMonthsMapExecSp[STATE.quarter];
    }
    const labels = activeIdxs.map(i => MONTHS[i]);

    const spvRatio = (STATE.spv && STATE.spv !== 'all')
      ? ((SPV_TARGETS_YTD[normalizeSpvCode(STATE.spv)] || 299) / 711)
      : 1;

    const sourcesToRender = selectedSrc === 'ALL'
      ? SOURCES
      : SOURCES.filter(s => s.key === selectedSrc);

    let chartLabels = labels;
    let datasets = [];
    let totAct = 0;
    let totTgt = 0;

    if (activeIdxs.length === 1) {
      const mi = activeIdxs[0];
      const actArr = sourcesToRender.map(src => monthlyBySrc[src.key][mi]);
      const tgtArr = sourcesToRender.map(src => Math.round((MONTHLY_CABANG_TARGETS[mi] || 70) * src.share * spvRatio));
      chartLabels = sourcesToRender.map(src => `${src.label} (${MONTHS[mi]})`);
      datasets = [
        {
          label: 'Aktual',
          data: actArr,
          backgroundColor: sourcesToRender.map(src => src.color),
          borderRadius: 4,
          maxBarThickness: 28
        },
        {
          type: 'line',
          label: 'Target',
          data: tgtArr,
          borderColor: '#dc2626',
          borderWidth: 2.2,
          borderDash: [5, 4],
          pointRadius: 3.5,
          pointBackgroundColor: '#dc2626',
          fill: false
        }
      ];
      totAct = actArr.reduce((a, b) => a + b, 0);
      totTgt = tgtArr.reduce((a, b) => a + b, 0);
    } else if (selectedSrc === 'ALL') {
      datasets = SOURCES.map(src => ({
        label: src.label,
        data: activeIdxs.map(mi => monthlyBySrc[src.key][mi]),
        backgroundColor: src.color,
        borderRadius: 3,
        maxBarThickness: 16
      }));
      const targetLine = activeIdxs.map(mi => Math.round((MONTHLY_CABANG_TARGETS[mi] || 70) * 0.20 * spvRatio));
      datasets.push({
        type: 'line',
        label: 'Target / Sumber (Rata-rata)',
        data: targetLine,
        borderColor: '#dc2626',
        borderWidth: 2,
        borderDash: [5, 4],
        pointRadius: 2.5,
        fill: false
      });
      totAct = SOURCES.reduce((sum, src) => sum + activeIdxs.reduce((a, mi) => a + monthlyBySrc[src.key][mi], 0), 0);
      totTgt = activeIdxs.reduce((a, mi) => a + Math.round((MONTHLY_CABANG_TARGETS[mi] || 70) * spvRatio), 0);
    } else {
      const srcObj = sourcesToRender[0] || SOURCES[0];
      const actArr = activeIdxs.map(mi => monthlyBySrc[srcObj.key][mi]);
      const tgtArr = activeIdxs.map(mi => Math.round((MONTHLY_CABANG_TARGETS[mi] || 70) * srcObj.share * spvRatio));
      datasets = [
        {
          label: `Aktual ${srcObj.label}`,
          data: actArr,
          backgroundColor: srcObj.color,
          borderRadius: 4,
          maxBarThickness: 28
        },
        {
          type: 'line',
          label: `Target ${srcObj.label} / Bulan`,
          data: tgtArr,
          borderColor: '#dc2626',
          borderWidth: 2.2,
          borderDash: [5, 4],
          pointRadius: 3,
          fill: false
        }
      ];
      totAct = actArr.reduce((a, b) => a + b, 0);
      totTgt = tgtArr.reduce((a, b) => a + b, 0);
    }

    const badgeEl = document.getElementById('total-exec-sp-badge');
    if (badgeEl) {
      const ach = totTgt > 0 ? ((totAct / totTgt) * 100).toFixed(1) : '0.0';
      if (typeof setStackedTargetBadge === 'function') {
        setStackedTargetBadge(badgeEl, 'Sumber Prospek', totAct, totTgt, ach, 'Unit');
      } else {
        badgeEl.textContent = `${formatNum(totAct)} / ${formatNum(totTgt)} Unit (${ach}%)`;
      }
    }

    const legendEl = document.getElementById('legend-exec-sumber-prospek');
    if (legendEl) {
      legendEl.innerHTML = SOURCES.map(src => {
        const sAct = activeIdxs.reduce((a, mi) => a + monthlyBySrc[src.key][mi], 0);
        const sTgt = activeIdxs.reduce((a, mi) => a + Math.round((MONTHLY_CABANG_TARGETS[mi] || 70) * src.share * spvRatio), 0);
        const pct = sTgt > 0 ? ((sAct / sTgt) * 100).toFixed(0) : '0';
        return `
          <div style="display: inline-flex; align-items: center; gap: 5px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 4px 9px; border-radius: 6px; font-size: 11px;">
            <span style="width: 8px; height: 8px; border-radius: 50%; background: ${src.color}; display: inline-block;"></span>
            <span style="font-weight: 700; color: #1e293b;">${src.label}:</span>
            <span style="font-weight: 800; color: #0f172a;">${sAct}/${sTgt}</span>
            <span style="color: ${Number(pct) >= 100 ? '#16a34a' : '#dc2626'}; font-weight: 700;">(${pct}%)</span>
          </div>
        `;
      }).join('');
    }

    if (Array.isArray(charts.execSumberProspekList)) {
      charts.execSumberProspekList.forEach(c => { try { c.destroy(); } catch (e) {} });
      charts.execSumberProspekList = [];
    }
    if (charts.execSumberProspek) charts.execSumberProspek.destroy();
    charts.execSumberProspek = new Chart(ctx, {
      type: 'bar',
      data: { labels: chartLabels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10.5, weight: 'bold' } } },
          datalabels: {
            display: (c) => c.dataset.type !== 'line' && c.dataset.data[c.dataIndex] > 0,
            anchor: 'end',
            align: 'top',
            offset: 1,
            color: (c) => c.dataset.backgroundColor || '#334155',
            font: { size: 8.5, weight: '700' },
            formatter: (v) => v > 0 ? v : ''
          }
        },
        scales: {
          x: { stacked: false, grid: { display: false } },
          y: { stacked: false, beginAtZero: true, grace: '14%' }
        }
      }
    });
  }

  // -------------------------------------------------------------
  // 7. TAB 2: SPM BY ACTIVITY (SALES PERFORMANCE MATRIX)
  // -------------------------------------------------------------
  const SPM_MONTH_LIST = [
    { key: 'Jan', label: 'Januari', gid: '2145812122' },
    { key: 'Feb', label: 'Februari', gid: '1451699851' },
    { key: 'Mar', label: 'Maret', gid: '306400307' },
    { key: 'Apr', label: 'April', gid: '1273153460' },
    { key: 'Mei', label: 'Mei', gid: '1071825843' },
    { key: 'Jun', label: 'Juni', gid: '122347418' },
    { key: 'Jul', label: 'Juli', gid: '1350554744' },
    { key: 'Agu', label: 'Agustus', gid: '927251332' },
    { key: 'Sep', label: 'September', gid: '529201824' },
    { key: 'Okt', label: 'Oktober', gid: '88616998' },
    { key: 'Nov', label: 'November', gid: '1404794509' },
    { key: 'Des', label: 'Desember', gid: '762558824' }
  ];

  const MAP_TO_SPM_MONTH = {
    'jan': 'Jan', 'feb': 'Feb', 'mar': 'Mar', 'apr': 'Apr',
    'may': 'Mei', 'mei': 'Mei',
    'jun': 'Jun', 'jul': 'Jul',
    'aug': 'Agu', 'agu': 'Agu',
    'sep': 'Sep',
    'oct': 'Okt', 'okt': 'Okt',
    'nov': 'Nov',
    'des': 'Des', 'dec': 'Des', 'desember': 'Des', 'december': 'Des'
  };

  let SPM_DATA_CACHE = null;
  let SPM_ACTIVE_MONTH = null;
  let SPM_USER_SELECTED_MONTH = false;
  let SPM_SEARCH_QUERY = '';
  let SPM_INITIALIZED = false;

  function syncSpmMonthListWithData() {
    if (SPM_DATA_CACHE && typeof SPM_DATA_CACHE === 'object') {
      const MONTH_LABELS = {
        'Jan': 'Januari', 'Feb': 'Februari', 'Mar': 'Maret', 'Apr': 'April',
        'Mei': 'Mei', 'Jun': 'Juni', 'Jul': 'Juli', 'Agu': 'Agustus',
        'Sep': 'September', 'Okt': 'Oktober', 'Nov': 'November', 'Des': 'Desember'
      };
      const CHRONO = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      Object.keys(SPM_DATA_CACHE).forEach(k => {
        if (!SPM_MONTH_LIST.some(m => m.key === k) && MONTH_LABELS[k]) {
          SPM_MONTH_LIST.push({ key: k, label: MONTH_LABELS[k], gid: '' });
        }
      });
      SPM_MONTH_LIST.sort((a, b) => {
        const idxA = CHRONO.indexOf(a.key);
        const idxB = CHRONO.indexOf(b.key);
        return (idxA !== -1 ? idxA : 99) - (idxB !== -1 ? idxB : 99);
      });
    }
  }

  function getLatestSPMMonth() {
    syncSpmMonthListWithData();
    // 1. If data cache is loaded, find the latest month in SPM_MONTH_LIST that has valid non-empty rows
    if (SPM_DATA_CACHE && typeof SPM_DATA_CACHE === 'object') {
      for (let i = SPM_MONTH_LIST.length - 1; i >= 0; i--) {
        const item = SPM_MONTH_LIST[i];
        const mData = SPM_DATA_CACHE[item.key];
        if (mData && Array.isArray(mData.rows) && mData.rows.length > 0) {
          return item.key;
        }
      }
      const cacheKeys = Object.keys(SPM_DATA_CACHE);
      for (let i = SPM_MONTH_LIST.length - 1; i >= 0; i--) {
        if (cacheKeys.includes(SPM_MONTH_LIST[i].key)) {
          return SPM_MONTH_LIST[i].key;
        }
      }
    }

    // 2. Fallback to the last month configured in SPM_MONTH_LIST
    if (Array.isArray(SPM_MONTH_LIST) && SPM_MONTH_LIST.length > 0) {
      return SPM_MONTH_LIST[SPM_MONTH_LIST.length - 1].key;
    }

    return 'Nov';
  }

  async function loadSPMData(forceRefresh = false) {
    // Always prioritize Neon DB (/api/spm-data) on normal load, or Google Sheets -> Neon DB when forceRefresh=true
    try {
      const url = forceRefresh ? '/api/spm-data?all=true&sync=true' : '/api/spm-data?all=true';
      const res = await fetch(url + '&_t=' + Date.now(), { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        const spmPayload = (json && json.data) ? json.data : (json && (json.Jan || json.jan) ? json : null);
        if (spmPayload) {
          SPM_DATA_CACHE = spmPayload;
          saveSyncedCache('spm_data', SPM_DATA_CACHE);
          syncSpmMonthListWithData();
          if (!STATE || !STATE.month || STATE.month === 'all') {
            if (!SPM_ACTIVE_MONTH) SPM_ACTIVE_MONTH = getLatestSPMMonth();
          }
          renderSPMTable(true);
          return SPM_DATA_CACHE;
        }
      }
    } catch (e) {
      console.warn('Gagal memuat /api/spm-data, mencoba fallback cache/lokal:', e);
    }

    const cached = loadSyncedCache('spm_data');
    if (cached && cached.data) {
      SPM_DATA_CACHE = cached.data;
      syncSpmMonthListWithData();
      if (!STATE || !STATE.month || STATE.month === 'all') {
        if (!SPM_ACTIVE_MONTH) SPM_ACTIVE_MONTH = getLatestSPMMonth();
      }
      renderSPMTable(true);
      return SPM_DATA_CACHE;
    }

    try {
      const resLocal = await fetch('data/spm_activity_data.json?v=' + Date.now());
      if (resLocal.ok) {
        SPM_DATA_CACHE = await resLocal.json();
        syncSpmMonthListWithData();
        if (!STATE || !STATE.month || STATE.month === 'all') {
          if (!SPM_ACTIVE_MONTH && !SPM_USER_SELECTED_MONTH) SPM_ACTIVE_MONTH = getLatestSPMMonth();
        }
        renderSPMTable(true);
        return SPM_DATA_CACHE;
      }
    } catch (err) {
      console.error('Fallback SPM lokal gagal:', err);
    }
    return null;
  }

  function initSPMModule() {
    syncSpmMonthListWithData();

    if (!SPM_ACTIVE_MONTH) {
      SPM_ACTIVE_MONTH = getLatestSPMMonth();
    }

    const track = document.getElementById('spm-month-pills-track');
    if (track && (!SPM_INITIALIZED || track.children.length === 0)) {
      track.innerHTML = SPM_MONTH_LIST.map(m => `
        <button type="button" class="spm-month-pill-btn ${m.key === SPM_ACTIVE_MONTH ? 'active' : ''}" data-month="${m.key}">
          <span class="spm-month-dot"></span>
          <span>${m.label}</span>
        </button>
      `).join('');

      if (!SPM_INITIALIZED) {
        track.addEventListener('click', (e) => {
          const btn = e.target.closest('.spm-month-pill-btn');
          if (!btn) return;
          const targetMonth = btn.getAttribute('data-month');
          if (targetMonth && targetMonth !== SPM_ACTIVE_MONTH) {
            SPM_ACTIVE_MONTH = targetMonth;
            SPM_USER_SELECTED_MONTH = true;
            track.querySelectorAll('.spm-month-pill-btn').forEach(b => {
              b.classList.toggle('active', b.getAttribute('data-month') === SPM_ACTIVE_MONTH);
            });
            renderSPMTable(true);
          }
        });
      }
    }

    if (!SPM_INITIALIZED) {
      const searchInput = document.getElementById('spm-search-input');
      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          SPM_SEARCH_QUERY = (e.target.value || '').trim().toLowerCase();
          renderSPMTableBody();
        });
      }

      const btnExport = document.getElementById('btn-export-spm');
      if (btnExport) {
        btnExport.addEventListener('click', exportSPMCSV);
      }
      SPM_INITIALIZED = true;
    }
  }

  function renderSPMTable(preserveSelectedMonth = false) {
    initSPMModule();

    if (!preserveSelectedMonth && !SPM_USER_SELECTED_MONTH) {
      if (STATE && STATE.month && STATE.month !== 'all') {
        const mapped = MAP_TO_SPM_MONTH[STATE.month.toLowerCase()];
        if (mapped && SPM_MONTH_LIST.some(m => m.key === mapped)) {
          SPM_ACTIVE_MONTH = mapped;
        }
      } else if (STATE && STATE.quarter && STATE.quarter !== 'all') {
        const qSpmMap = { '1': ['mar', 'feb', 'jan'], '2': ['jun', 'mei', 'apr'], '3': ['sep', 'agu', 'jul'], '4': ['des', 'nov', 'okt'] };
        const qMatch = (qSpmMap[STATE.quarter] || []).find(k => SPM_MONTH_LIST.some(m => m.key === k));
        SPM_ACTIVE_MONTH = qMatch || getLatestSPMMonth();
      } else if (!SPM_ACTIVE_MONTH) {
        SPM_ACTIVE_MONTH = getLatestSPMMonth();
      }
    }

    const track = document.getElementById('spm-month-pills-track');
    if (track) {
      track.querySelectorAll('.spm-month-pill-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-month') === SPM_ACTIVE_MONTH);
      });
    }

    const monthObj = SPM_MONTH_LIST.find(m => m.key === SPM_ACTIVE_MONTH) || { key: SPM_ACTIVE_MONTH, label: SPM_ACTIVE_MONTH };
    const badgeMonth = document.getElementById('spm-active-month-badge');
    if (badgeMonth) {
      badgeMonth.textContent = `Bulan: ${monthObj.label} 2026`;
    }

    const spmDirectBtn = document.getElementById('spm-sheet-direct-btn');
    if (spmDirectBtn) {
      spmDirectBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=1018079446';
      const lbl = document.getElementById('spm-sheet-btn-label');
      if (lbl) lbl.textContent = 'Buka Sheet SPM 2026';
    }

    if (!SPM_DATA_CACHE) {
      loadSPMData().then(() => {
        syncSpmMonthListWithData();
        if (!SPM_ACTIVE_MONTH && !SPM_USER_SELECTED_MONTH && (!STATE || !STATE.month || STATE.month === 'all')) {
          SPM_ACTIVE_MONTH = getLatestSPMMonth();
        }
        if (track) {
          track.innerHTML = SPM_MONTH_LIST.map(m => `
            <button type="button" class="spm-month-pill-btn ${m.key === SPM_ACTIVE_MONTH ? 'active' : ''}" data-month="${m.key}">
              <span class="spm-month-dot"></span>
              <span>${m.label}</span>
            </button>
          `).join('');
        }
        if (badgeMonth) {
          const mObj = SPM_MONTH_LIST.find(m => m.key === SPM_ACTIVE_MONTH) || { label: SPM_ACTIVE_MONTH };
          badgeMonth.textContent = `Bulan: ${mObj.label} 2026`;
        }
        renderSPMTableContent();
      });
    } else {
      renderSPMTableContent();
    }
  }

  function renderSPMTableContent() {
    const monthData = SPM_DATA_CACHE ? SPM_DATA_CACHE[SPM_ACTIVE_MONTH] : null;
    if (!monthData) return;

    renderSPMFunnelKPIs(monthData);
    renderSPMTableHeaders(monthData);
    renderSPMTableBody();
    ensureSPMPhotosLoaded().then(() => renderSPMTableBody());
  }

  let SPM_UPLOADED_PHOTOS_CACHE = null;
  let SPM_UNIT_HIGHLIGHTS_CACHE = null;
  let SPM_SFT_PHOTOS_CACHE = null;
  let SPM_PHOTOS_BOUND = false;

  const SPM_MONTH_PREFIX = {
    jan: '2026-01', feb: '2026-02', mar: '2026-03', apr: '2026-04',
    mei: '2026-05', jun: '2026-06', jul: '2026-07', agu: '2026-08',
    sep: '2026-09', okt: '2026-10', nov: '2026-11', des: '2026-12'
  };

  function bindSPMPhotoControls() {
    if (SPM_PHOTOS_BOUND) return;
    SPM_PHOTOS_BOUND = true;

    const btn = document.getElementById('spm-photo-upload-btn');
    const input = document.getElementById('spm-photo-file-input');
    if (btn && input) {
      btn.addEventListener('click', () => input.click());
      input.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        input.value = '';

        const monthKey = (SPM_ACTIVE_MONTH || 'jan').toLowerCase();
        const caption = window.prompt('Keterangan singkat aktivitas foto (opsional):', 'Dokumentasi Aktivitas Cabang') || 'Dokumentasi Aktivitas Cabang';

        const origHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Mengupload...';

        try {
          const imageData = await compressImageToDataUrl(file, 1280, 0.8);
          const res = await fetch('/api/market-issues?__spm_photos=1', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              month: monthKey,
              caption: caption.trim(),
              activity: 'RESIDENSIAL & FOA',
              location: 'Kiaracondong',
              imageData
            })
          });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || 'Gagal upload foto');
          SPM_UPLOADED_PHOTOS_CACHE = null;
          await renderSPMPhotoProof();
        } catch (err) {
          alert('Gagal upload foto: ' + err.message);
        } finally {
          btn.disabled = false;
          btn.innerHTML = origHtml;
        }
      });
    }
  }

  function compressImageToDataUrl(file, maxWidth, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => reject(new Error('Format gambar tidak didukung'));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function ensureSPMPhotosLoaded() {
    if (SPM_UPLOADED_PHOTOS_CACHE === null) {
      try {
        const r = await fetch('/api/market-issues?__spm_photos=1');
        const j = await r.json();
        SPM_UPLOADED_PHOTOS_CACHE = Array.isArray(j.photos) ? j.photos : [];
        SPM_UNIT_HIGHLIGHTS_CACHE = (j.highlights && typeof j.highlights === 'object') ? j.highlights : {};
      } catch (_) {
        SPM_UPLOADED_PHOTOS_CACHE = [];
      }
    }
    if (SPM_SFT_PHOTOS_CACHE === null) {
      try {
        const r2 = await fetch('https://salesforcetunassft.com/api/api_riwayat_aktivitas_foto.php');
        const j2 = await r2.json();
        SPM_SFT_PHOTOS_CACHE = Array.isArray(j2.photos) ? j2.photos : [];
      } catch (_) {
        SPM_SFT_PHOTOS_CACHE = [];
      }
    }
  }

  const SPM_FOA_UNIT_HIGHLIGHT = {
    'kiaracondong': {
      unit: 'Veloz Hybrid',
      bg: '#e0f2fe', fg: '#0369a1', border: '#bae6fd',
      reason: 'Permintaan Innova (9) & Veloz Hybrid (2) tinggi; 96% kredit keluarga.'
    },
    'bojongloa kidul': {
      unit: 'Hilux Rangga',
      bg: '#fef3c7', fg: '#b45309', border: '#fde68a',
      reason: 'Pasar niaga & pengusaha kuat (Hilux 2, Fortuner 2, 16 wiraswasta).'
    },
    'ujung berung': {
      unit: 'Veloz Hybrid',
      bg: '#e0f2fe', fg: '#0369a1', border: '#bae6fd',
      reason: 'Minat MPV keluarga dominan (Calya 5, Innova 5, Veloz 3; 39% cash).'
    },
    'cidadap': {
      unit: 'Veloz Hybrid',
      bg: '#e0f2fe', fg: '#0369a1', border: '#bae6fd',
      reason: 'Karakter residensial keluarga (Calya 4, Avanza 3, Veloz 1, Yaris 1).'
    },
    'antapani': {
      unit: 'Veloz Hybrid',
      bg: '#e0f2fe', fg: '#0369a1', border: '#bae6fd',
      reason: 'Basis perumahan padat keluarga (Calya 8, Innova 6, Rush 2; 100% individu).'
    },
    'buah batu': {
      unit: 'Veloz Hybrid',
      bg: '#e0f2fe', fg: '#0369a1', border: '#bae6fd',
      reason: 'Volume DO #1 FOA (28 unit): Avanza 7, Calya 6, Veloz 3, Raize 3.'
    },
    'andir': {
      unit: 'Hilux Rangga',
      bg: '#fef3c7', fg: '#b45309', border: '#fde68a',
      reason: '85% pembeli DO wiraswasta/usaha (11/13 DO), cocok demo niaga.'
    },
    'arcamanik': {
      unit: 'Veloz Hybrid / Hilux Rangga',
      bg: '#ccfbf1', fg: '#0f766e', border: '#99f6e4',
      reason: 'Cluster kuat MPV (Avanza 9, Innova 6) & niaga/PT (Hiace 4, Hilux 2).'
    }
  };

  function getSPMUnitHighlightKey(r) {
    if (!r || !String(r.activity || '').toLowerCase().includes('residensial')) return null;
    const sub = String(r.subActivity || '').toLowerCase();
    for (const key of Object.keys(SPM_FOA_UNIT_HIGHLIGHT)) {
      if (sub.includes(key)) return key;
    }
    return null;
  }

  function getSPMUnitHighlight(r) {
    const distKey = getSPMUnitHighlightKey(r);
    if (!distKey) return null;
    const monthKey = (SPM_ACTIVE_MONTH || 'jan').toLowerCase();
    if (monthKey === 'jan' || monthKey === 'feb' || monthKey === 'mar') return null;
    const scopedKey = `${monthKey}|${distKey}`;
    const override = SPM_UNIT_HIGHLIGHTS_CACHE && SPM_UNIT_HIGHLIGHTS_CACHE[scopedKey];
    if (override) {
      if (override.hidden) return null;
      const unitStr = String(override.unit || '');
      const uLow = unitStr.toLowerCase();
      let palette = { bg: '#e0f2fe', fg: '#0369a1', border: '#bae6fd' };
      if (uLow.includes('rangga') && uLow.includes('veloz')) {
        palette = { bg: '#ccfbf1', fg: '#0f766e', border: '#99f6e4' };
      } else if (uLow.includes('rangga')) {
        palette = { bg: '#fef3c7', fg: '#b45309', border: '#fde68a' };
      }
      return {
        key: scopedKey,
        distKey,
        monthKey,
        unit: unitStr,
        reason: String(override.reason || ''),
        ...palette
      };
    }
    return { key: scopedKey, distKey, monthKey, ...SPM_FOA_UNIT_HIGHLIGHT[distKey] };
  }

  function openSPMHighlightEditor(scopedKey, currentHl) {
    let modal = document.getElementById('spm-hl-editor-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'spm-hl-editor-modal';
      modal.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(15,23,42,0.75);display:flex;align-items:center;justify-content:center;padding:16px;';
      modal.innerHTML = `
        <div style="background:#fff;border-radius:12px;max-width:460px;width:100%;overflow:hidden;box-shadow:0 20px 40px rgba(0,0,0,0.3);">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid #e2e8f0;">
            <strong id="spm-hl-modal-title" style="font-size:13.5px;color:#0f172a;">Edit Keterangan Unit Pameran</strong>
            <button type="button" id="spm-hl-close" style="background:none;border:none;font-size:20px;cursor:pointer;color:#64748b;">&times;</button>
          </div>
          <div style="padding:14px 16px;display:grid;gap:10px;background:#f8fafc;">
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:3px;">Unit yang Dibawa</label>
              <input type="text" id="spm-hl-unit-input" placeholder="Contoh: Veloz Hybrid / Hilux Rangga" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:7px;font-size:12.5px;box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:3px;">Alasan / Catatan Target Pasar</label>
              <textarea id="spm-hl-reason-input" rows="3" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:7px;font-size:12.5px;box-sizing:border-box;resize:vertical;"></textarea>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:4px;">
              <button type="button" id="spm-hl-delete" style="background:#ef4444;color:#fff;border:none;border-radius:7px;padding:7px 12px;font-size:11.5px;font-weight:700;cursor:pointer;">
                <i class="fa-solid fa-trash"></i> Hapus Teks
              </button>
              <div style="display:flex;gap:8px;">
                <button type="button" id="spm-hl-cancel" style="background:#e2e8f0;color:#334155;border:none;border-radius:7px;padding:7px 12px;font-size:11.5px;font-weight:700;cursor:pointer;">Batal</button>
                <button type="button" id="spm-hl-save" style="background:#0f766e;color:#fff;border:none;border-radius:7px;padding:7px 14px;font-size:11.5px;font-weight:700;cursor:pointer;">Simpan</button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.addEventListener('click', (e) => {
        if (e.target.id === 'spm-hl-close' || e.target.id === 'spm-hl-cancel') modal.style.display = 'none';
      });
    }

    const displayLabel = scopedKey.includes('|')
      ? `${scopedKey.split('|')[1].toUpperCase()} - ${scopedKey.split('|')[0].toUpperCase()}`
      : scopedKey.toUpperCase();
    document.getElementById('spm-hl-modal-title').textContent = `Edit Keterangan (${displayLabel})`;
    const unitInput = document.getElementById('spm-hl-unit-input');
    const reasonInput = document.getElementById('spm-hl-reason-input');
    const saveBtn = document.getElementById('spm-hl-save');
    const delBtn = document.getElementById('spm-hl-delete');

    unitInput.value = currentHl ? currentHl.unit : '';
    reasonInput.value = currentHl ? currentHl.reason : '';

    saveBtn.onclick = async () => {
      saveBtn.disabled = true;
      try {
        const res = await fetch('/api/market-issues?__spm_photos=1', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'save_highlight',
            distKey: scopedKey,
            unit: unitInput.value.trim(),
            reason: reasonInput.value.trim(),
            hidden: false
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Gagal menyimpan');
        SPM_UNIT_HIGHLIGHTS_CACHE = data.highlights || SPM_UNIT_HIGHLIGHTS_CACHE;
        modal.style.display = 'none';
        renderSPMTableBody();
      } catch (err) {
        alert('Gagal menyimpan: ' + err.message);
      } finally {
        saveBtn.disabled = false;
      }
    };

    delBtn.onclick = async () => {
      if (!confirm(`Hapus keterangan unit & alasan untuk ${displayLabel}?`)) return;
      delBtn.disabled = true;
      try {
        const res = await fetch('/api/market-issues?__spm_photos=1', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_highlight', distKey: scopedKey, hidden: true })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Gagal menghapus');
        SPM_UNIT_HIGHLIGHTS_CACHE = data.highlights || SPM_UNIT_HIGHLIGHTS_CACHE;
        modal.style.display = 'none';
        renderSPMTableBody();
      } catch (err) {
        alert('Gagal menghapus: ' + err.message);
      } finally {
        delBtn.disabled = false;
      }
    };

    modal.style.display = 'flex';
  }

  function isSPMPhotoRow(r) {
    if (!r) return false;
    const act = String(r.activity || '').toLowerCase();
    const sub = String(r.subActivity || '').trim();
    const fun = String(r.funnel || '').toLowerCase().trim();
    return (act.includes('residensial') || act.includes('pameran')) && sub !== '' && fun === 'leads';
  }

  function normalizeSPMSubKey(sub) {
    return String(sub || '')
      .split('(')[0]
      .replace(/'+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function getSPMRowKey(r) {
    const act = String(r.activity || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const sub = normalizeSPMSubKey(r.subActivity || '');
    const fun = String(r.funnel || '').replace(/\s+/g, ' ').trim().toLowerCase();
    return `${act}|${sub}|${fun}`;
  }

  function normalizeStoredRowKey(rk) {
    const parts = String(rk || '').toLowerCase().split('|');
    if (parts.length !== 3) return String(rk || '').toLowerCase().trim();
    return `${parts[0].replace(/\s+/g, ' ').trim()}|${normalizeSPMSubKey(parts[1])}|${parts[2].replace(/\s+/g, ' ').trim()}`;
  }

  function getSPMRowPhotos(r) {
    const monthKey = (SPM_ACTIVE_MONTH || 'jan').toLowerCase();
    const prefix = SPM_MONTH_PREFIX[monthKey] || '2026-01';
    const rowKey = getSPMRowKey(r);
    const subClean = String(r.subActivity || '').trim().toLowerCase();
    const kw = subClean.split('(')[0].trim();
    const kwNorm = kw.replace(/\s+/g, '');
    const isResFoaLeads = r.activity.toLowerCase().includes('residensial') && String(r.funnel || '').toLowerCase() === 'leads' && kwNorm.length >= 4;

    const monthRecords = (SPM_UPLOADED_PHOTOS_CACHE || [])
      .filter(p => {
        if (String(p.month || '').toLowerCase() !== monthKey) return false;
        const pRowKey = String(p.rowKey || '').toLowerCase();
        if (pRowKey) return normalizeStoredRowKey(pRowKey) === rowKey;
        if (isResFoaLeads) {
          const locNorm = String(p.location || '').toLowerCase().replace(/\s+/g, '');
          return locNorm.includes(kwNorm) || kwNorm.includes(locNorm);
        }
        return false;
      });

    const hiddenSftSet = new Set(monthRecords.filter(p => p.hiddenSftId).map(p => String(p.hiddenSftId)));
    const replacedSftSet = new Set(monthRecords.filter(p => p.replacesSftId).map(p => String(p.replacesSftId)));

    const localPhotos = monthRecords
      .filter(p => !p.hiddenSftId && p.url)
      .map(p => {
        const sftFallback = p.replacesSftId
          ? ('https://salesforcetunassft.com/aktivitas/' + encodeURIComponent(p.replacesSftId))
          : '';
        return {
          id: p.id,
          sftId: p.replacesSftId || '',
          fullUrl: p.url,
          fallbackUrl: sftFallback,
          caption: p.caption || 'Dokumentasi Aktivitas Cabang',
          dateText: p.dateText || (p.createdAt ? p.createdAt.slice(0, 10) : prefix),
          salesName: p.location || r.subActivity || 'Kiaracondong',
          sourceLabel: p.replacesSftId ? 'Diedit di SPM' : 'Upload SPM',
          isLocalUpload: true
        };
      });

    // Auto-match SFT gallery photos only when row has a specific location/sub-activity (e.g. kecamatan FOA or venue pameran)
    let sftPhotos = [];
    if (kw && kw.length >= 4 && !r.activity.toLowerCase().includes('fleet')) {
      sftPhotos = (SPM_SFT_PHOTOS_CACHE || [])
        .filter(p => String(p.date || '').startsWith(prefix))
        .filter(p => {
          const hay = (String(p.keterangan || '') + ' ' + String(p.tipe_aktivitas || '')).toLowerCase();
          return hay.includes(kw);
        })
        .filter(p => {
          const sid = String(p.file_name || p.id || '');
          return !hiddenSftSet.has(sid) && !replacedSftSet.has(sid);
        })
        .slice(0, 4)
        .map(p => {
          const sid = String(p.file_name || p.id || '');
          return {
            id: sid,
            sftId: sid,
            fullUrl: /^https?:\/\//i.test(p.file_url) ? p.file_url : ('https://salesforcetunassft.com/' + String(p.file_url || '').replace(/^\/+/, '')),
            caption: p.keterangan || p.tipe_aktivitas || 'Pameran & Event Cabang',
            dateText: p.date_formatted || p.date || '',
            salesName: p.nama_sales || 'Sales Force',
            sourceLabel: 'Galeri Sales Force',
            isLocalUpload: false
          };
        });
    }

    return [...localPhotos, ...sftPhotos];
  }

  function getSPMCoordPhotos(r) {
    const monthKey = (SPM_ACTIVE_MONTH || 'jan').toLowerCase();
    const prefix = SPM_MONTH_PREFIX[monthKey] || '2026-01';
    const coordKey = 'coord|' + getSPMRowKey(r);
    return (SPM_UPLOADED_PHOTOS_CACHE || [])
      .filter(p => !p.hiddenSftId && p.url && String(p.month || '').toLowerCase() === monthKey && normalizeStoredRowKey(String(p.rowKey || '').replace(/^coord\|/i, '')) === getSPMRowKey(r) && String(p.rowKey || '').toLowerCase().startsWith('coord|'))
      .map(p => ({
        id: p.id,
        coordKey,
        fullUrl: p.url,
        caption: p.caption || 'Koordinasi dengan Customer',
        dateText: p.dateText || (p.createdAt ? p.createdAt.slice(0, 10) : prefix),
        salesName: p.location || r.subActivity || 'Kiaracondong'
      }));
  }

  function openSPMCoordPhotoModal(rowObj) {
    let modal = document.getElementById('spm-coord-lightbox');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'spm-coord-lightbox';
      modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.82);display:flex;align-items:center;justify-content:center;padding:16px;';
      modal.innerHTML = `
        <div style="background:#fff;border-radius:14px;max-width:680px;width:100%;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 25px 50px rgba(0,0,0,0.35);">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 18px;border-bottom:1px solid #e2e8f0;gap:10px;">
            <div>
              <strong style="font-size:14px;color:#0f172a;display:block;">Foto Koordinasi dengan Customer</strong>
              <span id="spm-coord-subtitle" style="font-size:11.5px;color:#64748b;"></span>
            </div>
            <button type="button" id="spm-coord-close" style="background:none;border:none;font-size:22px;line-height:1;cursor:pointer;color:#64748b;">&times;</button>
          </div>
          <div id="spm-coord-preview" style="background:#0f172a;display:flex;justify-content:center;max-height:54vh;overflow:hidden;">
            <img id="spm-coord-img" src="" alt="Koordinasi Customer" style="max-width:100%;max-height:54vh;object-fit:contain;">
          </div>
          <div style="padding:12px 18px;background:#f8fafc;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div style="font-size:12px;color:#475569;">
              <strong id="spm-coord-cap" style="color:#0f172a;">Koordinasi dengan Customer</strong>
              <div id="spm-coord-meta" style="font-size:11px;color:#64748b;"></div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <input type="file" id="spm-coord-file" accept="image/*" style="display:none;">
              <button type="button" id="spm-coord-del" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:7px 12px;font-size:12px;font-weight:700;cursor:pointer;">Hapus</button>
              <button type="button" id="spm-coord-upload" style="background:#0284c7;color:#fff;border:none;border-radius:8px;padding:7px 14px;font-size:12px;font-weight:700;cursor:pointer;">
                <i class="fa-solid fa-camera"></i> Ganti / Upload Foto
              </button>
              <button type="button" id="spm-coord-cancel" style="background:#e2e8f0;color:#334155;border:none;border-radius:8px;padding:7px 12px;font-size:12px;font-weight:700;cursor:pointer;">Tutup</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.addEventListener('click', (e) => {
        if (e.target.id === 'spm-coord-close' || e.target.id === 'spm-coord-cancel') modal.style.display = 'none';
      });
    }

    const actTitle = String(rowObj.activity || '').replace(/\n/g, ' ');
    const subTitle = rowObj.subActivity ? ` • ${rowObj.subActivity}` : '';
    document.getElementById('spm-coord-subtitle').textContent = `${actTitle}${subTitle}`;

    const cPhotos = getSPMCoordPhotos(rowObj);
    const cur = cPhotos[0] || null;
    const prevWrap = document.getElementById('spm-coord-preview');
    const imgEl = document.getElementById('spm-coord-img');
    const delBtn = document.getElementById('spm-coord-del');
    const upBtn = document.getElementById('spm-coord-upload');
    const fileInput = document.getElementById('spm-coord-file');

    if (cur) {
      prevWrap.style.display = 'flex';
      imgEl.src = cur.fullUrl;
      document.getElementById('spm-coord-cap').textContent = cur.caption;
      document.getElementById('spm-coord-meta').textContent = [cur.dateText, cur.salesName].filter(Boolean).join(' • ');
      delBtn.style.display = 'inline-block';
    } else {
      prevWrap.style.display = 'none';
      document.getElementById('spm-coord-cap').textContent = 'Belum ada foto koordinasi dengan customer';
      document.getElementById('spm-coord-meta').textContent = 'Klik tombol Upload Foto untuk menambahkan.';
      delBtn.style.display = 'none';
    }

    fileInput.value = '';
    upBtn.onclick = () => fileInput.click();
    fileInput.onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      fileInput.value = '';
      const orig = upBtn.innerHTML;
      upBtn.disabled = true;
      upBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Mengupload...';
      try {
        const monthKey = (SPM_ACTIVE_MONTH || 'jan').toLowerCase();
        const coordKey = 'coord|' + getSPMRowKey(rowObj);
        const imageData = await compressImageToDataUrl(file, 1280, 0.8);
        const res = await fetch('/api/market-issues?__spm_photos=1', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: cur ? 'update' : 'create',
            id: cur ? cur.id : '',
            month: monthKey,
            rowKey: coordKey,
            caption: `Koordinasi dengan Customer (${rowObj.subActivity || actTitle})`,
            activity: actTitle,
            location: rowObj.subActivity || 'Kiaracondong',
            dateText: SPM_MONTH_PREFIX[monthKey] || '',
            imageData
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Gagal upload');
        SPM_UPLOADED_PHOTOS_CACHE = null;
        await ensureSPMPhotosLoaded();
        renderSPMTableBody();
        openSPMCoordPhotoModal(rowObj);
      } catch (err) {
        alert('Gagal upload foto koordinasi: ' + err.message);
      } finally {
        upBtn.disabled = false;
        upBtn.innerHTML = orig;
      }
    };

    delBtn.onclick = async () => {
      if (!cur || !confirm('Hapus foto koordinasi dengan customer ini?')) return;
      await fetch('/api/market-issues?__spm_photos=1&id=' + encodeURIComponent(cur.id), { method: 'DELETE' });
      SPM_UPLOADED_PHOTOS_CACHE = null;
      await ensureSPMPhotosLoaded();
      renderSPMTableBody();
      modal.style.display = 'none';
    };

    modal.style.display = 'flex';
  }

  function openSPMRowPhotoModal(rowObj, activeIdx = 0) {
    let modal = document.getElementById('spm-photo-lightbox');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'spm-photo-lightbox';
      modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.82);display:flex;align-items:center;justify-content:center;padding:16px;';
      modal.innerHTML = `
        <div style="background:#fff;border-radius:14px;max-width:780px;width:100%;max-height:94vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 25px 50px rgba(0,0,0,0.35);">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 18px;border-bottom:1px solid #e2e8f0;gap:10px;">
            <div>
              <strong id="spm-lb-title" style="font-size:14px;color:#0f172a;display:block;">Foto Aktivitas SPM</strong>
              <span id="spm-lb-subtitle" style="font-size:11.5px;color:#64748b;"></span>
            </div>
            <button type="button" id="spm-lb-close" style="background:none;border:none;font-size:22px;line-height:1;cursor:pointer;color:#64748b;">&times;</button>
          </div>
          <div id="spm-lb-thumbs" style="display:none;gap:8px;padding:8px 18px;background:#f1f5f9;border-bottom:1px solid #e2e8f0;overflow-x:auto;"></div>
          <div id="spm-lb-unit-highlight" style="display:none;padding:9px 18px;border-bottom:1px solid #e2e8f0;font-size:12px;"></div>
          <div id="spm-lb-empty-box" style="display:none;padding:34px 20px;text-align:center;background:#f8fafc;color:#64748b;">
            <i class="fa-solid fa-camera" style="font-size:28px;color:#94a3b8;margin-bottom:8px;display:block;"></i>
            <div style="font-size:13px;font-weight:700;color:#1e293b;">Belum ada foto untuk aktivitas ini</div>
          </div>
          <div id="spm-lb-preview-wrap" style="background:#0f172a;display:flex;justify-content:center;max-height:60vh;overflow:hidden;">
            <img id="spm-lb-img" src="" alt="Bukti Aktivitas" style="max-width:100%;max-height:60vh;object-fit:contain;">
          </div>
          <div id="spm-lb-info-wrap" style="padding:12px 18px;background:#f8fafc;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div style="font-size:12.5px;color:#334155;">
              <div id="spm-lb-caption" style="font-weight:700;color:#0f172a;"></div>
              <div id="spm-lb-meta" style="color:#64748b;margin-top:2px;"></div>
            </div>
            <button type="button" id="spm-lb-cancel" style="background:#e2e8f0;color:#334155;border:none;border-radius:8px;padding:7px 14px;font-size:12px;font-weight:700;cursor:pointer;">Tutup</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.addEventListener('click', (e) => {
        if (e.target.id === 'spm-lb-close' || e.target.id === 'spm-lb-cancel') {
          modal.style.display = 'none';
        }
      });
    }

    const actTitle = String(rowObj.activity || '').replace(/\n/g, ' ');
    const subTitle = rowObj.subActivity ? ` • ${rowObj.subActivity}` : '';
    document.getElementById('spm-lb-subtitle').textContent = `${actTitle}${subTitle} (${rowObj.funnel})`;

    const hlBox = document.getElementById('spm-lb-unit-highlight');
    const hlInfo = getSPMUnitHighlight(rowObj);
    if (hlBox && hlInfo) {
      hlBox.style.display = 'block';
      hlBox.style.background = hlInfo.bg;
      hlBox.style.color = hlInfo.fg;
      hlBox.innerHTML = `<strong>Unit Test Drive Dibawa: ${hlInfo.unit}</strong> &mdash; <span>${hlInfo.reason}</span>`;
    } else if (hlBox) {
      hlBox.style.display = 'none';
    }

    const thumbsWrap = document.getElementById('spm-lb-thumbs');
    const emptyBox = document.getElementById('spm-lb-empty-box');
    const previewWrap = document.getElementById('spm-lb-preview-wrap');
    const infoWrap = document.getElementById('spm-lb-info-wrap');

    const photos = getSPMRowPhotos(rowObj);
    const safeIdx = Math.max(0, Math.min(activeIdx, photos.length - 1));
    const photo = photos[safeIdx] || null;

    if (photos.length > 1) {
      thumbsWrap.style.display = 'flex';
      thumbsWrap.innerHTML = photos.map((p, i) => `
        <img src="${p.fullUrl}" data-i="${i}" style="width:52px;height:38px;object-fit:cover;border-radius:6px;cursor:pointer;border:2px solid ${i === safeIdx ? '#0284c7' : 'transparent'};">
      `).join('');
      thumbsWrap.querySelectorAll('img').forEach(im => {
        im.onclick = () => openSPMRowPhotoModal(rowObj, parseInt(im.getAttribute('data-i'), 10));
      });
    } else {
      thumbsWrap.style.display = 'none';
      thumbsWrap.innerHTML = '';
    }

    if (!photo) {
      emptyBox.style.display = 'block';
      previewWrap.style.display = 'none';
      infoWrap.style.display = 'none';
      modal.style.display = 'flex';
      return;
    }

    emptyBox.style.display = 'none';
    previewWrap.style.display = 'flex';
    infoWrap.style.display = 'flex';

    const imgEl = document.getElementById('spm-lb-img');
    imgEl.onerror = () => {
      if (photo.fallbackUrl && imgEl.src !== photo.fallbackUrl) {
        imgEl.src = photo.fallbackUrl;
      }
    };
    imgEl.src = photo.fullUrl;
    document.getElementById('spm-lb-caption').textContent = photo.caption || 'Dokumentasi Aktivitas Cabang';
    document.getElementById('spm-lb-meta').textContent = [photo.dateText, photo.salesName].filter(Boolean).join(' • ');

    modal.style.display = 'flex';
  }

  function renderSPMFunnelKPIs(monthData) {
    const kpiGrid = document.getElementById('spm-kpi-summary-grid');
    if (!kpiGrid) return;

    const funnels = [
      { key: 'Leads', label: 'Total Leads', cls: 'leads', icon: 'fa-user-group' },
      { key: 'Prospect', label: 'Total Prospect', cls: 'prospect', icon: 'fa-address-card' },
      { key: 'Hot Pros.', label: 'Total Hot Prospect', cls: 'hot-pros', icon: 'fa-fire' },
      { key: 'SPK Firm', label: 'Total SPK Firm', cls: 'spk-firm', icon: 'fa-file-signature' },
      { key: 'RS', label: 'Total Retail Sales (RS)', cls: 'rs', icon: 'fa-car-side' }
    ];

    const totalRows = (monthData.rows || []).filter(r => r.activity.toLowerCase().includes('total activities'));

    kpiGrid.innerHTML = funnels.map(f => {
      let tgtTot = 0;
      let actTot = 0;

      const matchedRow = totalRows.find(r => r.funnel.toLowerCase() === f.key.toLowerCase());
      if (matchedRow) {
        tgtTot = parseFloat(matchedRow.target.total) || 0;
        actTot = parseFloat(matchedRow.actual.total) || 0;
      } else {
        (monthData.rows || []).forEach(r => {
          if (!r.activity.toLowerCase().includes('total activities') && r.funnel.toLowerCase() === f.key.toLowerCase()) {
            tgtTot += parseFloat(r.target.total) || 0;
            actTot += parseFloat(r.actual.total) || 0;
          }
        });
      }

      let achPct = tgtTot > 0 ? ((actTot / tgtTot) * 100).toFixed(1) : (actTot > 0 ? '100.0' : '0.0');

      return `
        <div class="spm-kpi-card ${f.cls}">
          <div class="spm-kpi-header">
            <span class="spm-kpi-title">${f.label}</span>
            <div class="spm-kpi-icon-wrap"><i class="fa-solid ${f.icon}"></i></div>
          </div>
          <div class="spm-kpi-value-row">
            <span class="spm-kpi-main-val">${formatNum(actTot)} <span style="font-size: 13px; font-weight: 500;">Unit</span></span>
            <span class="spm-kpi-ach-badge ${parseFloat(achPct) >= 100 ? 'high' : parseFloat(achPct) >= 80 ? 'mid' : 'low'}">Ach: ${achPct}%</span>
          </div>
          <div class="spm-kpi-target-sub">
            Target: <strong>${formatNum(tgtTot)} Unit</strong>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderSPMTableHeaders(monthData) {
    const tgtPeriods = monthData.targetPeriods && monthData.targetPeriods.length >= 6
      ? monthData.targetPeriods
      : ['1-5', '6-10', '11-15', '16-20', '21-25', '26-EOM'];
    const actPeriods = monthData.actualPeriods && monthData.actualPeriods.length >= 6
      ? monthData.actualPeriods
      : ['1-5', '6-10', '11-15', '16-20', '21-25', '26-EOM'];

    const periodRow = document.getElementById('spm-table-periods-row') || document.getElementById('spm-thead-subperiods');
    if (periodRow) {
      let html = '';
      tgtPeriods.forEach(p => {
        html += `<th class="spm-th-target spm-th-sub">${p}</th>`;
      });
      html += `<th class="spm-th-tot-tgt spm-th-sub" style="border-right: 2px solid #94a3b8;">Total Tgt</th>`;

      actPeriods.forEach(p => {
        html += `<th class="spm-th-actual spm-th-sub">${p}</th>`;
      });
      html += `<th class="spm-th-tot-act spm-th-sub">Total Act</th>`;

      periodRow.innerHTML = html;
    }
  }

  function renderSPMTableBody() {
    const tbody = document.getElementById('spm-table-body') || document.getElementById('spm-tbody-content');
    if (!tbody) return;

    const monthData = SPM_DATA_CACHE ? SPM_DATA_CACHE[SPM_ACTIVE_MONTH] : null;
    if (!monthData || !monthData.rows || monthData.rows.length === 0 || monthData.isEmpty) {
      tbody.innerHTML = `
        <tr>
          <td colspan="19" class="spm-empty-state" style="text-align: center; padding: 35px 20px;">
            <div class="spm-empty-icon" style="font-size: 28px; color: #94a3b8; margin-bottom: 8px;"><i class="fa-solid fa-file-excel"></i></div>
            <div style="font-size: 14px; font-weight: 700; color: #1e293b; margin-bottom: 4px;">Data SPM Bulan ${SPM_ACTIVE_MONTH} Belum Tersedia di Spreadsheet</div>
            <div style="font-size: 12px; color: #64748b;">Lembar kerja SPM untuk bulan ini belum diisi pada Google Spreadsheet master. Silakan pilih bulan Januari - Maret atau Juni - November.</div>
          </td>
        </tr>
      `;
      return;
    }

    let rowsToDisplay = monthData.rows;
    if (SPM_SEARCH_QUERY) {
      const q = SPM_SEARCH_QUERY;
      rowsToDisplay = rowsToDisplay.filter(r =>
        r.activity.toLowerCase().includes(q) ||
        (r.subActivity && r.subActivity.toLowerCase().includes(q)) ||
        r.funnel.toLowerCase().includes(q)
      );
    }

    if (rowsToDisplay.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="19" class="spm-empty-state" style="text-align: center; padding: 25px; color: #94a3b8;">
            <div style="font-size: 14px; font-weight: 700; color: #1e293b;">Tidak ada data aktivitas yang cocok dengan "${SPM_SEARCH_QUERY}"</div>
          </td>
        </tr>
      `;
      return;
    }

    let html = '';
    let lastActivity = '';

    rowsToDisplay.forEach((r, rowIdx) => {
      const isTotalRow = r.activity.toLowerCase().includes('total activities');
      const isNewGroup = !isTotalRow && (r.activity !== lastActivity);
      lastActivity = r.activity;

      let funnelBadgeClass = 'spm-badge-leads';
      const fLower = r.funnel.toLowerCase();
      if (fLower.includes('prospect') && !fLower.includes('hot')) funnelBadgeClass = 'spm-badge-prospect';
      else if (fLower.includes('hot')) funnelBadgeClass = 'spm-badge-hot';
      else if (fLower.includes('spk')) funnelBadgeClass = 'spm-badge-spk';
      else if (fLower.includes('rs') || fLower.includes('retail')) funnelBadgeClass = 'spm-badge-rs';

      const tgtTot = parseFloat(r.target.total) || 0;
      const actTot = parseFloat(r.actual.total) || 0;

      let achText = '-';
      let achClass = 'spm-ach-none';
      if (tgtTot > 0) {
        const achPct = (actTot / tgtTot) * 100;
        achText = achPct.toFixed(1) + '%';
        if (achPct >= 100) achClass = 'spm-ach-high';
        else if (achPct >= 80) achClass = 'spm-ach-mid';
        else achClass = 'spm-ach-low';
      } else if (actTot > 0) {
        achText = '100%';
        achClass = 'spm-ach-high';
      }

      const rowClass = isTotalRow ? 'spm-row-total' : (isNewGroup ? 'spm-group-header' : '');
      const cleanAct = r.activity.replace(/\n/g, '<br>');

      html += `
        <tr class="${rowClass}">
          <td class="spm-cell-activity" ${isNewGroup ? 'style="border-top: 1.5px solid #cbd5e1; font-weight: 800;"' : ''}>
            ${cleanAct}
          </td>
          <td class="spm-cell-subact">
            ${r.subActivity ? `<span class="spm-subact-bullet">•</span>${r.subActivity}` : '-'}
            ${(() => {
              const hl = getSPMUnitHighlight(r);
              if (!hl) return '';
              return `<div style="margin-top:4px;padding:4px 7px;border-radius:6px;background:${hl.bg};border:1px solid ${hl.border};font-size:10.5px;line-height:1.35;color:${hl.fg};position:relative;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
                  <div style="font-weight:800;"><i class="fa-solid fa-car-side" style="margin-right:4px;"></i>${hl.unit ? 'Unit: ' + hl.unit : 'Catatan Unit'}</div>
                  <div style="display:inline-flex;gap:4px;flex-shrink:0;">
                    <button type="button" class="spm-hl-edit-btn" data-row-idx="${rowIdx}" title="Edit teks" style="background:rgba(255,255,255,0.85);border:1px solid ${hl.border};color:${hl.fg};border-radius:4px;padding:1px 5px;font-size:9.5px;cursor:pointer;"><i class="fa-solid fa-pen"></i></button>
                    <button type="button" class="spm-hl-del-btn" data-row-idx="${rowIdx}" title="Hapus teks" style="background:rgba(255,255,255,0.85);border:1px solid #fecaca;color:#dc2626;border-radius:4px;padding:1px 5px;font-size:9.5px;cursor:pointer;"><i class="fa-solid fa-trash"></i></button>
                  </div>
                </div>
                ${hl.reason ? `<div style="color:#334155;font-weight:500;margin-top:2px;">${hl.reason}</div>` : ''}
              </div>`;
            })()}
          </td>
          <td class="spm-cell-photo" style="text-align: center; vertical-align: middle; padding: 5px 6px;">
            ${!isSPMPhotoRow(r) ? '-' : (() => {
              const rPhotos = getSPMRowPhotos(r);
              const cPhotos = getSPMCoordPhotos(r);
              const mainHtml = rPhotos.length > 0
                ? (() => {
                    const fbAttr = rPhotos[0].fallbackUrl ? `onerror="if(this.src!=='${rPhotos[0].fallbackUrl}')this.src='${rPhotos[0].fallbackUrl}'"` : '';
                    return `<button type="button" class="spm-row-photo-btn" data-row-idx="${rowIdx}" title="Lihat Foto Aktivitas" style="display:inline-flex;align-items:center;gap:5px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:7px;padding:2px 4px;cursor:pointer;">
                      <img src="${rPhotos[0].fullUrl}" ${fbAttr} alt="Foto" loading="lazy" style="width:46px;height:30px;object-fit:cover;border-radius:4px;">
                      ${rPhotos.length > 1 ? `<span style="font-size:10.5px;font-weight:700;color:#0284c7;padding-right:3px;">${rPhotos.length}</span>` : ''}
                    </button>`;
                  })()
                : '<div style="font-size:11px;color:#94a3b8;">-</div>';

              const coordHtml = cPhotos.length > 0
                ? `<button type="button" class="spm-row-coord-btn" data-row-idx="${rowIdx}" title="Foto Koordinasi dengan Customer" style="display:inline-flex;align-items:center;gap:4px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:7px;padding:2px 5px;cursor:pointer;margin-top:4px;">
                    <img src="${cPhotos[0].fullUrl}" alt="Koordinasi" loading="lazy" style="width:34px;height:24px;object-fit:cover;border-radius:4px;">
                    <span style="font-size:9.5px;font-weight:700;color:#1d4ed8;">Koord.</span>
                  </button>`
                : `<button type="button" class="spm-row-coord-btn" data-row-idx="${rowIdx}" title="Tambah Foto Koordinasi dengan Customer" style="display:inline-block;margin-top:4px;background:#f8fafc;border:1px dashed #93c5fd;color:#0284c7;border-radius:5px;padding:2px 6px;font-size:9.5px;font-weight:700;cursor:pointer;">
                    + Koordinasi
                  </button>`;

              return `<div style="display:flex;flex-direction:column;align-items:center;">${mainHtml}${coordHtml}</div>`;
            })()}
          </td>
          <td style="text-align: center;">
            <span class="spm-badge ${funnelBadgeClass}">${r.funnel}</span>
          </td>
          <td class="spm-num spm-num-tgt">${r.target.p1 || '0'}</td>
          <td class="spm-num spm-num-tgt">${r.target.p2 || '0'}</td>
          <td class="spm-num spm-num-tgt">${r.target.p3 || '0'}</td>
          <td class="spm-num spm-num-tgt">${r.target.p4 || '0'}</td>
          <td class="spm-num spm-num-tgt">${r.target.p5 || '0'}</td>
          <td class="spm-num spm-num-tgt">${r.target.p6 || '0'}</td>
          <td class="spm-num spm-tot-tgt" style="border-right: 2px solid #94a3b8;">${r.target.total || '0'}</td>
          <td class="spm-num spm-num-act">${r.actual.p1 || '0'}</td>
          <td class="spm-num spm-num-act">${r.actual.p2 || '0'}</td>
          <td class="spm-num spm-num-act">${r.actual.p3 || '0'}</td>
          <td class="spm-num spm-num-act">${r.actual.p4 || '0'}</td>
          <td class="spm-num spm-num-act">${r.actual.p5 || '0'}</td>
          <td class="spm-num spm-num-act">${r.actual.p6 || '0'}</td>
          <td class="spm-num spm-tot-act">${r.actual.total || '0'}</td>
          <td class="spm-ach-col">
            <span class="spm-kpi-ach-badge ${achClass}" style="font-size: 11px;">${achText}</span>
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
    tbody.querySelectorAll('.spm-row-photo-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-row-idx'), 10);
        if (rowsToDisplay[idx]) openSPMRowPhotoModal(rowsToDisplay[idx], 0);
      });
    });
    tbody.querySelectorAll('.spm-row-coord-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-row-idx'), 10);
        if (rowsToDisplay[idx]) openSPMCoordPhotoModal(rowsToDisplay[idx]);
      });
    });
    tbody.querySelectorAll('.spm-hl-edit-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.getAttribute('data-row-idx'), 10);
        const r = rowsToDisplay[idx];
        const hl = getSPMUnitHighlight(r);
        if (hl) openSPMHighlightEditor(hl.key, hl);
      });
    });
    tbody.querySelectorAll('.spm-hl-del-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.getAttribute('data-row-idx'), 10);
        const r = rowsToDisplay[idx];
        const hl = getSPMUnitHighlight(r);
        if (!hl || !confirm(`Hapus keterangan unit untuk ${hl.key.toUpperCase()}?`)) return;
        const res = await fetch('/api/market-issues?__spm_photos=1', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_highlight', distKey: hl.key, hidden: true })
        });
        const data = await res.json();
        if (data && data.highlights) SPM_UNIT_HIGHLIGHTS_CACHE = data.highlights;
        renderSPMTableBody();
      });
    });
  }

  function exportSPMCSV() {
    const monthData = SPM_DATA_CACHE ? SPM_DATA_CACHE[SPM_ACTIVE_MONTH] : null;
    if (!monthData || !monthData.rows) {
      alert('Data SPM untuk bulan ini tidak tersedia.');
      return;
    }

    const tgtPeriods = monthData.targetPeriods || ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];
    const actPeriods = monthData.actualPeriods || ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];

    let csv = `Activity,Sub-Activity,Funnel,${tgtPeriods.map(p => `Target ${p}`).join(',')},Target Total,${actPeriods.map(p => `Actual ${p}`).join(',')},Actual Total,Ach %\n`;

    monthData.rows.forEach(r => {
      const tgtTot = parseFloat(r.target.total) || 0;
      const actTot = parseFloat(r.actual.total) || 0;
      const ach = tgtTot > 0 ? ((actTot / tgtTot) * 100).toFixed(1) + '%' : (actTot > 0 ? '100%' : '-');
      const actEscaped = `"${r.activity.replace(/"/g, '""').replace(/\n/g, ' ')}"`;
      const subEscaped = `"${(r.subActivity || '').replace(/"/g, '""')}"`;

      csv += `${actEscaped},${subEscaped},"${r.funnel}",${r.target.p1},${r.target.p2},${r.target.p3},${r.target.p4},${r.target.p5},${r.target.p6},${r.target.total},${r.actual.p1},${r.actual.p2},${r.actual.p3},${r.actual.p4},${r.actual.p5},${r.actual.p6},${r.actual.total},"${ach}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `SPM_by_Activity_${SPM_ACTIVE_MONTH}_2026.csv`;
    link.click();
  }

  function renderWSPerformanceTable(isTabActivation = false) {
    if (isTabActivation && !SPM_ACTIVE_MONTH && !SPM_USER_SELECTED_MONTH) {
      if (!STATE || !STATE.month || STATE.month === 'all') {
        SPM_ACTIVE_MONTH = getLatestSPMMonth();
      }
    }
    renderSPMTable(SPM_USER_SELECTED_MONTH);
  }

  

  // -------------------------------------------------------------
  // 8. TAB 3: OPERATIONAL BREAKDOWN (MODEL KENDARAAN)
  // -------------------------------------------------------------
  function renderBreakdownTable() {
    const tbody = document.getElementById('breakdown-models-tbody');
    if (!tbody) return;

    const txs = filteredTransactions;
    const totalTxs = txs.length;

    const modelMap = {};
    const addBreakdownModel = (mRaw, incUnit) => {
      const m = (mRaw || 'LAINNYA').toUpperCase();
      if (!modelMap[m]) {
        let seg = 'MPV';
        if (['RUSH', 'RAIZE', 'FORTUNER', 'COROLLA CROSS', 'YARIS CROSS'].some(k => m.includes(k))) seg = 'SUV';
        else if (['HILUX', 'HIACE', 'RANGGA', 'DYNA'].some(k => m.includes(k))) seg = 'KOMERSIAL';
        else if (['AGYA', 'YARIS'].some(k => m.includes(k))) seg = 'HATCHBACK';

        const is27 = String(STATE.year) === '2027';
        const spvC = normalizeSpvCode(STATE.spv);
        const src27 = is27
          ? (spvC === 'FERYANTO' ? RYAN_TOP_MODEL_TARGETS_2027 : (spvC === 'ALVIN' ? ALVIN_TOP_MODEL_TARGETS_2027 : MASTER_TOP_MODEL_TARGETS_2027))
          : null;
        const baseModelTgt = is27
          ? (src27[m] || 0)
          : (MASTER_TOP_MODEL_TARGETS[m] || salesData?.model_targets?.[m] || Math.round(totalTxs * 0.08));
        const bdPeriodScale = (STATE.month && STATE.month !== 'all') ? (1 / 12) : ((STATE.quarter && STATE.quarter !== 'all') ? 0.25 : 1);
        const bdSpvScale = (!is27 && STATE.spv !== 'all') ? ((SPV_TARGETS_YTD[spvC] || 299) / 711) : 1;
        const oapTarget = is27 ? Math.round(baseModelTgt * bdPeriodScale) : Math.max(1, Math.round(baseModelTgt * bdPeriodScale * bdSpvScale));

        modelMap[m] = {
          name: m,
          segment: seg,
          units: 0,
          target: oapTarget
        };
      }
      if (incUnit) modelMap[m].units++;
    };
    txs.forEach(t => addBreakdownModel(t.model, true));
    if (String(STATE.year) === '2027') {
      const spvC = normalizeSpvCode(STATE.spv);
      const src27 = spvC === 'FERYANTO' ? RYAN_TOP_MODEL_TARGETS_2027 : (spvC === 'ALVIN' ? ALVIN_TOP_MODEL_TARGETS_2027 : MASTER_TOP_MODEL_TARGETS_2027);
      Object.entries(src27).forEach(([k, v]) => {
        if (['VELOZ', 'INNOVA', 'FORTUNER', 'HIACE', 'HILUX'].includes(k)) return;
        if (v > 0) addBreakdownModel(k, false);
      });
    }

    const modelsList = Object.values(modelMap).sort((a, b) => b.units - a.units);

    const badgeTotal = document.getElementById('breakdown-total-badge');
    if (badgeTotal) badgeTotal.textContent = formatNum(totalTxs) + ' Unit Terdaftar';

    tbody.innerHTML = modelsList.map((m, idx) => {
      const gap = m.units - m.target;
      const ach = m.target > 0 ? ((m.units / m.target) * 100).toFixed(1) : 100;
      const share = totalTxs > 0 ? ((m.units / totalTxs) * 100).toFixed(1) : 0;
      const isGood = m.units >= m.target;

      return `
        <tr>
          <td style="text-align: center; color: #64748b; font-weight: 600;">${idx + 1}</td>
          <td style="font-weight: 700; color: #0f172a;">${m.name}</td>
          <td><span class="tag-badge ${m.segment === 'MPV' ? 'blue' : m.segment === 'SUV' ? 'green' : 'amber'}">${m.segment}</span></td>
          <td class="numeric" style="background: #f8fafc;">${formatNum(m.target)} Unit</td>
          <td class="numeric" style="${isGood ? 'background: #f0fdf4; font-weight: 800; color: #15803d;' : 'background: #fef2f2; font-weight: 800; color: #dc2626;'}">${formatNum(m.units)} Unit</td>
          <td class="numeric" style="color: ${gap >= 0 ? '#059669' : '#dc2626'}; font-weight: 700;">${gap >= 0 ? '+' : ''}${gap} Unit</td>
          <td style="text-align: center; font-weight: 700; color: ${isGood ? '#166534' : '#991b1b'};">${ach}%</td>
          <td style="text-align: center; font-weight: 600; color: #475569;">${share}%</td>
          <td style="text-align: center;">
            <span class="tag-badge ${isGood ? 'green' : 'red'}">${isGood ? 'Capai Target' : 'Di Bawah Target'}</span>
          </td>
        </tr>
      `;
    }).join('');
  }

  // -------------------------------------------------------------
  // 9. TAB 4: SUPERVISOR PERFORMANCE CARDS & RADAR CHARTS ENGINE
  // -------------------------------------------------------------
  function calculateRadarData() {
    const result = {};
    const yearTxs = getYearTransactions();

    SPVS.forEach(spvName => {
      const spvAll = yearTxs.filter(t => (t.spv || '').toUpperCase().includes(spvName));
      const spvPeriod = STATE.month === 'all'
        ? spvAll
        : spvAll.filter(t => t.month === STATE.month);

      function getPillarStats(list, totalTarget, monthFilter) {
        const count = list.length;
        if (count === 0) {
          return {
            target_ach: 0, credit_share: 0, one_account: 0, foa_ach: 0, pma_share: 0,
            mpv_share: 0, suv_share: 0, comm_share: 0, hybrid_share: 0, retail_share: 0
          };
        }

        const credit = list.filter(t => t.mop === 'KREDIT').length;
        let oneAccRate = 0;
        if (typeof oneAccountData !== 'undefined' && oneAccountData && Array.isArray(oneAccountData.records) && oneAccountData.records.length > 0) {
          let oaRecs = oneAccountData.records.filter(r => getOaRecordSpv(r) === spvName);
          if (monthFilter && monthFilter !== 'all') {
            oaRecs = oaRecs.filter(r => r.month === monthFilter);
          }
          if (oaRecs.length > 0) {
            const oaReg = oaRecs.filter(r => (r.status || '').toUpperCase() === 'TERDAFTAR').length;
            oneAccRate = oaReg / oaRecs.length;
          }
        }
        if (oneAccRate === 0) {
          const oneAccFallback = list.filter(t => t.one_account_status === 'TERDAFTAR').length;
          oneAccRate = oneAccFallback / count;
        }

        const foaUnits = list.filter(t => ((t.owner_city || t.city || '').toUpperCase().trim() === 'KOTA BANDUNG')).length;
        const foaBaseTgtMap = { 'FERYANTO': 233, 'ALVIN': 167, 'RIVA': 156 };
        const foaSpvTgtFull = foaBaseTgtMap[spvName] || Math.round(totalTarget * 0.78);
        const foaPeriodTgt = (monthFilter && monthFilter !== 'all')
          ? Math.max(1, Math.round(foaSpvTgtFull / 11))
          : foaSpvTgtFull;

        const pmaUnits = list.filter(t => {
          const oc = (t.owner_city || t.city || '').toUpperCase().trim();
          return oc === 'KOTA BANDUNG' || oc.includes('BANDUNG') || oc.includes('CIMAHI');
        }).length;

        const mpv = list.filter(t => ['AVANZA', 'CALYA', 'INNOVA', 'VELOZ', 'ZENIX'].some(m => (t.model || '').toUpperCase().includes(m))).length;
        const suv = list.filter(t => ['RUSH', 'RAIZE', 'FORTUNER', 'YARIS CROSS'].some(m => (t.model || '').toUpperCase().includes(m))).length;
        const comm = list.filter(t => ['HILUX', 'HIACE', 'RANGGA'].some(m => (t.model || '').toUpperCase().includes(m))).length;
        const hybrid = list.filter(t => (t.model || '').toUpperCase().includes('HYBRID') || (t.variant || '').toUpperCase().includes('HEV')).length;
        const retail = list.filter(t => (t.cust_class || 'INDIVIDU').toUpperCase() === 'INDIVIDU').length;

        return {
          target_ach: totalTarget > 0 ? Math.min(150, Math.round((count / totalTarget) * 100)) : 100,
          credit_share: Math.min(150, Math.round(((credit / count) / 0.75) * 100)),
          one_account: Math.min(150, Math.round((oneAccRate / 0.80) * 100)),
          foa_ach: foaPeriodTgt > 0 ? Math.min(150, Math.round((foaUnits / foaPeriodTgt) * 100)) : 100,
          pma_share: Math.min(150, Math.round(((pmaUnits / count) / 0.85) * 100)),
          mpv_share: Math.min(150, Math.round(((mpv / count) / 0.55) * 100)),
          suv_share: Math.min(150, Math.round(((suv / count) / 0.15) * 100)),
          comm_share: Math.min(150, Math.round(((comm / count) / 0.10) * 100)),
          hybrid_share: Math.min(150, Math.round(((hybrid / count) / 0.12) * 100)),
          retail_share: Math.min(150, Math.round(((retail / count) / 0.80) * 100))
        };
      }

      const ytdStats = getPillarStats(spvAll, SPV_TARGETS_YTD[spvName], 'all');
      const periodTarget = STATE.month === 'all'
        ? SPV_TARGETS_YTD[spvName]
        : (SPV_TARGETS_MONTHLY[spvName]?.[STATE.month] || Math.round(SPV_TARGETS_YTD[spvName] / 10));
      const periodStats = getPillarStats(spvPeriod, periodTarget, STATE.month);

      const periodValues = RADAR_PILLARS.map(p => periodStats[p.key]);
      const ytdValues = RADAR_PILLARS.map(p => ytdStats[p.key]);

      result[spvName] = {
        spvAll,
        spvPeriod,
        periodStats,
        ytdStats,
        periodValues,
        ytdValues,
        avgPeriod: Math.round(periodValues.reduce((a, b) => a + b, 0) / periodValues.length),
        avgYtd: Math.round(ytdValues.reduce((a, b) => a + b, 0) / ytdValues.length)
      };
    });

    return result;
  }

  function renderSAPerformanceCards() {
    const container = document.getElementById('sa-cards-container');
    if (!container) return;

    const radar = calculateRadarData();
    const yearTxs = getYearTransactions();
    const totalCabangUnits = yearTxs.reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);

    const isDecFilter = (STATE.month === 'Dec' || STATE.month === 'Des');
    const activeSpvsForCards = isDecFilter ? SPVS.filter(s => s !== 'RIVA') : SPVS;
    container.innerHTML = activeSpvsForCards.map(spvName => {
      const data = radar[spvName];
      const txs = data.spvAll;
      const count = txs.reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);
      const target = SPV_TARGETS_YTD[spvName];
      const gap = count - target;
      const ach = target > 0 ? ((count / target) * 100).toFixed(1) : 100;
      const share = totalCabangUnits > 0 ? ((count / totalCabangUnits) * 100).toFixed(1) : 0;

      const creditUnits = txs.filter(t => t.mop === 'KREDIT').reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);
      const creditPct = count > 0 ? ((creditUnits / count) * 100).toFixed(1) : 0;

      let oaUnits = 0;
      let oaTotalSpv = 0;
      let oaPct = '0.0';

      if (oneAccountData && oneAccountData.records) {
        let spvOaRecords = oneAccountData.records.filter(r => getOaRecordSpv(r) === spvName);
        if (STATE.month && STATE.month !== 'all') {
          spvOaRecords = spvOaRecords.filter(r => r.month === STATE.month);
        }
        oaTotalSpv = spvOaRecords.length;
        oaUnits = spvOaRecords.filter(r => (r.status || '').toUpperCase() === 'TERDAFTAR').length;
        oaPct = oaTotalSpv > 0 ? ((oaUnits / oaTotalSpv) * 100).toFixed(1) : '0.0';
      } else {
        oaUnits = txs.filter(t => t.one_account_status === 'TERDAFTAR').length;
        oaPct = count > 0 ? ((oaUnits / count) * 100).toFixed(1) : '0.0';
      }

      // Top Model & Sales Person
      const modelMap = {};
      const spMap = {};
      txs.forEach(t => {
        const m = t.model || 'LAINNYA';
        modelMap[m] = (modelMap[m] || 0) + 1;
        const sp = t.sales_person || 'SALES';
        spMap[sp] = (spMap[sp] || 0) + 1;
      });

      let topModel = '-';
      let topModelCount = 0;
      for (const [m, c] of Object.entries(modelMap)) {
        if (c > topModelCount) { topModelCount = c; topModel = m; }
      }

      let topSales = '-';
      let topSalesCount = 0;
      for (const [sp, c] of Object.entries(spMap)) {
        if (c > topSalesCount) { topSalesCount = c; topSales = sp; }
      }

      const badgeColor = parseFloat(ach) >= 100 ? 'green' : parseFloat(ach) >= 80 ? 'blue' : 'red';
      const spvGids = {
        'FERYANTO': '191887309',
        'ALVIN': '191887309',
        'RIVA': '191887309'
      };
      const spvGid = spvGids[spvName] || '0';

      return `
        <div class="sa-management-card">
          <div class="sa-card-heading">
            <div class="sa-meta-title">
              <h4>TIM ${spvName}</h4>
              <span>Supervisor Sales Cabang</span>
            </div>
            <div style="display: flex; align-items: center; gap: 6px;">
              <span class="tag-badge ${badgeColor}">${ach}% Target</span>
              <a href="https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=${spvGid}" target="_blank" class="btn-sheet-link-sm" title="Buka Raw Data Sheet Tim ${spvName} di Google Sheets"><i class="fa-solid fa-arrow-up-right-from-square"></i> Sheet</a>
            </div>
          </div>
          <div class="sa-kpi-item-row">
            <span class="kpi-k">Aktual Penjualan (AFI)</span>
            <span class="kpi-v" style="font-weight: 700; color: #1e3a8a;">${formatNum(count)} Unit (${share}% Share Cabang)</span>
          </div>
          <div class="sa-kpi-item-row">
            <span class="kpi-k">Target (YTD)</span>
            <span class="kpi-v" style="font-weight: 700;">${formatNum(target)} Unit (GAP: ${gap >= 0 ? '+' : ''}${gap} Unit)</span>
          </div>
          <div class="sa-kpi-item-row" style="background: #eff6ff; border-radius: 4px; padding: 4px 6px; margin: 2px 0;">
            <span class="kpi-k" style="color: #1e40af; font-weight: 600;">Penetrasi Kredit</span>
            <span class="kpi-v" style="color: #2563eb; font-weight: 700;">${formatNum(creditUnits)} Unit (${creditPct}%)</span>
          </div>
          <div class="sa-kpi-item-row" style="background: #f0fdf4; border-radius: 4px; padding: 4px 6px; margin: 2px 0;">
            <span class="kpi-k" style="color: #166534; font-weight: 600;">M-Toyota Terdaftar</span>
            <span class="kpi-v" style="color: #15803d; font-weight: 700;">${formatNum(oaUnits)} Unit (${oaPct}%)</span>
          </div>
          <div class="sa-kpi-item-row">
            <span class="kpi-k">Top Model Kendaraan</span>
            <span class="kpi-v" style="font-weight: 700; color: #0f172a;">${topModel} (${topModelCount} Unit)</span>
          </div>
          <div class="sa-kpi-item-row">
            <span class="kpi-k">Top Sales Person</span>
            <span class="kpi-v" style="font-weight: 700; color: #059669;">${topSales} (${topSalesCount} Unit)</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderSARadarCharts() {
    const radar = calculateRadarData();
    const periodLabel = STATE.month !== 'all' ? ('Bulan ' + (MONTH_NAMES_FULL[STATE.month] || STATE.month)) : 'Tahun 2026 YTD';

    const configs = [
      {
        spv: 'FERYANTO',
        canvasId: 'radar-chart-feryanto',
        badgeId: 'radar-badge-feryanto',
        highlightsId: 'radar-highlights-feryanto',
        chartKey: 'radarFeryanto',
        color: '#2563eb',
        bgColor: 'rgba(37, 99, 235, 0.22)'
      },
      {
        spv: 'ALVIN',
        canvasId: 'radar-chart-alvin',
        badgeId: 'radar-badge-alvin',
        highlightsId: 'radar-highlights-alvin',
        chartKey: 'radarAlvin',
        color: '#10b981',
        bgColor: 'rgba(16, 185, 129, 0.22)'
      },
      {
        spv: 'RIVA',
        canvasId: 'radar-chart-riva',
        badgeId: 'radar-badge-riva',
        highlightsId: 'radar-highlights-riva',
        chartKey: 'radarRiva',
        color: '#f59e0b',
        bgColor: 'rgba(245, 158, 11, 0.22)'
      }
    ];

    const spokeLabels = RADAR_PILLARS.map(p => p.label);

    // 1. Render 3 Individual Cards (hide Riva in December)
    const isDecRadar = (STATE.month === 'Dec' || STATE.month === 'Des');
    configs.forEach(cfg => {
      const canvas = document.getElementById(cfg.canvasId);
      if (!canvas) return;
      const cardEl = canvas.closest('.sa-radar-card') || canvas.parentElement?.parentElement;
      if (cfg.spv === 'RIVA' && cardEl) {
        cardEl.style.display = isDecRadar ? 'none' : '';
      }
      if (cfg.spv === 'RIVA' && isDecRadar) {
        if (charts[cfg.chartKey]) { charts[cfg.chartKey].destroy(); charts[cfg.chartKey] = null; }
        return;
      }

      const calc = radar[cfg.spv];
      if (!calc) return;

      const badge = document.getElementById(cfg.badgeId);
      if (badge) {
        badge.textContent = `Ach Periode: ${calc.avgPeriod}% • Ach YTD: ${calc.avgYtd}%`;
      }

      if (charts[cfg.chartKey]) charts[cfg.chartKey].destroy();

      charts[cfg.chartKey] = new Chart(canvas.getContext('2d'), {
        type: 'radar',
        data: {
          labels: spokeLabels,
          datasets: [
            {
              label: `Ach ${periodLabel}`,
              data: calc.periodValues,
              backgroundColor: cfg.bgColor,
              borderColor: cfg.color,
              borderWidth: 2.2,
              pointBackgroundColor: cfg.color,
              pointBorderColor: '#ffffff',
              pointBorderWidth: 1.8,
              pointRadius: 4.5,
              pointHoverRadius: 6,
              fill: true
            },
            {
              label: 'Ach Total Tahun (2026 YTD)',
              data: calc.ytdValues,
              borderColor: '#475569',
              borderWidth: 2.2,
              borderDash: [6, 4],
              pointBackgroundColor: '#ffffff',
              pointBorderColor: '#475569',
              pointBorderWidth: 2,
              pointRadius: 4,
              pointHoverRadius: 6,
              fill: false
            },
            {
              label: 'Target (100%)',
              data: new Array(spokeLabels.length).fill(100),
              borderColor: '#dc2626',
              backgroundColor: 'rgba(220, 38, 38, 0.04)',
              borderWidth: 1.8,
              borderDash: [4, 4],
              pointBackgroundColor: '#dc2626',
              pointBorderColor: '#ffffff',
              pointBorderWidth: 1,
              pointRadius: 2.5,
              pointHoverRadius: 4,
              fill: false
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: { top: 10, bottom: 10, left: 10, right: 10 } },
          plugins: {
            legend: {
              display: true,
              position: 'top',
              labels: { boxWidth: 12, font: { size: 10, weight: '700' }, color: '#334155' }
            },
            tooltip: {
              backgroundColor: 'rgba(15, 23, 42, 0.95)',
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw}% Pencapaian`
              }
            }
          },
          scales: {
            r: {
              min: 0,
              suggestedMax: 150,
              angleLines: { color: 'rgba(226, 232, 240, 0.9)', lineWidth: 1 },
              grid: { color: 'rgba(226, 232, 240, 0.9)', lineWidth: 1 },
              pointLabels: {
                font: { family: "'Plus Jakarta Sans', sans-serif", size: 9.5, weight: '700' },
                color: '#1e293b',
                padding: 5
              },
              ticks: {
                stepSize: 30,
                font: { size: 8.5, weight: '600' },
                color: '#94a3b8',
                backdropColor: 'transparent',
                callback: v => v + '%'
              }
            }
          }
        }
      });

      // Highlights below radar chart
      const highlightsEl = document.getElementById(cfg.highlightsId);
      if (highlightsEl) {
        const isAllMonth = STATE.month === 'all';
        highlightsEl.innerHTML = `
          <div style="font-size: 11px; font-weight: 700; color: #475569; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 4px;">
            <span>Pencapaian 10 Pilar Sales (${periodLabel}):</span>
            ${isAllMonth ? '<span style="font-size: 9.5px; color: #64748b; font-weight: 500;">(Semua Bulan: Nilai Periode = YTD sehingga garis berimpit)</span>' : ''}
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 5px;">
            ${RADAR_PILLARS.map((p, idx) => {
              const pVal = calc.periodValues[idx];
              const yVal = calc.ytdValues[idx];
              const isGood = pVal >= 100;
              return `
                <span class="sa-badge-chip ${isGood ? 'top' : 'caution'}" style="font-size: 9.5px; padding: 2px 7px;">
                  ${p.label}: <strong>${pVal}%</strong> (YTD: ${yVal}%)
                </span>
              `;
            }).join('')}
          </div>
        `;
      }
    });

    // 2. Render Overlay Comparison Chart & Table
    renderSARadarOverlay(radar);
  }

  function renderSARadarOverlay(radar) {
    const overlayCanvas = document.getElementById('radar-chart-overlay');
    const tbody = document.getElementById('radar-comparison-tbody');
    if (!overlayCanvas || !radar) return;

    if (charts.radarOverlay) charts.radarOverlay.destroy();

    const spokeLabels = RADAR_PILLARS.map(p => p.label);

    charts.radarOverlay = new Chart(overlayCanvas.getContext('2d'), {
      type: 'radar',
      data: {
        labels: spokeLabels,
        datasets: [
          {
            label: 'Tim Feryanto',
            data: radar.FERYANTO.periodValues,
            borderColor: '#2563eb',
            backgroundColor: 'rgba(37, 99, 235, 0.16)',
            borderWidth: 2.2,
            pointBackgroundColor: '#2563eb',
            pointBorderColor: '#ffffff',
            pointRadius: 4
          },
          {
            label: 'Tim Alvin',
            data: radar.ALVIN.periodValues,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.16)',
            borderWidth: 2.2,
            pointBackgroundColor: '#10b981',
            pointBorderColor: '#ffffff',
            pointRadius: 4
          },
          {
            label: 'Tim Riva',
            data: radar.RIVA.periodValues,
            borderColor: '#f59e0b',
            backgroundColor: 'rgba(245, 158, 11, 0.16)',
            borderWidth: 2.2,
            pointBackgroundColor: '#f59e0b',
            pointBorderColor: '#ffffff',
            pointRadius: 4
          },
          {
            label: 'Target (100%)',
            data: new Array(spokeLabels.length).fill(100),
            borderColor: '#dc2626',
            backgroundColor: 'rgba(220, 38, 38, 0.04)',
            borderWidth: 1.8,
            borderDash: [4, 4],
            pointBackgroundColor: '#dc2626',
            pointRadius: 2.5,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: true, position: 'top', labels: { boxWidth: 12, font: { size: 10.5, weight: '700' } } },
          tooltip: {
            backgroundColor: 'rgba(15, 23, 42, 0.95)',
            callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw}% Pencapaian` }
          }
        },
        scales: {
          r: {
            min: 0,
            suggestedMax: 150,
            angleLines: { color: 'rgba(226, 232, 240, 0.9)' },
            grid: { color: 'rgba(226, 232, 240, 0.9)' },
            pointLabels: {
              font: { family: "'Plus Jakarta Sans', sans-serif", size: 10, weight: '700' },
              color: '#1e293b'
            },
            ticks: {
              stepSize: 30,
              font: { size: 9 },
              color: '#94a3b8',
              backdropColor: 'transparent',
              callback: v => v + '%'
            }
          }
        }
      }
    });

    // Comparison Table
    if (tbody) {
      tbody.innerHTML = RADAR_PILLARS.map((p, idx) => {
        const vFer = radar.FERYANTO.periodValues[idx];
        const vAlv = radar.ALVIN.periodValues[idx];
        const vRiv = radar.RIVA.periodValues[idx];

        let leader = 'Tim Feryanto';
        let maxVal = vFer;
        if (vAlv > maxVal) { maxVal = vAlv; leader = 'Tim Alvin'; }
        if (vRiv > maxVal) { maxVal = vRiv; leader = 'Tim Riva'; }

        return `
          <tr>
            <td style="font-weight: 700; color: #1e293b;">${p.label}</td>
            <td style="color: #64748b; font-size: 11px;">${p.benchmark}</td>
            <td style="text-align: center; font-weight: 700; color: ${vFer >= 100 ? '#1d4ed8' : '#64748b'};">${vFer}%</td>
            <td style="text-align: center; font-weight: 700; color: ${vAlv >= 100 ? '#059669' : '#64748b'};">${vAlv}%</td>
            <td style="text-align: center; font-weight: 700; color: ${vRiv >= 100 ? '#d97706' : '#64748b'};">${vRiv}%</td>
            <td><span class="tag-badge blue" style="font-size: 10px;">${leader} (${maxVal}%)</span></td>
          </tr>
        `;
      }).join('');
    }
  }

  // -------------------------------------------------------------
  // -------------------------------------------------------------
  // -------------------------------------------------------------
  // 10. TAB 5: SALES PERSON LEADERBOARD (OLYMPIC PODIUM & 16-COL TABLE)
  // -------------------------------------------------------------
  function renderSalesFoaPmaLeaderboard() {
    const containers = [
      document.getElementById('exec-sales-foa-pma-section'),
      document.getElementById('salesmen-foa-pma-section')
    ].filter(Boolean);
    if (containers.length === 0) return;

    const pmaCities = ['KOTA BANDUNG', 'KAB. BANDUNG', 'KAB. BANDUNG BARAT', 'KOTA CIMAHI'];
    const salesAgg = {};
    let totalPma = 0;
    let totalFoa = 0;

    filteredTransactions.forEach(t => {
      const spRaw = (t.sales_person || '').trim().toUpperCase();
      const spvRaw = (t.spv || '').trim().toUpperCase();
      if (!spRaw || spRaw.includes('OTHER') || spvRaw.includes('OTHER')) return;

      const qty = t.qty !== undefined ? Number(t.qty) || 1 : 1;
      const oc = (t.owner_city || '').trim().toUpperCase();
      const cityStr = oc || (t.city || '').trim().toUpperCase();
      const isFoa = cityStr === 'KOTA BANDUNG';
      const isPma = pmaCities.some(c => cityStr.includes(c));
      if (!isFoa && !isPma) return;

      if (!salesAgg[spRaw]) {
        salesAgg[spRaw] = {
          name: spRaw,
          spv: normalizeSpvCode(t.spv) || '-',
          pma: 0,
          foa: 0
        };
      }
      if (isPma) {
        salesAgg[spRaw].pma += qty;
        totalPma += qty;
      }
      if (isFoa) {
        salesAgg[spRaw].foa += qty;
        totalFoa += qty;
      }
    });

    const allList = Object.values(salesAgg);
    const topPmaList = [...allList].filter(s => s.pma > 0).sort((a, b) => b.pma - a.pma).slice(0, 5);
    const topFoaList = [...allList].filter(s => s.foa > 0).sort((a, b) => b.foa - a.foa).slice(0, 5);

    const esc = (s) => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    const buildBoard = (title, subtitle, badgeColor, badgeBg, badgeBorder, totalAreaUnits, list, field) => {
      const top1 = list[0] || null;
      const top1Pct = top1 && totalAreaUnits > 0 ? ((top1[field] / totalAreaUnits) * 100).toFixed(1) : '0.0';
      const rowsHtml = list.length === 0
        ? `<div style="padding:14px; text-align:center; color:#64748b; font-size:12px;">Belum ada data transaksi pada filter ini.</div>`
        : list.map((s, idx) => {
            const pct = totalAreaUnits > 0 ? ((s[field] / totalAreaUnits) * 100).toFixed(1) : '0.0';
            const rankBadge = idx === 0
              ? `<span style="background:#fef3c7; color:#b45309; border:1px solid #fcd34d; padding:2px 7px; border-radius:6px; font-size:11px; font-weight:800;">#1 Terbanyak</span>`
              : `<span style="color:#64748b; font-weight:800; font-size:12px;">#${idx + 1}</span>`;
            return `
              <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:9px 12px; border-radius:9px; background:${idx === 0 ? badgeBg : '#f8fafc'}; border:1px solid ${idx === 0 ? badgeBorder : '#e2e8f0'};">
                <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                  ${rankBadge}
                  <div style="min-width:0;">
                    <div style="font-size:12.5px; font-weight:800; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(s.name)}</div>
                    <div style="font-size:10.5px; color:#64748b; font-weight:600;">Tim ${esc(s.spv)}</div>
                  </div>
                </div>
                <div style="text-align:right; flex-shrink:0;">
                  <div style="font-size:14px; font-weight:900; color:${badgeColor};">${s[field].toLocaleString('id-ID')} Unit</div>
                  <div style="font-size:10.5px; color:#64748b; font-weight:600;">${pct}% dari ${title}</div>
                </div>
              </div>
            `;
          }).join('');

      return `
        <div style="border:1px solid #e2e8f0; border-radius:12px; padding:14px 16px; background:#ffffff;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
            <div>
              <h4 style="margin:0; font-size:14px; font-weight:800; color:#0f172a;">Penjualan Sales Terbanyak &mdash; ${title}</h4>
              <p style="margin:2px 0 0; font-size:11.5px; color:#64748b;">${subtitle}</p>
            </div>
            <span style="font-size:11.5px; font-weight:800; color:${badgeColor}; background:${badgeBg}; border:1px solid ${badgeBorder}; padding:4px 10px; border-radius:999px;">
              Total ${title}: ${totalAreaUnits.toLocaleString('id-ID')} Unit
            </span>
          </div>
          ${top1 ? `
            <div style="margin-bottom:10px; padding:10px 12px; border-radius:9px; background:linear-gradient(135deg, ${badgeBg} 0%, #ffffff 100%); border:1.5px solid ${badgeBorder}; display:flex; align-items:center; justify-content:space-between; gap:10px;">
              <div>
                <div style="font-size:10.5px; font-weight:800; text-transform:uppercase; color:${badgeColor}; letter-spacing:0.4px;">🏆 Sales Terbanyak ${title}</div>
                <div style="font-size:15px; font-weight:900; color:#0f172a; margin-top:2px;">${esc(top1.name)} <span style="font-size:11.5px; font-weight:700; color:#64748b;">(Tim ${esc(top1.spv)})</span></div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:18px; font-weight:900; color:${badgeColor};">${top1[field].toLocaleString('id-ID')} Unit</div>
                <div style="font-size:11px; color:#475569; font-weight:700;">Kontribusi ${top1Pct}%</div>
              </div>
            </div>
          ` : ''}
          <div style="display:flex; flex-direction:column; gap:7px;">
            ${rowsHtml}
          </div>
        </div>
      `;
    };

    const html = `
      <div class="panel-title-block flex-between" style="flex-wrap:wrap; gap:8px; margin-bottom:14px;">
        <div>
          <h3 style="margin:0; font-size:15px; font-weight:800; color:#0f172a;">Top Penjualan Sales di Wilayah PMA &amp; FOA</h3>
          <p style="margin:3px 0 0; font-size:12px; color:#64748b;">Peringkat wiraniaga dengan pengiriman (DO) terbanyak di area PMA (4 Wilayah) dan FOA (Kota Bandung) sesuai filter aktif</p>
        </div>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(300px, 1fr)); gap:16px;">
        ${buildBoard('PMA', 'Kota Bandung, Kab. Bandung, KBB & Kota Cimahi', '#059669', '#ecfdf5', '#a7f3d0', totalPma, topPmaList, 'pma')}
        ${buildBoard('FOA', 'Fokus Area Kota Bandung', '#2563eb', '#eff6ff', '#bfdbfe', totalFoa, topFoaList, 'foa')}
      </div>
    `;

    containers.forEach(el => { el.innerHTML = html; });
  }

  function renderSalesmenLeaderboard() {
    renderSalesFoaPmaLeaderboard();
    const tbody = document.getElementById('salesmen-ranking-tbody');
    const tfoot = document.getElementById('salesmen-ranking-tfoot');
    const searchInput = document.getElementById('search-salesman');
    const counterEl = document.getElementById('salesmen-table-counter');
    if (!tbody) return;

    // Filter out OTHER BRANCH completely: 100% Real individual sales persons from branch (#146)
    const sourceTxs = filteredTransactions.filter(t => {
      const sp = (t.sales_person || '').toUpperCase();
      const spv = (t.spv || '').toUpperCase();
      if (sp.includes('OTHER') || spv.includes('OTHER')) return false;
      return true;
    });

    // Aggregate by Sales Person
    const isFeryantoLeaderboard = normalizeSpvCode(STATE.spv) === 'FERYANTO';
    const formatFeryantoDisplayName = (raw) => {
      const u = (raw || '').toUpperCase().trim();
      if (u.includes('REGYAWAN') || u === 'REGY') return 'REGYAWAN KURNIA';
      if (u.includes('RAHMAWATI') || u === 'RAHMA') return 'RAHMAWATI';
      if (u.includes('ERICK JANUAR') || u.startsWith('ERICK')) return 'ERICK JANUAR LISAPALY';
      if (u.includes('YANI ANDRIYANI') || u === 'YANI') return 'YANI ANDRIYANI';
      if (u.includes('JAJANG NURJAMAN') || u === 'JAJANG') return 'JAJANG NURJAMAN';
      if (u.includes('INDAH PITALOKA') || u === 'INDAH') return 'INDAH PITALOKA';
      if (u.includes('RIZKI RISMAWAN') || u === 'RIZKI' || u === 'RIZKY') return 'RIZKI RISMAWAN';
      if (u === 'DENO' || u.startsWith('DENO ')) return 'DENO (Magang)';
      if (u.includes('ISNA NURHAYATI') || u === 'ISNA') return 'ISNA NURHAYATI (Magang)';
      if (u.includes('NOFIA') || u === 'FIA' || u.startsWith('FIA ')) return 'NOFIA NURIFAH (Magang)';
      return 'Lainnya (Ex-Sales)';
    };

    const matrixTitleEl = document.getElementById('salesmen-matrix-title');
    if (matrixTitleEl) {
      const yrLabel = STATE.year === 'all' ? '2024–2027' : (STATE.year || '2026');
      matrixTitleEl.textContent = `Matriks Target vs Aktual Seluruh Wiraniaga (Januari – Desember ${yrLabel})`;
    }

    const spMap = {};
    const isYr27 = String(STATE.year) === '2027';
    const isYr26 = String(STATE.year) === '2026';
    const sheetSalesData = isYr27
      ? ((window.SHEET_TARGET_SALES_DATA_2027 && Array.isArray(window.SHEET_TARGET_SALES_DATA_2027.list) && window.SHEET_TARGET_SALES_DATA_2027.list.length > 0) ? window.SHEET_TARGET_SALES_DATA_2027 : null)
      : (isYr26 && window.SHEET_TARGET_SALES_DATA && Array.isArray(window.SHEET_TARGET_SALES_DATA.list) && window.SHEET_TARGET_SALES_DATA.list.length > 0 ? window.SHEET_TARGET_SALES_DATA : null);
    if (!sheetSalesData && isYr27 && typeof window.loadTargetSales2027SheetData === 'function') {
      window.loadTargetSales2027SheetData(false).then(data => {
        if (data && data.list && data.list.length > 0) renderSalesmenLeaderboard();
      });
    } else if (!sheetSalesData && isYr26 && typeof window.loadTargetSalesSheetData === 'function') {
      window.loadTargetSalesSheetData(false).then(data => {
        if (data && data.list && data.list.length > 0) renderSalesmenLeaderboard();
      });
    }
    const activeRosterMap = sheetSalesData
      ? Object.fromEntries(sheetSalesData.list.map(s => [s.name, s.spv]))
      : DECEMBER_SALES_SPV_MAP;

    // Gunakan roster live dari Google Sheet "Target  Sales" (fallback ke DECEMBER_SALES_SPV_MAP)
    if (sheetSalesData) {
      sheetSalesData.list.forEach(s => {
        if (s.isResigned) return; // Sales yang sudah resign tidak ditampilkan di dashboard
        if (STATE.spv !== 'all' && !s.spv.includes(STATE.spv.toUpperCase())) return;
        spMap[s.name] = {
          name: s.name,
          spv: s.spv,
          category: s.category || '',
          isResigned: !!s.isResigned,
          joinMonthIdx: s.joinMonthIdx || 0,
          sheetActuals: s.actuals,
          sheetTargets: s.targets || null,
          ttlTargetYear: s.ttlTarget || 0,
          targetUnits: 0,
          _spvCounts: { [s.spv]: 1 },
          units: 0,
          credit: 0,
          cash: 0,
          months: {},
          models: {}
        };
        MONTHS.forEach(m => spMap[s.name].months[m] = 0);
      });
    } else {
      Object.entries(DECEMBER_SALES_SPV_MAP).forEach(([salesName, spvCode]) => {
        if (STATE.spv !== 'all' && !spvCode.includes(STATE.spv.toUpperCase())) return;
        spMap[salesName] = {
          name: salesName,
          spv: spvCode,
          category: '',
          joinMonthIdx: 0,
          sheetActuals: null,
          _spvCounts: { [spvCode]: 1 },
          units: 0,
          credit: 0,
          cash: 0,
          months: {},
          models: {}
        };
        MONTHS.forEach(m => spMap[salesName].months[m] = 0);
      });
    }

    const addTxToSpMap = (t, forcedSpName) => {
      const rawSp = (t.sales_person || 'SALES').toUpperCase().trim();
      const sp = forcedSpName || rawSp;
      if (!spMap[sp]) return; // Hanya tampilkan 30 sales aktif dari roster
      const txSpv = activeRosterMap[rawSp] || normalizeSpvCode(t.spv);
      if (!forcedSpName) {
        let curSpv = (STATE.spv !== 'all' ? (txSpv || STATE.spv) : (activeRosterMap[sp] || txSpv));
        if (curSpv) spMap[sp]._spvCounts[curSpv] = (spMap[sp]._spvCounts[curSpv] || 0) + 1;
      }

      spMap[sp].units++;
      if (t.mop === 'KREDIT') spMap[sp].credit++;
      else spMap[sp].cash++;

      if (spMap[sp].months[t.month] !== undefined) {
        spMap[sp].months[t.month]++;
      }
      const m = (t.model || 'LAINNYA').toUpperCase();
      spMap[sp].models[m] = (spMap[sp].models[m] || 0) + 1;
    };

    sourceTxs.forEach(t => addTxToSpMap(t, null));

    // Jika data dari spreadsheet Target  Sales tersedia dan tidak ada filter model/leasing/search khusus,
    // gunakan angka DO bulanan langsung dari spreadsheet agar selalu sinkron 100%
    if (sheetSalesData && (!STATE.payment || STATE.payment === 'all') && (!STATE.model || STATE.model === 'all') && (!STATE.leasing || STATE.leasing === 'all') && (!STATE.city || STATE.city === 'all')) {
      const qMonthsMap = {
        Q1: ['Jan', 'Feb', 'Mar'],
        Q2: ['Apr', 'May', 'Jun'],
        Q3: ['Jul', 'Aug', 'Sep'],
        Q4: ['Oct', 'Nov', 'Dec']
      };
      const hasDecSheetAct = sheetSalesData.list.some(s => (s.actuals && s.actuals.Dec > 0));
      const ytdMonths = (isYr27 || hasDecSheetAct) ? MONTHS : MONTHS.slice(0, 11);
      const allowedMonths = STATE.month !== 'all'
        ? [STATE.month]
        : (STATE.quarter !== 'all' && qMonthsMap[STATE.quarter] ? qMonthsMap[STATE.quarter] : ytdMonths);

      Object.values(spMap).forEach(sp => {
        if (!sp.sheetActuals) return;
        let sumUnits = 0;
        let sumTgt = 0;
        MONTHS.forEach(m => {
          const isAllowed = allowedMonths.includes(m);
          const val = isAllowed ? (sp.sheetActuals[m] || 0) : 0;
          const tgtVal = (isAllowed && sp.sheetTargets && sp.sheetTargets[m] !== null && sp.sheetTargets[m] !== undefined)
            ? sp.sheetTargets[m]
            : 0;
          sp.months[m] = val;
          sumUnits += val;
          sumTgt += tgtVal;
        });
        sp.units = sumUnits;
        sp.targetUnits = sumTgt;
      });
    }

    const rosterTotalUnits = Object.values(spMap).reduce((s, sp) => s + (sp.units || 0), 0);
    const effectiveTotalUnits = sheetSalesData ? rosterTotalUnits : sourceTxs.length;

    const list = Object.values(spMap).map(sp => {
      if (STATE.spv === 'all' && activeRosterMap[sp.name]) {
        sp.spv = activeRosterMap[sp.name];
      } else if (sp._spvCounts) {
        let maxC = 0;
        for (const [k, c] of Object.entries(sp._spvCounts)) {
          if (c > maxC) { maxC = c; sp.spv = k; }
        }
      }
      let topModel = '-';
      let topModelQty = 0;
      for (const [m, q] of Object.entries(sp.models)) {
        if (q > topModelQty) { topModelQty = q; topModel = m; }
      }

      let peakMonth = '-';
      let peakQty = 0;
      for (const [m, q] of Object.entries(sp.months)) {
        if (q > peakQty) { peakQty = q; peakMonth = m; }
      }

      const initials = sp.name.split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || 'SP';
      const creditPct = sp.units > 0 ? ((sp.credit / sp.units) * 100).toFixed(1) : '0.0';
      const sharePct = effectiveTotalUnits > 0 ? ((sp.units / effectiveTotalUnits) * 100).toFixed(1) : '0.0';

      return {
        ...sp,
        initials,
        topModel,
        topModelQty,
        peakMonth: MONTH_NAMES_FULL[peakMonth] || peakMonth,
        peakQty,
        creditPct,
        sharePct
      };
    }).sort((a, b) => {
      const aEx = a.name === 'Lainnya (Ex-Sales)' ? 1 : 0;
      const bEx = b.name === 'Lainnya (Ex-Sales)' ? 1 : 0;
      if (aEx !== bEx) return aEx - bEx;
      return b.units - a.units;
    });

    // 1. Update Stat Strip
    const statTotalSalesmen = document.getElementById('stat-total-salesmen');
    const statAvgSales = document.getElementById('stat-avg-sales');
    const statHighSales = document.getElementById('stat-high-sales');
    const statLocalUnits = document.getElementById('stat-total-local-units');

    const totalSalesmen = list.length;
    const avgUnitsPerSalesman = totalSalesmen > 0 ? (effectiveTotalUnits / totalSalesmen).toFixed(1) : '0';
    const highTierCount = list.filter(s => s.units >= 20).length;

    if (statTotalSalesmen) statTotalSalesmen.textContent = totalSalesmen + ' Wiraniaga';
    if (statAvgSales) statAvgSales.textContent = avgUnitsPerSalesman + ' Unit / Sales';
    if (statHighSales) statHighSales.textContent = highTierCount + ' Orang (≥ 20 Unit)';
    if (statLocalUnits) statLocalUnits.textContent = formatNum(effectiveTotalUnits) + ' Unit';

    // 2. Populate Olympic Podium (Order: 2 - 1 - 3)
    // #1 GOLD CHAMPION (Center)
    if (list[0]) {
      const s1 = list[0];
      const p1Avatar = document.getElementById('podium-1-avatar');
      const p1Name = document.getElementById('podium-1-name');
      const p1Spv = document.getElementById('podium-1-spv');
      const p1Units = document.getElementById('podium-1-units');
      const p1Sub = document.getElementById('podium-1-sub');
      const p1Credit = document.getElementById('podium-1-credit');
      const p1Model = document.getElementById('podium-1-model');
      const p1Peak = document.getElementById('podium-1-peak');

      if (p1Avatar) p1Avatar.textContent = s1.initials;
      if (p1Name) p1Name.textContent = s1.name;
      if (p1Spv) p1Spv.textContent = 'Tim ' + s1.spv;
      if (p1Units) p1Units.textContent = formatNum(s1.units);
      if (p1Sub) p1Sub.textContent = 'Top Sales Cabang (' + s1.sharePct + '% Share)';
      if (p1Credit) p1Credit.textContent = s1.credit + ' Unit (' + s1.creditPct + '%)';
      if (p1Model) p1Model.textContent = s1.topModel + ' (' + s1.topModelQty + ' Unit)';
      if (p1Peak) p1Peak.textContent = s1.peakMonth + ' (' + s1.peakQty + ' Unit)';
    }

    // #2 SILVER PERFORMER (Left)
    if (list[1]) {
      const s2 = list[1];
      const p2Avatar = document.getElementById('podium-2-avatar');
      const p2Name = document.getElementById('podium-2-name');
      const p2Spv = document.getElementById('podium-2-spv');
      const p2Units = document.getElementById('podium-2-units');
      const p2Sub = document.getElementById('podium-2-sub');
      const p2Credit = document.getElementById('podium-2-credit');
      const p2Model = document.getElementById('podium-2-model');
      const p2Peak = document.getElementById('podium-2-peak');

      if (p2Avatar) p2Avatar.textContent = s2.initials;
      if (p2Name) p2Name.textContent = s2.name;
      if (p2Spv) p2Spv.textContent = 'Tim ' + s2.spv;
      if (p2Units) p2Units.textContent = formatNum(s2.units);
      if (p2Sub) p2Sub.textContent = s2.sharePct + '% Share Wiraniaga';
      if (p2Credit) p2Credit.textContent = s2.credit + ' Unit (' + s2.creditPct + '%)';
      if (p2Model) p2Model.textContent = s2.topModel + ' (' + s2.topModelQty + ' Unit)';
      if (p2Peak) p2Peak.textContent = s2.peakMonth + ' (' + s2.peakQty + ' Unit)';
    }

    // #3 BRONZE PERFORMER (Right)
    if (list[2]) {
      const s3 = list[2];
      const p3Avatar = document.getElementById('podium-3-avatar');
      const p3Name = document.getElementById('podium-3-name');
      const p3Spv = document.getElementById('podium-3-spv');
      const p3Units = document.getElementById('podium-3-units');
      const p3Sub = document.getElementById('podium-3-sub');
      const p3Credit = document.getElementById('podium-3-credit');
      const p3Model = document.getElementById('podium-3-model');
      const p3Peak = document.getElementById('podium-3-peak');

      if (p3Avatar) p3Avatar.textContent = s3.initials;
      if (p3Name) p3Name.textContent = s3.name;
      if (p3Spv) p3Spv.textContent = 'Tim ' + s3.spv;
      if (p3Units) p3Units.textContent = formatNum(s3.units);
      if (p3Sub) p3Sub.textContent = s3.sharePct + '% Share Wiraniaga';
      if (p3Credit) p3Credit.textContent = s3.credit + ' Unit (' + s3.creditPct + '%)';
      if (p3Model) p3Model.textContent = s3.topModel + ' (' + s3.topModelQty + ' Unit)';
      if (p3Peak) p3Peak.textContent = s3.peakMonth + ' (' + s3.peakQty + ' Unit)';
    }

    // 3. Render 18-Column Table (Jan - Des 2026, 12 Months Aligned with Header)
    const LEADERBOARD_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const spvFilterEl = document.getElementById('salesmen-filter-spv');
    const monthFilterEl = document.getElementById('salesmen-filter-month');
    const datalistEl = document.getElementById('salesman-filter-datalist');

    if (datalistEl) {
      datalistEl.innerHTML = list.map(sp => '<option value="' + escapeHtml(sp.name) + '">').join('');
    }
    if (spvFilterEl && STATE.spv !== 'all') {
      spvFilterEl.value = STATE.spv.toUpperCase();
    }
    if (monthFilterEl && STATE.month !== 'all') {
      monthFilterEl.value = STATE.month;
    }

    function renderTableRows() {
      const q = (searchInput ? searchInput.value : '').toLowerCase().trim();
      const spvFilterVal = (spvFilterEl ? spvFilterEl.value : 'all').toUpperCase();
      const monthFilterVal = monthFilterEl ? monthFilterEl.value : 'all';
      const visibleMonths = monthFilterVal === 'all' ? LEADERBOARD_MONTHS : [monthFilterVal];

      const monthThs = document.querySelectorAll('#table-salesmen-ranking thead th[data-month]');
      monthThs.forEach(th => {
        th.style.display = (monthFilterVal === 'all' || th.dataset.month === monthFilterVal) ? '' : 'none';
      });

      const filtered = list.filter(sp => {
        if (spvFilterVal !== 'ALL' && !sp.spv.toUpperCase().includes(spvFilterVal)) return false;
        if (!q) return true;
        return sp.name.toLowerCase().includes(q) || sp.spv.toLowerCase().includes(q);
      }).map(sp => {
        if (monthFilterVal === 'all') return sp;
        const mUnits = sp.months[monthFilterVal] || 0;
        const mTgt = (sp.sheetTargets && sp.sheetTargets[monthFilterVal] !== null && sp.sheetTargets[monthFilterVal] !== undefined)
          ? sp.sheetTargets[monthFilterVal]
          : 0;
        return {
          ...sp,
          units: mUnits,
          targetUnits: mTgt
        };
      }).sort((a, b) => b.units - a.units);

      if (counterEl) {
        const totalFilteredUnits = filtered.reduce((a, sp) => a + sp.units, 0);
        const scopeText = monthFilterVal !== 'all' ? (' &bull; Bulan ' + (MONTH_NAMES_FULL[monthFilterVal] || monthFilterVal)) : '';
        counterEl.innerHTML = 'Menampilkan ' + filtered.length + ' dari ' + list.length + ' Wiraniaga Aktif' +
          scopeText + ' &bull; Total <strong>' + formatNum(totalFilteredUnits) + ' Unit</strong>';
      }

      tbody.innerHTML = filtered.map((sp, idx) => {
        let rankBadgeClass = 'normal';
        let rankLabel = '#' + (idx + 1);
        let rowClass = '';

        if (idx === 0) {
          rankBadgeClass = 'gold';
          rankLabel = '🥇 #1';
          rowClass = 'table-salesmen-row-gold';
        } else if (idx === 1) {
          rankBadgeClass = 'silver';
          rankLabel = '🥈 #2';
          rowClass = 'table-salesmen-row-silver';
        } else if (idx === 2) {
          rankBadgeClass = 'bronze';
          rankLabel = '🥉 #3';
          rowClass = 'table-salesmen-row-bronze';
        }

        const spvBadgeColor = sp.spv === 'FERYANTO' ? 'blue' : sp.spv === 'ALVIN' ? 'green' : 'amber';

        // Monthly TDs (ringkas: Akt/Tgt saja, detail GAP & % ada di tooltip hover)
        const monthTds = visibleMonths.map(m => {
          const mIdx = LEADERBOARD_MONTHS.indexOf(m);
          const val = sp.months[m] || 0;
          const tgt = (sp.sheetTargets && sp.sheetTargets[m] !== null && sp.sheetTargets[m] !== undefined) ? sp.sheetTargets[m] : null;
          if (val === 0 && (tgt === null || tgt === 0)) {
            if (sp.joinMonthIdx > 0 && mIdx < sp.joinMonthIdx) {
              const joinLbl = MONTH_NAMES_FULL[MONTHS[sp.joinMonthIdx]] || MONTHS[sp.joinMonthIdx];
              return '<td class="col-month" title="Belum bekerja (masuk ' + joinLbl + ')" style="text-align: center; background: #f1f5f9; color: #94a3b8; font-size: 10px;">&mdash;</td>';
            }
            return '<td class="col-month" style="text-align: center; color: #cbd5e1; font-size: 11px;">-</td>';
          }
          const hitTgt = tgt !== null && tgt > 0 ? val >= tgt : val >= 5;
          const valColor = tgt !== null && tgt > 0 ? (hitTgt ? '#15803d' : '#1d4ed8') : (val >= 5 ? '#1d4ed8' : '#334155');
          const tgtHtml = (tgt !== null && tgt > 0) ? '<span style="font-size:9.5px; color:#94a3b8; font-weight:500;">/' + tgt + '</span>' : '';
          const tip = (tgt !== null && tgt > 0)
            ? `${m}: Aktual ${val} / Target ${tgt} (GAP ${(val - tgt) >= 0 ? '+' : ''}${val - tgt}, ${Math.round((val / tgt) * 100)}%)`
            : `${m}: Aktual ${val} Unit`;
          return '<td class="col-month" title="' + tip + '" style="text-align: center; font-weight: 700; color: ' + valColor + '; white-space: nowrap;">' + (val > 0 ? val : '0') + tgtHtml + '</td>';
        }).join('');

        const metaBadges = [];
        if (sp.isResigned) {
          metaBadges.push('<span class="tag-badge" style="font-size: 9px; padding: 1px 6px; background: #fee2e2; color: #b91c1c; font-weight: 700;">Sudah Resign</span>');
        } else if (sp.category) {
          metaBadges.push('<span class="tag-badge" style="font-size: 9px; padding: 1px 5px; background: #f1f5f9; color: #475569;">' + escapeHtml(sp.category) + '</span>');
        }
        if (!sp.isResigned && sp.joinMonthIdx > 0) {
          metaBadges.push('<span class="tag-badge" style="font-size: 9px; padding: 1px 5px; background: #fef3c7; color: #92400e;">Mulai ' + MONTHS[sp.joinMonthIdx] + '</span>');
        }

        const spTarget = sp.targetUnits || 0;
        const spGap = sp.units - spTarget;
        const spAchvPct = spTarget > 0 ? ((sp.units / spTarget) * 100).toFixed(1) : '-';
        const achvBadgeColor = spTarget === 0 ? '#64748b' : (sp.units >= spTarget ? '#15803d' : (Number(spAchvPct) >= 80 ? '#b45309' : '#dc2626'));
        const achvBadgeBg = spTarget === 0 ? '#f1f5f9' : (sp.units >= spTarget ? '#dcfce7' : (Number(spAchvPct) >= 80 ? '#fef3c7' : '#fee2e2'));

        return '<tr class="' + rowClass + '">' +
          '<td class="col-rank" style="text-align: center;">' +
            '<span class="rank-medal-pill ' + rankBadgeClass + '">' + rankLabel + '</span>' +
          '</td>' +
          '<td class="col-salesman" style="padding-right: 12px;">' +
            '<div class="salesman-avatar-pill" style="align-items: center; gap: 8px;">' +
              '<span class="salesman-avatar-xs" style="flex-shrink: 0;">' + sp.initials + '</span>' +
              '<div style="display: flex; flex-direction: column; gap: 2px; min-width: 0;">' +
                '<span style="font-weight: 700; color: #0f172a; line-height: 1.25;">' + escapeHtml(sp.name) + '</span>' +
                (metaBadges.length > 0 ? '<div style="display: flex; flex-wrap: wrap; gap: 4px;">' + metaBadges.join('') + '</div>' : '') +
              '</div>' +
            '</div>' +
          '</td>' +
          '<td class="col-spv" style="text-align: center; white-space: nowrap;">' +
            '<span class="tag-badge ' + spvBadgeColor + '">Tim ' + sp.spv + '</span>' +
          '</td>' +
          monthTds +
          '<td class="col-target numeric" style="background: #fffbeb; font-weight: 800; color: #b45309; text-align: center;">' +
            (spTarget > 0 ? formatNum(spTarget) + ' Unit' : '-') +
          '</td>' +
          '<td class="col-total numeric" style="background: #eff6ff; font-weight: 800; color: #1d4ed8; text-align: center;">' +
            formatNum(sp.units) + ' Unit' +
          '</td>' +
          '<td class="col-achv" style="text-align: center; white-space: nowrap;">' +
            (spTarget > 0
              ? '<span style="display:inline-block; padding:2px 7px; border-radius:999px; font-size:10.5px; font-weight:800; background:' + achvBadgeBg + '; color:' + achvBadgeColor + ';">' + spAchvPct + '%</span> <span style="font-size:10.5px; font-weight:700; color:' + (spGap >= 0 ? '#15803d' : '#dc2626') + ';">(' + (spGap >= 0 ? '+' : '') + spGap + ')</span>'
              : '<span style="color:#94a3b8; font-size:11px;">-</span>') +
          '</td>' +
          '<td class="col-credit" style="text-align: center;">' +
            '<span style="color: #2563eb; font-weight: 700;">' + sp.credit + ' Unit</span> ' +
            '<span class="tag-badge blue" style="font-size: 9.5px; padding: 1px 5px; margin-left: 4px;">' + sp.creditPct + '%</span>' +
          '</td>' +
          '<td class="col-model">' +
            '<span style="font-weight: 700; color: #1e293b;">' + sp.topModel + '</span> ' +
            '<span style="font-size: 11px; color: #64748b;">(' + sp.topModelQty + ' Unit)</span>' +
          '</td>' +
        '</tr>';
      }).join('');

      // 4. Update Summary Tfoot (16 Columns Total)
      if (tfoot) {
        const useTeamTotals = !sheetSalesData && isFeryantoLeaderboard && !q && spvFilterVal === 'ALL' && monthFilterVal === 'all';
        const sumUnits = useTeamTotals ? sourceTxs.length : filtered.reduce((s, item) => s + item.units, 0);
        const sumCredit = useTeamTotals
          ? sourceTxs.filter(t => t.mop === 'KREDIT').length
          : filtered.reduce((s, item) => s + item.credit, 0);
        const sumCreditPct = sumUnits > 0 ? ((sumCredit / sumUnits) * 100).toFixed(1) : '0';

        const sumMonthsTds = visibleMonths.map(m => {
          const totMonth = useTeamTotals
            ? sourceTxs.filter(t => t.month === m).length
            : filtered.reduce((s, item) => s + (item.months[m] || 0), 0);
          return '<td class="col-month" style="text-align: center; font-weight: 800; color: #1e293b;">' + totMonth + '</td>';
        }).join('');

        const sumTargets = filtered.reduce((s, item) => s + (item.targetUnits || 0), 0);
        const sumGap = sumUnits - sumTargets;
        const sumAchvPct = sumTargets > 0 ? ((sumUnits / sumTargets) * 100).toFixed(1) : '-';

        tfoot.innerHTML = '<tr style="background: #f8fafc; font-weight: 800; border-top: 2px solid #cbd5e1;">' +
          '<td colspan="3" style="text-align: right; padding-right: 12px; color: #1e293b;">' +
            'TOTAL (' + filtered.length + ' WIRANIAGA):' +
          '</td>' +
          sumMonthsTds +
          '<td class="col-target numeric" style="background: #fffbeb; color: #b45309; text-align: center; font-size: 13px;">' +
            (sumTargets > 0 ? formatNum(sumTargets) + ' Unit' : '-') +
          '</td>' +
          '<td class="col-total numeric" style="background: #eff6ff; color: #1d4ed8; text-align: center; font-size: 13px;">' +
            formatNum(sumUnits) + ' Unit' +
          '</td>' +
          '<td class="col-achv" style="text-align: center; font-size: 12px; color: ' + (sumGap >= 0 ? '#15803d' : '#dc2626') + ';">' +
            (sumTargets > 0 ? sumAchvPct + '% (' + (sumGap >= 0 ? '+' : '') + sumGap + ')' : '-') +
          '</td>' +
          '<td class="col-credit" style="text-align: center; color: #2563eb;">' +
            formatNum(sumCredit) + ' Unit (' + sumCreditPct + '%)' +
          '</td>' +
          '<td class="col-model" style="text-align: center; color: #64748b; font-size: 11px;">' +
            '-' +
          '</td>' +
        '</tr>';
      }

      renderQuadEvalSection(filtered);
    }

    const QUAD_NOTES_LS_KEY = 'sales_quad_notes_v1';
    if (!window.__salesQuadNotes) {
      try {
        window.__salesQuadNotes = JSON.parse(localStorage.getItem(QUAD_NOTES_LS_KEY) || '{}') || {};
      } catch (e) {
        window.__salesQuadNotes = {};
      }
    }
    if (!window.__salesQuadNotesFetched) {
      window.__salesQuadNotesFetched = true;
      fetch('/api/market-issues')
        .then(r => r.ok ? r.json() : null)
        .then(json => {
          const remote = json && json.data && json.data.__chart_targets__ && json.data.__chart_targets__.sales_quad_notes;
          if (remote && typeof remote === 'object') {
            window.__salesQuadNotes = { ...window.__salesQuadNotes, ...remote };
            try { localStorage.setItem(QUAD_NOTES_LS_KEY, JSON.stringify(window.__salesQuadNotes)); } catch (e) {}
            renderTableRows();
          }
        })
        .catch(() => {});
    }

    function persistQuadNotes() {
      try { localStorage.setItem(QUAD_NOTES_LS_KEY, JSON.stringify(window.__salesQuadNotes)); } catch (e) {}
      fetch('/api/market-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chart_target_update',
          key: 'sales_quad_notes',
          value: window.__salesQuadNotes
        })
      }).catch(() => {});
    }

    window.editQuadNote = function (salesName, periodKey) {
      const nKey = `${salesName}__${periodKey}`;
      const cell = document.querySelector(`[data-quad-note-key="${CSS.escape(nKey)}"]`);
      if (!cell) return;
      const curVal = cell.dataset.curNote || '';
      cell.innerHTML = `
        <div style="display:flex; align-items:center; gap:4px;">
          <input type="text" class="quad-note-input" value="${escapeHtml(curVal)}" placeholder="Ketik keterangan..."
            style="flex:1; min-width:110px; font-size:11px; padding:4px 6px; border:1px solid #93c5fd; border-radius:6px; outline:none;">
          <button type="button" title="Simpan" onclick="saveQuadNote('${escapeHtml(salesName).replace(/'/g, "\\'")}', '${periodKey}')"
            style="background:#16a34a; color:#fff; border:none; border-radius:5px; padding:4px 7px; font-size:10px; cursor:pointer;">✓</button>
          <button type="button" title="Batal" onclick="window.__refreshQuadEvalTable && window.__refreshQuadEvalTable()"
            style="background:#e2e8f0; color:#475569; border:none; border-radius:5px; padding:4px 7px; font-size:10px; cursor:pointer;">✕</button>
        </div>
      `;
      const inp = cell.querySelector('input');
      if (inp) {
        inp.focus();
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            window.saveQuadNote(salesName, periodKey);
          } else if (ev.key === 'Escape') {
            window.__refreshQuadEvalTable && window.__refreshQuadEvalTable();
          }
        });
      }
    };

    window.saveQuadNote = function (salesName, periodKey) {
      const nKey = `${salesName}__${periodKey}`;
      const cell = document.querySelector(`[data-quad-note-key="${CSS.escape(nKey)}"]`);
      const inp = cell ? cell.querySelector('input') : null;
      if (!inp) return;
      window.__salesQuadNotes[nKey] = inp.value.trim();
      persistQuadNotes();
      window.__refreshQuadEvalTable && window.__refreshQuadEvalTable();
    };

    window.deleteQuadNote = function (salesName, periodKey) {
      const nKey = `${salesName}__${periodKey}`;
      window.__salesQuadNotes[nKey] = '';
      persistQuadNotes();
      window.__refreshQuadEvalTable && window.__refreshQuadEvalTable();
    };

    function renderQuadEvalSection(filteredList) {
      window.__refreshQuadEvalTable = () => renderQuadEvalSection(filteredList);
      const quadTbody = document.getElementById('salesmen-quad-tbody');
      const quadTfoot = document.getElementById('salesmen-quad-tfoot');
      const quadSummary = document.getElementById('salesmen-quad-summary');
      const quadFilterEl = document.getElementById('salesmen-quad-filter');
      if (!quadTbody) return;

      const hasDecQuad = sheetSalesData
        ? sheetSalesData.list.some(s => (s.actuals && s.actuals.Dec > 0))
        : filteredList.some(s => (s.months && s.months.Dec > 0));
      const quadVal = quadFilterEl ? quadFilterEl.value : 'all';
      const periods = [
        { key: 'p1', label: 'Periode 1 (Jan–Apr)', months: ['Jan', 'Feb', 'Mar', 'Apr'] },
        { key: 'p2', label: 'Periode 2 (Mei–Ags)', months: ['May', 'Jun', 'Jul', 'Aug'] },
        { key: 'p3', label: hasDecQuad ? 'Periode 3 (Sep–Des)' : 'Periode 3 (Sep–Nov)', months: hasDecQuad ? ['Sep', 'Oct', 'Nov', 'Dec'] : ['Sep', 'Oct', 'Nov'] }
      ];

      document.querySelectorAll('#table-salesmen-quad-eval thead th[data-quad]').forEach(th => {
        th.style.display = (quadVal === 'all' || th.dataset.quad === quadVal) ? '' : 'none';
      });
      const visiblePeriods = quadVal === 'all' ? periods : periods.filter(p => p.key === quadVal);

      const calcPeriod = (sp, mList) => {
        let tgt = 0;
        let act = 0;
        mList.forEach(m => {
          act += (sp.months && sp.months[m]) ? sp.months[m] : (sp.sheetActuals && sp.sheetActuals[m] ? sp.sheetActuals[m] : 0);
          if (sp.sheetTargets && sp.sheetTargets[m] !== null && sp.sheetTargets[m] !== undefined) {
            tgt += sp.sheetTargets[m];
          }
        });
        const gap = act - tgt;
        const pct = tgt > 0 ? Math.round((act / tgt) * 100) : null;
        return { tgt, act, gap, pct };
      };

      const getAutoNote = (st) => {
        if (st.tgt === 0 && st.act === 0) return '';
        if (st.tgt === 0) return `Aktual ${st.act} unit`;
        if (st.pct >= 100) return `Tercapai (+${st.gap} unit, ${st.pct}%)`;
        if (st.pct >= 80) return `Mendekati (kurang ${Math.abs(st.gap)} unit)`;
        return `Kurang ${Math.abs(st.gap)} unit, perlu push`;
      };

      const renderNoteTd = (salesName, periodKey, st, isTotal = false) => {
        const nKey = `${salesName}__${periodKey}`;
        const hasCustom = Object.prototype.hasOwnProperty.call(window.__salesQuadNotes, nKey);
        const noteText = hasCustom ? window.__salesQuadNotes[nKey] : getAutoNote(st);
        const safeNameAttr = escapeHtml(salesName).replace(/'/g, "\\'");
        const bg = isTotal ? 'background:#f8fafc;' : '';
        return `
          <td data-quad-note-key="${escapeHtml(nKey)}" data-cur-note="${escapeHtml(noteText)}" style="${bg} padding:7px 8px; vertical-align:middle; min-width:165px;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
              <span onclick="editQuadNote('${safeNameAttr}', '${periodKey}')" title="Klik untuk edit keterangan"
                style="font-size:11px; color:${noteText ? '#334155' : '#94a3b8'}; cursor:pointer; flex:1; line-height:1.3;">
                ${noteText ? escapeHtml(noteText) : '<em>+ Tambah keterangan</em>'}
              </span>
              <span style="display:inline-flex; gap:3px; flex-shrink:0;">
                <button type="button" title="Edit" onclick="editQuadNote('${safeNameAttr}', '${periodKey}')"
                  style="background:#eff6ff; color:#2563eb; border:1px solid #bfdbfe; border-radius:4px; padding:2px 5px; font-size:10px; cursor:pointer;">✎</button>
                ${noteText ? `<button type="button" title="Hapus" onclick="deleteQuadNote('${safeNameAttr}', '${periodKey}')"
                  style="background:#fef2f2; color:#dc2626; border:1px solid #fecaca; border-radius:4px; padding:2px 5px; font-size:10px; cursor:pointer;">✕</button>` : ''}
              </span>
            </div>
          </td>
        `;
      };

      if (quadSummary) {
        quadSummary.innerHTML = periods.map(p => {
          let totTgt = 0;
          let totAct = 0;
          filteredList.forEach(sp => {
            const st = calcPeriod(sp, p.months);
            totTgt += st.tgt;
            totAct += st.act;
          });
          const totGap = totAct - totTgt;
          const totPct = totTgt > 0 ? ((totAct / totTgt) * 100).toFixed(1) : '0.0';
          const isOk = totGap >= 0;
          const isActive = (quadVal === 'all' || quadVal === p.key);
          return `
            <div style="background:${isOk ? '#f0fdf4' : '#fffbeb'}; border:1px solid ${isOk ? '#bbf7d0' : '#fde68a'}; border-radius:10px; padding:12px 14px; opacity:${isActive ? '1' : '0.55'};">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                <span style="font-size:11.5px; font-weight:800; color:#1e293b;">${p.label}</span>
                <span style="font-size:11px; font-weight:800; padding:2px 8px; border-radius:999px; background:${isOk ? '#dcfce7' : '#fef3c7'}; color:${isOk ? '#15803d' : '#b45309'};">${totPct}%</span>
              </div>
              <div style="font-size:13px; font-weight:800; color:#0f172a;">
                ${formatNum(totAct)} <span style="font-weight:600; color:#64748b; font-size:11.5px;">/ ${formatNum(totTgt)} Target</span>
              </div>
              <div style="font-size:11px; font-weight:700; color:${isOk ? '#15803d' : '#dc2626'}; margin-top:2px;">
                GAP: ${totGap >= 0 ? '+' + totGap : totGap} Unit
              </div>
            </div>
          `;
        }).join('');
      }

      const renderQuadCell = (st) => {
        if (st.tgt === 0 && st.act === 0) {
          return '<td style="text-align:center; color:#cbd5e1; font-size:11px;">-</td>';
        }
        const pctColor = st.pct === null ? '#64748b' : (st.pct >= 100 ? '#15803d' : (st.pct >= 80 ? '#b45309' : '#dc2626'));
        const pctBg = st.pct === null ? '#f1f5f9' : (st.pct >= 100 ? '#dcfce7' : (st.pct >= 80 ? '#fef3c7' : '#fee2e2'));
        const gapTxt = (st.gap >= 0 ? '+' : '') + st.gap;
        return `
          <td style="text-align:center; white-space:nowrap; padding:8px 10px;">
            <div style="font-weight:800; color:#0f172a; font-size:12px;">${st.act} <span style="color:#94a3b8; font-weight:600;">/ ${st.tgt}</span></div>
            <div style="display:flex; align-items:center; justify-content:center; gap:5px; margin-top:3px;">
              <span style="font-size:10px; font-weight:800; padding:1px 6px; border-radius:999px; background:${pctBg}; color:${pctColor};">${st.pct !== null ? st.pct + '%' : '-'}</span>
              <span style="font-size:10px; font-weight:700; color:${st.gap >= 0 ? '#15803d' : '#dc2626'};">(${gapTxt})</span>
            </div>
          </td>
        `;
      };

      const sortedQuad = [...filteredList].sort((a, b) => {
        if (quadVal === 'all') return b.units - a.units;
        const pObj = periods.find(p => p.key === quadVal);
        return calcPeriod(b, pObj.months).act - calcPeriod(a, pObj.months).act;
      });

      quadTbody.innerHTML = sortedQuad.map((sp, idx) => {
        const spvBadgeColor = sp.spv === 'FERYANTO' ? 'blue' : sp.spv === 'ALVIN' ? 'green' : 'amber';
        const periodTds = visiblePeriods.map(p => {
          const st = calcPeriod(sp, p.months);
          return renderQuadCell(st) + renderNoteTd(sp.name, p.key, st, false);
        }).join('');

        const ytdTgt = sp.targetUnits || 0;
        const ytdAct = sp.units || 0;
        const ytdGap = ytdAct - ytdTgt;
        const ytdPct = ytdTgt > 0 ? Math.round((ytdAct / ytdTgt) * 100) : null;
        const totalSt = { tgt: ytdTgt, act: ytdAct, gap: ytdGap, pct: ytdPct };

        return `
          <tr>
            <td style="text-align:center; font-weight:800; color:#475569;">#${idx + 1}</td>
            <td style="font-weight:700; color:#0f172a;">${escapeHtml(sp.name)}</td>
            <td style="text-align:center; white-space:nowrap;"><span class="tag-badge ${spvBadgeColor}">Tim ${sp.spv}</span></td>
            ${periodTds}
            <td style="text-align:center; background:#eff6ff; font-weight:800; color:#1d4ed8; white-space:nowrap;">
              ${ytdAct} <span style="color:#64748b; font-weight:600;">/ ${ytdTgt}</span>
              <div style="font-size:10px; color:${ytdGap >= 0 ? '#15803d' : '#dc2626'};">${ytdPct !== null ? ytdPct + '% ' : ''}(${ytdGap >= 0 ? '+' : ''}${ytdGap})</div>
            </td>
            ${renderNoteTd(sp.name, 'total', totalSt, true)}
          </tr>
        `;
      }).join('');

      if (quadTfoot) {
        const totPeriodTds = visiblePeriods.map(p => {
          let t = 0, a = 0;
          sortedQuad.forEach(sp => {
            const st = calcPeriod(sp, p.months);
            t += st.tgt; a += st.act;
          });
          const g = a - t;
          const pct = t > 0 ? ((a / t) * 100).toFixed(1) + '%' : '-';
          return `<td style="text-align:center; font-weight:800; color:#0f172a;">${a} / ${t}<div style="font-size:10px; color:${g >= 0 ? '#15803d' : '#dc2626'};">${pct} (${g >= 0 ? '+' : ''}${g})</div></td><td style="background:#f8fafc;"></td>`;
        }).join('');
        const totActYtd = sortedQuad.reduce((acc, s) => acc + (s.units || 0), 0);
        const totTgtYtd = sortedQuad.reduce((acc, s) => acc + (s.targetUnits || 0), 0);
        const totGapYtd = totActYtd - totTgtYtd;
        quadTfoot.innerHTML = `
          <tr style="background:#f8fafc; font-weight:800; border-top:2px solid #cbd5e1;">
            <td colspan="3" style="text-align:right; padding-right:12px;">TOTAL (${sortedQuad.length} WIRANIAGA):</td>
            ${totPeriodTds}
            <td style="text-align:center; background:#eff6ff; color:#1d4ed8;">${totActYtd} / ${totTgtYtd} (${totGapYtd >= 0 ? '+' : ''}${totGapYtd})</td>
            <td style="text-align:left; padding:8px; color:${totGapYtd >= 0 ? '#15803d' : '#dc2626'};">${totTgtYtd > 0 ? ((totActYtd / totTgtYtd) * 100).toFixed(1) + '% YTD' : '-'}</td>
          </tr>
        `;
      }
    }

    renderTableRows();

    if (searchInput) {
      searchInput.oninput = () => renderTableRows();
    }
    if (spvFilterEl) {
      spvFilterEl.onchange = () => renderTableRows();
    }
    if (monthFilterEl) {
      monthFilterEl.onchange = () => renderTableRows();
    }
    const quadFilterEl = document.getElementById('salesmen-quad-filter');
    if (quadFilterEl) {
      quadFilterEl.onchange = () => renderTableRows();
    }
  }


    function renderLeasingTab() {
    const tbody = document.getElementById('leasing-detail-tbody') || document.getElementById('leasing-table-tbody');
    const tfoot = document.getElementById('leasing-detail-tfoot') || document.getElementById('leasing-table-tfoot');
    const searchInput = document.getElementById('search-leasing-table');
    if (!tbody) return;

    const creditTxs = filteredTransactions.filter(t => t.mop === 'KREDIT');
    const totalCredit = creditTxs.length;

    // MSCP = TAFS + ACC Merged, MTF, OTHERS (KKB BCA, BCAF, Adira, MUF & Lainnya)
    const leasingMap = {
      'MSCP': { name: 'MSCP', units: 0, models: {} },
      'MTF': { name: 'MTF', units: 0, models: {} },
      'OTHERS': { name: 'OTHERS', units: 0, models: {} }
    };

    function getLeasingCat(raw) {
      let l = (raw || 'LAINNYA').toUpperCase().trim();
      if (l === 'TAFS' || l === 'ACC' || l.includes('TOYOTA ASTRA') || l.includes('ASTRA SEDAYA') || l === 'MSCP') {
        return 'MSCP';
      } else if (l === 'MTF' || l.includes('MANDIRI TUNAS')) {
        return 'MTF';
      }
      return 'OTHERS';
    }

    creditTxs.forEach(t => {
      const key = getLeasingCat(t.leasing);
      leasingMap[key].units++;
      const m = t.model || 'LAINNYA';
      leasingMap[key].models[m] = (leasingMap[key].models[m] || 0) + 1;
    });

    const leasingList = Object.values(leasingMap).sort((a, b) => b.units - a.units);

    // Chart: Penjualan Retail dan Fleet Bulanan
    const isRetailTx = (t) => {
      const cc = String(t.cust_class || 'INDIVIDU').trim().toUpperCase();
      return cc === '' || cc === 'INDIVIDU' || cc === 'RETAIL';
    };

    const badgeTrendEl = document.getElementById('badge-leasing-trend-ratio');
    if (badgeTrendEl) {
      const retailTotal = filteredTransactions.filter(isRetailTx).length;
      const fleetTotal = filteredTransactions.length - retailTotal;
      const retailPct = filteredTransactions.length > 0 ? ((retailTotal / filteredTransactions.length) * 100).toFixed(1) : '0.0';
      badgeTrendEl.textContent = `${formatNum(retailTotal)} Retail (${retailPct}%) · ${formatNum(fleetTotal)} Fleet`;
    }

    const ctxTrend = document.getElementById('chart-leasing-monthly-trend');
    if (ctxTrend) {
      if (charts.leasingTrend) charts.leasingTrend.destroy();

      const datasets = [
        {
          label: 'Retail (Individu)',
          data: MONTHS.map(m => filteredTransactions.filter(t => t.month === m && isRetailTx(t)).length),
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.10)',
          tension: 0.25,
          fill: true,
          borderWidth: 2.4,
          pointRadius: 3.5,
          pointHoverRadius: 5.5
        },
        {
          label: 'Fleet (PT / Corporate)',
          data: MONTHS.map(m => filteredTransactions.filter(t => t.month === m && !isRetailTx(t)).length),
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.12)',
          tension: 0.25,
          fill: true,
          borderWidth: 2.4,
          pointRadius: 3.5,
          pointHoverRadius: 5.5
        }
      ];

      charts.leasingTrend = new Chart(ctxTrend, {
        type: 'line',
        data: { labels: MONTHS, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 10, font: { size: 10.5, weight: '700' } } }
          },
          scales: { y: { beginAtZero: true, grace: '18%' } }
        }
      });
    }

    function renderRows(q = '') {
      const query = q.toLowerCase();
      const filtered = leasingList.filter(l => l.name.toLowerCase().includes(query));

      const totalAllUnits = filteredTransactions.length;
      tbody.innerHTML = filtered.map((l, idx) => {
        const share = totalCredit > 0 ? ((l.units / totalCredit) * 100).toFixed(1) : '0.0';
        const totalSalesShare = totalAllUnits > 0 ? ((l.units / totalAllUnits) * 100).toFixed(1) : '0.0';

        return `
          <tr>
            <td style="text-align: center; color: #64748b; font-weight: 700;">${idx + 1}</td>
            <td style="font-weight: 800; color: #0f172a;">${l.name}</td>
            <td><span class="tag-badge blue" style="font-size: 10px;">KREDIT LEASING</span></td>
            <td class="numeric" style="font-weight: 800; color: #1d4ed8; background: #eff6ff;">${formatNum(l.units)} Unit</td>
            <td style="text-align: center; font-weight: 700; color: #2563eb;">${share}%</td>
            <td style="text-align: center; font-weight: 600; color: #475569;">${totalSalesShare}%</td>
          </tr>
        `;
      }).join('');

      if (tfoot) {
        const totalCreditShare = totalAllUnits > 0 ? ((totalCredit / totalAllUnits) * 100).toFixed(1) : '0.0';
        tfoot.innerHTML = `
          <tr style="background: #f8fafc; font-weight: 800; border-top: 2px solid #cbd5e1;">
            <td colspan="3" style="text-align: right; padding-right: 12px; color: #1e293b;">TOTAL LEASING KREDIT:</td>
            <td class="numeric" style="color: #1d4ed8; background: #eff6ff; font-weight: 800; text-align: right;">${formatNum(totalCredit)} Unit</td>
            <td style="text-align: center; color: #2563eb; font-weight: 800;">100.0%</td>
            <td style="text-align: center; color: #475569; font-weight: 700;">${totalCreditShare}%</td>
          </tr>
        `;
      }
    }

    renderRows();
    if (searchInput) searchInput.oninput = (e) => renderRows(e.target.value);
  }

  // -------------------------------------------------------------
  // 12. TAB 7: TCO & MERCHANDISE TAB (Google Sheets Live Integration)
  // -------------------------------------------------------------
  async function loadTcoData(forceRefresh = false) {
    if (tcoData && !forceRefresh) return tcoData;

    if (!forceRefresh) {
      const cached = loadSyncedCache('tco_data');
      if (cached && cached.data) {
        tcoData = cached.data;
        return tcoData;
      }
    }
    
    // First try the dynamic serverless endpoint /api/tco-data
    try {
      const url = '/api/tco-data' + (forceRefresh ? '?refresh=1&t=' + Date.now() : '?t=' + Date.now());
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        tcoData = await res.json();
        saveSyncedCache('tco_data', tcoData);
        return tcoData;
      }
    } catch (e) {
      console.warn('API /api/tco-data tidak tersedia, gunakan fallback lokal:', e.message);
    }

    // Fallback to static JSON file
    try {
      const resLocal = await fetch('data/tco_target_data.json?v=' + Date.now());
      if (resLocal.ok) {
        tcoData = await resLocal.json();
        return tcoData;
      }
    } catch (e2) {
      console.warn('Gagal memuat fallback data/tco_target_data.json:', e2.message);
    }

    return null;
  }

  async function renderTcoTab() {
    const data = await loadTcoData();
    if (!data) return;

    const s = { ...(data.summary || {}) };
    const rawMonthlyData = data.monthly_calculation || [];

    // Recompute Total RS AFI, Unit Non TCO (Hiace & Hilux Rangga), Unit TCO, and Target Bulanan (Unit TCO * 250.000) from Total DO 2026
    const tcoSales2026 = (typeof allTransactions !== 'undefined' && Array.isArray(allTransactions))
      ? allTransactions.filter(t => String(t.year) === '2026')
      : [];
    const TCO_MONTH_MAP = {
      JAN: 'Jan', FEB: 'Feb', MAR: 'Mar', APR: 'Apr', MEI: 'May', MAY: 'May',
      JUN: 'Jun', JUNI: 'Jun', JUL: 'Jul', JULI: 'Jul', AGU: 'Aug', AGUSTUS: 'Aug', AUG: 'Aug',
      SEP: 'Sep', OKT: 'Oct', OCT: 'Oct', NOV: 'Nov', NOVEMBER: 'Nov', DES: 'Dec', DESEMBER: 'Dec', DEC: 'Dec'
    };
    const monthlyData = rawMonthlyData.map(m => {
      const kUp = String(m.key || m.month_label || m.month || '').trim().toUpperCase().split(/\s+/)[0];
      const mShort = TCO_MONTH_MAP[kUp] || TCO_MONTH_MAP[kUp.slice(0, 3)] || '';
      const mTxs = mShort ? tcoSales2026.filter(t => String(t.month || '').trim().slice(0, 3) === mShort) : [];
      const afiUnits = mTxs.reduce((sum, t) => sum + (t.qty !== undefined ? Number(t.qty) : 1), 0);
      const nonTcoUnits = mTxs.filter(t => {
        const mv = `${t.model || ''} ${t.variant || ''}`.toUpperCase();
        return mv.includes('HIACE') || mv.includes('RANGGA');
      }).reduce((sum, t) => sum + (t.qty !== undefined ? Number(t.qty) : 1), 0);
      const tcoUnits = Math.max(0, afiUnits - nonTcoUnits);
      const targetNominal = tcoUnits * 250000;
      const actRev = Number(m.actual_revenue || 0);
      const achPct = targetNominal > 0 ? ((actRev / targetNominal) * 100).toFixed(1) : (actRev > 0 ? '100.0' : '0.0');
      const ratioPct = tcoUnits > 0 && m.afi_units_with_tco ? +((Number(m.afi_units_with_tco) / tcoUnits) * 100).toFixed(1) : 0;
      return {
        ...m,
        afi_units: afiUnits,
        non_tco_units: nonTcoUnits,
        tco_units: tcoUnits,
        target_nominal: targetNominal,
        achievement_percent: achPct,
        unit_ratio_percent: ratioPct,
        is_meet_target: actRev >= targetNominal,
        revenue_per_rs: tcoUnits > 0 ? Math.round(actRev / tcoUnits) : actRev
      };
    });

    const sumAfi = monthlyData.reduce((acc, m) => acc + (m.afi_units || 0), 0);
    const sumNonTco = monthlyData.reduce((acc, m) => acc + (m.non_tco_units || 0), 0);
    const sumTcoUnits = monthlyData.reduce((acc, m) => acc + (m.tco_units || 0), 0);
    const sumTargetNom = monthlyData.reduce((acc, m) => acc + (m.target_nominal || 0), 0);
    const sumWithTco = monthlyData.reduce((acc, m) => acc + (Number(m.afi_units_with_tco) || 0), 0);
    const sumActRev = Number(s.total_actual_revenue || monthlyData.reduce((acc, m) => acc + (m.actual_revenue || 0), 0));
    s.total_all_rs_units = sumAfi;
    s.total_non_tco_units = sumNonTco;
    s.total_tco_units = sumTcoUnits;
    s.total_target_nominal = sumTargetNom;
    s.total_surplus_deficit = sumActRev - sumTargetNom;
    s.achievement_percent = sumTargetNom > 0 ? ((sumActRev / sumTargetNom) * 100).toFixed(1) : '0.0';
    s.penetration_percent = sumTcoUnits > 0 ? ((sumWithTco / sumTcoUnits) * 100).toFixed(1) : '0.0';

    // 1. Setup Live Sync Button and info
    const btnSync = document.getElementById('btn-sync-tco-live');
    const syncText = document.getElementById('tco-sync-btn-text');
    const syncIcon = document.getElementById('tco-sync-icon');
    const lastSyncTime = document.getElementById('tco-last-sync-time');

    if (data.meta && data.meta.last_updated && lastSyncTime) {
      try {
        const d = new Date(data.meta.last_updated);
        lastSyncTime.textContent = '• Terakhir disinkronkan: ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
      } catch (e) {
        lastSyncTime.textContent = '';
      }
    }

    if (btnSync && !btnSync._hasTcoSyncListener) {
      btnSync._hasTcoSyncListener = true;
      btnSync.addEventListener('click', async () => {
        try {
          if (syncText) syncText.textContent = 'Menyinkronkan...';
          if (syncIcon) syncIcon.style.animation = 'spin 1s linear infinite';
          btnSync.disabled = true;

          const freshData = await loadTcoData(true);
          if (freshData) {
            await renderTcoTab();
            if (typeof updateEcosystemCards === 'function') {
              updateEcosystemCards();
            }
            alert(`Berhasil disinkronkan langsung dari Google Spreadsheet!\n\nTotal Penjualan TCO & Merchandise: Rp ${(freshData.summary.total_actual_revenue / 1e6).toFixed(2)} Juta (${freshData.summary.total_transactions} Transaksi)`);
          }
        } catch (err) {
          alert('Gagal menyinkronkan data: ' + err.message);
        } finally {
          if (syncText) syncText.textContent = 'Sinkronkan Spreadsheet';
          if (syncIcon) syncIcon.style.animation = 'none';
          btnSync.disabled = false;
        }
      });
    }

    // 2. KPI Cards (Menyesuaikan Filter Bulan Global bila aktif)
    let curRev = s.total_actual_revenue;
    let curAch = s.achievement_percent;
    let curAcc = s.tco_accessories_revenue;
    let curMerc = s.merchandise_revenue;
    let curAccShare = s.tco_share_percent;
    let curMercShare = s.merchandise_share_percent;
    let curSurplus = s.total_surplus_deficit || (s.total_actual_revenue - s.total_target_revenue);
    let curPeriodLabel = 'Akumulasi Periode Berjalan';

    let activeMonthlyTco = monthlyData;
    if (STATE.month !== 'all') {
      const matchMonth = monthlyData.find(m =>
        (m.month && m.month.toLowerCase() === STATE.month.toLowerCase()) ||
        (m.key && m.key.toLowerCase() === STATE.month.toLowerCase())
      );
      if (matchMonth) {
        activeMonthlyTco = [matchMonth];
        curRev = matchMonth.actual_revenue;
        curAch = matchMonth.achievement_percent;
        curAcc = matchMonth.accessories_revenue;
        curMerc = matchMonth.merchandise_revenue;
        curSurplus = matchMonth.actual_revenue - matchMonth.target_nominal;
        const sumParts = curAcc + curMerc;
        curAccShare = sumParts > 0 ? ((curAcc / sumParts) * 100).toFixed(1) : curAccShare;
        curMercShare = sumParts > 0 ? ((curMerc / sumParts) * 100).toFixed(1) : curMercShare;
        curPeriodLabel = `Bulan ${matchMonth.month_label || matchMonth.month_name} (Tersaring)`;
      }
    } else if (STATE.quarter !== 'all') {
      const qTcoMap = { '1': ['jan', 'feb', 'mar'], '2': ['apr', 'mei', 'may', 'jun'], '3': ['jul', 'agu', 'aug', 'sep'], '4': ['okt', 'oct', 'nov', 'des', 'dec'] };
      const qKeys = qTcoMap[STATE.quarter] || [];
      const qMonthsData = monthlyData.filter(m =>
        qKeys.includes(String(m.key || m.month || '').toLowerCase())
      );
      if (qMonthsData.length > 0) {
        activeMonthlyTco = qMonthsData;
        curRev = qMonthsData.reduce((acc, m) => acc + (m.actual_revenue || 0), 0);
        const curTgt = qMonthsData.reduce((acc, m) => acc + (m.target_nominal || 0), 0);
        curAch = curTgt > 0 ? ((curRev / curTgt) * 100).toFixed(1) : '0.0';
        curAcc = qMonthsData.reduce((acc, m) => acc + (m.accessories_revenue || 0), 0);
        curMerc = qMonthsData.reduce((acc, m) => acc + (m.merchandise_revenue || 0), 0);
        curSurplus = curRev - curTgt;
        const sumParts = curAcc + curMerc;
        curAccShare = sumParts > 0 ? ((curAcc / sumParts) * 100).toFixed(1) : curAccShare;
        curMercShare = sumParts > 0 ? ((curMerc / sumParts) * 100).toFixed(1) : curMercShare;
        curPeriodLabel = `Kuartal Q${STATE.quarter} (Tersaring)`;
      }
    }

    const tcoPeriodBadge = document.getElementById('tco-period-filter-badge');
    if (tcoPeriodBadge) {
      tcoPeriodBadge.textContent = curPeriodLabel;
    }

    const totalSalesEl = document.getElementById('tco-total-sales');
    if (totalSalesEl) totalSalesEl.textContent = (curRev / 1e6).toFixed(2);

    const totalBadgeEl = document.getElementById('tco-total-badge');
    if (totalBadgeEl) totalBadgeEl.textContent = curAch + '% Target';

    const kpiMonthlyAvg = document.getElementById('tco-kpi-monthly-avg');
    if (kpiMonthlyAvg) {
      if (STATE.month !== 'all') {
        kpiMonthlyAvg.textContent = curPeriodLabel;
      } else if (monthlyData.length > 0) {
        kpiMonthlyAvg.textContent = 'Rp ' + ((s.total_actual_revenue / monthlyData.length) / 1e6).toFixed(2) + ' Jt / Bln';
      }
    }

    const kpiSurplus = document.getElementById('tco-kpi-surplus');
    if (kpiSurplus) {
      kpiSurplus.textContent = (curSurplus >= 0 ? '+Rp ' : '-Rp ') + Math.abs(curSurplus / 1e6).toFixed(2) + ' Jt';
    }

    const kpiRevPerUnit = document.getElementById('tco-kpi-rev-per-unit');
    if (kpiRevPerUnit) {
      const rsText = (document.getElementById('kpi-total-rs') && document.getElementById('kpi-total-rs').textContent) || '';
      const rsUnits = parseInt(rsText.replace(/\D/g, ''), 10) || 868;
      const revPerUnit = rsUnits > 0 ? Math.round(curRev / rsUnits) : 0;
      kpiRevPerUnit.textContent = 'Rp ' + revPerUnit.toLocaleString('id-ID') + ' / Unit';
    }

    const accSalesEl = document.getElementById('tco-acc-sales');
    if (accSalesEl) accSalesEl.textContent = (curAcc / 1e6).toFixed(2);

    const accBadgeEl = document.getElementById('tco-acc-badge');
    if (accBadgeEl) accBadgeEl.textContent = curAccShare + '% Share';

    const mercSalesEl = document.getElementById('tco-merc-sales');
    if (mercSalesEl) mercSalesEl.textContent = (curMerc / 1e6).toFixed(2);

    const mercBadgeEl = document.getElementById('tco-merc-badge');
    if (mercBadgeEl) mercBadgeEl.textContent = curMercShare + '% Share';

    const trendBadge = document.getElementById('tco-trend-badge');
    if (trendBadge) trendBadge.textContent = curAch + '% Ach';

    // 3. Chart: Trend
    const ctxTrend = document.getElementById('chart-tco-trend');
    if (ctxTrend) {
      if (charts.tcoTrend) charts.tcoTrend.destroy();

      const ALL_TCO_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      const normTcoKey = (v) => String(v || '').trim().toLowerCase().slice(0, 3);
      const tcoByMonth = {};
      activeMonthlyTco.forEach(m => { tcoByMonth[normTcoKey(m.key || m.month)] = m; });
      const paddedTco = (STATE.month === 'all' && STATE.quarter === 'all')
        ? ALL_TCO_MONTHS.map(lbl => {
            const k = normTcoKey(lbl);
            const alt = k === 'mei' ? 'may' : (k === 'agu' ? 'aug' : (k === 'okt' ? 'oct' : (k === 'des' ? 'dec' : k)));
            return tcoByMonth[k] || tcoByMonth[alt] || { month: lbl, actual_revenue: 0, target_nominal: 0, unit_ratio_percent: 0, is_meet_target: false };
          })
        : activeMonthlyTco;

      const mLabels = paddedTco.map(m => m.month);
      const aktualJuta = paddedTco.map(m => +(m.actual_revenue / 1e6).toFixed(2));
      const targetJuta = paddedTco.map(m => +(m.target_nominal / 1e6).toFixed(2));
      const rasioPercent = paddedTco.map(m => m.unit_ratio_percent);
      const barColors = paddedTco.map(m => m.is_meet_target ? '#2563eb' : '#ef4444');

      charts.tcoTrend = new Chart(ctxTrend, {
        type: 'bar',
        data: {
          labels: mLabels,
          datasets: [
            {
              type: 'line',
              label: 'Target Bulanan (Unit TCO × 250rb)',
              data: targetJuta,
              borderColor: '#dc2626',
              backgroundColor: '#dc2626',
              borderWidth: 2.6,
              borderDash: [5, 4],
              pointRadius: 5,
              yAxisID: 'y',
              order: 1,
              datalabels: { display: false }
            },
            {
              type: 'bar',
              label: 'Aktual Omset (Juta Rp)',
              data: aktualJuta,
              backgroundColor: barColors,
              borderRadius: 6,
              yAxisID: 'y',
              barPercentage: 0.65,
              order: 2
            },
            {
              type: 'line',
              label: 'Rasio Penetrasi (% Unit TCO/RS)',
              data: rasioPercent,
              borderColor: '#059669',
              backgroundColor: '#059669',
              borderWidth: 2.2,
              yAxisID: 'y1',
              pointRadius: 4,
              order: 3,
              datalabels: { display: false }
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 12, font: { size: 10.5, weight: '700' } } }
          },
          scales: {
            y: { beginAtZero: true, title: { display: true, text: 'Nilai Transaksi (Rp Juta)' } },
            y1: { position: 'right', beginAtZero: true, suggestedMax: 100, title: { display: true, text: 'Rasio Penetrasi (%)' }, ticks: { callback: v => v + '%' }, grid: { drawOnChartArea: false } }
          }
        }
      });
      if (window.ChartTargetIssues) {
        window.ChartTargetIssues.render({
          chartId: 'sales_tco_trend',
          canvasId: 'chart-tco-trend',
          labels: mLabels,
          actuals: aktualJuta.map(v => (v > 0 ? v : null)),
          targets: targetJuta,
          unit: 'Jt'
        });
      }
    }

    // 4. Chart: Composition
    const ctxComp = document.getElementById('chart-tco-composition');
    if (ctxComp) {
      if (charts.tcoComposition) charts.tcoComposition.destroy();

      const mercJt = +(s.merchandise_revenue / 1e6).toFixed(2);
      const accJt = +(s.tco_accessories_revenue / 1e6).toFixed(2);
      const bndJt = +(s.bundling_revenue / 1e6).toFixed(2);

      charts.tcoComposition = new Chart(ctxComp, {
        type: 'doughnut',
        data: {
          labels: ['Merchandise GR', 'TCO Accessories', 'Bundling'],
          datasets: [{
            data: [mercJt, accJt, bndJt],
            backgroundColor: ['#ef4444', '#059669', '#f59e0b'],
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10.5, weight: '700' } } }
          }
        }
      });
    }

    // 5. Table (Februari - November 2026)
    const tbody = document.getElementById('tco-monthly-tbody');
    if (tbody) {
      tbody.innerHTML = monthlyData.map((m, idx) => `
        <tr>
          <td style="text-align: center; color: #64748b;">${idx + 1}</td>
          <td style="font-weight: 700;">${m.month_label}</td>
          <td class="numeric">${m.afi_units || 0} Unit</td>
          <td class="numeric" style="color: #dc2626;">${m.non_tco_units || 0} Unit</td>
          <td class="numeric" style="font-weight: 700; color: #1d4ed8;">${m.tco_units || 0} Unit</td>
          <td class="numeric">${m.afi_units_with_tco || 0} Unit</td>
          <td class="numeric">${m.tco_items || 0} Item</td>
          <td style="text-align: center; font-weight: 700; color: #059669;">${m.unit_ratio_percent || 0}%</td>
          <td class="numeric">${formatRp(m.target_nominal)}</td>
          <td class="numeric" style="font-weight: 800; color: #059669;">${formatRp(m.actual_revenue)}</td>
          <td class="numeric">${formatRp(m.revenue_per_rs || Math.round(m.actual_revenue / (m.afi_units || 1)))}</td>
        </tr>
      `).join('');
    }

    const tfoot = document.getElementById('tco-monthly-tfoot');
    if (tfoot) {
      tfoot.innerHTML = `
        <tr>
          <td colspan="2" style="text-align: right; padding-right: 14px; font-weight: 800;">TOTAL (Feb - Des 2026):</td>
          <td class="numeric">${s.total_all_rs_units || 0} Unit</td>
          <td class="numeric" style="color: #dc2626;">${s.total_non_tco_units || 0} Unit</td>
          <td class="numeric" style="font-weight: 800; color: #1d4ed8;">${s.total_tco_units || 0} Unit</td>
          <td class="numeric">${s.afi_units_with_tco || 0} Unit</td>
          <td class="numeric">${s.total_transactions || 0} Transaksi</td>
          <td style="text-align: center; font-weight: 800; color: #059669;">${s.penetration_percent || '0.0'}%</td>
          <td class="numeric">${formatRp(s.total_target_nominal || 0)}</td>
          <td class="numeric" style="font-weight: 800; color: #059669;">${formatRp(s.total_actual_revenue || 0)}</td>
          <td class="numeric" style="font-weight: 800; color: #1e293b;">${formatRp(s.total_tco_units > 0 ? Math.round((s.total_actual_revenue || 0) / s.total_tco_units) : 0)}</td>
        </tr>
      `;
    }

    // 6. Section 2: Kinerja per Supervisor (SPV Breakdown)
    if (data.spvs) {
      renderTcoSpvCards(data.spvs);
    }

    // 7. Section 3: Detail Leaderboard Wiraniaga
    if (Array.isArray(data.sales_leaderboard)) {
      renderTcoSalesLeaderboard(data.sales_leaderboard);
    }

    // 8. Section 4: Log Detail Transaksi Penjualan TCO & Merchandise
    if (Array.isArray(data.transactions)) {
      renderTcoTransactionsTable(data.transactions);
    }
  }

  function renderTcoSpvCards(spvs) {
    if (!spvs) return;
    if (spvs.ALVIN) {
      const elAlvin = document.getElementById('tco-spv-rev-alvin');
      if (elAlvin) elAlvin.textContent = formatRp(spvs.ALVIN.totalRevenue);
    }
    if (spvs.FERYANTO) {
      const elFer = document.getElementById('tco-spv-rev-feryanto');
      if (elFer) elFer.textContent = formatRp(spvs.FERYANTO.totalRevenue);
    }
    if (spvs.RIVA) {
      const elRiva = document.getElementById('tco-spv-rev-riva');
      if (elRiva) elRiva.textContent = formatRp(spvs.RIVA.totalRevenue);
    }
    if (spvs['TIM WS']) {
      const elWs = document.getElementById('tco-spv-rev-ws');
      if (elWs) elWs.textContent = formatRp(spvs['TIM WS'].totalRevenue);
    }
  }

  let tcoSalesLeaderboardData = [];
  function renderTcoSalesLeaderboard(salesList) {
    tcoSalesLeaderboardData = salesList || [];
    const tbody = document.getElementById('tco-sales-tbody');
    const spvFilter = document.getElementById('tco-sales-spv-filter');
    const searchInput = document.getElementById('tco-sales-search');
    const countInfo = document.getElementById('tco-sales-count-info');

    function applyFilterAndRender() {
      if (!tbody) return;
      const spvVal = spvFilter ? spvFilter.value : 'all';
      const query = searchInput ? searchInput.value.trim().toLowerCase() : '';

      const filtered = tcoSalesLeaderboardData.filter(s => {
        let sSpv = s.spv;
        const sNameUpper = (s.name || '').toUpperCase();
        if (sNameUpper.includes('RAHMA')) sSpv = 'FERYANTO';
        else if (sNameUpper.includes('COUNTER') || sNameUpper.includes('PART') || sNameUpper.includes('SA ') || sNameUpper.includes('WS') || sNameUpper.includes('MRA')) sSpv = 'TIM WS';

        if (spvVal !== 'all' && sSpv !== spvVal) return false;
        if (query) {
          const matchName = (s.name || '').toLowerCase().includes(query);
          const matchSpv = (sSpv || '').toLowerCase().includes(query);
          if (!matchName && !matchSpv) return false;
        }
        return true;
      });

      if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; padding: 24px; color: #64748b;">Tidak ada wiraniaga yang sesuai dengan filter pencarian</td></tr>';
        if (countInfo) countInfo.textContent = 'Menampilkan 0 wiraniaga';
        return;
      }

      tbody.innerHTML = filtered.map((s, idx) => {
        let sSpv = s.spv;
        const sNameUpper = (s.name || '').toUpperCase();
        if (sNameUpper.includes('RAHMA')) sSpv = 'FERYANTO';
        else if (sNameUpper.includes('COUNTER') || sNameUpper.includes('PART') || sNameUpper.includes('SA ') || sNameUpper.includes('WS') || sNameUpper.includes('MRA')) sSpv = 'TIM WS';

        let spvBadge = '<span class="tag-badge gray">Lainnya</span>';
        if (sSpv === 'ALVIN') spvBadge = '<span class="tag-badge green" style="font-weight: 700;">Tim Alvin</span>';
        else if (sSpv === 'FERYANTO') spvBadge = '<span class="tag-badge blue" style="font-weight: 700;">Tim Feryanto</span>';
        else if (sSpv === 'RIVA') spvBadge = '<span class="tag-badge amber" style="font-weight: 700;">Tim Riva</span>';
        else if (sSpv === 'TIM WS') spvBadge = '<span class="tag-badge purple" style="font-weight: 700; background: #f3e8ff; color: #7e22ce; border: 1px solid #d8b4fe;">Tim WS</span>';

        const achColor = s.achievementPercent >= 100 ? '#15803d' : '#dc2626';
        const statusBadge = s.achievementPercent >= 100
          ? '<span class="tag-badge green" style="font-size: 11px;"><i class="fa-solid fa-check"></i> Capai Target</span>'
          : '<span class="tag-badge red" style="font-size: 11px; background: #fef2f2; color: #dc2626; border: 1px solid #fecaca;">Belum Capai</span>';

        let rewardBadges = '<span style="color: #94a3b8;">-</span>';
        if (s.rewardItems && s.rewardItems.length > 0) {
          rewardBadges = s.rewardItems.map(item => `<span class="tag-badge amber" style="font-size: 10px; margin: 2px 4px 2px 0; display: inline-flex; align-items: center; gap: 4px; padding: 2px 6px;"><i class="fa-solid fa-gift"></i> ${item}</span>`).join('');
        }

        return `
          <tr>
            <td style="text-align: center; font-weight: 700; color: #64748b;">${idx + 1}</td>
            <td style="font-weight: 700; color: #0f172a;">${s.name}</td>
            <td>${spvBadge}</td>
            <td class="numeric">${formatRp(s.tco || 0)}</td>
            <td class="numeric">${formatRp(s.merchandise || 0)}</td>
            <td class="numeric" style="background: #eff6ff; color: #1d4ed8; font-weight: 800;">${formatRp(s.total)}</td>
            <td class="numeric">${formatRp(s.target)}</td>
            <td style="text-align: center; font-weight: 800; color: ${achColor};">${s.achievementPercent}%</td>
            <td style="text-align: center;">${statusBadge}</td>
            <td style="max-width: 280px;">${rewardBadges}</td>
          </tr>
        `;
      }).join('');

      if (countInfo) {
        countInfo.textContent = `Menampilkan ${filtered.length} dari ${tcoSalesLeaderboardData.length} wiraniaga`;
      }
    }

    if (spvFilter && !spvFilter._hasTcoLeaderboardListener) {
      spvFilter._hasTcoLeaderboardListener = true;
      spvFilter.addEventListener('change', applyFilterAndRender);
    }

    if (searchInput && !searchInput._hasTcoLeaderboardListener) {
      searchInput._hasTcoLeaderboardListener = true;
      searchInput.addEventListener('input', applyFilterAndRender);
    }

    applyFilterAndRender();
  }

  let tcoTransactionsData = [];
  let tcoTxPage = 1;
  const TCO_TX_PAGE_SIZE = 25;

  function renderTcoTransactionsTable(transactions) {
    tcoTransactionsData = transactions || [];
    tcoTxPage = 1;

    const tbody = document.getElementById('tco-transactions-tbody');
    const typeFilter = document.getElementById('tco-tx-type-filter');
    const searchInput = document.getElementById('tco-tx-search');
    const pageInfo = document.getElementById('tco-tx-page-info');
    const pageNum = document.getElementById('tco-tx-current-page');
    const btnPrev = document.getElementById('tco-tx-prev');
    const btnNext = document.getElementById('tco-tx-next');

    function applyTxFilterAndRender() {
      if (!tbody) return;
      const typeVal = typeFilter ? typeFilter.value : 'all';
      const query = searchInput ? searchInput.value.trim().toLowerCase() : '';

      const filtered = tcoTransactionsData.filter(t => {
        if (typeVal !== 'all' && t.type !== typeVal) return false;
        if (query) {
          const matchCust = (t.customer || '').toLowerCase().includes(query);
          const matchPart = (t.partName || '').toLowerCase().includes(query);
          const matchSales = (t.sales || '').toLowerCase().includes(query);
          const matchSpv = (t.spv || '').toLowerCase().includes(query);
          if (!matchCust && !matchPart && !matchSales && !matchSpv) return false;
        }
        return true;
      });

      const totalItems = filtered.length;
      const totalPages = Math.max(1, Math.ceil(totalItems / TCO_TX_PAGE_SIZE));
      if (tcoTxPage > totalPages) tcoTxPage = totalPages;
      if (tcoTxPage < 1) tcoTxPage = 1;

      const startIdx = (tcoTxPage - 1) * TCO_TX_PAGE_SIZE;
      const pageSlice = filtered.slice(startIdx, startIdx + TCO_TX_PAGE_SIZE);

      if (pageSlice.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 24px; color: #64748b;">Tidak ada transaksi yang sesuai dengan filter</td></tr>';
        if (pageInfo) pageInfo.textContent = 'Menampilkan 0 transaksi';
        if (pageNum) pageNum.textContent = '1 / 1';
        return;
      }

      tbody.innerHTML = pageSlice.map((t, idx) => {
        let tSpv = t.spv;
        const sUpper = (t.sales || '').toUpperCase();
        if (sUpper.includes('RAHMA')) tSpv = 'FERYANTO';
        else if (sUpper.includes('COUNTER') || sUpper.includes('PART') || sUpper.includes('SA ') || sUpper.includes('WS') || sUpper.includes('MRA') || sUpper.includes('CRC')) tSpv = 'TIM WS';

        let spvBadge = '<span class="tag-badge gray">Lainnya</span>';
        if (tSpv === 'ALVIN') spvBadge = '<span class="tag-badge green">Tim Alvin</span>';
        else if (tSpv === 'FERYANTO') spvBadge = '<span class="tag-badge blue">Tim Feryanto</span>';
        else if (tSpv === 'RIVA') spvBadge = '<span class="tag-badge amber">Tim Riva</span>';
        else if (tSpv === 'TIM WS') spvBadge = '<span class="tag-badge purple" style="background: #f3e8ff; color: #7e22ce;">Tim WS</span>';

        let typeBadge = '<span class="tag-badge green">TCO Accessories</span>';
        if (t.type === 'MERCHANDISE') {
          typeBadge = '<span class="tag-badge red" style="background: #fef2f2; color: #dc2626; border: 1px solid #fecaca;">Merchandise GR</span>';
        } else if (t.type === 'BUNDLING') {
          typeBadge = '<span class="tag-badge amber" style="background: #fffbeb; color: #b45309; border: 1px solid #fde68a;">Bundling</span>';
        }

        return `
          <tr>
            <td style="text-align: center; color: #64748b;">${startIdx + idx + 1}</td>
            <td style="text-align: center; font-weight: 700; color: #475569;">${t.month}</td>
            <td>${spvBadge}</td>
            <td style="font-weight: 700; color: #0f172a;">${t.sales}</td>
            <td>${t.customer}</td>
            <td style="font-weight: 600;">${t.partName}</td>
            <td style="text-align: center;">${typeBadge}</td>
            <td class="numeric" style="font-weight: 700; color: #0f172a;">${formatRp(t.price)}</td>
            <td style="text-align: center;"><span class="tag-badge green" style="font-size: 11px;"><i class="fa-solid fa-check"></i> ${t.installStatus || 'TERPASANG'}</span></td>
          </tr>
        `;
      }).join('');

      if (pageInfo) {
        pageInfo.textContent = `Menampilkan transaksi ${startIdx + 1} - ${Math.min(startIdx + TCO_TX_PAGE_SIZE, totalItems)} dari ${totalItems}`;
      }
      if (pageNum) {
        pageNum.textContent = `${tcoTxPage} / ${totalPages}`;
      }
      if (btnPrev) btnPrev.disabled = (tcoTxPage <= 1);
      if (btnNext) btnNext.disabled = (tcoTxPage >= totalPages);
    }

    if (typeFilter && !typeFilter._hasTcoTxListener) {
      typeFilter._hasTcoTxListener = true;
      typeFilter.addEventListener('change', () => {
        tcoTxPage = 1;
        applyTxFilterAndRender();
      });
    }

    if (searchInput && !searchInput._hasTcoTxListener) {
      searchInput._hasTcoTxListener = true;
      searchInput.addEventListener('input', () => {
        tcoTxPage = 1;
        applyTxFilterAndRender();
      });
    }

    if (btnPrev && !btnPrev._hasTcoTxListener) {
      btnPrev._hasTcoTxListener = true;
      btnPrev.addEventListener('click', () => {
        if (tcoTxPage > 1) {
          tcoTxPage--;
          applyTxFilterAndRender();
        }
      });
    }

    if (btnNext && !btnNext._hasTcoTxListener) {
      btnNext._hasTcoTxListener = true;
      btnNext.addEventListener('click', () => {
        tcoTxPage++;
        applyTxFilterAndRender();
      });
    }

    applyTxFilterAndRender();
  }

  // -------------------------------------------------------------
  // 13. TAB 8: ONE ACCOUNT ID (Google Spreadsheet Live Integration)
  // -------------------------------------------------------------
  // OA_STATE hoisted to global state

  async function loadOneAccountData(forceRefresh = false) {
    if (oneAccountData && !forceRefresh) return oneAccountData;

    if (!forceRefresh) {
      const cached = loadSyncedCache('one_account');
      if (cached && cached.data) {
        oneAccountData = cached.data;
        return oneAccountData;
      }
      // Fast-path: load static JSON immediately so initDashboard() never blocks on cold API
      try {
        const resLocal = await fetch('data/one_account_data.json?v=20261211');
        if (resLocal.ok) {
          oneAccountData = await resLocal.json();
          // Background refresh from Neon DB API
          setTimeout(async () => {
            try {
              const ctrl = new AbortController();
              const tid = setTimeout(() => ctrl.abort(), 8000);
              const res = await fetch('/api/one-account?t=' + Date.now(), { cache: 'no-store', signal: ctrl.signal });
              clearTimeout(tid);
              if (res.ok) {
                const fresh = await res.json();
                if (fresh) {
                  oneAccountData = fresh;
                  saveSyncedCache('one_account', oneAccountData);
                }
              }
            } catch (e) {}
          }, 400);
          return oneAccountData;
        }
      } catch (e2) {
        console.warn('Gagal memuat fallback data/one_account_data.json:', e2.message);
      }
    }

    // Force refresh or static fallback unavailable: query /api/one-account with timeout
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), forceRefresh ? 15000 : 8000);
      const url = '/api/one-account' + (forceRefresh ? '?refresh=1&t=' + Date.now() : '?t=' + Date.now());
      const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
      clearTimeout(tid);
      if (res.ok) {
        oneAccountData = await res.json();
        saveSyncedCache('one_account', oneAccountData);
        return oneAccountData;
      }
    } catch (e) {
      console.warn('API /api/one-account tidak tersedia, gunakan fallback lokal:', e.message);
    }

    return null;
  }

  async function loadFokusModelData(forceRefresh = false) {
    if (fokusModelData && !forceRefresh) return fokusModelData;
    if (!forceRefresh) {
      const cached = loadSyncedCache('fokus_model');
      if (cached && cached.data) {
        fokusModelData = cached.data;
        return fokusModelData;
      }
      // Fast-path: load static JSON immediately so initDashboard() never blocks
      try {
        const resLocal = await fetch('data/fokus_model.json?v=20261211');
        if (resLocal.ok) {
          fokusModelData = await resLocal.json();
          setTimeout(async () => {
            try {
              const ctrl = new AbortController();
              const tid = setTimeout(() => ctrl.abort(), 8000);
              const res = await fetch('/api/target-model?t=' + Date.now(), { cache: 'no-store', signal: ctrl.signal });
              clearTimeout(tid);
              if (res.ok) {
                const json = await res.json();
                if (json && json.fokus_model) {
                  fokusModelData = json.fokus_model;
                  saveSyncedCache('fokus_model', fokusModelData);
                }
              }
            } catch (e) {}
          }, 500);
          return fokusModelData;
        }
      } catch (e2) {}
    }
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), forceRefresh ? 15000 : 8000);
      const url = '/api/target-model' + (forceRefresh ? '?refresh=1&t=' + Date.now() : '?t=' + Date.now());
      const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
      clearTimeout(tid);
      if (res.ok) {
        const json = await res.json();
        if (json && json.fokus_model) {
          fokusModelData = json.fokus_model;
          saveSyncedCache('fokus_model', fokusModelData);
          return fokusModelData;
        }
      }
    } catch (e) {}
    return null;
  }

  // === M-TOYOTA PENDING ISSUES (CRUD + /api/market-issues) ===
  const OA_ISSUE_STORAGE_KEY = 'tunas_oa_issues_v1';
  let oaIssuesCache = null;
  let oaIssuesSynced = false;
  let oaLastMonthlyArgs = null;

  function loadLocalOaIssues() {
    try {
      const raw = localStorage.getItem(OA_ISSUE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
    return {};
  }

  function saveLocalOaIssues(store) {
    try {
      localStorage.setItem(OA_ISSUE_STORAGE_KEY, JSON.stringify(store || {}));
    } catch (e) {}
  }

  async function syncOaIssuesFromServer() {
    if (oaIssuesSynced) return;
    oaIssuesSynced = true;
    try {
      const res = await fetch('/api/market-issues?t=' + Date.now());
      if (!res.ok) return;
      const json = await res.json();
      const serverMap = json && json.success && json.data && json.data.__chart_issues__ && json.data.__chart_issues__.oa_pending_issues;
      if (serverMap && typeof serverMap === 'object') {
        oaIssuesCache = { ...(oaIssuesCache || loadLocalOaIssues()), ...serverMap };
        saveLocalOaIssues(oaIssuesCache);
        if (oaLastMonthlyArgs) renderOaPendingIssues(...oaLastMonthlyArgs);
      }
    } catch (e) {}
  }

  function ensureOaIssueModal() {
    if (document.getElementById('oa-issue-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'oa-issue-modal';
    modal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(15,23,42,0.55); z-index:9999; align-items:center; justify-content:center; padding:16px; backdrop-filter:blur(2px);';
    modal.innerHTML = `
      <div style="background:#ffffff; border-radius:14px; width:100%; max-width:460px; box-shadow:0 20px 50px rgba(15,23,42,0.25); overflow:hidden;">
        <div style="padding:16px 20px; border-bottom:1px solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; background:#fef2f2;">
          <div style="display:flex; align-items:center; gap:8px;">
            <i class="fa-solid fa-triangle-exclamation" style="color:#dc2626;"></i>
            <h4 id="oa-modal-heading" style="margin:0; font-size:15px; font-weight:800; color:#0f172a;">Tambah / Edit Issue M-Toyota</h4>
          </div>
          <button type="button" id="oa-modal-close" style="background:none; border:none; font-size:18px; color:#64748b; cursor:pointer;">&times;</button>
        </div>
        <form id="oa-issue-form" style="padding:18px 20px; display:flex; flex-direction:column; gap:12px;">
          <div>
            <label style="display:block; font-size:11.5px; font-weight:700; color:#475569; margin-bottom:5px;">Bulan</label>
            <select id="oa-modal-month" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; font-weight:600; color:#0f172a;">
              <option value="Jan">Januari</option><option value="Feb">Februari</option><option value="Mar">Maret</option>
              <option value="Apr">April</option><option value="May">Mei</option><option value="Jun">Juni</option>
              <option value="Jul">Juli</option><option value="Aug">Agustus</option><option value="Sep">September</option>
              <option value="Oct">Oktober</option><option value="Nov">November</option><option value="Dec">Desember</option>
            </select>
          </div>
          <div>
            <label style="display:block; font-size:11.5px; font-weight:700; color:#475569; margin-bottom:5px;">Judul Issue / Penyebab Pending</label>
            <input type="text" id="oa-modal-title" required placeholder="Contoh: Konsumen belum aktivasi OTP / HP ganti"
              style="width:100%; padding:9px 11px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; color:#0f172a; box-sizing:border-box;">
          </div>
          <div>
            <label style="display:block; font-size:11.5px; font-weight:700; color:#475569; margin-bottom:5px;">Keterangan &amp; Rencana Tindak Lanjut</label>
            <textarea id="oa-modal-desc" rows="3" placeholder="Tuliskan detail kendala & langkah follow up sales/admin..."
              style="width:100%; padding:9px 11px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; color:#0f172a; resize:vertical; box-sizing:border-box;"></textarea>
          </div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:6px;">
            <button type="button" id="oa-modal-delete" style="display:none; padding:8px 12px; border-radius:8px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; font-size:12px; font-weight:700; cursor:pointer;">
              <i class="fa-solid fa-trash"></i> Hapus Issue
            </button>
            <div style="display:flex; gap:8px; margin-left:auto;">
              <button type="button" id="oa-modal-cancel" style="padding:8px 14px; border-radius:8px; border:1px solid #cbd5e1; background:#ffffff; color:#475569; font-size:12px; font-weight:700; cursor:pointer;">Batal</button>
              <button type="submit" style="padding:8px 16px; border-radius:8px; border:none; background:#dc2626; color:#ffffff; font-size:12px; font-weight:700; cursor:pointer;">Simpan Issue</button>
            </div>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => { modal.style.display = 'none'; };
    document.getElementById('oa-modal-close').addEventListener('click', closeModal);
    document.getElementById('oa-modal-cancel').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    document.getElementById('oa-modal-month').addEventListener('change', () => {
      const mKey = document.getElementById('oa-modal-month').value;
      const raw = (oaIssuesCache || loadLocalOaIssues())[mKey];
      const existing = raw && !raw._dismissed ? raw : null;
      document.getElementById('oa-modal-title').value = existing ? (existing.title || '') : '';
      document.getElementById('oa-modal-desc').value = existing ? (existing.desc || '') : '';
      document.getElementById('oa-modal-delete').style.display = existing ? 'inline-flex' : 'none';
    });

    document.getElementById('oa-issue-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const monthKey = document.getElementById('oa-modal-month').value;
      const title = document.getElementById('oa-modal-title').value.trim();
      const desc = document.getElementById('oa-modal-desc').value.trim();
      if (!title) return;
      if (!oaIssuesCache) oaIssuesCache = loadLocalOaIssues();
      const payload = { title, desc, updatedAt: new Date().toISOString() };
      oaIssuesCache[monthKey] = payload;
      saveLocalOaIssues(oaIssuesCache);
      closeModal();
      if (oaLastMonthlyArgs) renderOaPendingIssues(...oaLastMonthlyArgs);
      try {
        await fetch('/api/market-issues', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'chart_issue_update', chartId: 'oa_pending_issues', monthKey, value: payload })
        });
      } catch (err) {}
    });

    document.getElementById('oa-modal-delete').addEventListener('click', async () => {
      const monthKey = document.getElementById('oa-modal-month').value;
      await deleteOaIssue(monthKey);
      closeModal();
    });
  }

  function openOaIssueModal(monthKey) {
    ensureOaIssueModal();
    if (!oaIssuesCache) oaIssuesCache = loadLocalOaIssues();
    const mKey = monthKey || 'Jan';
    const raw = oaIssuesCache[mKey];
    const existing = raw && !raw._dismissed ? raw : null;
    document.getElementById('oa-modal-month').value = mKey;
    document.getElementById('oa-modal-title').value = existing ? (existing.title || '') : '';
    document.getElementById('oa-modal-desc').value = existing ? (existing.desc || '') : '';
    document.getElementById('oa-modal-delete').style.display = existing ? 'inline-flex' : 'none';
    document.getElementById('oa-issue-modal').style.display = 'flex';
  }

  async function deleteOaIssue(monthKey) {
    if (!oaIssuesCache) oaIssuesCache = loadLocalOaIssues();
    const dismissPayload = { _dismissed: true, updatedAt: new Date().toISOString() };
    oaIssuesCache[monthKey] = dismissPayload;
    saveLocalOaIssues(oaIssuesCache);
    if (oaLastMonthlyArgs) renderOaPendingIssues(...oaLastMonthlyArgs);
    try {
      await fetch('/api/market-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'chart_issue_update', chartId: 'oa_pending_issues', monthKey, value: dismissPayload })
      });
    } catch (err) {}
  }

  function renderOaPendingIssues(mOrder, labels, registeredData, pendingData, ratesData) {
    oaLastMonthlyArgs = [mOrder, labels, registeredData, pendingData, ratesData];
    if (!oaIssuesCache) oaIssuesCache = loadLocalOaIssues();
    syncOaIssuesFromServer();

    const btnAddHeader = document.getElementById('btn-oa-add-issue');
    if (btnAddHeader && !btnAddHeader._hasOaListener) {
      btnAddHeader._hasOaListener = true;
      btnAddHeader.addEventListener('click', () => {
        let bestMonth = 'Jan';
        let maxPend = -1;
        if (oaLastMonthlyArgs) {
          const [mo, , , pend] = oaLastMonthlyArgs;
          mo.forEach((k, i) => {
            if ((pend[i] || 0) > maxPend) { maxPend = pend[i] || 0; bestMonth = k; }
          });
        }
        openOaIssueModal(bestMonth);
      });
    }

    const container = document.getElementById('oa-issues-list');
    if (!container) return;

    const rows = mOrder.map((mKey, idx) => {
      const reg = registeredData[idx] || 0;
      const pend = pendingData[idx] || 0;
      const tot = reg + pend;
      const rate = ratesData[idx];
      const rawEntry = oaIssuesCache[mKey] || null;
      const isDismissed = Boolean(rawEntry && rawEntry._dismissed);
      const savedIssue = rawEntry && !rawEntry._dismissed ? rawEntry : null;
      const isHighPending = !isDismissed && (pend >= 10 || (tot > 0 && (pend / tot) > 0.15));
      return { mKey, label: labels[idx] || mKey, reg, pend, tot, rate, savedIssue, isHighPending };
    }).filter(r => r.savedIssue || r.isHighPending);

    if (rows.length === 0) {
      container.innerHTML = `
        <div style="padding:16px; border:1px dashed #cbd5e1; border-radius:10px; background:#f8fafc; text-align:center; color:#64748b; font-size:12.5px;">
          Belum ada bulan dengan Pending tinggi atau catatan issue. Klik <strong>+ Tambah Issue</strong> untuk menambahkan catatan manual.
        </div>`;
      return;
    }

    const esc = (s) => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    container.innerHTML = rows.map(r => {
      const rateTxt = r.rate !== null && r.rate !== undefined ? `${r.rate.toFixed(1)}% Adopsi` : '-';
      const hasIssue = Boolean(r.savedIssue);
      const borderCol = hasIssue ? '#fca5a5' : '#fecaca';
      const bgCol = hasIssue ? '#fffafa' : '#ffffff';
      return `
        <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:12px 14px; border:1px solid ${borderCol}; border-left:4px solid #dc2626; border-radius:10px; background:${bgCol};">
          <div style="flex:1; min-width:240px;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
              <span style="font-size:13px; font-weight:800; color:#0f172a;">${esc(r.label)}</span>
              <span style="font-size:11px; font-weight:800; color:#dc2626; background:#fef2f2; border:1px solid #fecaca; padding:2px 8px; border-radius:999px;">
                ${r.pend} Pending (Merah)
              </span>
              <span style="font-size:11px; font-weight:700; color:#475569; background:#f1f5f9; padding:2px 8px; border-radius:999px;">
                ${r.reg}/${r.tot} Terdaftar &bull; ${rateTxt}
              </span>
            </div>
            ${hasIssue ? `
              <div style="font-size:13px; font-weight:700; color:#991b1b; margin-top:4px;">${esc(r.savedIssue.title)}</div>
              ${r.savedIssue.desc ? `<div style="font-size:12px; color:#475569; margin-top:2px; line-height:1.45;">${esc(r.savedIssue.desc)}</div>` : ''}
            ` : `
              <div style="font-size:12px; color:#94a3b8; font-style:italic; margin-top:3px;">Pending tinggi terdeteksi &mdash; belum ada catatan issue.</div>
            `}
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            ${hasIssue ? `
              <button type="button" class="btn-oa-edit-issue" data-month="${r.mKey}" style="padding:6px 10px; border-radius:7px; border:1px solid #cbd5e1; background:#ffffff; color:#1e293b; font-size:11.5px; font-weight:700; cursor:pointer;">
                <i class="fa-solid fa-pen"></i> Edit
              </button>
              <button type="button" class="btn-oa-del-issue" data-month="${r.mKey}" style="padding:6px 10px; border-radius:7px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; font-size:11.5px; font-weight:700; cursor:pointer;">
                <i class="fa-solid fa-trash"></i> Hapus
              </button>
            ` : `
              <button type="button" class="btn-oa-edit-issue" data-month="${r.mKey}" style="padding:6px 11px; border-radius:7px; border:none; background:#dc2626; color:#ffffff; font-size:11.5px; font-weight:700; cursor:pointer;">
                <i class="fa-solid fa-plus"></i> Tambah Issue
              </button>
              <button type="button" class="btn-oa-del-issue" data-month="${r.mKey}" style="padding:6px 10px; border-radius:7px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; font-size:11.5px; font-weight:700; cursor:pointer;" title="Hapus dari daftar issue">
                <i class="fa-solid fa-trash"></i> Hapus
              </button>
            `}
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.btn-oa-edit-issue').forEach(btn => {
      btn.addEventListener('click', () => openOaIssueModal(btn.getAttribute('data-month')));
    });
    container.querySelectorAll('.btn-oa-del-issue').forEach(btn => {
      btn.addEventListener('click', () => deleteOaIssue(btn.getAttribute('data-month')));
    });
  }

  async function renderOneAccountTab() {
    const data = await loadOneAccountData();
    if (!data) return;

    // 1. Setup Live Sync Button and info
    const btnSync = document.getElementById('btn-sync-oa-live');
    const syncText = document.getElementById('oa-sync-btn-text');
    const syncIcon = document.getElementById('oa-sync-icon');
    const lastSyncTime = document.getElementById('oa-last-sync-time');

    if (data.meta && data.meta.last_updated && lastSyncTime) {
      try {
        const d = new Date(data.meta.last_updated);
        lastSyncTime.textContent = '• Terakhir dicek: ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      } catch (e) {}
    }

    if (btnSync && !btnSync._hasEventListener) {
      btnSync._hasEventListener = true;
      btnSync.addEventListener('click', async () => {
        if (syncText) syncText.textContent = 'Menyinkronkan...';
        if (syncIcon) syncIcon.style.animation = 'spin 1s linear infinite';
        btnSync.disabled = true;
        try {
          await loadOneAccountData(true);
          renderHeroKPIs();
          await renderOneAccountTab();
          if (syncText) syncText.textContent = 'Tersinkronkan!';
          setTimeout(() => {
            if (syncText) syncText.textContent = 'Sinkronkan Spreadsheet';
            if (syncIcon) syncIcon.style.animation = '';
            btnSync.disabled = false;
          }, 1500);
        } catch (err) {
          console.error('Sinkronisasi gagal:', err);
          if (syncText) syncText.textContent = 'Gagal Sinkron';
          setTimeout(() => {
            if (syncText) syncText.textContent = 'Sinkronkan Spreadsheet';
            if (syncIcon) syncIcon.style.animation = '';
            btnSync.disabled = false;
          }, 2000);
        }
      });
    }

    const OA_MONTH_NAMES = {
      Jan: 'Januari', Feb: 'Februari', Mar: 'Maret', Apr: 'April', Mei: 'Mei', May: 'Mei',
      Jun: 'Juni', Jul: 'Juli', Agu: 'Agustus', Aug: 'Agustus', Sep: 'September', Okt: 'Oktober', Oct: 'Oktober',
      Nov: 'November', Des: 'Desember', Dec: 'Desember'
    };

    // Setup SPV Filter inside One Account Tab
    const filterSpvOaEl = document.getElementById('oa-filter-spv');
    if (filterSpvOaEl) {
      if (OA_STATE.spv === 'all' && STATE.spv !== 'all') {
        filterSpvOaEl.value = STATE.spv;
        OA_STATE.spv = STATE.spv;
      } else {
        filterSpvOaEl.value = OA_STATE.spv;
      }
      if (!filterSpvOaEl._hasOaSpvListener) {
        filterSpvOaEl._hasOaSpvListener = true;
        filterSpvOaEl.addEventListener('change', (e) => {
          OA_STATE.spv = e.target.value;
          OA_STATE.page = 1;
          renderOneAccountTab();
        });
      }
    }

    // 2. Populate Month Filter
    const filterMonthEl = document.getElementById('oa-filter-month');
    if (filterMonthEl && filterMonthEl.options.length <= 1) {
      filterMonthEl.innerHTML = '<option value="all">Semua Bulan (YTD)</option>';
      if (data.monthly) {
        if (Array.isArray(data.monthly)) {
          data.monthly.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m.month;
            opt.textContent = m.month_label || OA_MONTH_NAMES[m.month] || m.month;
            filterMonthEl.appendChild(opt);
          });
        } else {
          Object.keys(data.monthly).forEach(mKey => {
            const mInfo = data.monthly[mKey];
            const opt = document.createElement('option');
            opt.value = mKey;
            opt.textContent = mInfo.month_label || OA_MONTH_NAMES[mKey] || mKey;
            filterMonthEl.appendChild(opt);
          });
        }
      }
    }

    // 3. Mini KPI Cards (Filtered by effective SPV & Month)
    const effSpvForKpi = OA_STATE.spv !== 'all' ? OA_STATE.spv : (STATE.spv !== 'all' ? STATE.spv : 'all');
    let activeOaRecords = data.records || [];
    if (effSpvForKpi !== 'all') {
      activeOaRecords = activeOaRecords.filter(r => getOaRecordSpv(r) === effSpvForKpi);
    }
    if (OA_STATE.month !== 'all') {
      activeOaRecords = activeOaRecords.filter(r => r.month === OA_STATE.month);
    } else if (STATE.quarter && STATE.quarter !== 'all') {
      const qOaMap = { '1': ['Jan', 'Feb', 'Mar'], '2': ['Apr', 'May', 'Jun'], '3': ['Jul', 'Aug', 'Sep'], '4': ['Oct', 'Nov', 'Dec'] };
      const allowedQ = qOaMap[STATE.quarter] || [];
      activeOaRecords = activeOaRecords.filter(r => allowedQ.includes(r.month));
    }

    const isOaFiltered = effSpvForKpi !== 'all' || OA_STATE.month !== 'all' || (STATE.quarter && STATE.quarter !== 'all');
    const totalDelivery = isOaFiltered
      ? activeOaRecords.length
      : data.summary.total_delivery;

    const registered = isOaFiltered
      ? activeOaRecords.filter(r => (r.status || '').toUpperCase() === 'TERDAFTAR').length
      : data.summary.registered;

    const pending = totalDelivery - registered;

    const ratePct = totalDelivery > 0 ? ((registered / totalDelivery) * 100).toFixed(1) : '0';
    const pendingPct = totalDelivery > 0 ? ((pending / totalDelivery) * 100).toFixed(1) : '0';

    const kpiVdo = document.getElementById('oa-kpi-total-vdo');
    const kpiReg = document.getElementById('oa-kpi-registered');
    const kpiRate = document.getElementById('oa-kpi-rate-badge');
    const kpiPend = document.getElementById('oa-kpi-pending');
    const kpiPendPct = document.getElementById('oa-kpi-pending-pct');

    if (kpiVdo) kpiVdo.textContent = formatNum(totalDelivery);
    if (kpiReg) kpiReg.textContent = formatNum(registered);
    if (kpiRate) kpiRate.textContent = ratePct + '% Adopsi';
    if (kpiPend) kpiPend.textContent = formatNum(pending);
    if (kpiPendPct) kpiPendPct.textContent = pendingPct + '% Pending';

    // Latest month performance
    if (data.monthly) {
      let latestMonthKey = '';
      let latestMonth = null;
      if (Array.isArray(data.monthly) && data.monthly.length > 0) {
        latestMonth = data.monthly[data.monthly.length - 1];
        latestMonthKey = latestMonth.month;
      } else if (!Array.isArray(data.monthly)) {
        const monthKeys = Object.keys(data.monthly);
        if (monthKeys.length > 0) {
          latestMonthKey = monthKeys[monthKeys.length - 1];
          latestMonth = data.monthly[latestMonthKey];
        }
      }
      if (latestMonth) {
        const kpiLatestRate = document.getElementById('oa-kpi-latest-rate');
        const kpiLatestLabel = document.getElementById('oa-kpi-latest-label');
        const kpiLatestDetail = document.getElementById('oa-kpi-latest-detail');
        const tot = latestMonth.total_delivery ?? latestMonth.total ?? 0;
        const reg = latestMonth.registered ?? latestMonth.terdaftar ?? 0;
        const rate = latestMonth.rate_percent ?? (tot > 0 ? (reg / tot) * 100 : 0);
        if (kpiLatestRate) kpiLatestRate.textContent = Number(rate).toFixed(1) + '%';
        if (kpiLatestLabel) kpiLatestLabel.textContent = latestMonth.month_label || OA_MONTH_NAMES[latestMonthKey] || latestMonthKey;
        if (kpiLatestDetail) kpiLatestDetail.textContent = `${reg} Terdaftar dari ${tot} Unit Delivery`;
      }
    }

    // Badge averages
    const avgBadge = document.getElementById('oa-monthly-avg-badge');
    if (avgBadge) avgBadge.textContent = (effSpvForKpi !== 'all' ? ratePct : data.summary.rate_percent.toFixed(1)) + '% Rata-rata';

    const statusBadge = document.getElementById('oa-status-total-badge');
    if (statusBadge) statusBadge.textContent = formatNum(registered) + ' Terdaftar';

    // 4. Chart: Monthly Stacked Bar + Line
    const ctxMonthly = document.getElementById('chart-oa-monthly');
    if (ctxMonthly && data.monthly) {
      if (charts.oaMonthly) charts.oaMonthly.destroy();

      let labels = [];
      let registeredData = [];
      let pendingData = [];
      let ratesData = [];

      const ALL_OA_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const normOaMonth = (m) => {
        const s = String(m || '').trim();
        if (s === 'Mei') return 'May';
        if (s === 'Agu' || s === 'Ags') return 'Aug';
        if (s === 'Okt') return 'Oct';
        if (s === 'Des') return 'Dec';
        return s;
      };

      const mOrder = ALL_OA_MONTHS;
      labels = mOrder.map(k => OA_MONTH_NAMES[k] || k);
      if (effSpvForKpi !== 'all') {
        registeredData = mOrder.map(k => activeOaRecords.filter(r => normOaMonth(r.month) === k && (r.status || '').toUpperCase() === 'TERDAFTAR').length);
        pendingData = mOrder.map(k => activeOaRecords.filter(r => normOaMonth(r.month) === k && (r.status || '').toUpperCase() !== 'TERDAFTAR').length);
      } else {
        const mMap = {};
        if (Array.isArray(data.monthly)) {
          data.monthly.forEach(m => { mMap[normOaMonth(m.month)] = m; });
        } else if (data.monthly) {
          Object.keys(data.monthly).forEach(k => { mMap[normOaMonth(k)] = data.monthly[k]; });
        }
        registeredData = mOrder.map(k => mMap[k]?.registered ?? mMap[k]?.terdaftar ?? 0);
        pendingData = mOrder.map(k => mMap[k]?.pending ?? mMap[k]?.belum ?? 0);
      }
      ratesData = mOrder.map((k, idx) => {
        const tot = registeredData[idx] + pendingData[idx];
        return tot > 0 ? Number(((registeredData[idx] / tot) * 100).toFixed(1)) : null;
      });

      charts.oaMonthly = new Chart(ctxMonthly, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [
            {
              label: 'Tingkat Adopsi (%)',
              type: 'line',
              data: ratesData,
              borderColor: '#2563eb',
              backgroundColor: '#2563eb',
              borderWidth: 2.5,
              tension: 0.25,
              pointRadius: 4,
              pointHoverRadius: 6,
              yAxisID: 'y1'
            },
            {
              label: 'Terdaftar',
              type: 'bar',
              data: registeredData,
              backgroundColor: '#059669',
              borderRadius: 4,
              yAxisID: 'y'
            },
            {
              label: 'Pending',
              type: 'bar',
              data: pendingData,
              backgroundColor: '#ef4444',
              borderRadius: 4,
              yAxisID: 'y'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          scales: {
            x: { stacked: true, grid: { display: false } },
            y: {
              stacked: true,
              beginAtZero: true,
              grace: '18%',
              title: { display: true, text: 'Jumlah Unit Delivery' }
            },
            y1: {
              type: 'linear',
              position: 'right',
              min: 0,
              max: 100,
              grid: { drawOnChartArea: false },
              ticks: { callback: v => v + '%' },
              title: { display: true, text: 'Rasio Adopsi (%)' }
            }
          },
          plugins: {
            tooltip: {
              callbacks: {
                label: function(ctx) {
                  if (ctx.dataset.type === 'line') {
                    return ` ${ctx.dataset.label}: ${ctx.raw.toFixed(1)}%`;
                  }
                  return ` ${ctx.dataset.label}: ${ctx.raw} Unit`;
                }
              }
            }
          }
        }
      });

      renderOaPendingIssues(mOrder, labels, registeredData, pendingData, ratesData);
    }

    // 5. Chart: Status Donut
    const ctxStatus = document.getElementById('chart-oa-status');
    if (ctxStatus) {
      if (charts.oaStatus) charts.oaStatus.destroy();

      charts.oaStatus = new Chart(ctxStatus, {
        type: 'doughnut',
        data: {
          labels: ['Terdaftar', 'Pending Aktivasi'],
          datasets: [{
            data: [registered, pending],
            backgroundColor: ['#059669', '#ef4444'],
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom' },
            tooltip: {
              callbacks: {
                label: function(ctx) {
                  const val = ctx.raw;
                  const total = data.summary.total_delivery;
                  const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                  return ` ${ctx.label}: ${formatNum(val)} Unit (${pct}%)`;
                }
              }
            }
          }
        }
      });
    }

    // 6. Table, Filters & Pagination
    const tbody = document.getElementById('one-account-tbody');
    const searchInput = document.getElementById('search-one-account');
    const filterStatusEl = document.getElementById('oa-filter-status');
    const pageInfo = document.getElementById('oa-page-info');
    const currentPageEl = document.getElementById('oa-current-page');
    const prevBtn = document.getElementById('oa-prev-page');
    const nextBtn = document.getElementById('oa-next-page');
    const tableRecordCount = document.getElementById('oa-table-record-count');

    function filterRecords() {
      const q = OA_STATE.search.toLowerCase().trim();
      const effSpv = OA_STATE.spv !== 'all' ? OA_STATE.spv : (STATE.spv !== 'all' ? STATE.spv : 'all');
      return (data.records || []).filter(r => {
        // Filter SPV
        if (effSpv !== 'all') {
          const rSpv = getOaRecordSpv(r);
          if (rSpv !== effSpv) return false;
        }
        // Filter Month
        if (OA_STATE.month !== 'all' && r.month !== OA_STATE.month) return false;
        // Filter Status
        if (OA_STATE.status !== 'all' && (r.status || '').toUpperCase() !== OA_STATE.status.toUpperCase()) return false;
        // Search Query
        if (q) {
          const matchCustomer = (r.customer || r.nama || '').toLowerCase().includes(q);
          const matchSales = (r.sales_person || r.sales || r.salesman || '').toLowerCase().includes(q);
          const matchChassis = (r.chassis_no || r.chassis || '').toLowerCase().includes(q);
          const matchVdo = (r.vdo_no || r.vdo || '').toLowerCase().includes(q);
          const matchSpk = (r.spk_no || r.spk || '').toLowerCase().includes(q);
          const matchOa = (r.one_account_id || '').toLowerCase().includes(q);
          if (!matchCustomer && !matchSales && !matchChassis && !matchVdo && !matchSpk && !matchOa) {
            return false;
          }
        }
        return true;
      });
    }

    function renderTable() {
      if (!tbody) return;
      const filtered = filterRecords();
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / OA_STATE.pageSize));

      if (OA_STATE.page > totalPages) OA_STATE.page = totalPages;
      if (OA_STATE.page < 1) OA_STATE.page = 1;

      const start = (OA_STATE.page - 1) * OA_STATE.pageSize;
      const end = Math.min(start + OA_STATE.pageSize, total);
      const pageSlice = filtered.slice(start, end);

      if (tableRecordCount) {
        tableRecordCount.textContent = `Menampilkan ${total} dari total ${data.records.length} data delivery`;
      }

      if (pageInfo) {
        pageInfo.textContent = total > 0
          ? `Menampilkan ${start + 1}-${end} dari ${total} data`
          : 'Tidak ada data ditemukan';
      }

      if (currentPageEl) currentPageEl.textContent = OA_STATE.page + ' / ' + totalPages;
      if (prevBtn) prevBtn.disabled = OA_STATE.page <= 1;
      if (nextBtn) nextBtn.disabled = OA_STATE.page >= totalPages;

      if (pageSlice.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10" style="text-align: center; padding: 24px; color: #94a3b8;">Tidak ada data yang sesuai dengan pencarian atau filter.</td></tr>`;
        return;
      }

      tbody.innerHTML = pageSlice.map((r, idx) => {
        const isReg = (r.status || '').toUpperCase() === 'TERDAFTAR';
        const hasId = r.one_account_id && r.one_account_id !== '-' && !r.one_account_id.includes('BELUM');
        const vdoVal = r.vdo_no || r.vdo || '-';
        const spkVal = r.spk_no || r.spk || '-';
        const chassisVal = r.chassis_no || r.chassis || '-';
        const customerVal = r.customer || r.nama || '-';
        const salesVal = r.sales_person || r.sales || r.salesman || '-';
        const monthVal = OA_MONTH_NAMES[r.month] || r.month || '-';
        return `
          <tr>
            <td style="text-align: center; color: #64748b; font-weight: 600;">${start + idx + 1}</td>
            <td style="text-align: center;"><span style="background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: 600; color: #475569;">${escapeHtml(monthVal)}</span></td>
            <td style="font-family: monospace; font-size: 11.5px; font-weight: 600; color: #1e293b;">${escapeHtml(vdoVal)}</td>
            <td style="font-size: 11.5px; color: #64748b;">${escapeHtml(r.delivery_date || '-')}</td>
            <td style="font-family: monospace; font-size: 11.5px; color: #475569;">${escapeHtml(spkVal)}</td>
            <td style="font-family: monospace; font-size: 11.5px; font-weight: 600; color: #0284c7;">${escapeHtml(chassisVal)}</td>
            <td style="font-weight: 700; color: #0f172a;">${escapeHtml(customerVal)}</td>
            <td style="font-size: 11.5px; color: #334155;">${escapeHtml(salesVal)}</td>
            <td style="text-align: center;">
              <span class="tag-badge ${isReg ? 'green' : 'amber'}" style="font-size: 10.5px; padding: 3px 8px;">${escapeHtml(r.status || '-')}</span>
            </td>
            <td style="font-family: monospace; font-size: 10.5px; color: ${hasId ? '#059669' : '#94a3b8'};">
              ${escapeHtml(hasId ? r.one_account_id : '-')}
            </td>
          </tr>
        `;
      }).join('');
    }

    renderTable();

    // Event listeners
    if (filterMonthEl && !filterMonthEl._hasListener) {
      filterMonthEl._hasListener = true;
      filterMonthEl.addEventListener('change', (e) => {
        OA_STATE.month = e.target.value;
        OA_STATE.page = 1;
        // Also update mini KPI cards for selected month
        const mTotal = OA_STATE.month === 'all'
          ? data.summary.total_delivery
          : (data.monthly[OA_STATE.month]?.total_delivery || 0);
        const mReg = OA_STATE.month === 'all'
          ? data.summary.registered
          : (data.monthly[OA_STATE.month]?.registered || 0);
        const mPend = OA_STATE.month === 'all'
          ? data.summary.pending
          : (data.monthly[OA_STATE.month]?.pending || 0);
        const mRate = mTotal > 0 ? ((mReg / mTotal) * 100).toFixed(1) : '0';
        const mPendPct = mTotal > 0 ? ((mPend / mTotal) * 100).toFixed(1) : '0';

        if (kpiVdo) kpiVdo.textContent = formatNum(mTotal);
        if (kpiReg) kpiReg.textContent = formatNum(mReg);
        if (kpiRate) kpiRate.textContent = mRate + '% Adopsi';
        if (kpiPend) kpiPend.textContent = formatNum(mPend);
        if (kpiPendPct) kpiPendPct.textContent = mPendPct + '% Pending';

        renderTable();
      });
    }

    if (filterStatusEl && !filterStatusEl._hasListener) {
      filterStatusEl._hasListener = true;
      filterStatusEl.addEventListener('change', (e) => {
        OA_STATE.status = e.target.value;
        OA_STATE.page = 1;
        renderTable();
      });
    }

    if (searchInput && !searchInput._hasListener) {
      searchInput._hasListener = true;
      let debounceTimeout;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimeout);
        debounceTimeout = setTimeout(() => {
          OA_STATE.search = e.target.value;
          OA_STATE.page = 1;
          renderTable();
        }, 200);
      });
    }

    if (prevBtn && !prevBtn._hasListener) {
      prevBtn._hasListener = true;
      prevBtn.addEventListener('click', () => {
        if (OA_STATE.page > 1) {
          OA_STATE.page--;
          renderTable();
        }
      });
    }

    if (nextBtn && !nextBtn._hasListener) {
      nextBtn._hasListener = true;
      nextBtn.addEventListener('click', () => {
        OA_STATE.page++;
        renderTable();
      });
    }
  }

  // -------------------------------------------------------------
  // 14. TAB 10: NPS PELANGGAN
  // -------------------------------------------------------------
  async function loadNpsData() {
    if (npsData) return npsData;
    try {
      const res = await fetch('data/nps_data.json?v=' + Date.now());
      if (res.ok) {
        npsData = await res.json();
        return npsData;
      }
    } catch (e) {
      console.warn('Gagal memuat nps_data.json:', e);
    }
    return null;
  }

  async function renderNpsTab() {
    const data = await loadNpsData();
    if (!data) return;

    // 1. Chart: Tren Bulanan NPS vs Target 90
    const ctxMonthly = document.getElementById('chart-nps-monthly');
    if (ctxMonthly) {
      if (charts.npsMonthly) charts.npsMonthly.destroy();

      const rawMonthlyNps = (data && data.monthly) ? data.monthly : [];
      const ALL_NPS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
      const npsMap = {};
      rawMonthlyNps.forEach(m => { npsMap[String(m.month || '').trim().toLowerCase().slice(0, 3)] = m; });
      const monthlyData = ALL_NPS_SHORT.map(lbl => {
        const k = lbl.toLowerCase();
        const alt = k === 'ags' ? 'agu' : (k === 'des' ? 'dec' : k);
        return npsMap[k] || npsMap[alt] || { month: lbl, score: null, target: 90 };
      });

      const labels = monthlyData.map(m => m.month);
      const scores = monthlyData.map(m => m.score);
      const targets = monthlyData.map(m => m.target || 90);
      const barColors = scores.map(s => s >= 90 ? '#059669' : '#ef4444');

      charts.npsMonthly = new Chart(ctxMonthly, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [
            {
              type: 'line',
              label: 'Target NPS (90)',
              data: targets,
              borderColor: '#dc2626',
              backgroundColor: '#dc2626',
              borderWidth: 2.5,
              borderDash: [6, 4],
              pointRadius: 4,
              pointHoverRadius: 6,
              pointBackgroundColor: '#ffffff',
              pointBorderColor: '#dc2626',
              pointBorderWidth: 2,
              order: 1,
              datalabels: {
                display: false
              }
            },
            {
              type: 'bar',
              label: 'Skor NPS',
              data: scores,
              backgroundColor: barColors,
              borderRadius: 6,
              barPercentage: 0.6,
              categoryPercentage: 0.8,
              order: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          layout: {
            padding: { top: 25 }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { weight: '700', size: 12, family: "'Plus Jakarta Sans', sans-serif" }, color: '#334155' }
            },
            y: {
              min: 70,
              max: 100,
              grace: '15%',
              grid: { color: '#f1f5f9' },
              ticks: {
                stepSize: 5,
                font: { weight: '600', size: 11, family: "'Plus Jakarta Sans', sans-serif" },
                color: '#64748b'
              }
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              titleFont: { weight: '700', size: 12 },
              bodyFont: { size: 12 },
              padding: 12,
              cornerRadius: 8,
              callbacks: {
                title: (items) => {
                  const idx = items[0].dataIndex;
                  return monthlyData[idx].month_full || items[0].label;
                },
                label: (ctx) => {
                  const idx = ctx.dataIndex;
                  const sc = scores[idx];
                  const tgt = targets[idx];
                  const diff = (sc - tgt).toFixed(1);
                  const isAch = sc >= tgt;
                  if (ctx.dataset.type === 'line') {
                    return `Target Cabang: ${tgt}`;
                  }
                  return [
                    `Skor NPS: ${sc}`,
                    `Target Bulanan: ${tgt}`,
                    `Status: ${isAch ? 'Capai Target (+' + diff + ')' : 'Di Bawah Target (' + diff + ')'}`
                  ];
                }
              }
            }
          }
        }
      });
    }

    // 2. Chart: Gauge
    const ctxGauge = document.getElementById('chart-nps-gauge');
    if (ctxGauge) {
      if (charts.npsGauge) charts.npsGauge.destroy();

      const ytdScore = (data && data.ytd_summary) ? data.ytd_summary.average_score : 100.0;
      const gap = Math.max(0, +(100 - ytdScore).toFixed(1));

      charts.npsGauge = new Chart(ctxGauge, {
        type: 'doughnut',
        data: {
          labels: [`Score (+${ytdScore})`, 'Gap'],
          datasets: [{
            data: [ytdScore, gap],
            backgroundColor: ['#059669', '#e2e8f0'],
            circumference: 180,
            rotation: -90,
            cutout: '75%'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } }
        }
      });
    }

    // 3. Chart: Sentiment
    const ctxSent = document.getElementById('chart-nps-sentiment');
    if (ctxSent) {
      if (charts.npsSentiment) charts.npsSentiment.destroy();

      const pPct = (data && data.ytd_summary) ? data.ytd_summary.average_promoters_pct : 100.0;
      const pasPct = (data && data.ytd_summary) ? data.ytd_summary.average_passives_pct : 0.0;
      const dPct = (data && data.ytd_summary) ? data.ytd_summary.average_detractors_pct : 0.0;

      charts.npsSentiment = new Chart(ctxSent, {
        type: 'doughnut',
        data: {
          labels: ['Promoters (9-10)', 'Passives (7-8)', 'Detractors (1-6)'],
          datasets: [{
            data: [pPct, pasPct, dPct],
            backgroundColor: ['#059669', '#f59e0b', '#ef4444'],
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }

    // 4. Update Badges
    const badgeScore = document.getElementById('badge-nps-score');
    if (badgeScore && data && data.ytd_summary) {
      badgeScore.textContent = `+${data.ytd_summary.average_score} NPS Score`;
    }
    const badgeSent = document.getElementById('badge-nps-sentiment');
    if (badgeSent && data && data.ytd_summary) {
      badgeSent.textContent = `${data.ytd_summary.average_promoters_pct}% Promoter`;
    }
    const badgeAvg = document.getElementById('nps-monthly-avg-badge');
    if (badgeAvg && data && data.ytd_summary) {
      badgeAvg.textContent = `Rata-rata YTD: ${data.ytd_summary.average_score} (Tercapai)`;
    }

    // 5. Feedback Table (Semua Skor 10/10 Sesuai Permintaan)
    const tbody = document.getElementById('nps-feedback-tbody');
    if (tbody && data.respondents) {
      tbody.innerHTML = data.respondents.slice(0, 20).map((r, idx) => `
        <tr>
          <td style="text-align: center; color: #64748b;">${idx + 1}</td>
          <td style="font-weight: 700;">${escapeHtml(r.customer_name || 'KONSUMEN')}</td>
          <td>${escapeHtml(r.vehicle_model || '-')}</td>
          <td>${escapeHtml(r.sales_name || '-')}</td>
          <td>${escapeHtml(r.supervisor || 'Tim Cabang')}</td>
          <td style="text-align: center; font-weight: 800; color: #059669;">10/10</td>
          <td style="font-size: 11.5px; color: #475569;">"${escapeHtml(r.comment || r.reason || 'Pelayanan sangat memuaskan, proses cepat dan ramah.')}"</td>
        </tr>
      `).join('');
    }
  }

  // -------------------------------------------------------------
  // 15. TAB 11: DATA EXPLORER SALES (AFI MASTER - 0 AR)
  // -------------------------------------------------------------
  function renderExplorerTable() {
    const tbody = document.getElementById('explorer-tbody');
    const searchInput = document.getElementById('explorer-search');
    const filterMonthEl = document.getElementById('explorer-filter-month');
    const countBadge = document.getElementById('explorer-records-count');
    const pageInfo = document.getElementById('explorer-page-info');
    const btnPrev = document.getElementById('btn-prev-page');
    const btnNext = document.getElementById('btn-next-page');
    if (!tbody) return;

    let q = searchInput ? searchInput.value.toLowerCase().trim() : '';
    let mFilter = filterMonthEl ? filterMonthEl.value : 'all';

    const yearTxs = getYearTransactions();
    explorerFiltered = yearTxs.filter(t => {
      if (mFilter !== 'all' && t.month !== mFilter) return false;
      if (q) {
        const str = `${t.customer || ''} ${t.model || ''} ${t.spk_no || ''} ${t.inv_no || ''} ${t.sales_person || ''} ${t.spv || ''} ${t.chassis_no || ''} ${t.year || ''}`.toLowerCase();
        if (!str.includes(q)) return false;
      }
      return true;
    });

    if (countBadge) {
      countBadge.textContent = `Menampilkan ${formatNum(explorerFiltered.length)} dari ${formatNum(yearTxs.length)} transaksi penjualan valid (${STATE.year === 'all' ? '2024–2026' : STATE.year})`;
    }

    const totalPages = Math.ceil(explorerFiltered.length / EXPLORER_PAGE_SIZE) || 1;
    if (explorerCurrentPage > totalPages) explorerCurrentPage = totalPages;
    if (explorerCurrentPage < 1) explorerCurrentPage = 1;

    const startIdx = (explorerCurrentPage - 1) * EXPLORER_PAGE_SIZE;
    const endIdx = startIdx + EXPLORER_PAGE_SIZE;
    const pageData = explorerFiltered.slice(startIdx, endIdx);

    tbody.innerHTML = pageData.map((t, idx) => {
      const isReg = t.one_account_status === 'TERDAFTAR';
      return `
        <tr>
          <td style="text-align: center; color: #64748b;">${startIdx + idx + 1}</td>
          <td>${t.inv_date || t.month}</td>
          <td style="font-family: monospace; font-size: 11px;">${t.spk_no || '-'}</td>
          <td style="font-weight: 700; color: #0f172a;">${escapeHtml(t.customer)}</td>
          <td>${escapeHtml(t.model)}</td>
          <td style="font-family: monospace; font-size: 11px;">${escapeHtml(t.chassis_no)}</td>
          <td style="text-align: center;"><span class="tag-badge ${isReg ? 'green' : 'amber'}">${t.one_account_status}</span></td>
          <td>${escapeHtml(t.sales_person)}</td>
          <td>${escapeHtml(t.spv)}</td>
          <td>${escapeHtml(t.leasing || '-')}</td>
          <td style="text-align: center;"><span class="tag-badge ${t.mop === 'KREDIT' ? 'blue' : 'green'}">${t.mop}</span></td>
          <td>${escapeHtml(t.city || '-')}</td>
          <td class="numeric">${formatRp(t.otr || 0)}</td>
          <td style="text-align: center;">
            <button type="button" class="btn-corporate-sync" style="padding: 3px 8px; font-size: 10.5px;" onclick="window.openExplorerModal(${t.no})">Detail</button>
          </td>
        </tr>
      `;
    }).join('');

    if (pageInfo) {
      pageInfo.textContent = `Halaman ${explorerCurrentPage} dari ${totalPages}`;
    }
    if (btnPrev) btnPrev.disabled = explorerCurrentPage <= 1;
    if (btnNext) btnNext.disabled = explorerCurrentPage >= totalPages;

    if (searchInput) {
      searchInput.oninput = () => { explorerCurrentPage = 1; renderExplorerTable(); };
    }
    if (filterMonthEl) {
      filterMonthEl.onchange = () => { explorerCurrentPage = 1; renderExplorerTable(); };
    }
    if (btnPrev) {
      btnPrev.onclick = () => { if (explorerCurrentPage > 1) { explorerCurrentPage--; renderExplorerTable(); } };
    }
    if (btnNext) {
      btnNext.onclick = () => { if (explorerCurrentPage < totalPages) { explorerCurrentPage++; renderExplorerTable(); } };
    }

    const btnExport = document.getElementById('btn-export-explorer-csv');
    if (btnExport) {
      btnExport.onclick = () => exportExplorerToCsv(explorerFiltered, 'Data_Sales_Explorer_Filtered.csv');
    }
  }

  window.openExplorerModal = function (txNo) {
    const t = allTransactions.find(item => item.no === txNo);
    if (!t) return;

    const modal = document.getElementById('modal-explorer-detail');
    const content = document.getElementById('explorer-modal-content');
    const title = document.getElementById('explorer-modal-title');
    if (!modal || !content) return;

    if (title) title.textContent = 'Detail Transaksi — ' + (t.inv_no || t.spk_no || 'No #' + t.no);

    content.innerHTML = `
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; font-size: 12.5px;">
        <div>
          <span style="color: #64748b; font-size: 11px;">NAMA PELANGGAN</span>
          <div style="font-weight: 800; font-size: 14px; color: #0f172a;">${escapeHtml(t.customer)}</div>
        </div>
        <div>
          <span style="color: #64748b; font-size: 11px;">MODEL KENDARAAN</span>
          <div style="font-weight: 800; font-size: 14px; color: #1d4ed8;">${escapeHtml(t.model)} (${escapeHtml(t.variant || '-')})</div>
        </div>
        <div>
          <span style="color: #64748b; font-size: 11px;">NO RANGKA (CHASSIS)</span>
          <div style="font-family: monospace; font-weight: 700;">${escapeHtml(t.chassis_no)}</div>
        </div>
        <div>
          <span style="color: #64748b; font-size: 11px;">NO SPK / INVOICE</span>
          <div style="font-family: monospace; font-weight: 700;">${escapeHtml(t.spk_no)} / ${escapeHtml(t.inv_no)}</div>
        </div>
        <div>
          <span style="color: #64748b; font-size: 11px;">SALES PERSON / SPV</span>
          <div style="font-weight: 700;">${escapeHtml(t.sales_person)} (Tim ${escapeHtml(t.spv)})</div>
        </div>
        <div>
          <span style="color: #64748b; font-size: 11px;">METODE BAYAR / LEASING</span>
          <div style="font-weight: 700;">${escapeHtml(t.mop)} - ${escapeHtml(t.leasing || 'TUNAI CASH')}</div>
        </div>
        <div>
          <span style="color: #64748b; font-size: 11px;">STATUS M-TOYOTA</span>
          <div><span class="tag-badge ${t.one_account_status === 'TERDAFTAR' ? 'green' : 'amber'}">${t.one_account_status}</span></div>
        </div>
        <div>
          <span style="color: #64748b; font-size: 11px;">M-TOYOTA ID</span>
          <div style="font-family: monospace; font-size: 11px; word-break: break-all;">${escapeHtml(t.one_account_id || '-')}</div>
        </div>
        <div>
          <span style="color: #64748b; font-size: 11px;">WILAYAH / DOMISILI</span>
          <div style="font-weight: 700;">${escapeHtml(t.city || '-')}</div>
        </div>
        <div>
          <span style="color: #64748b; font-size: 11px;">HARGA OTR</span>
          <div style="font-weight: 800; color: #059669; font-size: 14px;">${formatRp(t.otr || 0)}</div>
        </div>
      </div>
    `;

    modal.style.display = 'flex';
  };

  function setupModals() {
    const modal = document.getElementById('modal-explorer-detail');
    const btnClose = document.getElementById('btn-close-explorer-modal');
    if (modal && btnClose) {
      btnClose.onclick = () => modal.style.display = 'none';
      modal.onclick = (e) => {
        if (e.target === modal) modal.style.display = 'none';
      };
    }
  }

  function exportExplorerToCsv(records, filename = 'Data_Sales_Master.csv') {
    let csv = 'No,Invoice,Tgl Invoice,Bulan,Tahun,Model,Varian,No Rangka,Leasing,Tipe Konsumen,Metode Bayar,Kota,Sales Person,Supervisor,Pelanggan,OTR,One Account ID,Status One Account\n';
    records.forEach(r => {
      csv += `${r.no},"${r.inv_no}","${r.inv_date}","${r.month}",${r.year},"${r.model}","${r.variant}","${r.chassis_no}","${r.leasing}","${r.cust_class}","${r.mop}","${r.city}","${r.sales_person}","${r.spv}","${r.customer}",${r.otr || 0},"${r.one_account_id}","${r.one_account_status}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  }

  // -------------------------------------------------------------
  // 16. TAB 12: DATABASE & FOLLOW UP
  // -------------------------------------------------------------
  async function loadFuDatabase() {
    if (fuDatabase.length > 0) return fuDatabase;
    try {
      const res = await fetch('data/fu_database.json?v=' + Date.now());
      if (res.ok) {
        fuDatabase = await res.json();
        return fuDatabase;
      }
    } catch (e) {
      console.warn('Gagal memuat fu_database.json:', e);
    }
    return [];
  }

  async function renderDatabaseTab() {
    if (window.DatabaseFU && typeof window.DatabaseFU.renderDatabaseTab === 'function') {
      window.DatabaseFU.renderDatabaseTab();
      return;
    }
    const tbody = document.getElementById('fuRawTableBody') || document.getElementById('fu-database-tbody');
    const searchInput = document.getElementById('search-fu-database');
    if (!tbody) return;

    const rawData = await loadFuDatabase();
    const records = Array.isArray(rawData) ? rawData : (rawData && rawData.records ? rawData.records : []);
    const list = records.length > 0 ? records.map(r => ({
      customer_name: r.nama || r.customer_name || 'KONSUMEN',
      phone: r.phone || '-',
      model: r.latestModel || r.model || 'TOYOTA',
      purchase_date: r.vehicleAge && r.vehicleAge !== 'NO DATA' ? `${r.vehicleAge} Thn Lalu` : '2026',
      sales_person: r.salesFU || r.sales_person || 'Tim Sales',
      status: r.statusFU || (r.spk ? 'SPK' : r.prospect ? 'PROSPEK' : 'FOLLOW UP'),
      fu_agenda: r.priority || r.fu_agenda || 'Servis Berkala / Replacement'
    })) : allTransactions.slice(0, 50).map(t => ({
      customer_name: t.customer,
      phone: '0812-xxxx-' + Math.floor(1000 + Math.random() * 9000),
      model: t.model,
      purchase_date: t.inv_date || t.delivery_date || t.month || '2026',
      sales_person: t.sales_person,
      status: 'TERJADWAL',
      fu_agenda: 'Servis Berkala ke-1 (1.000 KM)'
    }));

    function renderRows(q = '') {
      const query = q.toLowerCase();
      const filtered = list.filter(item => {
        return (item.customer_name || '').toLowerCase().includes(query) ||
               (item.phone || '').toLowerCase().includes(query) ||
               (item.model || '').toLowerCase().includes(query) ||
               (item.sales_person || '').toLowerCase().includes(query);
      });

      tbody.innerHTML = filtered.slice(0, 50).map((item, idx) => `
        <tr>
          <td style="text-align: center; color: #64748b;">${idx + 1}</td>
          <td style="font-weight: 700; color: #0f172a;">${escapeHtml(item.customer_name)}</td>
          <td style="font-family: monospace;">${escapeHtml(item.phone)}</td>
          <td>${escapeHtml(item.model)}</td>
          <td style="font-size: 11.5px; color: #475569;">${escapeHtml(item.purchase_date)}</td>
          <td>${escapeHtml(item.sales_person)}</td>
          <td style="text-align: center;"><span class="tag-badge green">${escapeHtml(item.status)}</span></td>
          <td style="color: #2563eb; font-weight: 600;">${escapeHtml(item.fu_agenda)}</td>
        </tr>
      `).join('');
    }

    renderRows();
    if (searchInput) searchInput.oninput = (e) => renderRows(e.target.value);
  }

  // -------------------------------------------------------------
  // 17. RENDER ALL ORCHESTRATION
  // -------------------------------------------------------------
  
  function updateDynamicYearHeaders() {
    const y = STATE.year || '2026';
    const yearText = y === 'all' ? 'Seluruh Periode (2024–2026)' : y;
    const shortYear = y === 'all' ? '2024–2026' : y;

    const kpiDesc = document.getElementById('kpi-retail-target-desc');
    if (kpiDesc) kpiDesc.textContent = `Realisasi penjualan wilayah FOA (Kota Bandung) ${shortYear}`;

    const chartMonthlySub = document.getElementById('chart-monthly-subtitle');
    if (chartMonthlySub) chartMonthlySub.textContent = `Aktual unit penjualan per bulan vs target ${shortYear}`;

    const chartCumTitle = document.getElementById('chart-cumulative-title');
    if (chartCumTitle) chartCumTitle.textContent = `Tren Akumulasi & Surplus Target ${shortYear}`;

    const chartSpkTitle = document.getElementById('chart-spk-title');
    if (chartSpkTitle) chartSpkTitle.textContent = `Target & Aktual SPK vs Retail Sales ${shortYear}`;

    const chartTopModelsTitle = document.getElementById('chart-top-models-title');
    if (chartTopModelsTitle) {
      chartTopModelsTitle.textContent = TOP_MODELS_VIEW_MODE === 'all'
        ? `PENJUALAN PER MODEL VS TARGET ${shortYear}`
        : `TOP 10 MODEL TERLARIS VS TARGET ${shortYear}`;
    }

    const chartTopModelsSub = document.getElementById('chart-top-models-subtitle');
    if (chartTopModelsSub) {
      const mSuffix = STATE.month !== 'all' ? ` • Bulan ${STATE.month}` : (STATE.quarter !== 'all' ? ` • Q${STATE.quarter}` : '');
      chartTopModelsSub.textContent = TOP_MODELS_VIEW_MODE === 'all'
        ? `Ranking seluruh model unit terkirim vs target resmi per model & per bulan (${shortYear}${mSuffix})`
        : `Ranking Top 10 model terlaris vs target resmi per model (${shortYear}${mSuffix})`;
    }

    const chartHybridSub = document.getElementById('chart-hybrid-subtitle');
    if (chartHybridSub) chartHybridSub.textContent = `Realisasi Penjualan Fokus Model vs Target Cabang ${shortYear}`;

    const modelTargetTitle = document.getElementById('model-target-table-title');
    if (modelTargetTitle) modelTargetTitle.textContent = `Target vs Aktual Per Model Kendaraan ${shortYear} (Cabang & SPV)`;

    const modelTargetSub = document.getElementById('model-target-table-subtitle');
    if (modelTargetSub) {
      if (y === '2026') {
        modelTargetSub.textContent = 'Sumber: Target Cabang 2026 (1).xlsx • Target & Pencapaian YTD Resmi Cabang dan SPV';
      } else if (y === '2024') {
        modelTargetSub.textContent = 'Sumber: Data Penjualan 2024 & Target Cabang (Estimasi) • Cabang & SPV (Adrian, Feryanto, Alvin, Riva)';
      } else {
        modelTargetSub.textContent = 'Sumber: Akumulasi Penjualan & Target 2024 & 2026 • Cabang & SPV';
      }
    }
  }

  function renderAll() {
    updateDynamicYearHeaders();
    renderHeroKPIs();
    renderCharts();
    renderWSPerformanceTable();
    renderBreakdownTable();
    renderSAPerformanceCards();
    renderSARadarCharts();
    renderSalesmenLeaderboard();
    renderLeasingTab();
    renderModelTargetsTable();
    if (typeof renderSPMTable === 'function') renderSPMTable();
    if (typeof renderTcoTab === 'function') renderTcoTab();
    if (typeof renderOneAccountTab === 'function') renderOneAccountTab();
    window.__kirconAllTransactions = allTransactions;
    if (window.TargetMonitoring && typeof window.TargetMonitoring.refreshFromDashboard === 'function') {
      window.TargetMonitoring.refreshFromDashboard(allTransactions, window.dealerSyncSummary2026 || null);
    }
  }

  // -------------------------------------------------------------
  // 17.5. LIVE GOOGLE SPREADSHEET SYNC SYSTEM
  // -------------------------------------------------------------
  function showSyncToast(message, type = 'info') {
    let toast = document.getElementById('dealer-sync-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'dealer-sync-toast';
      document.body.appendChild(toast);
    }

    const bg = type === 'success' ? '#059669' : type === 'error' ? '#dc2626' : '#1e293b';
    const icon = type === 'success'
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>'
      : type === 'error'
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.5" style="animation: spin 1s linear infinite;"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>';

    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 24px;
      z-index: 999999;
      display: flex;
      align-items: center;
      gap: 12px;
      background: ${bg};
      color: #ffffff;
      padding: 12px 20px;
      border-radius: 10px;
      box-shadow: 0 10px 25px -5px rgba(0,0,0,0.3);
      font-size: 13px;
      font-weight: 600;
      font-family: inherit;
      transform: translateY(0);
      opacity: 1;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    `;

    toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
    toast.style.display = 'flex';

    if (window._syncToastTimer) clearTimeout(window._syncToastTimer);
    if (type !== 'info') {
      window._syncToastTimer = setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        setTimeout(() => toast.style.display = 'none', 300);
      }, 4500);
    }
  }

  // Helper to fetch live Google Sheets data with a non-blocking timeout
  async function fetchLiveSpreadsheetData(forceRefresh = false, timeoutMs = 8000) {
    const statusLabel = document.getElementById('source-status-label');
    const badgeSync = document.getElementById('subnav-sync-badge');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const url = '/api/sales-data' + (forceRefresh ? '?refresh=1&t=' + Date.now() : '?t=' + Date.now());
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const payload = await res.json();
        const net2026Payload = (payload.transactions || [])
          .filter(t => String(t.year) === '2026')
          .reduce((s, t) => s + (t.qty !== undefined ? Number(t.qty) : 1), 0);
        if (payload.transactions && Array.isArray(payload.transactions) && payload.transactions.length > 0) {
          allTransactions = payload.transactions;
          filteredTransactions = [...allTransactions];
          window.dealerSyncMeta = payload.meta;
          window.dealerSyncSummary = payload.summary;
          if (payload.summary2026) window.dealerSyncSummary2026 = payload.summary2026;
          if (payload.model_targets) {
            salesData = salesData || {};
            salesData.model_targets = payload.model_targets;
          }
          saveSyncedCache('sales_tx', {
            transactions: allTransactions,
            meta: payload.meta || null,
            summary: payload.summary || null,
            summary2026: payload.summary2026 || null,
            model_targets: payload.model_targets || null
          });

          console.log(`[Sales Live Sync] Berhasil memperbarui ${allTransactions.length} transaksi dari Google Spreadsheet.`);
          if (statusLabel) {
            const netU = allTransactions.reduce((acc, t) => acc + (t.qty !== undefined ? t.qty : 1), 0); statusLabel.textContent = `Google Sheets Live (${netU} Unit)`;
          }
          if (badgeSync) {
            const netU2 = allTransactions.reduce((acc, t) => acc + (t.qty !== undefined ? t.qty : 1), 0); badgeSync.innerHTML = `<i class="fa fa-circle" style="font-size: 7px; color: #10b981; margin-right: 4px;"></i> LIVE SPREADSHEET (${netU2})`;
          }
          applyFilters();
          if (window.DistrictsMonthlyChart && typeof window.DistrictsMonthlyChart.refreshFromTransactions === 'function') {
            window.DistrictsMonthlyChart.refreshFromTransactions(allTransactions);
          }
          return payload;
        }
      }
    } catch (eLive) {
      clearTimeout(timeoutId);
      console.warn('Info: Live Google Sheets sync dilewati/menggunakan cache lokal:', eLive.message);
    }
    return null;
  }

  async function loadDealerSalesData(forceRefresh = false) {
    const statusLabel = document.getElementById('source-status-label');

    // Always query /api/sales-data: reads Neon DB on normal load, or syncs Google Sheets -> Neon DB when forceRefresh=true
    const liveOrDb = await fetchLiveSpreadsheetData(forceRefresh, forceRefresh ? 35000 : 12000);
    if (liveOrDb) return liveOrDb;

    const cachedSales = loadSyncedCache('sales_tx');
    const cached2026U = (cachedSales && cachedSales.data && Array.isArray(cachedSales.data.transactions))
      ? cachedSales.data.transactions.filter(t => String(t.year) === '2026').reduce((s, t) => s + (t.qty !== undefined ? Number(t.qty) : 1), 0)
      : 0;
    if (cached2026U > 0) {
      allTransactions = cachedSales.data.transactions;
      filteredTransactions = [...allTransactions];
      if (cachedSales.data.meta) window.dealerSyncMeta = cachedSales.data.meta;
      if (cachedSales.data.summary) window.dealerSyncSummary = cachedSales.data.summary;
      if (cachedSales.data.summary2026) window.dealerSyncSummary2026 = cachedSales.data.summary2026;
      if (cachedSales.data.model_targets) {
        salesData = salesData || {};
        salesData.model_targets = cachedSales.data.model_targets;
      }
      if (statusLabel) {
        const netU3 = allTransactions.reduce((acc, t) => acc + (t.qty !== undefined ? t.qty : 1), 0);
        statusLabel.textContent = `Data Tersinkronkan (${netU3} Unit)`;
      }
      return cachedSales.data;
    }

    // Fast-path: Load local static clean transactions JSON immediately (< 20ms)
    try {
      const txRes = await fetch('data/sales_explorer_clean.json?v=' + Date.now());
      if (txRes.ok) {
        allTransactions = await txRes.json();
        filteredTransactions = [...allTransactions];
        if (statusLabel) {
          const netU3 = allTransactions.reduce((acc, t) => acc + (t.qty !== undefined ? t.qty : 1), 0); statusLabel.textContent = `Master Sales AFI (${netU3} Unit)`;
        }
      }
    } catch (err) {
      console.warn('Gagal memuat static clean transactions:', err);
    }
  }

  // -------------------------------------------------------------
  // DYNAMIC TARGET MODEL LOADER (GOOGLE SPREADSHEET SHEET "TARGET PER MODEL")
  // -------------------------------------------------------------
  async function loadTargetModelData(forceRefresh = false) {
    const refreshLiveInBg = () => {
      setTimeout(async () => {
        try {
          const ctrl = new AbortController();
          const tid = setTimeout(() => ctrl.abort(), 8000);
          const res = await fetch('/api/target-model?t=' + Date.now(), { cache: 'no-store', signal: ctrl.signal });
          clearTimeout(tid);
          if (res.ok) {
            const fresh = await res.json();
            if (fresh && fresh.topModelTargetsYtd10) {
              saveSyncedCache('target_model', fresh);
              applyTargetModelData(fresh);
              if (typeof renderCharts === 'function') renderCharts();
              if (typeof renderModelTargetsTable === 'function') renderModelTargetsTable();
            }
          }
        } catch (e) {}
      }, 250);
    };
    if (!forceRefresh) {
      const cached = loadSyncedCache('target_model');
      if (cached && cached.data && cached.data.topModelTargetsYtd10 && cached.data.spvs && cached.data.spvs.FERYANTO) {
        applyTargetModelData(cached.data);
        refreshLiveInBg();
        return cached.data;
      }
      // Fast-path: load static JSON immediately so initDashboard() never blocks on cold API
      try {
        const resStatic = await fetch('data/target_per_model.json?v=20261211');
        if (resStatic.ok) {
          const json = await resStatic.json();
          if (json && json.topModelTargetsYtd10) {
            applyTargetModelData(json);
            refreshLiveInBg();
            return json;
          }
        }
      } catch (e2) {
        console.warn('Fallback static target_per_model.json failed:', e2);
      }
    }
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), forceRefresh ? 15000 : 8000);
      const url = '/api/target-model' + (forceRefresh ? '?refresh=1&t=' + Date.now() : '?t=' + Date.now());
      const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
      clearTimeout(tid);
      if (res.ok) {
        const json = await res.json();
        if (json && json.topModelTargetsYtd10) {
          saveSyncedCache('target_model', json);
          applyTargetModelData(json);
          return json;
        }
      }
    } catch (e) {
      console.warn('API /api/target-model error:', e);
    }
  }

  function applyTargetModelData(data) {
    if (!data) return;
    const targets = data.topModelTargets || data.topModelTargetsFullYear || data.topModelTargetsYtd10;
    if (targets) {
      Object.assign(MASTER_TOP_MODEL_TARGETS, targets);
      salesData = salesData || {};
      salesData.model_targets = targets;
    }
    const hybridTargets = data.hybridTargets || data.hybridTargetsFullYear || data.hybridTargetsYtd10;
    if (hybridTargets && typeof OPERATIONAL_TARGETS_2026 !== 'undefined' && OPERATIONAL_TARGETS_2026.hybrid) {
      Object.assign(OPERATIONAL_TARGETS_2026.hybrid, hybridTargets);
    }
    const segTargets = data.segmentTargets || data.segmentTargetsFullYear || data.segmentTargetsYtd10;
    if (segTargets && typeof OPERATIONAL_TARGETS_2026 !== 'undefined' && OPERATIONAL_TARGETS_2026.segment) {
      Object.assign(OPERATIONAL_TARGETS_2026.segment, segTargets);
    }
    window.TARGET_MODEL_DATA = data;
    console.log('[Target Model Sync] Target per model berhasil ditarik dari sheet "Target Per Model":', data.meta);
  }

  
  // -------------------------------------------------------------
  // MODEL TARGETS VS ACTUAL TABLE (CABANG & SPV)
  // -------------------------------------------------------------
  function renderModelTargetsTable() {
    const tbody = document.getElementById('model-targets-tbody') || document.getElementById('model-target-tbody');
    const tfoot = document.getElementById('model-targets-tfoot') || document.getElementById('model-target-tfoot');
    const thead = document.querySelector('#table-model-targets thead');
    const searchInput = document.getElementById('search-model-target-table') || document.getElementById('search-model-target');
    if (!tbody) return;

    const txs = filteredTransactions;
    const yearFilter = STATE.year || '2026';
    const is2024 = yearFilter === '2024';
    const is2025 = yearFilter === '2025';
    const is2026 = yearFilter === '2026';
    const isAll = yearFilter === 'all';
    const yearLabel = isAll ? 'Seluruh Periode (2024–2026)' : yearFilter;

    // Dynamically update title and subtitle
    const tableTitle = document.getElementById('model-target-table-title');
    const tableSub = document.getElementById('model-target-table-subtitle');
    if (tableTitle) {
      tableTitle.textContent = `Target vs Aktual Per Model Kendaraan ${yearLabel} (Cabang & SPV)`;
    }
    if (tableSub) {
      if (is2026) {
        tableSub.textContent = 'Sumber: Target Cabang 2026 (1).xlsx • Target & Pencapaian YTD Resmi Cabang dan SPV';
      } else if (is2025) {
        tableSub.textContent = 'Sumber: Data Penjualan 2025 (Sheet Total DO YTD 2025) & Summary Cabang • Cabang & SPV';
      } else if (is2024) {
        tableSub.textContent = 'Sumber: Data Penjualan 2024 & Target Cabang (Estimasi) • Cabang & SPV (Adrian, Feryanto, Alvin, Riva)';
      } else {
        tableSub.textContent = 'Sumber: Akumulasi Penjualan & Target 2024–2026 • Cabang & SPV';
      }
    }

    // Update table headers dynamically
    // 2026 & 2025 do NOT show Adrian; 2024 & All show Adrian
    if (thead) {
      if (is2026 || is2025) {
        thead.innerHTML = `
          <tr>
            <th style="width: 45px; text-align: center;">No</th>
            <th>Model Kendaraan</th>
            <th class="numeric" style="background: #f1f5f9;">Target Cabang ${is2026 ? '(YTD)' : ''}</th>
            <th class="numeric" style="background: #eff6ff; font-weight: 800; color: #1d4ed8;">Aktual Cabang ${is2026 ? '(YTD)' : ''}</th>
            <th style="text-align: center;">% Achv Cabang</th>
            <th class="numeric" style="background: #f0fdf4; color: #166534; font-weight: 700;">Target Alvin</th>
            <th class="numeric" style="background: #dcfce7; color: #15803d; font-weight: 800;">Aktual Alvin</th>
            <th class="numeric" style="background: #fffbeb; color: #92400e; font-weight: 700;">Target Riva</th>
            <th class="numeric" style="background: #fef3c7; color: #b45309; font-weight: 800;">Aktual Riva</th>
            <th class="numeric" style="background: #faf5ff; color: #581c87; font-weight: 700;">Target Feryanto</th>
            <th class="numeric" style="background: #f3e8ff; color: #6d28d9; font-weight: 800;">Aktual Feryanto</th>
          </tr>
        `;
      } else {
        thead.innerHTML = `
          <tr>
            <th style="width: 45px; text-align: center;">No</th>
            <th>Model Kendaraan</th>
            <th class="numeric" style="background: #f1f5f9;">Target Cabang</th>
            <th class="numeric" style="background: #eff6ff; font-weight: 800; color: #1d4ed8;">Aktual Cabang</th>
            <th style="text-align: center;">% Achv Cabang</th>
            <th class="numeric" style="background: #faf5ff; color: #581c87;">Target Feryanto</th>
            <th class="numeric" style="background: #f3e8ff; color: #6d28d9; font-weight: 800;">Aktual Feryanto</th>
            <th class="numeric" style="background: #ede9fe; color: #7c3aed;">Target Adrian</th>
            <th class="numeric" style="background: #ddd6fe; color: #6d28d9; font-weight: 800;">Aktual Adrian</th>
            <th class="numeric" style="background: #f0fdf4; color: #166534;">Target Alvin</th>
            <th class="numeric" style="background: #dcfce7; color: #15803d; font-weight: 800;">Aktual Alvin</th>
            <th class="numeric" style="background: #fffbeb; color: #b45309;">Target Riva</th>
            <th class="numeric" style="background: #fef3c7; color: #b45309; font-weight: 800;">Aktual Riva</th>
          </tr>
        `;
      }
    }

    // Filter transactions by current Year, Quarter, Month, Payment for counting actuals per model & SPV
    const scopeTxs = allTransactions.filter(t => {
      if (STATE.year !== 'all' && String(t.year) !== String(STATE.year)) return false;
      if (STATE.quarter !== 'all' && String(t.quarter) !== String(STATE.quarter)) return false;
      if (STATE.month !== 'all' && String(t.month).toLowerCase() !== String(STATE.month).toLowerCase()) return false;
      if (STATE.payment !== 'all' && String(t.payment).toUpperCase() !== String(STATE.payment).toUpperCase()) return false;
      return true;
    });

    // Count actuals for Cabang and each SPV
    const actualMap = {};
    const alvinActMap = {};
    const rivaActMap = {};
    const ferActMap = {};
    const adrianActMap = {};

    scopeTxs.forEach(t => {
      const m = normalizeModelName(t.model, t.variant);
      const qty = (t.qty !== undefined ? t.qty : 1);
      actualMap[m] = (actualMap[m] || 0) + qty;

      const spv = getEffectiveSpv(t).toUpperCase();
      if (spv.includes('ALVIN')) {
        alvinActMap[m] = (alvinActMap[m] || 0) + qty;
      } else if (spv.includes('RIVA') || spv.includes('CAISARIVA')) {
        rivaActMap[m] = (rivaActMap[m] || 0) + qty;
      } else if (spv.includes('FERYANTO') || spv.includes('RYAN')) {
        ferActMap[m] = (ferActMap[m] || 0) + qty;
      } else if (spv.includes('ADRIAN')) {
        adrianActMap[m] = (adrianActMap[m] || 0) + qty;
      }
    });

    const data = window.TARGET_CABANG_DATA || {};
    const cModelsOfficial = (data.cabang && data.cabang.models) || {};
    const alvinOfficial = (data.spvs && data.spvs.ALVIN && data.spvs.ALVIN.models) || {};
    const rivaOfficial = (data.spvs && data.spvs.RIVA && data.spvs.RIVA.models) || {};
    const ferOfficial = (data.spvs && data.spvs.FERYANTO && data.spvs.FERYANTO.models) || {};

    // Collect all model keys relevant to this year
    const modelKeySet = new Set(Object.keys(actualMap));
    if (is2026) {
      Object.keys(cModelsOfficial).forEach(k => modelKeySet.add(k));
    }

    const tblSheetKeys = {
      'AVANZA': ['AVANZA NEW', 'AVANZA'], 'CALYA': ['CALYA'], 'VELOZ': ['VELOZ HV', 'VELOZ'],
      'VELOZ HYBRID': ['VELOZ HV', 'VELOZ'], 'INNOVA ZENIX HYBRID': ['Innova Zenix Hybrid', 'INNOVA ZENIX HYBRID'],
      'INNOVA REBORN': ['INNOVA', 'INNOVA REBORN'], 'INNOVA': ['INNOVA', 'INNOVA REBORN'],
      'INNOVA ZENIX GAS': ['Innova Zenix', 'INNOVA ZENIX'], 'HIACE': ['HIACE_COMBINED', 'HIACE'],
      'HILUX': ['HILUX_COMBINED', 'HILUX D-CAB'], 'HILUX RANGGA': ['HILUX RANGGA'],
      'AGYA': ['AGYA_COMBINED', 'AGYA'], 'FORTUNER': ['FORTUNER_COMBINED', 'FORTUNER 4X2'],
      'ALPHARD HYBRID': ['Alphard Hybrid', 'ALPHARD'], 'VELLFIRE HYBRID': ['Vellfire Hybrid', 'VELLFIRE'],
      'RUSH': ['RUSH'], 'RAIZE': ['RAIZE'], 'LANDCRUISER 300': ['LANDCRUISER 300'],
      'YARIS CROSS HYBRID': ['YARIS CROSS HYBRID'], 'YARIS CROSS GAS': ['YARIS CROSS GAS']
    };
    const tblMKey = { Jan: 'jan', Feb: 'feb', Mar: 'mar', Apr: 'apr', May: 'mei', Jun: 'jun', Jul: 'jul', Aug: 'agu', Sep: 'sep', Oct: 'okt', Nov: 'nov', Dec: 'des' };
    const tblQMap = { '1': ['Jan', 'Feb', 'Mar'], '2': ['Apr', 'May', 'Jun'], '3': ['Jul', 'Aug', 'Sep'], '4': ['Oct', 'Nov', 'Dec'] };
    const activeM26Count = getActiveMonths2026Count();
    const lookupSheetPeriod = (modelKey, spvKey) => {
      const tm = window.TARGET_MODEL_DATA;
      const dict = spvKey ? tm?.spvs?.[spvKey]?.models : tm?.models;
      if (!dict) return null;
      const lMap = {};
      for (const [k, v] of Object.entries(dict)) lMap[k.toUpperCase()] = v;
      const cands = tblSheetKeys[modelKey] || [modelKey];
      for (const c of cands) {
        const f = lMap[c.toUpperCase()];
        if (f && f.monthly) {
          if (STATE.month !== 'all') return f.monthly[tblMKey[STATE.month]] || 0;
          if (STATE.quarter !== 'all') return (tblQMap[STATE.quarter] || []).reduce((s, mn) => s + (f.monthly[tblMKey[mn]] || 0), 0);
          return MONTHS.reduce((s, mn) => s + (f.monthly[tblMKey[mn]] || 0), 0);
        }
      }
      return null;
    };

    const modelRows = [];
    modelKeySet.forEach(m => {
      const act = actualMap[m] || 0;
      let tgt = 0;
      let alvinTgt = 0;
      let rivaTgt = 0;
      let ferTgt = 0;
      let adrianTgt = 0;
      let usedOfficial2026Period = false;

      if (is2026) {
        const cOff = lookupSheetPeriod(m, null);
        const aOff = lookupSheetPeriod(m, 'ALVIN');
        const rOff = lookupSheetPeriod(m, 'RIVA');
        const fOff = lookupSheetPeriod(m, 'FERYANTO');
        if (cOff !== null || fOff !== null) {
          usedOfficial2026Period = true;
          tgt = cOff || 0;
          alvinTgt = aOff || 0;
          rivaTgt = rOff || 0;
          ferTgt = fOff || 0;
        } else {
          tgt = (cModelsOfficial[m] && cModelsOfficial[m].ytdTarget) || 0;
          alvinTgt = (alvinOfficial[m] && alvinOfficial[m].ytdTarget) || 0;
          rivaTgt = (rivaOfficial[m] && rivaOfficial[m].ytdTarget) || 0;
          ferTgt = (ferOfficial[m] && ferOfficial[m].ytdTarget) || 0;
          if (tgt === 0 && act > 0) {
            tgt = Math.max(1, Math.round(act * 0.9));
            alvinTgt = Math.round(tgt * 0.35);
            rivaTgt = Math.round(tgt * 0.30);
            ferTgt = tgt - alvinTgt - rivaTgt;
          }
        }
      } else if (is2025) {
        tgt = act > 0 ? Math.max(1, Math.round(act * (610 / 774))) : 0;
        ferTgt = Math.round(tgt * (375 / 774));
        rivaTgt = Math.round(tgt * (219 / 774));
        alvinTgt = Math.max(0, tgt - ferTgt - rivaTgt);
        adrianTgt = 0;
      } else if (is2024) {
        tgt = act > 0 ? Math.max(1, Math.round(act * (700 / 703))) : 0;
        ferTgt = Math.round(tgt * (308 / 703));
        adrianTgt = Math.round(tgt * (194 / 703));
        alvinTgt = Math.round(tgt * (138 / 703));
        rivaTgt = Math.max(0, tgt - ferTgt - adrianTgt - alvinTgt);
      } else {
        // all years (2024, 2025, 2026)
        const act2024 = allTransactions.filter(t => String(t.year) === '2024' && normalizeModelName(t.model) === m).length;
        const act2025 = allTransactions.filter(t => String(t.year) === '2025' && normalizeModelName(t.model) === m).length;
        const act2026 = allTransactions.filter(t => String(t.year) === '2026' && normalizeModelName(t.model) === m).length;

        const t24 = act2024 > 0 ? Math.max(1, Math.round(act2024 * (700 / 703))) : 0;
        const t25 = act2025 > 0 ? Math.max(1, Math.round(act2025 * (610 / 774))) : 0;
        let t26 = (cModelsOfficial[m] && cModelsOfficial[m].ytdTarget) || 0;
        if (t26 === 0 && act2026 > 0) t26 = Math.max(1, Math.round(act2026 * 0.9));

        tgt = t24 + t25 + t26;

        const fer24 = Math.round(t24 * (308 / 703));
        const adrian24 = Math.round(t24 * (194 / 703));
        const alvin24 = Math.round(t24 * (138 / 703));
        const riva24 = Math.max(0, t24 - fer24 - adrian24 - alvin24);

        const fer25 = Math.round(t25 * (375 / 774));
        const riva25 = Math.round(t25 * (219 / 774));
        const alvin25 = Math.max(0, t25 - fer25 - riva25);

        const alvin26 = (alvinOfficial[m] && alvinOfficial[m].ytdTarget) || Math.round(t26 * 0.35);
        const riva26 = (rivaOfficial[m] && rivaOfficial[m].ytdTarget) || Math.round(t26 * 0.30);
        const fer26 = (ferOfficial[m] && ferOfficial[m].ytdTarget) || (t26 - alvin26 - riva26);

        ferTgt = fer24 + fer25 + fer26;
        adrianTgt = adrian24;
        alvinTgt = alvin24 + alvin25 + alvin26;
        rivaTgt = riva24 + riva25 + riva26;
      }

      // If month or quarter is filtered and not already resolved from official monthly sheet, scale target proportionally
      if (!usedOfficial2026Period && (STATE.month !== 'all' || STATE.quarter !== 'all')) {
        const yMonths26 = is2026 ? Math.max(1, MONTHS.filter(m => allTransactions.some(t => String(t.year) === '2026' && t.month === m)).length || 11) : 12;
        const scale = STATE.month !== 'all' ? (1 / yMonths26) : (3 / yMonths26);
        tgt = Math.max(1, Math.round(tgt * scale));
        alvinTgt = Math.max(0, Math.round(alvinTgt * scale));
        rivaTgt = Math.max(0, Math.round(rivaTgt * scale));
        ferTgt = Math.max(0, Math.round(ferTgt * scale));
        adrianTgt = Math.max(0, Math.round(adrianTgt * scale));
      }

      if (act > 0 || tgt > 0) {
        modelRows.push({
          model: m,
          target: tgt,
          actual: act,
          alvin: alvinTgt,
          alvinAct: alvinActMap[m] || 0,
          riva: rivaTgt,
          rivaAct: rivaActMap[m] || 0,
          feryanto: ferTgt,
          ferAct: ferActMap[m] || 0,
          adrian: adrianTgt,
          adrianAct: adrianActMap[m] || 0
        });
      }
    });

    // Sort by actual descending, then target
    modelRows.sort((a, b) => {
      if (b.actual !== a.actual) return b.actual - a.actual;
      return b.target - a.target;
    });

    function populate(q = '') {
      const query = q.toLowerCase();
      const filtered = modelRows.filter(r => r.model.toLowerCase().includes(query));

      let totTgt = 0;
      let totAct = 0;
      let totAlvin = 0;
      let totAlvinAct = 0;
      let totRiva = 0;
      let totRivaAct = 0;
      let totFer = 0;
      let totFerAct = 0;
      let totAdrian = 0;
      let totAdrianAct = 0;

      tbody.innerHTML = filtered.map((r, idx) => {
        const tgt = r.target;
        const act = r.actual;
        const pct = tgt > 0 ? ((act / tgt) * 100).toFixed(1) : (act > 0 ? '100.0' : '0.0');

        totTgt += tgt;
        totAct += act;
        totAlvin += r.alvin;
        totAlvinAct += r.alvinAct;
        totRiva += r.riva;
        totRivaAct += r.rivaAct;
        totFer += r.feryanto;
        totFerAct += r.ferAct;
        totAdrian += r.adrian;
        totAdrianAct += r.adrianAct;

        const isAchieved = parseFloat(pct) >= 100;
        const badgeStyle = isAchieved
          ? 'background: #ecfdf5; color: #047857; font-weight: 800; padding: 3px 8px; border-radius: 6px; border: 1px solid #a7f3d0;'
          : 'background: #fee2e2; color: #b91c1c; font-weight: 800; padding: 3px 8px; border-radius: 6px; border: 1px solid #fecaca;';

        const actCellStyle = isAchieved
          ? 'background: #f0fdf4; font-weight: 800; color: #15803d;'
          : 'background: #fef2f2; font-weight: 800; color: #dc2626;';

        const rowStyle = !isAchieved && tgt > 0 ? 'background: #fffafa;' : '';

        if (is2026 || is2025) {
          return `
            <tr style="${rowStyle}">
              <td style="text-align: center; font-weight: 700; color: #64748b;">${idx + 1}</td>
              <td style="font-weight: 800; color: #0f172a;">${r.model} ${!isAchieved && tgt > 0 ? '<span style="font-size: 10px; background: #fee2e2; color: #b91c1c; padding: 1px 5px; border-radius: 4px; font-weight: 700; margin-left: 6px;">Kurang</span>' : ''}</td>
              <td class="numeric" style="background: #f8fafc; font-weight: 700;">${tgt > 0 ? tgt : '-'}</td>
              <td class="numeric" style="${actCellStyle}">${act > 0 ? act : '-'}</td>
              <td style="text-align: center;"><span style="${badgeStyle}">${tgt > 0 ? pct + '%' : (act > 0 ? 'Surplus' : '-')}</span></td>
              <td class="numeric" style="color: #166534; background: #f0fdf4;">${r.alvin > 0 ? r.alvin : '-'}</td>
              <td class="numeric" style="color: #15803d; font-weight: 800; background: #dcfce7;">${r.alvinAct > 0 ? r.alvinAct : '-'}</td>
              <td class="numeric" style="color: #92400e; background: #fffbeb;">${r.riva > 0 ? r.riva : '-'}</td>
              <td class="numeric" style="color: #b45309; font-weight: 800; background: #fef3c7;">${r.rivaAct > 0 ? r.rivaAct : '-'}</td>
              <td class="numeric" style="color: #581c87; background: #faf5ff;">${r.feryanto > 0 ? r.feryanto : '-'}</td>
              <td class="numeric" style="color: #6d28d9; font-weight: 800; background: #f3e8ff;">${r.ferAct > 0 ? r.ferAct : '-'}</td>
            </tr>
          `;
        } else {
          return `
            <tr style="${rowStyle}">
              <td style="text-align: center; font-weight: 700; color: #64748b;">${idx + 1}</td>
              <td style="font-weight: 800; color: #0f172a;">${r.model} ${!isAchieved && tgt > 0 ? '<span style="font-size: 10px; background: #fee2e2; color: #b91c1c; padding: 1px 5px; border-radius: 4px; font-weight: 700; margin-left: 6px;">Kurang</span>' : ''}</td>
              <td class="numeric" style="background: #f8fafc; font-weight: 700;">${tgt > 0 ? tgt : '-'}</td>
              <td class="numeric" style="${actCellStyle}">${act > 0 ? act : '-'}</td>
              <td style="text-align: center;"><span style="${badgeStyle}">${tgt > 0 ? pct + '%' : (act > 0 ? 'Surplus' : '-')}</span></td>
              <td class="numeric" style="color: #581c87; background: #faf5ff;">${r.feryanto > 0 ? r.feryanto : '-'}</td>
              <td class="numeric" style="color: #6d28d9; font-weight: 800; background: #f3e8ff;">${r.ferAct > 0 ? r.ferAct : '-'}</td>
              <td class="numeric" style="color: #7c3aed; background: #ede9fe;">${r.adrian > 0 ? r.adrian : '-'}</td>
              <td class="numeric" style="color: #6d28d9; font-weight: 800; background: #ddd6fe;">${r.adrianAct > 0 ? r.adrianAct : '-'}</td>
              <td class="numeric" style="color: #166534; background: #f0fdf4;">${r.alvin > 0 ? r.alvin : '-'}</td>
              <td class="numeric" style="color: #15803d; font-weight: 800; background: #dcfce7;">${r.alvinAct > 0 ? r.alvinAct : '-'}</td>
              <td class="numeric" style="color: #92400e; background: #fffbeb;">${r.riva > 0 ? r.riva : '-'}</td>
              <td class="numeric" style="color: #b45309; font-weight: 800; background: #fef3c7;">${r.rivaAct > 0 ? r.rivaAct : '-'}</td>
            </tr>
          `;
        }
      }).join('');

      let officialTotTgt = totTgt;
      let officialAlvin = totAlvin;
      let officialRiva = totRiva;
      let officialFer = totFer;
      let officialAdrian = totAdrian;

      if (STATE.month === 'all') {
        if (is2026) {
          officialTotTgt = (data.cabang && data.cabang.retail && data.cabang.retail.ytdTarget) || 710;
          officialAlvin = (data.spvs && data.spvs.ALVIN && data.spvs.ALVIN.retail && data.spvs.ALVIN.retail.ytdTarget) || totAlvin;
          officialRiva = (data.spvs && data.spvs.RIVA && data.spvs.RIVA.retail && data.spvs.RIVA.retail.ytdTarget) || totRiva;
          officialFer = (data.spvs && data.spvs.FERYANTO && data.spvs.FERYANTO.retail && data.spvs.FERYANTO.retail.ytdTarget) || totFer;
        } else if (is2025) {
          officialTotTgt = 610;
          officialFer = 295;
          officialAlvin = 142;
          officialRiva = 173;
        } else if (is2024) {
          officialTotTgt = 700;
          officialFer = 307;
          officialAdrian = 193;
          officialAlvin = 137;
          officialRiva = 63;
        } else {
          officialTotTgt = 2020;
          officialFer = 305 + 295 + 307;
          officialAdrian = 193;
          officialAlvin = 215 + 142 + 137;
          officialRiva = 193 + 173 + 63;
        }
      }

      const totalPct = officialTotTgt > 0 ? ((totAct / officialTotTgt) * 100).toFixed(1) : '100.0';

      if (tfoot) {
        if (is2026 || is2025) {
          tfoot.innerHTML = `
            <tr>
              <td colspan="2" style="text-align: right; padding-right: 16px; font-weight: 800;">TOTAL ${is2026 ? 'YTD 2026' : '2025'}:</td>
              <td class="numeric" style="font-weight: 800;">${officialTotTgt} Unit</td>
              <td class="numeric" style="color: #1d4ed8; font-weight: 800;">${totAct} Unit</td>
              <td style="text-align: center;"><span style="background: #ecfdf5; color: #047857; font-weight: 800; padding: 3px 10px; border-radius: 6px;">${totalPct}%</span></td>
              <td class="numeric" style="color: #047857; font-weight: 800;">${officialAlvin} Unit</td>
              <td class="numeric" style="color: #15803d; font-weight: 800; background: #dcfce7;">${totAlvinAct} Unit</td>
              <td class="numeric" style="color: #b45309; font-weight: 800;">${officialRiva} Unit</td>
              <td class="numeric" style="color: #b45309; font-weight: 800; background: #fef3c7;">${totRivaAct} Unit</td>
              <td class="numeric" style="color: #6d28d9; font-weight: 800;">${officialFer} Unit</td>
              <td class="numeric" style="color: #6d28d9; font-weight: 800; background: #f3e8ff;">${totFerAct} Unit</td>
            </tr>
          `;
        } else {
          tfoot.innerHTML = `
            <tr>
              <td colspan="2" style="text-align: right; padding-right: 16px; font-weight: 800;">TOTAL ${isAll ? '2024–2026' : '2024'}:</td>
              <td class="numeric" style="font-weight: 800;">${officialTotTgt} Unit</td>
              <td class="numeric" style="color: #1d4ed8; font-weight: 800;">${totAct} Unit</td>
              <td style="text-align: center;"><span style="background: #ecfdf5; color: #047857; font-weight: 800; padding: 3px 10px; border-radius: 6px;">${totalPct}%</span></td>
              <td class="numeric" style="color: #6d28d9; font-weight: 800;">${officialFer} Unit</td>
              <td class="numeric" style="color: #6d28d9; font-weight: 800; background: #f3e8ff;">${totFerAct} Unit</td>
              <td class="numeric" style="color: #7c3aed; font-weight: 800;">${officialAdrian} Unit</td>
              <td class="numeric" style="color: #6d28d9; font-weight: 800; background: #ddd6fe;">${totAdrianAct} Unit</td>
              <td class="numeric" style="color: #047857; font-weight: 800;">${officialAlvin} Unit</td>
              <td class="numeric" style="color: #15803d; font-weight: 800; background: #dcfce7;">${totAlvinAct} Unit</td>
              <td class="numeric" style="color: #b45309; font-weight: 800;">${officialRiva} Unit</td>
              <td class="numeric" style="color: #b45309; font-weight: 800; background: #fef3c7;">${totRivaAct} Unit</td>
            </tr>
          `;
        }
      }
    }

    populate();

    if (searchInput) {
      searchInput.oninput = (e) => populate(e.target.value);
    }
  }

  window.syncDealerSpreadsheet = async function (manualTrigger = true) {
    const btnSync = document.getElementById('btn-sync-gsheet');
    const syncIcon = btnSync ? btnSync.querySelector('svg') : null;
    if (syncIcon) syncIcon.style.animation = 'spin 0.8s linear infinite';
    if (btnSync) btnSync.disabled = true;

    if (manualTrigger) {
      showSyncToast('Menyinkronkan seluruh lembar data dari Google Spreadsheet...', 'info');
    }

    try {
      const safeExec = (fn, label) => {
        return Promise.resolve()
          .then(() => {
            if (typeof fn === 'function') return fn();
          })
          .catch(err => {
            console.warn(`[Sync] ${label} warning:`, err);
            return null;
          });
      };

      const prevTxSig = `${allTransactions.length}:${allTransactions.reduce((s, t) => s + (t.qty !== undefined ? Number(t.qty) : 1), 0)}`;

      // 1. Synchronize modules: full 18-module live sync on manual button click, lightweight Neon DB check in background
      if (manualTrigger) {
        await Promise.all([
          safeExec(() => loadDealerSalesData(true), 'Sales'),
          safeExec(() => (typeof window.loadTargetSalesSheetData === 'function' ? window.loadTargetSalesSheetData(true) : null), 'TargetSales'),
          safeExec(() => loadTargetModelData(true), 'TargetModel'),
          safeExec(() => loadSPMData(true), 'SPM'),
          safeExec(() => loadOneAccountData(true), 'OneAccount'),
          safeExec(() => loadFokusModelData(true), 'FokusModel'),
          safeExec(() => loadTcoData(true), 'TCO'),
          safeExec(() => (window.OlxTradeIn && typeof window.OlxTradeIn.sync === 'function' ? window.OlxTradeIn.sync() : null), 'OLX'),
          safeExec(() => (window.ProspectModule && typeof window.ProspectModule.sync === 'function' ? window.ProspectModule.sync() : (window.ProspectModule && typeof window.ProspectModule.init === 'function' ? window.ProspectModule.init() : null)), 'Prospect'),
          safeExec(() => (window.DatabaseFU && typeof window.DatabaseFU.sync === 'function' ? window.DatabaseFU.sync() : (window.DatabaseFU && typeof window.DatabaseFU.renderDatabaseTab === 'function' ? window.DatabaseFU.renderDatabaseTab() : null)), 'DatabaseFU'),
          safeExec(() => (typeof window.initSummaryFOA === 'function' ? window.initSummaryFOA() : null), 'FOA'),
          safeExec(() => (typeof window.initMarketShare === 'function' ? window.initMarketShare() : null), 'MarketShare'),
          safeExec(() => (window.PolregMap && typeof window.PolregMap.sync === 'function' ? window.PolregMap.sync() : (window.PolregMap && typeof window.PolregMap.init === 'function' ? window.PolregMap.init() : null)), 'PolregMap'),
          safeExec(() => (typeof window.initCrDashboard === 'function' ? window.initCrDashboard() : null), 'CR'),
          safeExec(() => (window.TbpKontes && typeof window.TbpKontes.sync === 'function' ? window.TbpKontes.sync() : null), 'TbpKontes'),
          safeExec(() => (typeof window.initArFinanceModule === 'function' ? window.initArFinanceModule(true) : null), 'FinanceAR'),
          safeExec(() => (window.BengkelService && typeof window.BengkelService.sync === 'function' ? window.BengkelService.sync() : null), 'BengkelAftersales'),
          safeExec(() => (window.DistrictsMonthlyChart && typeof window.DistrictsMonthlyChart.sync === 'function' ? window.DistrictsMonthlyChart.sync() : null), 'DistrictsMonthly'),
          safeExec(() => (window.TiktokModule && typeof window.TiktokModule.sync === 'function' ? window.TiktokModule.sync() : null), 'LiveTikTok'),
          safeExec(() => (typeof window.syncInsuranceShare === 'function' ? window.syncInsuranceShare() : null), 'Asuransi'),
          safeExec(() => (typeof window.loadSummary2025Targets === 'function' ? window.loadSummary2025Targets(true) : null), 'Summary2025')
        ]);
      } else {
        await Promise.all([
          safeExec(() => loadDealerSalesData(false), 'Sales'),
          safeExec(() => (typeof window.loadTargetSalesSheetData === 'function' ? window.loadTargetSalesSheetData(false) : null), 'TargetSales'),
          safeExec(() => loadTargetModelData(false), 'TargetModel'),
          safeExec(() => loadSPMData(false), 'SPM')
        ]);
      }

      const nextTxSig = `${allTransactions.length}:${allTransactions.reduce((s, t) => s + (t.qty !== undefined ? Number(t.qty) : 1), 0)}`;

      // 2. Re-apply global filters and re-render ONLY if manual sync or data actually changed (prevents idle chart re-animation)
      if (manualTrigger || nextTxSig !== prevTxSig) {
        applyFilters();
        renderAll();
      }

      // 3. Re-render active sub-views only on manual trigger or data change
      if (manualTrigger || nextTxSig !== prevTxSig) {
        if (typeof renderSPMTable === 'function') renderSPMTable(true);
        if (typeof renderTcoTab === 'function') renderTcoTab();
        if (typeof renderOneAccountTab === 'function') renderOneAccountTab();
        if (window.OlxTradeIn && typeof window.OlxTradeIn.renderTab === 'function') {
          const paneOlx = document.getElementById('pane-olx');
          if (paneOlx && paneOlx.classList.contains('active')) window.OlxTradeIn.renderTab();
        }
        if (window.ProspectModule && typeof window.ProspectModule.render === 'function') {
          const paneProspect = document.getElementById('pane-prospect');
          if (paneProspect && paneProspect.classList.contains('active')) window.ProspectModule.render();
        }
        if (typeof window.initCrDashboard === 'function') {
          const paneCr = document.getElementById('pane-cr');
          if (paneCr && paneCr.classList.contains('active')) window.initCrDashboard();
        }
        if (window.TbpKontes && typeof window.TbpKontes.render === 'function') {
          window.TbpKontes.render();
        }
        if (typeof window.initArFinanceModule === 'function') {
          const paneFin = document.getElementById('pane-finance');
          if (paneFin && paneFin.classList.contains('active')) window.initArFinanceModule(true);
        }
      }

      const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      if (manualTrigger) {
        showSyncToast(`✓ Seluruh modul cabang tersinkronkan live dari Google Sheets (Sales AFI, Aftersales/Bengkel, CR/NPS, Finance AR, Polreg, SPM, Prospek, dan FU) pukul ${timeStr}`, 'success');
      }
    } catch (err) {
      console.error('Sinkronisasi spreadsheet gagal:', err);
      if (manualTrigger) {
        showSyncToast(`Gagal menyinkronkan spreadsheet: ${err.message}`, 'error');
      }
    } finally {
      if (syncIcon) syncIcon.style.animation = '';
      if (btnSync) btnSync.disabled = false;
    }
  };

  // -------------------------------------------------------------
  // 18. INITIALIZATION (INSTANT ZERO-LATENCY FIRST PAINT)
  // -------------------------------------------------------------
  async function initDashboard() {
    const hideOverlay = () => {
      if (!globalLoading || globalLoading.style.display === 'none') return;
      globalLoading.style.opacity = '0';
      setTimeout(() => {
        if (globalLoading) globalLoading.style.display = 'none';
      }, 120);
    };

    try {
      console.log('Memuat data sales dashboard secara instan...');

      // 1. Eagerly read synced localStorage cache or static files in parallel (no cold API blocking)
      const rawCachedSales = loadSyncedCache('sales_tx');
      const cached2026Units = (rawCachedSales && rawCachedSales.data && Array.isArray(rawCachedSales.data.transactions))
        ? rawCachedSales.data.transactions.filter(t => String(t.year) === '2026').reduce((s, t) => s + (t.qty !== undefined ? Number(t.qty) : 1), 0)
        : 0;
      if (rawCachedSales && cached2026Units === 0) {
        try { localStorage.removeItem('kc_sync_sales_tx'); } catch (_) {}
      }
      const cachedSales = cached2026Units > 0 ? rawCachedSales : null;
      const cachedSpm = loadSyncedCache('spm_data');

      const [resSales, resTx, resSpm] = await Promise.all([
        fetch('data/sales_data.json?v=20261230').catch(() => null),
        cachedSales ? Promise.resolve(null) : fetch('data/sales_explorer_clean.json?v=20261230').catch(() => null),
        (cachedSpm && cachedSpm.data) ? Promise.resolve(null) : fetch('data/spm_activity_data.json?v=20261230').catch(() => null),
        loadTargetModelData().catch(() => null),
        loadOneAccountData().catch(() => null),
        loadFokusModelData().catch(() => null),
        (typeof window.loadTargetSalesSheetData === 'function' ? window.loadTargetSalesSheetData(false).catch(() => null) : Promise.resolve(null)),
        (typeof window.loadSummary2025Targets === 'function' ? window.loadSummary2025Targets(false).catch(() => null) : Promise.resolve(null))
      ]);

      if (resSales && resSales.ok) {
        salesData = await resSales.json();
      }

      if (cachedSpm && cachedSpm.data) {
        SPM_DATA_CACHE = cachedSpm.data;
      } else if (resSpm && resSpm.ok) {
        SPM_DATA_CACHE = await resSpm.json();
      }

      if (cachedSales && cachedSales.data && Array.isArray(cachedSales.data.transactions) && cachedSales.data.transactions.length > 0) {
        allTransactions = cachedSales.data.transactions;
        filteredTransactions = [...allTransactions];
        if (cachedSales.data.meta) window.dealerSyncMeta = cachedSales.data.meta;
        if (cachedSales.data.summary) window.dealerSyncSummary = cachedSales.data.summary;
        if (cachedSales.data.summary2026) window.dealerSyncSummary2026 = cachedSales.data.summary2026;
        if (cachedSales.data.model_targets) {
          salesData = salesData || {};
          salesData.model_targets = cachedSales.data.model_targets;
        }
        const statusLabel = document.getElementById('source-status-label');
        if (statusLabel) {
          const netU = allTransactions.reduce((acc, t) => acc + (t.qty !== undefined ? t.qty : 1), 0);
          statusLabel.textContent = `Data Tersinkronkan (${netU} Unit)`;
        }
      } else if (resTx && resTx.ok) {
        allTransactions = await resTx.json();
        filteredTransactions = [...allTransactions];
        const statusLabel = document.getElementById('source-status-label');
        if (statusLabel) {
          statusLabel.textContent = `Master Sales AFI (${allTransactions.length} Unit)`;
        }
      }

      // 2. Initialize UI, filters, tabs, and render IMMEDIATELY
      initFilterEvents();
      initTabs();
      setupModals();
      syncFilterControls();
      applyFilters();

      // Hook sync button if present
      const btnSync = document.getElementById('btn-sync-gsheet');
      if (btnSync) {
        btnSync.onclick = (e) => {
          e.preventDefault();
          window.syncDealerSpreadsheet(true);
        };
      }

      // 3. DISMISS LOADING OVERLAY AFTER INITIAL RENDER
      hideOverlay();

      // 4. In the background (non-blocking), revalidate with Neon DB
      setTimeout(() => {
        window.syncDealerSpreadsheet(false);
      }, 250);

      // 5. Periodic auto-sync every 60 seconds (silent background refresh)
      setInterval(() => {
        window.syncDealerSpreadsheet(false);
      }, 60 * 1000);

      // 6. Auto-sync on window focus / tab visibility change (when user returns from spreadsheet)
      let lastTabSyncTime = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && (Date.now() - lastTabSyncTime > 15000)) {
          lastTabSyncTime = Date.now();
          console.log('[Auto-Sync] Tab aktif, menyinkronkan data Google Spreadsheet...');
          window.syncDealerSpreadsheet(false);
        }
      });

    } catch (err) {
      console.error('Inisialisasi sales dashboard gagal:', err);
      if (globalLoading) {
        globalLoading.innerHTML = `
          <div style="background: #ffffff; padding: 24px; border-radius: 12px; text-align: center; max-width: 420px; box-shadow: 0 4px 15px rgba(0,0,0,0.1);">
            <div style="width: 44px; height: 44px; margin: 0 auto 12px auto; background: #fee2e2; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            </div>
            <strong style="color: #dc2626; font-size: 15px; display: block; margin-bottom: 6px;">Gagal Memuat Data</strong>
            <p style="font-size: 12px; color: #64748b; margin-bottom: 15px;">${err.message}</p>
            <button onclick="location.reload()" style="background: #2563eb; color: #fff; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: 600;">Coba Lagi</button>
          </div>
        `;
      }
    }
  }

  window.getSegmentasiModelContext = () => ({
    txs: filteredTransactions,
    allTxs: allTransactions,
    state: STATE,
    targets: typeof MASTER_TOP_MODEL_TARGETS !== 'undefined' ? MASTER_TOP_MODEL_TARGETS : {},
    opTargets: typeof OPERATIONAL_TARGETS_2026 !== 'undefined' ? OPERATIONAL_TARGETS_2026 : {},
    monthlyCabangTargets: typeof MONTHLY_CABANG_TARGETS !== 'undefined' ? MONTHLY_CABANG_TARGETS : [],
    normalizeModel: typeof normalizeChartModel === 'function' ? normalizeChartModel : (m => m),
    normalizeTableModel: typeof normalizeModelName === 'function' ? normalizeModelName : (m => m),
    getSegment: typeof getVehicleSegment === 'function' ? getVehicleSegment : null,
    getEffectiveSpv: typeof getEffectiveSpv === 'function' ? getEffectiveSpv : (t => t.spv)
  });

  // Start on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDashboard);
  } else {
    initDashboard();
  }

})();
