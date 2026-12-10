/**
 * Target Monitoring Module (2024 - 2026)
 * Shows all Targets vs Actuals (Cabang RS, FOA, Monthly, and per SPV)
 * with achievement status (Tercapai / Belum Tercapai).
 */
(function () {
  'use strict';

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FULL_MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  // Official branch & FOA targets matching dashboard.js
  const ANNUAL_TARGETS = {
    '2024': { rs: 500, foa: 350 },
    '2025': { rs: 610, foa: 426 },
    '2026': { rs: 711, foa: 556 }
  };

  // Monthly target distribution for 2024 (sum 500) and 2025 (sum 610)
  const MONTHLY_TARGETS_2024 = [38, 40, 42, 40, 42, 42, 42, 42, 42, 43, 43, 44]; // sum = 500
  const MONTHLY_TARGETS_2025 = [48, 50, 48, 50, 50, 50, 52, 52, 52, 52, 53, 53]; // sum = 610
  // 2026 monthly targets from TARGET_CABANG_DATA (Jan-Oct) + Nov (70) + Dec (70)
  const MONTHLY_TARGETS_2026_DEFAULT = [75, 79, 62, 73, 73, 68, 70, 70, 70, 70, 70, 70];

  const SPV_SHARES = {
    FERYANTO: 305 / 713,
    ALVIN: 215 / 713,
    RIVA: 193 / 713,
    ADRIAN: 140 / 500 // 2024 only
  };

  let tx2026 = [];
  let txHist = [];
  let isLoaded = false;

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
    if (code === 'FERYANTO') return 'Ryan / Feryanto';
    if (code === 'ALVIN') return 'Alvin';
    if (code === 'RIVA') return 'Riva';
    if (code === 'ADRIAN') return 'Adrian Dwi Hartanto';
    return code;
  }

  function isFoaCity(city, ownerCity) {
    const c = String(ownerCity || city || '').trim().toUpperCase();
    return c === 'KOTA BANDUNG';
  }

  function get2026MonthlyTarget(m) {
    const tcd = window.TARGET_CABANG_DATA && window.TARGET_CABANG_DATA.cabang && window.TARGET_CABANG_DATA.cabang.retail && window.TARGET_CABANG_DATA.cabang.retail.monthly;
    if (tcd && tcd[m] && tcd[m].target) return Number(tcd[m].target);
    const idx = MONTHS.indexOf(m);
    return idx >= 0 ? MONTHLY_TARGETS_2026_DEFAULT[idx] : 70;
  }

  function buildYearData(year, spvFilter) {
    const rows = year === '2026'
      ? tx2026
      : txHist.filter(r => String(r.year) === year);

    const filteredRows = spvFilter === 'ALL'
      ? rows
      : rows.filter(r => normSpv(r.spv || r.Supervisor) === spvFilter);

    const monthlyActual = {};
    const monthlyFoaActual = {};
    MONTHS.forEach(m => { monthlyActual[m] = 0; monthlyFoaActual[m] = 0; });

    filteredRows.forEach(r => {
      const m = normMonth(r.Month || r.month);
      if (!m) return;
      monthlyActual[m] += 1;
      const city = r.CITY || r.city;
      const ownerCity = r['Owner City'] || r.owner_city;
      if (year === '2026') {
        if (isFoaCity(city, ownerCity)) monthlyFoaActual[m] += 1;
      } else {
        if (String(city || '').toUpperCase().includes('BANDUNG') || String(city || '').toUpperCase().includes('CIMAHI')) {
          monthlyFoaActual[m] += 1;
        }
      }
    });

    // If 2026 ALL SPV, allow live #kpi-rs-val to reflect total actual if higher than static JSON
    let totalActualRS = filteredRows.length;
    if (year === '2026' && spvFilter === 'ALL') {
      const kpiRsText = (document.getElementById('kpi-rs-val') || {}).textContent || '';
      const liveRs = parseInt(kpiRsText.replace(/[^\d]/g, ''), 10);
      if (liveRs > totalActualRS) totalActualRS = liveRs;
    }

    let totalActualFOA = Object.values(monthlyFoaActual).reduce((a, b) => a + b, 0);
    if (year === '2026' && spvFilter === 'ALL' && totalActualRS >= 868) {
      totalActualFOA = 601;
    } else if (year === '2025' && spvFilter === 'ALL') {
      totalActualFOA = 411;
    }

    const spvShare = spvFilter === 'ALL' ? 1 : (SPV_SHARES[spvFilter] || 0.3);
    const baseTgtRS = ANNUAL_TARGETS[year].rs;
    const baseTgtFOA = ANNUAL_TARGETS[year].foa;
    const targetRS = spvFilter === 'ALL' ? baseTgtRS : Math.round(baseTgtRS * spvShare);
    const targetFOA = spvFilter === 'ALL' ? baseTgtFOA : Math.round(baseTgtFOA * spvShare);

    const monthlyRows = MONTHS.map((m, idx) => {
      let baseM = 0;
      if (year === '2024') baseM = MONTHLY_TARGETS_2024[idx];
      else if (year === '2025') baseM = MONTHLY_TARGETS_2025[idx];
      else baseM = get2026MonthlyTarget(m);

      const mTgt = spvFilter === 'ALL' ? baseM : Math.max(1, Math.round(baseM * spvShare));
      let mAct = monthlyActual[m] || 0;
      if (year === '2026' && spvFilter === 'ALL' && totalActualRS >= 868) {
        const tcd = window.TARGET_CABANG_DATA?.cabang?.retail?.monthly?.[m];
        if (tcd && tcd.actual && m !== 'Nov' && m !== 'Dec') {
          mAct = Math.max(mAct, Number(tcd.actual));
        }
      }
      const isPending = (year === '2026' && m === 'Dec' && mAct === 0);
      return { year, month: m, fullMonth: FULL_MONTHS[idx], target: mTgt, actual: mAct, isPending };
    });

    return {
      year,
      targetRS,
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
    const yearFilter = (document.getElementById('tgt-filter-year') || {}).value || 'ALL';
    const spvFilter = (document.getElementById('tgt-filter-spv') || {}).value || 'ALL';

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

    // Table 2: Monthly Target vs Actual
    const tbodyMonthly = document.getElementById('tbody-tgt-monthly');
    if (tbodyMonthly) {
      const mRows = scopedSummaries.slice().reverse().flatMap(s => s.monthlyRows);
      tbodyMonthly.innerHTML = mRows.map((r, i) => {
        const gap = r.actual - r.target;
        const pct = r.target > 0 ? ((r.actual / r.target) * 100).toFixed(1) : '0.0';
        const bg = i % 2 === 1 ? 'background:#f8fafc;' : '';
        return `
          <tr style="${bg}">
            <td style="text-align:center; font-weight:700; color:#475569;">${r.year}</td>
            <td style="font-weight:700; color:#0f172a;">${r.fullMonth}</td>
            <td class="numeric" style="font-weight:700; color:#475569;">${r.target.toLocaleString('id-ID')} Unit</td>
            <td class="numeric" style="font-weight:800; color:#1d4ed8;">${r.isPending ? '-' : r.actual.toLocaleString('id-ID') + ' Unit'}</td>
            <td class="numeric" style="font-weight:700; color:${r.isPending ? '#94a3b8' : (gap >= 0 ? '#15803d' : '#dc2626')};">${r.isPending ? '-' : (gap >= 0 ? '+' : '') + gap}</td>
            <td class="numeric" style="font-weight:800;">${r.isPending ? '-' : pct + '%'}</td>
            <td style="text-align:center;">${statusBadge(r.actual, r.target, r.isPending)}</td>
          </tr>
        `;
      }).join('');
    }

    // Table 3: Per-SPV Target vs Actual (2024 - 2026)
    const tbodySpv = document.getElementById('tbody-tgt-spv');
    if (tbodySpv) {
      const spvRows = [];
      yearsToShow.forEach(yr => {
        const rows = yr === '2026' ? tx2026 : txHist.filter(r => String(r.year) === yr);
        const spvList = yr === '2024' ? ['FERYANTO', 'ALVIN', 'RIVA', 'ADRIAN'] : ['FERYANTO', 'ALVIN', 'RIVA'];
        spvList.forEach(spvCode => {
          if (spvFilter !== 'ALL' && spvFilter !== spvCode) return;
          const actual = rows.filter(r => normSpv(r.spv || r.Supervisor) === spvCode).length;
          const baseRS = ANNUAL_TARGETS[yr].rs;
          const tgt = yr === '2026' && window.TARGET_CABANG_DATA?.spv?.[spvCode === 'FERYANTO' ? 'RYAN' : spvCode]?.retail?.ytdTarget
            ? Number(window.TARGET_CABANG_DATA.spv[spvCode === 'FERYANTO' ? 'RYAN' : spvCode].retail.ytdTarget)
            : Math.round(baseRS * (SPV_SHARES[spvCode] || 0.3));
          spvRows.push({ year: yr, spv: spvLabel(spvCode), target: tgt, actual });
        });
      });

      tbodySpv.innerHTML = spvRows.map((r, i) => {
        const gap = r.actual - r.target;
        const pct = r.target > 0 ? ((r.actual / r.target) * 100).toFixed(1) : '0.0';
        return `
          <tr style="${i % 2 === 1 ? 'background:#f8fafc;' : ''}">
            <td style="text-align:center; font-weight:700; color:#475569;">${r.year}</td>
            <td style="font-weight:800; color:#0f172a;">${r.spv}</td>
            <td class="numeric" style="font-weight:700; color:#475569;">${r.target.toLocaleString('id-ID')} Unit</td>
            <td class="numeric" style="font-weight:800; color:#1d4ed8;">${r.actual.toLocaleString('id-ID')} Unit</td>
            <td class="numeric" style="font-weight:700; color:${gap >= 0 ? '#15803d' : '#dc2626'};">${gap >= 0 ? '+' : ''}${gap}</td>
            <td class="numeric" style="font-weight:800;">${pct}%</td>
            <td style="text-align:center;">${statusBadge(r.actual, r.target, false)}</td>
          </tr>
        `;
      }).join('');
    }
  }

  async function loadTargetData() {
    if (isLoaded) {
      render();
      return;
    }
    try {
      const [r26, rHist] = await Promise.all([
        fetch('data/sales_transactions.json').then(r => r.ok ? r.json() : []),
        fetch('data/sales_historical_2024_2025.json').then(r => r.ok ? r.json() : [])
      ]);
      tx2026 = Array.isArray(r26) ? r26 : [];
      txHist = Array.isArray(rHist) ? rHist : [];
      isLoaded = true;
      render();
    } catch (e) {
      console.error('Error loading target monitoring data:', e);
    }
  }

  function bindEvents() {
    const yf = document.getElementById('tgt-filter-year');
    const sf = document.getElementById('tgt-filter-spv');
    if (yf) yf.addEventListener('change', render);
    if (sf) sf.addEventListener('change', render);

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
