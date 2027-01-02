/**
 * finance.js - Finance & Profit Loss Dashboard Module
 * Cabang Tunas Toyota Kiara Condong (#146)
 * Sesuai Perhitungan Excel "DASHBOARD SR 2026 TEST (Recovered)" & "REKAP EPICOR KC 2026"
 * NOTE: Sesuai instruksi manajemen, Diskon TIDAK DITAMPILKAN di dashboard.
 * NOTE: Analisis penjualan showroom (Model, Leasing, SPV) telah dihapus sesuai instruksi manajemen.
 */

(function () {
  'use strict';

  let financeData = window.FINANCE_EPICOR_DATA || null;
  let currentYear = '2026';      // '2026' | '2025' | '2024'
  let currentStream = 'total';   // 'total' | 'showroom' | 'workshop'
  let currentMonth = 'all';      // 'all' | 'Jan' | 'Feb' ... 'Des'
  const financeYearCache = {};
  const YEAR_GIDS = {
    '2024': '2040146563',
    '2025': '713490400',
    '2026': '603279558'
  };

  // Chart instances
  let chartTrend = null;
  let chartBudget = null;
  let chartOpex = null;
  let chartOpexMonthly = null;

  function formatRp(num, isShort = false) {
    if (num === null || num === undefined || isNaN(num)) return 'Rp 0';
    const isNegative = num < 0;
    const absVal = Math.abs(num);

    if (isShort) {
      if (absVal >= 1e12) return (isNegative ? '-' : '') + 'Rp ' + (absVal / 1e12).toFixed(2).replace('.', ',') + ' T';
      if (absVal >= 1e9) return (isNegative ? '-' : '') + 'Rp ' + (absVal / 1e9).toFixed(2).replace('.', ',') + ' M';
      if (absVal >= 1e6) return (isNegative ? '-' : '') + 'Rp ' + (absVal / 1e6).toFixed(1).replace('.', ',') + ' Jt';
      return (isNegative ? '-' : '') + 'Rp ' + absVal.toLocaleString('id-ID');
    }

    return (isNegative ? '-' : '') + 'Rp ' + Math.round(absVal).toLocaleString('id-ID');
  }

  function formatPct(num) {
    if (num === null || num === undefined || isNaN(num)) return '0.0%';
    return num.toFixed(2).replace('.', ',') + '%';
  }

  function populateMonthOptions() {
    const selectMonth = document.getElementById('filter-fin-month');
    if (!selectMonth || !financeData) return;
    const months = Array.isArray(financeData.monthly) ? financeData.monthly : [];
    const validMonths = new Set(months.map(m => m.month));
    if (currentMonth !== 'all' && !validMonths.has(currentMonth)) {
      currentMonth = 'all';
    }
    selectMonth.innerHTML = `<option value="all">Semua Bulan (YTD ${currentYear})</option>` +
      months.map(m => `<option value="${m.month}">${m.monthName} ${currentYear}</option>`).join('');
    selectMonth.value = currentMonth;

    const yearBadge = document.getElementById('fin-epicor-year-badge');
    if (yearBadge) yearBadge.textContent = `EPICOR KC ${currentYear}`;

    const sheetLink = document.getElementById('fin-master-sheet-link');
    const gid = YEAR_GIDS[currentYear] || YEAR_GIDS['2026'];
    if (sheetLink) sheetLink.href = `https://docs.google.com/spreadsheets/d/1t9wzKG6-Fia6I61FiV_dAtkUw2_vTc_rMPzCWe7yZ7g/edit#gid=${gid}`;
  }

  async function loadFinanceData(year = currentYear, forceRefresh = false) {
    currentYear = String(year || '2026');
    if (!forceRefresh && financeYearCache[currentYear]) {
      financeData = financeYearCache[currentYear];
      populateMonthOptions();
      renderAll();
      initChartRetry();
      return;
    }

    if (currentYear === '2026' && !forceRefresh && window.FINANCE_EPICOR_DATA) {
      financeData = window.FINANCE_EPICOR_DATA;
      financeYearCache['2026'] = financeData;
      populateMonthOptions();
      renderAll();
      initChartRetry();
      return;
    }

    let loaded = null;
    try {
      const resApi = await fetch(`/api/finance-data?year=${encodeURIComponent(currentYear)}${forceRefresh ? '&refresh=1' : ''}&_t=${Date.now()}`);
      if (resApi.ok) {
        loaded = await resApi.json();
      }
    } catch (eApi) {
      console.warn(`/api/finance-data?year=${currentYear} unavailable, trying local JSON:`, eApi.message);
    }

    if (!loaded || !loaded.ytd) {
      try {
        const res = await fetch(`../data/finance_epicor_${currentYear}.json?v=` + Date.now());
        if (!res.ok) throw new Error('HTTP ' + res.status);
        loaded = await res.json();
      } catch (err) {
        try {
          const res2 = await fetch(`data/finance_epicor_${currentYear}.json?v=` + Date.now());
          if (!res2.ok) throw new Error('HTTP ' + res2.status);
          loaded = await res2.json();
        } catch (e) {
          console.error('Critical: Could not load finance JSON for year ' + currentYear, e);
        }
      }
    }

    if (loaded && loaded.ytd) {
      financeData = loaded;
      financeYearCache[currentYear] = loaded;
      populateMonthOptions();
      renderAll();
      initChartRetry();
    }
  }

  // Retry rendering charts if Chart.js CDN is slightly delayed
  function initChartRetry() {
    if (typeof Chart !== 'undefined') {
      renderCharts();
      return;
    }
    let attempts = 0;
    const interval = setInterval(() => {
      attempts++;
      if (typeof Chart !== 'undefined') {
        clearInterval(interval);
        renderCharts();
      } else if (attempts >= 40) {
        clearInterval(interval);
        console.warn('Chart.js CDN did not load in time.');
      }
    }, 100);
  }

  function getActivePeriodData() {
    if (!financeData) return null;
    if (currentMonth === 'all') {
      const periodLabel = (financeData.meta && financeData.meta.period)
        ? `${financeData.meta.period} (YTD)`
        : `YTD ${currentYear}`;
      return {
        streamData: financeData.ytd[currentStream],
        expenseDetails: financeData.ytd.expenseDetails,
        monthName: periodLabel
      };
    }
    const found = financeData.monthly.find(m => m.month === currentMonth || m.code === currentMonth);
    if (found) {
      return {
        streamData: found[currentStream],
        expenseDetails: found.expensesBreakdown,
        monthName: `${found.monthName} ${currentYear}`
      };
    }
    return {
      streamData: financeData.ytd[currentStream],
      expenseDetails: financeData.ytd.expenseDetails,
      monthName: `YTD ${currentYear}`
    };
  }

  function renderHeroCards(active) {
    if (!active || !active.streamData) return;
    const s = active.streamData;

    // 1. REVENUE
    const elRev = document.getElementById('fin-kpi-revenue');
    const elRevSub = document.getElementById('fin-kpi-revenue-sub');
    if (elRev) elRev.textContent = formatRp(s.revenue, true);
    if (elRevSub) elRevSub.textContent = 'Nominal: ' + formatRp(s.revenue, false);

    // 2. GP (GROSS PROFIT for workshop/total, GP UNIT for showroom)
    const elGp = document.getElementById('fin-kpi-gp');
    const elGpRatio = document.getElementById('fin-kpi-gp-ratio');
    const elGpTunas = document.getElementById('fin-kpi-gp-tunas');
    const elGpLabel = document.getElementById('fin-kpi-gp-label');
    if (elGpLabel) {
      elGpLabel.textContent = (currentStream === 'showroom') ? 'GP UNIT' : 'GROSS PROFIT';
    }
    if (elGp) elGp.textContent = formatRp(s.gp, true);
    if (elGpRatio) elGpRatio.textContent = 'Ratio GP: ' + formatPct(s.ratioGp);
    if (elGpTunas) {
      const tb = s.tunasBenchmark;
      if (tb && tb.gpRatio !== undefined && !isNaN(tb.gpRatio)) {
        elGpTunas.textContent = 'TUNAS ' + formatPct(tb.gpRatio);
      } else {
        elGpTunas.textContent = 'TUNAS';
      }
    }

    // 3. OPEX (with TUNAS benchmark ratio in blue bottom bar)
    const elOpex = document.getElementById('fin-kpi-opex');
    const elOpexRatio = document.getElementById('fin-kpi-opex-ratio');
    const elOpexTunas = document.getElementById('fin-kpi-opex-tunas');
    if (elOpex) elOpex.textContent = formatRp(s.opex, true);
    if (elOpexRatio) elOpexRatio.textContent = 'Ratio Opex: ' + formatPct(s.ratioOpex);
    if (elOpexTunas) {
      const tb = s.tunasBenchmark;
      if (tb && tb.opexRatio !== undefined && !isNaN(tb.opexRatio)) {
        elOpexTunas.textContent = 'TUNAS ' + formatPct(tb.opexRatio);
      } else {
        elOpexTunas.textContent = 'TUNAS';
      }
    }

    // 4. PBT (Profit Before Tax - with TUNAS benchmark ratio)
    const elEbt = document.getElementById('fin-kpi-ebt');
    const elEbtRatio = document.getElementById('fin-kpi-ebt-ratio');
    const elEbtTunas = document.getElementById('fin-kpi-ebt-tunas');
    if (elEbt) elEbt.textContent = formatRp(s.pbt, true);
    if (elEbtRatio) elEbtRatio.textContent = 'Ratio PBT: ' + formatPct(s.ratioPbt);
    if (elEbtTunas) {
      const tb = s.tunasBenchmark;
      if (tb && tb.ebtRatio !== undefined && !isNaN(tb.ebtRatio)) {
        elEbtTunas.textContent = 'TUNAS ' + formatPct(tb.ebtRatio);
      } else {
        elEbtTunas.textContent = 'TUNAS';
      }
    }

    // 5. TOTAL PENJUALAN (Volume Unit & Entry)
    const elVol = document.getElementById('fin-kpi-vol');
    const elGross = document.getElementById('fin-kpi-gross-sales');
    if (elVol) {
      if (currentStream === 'workshop') {
        elVol.textContent = (s.entries || 0).toLocaleString('id-ID') + ' Entry';
      } else if (currentStream === 'total') {
        elVol.textContent = (s.units || 769).toLocaleString('id-ID') + ' Unit & ' + (s.entries || 8201).toLocaleString('id-ID') + ' Entry';
      } else {
        elVol.textContent = (s.units || 769).toLocaleString('id-ID') + ' Unit';
      }
    }
    if (elGross) {
      elGross.textContent = 'Revenue: ' + formatRp(s.revenue, true);
    }

    // 6. DETAIL BREAKDOWN (TUNAI/CREDIT vs JASA/PART-OIL vs SHOWROOM/AFTERSALES)
    const elCashLabel = document.getElementById('fin-kpi-cash-label');
    const elCreditLabel = document.getElementById('fin-kpi-credit-label');
    const elCash = document.getElementById('fin-kpi-cash');
    const elCredit = document.getElementById('fin-kpi-credit');
    if (elCash && elCredit) {
      if (currentStream === 'workshop') {
        if (elCashLabel) elCashLabel.textContent = 'JASA SERVIS';
        if (elCreditLabel) elCreditLabel.textContent = 'PART & OLI';
        elCash.textContent = formatRp(s.salesSvc || 0, true);
        elCredit.textContent = formatRp((s.salesPart || 0) + (s.salesOil || 0), true);
      } else if (currentStream === 'total') {
        if (elCashLabel) elCashLabel.textContent = 'SHOWROOM';
        if (elCreditLabel) elCreditLabel.textContent = 'AFTERSALES';
        const periodSource = (currentMonth === 'all')
          ? (financeData && financeData.ytd)
          : ((financeData && financeData.monthly && financeData.monthly.find(m => m.month === currentMonth || m.code === currentMonth)) || (financeData && financeData.ytd));
        const shw = (periodSource && periodSource.showroom) || {};
        const ws = (periodSource && periodSource.workshop) || {};
        elCash.textContent = `${(shw.units || 0).toLocaleString('id-ID')} Unit (${formatRp(shw.revenue || 0, true)})`;
        elCredit.textContent = `${(ws.entries || 0).toLocaleString('id-ID')} Entry (${formatRp(ws.revenue || 0, true)})`;
      } else {
        if (elCashLabel) elCashLabel.textContent = 'TUNAI';
        if (elCreditLabel) elCreditLabel.textContent = 'CREDIT';
        const cashU = s.cashUnits !== undefined ? s.cashUnits : 157;
        const credU = s.creditUnits !== undefined ? s.creditUnits : 612;
        const cashP = s.cashPct !== undefined ? s.cashPct : 20.4;
        const credP = s.creditPct !== undefined ? s.creditPct : 79.6;
        elCash.textContent = `${cashU} (${cashP}%)`;
        elCredit.textContent = `${credU} (${credP}%)`;
      }
    }

    // Period Badge
    const elPeriodBadge = document.getElementById('fin-active-period-badge');
    if (elPeriodBadge) {
      let streamLabel = 'Total Cabang (Gabungan)';
      if (currentStream === 'showroom') streamLabel = 'Showroom (Vehicle)';
      if (currentStream === 'workshop') streamLabel = 'Bengkel (Workshop)';
      elPeriodBadge.textContent = `${streamLabel} • ${active.monthName}`;
    }
  }

  function renderRatiosRibbon(active) {
    if (!active || !active.streamData) return;
    const s = active.streamData;

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setVal('fin-ratio-gp', formatPct(s.ratioGp));
    setVal('fin-ratio-pbt', formatPct(s.ratioPbt));
    setVal('fin-ratio-opex', formatPct(s.ratioOpex));
    setVal('fin-ratio-oi', formatPct(s.ratioOi));
  }

  const FIN_MONTH_ORDER = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  function getPaddedFinanceMonthly(rawMonths) {
    const map = {};
    (rawMonths || []).forEach(m => {
      if (m && m.monthName) map[m.monthName.toLowerCase()] = m;
    });
    return FIN_MONTH_ORDER.map(name => map[name.toLowerCase()] || { monthName: name, _isEmpty: true, total: null, showroom: null, workshop: null });
  }

  const rekapPlCacheByYear = {};

  async function renderPlTable() {
    const tbody = document.getElementById('fin-pl-table-tbody');
    if (!tbody) return;

    const yr = String(currentYear || '2026');
    const titleEl = document.getElementById('fin-pl-title');
    const subEl = document.getElementById('fin-pl-subtitle');
    const badgeEl = document.getElementById('fin-pl-badge');
    const theadRow = document.getElementById('fin-pl-thead-row');

    if (titleEl) titleEl.textContent = `Laporan Laba Rugi — Profit & Loss Tunas Toyota Kiaracondong (${yr})`;
    if (subEl) {
      const periodMap = {
        '2024': 'Data resmi Profit & Loss 2024 (Maret – Desember & Total 2024)',
        '2025': 'Data resmi Profit & Loss 2025 (Januari – Desember & Total 2025)',
        '2026': 'Data resmi Rekap P&L 2026 (Januari – November & Total 2026)'
      };
      subEl.textContent = periodMap[yr] || `Data resmi Rekap P&L ${yr}`;
    }
    if (badgeEl) {
      badgeEl.innerHTML = yr === '2026'
        ? '<i class="fa-solid fa-file-excel" style="margin-right: 4px;"></i> REKAP PL 2026 (Excel)'
        : `<i class="fa-solid fa-table" style="margin-right: 4px;"></i> PROFIT &amp; LOSS ${yr} (Spreadsheet)`;
    }

    if (!rekapPlCacheByYear[yr]) {
      try {
        const res = await fetch(`../data/rekap_pl_${yr}.json?v=20270102_nov_lk`);
        if (res.ok) rekapPlCacheByYear[yr] = await res.json();
      } catch (e) {
        console.warn(`Gagal memuat rekap_pl_${yr}.json:`, e);
      }
    }

    const plData = rekapPlCacheByYear[yr];
    if (!plData || !Array.isArray(plData.rows)) {
      tbody.innerHTML = `<tr><td colspan="14" style="padding:16px; text-align:center; color:#64748b;">Data Rekap P&amp;L ${yr} belum tersedia.</td></tr>`;
      return;
    }

    const cols = plData.months || ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'TOTAL'];
    const colLabelMap = { MAY: 'MEI', AUG: 'AGS', OCT: 'OKT', DEC: 'DES' };

    if (theadRow) {
      let thHtml = `<th style="padding: 10px 14px; text-align: left; min-width: 220px; position: sticky; left: 0; z-index: 2; background: #f1f5f9; color: #0f172a; font-weight: 800; border-right: 2px solid #cbd5e1;">KOMPONEN P&amp;L (${yr})</th>`;
      cols.forEach((c) => {
        if (c === 'TOTAL') {
          thHtml += `<th style="padding: 10px 12px; text-align: right; min-width: 118px; background: #eff6ff; color: #1d4ed8; font-weight: 900; border-left: 2px solid #93c5fd;">TOTAL ${yr}</th>`;
        } else {
          const lbl = colLabelMap[c] || c;
          thHtml += `<th style="padding: 10px 10px; text-align: right; min-width: 102px; color: #334155; font-weight: 700;">${lbl}</th>`;
        }
      });
      theadRow.innerHTML = thHtml;
    }

    const fmtRpExcel = (val) => {
      const n = Math.round(Number(val) || 0);
      return n.toLocaleString('id-ID');
    };
    const fmtPctExcel = (val) => ((Number(val) || 0) * 100).toFixed(2).replace('.', ',') + '%';

    const dividerBeforeRows = new Set([7, 11, 16, 20, 24, 28, 32]);
    const getRowStyle = (r) => {
      const lbl = r.label.toUpperCase();
      if (lbl === 'TOTAL REVENUE') return { bg: '#f0fdf4', labelColor: '#166534', valColor: '#15803d', bold: true };
      if (lbl === 'TOTAL GROSS PROFIT') return { bg: '#eff6ff', labelColor: '#1e40af', valColor: '#1d4ed8', bold: true };
      if (lbl === 'TOTAL OPEX' || lbl.startsWith('FIXED COST')) return { bg: '#fef2f2', labelColor: '#991b1b', valColor: '#b91c1c', bold: true };
      if (lbl === 'PBT' || lbl.startsWith('PBT ')) return { bg: '#fefce8', labelColor: '#854d0e', valColor: '#a16207', bold: true };
      if (lbl === 'ABSORTION RATE') return { bg: '#eef2ff', labelColor: '#3730a3', valColor: '#4338ca', bold: true };
      if (lbl === 'TOTAL GP' || lbl === 'TOTAL RASIO GP' || lbl === 'TOTAL RASIO OPEX' || lbl === 'RASIO PBT') return { bg: '#f8fafc', labelColor: '#0f172a', valColor: '#0f172a', bold: true };
      return { bg: '#ffffff', labelColor: '#334155', valColor: '#1e293b', bold: false };
    };

    let html = '';
    plData.rows.forEach((r) => {
      if (dividerBeforeRows.has(r.row)) {
        html += `<tr style="background:#e2e8f0; height:3px;"><td colspan="${cols.length + 1}" style="padding:0;"></td></tr>`;
      }
      const st = getRowStyle(r);
      const fw = st.bold ? '800' : '500';
      const displayLabel = r.label === 'TOTAL GP' ? 'TOTAL RASIO GP' : r.label;

      html += `<tr style="background:${st.bg}; border-bottom:1px solid #e2e8f0; font-weight:${fw};">`;
      html += `<td style="padding:9px 14px; white-space:nowrap; position:sticky; left:0; z-index:1; background:${st.bg}; color:${st.labelColor}; font-weight:${fw}; border-right:2px solid #cbd5e1;">${displayLabel}</td>`;

      cols.forEach((c) => {
        const val = r.values ? r.values[c] : 0;
        const formatted = r.isRatio ? fmtPctExcel(val) : fmtRpExcel(val);
        const isTotalCol = c === 'TOTAL';
        const tdBg = isTotalCol ? 'background:rgba(239,246,255,0.75); border-left:2px solid #93c5fd; font-weight:800;' : '';
        const tdColor = isTotalCol ? '#1d4ed8' : st.valColor;
        html += `<td style="padding:9px 10px; text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; color:${tdColor}; ${tdBg}">${formatted}</td>`;
      });

      html += `</tr>`;
    });

    tbody.innerHTML = html;

    // Sinkronkan opsi Bulan Buku dengan bulan yang tersedia di tabel P&L tahun aktif (mis. hingga November 2026)
    const selectMonth = document.getElementById('filter-fin-month');
    if (selectMonth && Array.isArray(plData.months)) {
      const plMonthMeta = {
        JAN: { val: 'Jan', name: 'Januari' }, FEB: { val: 'Feb', name: 'Februari' },
        MAR: { val: 'Mar', name: 'Maret' }, APR: { val: 'Apr', name: 'April' },
        MAY: { val: 'Mei', name: 'Mei' }, JUN: { val: 'Jun', name: 'Juni' },
        JUL: { val: 'Jul', name: 'Juli' }, AUG: { val: 'Ags', name: 'Agustus' },
        SEP: { val: 'Sep', name: 'September' }, OCT: { val: 'Okt', name: 'Oktober' },
        NOV: { val: 'Nov', name: 'November' }, DEC: { val: 'Des', name: 'Desember' }
      };
      const availMonths = plData.months.filter(k => k !== 'TOTAL' && plMonthMeta[k]).map(k => plMonthMeta[k]);
      if (availMonths.length > 0) {
        const validSet = new Set(availMonths.map(x => x.val));
        if (currentMonth !== 'all' && !validSet.has(currentMonth)) currentMonth = 'all';
        selectMonth.innerHTML = `<option value="all">Semua Bulan (YTD ${yr})</option>` +
          availMonths.map(x => `<option value="${x.val}">${x.name} ${yr}</option>`).join('');
        selectMonth.value = currentMonth;

        const elPeriodBadge = document.getElementById('fin-active-period-badge');
        if (elPeriodBadge) {
          let streamLabel = 'Total Cabang (Gabungan)';
          if (currentStream === 'showroom') streamLabel = 'Showroom (Vehicle)';
          if (currentStream === 'workshop') streamLabel = 'Bengkel (Workshop)';
          if (currentMonth === 'all') {
            elPeriodBadge.textContent = `${streamLabel} • ${availMonths[0].name} – ${availMonths[availMonths.length - 1].name} ${yr} (YTD)`;
          } else {
            const selObj = availMonths.find(x => x.val === currentMonth);
            if (selObj) elPeriodBadge.textContent = `${streamLabel} • ${selObj.name} ${yr}`;
          }
        }
      }
    }

    // Sinkronkan KPI Cards di atas tabel dan Grafik Bulanan di bawah tabel dengan data P&L tahun aktif
    syncHeroCardsFromPlData(plData, yr);
    renderCharts();
  }

  function mapCurrentMonthToPlKey(m) {
    if (!m || m === 'all') return 'TOTAL';
    const up = String(m).trim().toUpperCase();
    const map = { MEI: 'MAY', AGU: 'AUG', AGS: 'AUG', OKT: 'OCT', DES: 'DEC' };
    return map[up] || up;
  }

  function syncHeroCardsFromPlData(plData, yr) {
    if (!plData || !Array.isArray(plData.rows)) return;
    const key = mapCurrentMonthToPlKey(currentMonth);
    const getRowVal = (rowNum) => {
      const r = plData.rows.find(x => x.row === rowNum);
      if (!r || !r.values) return 0;
      return r.values[key] !== undefined ? Number(r.values[key]) || 0 : (Number(r.values.TOTAL) || 0);
    };

    const rev = getRowVal(5);
    const gp = getRowVal(9);
    const opex = getRowVal(13);
    const pbt = getRowVal(18);
    const ratioGp = getRowVal(22) * 100;
    const ratioOpex = getRowVal(26) * 100;
    const ratioPbt = getRowVal(30) * 100;

    const elRev = document.getElementById('fin-kpi-revenue');
    const elRevSub = document.getElementById('fin-kpi-revenue-sub');
    if (elRev) elRev.textContent = formatRp(rev, true);
    if (elRevSub) elRevSub.textContent = 'Nominal: ' + formatRp(rev, false);

    const elGp = document.getElementById('fin-kpi-gp');
    const elGpRatio = document.getElementById('fin-kpi-gp-ratio');
    if (elGp) elGp.textContent = formatRp(gp, true);
    if (elGpRatio) elGpRatio.textContent = 'Ratio GP: ' + formatPct(ratioGp);

    const elOpex = document.getElementById('fin-kpi-opex');
    const elOpexRatio = document.getElementById('fin-kpi-opex-ratio');
    if (elOpex) elOpex.textContent = formatRp(opex, true);
    if (elOpexRatio) elOpexRatio.textContent = 'Ratio Opex: ' + formatPct(ratioOpex);

    const elEbt = document.getElementById('fin-kpi-ebt');
    const elEbtRatio = document.getElementById('fin-kpi-ebt-ratio');
    if (elEbt) elEbt.textContent = formatRp(pbt, true);
    if (elEbtRatio) elEbtRatio.textContent = 'Ratio PBT: ' + formatPct(ratioPbt);

    const gpGr = getRowVal(8);
    const fixedCost = Math.abs(getRowVal(14) || getRowVal(13));
    const absPct = fixedCost > 0 ? (gpGr / fixedCost) * 100 : 0;
    const elAbs = document.getElementById('fin-kpi-absorption');
    const elAbsSub = document.getElementById('fin-kpi-absorption-sub');
    if (elAbs) elAbs.textContent = formatPct(absPct);
    if (elAbsSub) elAbsSub.textContent = `GP GR: ${formatRp(gpGr, true)} / FC: ${formatRp(fixedCost, true)}`;
  }

  function syncTrendChartFromPlData(plData, yr) {
    const ctxTrend = document.getElementById('chart-fin-trend');
    if (!ctxTrend || typeof Chart === 'undefined' || !plData || !Array.isArray(plData.rows)) return;

    const subEl = document.getElementById('fin-trend-chart-sub');
    if (subEl) subEl.textContent = `Aktual kinerja finansial bulanan sesuai tabel P&L (${yr})`;

    const monthKeys = (plData.months || []).filter(m => m !== 'TOTAL');
    const labelMap = { JAN: 'Jan', FEB: 'Feb', MAR: 'Mar', APR: 'Apr', MAY: 'Mei', JUN: 'Jun', JUL: 'Jul', AUG: 'Ags', SEP: 'Sep', OCT: 'Okt', NOV: 'Nov', DEC: 'Des' };
    const labels = monthKeys.map(k => labelMap[k] || k);

    const getSeries = (rowNum) => {
      const r = plData.rows.find(x => x.row === rowNum);
      return monthKeys.map(k => (r && r.values && r.values[k] !== undefined ? Number(r.values[k]) / 1e9 : null));
    };

    const revData = getSeries(5);
    const gpData = getSeries(9);
    const pbtData = getSeries(18);
    const opexData = getSeries(13);

    if (chartTrend) chartTrend.destroy();
    chartTrend = new Chart(ctxTrend, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            type: 'bar',
            label: 'Revenue (Miliar Rp)',
            data: revData,
            backgroundColor: 'rgba(37, 99, 235, 0.75)',
            borderColor: '#2563eb',
            borderWidth: 1.5,
            borderRadius: 4,
            order: 2,
            yAxisID: 'y'
          },
          {
            type: 'line',
            label: 'Gross Profit (Miliar Rp)',
            data: gpData,
            borderColor: '#10b981',
            backgroundColor: '#10b981',
            borderWidth: 2.5,
            tension: 0.3,
            pointRadius: 4,
            order: 1,
            yAxisID: 'y1'
          },
          {
            type: 'line',
            label: 'PBT (Miliar Rp)',
            data: pbtData,
            borderColor: '#f59e0b',
            backgroundColor: '#f59e0b',
            borderWidth: 2.5,
            tension: 0.3,
            pointRadius: 4,
            order: 0,
            yAxisID: 'y1'
          },
          {
            type: 'line',
            label: 'OPEX (Miliar Rp)',
            data: opexData,
            borderColor: '#dc2626',
            backgroundColor: '#dc2626',
            borderWidth: 2.2,
            borderDash: [4, 3],
            tension: 0.3,
            pointRadius: 3.5,
            order: 0,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', labels: { usePointStyle: true, font: { size: 11, weight: '700' } } },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: Rp ${(Number(ctx.raw) || 0).toFixed(2).replace('.', ',')} M`
            }
          }
        },
        scales: {
          y: {
            type: 'linear',
            position: 'left',
            title: { display: true, text: 'Revenue (Miliar Rp)', font: { size: 10, weight: '700' } },
            grid: { color: 'rgba(148, 163, 184, 0.15)' }
          },
          y1: {
            type: 'linear',
            position: 'right',
            title: { display: true, text: 'GP / OPEX / PBT (Miliar Rp)', font: { size: 10, weight: '700' } },
            grid: { drawOnChartArea: false }
          }
        }
      }
    });
  }

  function renderOpexTable() {
    const tbody = document.getElementById('fin-opex-table-tbody');
    if (!tbody || !financeData) return;

    const details = financeData.ytd.expenseDetails || {};
    let html = '';
    let totalAct = 0;
    let totalBud = 0;

    const sorted = Object.entries(details).sort((a, b) => b[1].actual - a[1].actual);

    sorted.forEach(([key, d], idx) => {
      totalAct += d.actual;
      totalBud += d.budget;
      const dev = d.actual - d.budget;
      const devPct = d.budget > 0 ? (dev / d.budget) * 100 : 0;
      const isOver = dev > 0;

      html += `<tr>`;
      html += `<td style="text-align: center; padding: 8px; color: #64748b; font-weight: 600;">${idx + 1}</td>`;
      html += `<td style="padding: 8px 12px; font-weight: 700; color: #0f172a;">${d.label}</td>`;
      html += `<td style="text-align: right; padding: 8px 12px; font-weight: 700; color: #dc2626;">${formatRp(d.actual, false)}</td>`;
      html += `<td style="text-align: right; padding: 8px 12px; color: #64748b;">${formatRp(d.budget, false)}</td>`;
      html += `<td style="text-align: right; padding: 8px 12px; font-weight: 600; color: ${isOver ? '#dc2626' : '#16a34a'};">${(isOver ? '+' : '') + formatRp(dev, false)}</td>`;
      html += `<td style="text-align: center; padding: 8px 12px;">
        <span style="display: inline-block; padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; background: ${isOver ? '#fee2e2; color: #dc2626;' : '#dcfce7; color: #15803d;'}">
          ${(isOver ? '+' : '') + devPct.toFixed(1)}%
        </span>
      </td>`;
      html += `</tr>`;
    });

    // Total Row
    html += `<tr style="background: #f8fafc; font-weight: 800; border-top: 2px solid #cbd5e1;">`;
    html += `<td colspan="2" style="padding: 10px 12px; color: #0f172a;">TOTAL BIAYA OPERASIONAL (OPEX)</td>`;
    html += `<td style="text-align: right; padding: 10px 12px; color: #dc2626; font-size: 14px;">${formatRp(totalAct, false)}</td>`;
    html += `<td style="text-align: right; padding: 10px 12px; color: #64748b;">${formatRp(totalBud, false)}</td>`;
    const totDev = totalAct - totalBud;
    html += `<td style="text-align: right; padding: 10px 12px; color: ${totDev > 0 ? '#dc2626' : '#16a34a'};">${formatRp(totDev, false)}</td>`;
    html += `<td style="text-align: center; padding: 10px 12px;">
      <span style="padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 800; background: ${totDev > 0 ? '#fee2e2; color: #dc2626;' : '#dcfce7; color: #15803d;'}">
        ${totalBud > 0 ? ((totDev / totalBud) * 100).toFixed(1) + '%' : '-'}
      </span>
    </td>`;
    html += `</tr>`;

    tbody.innerHTML = html;
  }

  function renderCharts() {
    if (!financeData || typeof Chart === 'undefined') return;

    const stream = currentStream;
    const months = getPaddedFinanceMonthly(financeData.monthly);
    const labels = months.map(m => m.monthName);

    // Gunakan data tabel P&L (rekap_pl_<year>.json) jika tersedia agar grafik 100% sama dengan tabel & tahun aktif
    const plData = rekapPlCacheByYear[String(currentYear || '2026')];
    const plMonthOrder = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const getPlSeries = (rowNum) => {
      if (!plData || !Array.isArray(plData.rows)) return null;
      const r = plData.rows.find(x => x.row === rowNum);
      if (!r || !r.values) return null;
      return plMonthOrder.map(k => (r.values[k] !== undefined ? Number(r.values[k]) / 1e9 : null));
    };

    const subEl = document.getElementById('fin-trend-chart-sub');
    if (subEl) subEl.textContent = `Aktual kinerja finansial bulanan sesuai tabel P&L (${currentYear})`;

    const revData = getPlSeries(5) || months.map(m => (m[stream] ? m[stream].revenue / 1e9 : null));
    const gpData = getPlSeries(9) || months.map(m => (m[stream] ? m[stream].gp / 1e9 : null));
    const pbtData = getPlSeries(18) || months.map(m => (m[stream] ? m[stream].pbt / 1e9 : null));
    const opexDataTrend = getPlSeries(13) || months.map(m => (m[stream] && m[stream].opex !== undefined ? Math.abs(m[stream].opex) / 1e9 : null));

    // 1. Trend Chart
    const ctxTrend = document.getElementById('chart-fin-trend');
    if (ctxTrend) {
      if (chartTrend) chartTrend.destroy();
      chartTrend = new Chart(ctxTrend, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              type: 'bar',
              label: 'Revenue (Miliar Rp)',
              data: revData,
              backgroundColor: 'rgba(37, 99, 235, 0.75)',
              borderColor: '#2563eb',
              borderWidth: 1.5,
              borderRadius: 4,
              order: 2,
              yAxisID: 'y'
            },
            {
              type: 'line',
              label: 'Gross Profit (Miliar Rp)',
              data: gpData,
              borderColor: '#10b981',
              backgroundColor: '#10b981',
              borderWidth: 2.5,
              tension: 0.3,
              pointRadius: 4,
              order: 1,
              yAxisID: 'y1'
            },
            {
              type: 'line',
              label: 'PBT (Miliar Rp)',
              data: pbtData,
              borderColor: '#f59e0b',
              backgroundColor: '#f59e0b',
              borderWidth: 2.5,
              tension: 0.3,
              pointRadius: 4,
              order: 0,
              yAxisID: 'y1'
            },
            {
              type: 'line',
              label: 'OPEX (Miliar Rp)',
              data: opexDataTrend,
              borderColor: '#dc2626',
              backgroundColor: '#dc2626',
              borderWidth: 2.2,
              borderDash: [4, 3],
              tension: 0.3,
              pointRadius: 3.5,
              order: 0,
              yAxisID: 'y1',
              datalabels: { display: true }
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 12, font: { weight: 600 } } },
            tooltip: {
              callbacks: {
                label: (ctx) => (ctx.parsed && ctx.parsed.y !== null && ctx.parsed.y !== undefined)
                  ? `${ctx.dataset.label}: Rp ${Number(ctx.parsed.y).toFixed(2)} Miliar`
                  : `${ctx.dataset.label}: Belum ada data`
              }
            }
          },
          scales: {
            y: {
              type: 'linear',
              display: true,
              position: 'left',
              title: { display: true, text: 'Revenue (Miliar Rp)' },
              grid: { color: 'rgba(226, 232, 240, 0.8)' }
            },
            y1: {
              type: 'linear',
              display: true,
              position: 'right',
              title: { display: true, text: 'GP & PBT (Miliar Rp)' },
              grid: { drawOnChartArea: false }
            }
          }
        }
      });
    }

    // 2. Budget vs Actual Comparison Chart
    const ctxBud = document.getElementById('chart-fin-budget');
    if (ctxBud) {
      if (chartBudget) chartBudget.destroy();
      const revBudData = months.map(m => (m[stream] ? (m[stream].revenueBudget || 0) / 1e9 : null));
      chartBudget = new Chart(ctxBud, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Aktual Revenue',
              data: revData,
              backgroundColor: '#3b82f6',
              borderRadius: 4
            },
            {
              label: 'Budget Revenue',
              data: revBudData,
              backgroundColor: '#cbd5e1',
              borderRadius: 4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 12, font: { weight: 600 } } },
            tooltip: {
              callbacks: {
                label: (ctx) => (ctx.parsed && ctx.parsed.y !== null && ctx.parsed.y !== undefined)
                  ? `${ctx.dataset.label}: Rp ${Number(ctx.parsed.y).toFixed(2)} Miliar`
                  : `${ctx.dataset.label}: Belum ada data`
              }
            }
          },
          scales: {
            y: {
              title: { display: true, text: 'Miliar Rp' },
              grid: { color: 'rgba(226, 232, 240, 0.8)' }
            }
          }
        }
      });
      if (window.ChartTargetIssues) {
        window.ChartTargetIssues.render({
          chartId: `finance_budget_${stream}`,
          canvasId: 'chart-fin-budget',
          labels,
          actuals: revData,
          targets: revBudData,
          unit: 'M'
        });
      }
    }

    // 3. Top OPEX Composition Donut Chart
    const ctxOpex = document.getElementById('chart-fin-opex');
    if (ctxOpex) {
      if (chartOpex) chartOpex.destroy();
      const details = financeData.ytd.expenseDetails || {};
      const sorted = Object.entries(details).sort((a, b) => b[1].actual - a[1].actual).slice(0, 6);
      const opexLabels = sorted.map(s => s[1].label);
      const opexVals = sorted.map(s => (s[1].actual / 1e6));

      chartOpex = new Chart(ctxOpex, {
        type: 'doughnut',
        data: {
          labels: opexLabels,
          datasets: [{
            data: opexVals,
            backgroundColor: [
              '#ef4444', '#f97316', '#f59e0b', '#3b82f6', '#8b5cf6', '#64748b'
            ],
            borderWidth: 2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'right', labels: { boxWidth: 12, font: { size: 11, weight: 600 } } },
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.label}: Rp ${ctx.parsed.toLocaleString('id-ID')} Juta`
              }
            }
          }
        }
      });
    }

    // 4. OPEX Per Bulan & Perbandingan Bulan ke Bulan (MoM)
    renderOpexMonthly(months, stream);
  }

  function renderOpexMonthly(months, stream) {
    const tbody = document.getElementById('fin-opex-monthly-tbody');
    if (!tbody) return;
    let html = '';
    let prevAct = null;
    let totalAct = 0;
    let totalBud = 0;
    let activeCount = 0;

    months.forEach((m) => {
      const s = m[stream];
      if (!s || s.opex === undefined) return;
      const act = Math.abs(s.opex);
      const bud = Math.abs(s.opexBudget || 0);
      totalAct += act;
      totalBud += bud;
      activeCount++;

      let momHtml = '<span style="color:#94a3b8;">-</span>';
      let momPctHtml = '<span style="color:#94a3b8;">-</span>';
      if (prevAct !== null && prevAct > 0) {
        const diff = act - prevAct;
        const pct = (diff / prevAct) * 100;
        const isUp = diff > 0;
        const color = isUp ? '#dc2626' : '#16a34a';
        const bg = isUp ? '#fee2e2' : '#dcfce7';
        const arrow = isUp ? '▲' : '▼';
        momHtml = `<span style="font-weight:700; color:${color};">${diff >= 0 ? '+' : ''}${formatRp(diff, true)}</span>`;
        momPctHtml = `<span style="display:inline-block; padding:2px 7px; border-radius:6px; font-size:11px; font-weight:700; background:${bg}; color:${color};">${arrow} ${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%</span>`;
      }
      prevAct = act;

      const overBud = bud > 0 && act > bud;
      html += `<tr>
        <td style="padding:8px 10px; font-weight:700; color:#0f172a;">${m.monthName}</td>
        <td style="padding:8px 10px; text-align:right; font-weight:700; color:${overBud ? '#dc2626' : '#0f172a'};">${formatRp(act, true)}</td>
        <td style="padding:8px 10px; text-align:right; color:#64748b;">${bud > 0 ? formatRp(bud, true) : '-'}</td>
        <td style="padding:8px 10px; text-align:right;">${momHtml}</td>
        <td style="padding:8px 10px; text-align:center;">${momPctHtml}</td>
      </tr>`;
    });

    if (activeCount > 0) {
      const avgAct = totalAct / activeCount;
      const avgBud = totalBud / activeCount;
      html += `<tr style="background:#f8fafc; font-weight:800; border-top:2px solid #cbd5e1;">
        <td style="padding:9px 10px; color:#0f172a;">TOTAL / RATA-RATA</td>
        <td style="padding:9px 10px; text-align:right; color:#dc2626;">${formatRp(totalAct, true)} <div style="font-size:10px;color:#64748b;font-weight:600;">Avg: ${formatRp(avgAct, true)}/bln</div></td>
        <td style="padding:9px 10px; text-align:right; color:#64748b;">${totalBud > 0 ? formatRp(totalBud, true) : '-'} <div style="font-size:10px;color:#64748b;font-weight:600;">Avg: ${formatRp(avgBud, true)}/bln</div></td>
        <td colspan="2" style="padding:9px 10px; text-align:center; font-size:11px; color:#475569;">${activeCount} Bulan Aktif</td>
      </tr>`;
    } else {
      html = '<tr><td colspan="5" style="padding:16px;text-align:center;color:#94a3b8;">Belum ada data OPEX bulanan.</td></tr>';
    }

    tbody.innerHTML = html;
  }

  function renderAll() {
    const active = getActivePeriodData();
    if (!active) return;
    renderHeroCards(active);
    renderRatiosRibbon(active);
    renderPlTable();
    renderOpexTable();
    renderCharts();
  }

  // Window exports for UI interactions
  window.renderFinanceAll = renderAll;
  window.setFinanceStream = function (stream) {
    if (stream !== 'total' && stream !== 'showroom' && stream !== 'workshop') return;
    currentStream = stream;

    const select = document.getElementById('filter-fin-stream-select');
    if (select && select.value !== stream) select.value = stream;

    document.querySelectorAll('.fin-stream-btn').forEach(btn => {
      if (btn.getAttribute('data-stream') === stream) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    renderAll();
  };

  window.setFinanceYear = async function (year) {
    const yr = String(year || '2026');
    const selectYr = document.getElementById('filter-fin-year');
    if (selectYr && selectYr.value !== yr) selectYr.value = yr;
    await loadFinanceData(yr, false);
  };

  window.setFinanceMonth = function (m) {
    currentMonth = m;
    const select = document.getElementById('filter-fin-month');
    if (select && select.value !== m) select.value = m;
    renderAll();
  };

  let finAbsorptionChart = null;
  let finAbsorptionByYear = null;

  function parseAbsCsvRows(text) {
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
      } else {
        cur += c;
      }
    }
    row.push(cur.trim());
    if (row.some(x => x !== '')) rows.push(row);
    return rows;
  }

  function parseAbsNumId(val) {
    const s = String(val || '').trim();
    if (!s || s === '-') return null;
    const cleaned = s.replace(/\./g, '').replace(/,/g, '.').replace(/[^\d.-]/g, '');
    const n = parseFloat(cleaned);
    return isNaN(n) ? null : n;
  }

  function fmtAbsRpCompact(val) {
    if (val === null || val === undefined || isNaN(val) || val === 0) return '-';
    const abs = Math.abs(val);
    if (abs >= 1e9) return 'Rp ' + (abs / 1e9).toFixed(2).replace('.', ',') + ' M';
    if (abs >= 1e6) return 'Rp ' + (abs / 1e6).toFixed(1).replace('.', ',') + ' Jt';
    return 'Rp ' + Math.round(abs).toLocaleString('id-ID');
  }

  function renderAbsorptionYear(year) {
    const ctx = document.getElementById('chart-fin-absorption');
    const tbody = document.getElementById('fin-absorption-tbody');
    if (!finAbsorptionByYear) return;
    const yrData = finAbsorptionByYear[String(year)];
    if (!yrData) return;

    const pctArr = yrData.months.map(m => m ? m.pct : null);
    const fixedArr = yrData.months.map(m => m ? m.fixedCost : null);
    const gpArr = yrData.months.map(m => m ? m.gpBengkel : null);
    const validVals = pctArr.filter(v => v !== null);
    const ytdPct = (yrData.grandTotal && yrData.grandTotal.pct !== null)
      ? yrData.grandTotal.pct
      : (validVals.length > 0 ? +(validVals.reduce((a, b) => a + b, 0) / validVals.length).toFixed(1) : 0);

    const elYtd = document.getElementById('fin-abs-ytd-badge');
    if (elYtd) elYtd.textContent = `Total YTD (${year}): ${ytdPct.toFixed(1)}%`;

    if (String(year) === String(currentYear) && currentMonth === 'all') {
      const elAbs = document.getElementById('fin-kpi-absorption');
      if (elAbs && (!elAbs.textContent || elAbs.textContent.trim() === '-' || elAbs.textContent.trim() === '0,00%')) {
        elAbs.textContent = ytdPct.toFixed(2).replace('.', ',') + '%';
      }
    }

    if (ctx && typeof Chart !== 'undefined') {
      if (finAbsorptionChart) finAbsorptionChart.destroy();
      const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      finAbsorptionChart = new Chart(ctx, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: `Absorbtion Rate ${year} (%)`,
              data: pctArr,
              backgroundColor: '#2563eb',
              borderRadius: 5,
              maxBarThickness: 28
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'bottom' },
            tooltip: {
              callbacks: {
                afterBody: (items) => {
                  const idx = items[0] ? items[0].dataIndex : -1;
                  if (idx < 0) return [];
                  const lines = [];
                  if (fixedArr[idx] !== null) lines.push(`Fixed Cost: ${fmtAbsRpCompact(fixedArr[idx])}`);
                  if (gpArr[idx] !== null) lines.push(`GP Bengkel: ${fmtAbsRpCompact(gpArr[idx])}`);
                  return lines;
                }
              }
            },
            datalabels: {
              display: (c) => c.datasetIndex === 0 && c.dataset.data[c.dataIndex] !== null,
              anchor: 'end',
              align: 'top',
              offset: 2,
              color: '#1e293b',
              font: { size: 10, weight: '700' },
              formatter: (v) => v !== null ? v.toFixed(1) + '%' : ''
            }
          },
          scales: {
            x: { grid: { display: false } },
            y: {
              beginAtZero: true,
              suggestedMax: 115,
              ticks: { callback: (v) => v + '%' }
            }
          }
        }
      });
    }

    if (tbody) {
      const gt = yrData.grandTotal || {};
      const fcCells = fixedArr.map(v => v === null ? '<td class="numeric" style="color:#cbd5e1;">-</td>' : `<td class="numeric" style="color:#475569;font-size:11px;">${fmtAbsRpCompact(v)}</td>`).join('');
      const gpCells = gpArr.map(v => v === null ? '<td class="numeric" style="color:#cbd5e1;">-</td>' : `<td class="numeric" style="color:#059669;font-size:11px;font-weight:600;">${fmtAbsRpCompact(v)}</td>`).join('');
      const pctCells = pctArr.map(v => v === null
        ? '<td class="numeric" style="color:#cbd5e1;">-</td>'
        : `<td class="numeric" style="font-weight:700;color:#1e293b;">${v.toFixed(1)}%</td>`
      ).join('');
      tbody.innerHTML = `
        <tr>
          <td style="font-weight:600;color:#475569;white-space:nowrap;">Fixed Cost / OPEX</td>
          ${fcCells}
          <td class="numeric" style="background:#f8fafc;font-weight:700;color:#334155;">${fmtAbsRpCompact(gt.fixedCost)}</td>
        </tr>
        <tr>
          <td style="font-weight:600;color:#059669;white-space:nowrap;">GP Bengkel</td>
          ${gpCells}
          <td class="numeric" style="background:#f0fdf4;font-weight:700;color:#15803d;">${fmtAbsRpCompact(gt.gpBengkel)}</td>
        </tr>
        <tr>
          <td style="font-weight:800;color:#0f172a;white-space:nowrap;">Absorbtion Rate (%)</td>
          ${pctCells}
          <td class="numeric" style="background:#eff6ff;font-weight:800;color:#1d4ed8;">${ytdPct.toFixed(1)}%</td>
        </tr>
      `;
    }
  }

  async function loadAndRenderAbsorptionRate() {
    const ctx = document.getElementById('chart-fin-absorption');
    const tbody = document.getElementById('fin-absorption-tbody');
    const yearSel = document.getElementById('fin-abs-year-select');
    if (!ctx && !tbody) return;

    const MONTH_NAME_MAP = {
      JANUARI: 0, FEBRUARI: 1, MARET: 2, APRIL: 3, MEI: 4, JUNI: 5,
      JULI: 6, AGUSTUS: 7, SEPTEMBER: 8, OKTOBER: 9, NOVEMBER: 10, DESEMBER: 11
    };

    try {
      const url = 'https://docs.google.com/spreadsheets/d/1t9wzKG6-Fia6I61FiV_dAtkUw2_vTc_rMPzCWe7yZ7g/export?format=csv&gid=1397177280&t=' + Date.now();
      const res = await fetch(url);
      if (res.ok) {
        const text = await res.text();
        if (text && !/^\s*<!doctype|^\s*<html/i.test(text)) {
          const rows = parseAbsCsvRows(text);
          const byYear = {};
          let curYear = null;
          let curCols = []; // [{ idx, monthIdx, isGrand }]

          for (let i = 0; i < rows.length; i++) {
            const r = rows[i];
            const c0 = String(r[0] || '').trim();
            const c1 = String(r[1] || '').trim();

            const yrMatch = c0.match(/^ABSORPTION\s+RATE\s+(\d{4})/i);
            if (yrMatch) {
              curYear = yrMatch[1];
              byYear[curYear] = { months: new Array(12).fill(null), grandTotal: null };
              curCols = [];
              continue;
            }

            if (curYear && curCols.length === 0 && r.some(c => MONTH_NAME_MAP[String(c || '').trim().toUpperCase()] !== undefined)) {
              for (let col = 2; col < r.length; col++) {
                const hdr = String(r[col] || '').trim().toUpperCase();
                if (MONTH_NAME_MAP[hdr] !== undefined) {
                  curCols.push({ col, monthIdx: MONTH_NAME_MAP[hdr], isGrand: false });
                } else if (hdr === 'GRAND TOTAL') {
                  curCols.push({ col, monthIdx: -1, isGrand: true });
                }
              }
              continue;
            }

            if (curYear && curCols.length > 0 && /^TOTAL$/i.test(c1)) {
              curCols.forEach(mc => {
                const fc = parseAbsNumId(r[mc.col]);
                const gp = parseAbsNumId(r[mc.col + 1]);
                const pctRaw = parseAbsNumId(r[mc.col + 2]);
                let pct = pctRaw !== null ? +Math.abs(pctRaw).toFixed(1) : null;
                if (pct === null && fc && gp) {
                  pct = +((Math.abs(gp) / Math.abs(fc)) * 100).toFixed(1);
                }
                const entry = {
                  fixedCost: fc !== null ? Math.abs(fc) : null,
                  gpBengkel: gp,
                  pct
                };
                if (mc.isGrand) {
                  byYear[curYear].grandTotal = entry;
                } else if (mc.monthIdx >= 0 && mc.monthIdx < 12) {
                  byYear[curYear].months[mc.monthIdx] = entry;
                }
              });
              curYear = null;
              curCols = [];
            }
          }

          if (Object.keys(byYear).length > 0) {
            finAbsorptionByYear = byYear;
          }
        }
      }
    } catch (err) {
      console.warn('Absorption sheet fetch failed:', err);
    }

    if (!finAbsorptionByYear) {
      finAbsorptionByYear = {
        '2026': {
          months: [0.719, 0.596, 0.562, 0.655, 0.594, 0.752, 0.74, 0.538, 0.547, 0.575, 0, 0].map(v => v > 0 ? { fixedCost: null, gpBengkel: null, pct: +(v * 100).toFixed(1) } : null),
          grandTotal: { fixedCost: null, gpBengkel: null, pct: 62.5 }
        }
      };
    }

    const yearsSorted = Object.keys(finAbsorptionByYear).sort((a, b) => Number(b) - Number(a));
    if (yearSel) {
      const prev = yearSel.value;
      yearSel.innerHTML = yearsSorted.map(y => `<option value="${y}">Tahun ${y}</option>`).join('');
      yearSel.value = yearsSorted.includes(prev) ? prev : yearsSorted[0];
      yearSel.onchange = () => renderAbsorptionYear(yearSel.value);
    }

    const activeYear = (yearSel && yearsSorted.includes(yearSel.value)) ? yearSel.value : yearsSorted[0];
    renderAbsorptionYear(activeYear);
  }

  let finWsNominalChart = null;

  function fmtWsNominalRp(valInThousands) {
    if (valInThousands === null || valInThousands === undefined || isNaN(valInThousands) || valInThousands === 0) return '-';
    const rp = valInThousands * 1000;
    const abs = Math.abs(rp);
    const sign = rp < 0 ? '-' : '';
    if (abs >= 1e9) return sign + 'Rp ' + (abs / 1e9).toFixed(2).replace('.', ',') + ' M';
    if (abs >= 1e6) return sign + 'Rp ' + (abs / 1e6).toFixed(1).replace('.', ',') + ' Jt';
    return sign + 'Rp ' + Math.round(abs).toLocaleString('id-ID');
  }

  async function loadAndRenderWsNominal() {
    const tbody = document.getElementById('fin-ws-nominal-tbody');
    const ctx = document.getElementById('chart-fin-ws-nominal');
    if (!tbody && !ctx) return;

    let rows = [];
    try {
      const res = await fetch('../bengkel/data/dashboard_data.json?v=' + Date.now());
      if (res.ok) {
        const json = await res.json();
        const allWs = (json.ws_matrix_kabeng && json.ws_matrix_kabeng.rows) || [];
        rows = allWs.filter(r => String(r.satuan || '').trim().toLowerCase() === 'rp');
      }
    } catch (_) {}

    if (!rows.length) return;

    const badge = document.getElementById('fin-ws-nom-count-badge');
    if (badge) badge.textContent = `${rows.length} Indikator Nominal`;

    const findRow = (kw) => rows.find(r => String(r.kpi || '').toLowerCase().includes(kw));
    const rRev = findRow('revenue total');
    const rGp = findRow('total gp bengkel');
    const rOpex = findRow('opex bengkel');
    const rPbt = findRow('pbt');

    const pillsEl = document.getElementById('fin-ws-nom-pills');
    if (pillsEl) {
      const pillItems = [
        { lbl: 'Revenue', val: rRev ? fmtWsNominalRp(rRev.total) : '-', bg: '#eff6ff', col: '#1d4ed8' },
        { lbl: 'Total GP', val: rGp ? fmtWsNominalRp(rGp.total) : '-', bg: '#f0fdf4', col: '#15803d' },
        { lbl: 'Opex', val: rOpex ? fmtWsNominalRp(rOpex.total) : '-', bg: '#fef2f2', col: '#b91c1c' },
        { lbl: 'PBT', val: rPbt ? fmtWsNominalRp(rPbt.total) : '-', bg: '#f8fafc', col: '#0f172a' }
      ];
      pillsEl.innerHTML = pillItems.map(p =>
        `<span style="background:${p.bg};color:${p.col};padding:4px 9px;border-radius:6px;font-size:11px;font-weight:700;border:1px solid rgba(15,23,42,0.08);">${p.lbl}: <strong>${p.val}</strong></span>`
      ).join('');
    }

    if (ctx && typeof Chart !== 'undefined') {
      if (finWsNominalChart) finWsNominalChart.destroy();
      const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      const toJt = (r) => (r && Array.isArray(r.months))
        ? r.months.map(v => (typeof v === 'number' && v !== 0) ? +((v * 1000) / 1e6).toFixed(1) : null)
        : [];
      finWsNominalChart = new Chart(ctx, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: 'Revenue Total (Jt)', data: toJt(rRev), backgroundColor: '#2563eb', borderRadius: 4, maxBarThickness: 18 },
            { label: 'Total GP Bengkel (Jt)', data: toJt(rGp), backgroundColor: '#10b981', borderRadius: 4, maxBarThickness: 18 },
            { label: 'PBT (Jt)', data: toJt(rPbt), backgroundColor: '#f59e0b', borderRadius: 4, maxBarThickness: 18 },
            { label: 'Opex Bengkel (Jt)', data: toJt(rOpex), backgroundColor: '#ef4444', borderRadius: 4, maxBarThickness: 18 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'bottom' },
            datalabels: { display: false }
          },
          scales: {
            x: { grid: { display: false } },
            y: { ticks: { callback: (v) => v + ' Jt' } }
          }
        }
      });
    }

    if (tbody) {
      tbody.innerHTML = rows.map(r => {
        const kpiLow = String(r.kpi || '').toLowerCase();
        const isBoldRow = ['revenue total', 'total gp bengkel', 'opex bengkel', 'pbt'].includes(kpiLow);
        const rowStyle = isBoldRow ? 'background:#f8fafc;font-weight:800;' : '';
        const mCells = (r.months || []).slice(0, 12).map(v =>
          `<td class="numeric" style="white-space:nowrap;${v < 0 ? 'color:#b91c1c;' : ''}">${fmtWsNominalRp(v)}</td>`
        ).join('');
        return `
          <tr style="${rowStyle}">
            <td style="text-align:center;color:#64748b;">#${r.no || '-'}</td>
            <td style="font-weight:${isBoldRow ? '800' : '600'};color:#0f172a;white-space:nowrap;">${r.kpi || '-'}</td>
            ${mCells}
            <td class="numeric" style="background:#eff6ff;font-weight:800;color:${r.total < 0 ? '#b91c1c' : '#1d4ed8'};white-space:nowrap;">${fmtWsNominalRp(r.total)}</td>
            <td class="numeric" style="background:#fff7ed;font-weight:700;color:#c2410c;white-space:nowrap;">${fmtWsNominalRp(r.nas_tunas)}</td>
          </tr>
        `;
      }).join('');
    }
  }

  // Start initialization immediately or on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      loadFinanceData();
      loadAndRenderAbsorptionRate();
      loadAndRenderWsNominal();
      const selectMonth = document.getElementById('filter-fin-month');
      if (selectMonth) {
        selectMonth.addEventListener('change', (e) => {
          window.setFinanceMonth(e.target.value);
        });
      }
    });
  } else {
    loadFinanceData();
    loadAndRenderAbsorptionRate();
    loadAndRenderWsNominal();
    const selectMonth = document.getElementById('filter-fin-month');
    if (selectMonth) {
      selectMonth.addEventListener('change', (e) => {
        window.setFinanceMonth(e.target.value);
      });
    }
  }

})();
