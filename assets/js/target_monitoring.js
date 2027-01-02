/**
 * Target Monitoring Module (2024 - 2026)
 * Syncs with live dashboard transactions & summary_2026 (868 RS, 601 FOA, SPV 388/312/168),
 * provides editable monthly issues (/api/market-issues) for missed targets,
 * and includes per-Sales Person monthly Target vs Actual breakdown.
 */
(function () {
  'use strict';

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FULL_MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const ISSUE_STORAGE_KEY = 'kircon_custom_market_issues_v1';

  const ANNUAL_TARGETS = {
    '2024': { rs: 500, foa: 350 },
    '2025': { rs: 610, foa: 425 },
    '2026': { rs: 711, foa: 556 },
    '2027': { rs: 918, foa: 579 }
  };

  const MONTHLY_TARGETS_2024 = [38, 40, 42, 40, 42, 42, 42, 42, 42, 43, 43, 44]; // 500
  const MONTHLY_TARGETS_2025 = [48, 50, 48, 50, 50, 50, 52, 52, 52, 52, 53, 53]; // 610
  // Identical to MONTHLY_CABANG_TARGETS in dashboard.js (Jan-Oct=710, Jan-Nov=779, Jan-Dec=863)
  const MONTHLY_TARGETS_2026_DEFAULT = [75, 79, 62, 73, 72, 69, 70, 72, 68, 70, 69, 84];
  const MONTHLY_TARGETS_2027 = [77, 82, 71, 73, 73, 73, 73, 75, 72, 75, 79, 95]; // GAS POL 2027 (918)
  const SPV_TARGETS_MONTHLY_2027 = {
    FERYANTO: { Jan: 41, Feb: 40, Mar: 39, Apr: 35, May: 37, Jun: 35, Jul: 40, Aug: 38, Sep: 39, Oct: 39, Nov: 42, Dec: 48 },
    ALVIN: { Jan: 36, Feb: 41, Mar: 32, Apr: 37, May: 34, Jun: 37, Jul: 34, Aug: 38, Sep: 35, Oct: 37, Nov: 37, Dec: 47 },
    RIVA: { Jan: 0, Feb: 0, Mar: 0, Apr: 0, May: 0, Jun: 0, Jul: 0, Aug: 0, Sep: 0, Oct: 0, Nov: 0, Dec: 0 }
  };

  const SPV_SHARES = {
    FERYANTO: 305 / 713,
    ALVIN: 215 / 713,
    RIVA: 193 / 713,
    ADRIAN: 140 / 500
  };

  // Identical to SPV_TARGETS_MONTHLY in dashboard.js so Executive & Target menu match 100%
  const SPV_TARGETS_MONTHLY_2026 = {
    FERYANTO: { Jan: 25, Feb: 27, Mar: 21, Apr: 25, May: 25, Jun: 25, Jul: 25, Aug: 26, Sep: 25, Oct: 26, Nov: 25, Dec: 37 },
    ALVIN: { Jan: 23, Feb: 25, Mar: 20, Apr: 23, May: 22, Jun: 20, Jul: 20, Aug: 21, Sep: 20, Oct: 21, Nov: 20, Dec: 39 },
    RIVA: { Jan: 22, Feb: 21, Mar: 17, Apr: 20, May: 20, Jun: 19, Jul: 19, Aug: 19, Sep: 18, Oct: 18, Nov: 18, Dec: 0 }
  };

  // Monthly Target DO per Sales Person (from Google Sheet gid=0, applied equally across all months)
  const SALES_MONTHLY_DO_TARGETS = {
    // Ryan / Feryanto
    'REGYAWAN KURNIA': 7, 'EGY': 7,
    'REZA PAHLEVI PUTRA PRIBADI': 3, 'REZA': 3,
    'ERICK JANUAR LISAPALY': 4, 'ERICK': 4,
    'DENI ALFIAN': 4, 'DENI A': 4,
    'YANI ANDRIYANI': 3, 'YANI': 3,
    'DENO': 6,
    'JAJANG NURJAMAN': 5, 'JAJANG': 5,
    'GALIH HARISTIANTO': 3, 'GALIH': 3,
    'FANI PERMANI': 4, 'FANNY': 4,
    'WENDI KANDAYAN': 2, 'WENDY': 2,
    'NOFIA NURIFAH': 3, 'FIA': 3,
    'KHARISMA GALIH PUTRA': 4, 'GALIH PUTRA': 4,
    'DADAN DARMADI': 2, 'DADAN': 2,
    'JUARNA KARMAN PUTRA': 3, 'JUARNA': 3,
    'AGUS SUPARMAN': 3, 'AGUS': 3,
    'DENI SETIAWAN': 3, 'DENI S': 3,
    'TAMA': 2,
    'GIYONO': 5,
    'IGO': 2,
    'HADI': 1,
    // Alvin
    'DADI SOBARI': 4, 'DADI': 4,
    'TOPIK HIDAYAT': 4, 'TOPIK': 4,
    'INDAH PITALOKA': 5, 'INDAH': 5,
    'ANDRI JAYA LAKSANA': 5, 'ANDRI': 5,
    'RIZKI RISMAWAN': 5, 'RIZKI': 5,
    'ARDIAN PURNAMA': 4, 'ARDIAN': 4,
    'MUHAMMAD FADIL FAHMI RUSTANDI': 3, 'FADIL': 3,
    'UDIL': 3,
    'YENI': 5,
    'NOVA KHAIRUNNISA SUMARNA': 3, 'NOVA': 3,
    'DERI NURSANDI': 5, 'DERI': 5,
    'ERI': 3, 'ERI SISWANTO': 3, 'ARIEF PRABOWO': 3,
    'REVALDO PANJAITAN': 3, 'ALDO': 3,
    'OPHIE': 3, 'ROBI': 3,
    'SHOVIA SYAFANY': 3, 'SHOVIA': 3,
    'EMMA': 3,
    'INTAN OCTAVIA': 2, 'INTAN': 2,
    'ERLAN': 2,
    'LUVITA DAMAYANTI': 2, 'LUVITA': 2,
    'RICO ADE SAPUTRA': 2, 'RICO': 2,
    'KURNIA': 2, 'THIA': 2, 'FARIS': 2, 'DAVID': 2, 'ADANG': 2, 'GUGUM': 2,
    // Rahma (Coaching under Ryan)
    'ISNA NURHAYATI': 5, 'ISNA': 5,
    'FREDERICK NEO KAIAMAN': 5, 'NEO': 5,
    'RIZAL SAEPUL ROHMAN': 5, 'RIZAL': 5,
    'DEAN NUR IMAN': 5, 'DEAN': 5,
    'FIRZI': 3, 'TIAN': 3,
    'RAHMAWATI': 7, 'RAHMA': 7
  };

  // Active 25-person Sales Roster (Team Feryanto & Team Alvin - SPV Riva keluar/pindah per Desember)
  const SALES_DESEMBER_ROSTER = {
    // TEAM FERYANTO (13 Sales)
    'RAHMAWATI': 'FERYANTO',
    'REGYAWAN KURNIA': 'FERYANTO',
    'JAJANG NURJAMAN': 'FERYANTO',
    'DENI ALFIAN': 'FERYANTO',
    'ERICK JANUAR LISAPALY': 'FERYANTO',
    'GALIH HARISTIANTO': 'FERYANTO',
    'ISNA NURHAYATI': 'FERYANTO',
    'KHARISMA GALIH PUTRA': 'FERYANTO',
    'YANI ANDRIYANI': 'FERYANTO',
    'WENDI KANDAYAN': 'FERYANTO',
    'RIZAL SAEPUL ROHMAN': 'FERYANTO',
    'REZA PAHLEVI PUTRA PRIBADI': 'FERYANTO',
    'NOFIA NURIFAH': 'FERYANTO',
    // TEAM ALVIN (12 Sales)
    'INDAH PITALOKA': 'ALVIN',
    'RIZKI RISMAWAN': 'ALVIN',
    'MUHAMMAD FADIL FAHMI RUSTANDI': 'ALVIN',
    'ANDRI JAYA LAKSANA': 'ALVIN',
    'ARDIAN PURNAMA': 'ALVIN',
    'DADI SOBARI': 'ALVIN',
    'DENO': 'ALVIN',
    'DERI NURSANDI': 'ALVIN',
    'YENI': 'ALVIN',
    'NOVA KHAIRUNNISA SUMARNA': 'ALVIN',
    'TOPIK HIDAYAT': 'ALVIN',
    'ERI SISWANTO': 'ALVIN'
  };

  function getSalesMonthlyTarget(salesName) {
    const up = String(salesName || '').trim().toUpperCase();
    if (SALES_MONTHLY_DO_TARGETS[up] !== undefined) return SALES_MONTHLY_DO_TARGETS[up];
    for (const [k, val] of Object.entries(SALES_MONTHLY_DO_TARGETS)) {
      if (k.length >= 4 && (up.includes(k) || k.includes(up))) return val;
    }
    return 2;
  }
  window.getSalesMonthlyTarget = getSalesMonthlyTarget;
  window.SALES_MONTHLY_DO_TARGETS = SALES_MONTHLY_DO_TARGETS;

  const DEFAULT_MONTHLY_ISSUES_2026 = {
    Jan: {
      title: 'Pasar Masih Sepi Pasca Promo Akhir Tahun',
      desc: 'Penjualan di awal tahun cenderung melambat karena banyak konsumen sudah membeli kendaraan saat promo besar di akhir tahun sebelumnya.'
    },
    Mar: {
      title: 'Libur Panjang & Cuti Bersama Lebaran',
      desc: 'Banyaknya tanggal merah dan cuti bersama Idul Fitri membuat hari kerja efektif dan aktivitas transaksi berkurang cukup signifikan.'
    },
    Apr: {
      title: 'Masa Pemulihan Aktivitas Pasca-Lebaran',
      desc: 'Aktivitas dealer, pengiriman unit, dan minat belanja konsumen baru mulai berjalan normal kembali secara bertahap setelah libur Lebaran.'
    },
    May: {
      title: 'Banyak Libur Nasional & Sikap Menunggu Konsumen',
      desc: 'Banyaknya hari libur nasional serta situasi di lapangan yang sempat kurang kondusif di awal bulan membuat konsumen lebih berhati-hati dan memilih menunggu.'
    }
  };

  const DEFAULT_MONTHLY_ISSUES_2025 = {
    Sep: {
      title: 'Daya Beli Konsumen Sedang Melemah',
      desc: 'Minat pembelian di bulan ini melambat karena tekanan ekonomi membuat konsumen menahan pengeluaran untuk pembelian kendaraan.'
    }
  };

  let tx2026 = [];
  let txHist = [];
  let summary2026 = null;
  let targetModelData = null;
  let sheetTargetSalesMap = null;
  let modelSpvView = 'SYNC'; // 'SYNC' (follows top filter), 'ALL', 'FERYANTO', 'ALVIN', 'RIVA'
  let customIssuesStore = loadLocalIssues();
  let isLoaded = false;

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadLocalIssues() {
    try {
      const raw = localStorage.getItem(ISSUE_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveLocalIssues(store) {
    try {
      localStorage.setItem(ISSUE_STORAGE_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  function normMonth(m) {
    const s = String(m || '').trim().slice(0, 3).toLowerCase();
    const map = {
      jan: 'Jan', feb: 'Feb', mar: 'Mar', apr: 'Apr',
      may: 'May', mei: 'May', jun: 'Jun', jul: 'Jul',
      aug: 'Aug', agu: 'Aug', agt: 'Aug', sep: 'Sep',
      oct: 'Oct', okt: 'Oct', nov: 'Nov', dec: 'Dec', des: 'Dec'
    };
    return map[s] || '';
  }

  function normSpv(spv) {
    const s = String(spv || '').trim().toUpperCase();
    if (!s) return 'OTHER';
    if (s.includes('FERYANTO') || s.includes('RYAN')) return 'FERYANTO';
    if (s.includes('ALVIN')) return 'ALVIN';
    if (s.includes('RIVA') || s.includes('CAISARIVA')) return 'RIVA';
    if (s.includes('ADRIAN')) return 'ADRIAN';
    return s;
  }

  function spvLabel(code) {
    if (code === 'FERYANTO') return 'Ryan';
    if (code === 'ALVIN') return 'Alvin';
    if (code === 'RIVA') return 'Riva';
    if (code === 'ADRIAN') return 'Adrian Dwi Hartanto';
    return code;
  }

  function isFoaCity(city, ownerCity) {
    const c = String(ownerCity || city || '').trim().toUpperCase().replace(/\./g, '').replace(/\s+/g, ' ');
    return c === 'KOTA BANDUNG';
  }

  function isPmaCity(city, ownerCity) {
    const c = String(ownerCity || city || '').trim().toUpperCase().replace(/\./g, '').replace(/\s+/g, ' ');
    return c === 'KOTA BANDUNG' || c === 'KAB BANDUNG' || c === 'KABUPATEN BANDUNG' ||
           c === 'KAB BANDUNG BARAT' || c === 'KABUPATEN BANDUNG BARAT' ||
           c === 'KOTA CIMAHI' || c === 'CIMAHI';
  }

  function getFoaTargetRatio(yr) {
    if (String(yr) === '2024') return 350 / 500;
    if (String(yr) === '2025') return (window.SUMMARY_2025_FOA_TARGET || 425) / 610;
    if (String(yr) === '2027') return 579 / 918;
    return 556 / 779;
  }

  function getPmaTargetRatio(yr) {
    if (String(yr) === '2024') return 440 / 500;
    if (String(yr) === '2025') return (window.SUMMARY_2025_PMA_TARGET || 533) / 610;
    if (String(yr) === '2027') return 826 / 918;
    return 681 / 779;
  }

  function get2026MonthlyTarget(m) {
    const idx = MONTHS.indexOf(m);
    return idx >= 0 ? MONTHLY_TARGETS_2026_DEFAULT[idx] : 69;
  }

  function getIssue(year, monthShort) {
    const custom = customIssuesStore[year]?.monthly?.[monthShort];
    if (custom && (custom.title || custom.desc)) {
      return { title: custom.title || `Catatan ${monthShort}`, desc: custom.desc || '', isCustom: true };
    }
    const base = year === '2026' ? DEFAULT_MONTHLY_ISSUES_2026 : (year === '2025' ? DEFAULT_MONTHLY_ISSUES_2025 : {});
    if (base[monthShort]) return { ...base[monthShort], isCustom: false };
    return null;
  }

  function getRowsForYear(year) {
    if (year === '2026') {
      if (Array.isArray(window.__kirconAllTransactions) && window.__kirconAllTransactions.length > 0) {
        const live26 = window.__kirconAllTransactions.filter(r => String(r.Thn || r.year || '2026') === '2026');
        if (live26.length >= tx2026.length) return live26;
      }
      return tx2026;
    }
    if (Array.isArray(window.__kirconAllTransactions) && window.__kirconAllTransactions.length > 0) {
      const liveHist = window.__kirconAllTransactions.filter(r => String(r.year || r.Thn || '') === year);
      if (liveHist.length > 0) return liveHist;
    }
    return txHist.filter(r => String(r.year) === year);
  }

  function get2026SummarySpvActual(spvCode) {
    const s26 = window.dealerSyncSummary2026 || summary2026;
    if (!s26 || !s26.spvs) return null;
    if (s26.spvs[spvCode] && typeof s26.spvs[spvCode].rsActual === 'number') {
      return s26.spvs[spvCode].rsActual;
    }
    return null;
  }

  function buildYearData(year, spvFilter) {
    const rows = getRowsForYear(year);
    const filteredRows = spvFilter === 'ALL'
      ? rows
      : rows.filter(r => normSpv(r.spv || r.Supervisor) === spvFilter);

    const monthlyActual = {};
    const monthlyFoaActual = {};
    const monthlyPmaActual = {};
    MONTHS.forEach(m => { monthlyActual[m] = 0; monthlyFoaActual[m] = 0; monthlyPmaActual[m] = 0; });

    filteredRows.forEach(r => {
      const m = normMonth(r.Month || r.month);
      if (!m) return;
      monthlyActual[m] += 1;
      const city = r.CITY || r.city;
      const ownerCity = r['Owner City'] || r.owner_city || r.ownerCity;
      const cUpper = String(ownerCity || city || '').toUpperCase();
      if (isFoaCity(city, ownerCity)) monthlyFoaActual[m] += 1;
      if (isPmaCity(city, ownerCity) || cUpper.includes('BANDUNG') || cUpper.includes('CIMAHI')) monthlyPmaActual[m] += 1;
    });

    const s26 = window.dealerSyncSummary2026 || summary2026;
    let totalActualRS = filteredRows.length;
    let totalActualFOA = Object.values(monthlyFoaActual).reduce((a, b) => a + b, 0);

    if (year === '2026') {
      if (spvFilter === 'ALL') {
        if (s26 && typeof s26.actualUnits === 'number' && s26.actualUnits > totalActualRS) totalActualRS = s26.actualUnits;
        if (s26 && typeof s26.actualFoaUnits === 'number') totalActualFOA = s26.actualFoaUnits;
        const kpiRsText = (document.getElementById('kpi-rs-val') || {}).textContent || '';
        const liveRs = parseInt(kpiRsText.replace(/[^\d]/g, ''), 10);
        if (liveRs > totalActualRS) totalActualRS = liveRs;
      } else if (s26 && s26.spvs && s26.spvs[spvFilter]) {
        if (typeof s26.spvs[spvFilter].rsActual === 'number') totalActualRS = s26.spvs[spvFilter].rsActual;
        if (typeof s26.spvs[spvFilter].foaActual === 'number') totalActualFOA = s26.spvs[spvFilter].foaActual;
      }
    } else if (year === '2025' && spvFilter === 'ALL') {
      totalActualFOA = 411;
    }

    const spvShare = spvFilter === 'ALL' ? 1 : (SPV_SHARES[spvFilter] || 0.3);
    const baseTgtRS = ANNUAL_TARGETS[year].rs;
    const baseTgtFOA = year === '2025' ? (window.SUMMARY_2025_FOA_TARGET || 425) : ANNUAL_TARGETS[year].foa;
    const targetRS = spvFilter === 'ALL' ? baseTgtRS : Math.round(baseTgtRS * spvShare);
    const targetFOA = spvFilter === 'ALL' ? baseTgtFOA : Math.round(baseTgtFOA * spvShare);

    const monthlyRows = MONTHS.map((m, idx) => {
      let mTgt = 0;
      if (year === '2027') {
        mTgt = (spvFilter !== 'ALL' && SPV_TARGETS_MONTHLY_2027[spvFilter])
          ? (SPV_TARGETS_MONTHLY_2027[spvFilter][m] ?? 0)
          : MONTHLY_TARGETS_2027[idx];
      } else if (year === '2024') {
        mTgt = spvFilter === 'ALL' ? MONTHLY_TARGETS_2024[idx] : Math.max(1, Math.round(MONTHLY_TARGETS_2024[idx] * spvShare));
      } else if (year === '2025') {
        mTgt = spvFilter === 'ALL' ? MONTHLY_TARGETS_2025[idx] : Math.max(1, Math.round(MONTHLY_TARGETS_2025[idx] * spvShare));
      } else {
        mTgt = (spvFilter !== 'ALL' && SPV_TARGETS_MONTHLY_2026[spvFilter])
          ? (SPV_TARGETS_MONTHLY_2026[spvFilter][m] || 25)
          : get2026MonthlyTarget(m);
      }

      const mAct = monthlyActual[m] || 0;
      const mFoaAct = monthlyFoaActual[m] || 0;
      const mPmaAct = monthlyPmaActual[m] || 0;
      const mFoaTgt = Math.round(mTgt * getFoaTargetRatio(year));
      const mPmaTgt = Math.round(mTgt * 0.87);
      const isPending = (year === '2026' && m === 'Dec' && mAct === 0);
      return { year, month: m, fullMonth: FULL_MONTHS[idx], target: mTgt, actual: mAct, foaActual: mFoaAct, foaTarget: mFoaTgt, pmaActual: mPmaAct, pmaTarget: mPmaTgt, isPending };
    });

    // If 2026 ALL SPV and Nov is missing from static JSON, ensure Nov reflects difference so sum matches 868
    if (year === '2026') {
      const novRow = monthlyRows.find(r => r.month === 'Nov');
      const janOctSum = monthlyRows.filter(r => r.month !== 'Nov' && r.month !== 'Dec').reduce((a, r) => a + r.actual, 0);
      if (novRow && totalActualRS > janOctSum && novRow.actual < (totalActualRS - janOctSum)) {
        novRow.actual = totalActualRS - janOctSum;
      }
    }

    // Running target follows active (non-pending) months for 2026
    const runningTargetRS = year === '2026'
      ? monthlyRows.filter(r => !r.isPending).reduce((a, r) => a + r.target, 0)
      : targetRS;

    return {
      year,
      targetRS: runningTargetRS,
      actualRS: totalActualRS,
      targetFOA,
      actualFOA: totalActualFOA,
      monthlyRows,
      rawRows: rows
    };
  }

  function statusBadge(actual, target, isPending) {
    if (isPending) {
      return '<span style="display:inline-block; padding:3px 9px; border-radius:999px; font-size:11px; font-weight:700; background:#f1f5f9; color:#64748b;">⏳ Belum Berjalan</span>';
    }
    if (actual >= target) {
      return '<span style="display:inline-block; padding:3px 9px; border-radius:999px; font-size:11px; font-weight:800; background:#dcfce7; color:#15803d;">✔ Tercapai</span>';
    }
    return '<span style="display:inline-block; padding:3px 9px; border-radius:999px; font-size:11px; font-weight:800; background:#fee2e2; color:#dc2626;">✘ Belum Tercapai</span>';
  }

  function render() {
    const yearFilter = (document.getElementById('tgt-filter-year') || {}).value || '2026';
    const spvFilter = (document.getElementById('tgt-filter-spv') || {}).value || 'ALL';
    const monthFilter = (document.getElementById('tgt-filter-month') || {}).value || 'ALL';
    const salesSearch = ((document.getElementById('tgt-sales-search') || {}).value || '').trim().toLowerCase();

    const yearsToShow = yearFilter === 'ALL' ? ['2024', '2025', '2026'] : [yearFilter];
    const yearSummaries = ['2024', '2025', '2026'].map(y => buildYearData(y, spvFilter));
    const scopedSummaries = yearSummaries.filter(s => yearsToShow.includes(s.year));

    // KPI Cards
    const sumTgtRS = scopedSummaries.reduce((a, s) => a + s.targetRS, 0);
    const sumActRS = scopedSummaries.reduce((a, s) => a + s.actualRS, 0);
    const sumTgtFOA = scopedSummaries.reduce((a, s) => a + s.targetFOA, 0);
    const sumActFOA = scopedSummaries.reduce((a, s) => a + s.actualFOA, 0);

    const allMonthly = scopedSummaries.flatMap(s => s.monthlyRows).filter(r => !r.isPending);
    const achievedMonths = allMonthly.filter(r => r.actual >= r.target).length;

    const pctRS = sumTgtRS > 0 ? ((sumActRS / sumTgtRS) * 100).toFixed(1) : '0.0';
    const pctFOA = sumTgtFOA > 0 ? ((sumActFOA / sumTgtFOA) * 100).toFixed(1) : '0.0';
    const gapRS = sumActRS - sumTgtRS;

    const setEl = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    setEl('tgt-kpi-rs-val', `${sumActRS.toLocaleString('id-ID')} <span style="font-size:13px; color:#64748b; font-weight:700;">/ ${sumTgtRS.toLocaleString('id-ID')} Unit</span>`);
    setEl('tgt-kpi-rs-status', `${statusBadge(sumActRS, sumTgtRS, false)} <span style="font-size:11.5px; font-weight:700; color:#334155; margin-left:6px;">${pctRS}%</span>`);

    setEl('tgt-kpi-foa-val', `${sumActFOA.toLocaleString('id-ID')} <span style="font-size:13px; color:#64748b; font-weight:700;">/ ${sumTgtFOA.toLocaleString('id-ID')} Unit</span>`);
    setEl('tgt-kpi-foa-status', `${statusBadge(sumActFOA, sumTgtFOA, false)} <span style="font-size:11.5px; font-weight:700; color:#334155; margin-left:6px;">${pctFOA}%</span>`);

    setEl('tgt-kpi-months-val', `${achievedMonths} <span style="font-size:13px; color:#64748b; font-weight:700;">/ ${allMonthly.length} Bulan</span>`);
    setEl('tgt-kpi-months-sub', `${allMonthly.length > 0 ? ((achievedMonths / allMonthly.length) * 100).toFixed(0) : 0}% bulan mencapai target`);

    setEl('tgt-kpi-gap-val', `<span style="color:${gapRS >= 0 ? '#15803d' : '#dc2626'};">${gapRS >= 0 ? '+' : ''}${gapRS.toLocaleString('id-ID')} Unit</span>`);
    setEl('tgt-kpi-gap-sub', gapRS >= 0 ? 'Surplus di atas target kumulatif' : 'Defisit di bawah target kumulatif');

    // Table 1: Annual Summary 2024-2026
    const tbodyAnnual = document.getElementById('tbody-tgt-annual');
    if (tbodyAnnual) {
      const rowsHtml = yearSummaries.map(s => {
        const gRS = s.actualRS - s.targetRS;
        const pRS = s.targetRS > 0 ? ((s.actualRS / s.targetRS) * 100).toFixed(1) : '0.0';
        const pFOA = s.targetFOA > 0 ? ((s.actualFOA / s.targetFOA) * 100).toFixed(1) : '0.0';
        const hl = yearsToShow.includes(s.year) && yearFilter !== 'ALL' ? 'background:#eff6ff;' : '';
        return `
          <tr style="${hl}">
            <td style="font-weight:800; color:#0f172a; text-align:center;">${s.year}</td>
            <td class="numeric" style="font-weight:700; color:#475569;">${s.targetRS.toLocaleString('id-ID')}</td>
            <td class="numeric" style="font-weight:800; color:#1d4ed8;">${s.actualRS.toLocaleString('id-ID')}</td>
            <td class="numeric" style="font-weight:700; color:${gRS >= 0 ? '#15803d' : '#dc2626'};">${gRS >= 0 ? '+' : ''}${gRS.toLocaleString('id-ID')}</td>
            <td class="numeric" style="font-weight:800;">${pRS}%</td>
            <td style="text-align:center;">${statusBadge(s.actualRS, s.targetRS, false)}</td>
            <td class="numeric" style="font-weight:700; color:#475569;">${s.targetFOA.toLocaleString('id-ID')}</td>
            <td class="numeric" style="font-weight:800; color:#0891b2;">${s.actualFOA.toLocaleString('id-ID')}</td>
            <td class="numeric" style="font-weight:800;">${pFOA}%</td>
            <td style="text-align:center;">${statusBadge(s.actualFOA, s.targetFOA, false)}</td>
          </tr>
        `;
      }).join('');

      const totTgtRS = yearSummaries.reduce((a, s) => a + s.targetRS, 0);
      const totActRS = yearSummaries.reduce((a, s) => a + s.actualRS, 0);
      const totGapRS = totActRS - totTgtRS;
      const totPctRS = totTgtRS > 0 ? ((totActRS / totTgtRS) * 100).toFixed(1) : '0.0';
      const totTgtFOA = yearSummaries.reduce((a, s) => a + s.targetFOA, 0);
      const totActFOA = yearSummaries.reduce((a, s) => a + s.actualFOA, 0);
      const totPctFOA = totTgtFOA > 0 ? ((totActFOA / totTgtFOA) * 100).toFixed(1) : '0.0';

      tbodyAnnual.innerHTML = rowsHtml + `
        <tr style="background:#f1f5f9; font-weight:800; border-top:2px solid #94a3b8;">
          <td style="text-align:center; color:#0f172a;">Total (2024–2026)</td>
          <td class="numeric">${totTgtRS.toLocaleString('id-ID')}</td>
          <td class="numeric" style="color:#1d4ed8;">${totActRS.toLocaleString('id-ID')}</td>
          <td class="numeric" style="color:${totGapRS >= 0 ? '#15803d' : '#dc2626'};">${totGapRS >= 0 ? '+' : ''}${totGapRS.toLocaleString('id-ID')}</td>
          <td class="numeric">${totPctRS}%</td>
          <td style="text-align:center;">${statusBadge(totActRS, totTgtRS, false)}</td>
          <td class="numeric">${totTgtFOA.toLocaleString('id-ID')}</td>
          <td class="numeric" style="color:#0891b2;">${totActFOA.toLocaleString('id-ID')}</td>
          <td class="numeric">${totPctFOA}%</td>
          <td style="text-align:center;">${statusBadge(totActFOA, totTgtFOA, false)}</td>
        </tr>
      `;
    }

    // Table 2: Monthly Target vs Actual (chronological Jan -> Dec) + Editable Issues
    const tbodyMonthly = document.getElementById('tbody-tgt-monthly');
    if (tbodyMonthly) {
      let mRows = scopedSummaries.flatMap(s => s.monthlyRows);
      if (monthFilter !== 'ALL') {
        mRows = mRows.filter(r => r.month === monthFilter);
      }

      tbodyMonthly.innerHTML = mRows.map((r, i) => {
        const gap = r.actual - r.target;
        const pct = r.target > 0 ? ((r.actual / r.target) * 100).toFixed(1) : '0.0';
        const isMissed = !r.isPending && r.actual < r.target;
        const issue = isMissed ? getIssue(r.year, r.month) : null;

        let issueHtml = '<span style="color:#94a3b8; font-size:11px;">-</span>';
        if (isMissed && issue) {
          issueHtml = `
            <div style="font-size:11.5px; font-weight:700; color:#991b1b;">${esc(issue.title)}</div>
            <div style="font-size:11px; color:#475569; line-height:1.35;">${esc(issue.desc)}</div>
          `;
        } else if (isMissed) {
          issueHtml = '<span style="font-size:11px; color:#b91c1c; font-style:italic;">Belum ada catatan issue. Klik Edit untuk menambahkan.</span>';
        }

        const bg = isMissed ? 'background:#fef2f2;' : (i % 2 === 1 ? 'background:#f8fafc;' : '');
        const actionBtns = !isMissed ? '' : `
          <div style="display:flex; gap:4px; justify-content:center;">
            <button type="button" class="btn-tgt-edit-issue" data-year="${r.year}" data-month="${r.month}" title="Tambah / Edit Issue"
              style="border:1px solid #cbd5e1; background:#ffffff; color:#1d4ed8; border-radius:5px; padding:3px 7px; font-size:11px; cursor:pointer;">
              <i class="fa-solid fa-pen"></i>
            </button>
            ${issue && issue.isCustom ? `
              <button type="button" class="btn-tgt-del-issue" data-year="${r.year}" data-month="${r.month}" title="Hapus Issue Custom"
                style="border:1px solid #fecaca; background:#fef2f2; color:#dc2626; border-radius:5px; padding:3px 7px; font-size:11px; cursor:pointer;">
                <i class="fa-solid fa-trash"></i>
              </button>
            ` : ''}
          </div>
        `;

        return `
          <tr style="${bg}">
            <td style="text-align:center; font-weight:700; color:#475569;">${r.year}</td>
            <td style="font-weight:700; color:#0f172a;">${r.fullMonth}</td>
            <td class="numeric" style="font-weight:700; color:#475569;">${r.target.toLocaleString('id-ID')}</td>
            <td class="numeric" style="font-weight:800; color:#1d4ed8;">${r.isPending ? '-' : r.actual.toLocaleString('id-ID')}</td>
            <td class="numeric" style="font-weight:700; color:#0891b2;">${r.isPending ? '-' : `${(r.foaActual || 0)} / ${(r.foaTarget || 0)}`}</td>
            <td class="numeric" style="font-weight:700; color:#0284c7;">${r.isPending ? '-' : `${(r.pmaActual || 0)} / ${(r.pmaTarget || 0)}`}</td>
            <td class="numeric" style="font-weight:700; color:${r.isPending ? '#94a3b8' : (gap >= 0 ? '#15803d' : '#dc2626')};">${r.isPending ? '-' : (gap >= 0 ? '+' : '') + gap}</td>
            <td class="numeric" style="font-weight:800;">${r.isPending ? '-' : pct + '%'}</td>
            <td style="text-align:center;">${statusBadge(r.actual, r.target, r.isPending)}</td>
            <td style="min-width:220px;">${issueHtml}</td>
            <td style="text-align:center;">${actionBtns}</td>
          </tr>
        `;
      }).join('');

      tbodyMonthly.querySelectorAll('.btn-tgt-edit-issue').forEach(btn => {
        btn.addEventListener('click', () => openIssueModal(btn.getAttribute('data-year'), btn.getAttribute('data-month')));
      });
      tbodyMonthly.querySelectorAll('.btn-tgt-del-issue').forEach(btn => {
        btn.addEventListener('click', () => deleteIssue(btn.getAttribute('data-year'), btn.getAttribute('data-month')));
      });
    }

    // Table 3: Per-SPV Target vs Actual (Monthly Matrix + Quarter 1/2/3 from Sheet Target SPV gid=191887309)
    const tbodySpv = document.getElementById('tbody-tgt-spv');
    const tbodySpvQtr = document.getElementById('tbody-tgt-spv-quarter');
    if (tbodySpv) {
      if (!window.__TARGET_SPV_SHEET_2026 && !window.__TARGET_SPV_SHEET_LOADING) {
        window.__TARGET_SPV_SHEET_LOADING = true;
        fetch('https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/export?format=csv&gid=191887309')
          .then(res => res.ok ? res.text() : '')
          .then(text => {
            window.__TARGET_SPV_SHEET_LOADING = false;
            if (!text || /^\s*<!doctype|^\s*<html/i.test(text)) return;
            const rows = [];
            let row = [], cur = '', inQ = false;
            for (let i = 0; i < text.length; i++) {
              const c = text[i];
              if (c === '"') {
                if (inQ && text[i + 1] === '"') { cur += '"'; i++; }
                else inQ = !inQ;
              } else if (c === ',' && !inQ) {
                row.push(cur.trim()); cur = '';
              } else if ((c === '\n' || c === '\r') && !inQ) {
                if (c === '\r' && text[i + 1] === '\n') i++;
                row.push(cur.trim());
                if (row.some(x => x !== '')) rows.push(row);
                row = []; cur = '';
              } else { cur += c; }
            }
            row.push(cur.trim());
            if (row.some(x => x !== '')) rows.push(row);

            const spvMap = {};
            rows.forEach(r => {
              const labelCol = String(r[1] || '').toUpperCase();
              if (!labelCol.startsWith('TOTAL SPV')) return;
              const rawSpv = String(r[0] || '').trim();
              const spvCode = normSpv(rawSpv);
              if (!spvCode || spvMap[spvCode]) return;
              const months = {};
              MONTHS.forEach((m, mi) => {
                const base = 2 + mi * 4;
                const tgt = parseInt(String(r[base] || '').replace(/[^\d-]/g, ''), 10) || 0;
                const act = parseInt(String(r[base + 1] || '').replace(/[^\d-]/g, ''), 10) || 0;
                const gapRaw = String(r[base + 2] || '').trim();
                const gap = gapRaw !== '' ? (parseInt(gapRaw.replace(/[^\d-]/g, ''), 10) || 0) : (act - tgt);
                months[m] = { target: tgt, actual: act, gap };
              });
              const parseQ = (mSlice) => {
                let qT = 0, qA = 0;
                mSlice.forEach(m => { qT += months[m].target; qA += months[m].actual; });
                const g = qA - qT;
                const pct = qT > 0 ? Math.round((qA / qT) * 100) : 0;
                return { target: qT, actual: qA, gap: g, pct };
              };
              const hasDecSpv = (months['Dec'] && months['Dec'].actual > 0);
              const ytdSpvMonths = hasDecSpv ? MONTHS : MONTHS.slice(0, 11);
              const q3SpvMonths = hasDecSpv ? ['Sep', 'Oct', 'Nov', 'Dec'] : ['Sep', 'Oct', 'Nov'];
              const annualTgt = hasDecSpv
                ? (parseInt(String(r[56] || '').replace(/[^\d-]/g, ''), 10) || MONTHS.reduce((s, m) => s + months[m].target, 0))
                : ytdSpvMonths.reduce((s, m) => s + months[m].target, 0);
              const annualAct = ytdSpvMonths.reduce((s, m) => s + months[m].actual, 0);
              spvMap[spvCode] = {
                code: spvCode,
                name: rawSpv || spvLabel(spvCode),
                months,
                hasDec: hasDecSpv,
                q1: parseQ(['Jan', 'Feb', 'Mar', 'Apr']),
                q2: parseQ(['May', 'Jun', 'Jul', 'Aug']),
                q3: parseQ(q3SpvMonths),
                annual: { target: annualTgt, actual: annualAct, gap: annualAct - annualTgt, pct: annualTgt > 0 ? ((annualAct / annualTgt) * 100).toFixed(1) : '0.0' }
              };
            });
            if (Object.keys(spvMap).length > 0) {
              window.__TARGET_SPV_SHEET_2026 = spvMap;
              if (typeof renderAllTarget === 'function') renderAllTarget();
            }
          })
          .catch(() => { window.__TARGET_SPV_SHEET_LOADING = false; });
      }

      const sheetSpvMap = window.__TARGET_SPV_SHEET_2026 || null;
      const visibleMonths = monthFilter === 'ALL' ? MONTHS : [monthFilter];
      document.querySelectorAll('#table-tgt-spv-monthly thead th[data-spv-month]').forEach(th => {
        th.style.display = (monthFilter === 'ALL' || th.dataset.spvMonth === monthFilter) ? '' : 'none';
      });

      const spvCodes = ['FERYANTO', 'ALVIN', 'RIVA'].filter(c => spvFilter === 'ALL' || spvFilter === c);
      const spvDataList = spvCodes.map(code => {
        if (sheetSpvMap && sheetSpvMap[code]) return sheetSpvMap[code];
        const rows = getRowsForYear('2026');
        const hasDecFb = rows.some(r => normMonth(r.Month || r.month) === 'Dec');
        const ytdFbMonths = hasDecFb ? MONTHS : MONTHS.slice(0, 11);
        const months = {};
        let annT = 0, annA = 0;
        MONTHS.forEach(m => {
          const tgt = (SPV_TARGETS_MONTHLY_2026[code] && SPV_TARGETS_MONTHLY_2026[code][m]) || 0;
          const act = rows.filter(r => normSpv(r.spv || r.Supervisor) === code && normMonth(r.Month || r.month) === m).length;
          months[m] = { target: tgt, actual: act, gap: act - tgt };
          if (ytdFbMonths.includes(m)) {
            annT += tgt; annA += act;
          }
        });
        const mkQ = (ms) => {
          let t = 0, a = 0;
          ms.forEach(m => { t += months[m].target; a += months[m].actual; });
          return { target: t, actual: a, gap: a - t, pct: t > 0 ? Math.round((a / t) * 100) : 0 };
        };
        return {
          code,
          name: spvLabel(code),
          months,
          hasDec: hasDecFb,
          q1: mkQ(['Jan', 'Feb', 'Mar', 'Apr']),
          q2: mkQ(['May', 'Jun', 'Jul', 'Aug']),
          q3: mkQ(hasDecFb ? ['Sep', 'Oct', 'Nov', 'Dec'] : ['Sep', 'Oct', 'Nov']),
          annual: { target: annT, actual: annA, gap: annA - annT, pct: annT > 0 ? ((annA / annT) * 100).toFixed(1) : '0.0' }
        };
      });

      const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const buildSpvRowHtml = (item, isTotal = false) => {
        let sumTgt = 0, sumAct = 0;
        const mTds = visibleMonths.map(m => {
          const cell = item.months[m] || { target: 0, actual: 0, gap: 0 };
          sumTgt += cell.target;
          sumAct += cell.actual;
          if (cell.target === 0 && cell.actual === 0) {
            return '<td style="text-align:center; color:#cbd5e1;">-</td>';
          }
          const ok = cell.actual >= cell.target && cell.target > 0;
          const tip = `${m}: Aktual ${cell.actual} / Target ${cell.target} (GAP ${(cell.actual - cell.target) >= 0 ? '+' : ''}${cell.actual - cell.target})`;
          return `<td title="${tip}" style="text-align:center; font-weight:700; color:${ok ? '#15803d' : '#1d4ed8'}; white-space:nowrap;">${cell.actual}<span style="font-size:9.5px; color:#94a3b8; font-weight:500;">/${cell.target}</span></td>`;
        }).join('');
        const useTgt = monthFilter === 'ALL' ? item.annual.target : sumTgt;
        const useAct = monthFilter === 'ALL' ? item.annual.actual : sumAct;
        const useGap = useAct - useTgt;
        const usePct = useTgt > 0 ? ((useAct / useTgt) * 100).toFixed(1) : '0.0';
        const bg = isTotal ? 'background:#f8fafc; font-weight:800; border-top:2px solid #cbd5e1;' : '';
        const pctBg = useGap >= 0 ? '#dcfce7' : (Number(usePct) >= 80 ? '#fef3c7' : '#fee2e2');
        const pctClr = useGap >= 0 ? '#15803d' : (Number(usePct) >= 80 ? '#b45309' : '#dc2626');
        return `
          <tr style="${bg}">
            <td style="font-weight:800; color:#0f172a; white-space:nowrap;">${escHtml(item.name)}</td>
            ${mTds}
            <td style="text-align:center; background:#fffbeb; font-weight:800; color:#b45309;">${useTgt.toLocaleString('id-ID')}</td>
            <td style="text-align:center; background:#eff6ff; font-weight:800; color:#1d4ed8;">${useAct.toLocaleString('id-ID')}</td>
            <td style="text-align:center; white-space:nowrap;">
              <span style="background:${pctBg}; color:${pctClr}; padding:2px 7px; border-radius:999px; font-size:10.5px; font-weight:800;">${usePct}%</span>
              <span style="font-size:10.5px; font-weight:700; color:${useGap >= 0 ? '#15803d' : '#dc2626'};">(${useGap >= 0 ? '+' : ''}${useGap})</span>
            </td>
          </tr>
        `;
      };

      const totalSpvItem = (() => {
        const months = {};
        let annT = 0, annA = 0;
        MONTHS.forEach(m => {
          let t = 0, a = 0;
          spvDataList.forEach(s => { t += s.months[m].target; a += s.months[m].actual; });
          months[m] = { target: t, actual: a, gap: a - t };
        });
        spvDataList.forEach(s => { annT += s.annual.target; annA += s.annual.actual; });
        const mkQ = (ms) => {
          let t = 0, a = 0;
          ms.forEach(m => { t += months[m].target; a += months[m].actual; });
          return { target: t, actual: a, gap: a - t, pct: t > 0 ? Math.round((a / t) * 100) : 0 };
        };
        return {
          name: 'TOTAL CABANG',
          months,
          q1: mkQ(['Jan', 'Feb', 'Mar', 'Apr']),
          q2: mkQ(['May', 'Jun', 'Jul', 'Aug']),
          q3: mkQ(['Sep', 'Oct', 'Nov', 'Dec']),
          annual: { target: annT, actual: annA, gap: annA - annT, pct: annT > 0 ? ((annA / annT) * 100).toFixed(1) : '0.0' }
        };
      })();

      tbodySpv.innerHTML = spvDataList.map(s => buildSpvRowHtml(s, false)).join('') + (spvDataList.length > 1 ? buildSpvRowHtml(totalSpvItem, true) : '');

      if (tbodySpvQtr) {
        const SPV_NOTES_LS_KEY = 'spv_quad_notes_v1';
        if (!window.__spvQuadNotes) {
          try {
            window.__spvQuadNotes = JSON.parse(localStorage.getItem(SPV_NOTES_LS_KEY) || '{}') || {};
          } catch (e) {
            window.__spvQuadNotes = {};
          }
        }
        if (!window.__spvQuadNotesFetched) {
          window.__spvQuadNotesFetched = true;
          fetch('/api/market-issues')
            .then(r => r.ok ? r.json() : null)
            .then(json => {
              const remote = json && json.data && json.data.__chart_targets__ && json.data.__chart_targets__.spv_quad_notes;
              if (remote && typeof remote === 'object') {
                window.__spvQuadNotes = { ...window.__spvQuadNotes, ...remote };
                try { localStorage.setItem(SPV_NOTES_LS_KEY, JSON.stringify(window.__spvQuadNotes)); } catch (e) {}
                if (typeof renderAllTarget === 'function') renderAllTarget();
              }
            })
            .catch(() => {});
        }

        const persistSpvQuadNotes = () => {
          try { localStorage.setItem(SPV_NOTES_LS_KEY, JSON.stringify(window.__spvQuadNotes)); } catch (e) {}
          fetch('/api/market-issues', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'chart_target_update',
              key: 'spv_quad_notes',
              value: window.__spvQuadNotes
            })
          }).catch(() => {});
        };

        window.editSpvQuadNote = function (spvName, periodKey) {
          const nKey = `${spvName}__${periodKey}`;
          const cell = document.querySelector(`[data-spv-note-key="${CSS.escape(nKey)}"]`);
          if (!cell) return;
          const curVal = cell.dataset.curNote || '';
          cell.innerHTML = `
            <div style="display:flex; align-items:center; gap:4px;">
              <input type="text" value="${escHtml(curVal)}" placeholder="Ketik keterangan..."
                style="flex:1; min-width:100px; font-size:11px; padding:4px 6px; border:1px solid #93c5fd; border-radius:6px; outline:none;">
              <button type="button" title="Simpan" onclick="saveSpvQuadNote('${escHtml(spvName).replace(/'/g, "\\'")}', '${periodKey}')"
                style="background:#16a34a; color:#fff; border:none; border-radius:5px; padding:4px 7px; font-size:10px; cursor:pointer;">✓</button>
              <button type="button" title="Batal" onclick="window.__refreshSpvQtr && window.__refreshSpvQtr()"
                style="background:#e2e8f0; color:#475569; border:none; border-radius:5px; padding:4px 7px; font-size:10px; cursor:pointer;">✕</button>
            </div>
          `;
          const inp = cell.querySelector('input');
          if (inp) {
            inp.focus();
            inp.addEventListener('keydown', (ev) => {
              if (ev.key === 'Enter') {
                ev.preventDefault();
                window.saveSpvQuadNote(spvName, periodKey);
              } else if (ev.key === 'Escape') {
                window.__refreshSpvQtr && window.__refreshSpvQtr();
              }
            });
          }
        };

        window.saveSpvQuadNote = function (spvName, periodKey) {
          const nKey = `${spvName}__${periodKey}`;
          const cell = document.querySelector(`[data-spv-note-key="${CSS.escape(nKey)}"]`);
          const inp = cell ? cell.querySelector('input') : null;
          if (!inp) return;
          window.__spvQuadNotes[nKey] = inp.value.trim();
          persistSpvQuadNotes();
          window.__refreshSpvQtr && window.__refreshSpvQtr();
        };

        window.deleteSpvQuadNote = function (spvName, periodKey) {
          const nKey = `${spvName}__${periodKey}`;
          window.__spvQuadNotes[nKey] = '';
          persistSpvQuadNotes();
          window.__refreshSpvQtr && window.__refreshSpvQtr();
        };

        const getSpvAutoNote = (qObj) => {
          const tgt = Number(qObj.target || 0);
          const act = Number(qObj.actual || 0);
          const gap = act - tgt;
          const pct = tgt > 0 ? Math.round((act / tgt) * 100) : 0;
          if (tgt === 0 && act === 0) return '';
          if (gap >= 0) return `Tercapai (+${gap} unit, ${pct}%)`;
          if (pct >= 80) return `Mendekati (kurang ${Math.abs(gap)} unit)`;
          return `Kurang ${Math.abs(gap)} unit, perlu push`;
        };

        const renderSpvNoteTd = (spvName, periodKey, qObj, isTotalCol = false) => {
          const nKey = `${spvName}__${periodKey}`;
          const hasCustom = Object.prototype.hasOwnProperty.call(window.__spvQuadNotes, nKey);
          const noteText = hasCustom ? window.__spvQuadNotes[nKey] : getSpvAutoNote(qObj);
          const safeNameAttr = escHtml(spvName).replace(/'/g, "\\'");
          return `
            <td data-spv-note-key="${escHtml(nKey)}" data-cur-note="${escHtml(noteText)}" style="${isTotalCol ? 'background:#f8fafc;' : ''} padding:7px 8px; vertical-align:middle; min-width:155px;">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
                <span onclick="editSpvQuadNote('${safeNameAttr}', '${periodKey}')" title="Klik untuk edit keterangan"
                  style="font-size:11px; color:${noteText ? '#334155' : '#94a3b8'}; cursor:pointer; flex:1; line-height:1.3;">
                  ${noteText ? escHtml(noteText) : '<em>+ Tambah keterangan</em>'}
                </span>
                <span style="display:inline-flex; gap:3px; flex-shrink:0;">
                  <button type="button" title="Edit" onclick="editSpvQuadNote('${safeNameAttr}', '${periodKey}')"
                    style="background:#eff6ff; color:#2563eb; border:1px solid #bfdbfe; border-radius:4px; padding:2px 5px; font-size:10px; cursor:pointer;">✎</button>
                  ${noteText ? `<button type="button" title="Hapus" onclick="deleteSpvQuadNote('${safeNameAttr}', '${periodKey}')"
                    style="background:#fef2f2; color:#dc2626; border:1px solid #fecaca; border-radius:4px; padding:2px 5px; font-size:10px; cursor:pointer;">✕</button>` : ''}
                </span>
              </div>
            </td>
          `;
        };

        const fmtQCell = (q, isAnn = false) => {
          const pct = Number(q.pct || 0);
          const bg = q.gap >= 0 ? '#dcfce7' : (pct >= 80 ? '#fef3c7' : '#fee2e2');
          const clr = q.gap >= 0 ? '#15803d' : (pct >= 80 ? '#b45309' : '#dc2626');
          return `
            <td style="text-align:center; ${isAnn ? 'background:#eff6ff;' : ''} white-space:nowrap; padding:8px;">
              <div style="font-weight:800; color:#0f172a; font-size:12px;">${q.actual} <span style="color:#64748b; font-weight:600;">/ ${q.target}</span></div>
              <div style="margin-top:3px; display:flex; justify-content:center; align-items:center; gap:5px;">
                <span style="background:${bg}; color:${clr}; padding:1px 7px; border-radius:999px; font-size:10px; font-weight:800;">${q.pct}%</span>
                <span style="font-size:10px; font-weight:700; color:${q.gap >= 0 ? '#15803d' : '#dc2626'};">(${q.gap >= 0 ? '+' : ''}${q.gap})</span>
              </div>
            </td>
          `;
        };
        const buildQRow = (item, isTotal = false) => {
          return `
            <tr style="${isTotal ? 'background:#f8fafc; font-weight:800; border-top:2px solid #cbd5e1;' : ''}">
              <td style="font-weight:800; color:#0f172a; white-space:nowrap;">${escHtml(item.name)}</td>
              ${fmtQCell(item.q1)}
              ${renderSpvNoteTd(item.name, 'q1', item.q1, false)}
              ${fmtQCell(item.q2)}
              ${renderSpvNoteTd(item.name, 'q2', item.q2, false)}
              ${fmtQCell(item.q3)}
              ${renderSpvNoteTd(item.name, 'q3', item.q3, false)}
              ${fmtQCell(item.annual, true)}
              ${renderSpvNoteTd(item.name, 'annual', item.annual, true)}
            </tr>
          `;
        };
        const renderQtrTable = () => {
          tbodySpvQtr.innerHTML = spvDataList.map(s => buildQRow(s, false)).join('') + (spvDataList.length > 1 ? buildQRow(totalSpvItem, true) : '');
        };
        window.__refreshSpvQtr = renderQtrTable;
        renderQtrTable();
      }
    }

    // Table 4: Per-Sales Person Monthly / YTD Target vs Actual (using sales desember.xlsx roster & SPV)
    const tbodySales = document.getElementById('tbody-tgt-sales');
    if (tbodySales) {
      const targetYear = yearFilter === 'ALL' ? '2026' : yearFilter;
      const rows = getRowsForYear(targetYear);
      const hasDec = targetYear === '2026' && rows.some(r => normMonth(r.Month || r.month) === 'Dec');
      const activeMonths = targetYear === '2026' ? (hasDec ? 12 : 11) : 12;
      const monthMult = monthFilter === 'ALL' ? activeMonths : 1;

      const map = {};
      const useSheet26 = (targetYear === '2026' && sheetTargetSalesMap && Object.keys(sheetTargetSalesMap).length > 0);

      if (useSheet26) {
        Object.values(sheetTargetSalesMap).forEach(shRow => {
          if (shRow.isResigned || /resign|keluar|nonaktif|alumni/i.test(shRow.category || '')) return;
          const spvCode = normSpv(shRow.spv || SALES_DESEMBER_ROSTER[shRow.name] || '');
          if (spvFilter !== 'ALL' && spvCode !== spvFilter) return;
          let tgt = 0;
          let act = 0;
          if (monthFilter !== 'ALL') {
            tgt = (shRow.targets && shRow.targets[monthFilter]) ? shRow.targets[monthFilter] : 0;
            act = (shRow.actuals && shRow.actuals[monthFilter]) ? shRow.actuals[monthFilter] : 0;
          } else {
            MONTHS.slice(0, activeMonths).forEach(m => {
              tgt += ((shRow.targets && shRow.targets[m]) ? shRow.targets[m] : 0);
              act += ((shRow.actuals && shRow.actuals[m]) ? shRow.actuals[m] : 0);
            });
          }
          const activeTgtMonths = MONTHS.slice(0, activeMonths).filter(m => shRow.targets && shRow.targets[m] !== null && shRow.targets[m] !== undefined).length;
          const avgMonthlyTgt = activeTgtMonths > 0 ? +(tgt / activeTgtMonths).toFixed(1).replace(/\.0$/, '') : 0;
          map[shRow.name] = {
            name: shRow.name,
            spv: spvLabel(spvCode),
            category: shRow.category || '',
            isResigned: !!shRow.isResigned || /resign|keluar|nonaktif|alumni/i.test(shRow.category || ''),
            joinMonthIdx: shRow.joinMonthIdx || 0,
            monthlyTgt: monthFilter !== 'ALL' ? tgt : avgMonthlyTgt,
            ttlTarget: shRow.ttlTarget,
            target: tgt,
            actual: act,
            foa: 0,
            pma: 0,
            fromSheet: true
          };
        });
      } else {
        Object.entries(SALES_DESEMBER_ROSTER).forEach(([salesName, spvCode]) => {
          if (spvFilter !== 'ALL' && spvCode !== spvFilter) return;
          const monthlyTgt = getSalesMonthlyTarget(salesName);
          map[salesName] = { name: salesName, spv: spvLabel(spvCode), category: '', joinMonthIdx: 0, monthlyTgt, target: monthlyTgt * monthMult, actual: 0, foa: 0, pma: 0 };
        });
      }

      rows.forEach(r => {
        const m = normMonth(r.Month || r.month);
        if (monthFilter !== 'ALL' && m !== monthFilter) return;
        const salesName = String(r['Sales Person'] || r.sales_person || '').trim().toUpperCase();
        if (!salesName || !map[salesName]) return;
        if (!useSheet26) map[salesName].actual += 1;
        const c = r.CITY || r.city || r.City;
        const oc = r['Owner City'] || r.owner_city;
        if (isFoaCity(c, oc)) map[salesName].foa += 1;
        if (isPmaCity(c, oc)) map[salesName].pma += 1;
      });

      let list = Object.values(map).sort((a, b) => b.actual - a.actual);
      if (salesSearch) {
        list = list.filter(s => s.name.toLowerCase().includes(salesSearch) || s.spv.toLowerCase().includes(salesSearch));
      }

      const salesLbl = document.getElementById('tgt-sales-scope-lbl');
      if (salesLbl) {
        const mLabel = monthFilter === 'ALL' ? `YTD (${activeMonths} Bulan)` : FULL_MONTHS[MONTHS.indexOf(monthFilter)];
        const activeUnitsSum = list.reduce((a, s) => a + s.actual, 0);
        const totalScopeUnits = (yearFilter === '2026' && monthFilter === 'ALL' && spvFilter === 'ALL')
          ? sumActRS
          : rows.filter(r => (monthFilter === 'ALL' || normMonth(r.Month || r.month) === monthFilter) && (spvFilter === 'ALL' || normSpv(r.spv || r.Supervisor) === spvFilter)).length;
        const diffUnits = Math.max(0, totalScopeUnits - activeUnitsSum);
        salesLbl.textContent = `Tahun ${targetYear} • ${mLabel} • ${list.length} Sales Aktif (${activeUnitsSum} Unit` +
          (diffUnits > 0 ? `, selisih ${diffUnits} Unit dari total ${totalScopeUnits} Unit berasal dari sales yang sudah resign/mutasi)` : ')');
      }

      if (list.length === 0) {
        tbodySales.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:24px; color:#64748b;">Tidak ada transaksi sales pada filter ini.</td></tr>';
      } else {
        const foaRatioS = getFoaTargetRatio(targetYear);
        const pmaRatioS = getPmaTargetRatio(targetYear);
        const selMonthIdx = monthFilter !== 'ALL' ? MONTHS.indexOf(monthFilter) : -1;
        tbodySales.innerHTML = list.map((s, idx) => {
          const isPreJoin = selMonthIdx >= 0 && (s.joinMonthIdx || 0) > 0 && selMonthIdx < s.joinMonthIdx && s.target === 0 && s.actual === 0;
          const gap = s.actual - s.target;
          const pct = s.target > 0 ? ((s.actual / s.target) * 100).toFixed(1) : '0.0';
          const foaTgt = Math.round(s.target * foaRatioS);
          const pmaTgt = Math.round(s.target * pmaRatioS);
          const foaOk = (s.foa || 0) >= foaTgt;
          const pmaOk = (s.pma || 0) >= pmaTgt;
          const badges = [];
          if (s.isResigned) badges.push(`<span style="font-size:9.5px; background:#fee2e2; color:#b91c1c; padding:1px 6px; border-radius:4px; margin-left:4px; font-weight:700;">Sudah Resign</span>`);
          else if (s.category) badges.push(`<span style="font-size:9.5px; background:#f1f5f9; color:#475569; padding:1px 5px; border-radius:4px; margin-left:4px; font-weight:700;">${esc(s.category)}</span>`);
          if (!s.isResigned && (s.joinMonthIdx || 0) > 0) badges.push(`<span style="font-size:9.5px; background:#fef3c7; color:#92400e; padding:1px 5px; border-radius:4px; margin-left:4px; font-weight:700;">Mulai ${MONTHS[s.joinMonthIdx]}</span>`);
          return `
            <tr style="${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
              <td style="text-align:center; color:#64748b;">${idx + 1}</td>
              <td style="font-weight:800; color:#0f172a;">${esc(s.name)}${badges.join('')}</td>
              <td style="font-size:11.5px; font-weight:600; color:#475569;">${esc(s.spv)}</td>
              <td class="numeric" style="font-weight:700; color:#475569;">${isPreJoin ? '-' : `${s.target} Unit <span style="font-size:10px; color:#94a3b8;">(${s.fromSheet && monthFilter === 'ALL' ? 'Thn: ' + s.ttlTarget : s.monthlyTgt + '/bln'})</span>`}</td>
              <td class="numeric" style="font-weight:800; color:#1d4ed8;">${isPreJoin ? '-' : `${s.actual} Unit`}</td>
              <td class="numeric" style="font-weight:700; color:${isPreJoin ? '#94a3b8' : (foaOk ? '#15803d' : '#0891b2')};">${isPreJoin ? '-' : `${s.foa || 0} / ${foaTgt}`}</td>
              <td class="numeric" style="font-weight:700; color:${isPreJoin ? '#94a3b8' : (pmaOk ? '#15803d' : '#0284c7')};">${isPreJoin ? '-' : `${s.pma || 0} / ${pmaTgt}`}</td>
              <td class="numeric" style="font-weight:700; color:${isPreJoin ? '#94a3b8' : (gap >= 0 ? '#15803d' : '#dc2626')};">${isPreJoin ? '-' : `${gap >= 0 ? '+' : ''}${gap}`}</td>
              <td style="text-align:center;">${isPreJoin ? '<span style="display:inline-block; padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:700; background:#f1f5f9; color:#64748b;">Belum Bekerja</span>' : `${statusBadge(s.actual, s.target, false)} <span style="font-size:11px; font-weight:700; color:#475569; margin-left:4px;">${pct}%</span>`}</td>
            </tr>
          `;
        }).join('');
      }
    }

    // Table 5: Target vs Actual per Model (Cabang & Per SPV Ryan, Alvin, Riva)
    renderModelTable(yearFilter, monthFilter, spvFilter);
  }

  function mapTxModelToTargetKey(r) {
    const all = `${r.Model1 || r.model || ''} ${r.Model2 || ''} ${r.Model3 || ''}`.toUpperCase();
    if (all.includes('AGYA')) return all.includes('GR') ? 'AGYA GR-S' : 'AGYA';
    if (all.includes('ALPHARD')) return (all.includes('HYBRID') || all.includes('HEV') || all.includes('HV')) ? 'Alphard Hybrid' : 'ALPHARD';
    if (all.includes('AVANZA')) return 'AVANZA NEW';
    if (all.includes('CALYA')) return 'CALYA';
    if (all.includes('FORTUNER')) return all.includes('4X4') ? 'FORTUNER 4X4' : 'FORTUNER 4X2';
    if (all.includes('HIACE')) return all.includes('PREMIO') ? 'HIACE PREMIO' : 'HIACE';
    if (all.includes('RANGGA')) return 'HILUX RANGGA';
    if (all.includes('HILUX')) return 'HILUX D-CAB';
    if (all.includes('ZENIX')) return (all.includes('HYBRID') || all.includes('HEV') || all.includes('HV')) ? 'Innova Zenix Hybrid' : 'Innova Zenix';
    if (all.includes('INNOVA') || all.includes('REBORN')) return 'INNOVA';
    if (all.includes('LANDCRUISER') || all.includes('LAND CRUISER')) return 'LANDCRUISER 300';
    if (all.includes('RAIZE')) return 'RAIZE';
    if (all.includes('RUSH')) return 'RUSH';
    if (all.includes('VELLFIRE')) return 'Vellfire Hybrid';
    if (all.includes('VELOZ')) return 'VELOZ HV';
    if (all.includes('YARIS CROSS')) return (all.includes('HYBRID') || all.includes('HEV')) ? 'YARIS CROSS HYBRID' : 'YARIS CROSS GAS';
    if (all.includes('YARIS')) return 'YARIS';
    return String(r.Model1 || r.model || 'LAINNYA').trim().toUpperCase();
  }

  function renderModelTable(yearFilter, monthFilter, topSpvFilter) {
    const tbody = document.getElementById('tbody-tgt-models');
    if (!tbody || !targetModelData) return;

    const effSpv = modelSpvView === 'SYNC' ? topSpvFilter : modelSpvView;
    const targetYear = yearFilter === 'ALL' ? '2026' : yearFilter;
    const rows = getRowsForYear(targetYear);
    const hasDec = targetYear === '2026' && rows.some(r => normMonth(r.Month || r.month) === 'Dec');
    const modelSearch = ((document.getElementById('tgt-model-search') || {}).value || '').trim().toLowerCase();

    // Update quick pill states & sheet link
    document.querySelectorAll('.tgt-model-spv-pill').forEach(btn => {
      const val = btn.getAttribute('data-spv');
      const isActive = (modelSpvView === 'SYNC' && val === topSpvFilter) || (modelSpvView !== 'SYNC' && val === modelSpvView);
      btn.style.background = isActive ? '#0f172a' : '#f8fafc';
      btn.style.color = isActive ? '#ffffff' : '#475569';
      btn.style.borderColor = isActive ? '#0f172a' : '#cbd5e1';
    });

    const sheetLink = document.getElementById('tgt-model-sheet-link');
    if (sheetLink) {
      const gids = { FERYANTO: '191887309', ALVIN: '191887309', RIVA: '191887309' };
      const gid = gids[effSpv] || '2025071468';
      sheetLink.href = `https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=${gid}`;
    }

    const monthKeyMap = { Jan: 'jan', Feb: 'feb', Mar: 'mar', Apr: 'apr', May: 'mei', Jun: 'jun', Jul: 'jul', Aug: 'agu', Sep: 'sep', Oct: 'okt', Nov: 'nov', Dec: 'des' };
    const spvNode = (effSpv !== 'ALL' && effSpv !== 'ADRIAN') ? targetModelData.spvs?.[effSpv] : null;
    const sourceModels = spvNode?.models || targetModelData.models || {};

    const masterTargetsMap = (() => {
      if (effSpv === 'FERYANTO' && window.RYAN_TOP_MODEL_TARGETS) return window.RYAN_TOP_MODEL_TARGETS;
      if (effSpv === 'ALVIN' && window.ALVIN_TOP_MODEL_TARGETS) return window.ALVIN_TOP_MODEL_TARGETS;
      if (effSpv === 'RIVA' && window.RIVA_TOP_MODEL_TARGETS) return window.RIVA_TOP_MODEL_TARGETS;
      return window.MASTER_TOP_MODEL_TARGETS || {};
    })();

    const actualByModel = {};
    const foaByModel = {};
    const pmaByModel = {};
    rows.forEach(r => {
      const m = normMonth(r.Month || r.month);
      if (monthFilter !== 'ALL' && m !== monthFilter) return;
      let spvCode = normSpv(r.spv || r.Supervisor);
      if (m === 'Dec') {
        const spName = String(r['Sales Person'] || r.sales_person || '').trim().toUpperCase();
        if (spName && SALES_DESEMBER_ROSTER[spName]) spvCode = SALES_DESEMBER_ROSTER[spName];
        else if (spvCode === 'RIVA') spvCode = '';
      }
      if (effSpv !== 'ALL' && spvCode !== effSpv) return;
      const key = String(r.Model2 || r.model || r.Model1 || 'LAINNYA').trim().toUpperCase();
      actualByModel[key] = (actualByModel[key] || 0) + 1;
      const c = r.CITY || r.city || r.City;
      const oc = r['Owner City'] || r.owner_city;
      if (isFoaCity(c, oc)) foaByModel[key] = (foaByModel[key] || 0) + 1;
      if (isPmaCity(c, oc)) pmaByModel[key] = (pmaByModel[key] || 0) + 1;
    });

    const allModelKeys = new Set([
      ...Object.keys(masterTargetsMap),
      ...Object.keys(actualByModel)
    ]);

    const yearScale = targetYear === '2024' ? (500 / 863) : (targetYear === '2025' ? (610 / 863) : (hasDec ? 1 : (11 / 12)));
    const foaRatio = getFoaTargetRatio(targetYear);
    const pmaRatio = getPmaTargetRatio(targetYear);
    let modelRows = [...allModelKeys].map(k => {
      let baseTgt = Number(masterTargetsMap[k] || 0);
      if (!baseTgt && k === 'INNOVA' && masterTargetsMap['INNOVA REBORN']) baseTgt = Number(masterTargetsMap['INNOVA REBORN']);
      let tgt = 0;
      if (baseTgt > 0) {
        if (monthFilter !== 'ALL') {
          tgt = Math.max(1, Math.round(baseTgt / 12));
        } else {
          tgt = Math.round(baseTgt * yearScale);
        }
      }
      const act = actualByModel[k] || 0;
      return {
        model: k,
        target: tgt,
        actual: act,
        foa: foaByModel[k] || 0,
        foaTarget: Math.round(tgt * foaRatio),
        pma: pmaByModel[k] || 0,
        pmaTarget: Math.round(tgt * pmaRatio)
      };
    }).filter(x => x.target > 0 || x.actual > 0);

    if (modelSearch) {
      modelRows = modelRows.filter(x => x.model.toLowerCase().includes(modelSearch));
    }

    modelRows.sort((a, b) => (b.actual - a.actual) || (b.target - a.target));

    const lbl = document.getElementById('tgt-model-scope-lbl');
    if (lbl) {
      const spvTxt = effSpv === 'ALL' ? 'Cabang (Semua SPV)' : `Tim ${spvLabel(effSpv)}`;
      const mTxt = monthFilter === 'ALL' ? (targetYear === '2026' ? `YTD (${hasDec ? 12 : 11} Bulan)` : 'Full Year') : FULL_MONTHS[MONTHS.indexOf(monthFilter)];
      lbl.textContent = `${spvTxt} • Tahun ${targetYear} • ${mTxt} • ${modelRows.length} Model`;
    }

    if (modelRows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:24px; color:#64748b;">Tidak ada data target/aktual model pada filter ini.</td></tr>';
      return;
    }

    const totTgt = modelRows.reduce((a, r) => a + r.target, 0);
    const totAct = modelRows.reduce((a, r) => a + r.actual, 0);
    const totFoa = modelRows.reduce((a, r) => a + (r.foa || 0), 0);
    const totFoaTgt = modelRows.reduce((a, r) => a + (r.foaTarget || 0), 0);
    const totPma = modelRows.reduce((a, r) => a + (r.pma || 0), 0);
    const totPmaTgt = modelRows.reduce((a, r) => a + (r.pmaTarget || 0), 0);
    const totGap = totAct - totTgt;
    const totPct = totTgt > 0 ? ((totAct / totTgt) * 100).toFixed(1) : (totAct > 0 ? '100.0' : '0.0');

    tbody.innerHTML = modelRows.map((r, i) => {
      const gap = r.actual - r.target;
      const pct = r.target > 0 ? ((r.actual / r.target) * 100).toFixed(1) : (r.actual > 0 ? '100.0' : '0.0');
      const foaOk = (r.foa || 0) >= (r.foaTarget || 0);
      const pmaOk = (r.pma || 0) >= (r.pmaTarget || 0);
      return `
        <tr style="${i % 2 === 1 ? 'background:#f8fafc;' : ''}">
          <td style="text-align:center; color:#64748b;">${i + 1}</td>
          <td style="font-weight:800; color:#0f172a;">${esc(r.model)}</td>
          <td class="numeric" style="font-weight:700; color:#475569;">${r.target} Unit</td>
          <td class="numeric" style="font-weight:800; color:#1d4ed8;">${r.actual} Unit</td>
          <td class="numeric" style="font-weight:700; color:${foaOk ? '#15803d' : '#0891b2'};">${r.foa || 0} / ${r.foaTarget || 0}</td>
          <td class="numeric" style="font-weight:700; color:${pmaOk ? '#15803d' : '#0284c7'};">${r.pma || 0} / ${r.pmaTarget || 0}</td>
          <td class="numeric" style="font-weight:700; color:${gap >= 0 ? '#15803d' : '#dc2626'};">${gap >= 0 ? '+' : ''}${gap}</td>
          <td class="numeric" style="font-weight:800;">${pct}%</td>
          <td style="text-align:center;">${statusBadge(r.actual, r.target, false)}</td>
        </tr>
      `;
    }).join('') + `
      <tr style="background:#f1f5f9; font-weight:800; border-top:2px solid #94a3b8;">
        <td style="text-align:center;">-</td>
        <td style="color:#0f172a;">Total Keseluruhan</td>
        <td class="numeric">${totTgt.toLocaleString('id-ID')} Unit</td>
        <td class="numeric" style="color:#1d4ed8;">${totAct.toLocaleString('id-ID')} Unit</td>
        <td class="numeric" style="color:#0891b2;">${totFoa.toLocaleString('id-ID')} / ${totFoaTgt.toLocaleString('id-ID')}</td>
        <td class="numeric" style="color:#0284c7;">${totPma.toLocaleString('id-ID')} / ${totPmaTgt.toLocaleString('id-ID')}</td>
        <td class="numeric" style="color:${totGap >= 0 ? '#15803d' : '#dc2626'};">${totGap >= 0 ? '+' : ''}${totGap.toLocaleString('id-ID')}</td>
        <td class="numeric">${totPct}%</td>
        <td style="text-align:center;">${statusBadge(totAct, totTgt, false)}</td>
      </tr>
    `;
  }

  function ensureIssueModal() {
    if (document.getElementById('tgt-issue-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'tgt-issue-modal';
    modal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(15,23,42,0.55); z-index:99999; align-items:center; justify-content:center; backdrop-filter:blur(3px);';
    modal.innerHTML = `
      <div style="background:#ffffff; border-radius:12px; width:92%; max-width:480px; box-shadow:0 20px 40px rgba(0,0,0,0.22); border:1px solid #e2e8f0; overflow:hidden;">
        <div style="display:flex; justify-content:space-between; align-items:center; padding:14px 20px; background:#f8fafc; border-bottom:1px solid #e2e8f0;">
          <h4 style="margin:0; font-size:14.5px; font-weight:800; color:#0f172a;">
            <i class="fa-solid fa-pen-to-square" style="color:#2563eb; margin-right:6px;"></i>Input / Edit Issue Bulanan Target
          </h4>
          <button type="button" id="tgt-modal-close" style="background:none; border:none; font-size:20px; cursor:pointer; color:#64748b;">&times;</button>
        </div>
        <form id="tgt-issue-form" style="padding:18px 20px; display:flex; flex-direction:column; gap:12px;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <div>
              <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:4px;">Tahun</label>
              <select id="tgt-modal-year" style="width:100%; padding:7px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px; font-weight:700;">
                <option value="2026">2026</option>
                <option value="2025">2025</option>
                <option value="2024">2024</option>
              </select>
            </div>
            <div>
              <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:4px;">Bulan</label>
              <select id="tgt-modal-month" style="width:100%; padding:7px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px; font-weight:700;">
                ${MONTHS.map((m, idx) => `<option value="${m}">${FULL_MONTHS[idx]}</option>`).join('')}
              </select>
            </div>
          </div>
          <div>
            <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:4px;">Judul Issue</label>
            <input type="text" id="tgt-modal-title" required placeholder="Contoh: Libur Panjang / Daya Beli..."
              style="width:100%; box-sizing:border-box; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;">
          </div>
          <div>
            <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:4px;">Penjelasan Detail</label>
            <textarea id="tgt-modal-desc" rows="3" required placeholder="Jelaskan penyebab target tidak tercapai atau catatan bulan ini..."
              style="width:100%; box-sizing:border-box; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px; resize:vertical;"></textarea>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:10px; border-top:1px solid #f1f5f9;">
            <button type="button" id="tgt-modal-delete" style="padding:7px 12px; border-radius:6px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; font-size:12px; font-weight:700; cursor:pointer;">Hapus Issue</button>
            <div style="display:flex; gap:8px;">
              <button type="button" id="tgt-modal-cancel" style="padding:7px 14px; border-radius:6px; border:1px solid #cbd5e1; background:#ffffff; color:#475569; font-size:12px; font-weight:700; cursor:pointer;">Batal</button>
              <button type="submit" id="tgt-modal-save" style="padding:7px 16px; border-radius:6px; border:none; background:#2563eb; color:#ffffff; font-size:12px; font-weight:700; cursor:pointer;">Simpan Issue</button>
            </div>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    const close = () => { modal.style.display = 'none'; };
    document.getElementById('tgt-modal-close').addEventListener('click', close);
    document.getElementById('tgt-modal-cancel').addEventListener('click', close);
    modal.addEventListener('click', e => { if (e.target === modal) close(); });

    const syncFields = () => {
      const yr = document.getElementById('tgt-modal-year').value;
      const mo = document.getElementById('tgt-modal-month').value;
      const info = getIssue(yr, mo);
      document.getElementById('tgt-modal-title').value = info ? info.title : '';
      document.getElementById('tgt-modal-desc').value = info ? info.desc : '';
    };
    document.getElementById('tgt-modal-year').addEventListener('change', syncFields);
    document.getElementById('tgt-modal-month').addEventListener('change', syncFields);

    document.getElementById('tgt-issue-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const year = document.getElementById('tgt-modal-year').value;
      const month = document.getElementById('tgt-modal-month').value;
      const title = document.getElementById('tgt-modal-title').value.trim();
      const desc = document.getElementById('tgt-modal-desc').value.trim();

      if (!customIssuesStore[year]) customIssuesStore[year] = { quarterly: {}, monthly: {} };
      if (!customIssuesStore[year].monthly) customIssuesStore[year].monthly = {};
      customIssuesStore[year].monthly[month] = { title, desc };
      saveLocalIssues(customIssuesStore);

      try {
        await fetch('/api/market-issues', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save', year, kind: 'monthly', key: month, title, desc })
        });
      } catch (err) {}
      close();
      render();
    });

    document.getElementById('tgt-modal-delete').addEventListener('click', async () => {
      const year = document.getElementById('tgt-modal-year').value;
      const month = document.getElementById('tgt-modal-month').value;
      await deleteIssue(year, month);
      close();
    });
  }

  function openIssueModal(year, month) {
    ensureIssueModal();
    const yr = year && year !== 'ALL' ? year : '2026';
    const mo = month && month !== 'ALL' ? month : 'Jan';
    document.getElementById('tgt-modal-year').value = yr;
    document.getElementById('tgt-modal-month').value = mo;
    const info = getIssue(yr, mo);
    document.getElementById('tgt-modal-title').value = info ? info.title : '';
    document.getElementById('tgt-modal-desc').value = info ? info.desc : '';
    document.getElementById('tgt-issue-modal').style.display = 'flex';
  }

  async function deleteIssue(year, month) {
    if (customIssuesStore[year]?.monthly?.[month]) {
      delete customIssuesStore[year].monthly[month];
      saveLocalIssues(customIssuesStore);
    }
    try {
      await fetch('/api/market-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', year, kind: 'monthly', key: month })
      });
    } catch (err) {}
    render();
  }

  async function syncIssuesFromServer() {
    try {
      const res = await fetch('/api/market-issues');
      if (!res.ok) return;
      const json = await res.json();
      if (json && json.success && json.data && typeof json.data === 'object') {
        customIssuesStore = { ...customIssuesStore, ...json.data };
        saveLocalIssues(customIssuesStore);
        render();
      }
    } catch (e) {}
  }

  async function fetchTargetSalesFromSheet() {
    try {
      if (typeof window.loadTargetSalesSheetData === 'function') {
        const shared = await window.loadTargetSalesSheetData(false);
        if (shared && shared.map) return shared.map;
      }
      const url = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/export?format=csv&gid=1262824378';
      const res = await fetch(url);
      if (!res.ok) return null;
      const text = await res.text();
      if (!text || /^\s*<!doctype|^\s*<html/i.test(text)) return null;

      const rows = [];
      let curRow = [];
      let cur = '';
      let inQ = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '"') {
          if (inQ && text[i + 1] === '"') { cur += '"'; i++; }
          else inQ = !inQ;
        } else if (c === ',' && !inQ) {
          curRow.push(cur.trim());
          cur = '';
        } else if ((c === '\n' || c === '\r') && !inQ) {
          if (c === '\r' && text[i + 1] === '\n') i++;
          curRow.push(cur.trim());
          if (curRow.some(cell => cell !== '')) rows.push(curRow);
          curRow = [];
          cur = '';
        } else cur += c;
      }
      curRow.push(cur.trim());
      if (curRow.some(cell => cell !== '')) rows.push(curRow);

      const startIdx = rows.findIndex(r => String(r[1] || '').toUpperCase().includes('RAHMAWATI') || String(r[0] || '').toUpperCase().includes('RAHMAWATI'));
      if (startIdx < 0) return null;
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

      const out = {};
      for (let i = startIdx; i < rows.length; i++) {
        const r = rows[i];
        const name = String(r[nameIdx] || '').trim().toUpperCase();
        if (!name || name === 'TTL') continue;
        const targets = {};
        const actuals = {};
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
          if (tVal !== null) {
            ttlTgt += tVal;
            if (firstTgtIdx === -1) firstTgtIdx = mi;
          }
          if (aVal > 0 && firstActIdx === -1) firstActIdx = mi;
          ttlAct += aVal;
        });
        const ttlTargetCol = parseInt(String(r[janTgtIdx + (isEvalLayout ? 54 : 24)] ?? '').replace(/[^\d-]/g, ''), 10);
        const ttlActualCol = parseInt(String(r[janTgtIdx + (isEvalLayout ? 55 : 25)] ?? '').replace(/[^\d-]/g, ''), 10);
        out[name] = {
          name,
          spv: spvIdx >= 0 ? normSpv(r[spvIdx] || '') : '',
          category: catIdx >= 0 ? String(r[catIdx] || '').trim() : '',
          isResigned: catIdx >= 0 ? /resign|keluar|nonaktif|alumni/i.test(String(r[catIdx] || '')) : false,
          joinMonthIdx: firstTgtIdx !== -1 ? firstTgtIdx : (firstActIdx !== -1 ? firstActIdx : 0),
          targets,
          actuals,
          ttlTarget: !isNaN(ttlTargetCol) ? ttlTargetCol : ttlTgt,
          ttlActual: !isNaN(ttlActualCol) ? ttlActualCol : ttlAct
        };
      }
      return out;
    } catch (_) {
      return null;
    }
  }

  async function loadTargetData() {
    if (isLoaded) {
      render();
      return;
    }
    try {
      const [r26, rHist, rSum26, rModel, rSheetSales] = await Promise.all([
        fetch('data/sales_transactions.json').then(r => r.ok ? r.json() : []),
        fetch('data/sales_historical_2024_2025.json').then(r => r.ok ? r.json() : []),
        fetch('data/summary_2026.json').then(r => r.ok ? r.json() : null),
        fetch('data/target_per_model.json').then(r => r.ok ? r.json() : null),
        fetchTargetSalesFromSheet()
      ]);
      tx2026 = Array.isArray(r26) ? r26 : [];
      txHist = Array.isArray(rHist) ? rHist : [];
      summary2026 = rSum26;
      targetModelData = rModel;
      sheetTargetSalesMap = rSheetSales;
      isLoaded = true;
      render();
      syncIssuesFromServer();
    } catch (e) {
      console.error('Error loading target monitoring data:', e);
    }
  }

  function refreshFromDashboard(allTxs, s26) {
    if (s26) summary2026 = s26;
    if (Array.isArray(allTxs) && allTxs.length > 0) {
      window.__kirconAllTransactions = allTxs;
    }
    render();
  }

  window.TargetMonitoring = {
    refreshFromDashboard,
    render,
    openIssueModal
  };

  function bindEvents() {
    ['tgt-filter-year', 'tgt-filter-spv', 'tgt-filter-month'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => {
        if (id === 'tgt-filter-spv') modelSpvView = 'SYNC';
        render();
      });
    });
    const sEl = document.getElementById('tgt-sales-search');
    if (sEl) sEl.addEventListener('input', render);

    const mEl = document.getElementById('tgt-model-search');
    if (mEl) mEl.addEventListener('input', render);

    document.querySelectorAll('.tgt-model-spv-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        modelSpvView = btn.getAttribute('data-spv') || 'ALL';
        render();
      });
    });

    const addBtn = document.getElementById('btn-tgt-add-issue');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        const yf = (document.getElementById('tgt-filter-year') || {}).value || '2026';
        openIssueModal(yf, 'Jan');
      });
    }

    const tabBtn = document.querySelector('.tab-nav-link[data-target="pane-target"]');
    if (tabBtn) tabBtn.addEventListener('click', loadTargetData);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      bindEvents();
      loadTargetData();
    });
  } else {
    bindEvents();
    loadTargetData();
  }
})();
