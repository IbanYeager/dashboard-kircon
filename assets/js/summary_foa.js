/**
 * SUMMARY PERFORMANCE CABANG & FOA (2025 - 2026)
 * Data Source: Google Spreadsheet & Polreg Wilayah
 * Includes: 8 Fokus FOA Utama & 30 Kecamatan Kota Bandung Favorite Models
 */

(function () {
  'use strict';

  let summaryData = null;
  let foaModelsData = null;
  let currentYear = '2026';

  let sumDistFilter = 'all30'; // 'all30', 'foa8', 'other22'
  let sumDistSearch = '';

  let foaActiveFilter = 'foa8'; // 'foa8', 'all30', 'other22'
  let foaSearchTerm = '';
  let foaViewMode = 'grid'; // 'grid', 'table'

  const FOA_EVAL_STORAGE_KEY = 'sft_foa_eval_notes';
  let foaEvalNotes = {};
  try {
    foaEvalNotes = JSON.parse(localStorage.getItem(FOA_EVAL_STORAGE_KEY) || '{}');
  } catch (e) {
    foaEvalNotes = {};
  }

  function escapeEvalAttr(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function getFoaEvalNote(year, kec) {
    const k = String(kec || '').trim().toUpperCase();
    return (foaEvalNotes[year] && foaEvalNotes[year][k]) || '';
  }

  async function saveFoaEvalNote(year, kec, val, inputEl) {
    const k = String(kec || '').trim().toUpperCase();
    const cleanVal = String(val || '').trim();
    if (!foaEvalNotes[year]) foaEvalNotes[year] = {};
    if (cleanVal) {
      foaEvalNotes[year][k] = cleanVal;
    } else {
      delete foaEvalNotes[year][k];
    }
    try {
      localStorage.setItem(FOA_EVAL_STORAGE_KEY, JSON.stringify(foaEvalNotes));
    } catch (e) {}

    try {
      await fetch('/api/market-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: cleanVal ? 'save' : 'delete',
          year: String(year),
          kind: 'foa_eval',
          key: k,
          title: cleanVal,
          desc: ''
        })
      });
      if (inputEl) {
        inputEl.style.borderColor = '#10b981';
        setTimeout(() => { inputEl.style.borderColor = '#cbd5e1'; }, 1200);
      }
    } catch (e) {}
  }

  function renderFoaEvalCell(year, kec) {
    const k = String(kec || '').trim().toUpperCase();
    const val = getFoaEvalNote(year, k);
    return `
      <td>
        <input
          type="text"
          class="foa-eval-input"
          data-eval-year="${escapeEvalAttr(year)}"
          data-eval-kec="${escapeEvalAttr(k)}"
          value="${escapeEvalAttr(val)}"
          placeholder="Ketik evaluasi..."
          style="width: 100%; min-width: 185px; padding: 6px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 12px; font-weight: 600; color: #0f172a; background: #ffffff; outline: none; box-sizing: border-box;"
        />
      </td>
    `;
  }

  function bindFoaEvalInputs(tbodyEl) {
    if (!tbodyEl) return;
    tbodyEl.querySelectorAll('.foa-eval-input').forEach(inp => {
      let debounceTimer = null;
      const persist = () => {
        clearTimeout(debounceTimer);
        saveFoaEvalNote(inp.dataset.evalYear, inp.dataset.evalKec, inp.value, inp);
      };
      inp.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(persist, 700);
      });
      inp.addEventListener('change', persist);
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          persist();
          inp.blur();
        }
      });
    });
  }

  async function syncFoaEvalFromServer() {
    try {
      const res = await fetch('/api/market-issues?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      if (json && json.success && json.data && typeof json.data === 'object') {
        ['2025', '2026'].forEach(yr => {
          const srvEval = json.data[yr] && json.data[yr].foa_eval;
          if (srvEval && typeof srvEval === 'object') {
            if (!foaEvalNotes[yr]) foaEvalNotes[yr] = {};
            Object.keys(srvEval).forEach(k => {
              const item = srvEval[k];
              const txt = typeof item === 'string' ? item : (item && item.title) || '';
              if (txt) foaEvalNotes[yr][k.toUpperCase()] = txt;
            });
          }
        });
        try {
          localStorage.setItem(FOA_EVAL_STORAGE_KEY, JSON.stringify(foaEvalNotes));
        } catch (e) {}
        if (summaryData) renderSummaryDistrictsTable(summaryData);
      }
    } catch (e) {}
  }

  async function loadSummaryData() {
    try {
      const [resSummary, resModels] = await Promise.all([
        fetch('data/branch_summary_foa.json?v=' + Date.now()),
        fetch('data/foa_district_models.json?v=' + Date.now())
      ]);

      if (resSummary.ok) {
        summaryData = await resSummary.json();
      }
      if (resModels.ok) {
        foaModelsData = await resModels.json();
      }

      renderSummaryView();
      syncFoaEvalFromServer();
      renderFoaModelsExplorer();

      // Sync live 2025 Summary & FOA from gid=2082103758
      fetch('/api/market-issues?__summary_foa_2025=1&t=' + Date.now(), { cache: 'no-store' })
        .then(r => r.ok ? r.json() : null)
        .then(live => {
          if (live && live.ok && live.summary2025 && summaryData && summaryData.summary2025) {
            if (live.summary2025.kpis) summaryData.summary2025.kpis = live.summary2025.kpis;
            if (Array.isArray(live.summary2025.sourcesRS) && live.summary2025.sourcesRS.length) {
              summaryData.summary2025.sourcesRS = live.summary2025.sourcesRS;
            }
            if (Array.isArray(live.summary2025.sourcesFOA) && live.summary2025.sourcesFOA.length) {
              summaryData.summary2025.sourcesFOA = live.summary2025.sourcesFOA;
            }
            if (currentYear === '2025') renderSummaryView();
          }
        })
        .catch(() => {});
    } catch (e) {
      console.warn('Gagal memuat data summary & FOA models:', e);
    }
  }

  function renderSummaryView() {
    if (!summaryData) return;

    const data = currentYear === '2025' ? summaryData.summary2025 : summaryData.summary2026;
    if (!data) return;

    // Update Year Pills UI
    document.querySelectorAll('.summary-year-pill').forEach(btn => {
      const yr = btn.getAttribute('data-year');
      if (yr === currentYear) {
        btn.classList.add('active');
        btn.style.background = '#0f172a';
        btn.style.color = '#ffffff';
        btn.style.borderColor = '#0f172a';
      } else {
        btn.classList.remove('active');
        btn.style.background = '#f8fafc';
        btn.style.color = '#475569';
        btn.style.borderColor = '#cbd5e1';
      }
    });

    const badgeYearSync = document.getElementById('sum-filter-sync-badge');
    if (badgeYearSync) {
      badgeYearSync.innerHTML = `<i class="fa-solid fa-filter"></i> Periode Terpilih: Tahun ${currentYear}`;
    }

    if (window.DistrictsMonthlyChart && typeof window.DistrictsMonthlyChart.setYear === 'function') {
      window.DistrictsMonthlyChart.setYear(currentYear);
    }

    // Update KPI Cards
    const kpis = data.kpis;
    const elRsTotal = document.getElementById('sum-kpi-rs-total');
    const elRsTarget = document.getElementById('sum-kpi-rs-target');
    const elAchv = document.getElementById('sum-kpi-achv');
    const elFoaPen = document.getElementById('sum-kpi-foa');

    if (elRsTotal) elRsTotal.textContent = kpis.rsTotal.toLocaleString('id-ID');
    if (elRsTarget) elRsTarget.textContent = kpis.rsTarget.toLocaleString('id-ID');

    const achvPct = kpis.rsTarget > 0 ? ((kpis.rsTotal / kpis.rsTarget) * 100).toFixed(1) : '100.0';
    if (elAchv) {
      elAchv.textContent = `${achvPct}%`;
      elAchv.style.color = parseFloat(achvPct) >= 100 ? '#15803d' : '#dc2626';
    }

    if (elFoaPen) {
      elFoaPen.textContent = `${kpis.actualFoaUnits} Unit (${kpis.actualFoaPercent.toFixed(1)}%)`;
    }

    const subTitle = document.getElementById('sum-header-subtitle');
    if (subTitle) {
      subTitle.textContent = currentYear === '2026'
        ? 'Tampilan resmi lembar kerja Summary Performance 2026 & Focus Operational Area (FOA) Tunas Toyota Kiaracondong'
        : 'Tampilan resmi lembar kerja Summary Performance 2025 & Focus Operational Area (FOA) Tunas Toyota Kiaracondong';
    }

    const sumSheetBtn = document.getElementById('sum-btn-sheet-link');
    if (sumSheetBtn) {
      if (currentYear === '2025') {
        sumSheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=2082103758';
        sumSheetBtn.title = 'Buka Data Summary & FOA 2025 (Sheet Summary 2025) di Google Sheets';
      } else {
        sumSheetBtn.href = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=2109739455';
        sumSheetBtn.title = 'Buka Data Summary & FOA 2026 (Sheet Summary 2026) di Google Sheets';
      }
    }

    function buildSpvTargets(totalTarget) {
      if (!totalTarget || totalTarget <= 0) return { ryan: 0, alvin: 0, riva: 0 };
      const ryan = Math.round(totalTarget * (305 / 713));
      const alvin = Math.round(totalTarget * (215 / 713));
      const riva = Math.max(0, totalTarget - ryan - alvin);
      return { ryan, alvin, riva };
    }

    function renderSpvCell(actual, target, textColor) {
      const pct = target > 0 ? ((actual / target) * 100).toFixed(0) : (actual > 0 ? '100' : '0');
      const pctColor = parseFloat(pct) >= 100 ? '#047857' : '#b91c1c';
      return `
        <td class="numeric" style="color: ${textColor}; font-weight: 800; line-height: 1.25;">
          <div>${actual.toLocaleString('id-ID')} <span style="font-size: 10.5px; font-weight: 600; color: #64748b;">/ ${target > 0 ? target.toLocaleString('id-ID') : '-'}</span></div>
          ${target > 0 ? `<div style="font-size: 10px; font-weight: 700; color: ${pctColor};">${pct}%</div>` : ''}
        </td>
      `;
    }

    function orderTotalLast(rows) {
      const list = Array.isArray(rows) ? rows : [];
      const nonTotal = list.filter(s => String(s.kpi || '').toUpperCase() !== 'RS' && String(s.kpi || '').toUpperCase() !== 'TOTAL');
      const totalRows = list.filter(s => String(s.kpi || '').toUpperCase() === 'RS' || String(s.kpi || '').toUpperCase() === 'TOTAL');
      return [...nonTotal, ...totalRows];
    }

    // Dynamically sync 2026 sourcesRS & sourcesFOA from live Total DO 2026 (window.__kirconAllTransactions)
    let sourcesRSList = data.sourcesRS;
    let sourcesFOAList = data.sourcesFOA;
    const liveTxAll = Array.isArray(window.__kirconAllTransactions) ? window.__kirconAllTransactions : [];
    const liveTx26 = liveTxAll.filter(t => String(t.year) === '2026');
    if (currentYear === '2026' && liveTx26.length >= 900) {
      const normSrc = x => {
        const u = String(x || '').toUpperCase().trim();
        if (u === 'RO' || u === 'R.O') return 'R.O';
        if (u.includes('DIGITAL')) return 'Digital';
        if (u.includes('REFEREN')) return 'Referensi';
        if (u.includes('WALK')) return 'Walk In';
        if (u.includes('DATA')) return 'Database';
        if (u.includes('PAMER')) return 'Pameran';
        return 'Other';
      };
      const mapSpvKey = spv => {
        const u = String(spv || '').toUpperCase();
        if (u.includes('RYAN') || u.includes('FERYANTO')) return 'actualRyan';
        if (u.includes('ALVIN')) return 'actualAlvin';
        if (u.includes('RIVA')) return 'actualRiva';
        return null;
      };
      const srcs = ['Digital', 'Referensi', 'R.O', 'Walk In', 'Database', 'Pameran'];
      const pctMap = { Digital: 0.30, Referensi: 0.20, 'R.O': 0.15, 'Walk In': 0.10, Database: 0.15, Pameran: 0.10 };
      const tgtRS = (data.kpis && data.kpis.rsTarget) ? data.kpis.rsTarget : 863;
      const tgtFoa = (data.kpis && data.kpis.targetFoaUnits) ? data.kpis.targetFoaUnits : 611;
      const buildLiveList = (list, totalTgt, isFoaMode) => {
        const counts = { RS: { total: 0, actualRyan: 0, actualAlvin: 0, actualRiva: 0 } };
        srcs.forEach(s => { counts[s] = { total: 0, actualRyan: 0, actualAlvin: 0, actualRiva: 0 }; });
        list.forEach(t => {
          const s = normSrc(t.source_prospek);
          const sk = mapSpvKey(t.spv);
          counts.RS.total++;
          if (sk) counts.RS[sk]++;
          if (counts[s]) {
            counts[s].total++;
            if (sk) counts[s][sk]++;
          }
        });
        return [
          { kpi: 'RS', ...(isFoaMode ? { targetFoa: totalTgt, actualFoa: counts.RS.total } : { targetCabang: totalTgt, actualRS: counts.RS.total }), actualRyan: counts.RS.actualRyan, actualAlvin: counts.RS.actualAlvin, actualRiva: counts.RS.actualRiva },
          ...srcs.map(s => ({
            kpi: s,
            ...(isFoaMode ? { targetFoa: Math.round(totalTgt * pctMap[s]), actualFoa: counts[s].total } : { targetCabang: Math.round(totalTgt * pctMap[s]), actualRS: counts[s].total }),
            actualRyan: counts[s].actualRyan,
            actualAlvin: counts[s].actualAlvin,
            actualRiva: counts[s].actualRiva
          }))
        ];
      };
      sourcesRSList = buildLiveList(liveTx26, tgtRS, false);
      sourcesFOAList = buildLiveList(liveTx26.filter(t => String(t.owner_city || '').toUpperCase().trim() === 'KOTA BANDUNG'), tgtFoa, true);
    }

    // Render Table 1 (Cabang) & Table 3 (SPV): RS by Sumber Prospek
    const tbodyRS = document.getElementById('tbody-sum-rs');
    const tbodyRSSpv = document.getElementById('tbody-sum-rs-spv');
    if (tbodyRS || tbodyRSSpv) {
      const orderedRS = orderTotalLast(sourcesRSList);
      const runningTgt2026 = (data.meta && data.meta.activeMonths >= 12) || liveTx26.length >= 900 ? 863 : 779;
      const baseTotalRS = (orderedRS.find(r => String(r.kpi || '').toUpperCase() === 'RS' || String(r.kpi || '').toUpperCase() === 'TOTAL') || {}).targetCabang || 711;
      const rsScale = currentYear === '2026' && baseTotalRS > 0 && baseTotalRS !== runningTgt2026 ? (runningTgt2026 / baseTotalRS) : 1;

      if (tbodyRS) {
        tbodyRS.innerHTML = orderedRS.map((s, idx) => {
          const isTotal = String(s.kpi || '').toUpperCase() === 'RS' || String(s.kpi || '').toUpperCase() === 'TOTAL';
          const label = isTotal ? 'Total' : s.kpi;
          const rowStyle = isTotal
            ? 'background: #f1f5f9; font-weight: 800; border-top: 2px solid #94a3b8;'
            : (idx % 2 === 1 ? 'background: #f8fafc;' : '');
          const rowTarget = isTotal && currentYear === '2026' ? runningTgt2026 : Math.round((s.targetCabang || 0) * rsScale);
          const achv = rowTarget > 0 ? ((s.actualRS / rowTarget) * 100).toFixed(1) : (s.actualRS > 0 ? '100.0' : '0.0');
          const badgeStyle = parseFloat(achv) >= 100
            ? 'background: #ecfdf5; color: #047857; font-weight: 800; padding: 2px 7px; border-radius: 5px;'
            : 'background: #fee2e2; color: #b91c1c; font-weight: 800; padding: 2px 7px; border-radius: 5px;';
          return `
            <tr style="${rowStyle}">
              <td style="font-weight: 800; color: #0f172a;">${label}</td>
              <td class="numeric" style="font-weight: 700; color: #475569;">${rowTarget > 0 ? rowTarget.toLocaleString('id-ID') : '-'}</td>
              <td class="numeric" style="font-weight: 800; color: #1d4ed8; background: #eff6ff;">${s.actualRS.toLocaleString('id-ID')}</td>
              <td style="text-align: center;"><span style="${badgeStyle}">${achv}%</span></td>
            </tr>
          `;
        }).join('');
      }

      if (tbodyRSSpv) {
        tbodyRSSpv.innerHTML = orderedRS.map((s, idx) => {
          const isTotal = String(s.kpi || '').toUpperCase() === 'RS' || String(s.kpi || '').toUpperCase() === 'TOTAL';
          const label = isTotal ? 'Total' : s.kpi;
          const rowStyle = isTotal
            ? 'background: #f1f5f9; font-weight: 800; border-top: 2px solid #94a3b8;'
            : (idx % 2 === 1 ? 'background: #f8fafc;' : '');
          const rowTarget = isTotal && currentYear === '2026' ? runningTgt2026 : Math.round((s.targetCabang || 0) * rsScale);
          const spvTgt = buildSpvTargets(rowTarget);
          return `
            <tr style="${rowStyle}">
              <td style="font-weight: 800; color: #0f172a;">${label}</td>
              ${renderSpvCell(s.actualRyan, spvTgt.ryan, '#6d28d9')}
              ${renderSpvCell(s.actualAlvin, spvTgt.alvin, '#047857')}
              ${renderSpvCell(s.actualRiva, spvTgt.riva, '#b45309')}
            </tr>
          `;
        }).join('');
      }
    }

    // Render Table 2 (Cabang) & Table 4 (SPV): RS FOA by Sumber Prospek
    const tbodyFOA = document.getElementById('tbody-sum-foa');
    const tbodyFOASpv = document.getElementById('tbody-sum-foa-spv');
    if (tbodyFOA || tbodyFOASpv) {
      const orderedFOA = orderTotalLast(sourcesFOAList);
      if (tbodyFOA) {
        tbodyFOA.innerHTML = orderedFOA.map((s, idx) => {
          const isTotal = String(s.kpi || '').toUpperCase() === 'RS' || String(s.kpi || '').toUpperCase() === 'TOTAL';
          const label = isTotal ? 'Total' : s.kpi;
          const rowStyle = isTotal
            ? 'background: #f1f5f9; font-weight: 800; border-top: 2px solid #94a3b8;'
            : (idx % 2 === 1 ? 'background: #f8fafc;' : '');
          const achv = s.targetFoa > 0 ? ((s.actualFoa / s.targetFoa) * 100).toFixed(1) : (s.actualFoa > 0 ? '100.0' : '0.0');
          const badgeStyle = parseFloat(achv) >= 100
            ? 'background: #ecfdf5; color: #047857; font-weight: 800; padding: 2px 7px; border-radius: 5px;'
            : 'background: #fee2e2; color: #b91c1c; font-weight: 800; padding: 2px 7px; border-radius: 5px;';
          return `
            <tr style="${rowStyle}">
              <td style="font-weight: 800; color: #0f172a;">${label}</td>
              <td class="numeric" style="font-weight: 700; color: #475569;">${s.targetFoa > 0 ? s.targetFoa.toLocaleString('id-ID') : '-'}</td>
              <td class="numeric" style="font-weight: 800; color: #0891b2; background: #ecfeff;">${s.actualFoa.toLocaleString('id-ID')}</td>
              <td style="text-align: center;"><span style="${badgeStyle}">${achv}%</span></td>
            </tr>
          `;
        }).join('');
      }

      if (tbodyFOASpv) {
        tbodyFOASpv.innerHTML = orderedFOA.map((s, idx) => {
          const isTotal = String(s.kpi || '').toUpperCase() === 'RS' || String(s.kpi || '').toUpperCase() === 'TOTAL';
          const label = isTotal ? 'Total' : s.kpi;
          const rowStyle = isTotal
            ? 'background: #f1f5f9; font-weight: 800; border-top: 2px solid #94a3b8;'
            : (idx % 2 === 1 ? 'background: #f8fafc;' : '');
          const spvTgt = buildSpvTargets(s.targetFoa);
          return `
            <tr style="${rowStyle}">
              <td style="font-weight: 800; color: #0f172a;">${label}</td>
              ${renderSpvCell(s.actualRyan, spvTgt.ryan, '#6d28d9')}
              ${renderSpvCell(s.actualAlvin, spvTgt.alvin, '#047857')}
              ${renderSpvCell(s.actualRiva, spvTgt.riva, '#b45309')}
            </tr>
          `;
        }).join('');
      }
    }

    // Render Table 3: 30 Kecamatan / Monitoring Kecamatan (Dynamic 2025 vs 2026)
    renderDistrictsTable();
  }

  function renderDistrictsTable() {
    if (!summaryData) return;

    const data = currentYear === '2025' ? summaryData.summary2025 : summaryData.summary2026;
    if (!data || !data.districts) return;

    const thead = document.getElementById('thead-sum-districts');
    const tbody = document.getElementById('tbody-sum-districts');
    const tfoot = document.getElementById('tfoot-sum-districts');
    const titleText = document.getElementById('sum-districts-title-text');
    const subtitle = document.getElementById('sum-districts-subtitle');
    const badge = document.getElementById('sum-districts-badge');

    // Filter districts based on sumDistFilter and sumDistSearch
    let list = data.districts;
    if (sumDistFilter === 'foa8') {
      list = list.filter(d => d.isFoa);
    } else if (sumDistFilter === 'other22') {
      list = list.filter(d => !d.isFoa);
    }

    if (sumDistSearch) {
      const q = sumDistSearch.toLowerCase().trim();
      list = list.filter(d => d.kecamatan.toLowerCase().includes(q));
    }

    // Update filter buttons styling
    document.querySelectorAll('.sum-dist-filter-btn').forEach(btn => {
      const f = btn.getAttribute('data-filter');
      if (f === sumDistFilter) {
        btn.classList.add('active');
        btn.style.background = f === 'foa8' ? '#d97706' : '#0f172a';
        btn.style.color = '#ffffff';
        btn.style.borderColor = f === 'foa8' ? '#d97706' : '#0f172a';
        btn.style.fontWeight = '800';
      } else {
        btn.classList.remove('active');
        btn.style.background = '#ffffff';
        btn.style.color = '#334155';
        btn.style.borderColor = '#cbd5e1';
        btn.style.fontWeight = '700';
      }
    });

    if (currentYear === '2025') {
      // 2025 Mode: Sheet Summary 2025 (30 Kecamatan Market Share & Retention)
      if (titleText) titleText.textContent = 'DATA 30 KECAMATAN KOTA BANDUNG (POLREG & SUMMARY 2025)';
      if (subtitle) subtitle.textContent = 'Pencapaian volume penjualan unit, Market Share Toyota, Kontribusi Cabang, dan Service Retention 30 Kecamatan se-Kota Bandung (Tahun 2025)';
      if (badge) {
        badge.className = '';
        badge.style.cssText = 'font-size: 12px; font-weight: 800; background: #eff6ff; color: #1d4ed8; padding: 4px 12px; border-radius: 20px; border: 1px solid #bfdbfe;';
        badge.innerHTML = '<i class="fa-solid fa-chart-pie"></i> 30 Kecamatan Terdata | Rata-rata MS: 32% | Retention: 80%';
      }

      if (thead) {
        thead.innerHTML = `
          <tr>
            <th style="width: 45px; text-align: center;">No</th>
            <th style="min-width: 170px;">Kecamatan Kota Bandung</th>
            <th style="text-align: center; width: 120px;">Kategori Wilayah</th>
            <th class="numeric" style="background: #eff6ff; color: #1d4ed8; font-weight: 800; min-width: 110px;">Volume 2025</th>
            <th class="numeric" style="background: #f0fdf4; color: #15803d; font-weight: 800; min-width: 110px;">Market Share Toyota</th>
            <th class="numeric" style="color: #64748b; min-width: 100px;">MS Non-Toyota</th>
            <th class="numeric" style="color: #0369a1; font-weight: 700; min-width: 100px;">Cont. Tunas KC</th>
            <th class="numeric" style="background: #faf5ff; color: #7e22ce; font-weight: 700; min-width: 110px;">Retention (1st-7th)</th>
            <th style="min-width: 210px;">Evaluasi</th>
          </tr>
        `;
      }

      if (tbody) {
        if (list.length === 0) {
          tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; padding: 30px; color: #94a3b8;">Tidak ditemukan kecamatan dengan kata kunci "${sumDistSearch}".</td></tr>`;
        } else {
          tbody.innerHTML = list.map((d, idx) => {
            const isFoa = !!d.isFoa;
            const isFoaBadge = isFoa
              ? '<span style="background: #fef3c7; color: #92400e; font-weight: 800; font-size: 11px; padding: 4px 10px; border-radius: 20px; border: 1.5px solid #f59e0b; display: inline-flex; align-items: center; gap: 5px; box-shadow: 0 1px 3px rgba(245,158,11,0.2); white-space: nowrap;"><i class="fa-solid fa-star" style="color: #d97706;"></i> 8 FOA UTAMA</span>'
              : '<span style="background: #f1f5f9; color: #64748b; font-weight: 600; font-size: 10.5px; padding: 3px 8px; border-radius: 12px; border: 1px solid #e2e8f0; white-space: nowrap;">Kota Bandung</span>';

            const msPct = parseFloat(d.msToyota) || 0;
            const msBadgeStyle = msPct >= 32
              ? 'background: #dcfce7; color: #15803d; font-weight: 800; padding: 2px 8px; border-radius: 6px;'
              : 'background: #fee2e2; color: #b91c1c; font-weight: 800; padding: 2px 8px; border-radius: 6px;';

            const retPct = parseFloat(d.retention) || 0;
            const retBadgeStyle = retPct >= 80
              ? 'background: #f3e8ff; color: #7e22ce; font-weight: 800; padding: 2px 8px; border-radius: 6px;'
              : 'background: #fffbeb; color: #b45309; font-weight: 800; padding: 2px 8px; border-radius: 6px;';

            const rowStyle = isFoa
              ? 'background: #fffbeb; border-left: 4px solid #f59e0b;'
              : (idx % 2 === 1 ? 'background: #f8fafc;' : 'background: #ffffff;');

            const noCell = isFoa
              ? `<span style="background: #fef3c7; color: #92400e; font-weight: 800; border: 1px solid #fde68a; border-radius: 4px; padding: 2px 6px; font-size: 11px;">#${idx + 1}</span>`
              : `${idx + 1}`;

            const kecCell = isFoa
              ? `<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                   <span style="display: inline-flex; align-items: center; gap: 6px; font-weight: 800; color: #0f172a; font-size: 12.5px;">
                     <i class="fa-solid fa-star" style="color: #f59e0b; font-size: 13px;"></i> KEC. ${d.kecamatan}
                   </span>
                   <span style="background: linear-gradient(135deg, #f59e0b, #d97706); color: #ffffff; font-size: 9.5px; font-weight: 800; padding: 2px 7px; border-radius: 4px; box-shadow: 0 1px 2px rgba(217,119,6,0.25); white-space: nowrap; letter-spacing: 0.3px;">
                     <i class="fa-solid fa-crosshairs" style="color: #fef08a; font-size: 10px; margin-right: 2px;"></i> FOKUS FOA
                   </span>
                 </div>`
              : `<span style="font-weight: 700; color: #334155;">
                   <i class="fa-solid fa-location-dot" style="color: #94a3b8; margin-right: 6px;"></i>KEC. ${d.kecamatan}
                 </span>`;

            return `
              <tr class="${isFoa ? 'row-foa-district' : ''}" style="${rowStyle}">
                <td style="text-align: center; font-weight: 700; color: #64748b;">${noCell}</td>
                <td>${kecCell}</td>
                <td style="text-align: center;">${isFoaBadge}</td>
                <td class="numeric" style="font-weight: 800; color: #1d4ed8; background: ${isFoa ? '#fef3c7' : '#eff6ff'};">${d.rsUnits} Unit</td>
                <td class="numeric" style="text-align: center;"><span style="${msBadgeStyle}">${d.msToyota}</span></td>
                <td class="numeric" style="color: #64748b; font-weight: 600;">${d.msNonToyota}</td>
                <td class="numeric" style="color: #0369a1; font-weight: 700;">${d.contTunas}</td>
                <td class="numeric" style="text-align: center;"><span style="${retBadgeStyle}">${d.retention}</span></td>
                ${renderFoaEvalCell('2025', d.kecamatan)}
              </tr>
            `;
          }).join('');
          bindFoaEvalInputs(tbody);
        }
      }

      if (tfoot) {
        let totUnits = 0;
        list.forEach(d => totUnits += (d.rsUnits || 0));
        tfoot.innerHTML = `
          <tr style="background: #0f172a; color: #ffffff; font-weight: 800; font-size: 12px;">
            <td colspan="3" style="padding: 10px 14px;">TOTAL / RATA-RATA WILAYAH TERPILIH (${list.length} KECAMATAN)</td>
            <td class="numeric" style="color: #60a5fa; font-weight: 800;">${totUnits} Unit</td>
            <td class="numeric" style="color: #4ade80; font-weight: 800; text-align: center;">32.0%</td>
            <td class="numeric" style="color: #cbd5e1; text-align: right;">68.0%</td>
            <td class="numeric" style="color: #38bdf8; text-align: right;">6.0%</td>
            <td class="numeric" style="color: #c084fc; font-weight: 800; text-align: center;">80.0%</td>
            <td>-</td>
          </tr>
        `;
      }
    } else {
      // 2026 Mode: Monitoring 2025 vs 2026 Comparison
      if (titleText) titleText.textContent = 'MONITORING KINERJA KECAMATAN FOA & KOTA BANDUNG (2025 VS 2026)';
      if (subtitle) subtitle.textContent = 'Evaluasi perbandingan pertumbuhan volume penjualan unit pada kecamatan Kota Bandung & 8 fokus FOA cabang (Target FOA: 1 Unit / Bulan)';
      const activeMonths = (data.meta && data.meta.activeMonths) || ((data.kpis && data.kpis.actualFoaUnits > 601) ? 12 : ((data.kpis && data.kpis.actualFoaUnits > 535) ? 11 : 10));
      const foa8Actual = list.filter(d => !!d.isFoa).reduce((s, d) => s + (d.rs2026 || 0), 0);
      const foa8Target = 8 * activeMonths;
      const foa8Pct = foa8Target > 0 ? ((foa8Actual / foa8Target) * 100).toFixed(1) : '0.0';
      if (badge) {
        badge.className = '';
        badge.style.cssText = 'font-size: 12px; font-weight: 800; background: #ecfdf5; color: #047857; padding: 4px 12px; border-radius: 20px; border: 1px solid #a7f3d0;';
        badge.innerHTML = `<i class="fa-solid fa-bullseye" style="color: #059669;"></i> Realisasi 8 FOA: ${foa8Actual} Unit / Target ${foa8Target} Unit (${foa8Pct}% &bull; Target 1 Unit/bln per kec)`;
      }
      if (thead) {
        thead.innerHTML = `
          <tr>
            <th style="width: 45px; text-align: center;">No</th>
            <th style="min-width: 170px;">Kecamatan Kota Bandung</th>
            <th style="text-align: center; width: 120px;">Kategori Wilayah</th>
            <th class="numeric" style="background: #f8fafc; color: #64748b; min-width: 100px;">Volume 2025</th>
            <th class="numeric" style="background: #eff6ff; color: #1d4ed8; font-weight: 800; min-width: 110px;">Volume 2026</th>
            <th class="numeric" style="background: #f0fdf4; color: #166534; font-weight: 800; min-width: 115px; text-align: center;">Target FOA (1/bln)</th>
            <th class="numeric" style="min-width: 110px;">Pertumbuhan</th>
            <th style="text-align: center; min-width: 120px;">Status</th>
            <th style="min-width: 210px;">Evaluasi</th>
          </tr>
        `;
      }

      if (tbody) {
        if (list.length === 0) {
          tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; padding: 30px; color: #94a3b8;">Tidak ditemukan kecamatan dengan kata kunci "${sumDistSearch}".</td></tr>`;
        } else {
          tbody.innerHTML = list.map((d, idx) => {
            const isFoa = !!d.isFoa;
            const isFoaBadge = isFoa
              ? '<span style="background: #fef3c7; color: #92400e; font-weight: 800; font-size: 11px; padding: 4px 10px; border-radius: 20px; border: 1.5px solid #f59e0b; display: inline-flex; align-items: center; gap: 5px; box-shadow: 0 1px 3px rgba(245,158,11,0.2); white-space: nowrap;"><i class="fa-solid fa-star" style="color: #d97706;"></i> 8 FOA (1/bln)</span>'
              : '<span style="background: #f1f5f9; color: #64748b; font-weight: 600; font-size: 10.5px; padding: 3px 8px; border-radius: 12px; border: 1px solid #e2e8f0; white-space: nowrap;">Kota Bandung</span>';

            const isGrowth = (d.status || '').toUpperCase().includes('GROWTH');
            const growthBadge = isGrowth
              ? '<span style="background: #ecfdf5; color: #047857; font-weight: 800; padding: 3px 8px; border-radius: 6px; border: 1px solid #a7f3d0;"><i class="fa-solid fa-arrow-trend-up"></i> GROWTH</span>'
              : '<span style="background: #fffbeb; color: #b45309; font-weight: 800; padding: 3px 8px; border-radius: 6px; border: 1px solid #fde68a;"><i class="fa-solid fa-clock-rotate-left"></i> ON PROGRESS</span>';

            const diff = d.diff !== undefined ? d.diff : (d.rs2026 - d.rs2025);
            const diffText = diff > 0 ? `+${diff}` : `${diff}`;
            const diffPctText = d.diffPct ? ` (${diff >= 0 ? '+' : ''}${d.diffPct}%)` : '';
            const diffStyle = diff >= 0 ? 'color: #15803d; font-weight: 800;' : 'color: #dc2626; font-weight: 800;';

            const rowStyle = isFoa
              ? 'background: #fffbeb; border-left: 4px solid #f59e0b;'
              : (idx % 2 === 1 ? 'background: #f8fafc;' : 'background: #ffffff;');

            const noCell = isFoa
              ? `<span style="background: #fef3c7; color: #92400e; font-weight: 800; border: 1px solid #fde68a; border-radius: 4px; padding: 2px 6px; font-size: 11px;">#${idx + 1}</span>`
              : `${idx + 1}`;

            const kecCell = isFoa
              ? `<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                   <span style="display: inline-flex; align-items: center; gap: 6px; font-weight: 800; color: #0f172a; font-size: 12.5px;">
                     <i class="fa-solid fa-star" style="color: #f59e0b; font-size: 13px;"></i> KEC. ${d.kecamatan}
                   </span>
                   <span style="background: linear-gradient(135deg, #f59e0b, #d97706); color: #ffffff; font-size: 9.5px; font-weight: 800; padding: 2px 7px; border-radius: 4px; box-shadow: 0 1px 2px rgba(217,119,6,0.25); white-space: nowrap; letter-spacing: 0.3px;">
                     <i class="fa-solid fa-bullseye" style="color: #fef08a; font-size: 10px; margin-right: 2px;"></i> TARGET: 1/BLN
                   </span>
                 </div>`
              : `<span style="font-weight: 700; color: #334155;">
                   <i class="fa-solid fa-location-dot" style="color: #94a3b8; margin-right: 6px;"></i>KEC. ${d.kecamatan}
                 </span>`;

            // Target semua kecamatan: 1 unit / bln
            const tgt = activeMonths;
            const achv = tgt > 0 ? ((d.rs2026 / tgt) * 100).toFixed(0) : '0';
            const isAchieved = d.rs2026 >= tgt;
            const targetCell = `
              <td class="numeric" style="text-align: center; background: ${isAchieved ? '#ecfdf5' : '#fef2f2'}; border: 1px solid #e2e8f0;">
                <span style="font-weight: 800; color: ${isAchieved ? '#15803d' : '#b91c1c'};">${tgt} Unit</span>
                <span style="font-size: 10px; font-weight: 700; padding: 1px 5px; border-radius: 4px; margin-left: 4px; ${isAchieved ? 'background: #dcfce7; color: #166534;' : 'background: #fee2e2; color: #991b1b;'}">${achv}%</span>
              </td>
            `;

            return `
              <tr class="${isFoa ? 'row-foa-district' : ''}" style="${rowStyle}">
                <td style="text-align: center; font-weight: 700; color: #64748b;">${noCell}</td>
                <td>${kecCell}</td>
                <td style="text-align: center;">${isFoaBadge}</td>
                <td class="numeric" style="font-weight: 700; color: #64748b;">${d.rs2025} Unit</td>
                <td class="numeric" style="font-weight: 800; color: #1d4ed8; background: ${isFoa ? '#fef3c7' : '#eff6ff'};">${d.rs2026} Unit</td>
                ${targetCell}
                <td class="numeric" style="${diffStyle}">${diffText} Unit${diffPctText}</td>
                <td style="text-align: center;">${growthBadge}</td>
                ${renderFoaEvalCell('2026', d.kecamatan)}
              </tr>
            `;
          }).join('');
          bindFoaEvalInputs(tbody);
        }
      }

      if (tfoot) {
        let tot25 = 0;
        let tot26 = 0;
        let totTgtFoa = 0;
        let foaCount = 0;

        list.forEach(d => {
          tot25 += (d.rs2025 || 0);
          tot26 += (d.rs2026 || 0);
          totTgtFoa += activeMonths;
          foaCount++;
        });
        const netDiff = tot26 - tot25;
        const netDiffPct = tot25 > 0 ? ((netDiff / tot25) * 100).toFixed(1) : '0.0';
        const signDiff = netDiff >= 0 ? '+' : '';
        const tgtSummaryStr = foaCount > 0 ? `${totTgtFoa} Unit (${((tot26 / totTgtFoa) * 100).toFixed(0)}%)` : '-';

        tfoot.innerHTML = `
          <tr style="background: #0f172a; color: #ffffff; font-weight: 800; font-size: 12px;">
            <td colspan="3" style="padding: 10px 14px;">TOTAL WILAYAH TERPILIH (${list.length} KECAMATAN)</td>
            <td class="numeric" style="color: #cbd5e1; font-weight: 800;">${tot25} Unit</td>
            <td class="numeric" style="color: #60a5fa; font-weight: 800;">${tot26} Unit</td>
            <td class="numeric" style="color: #4ade80; font-weight: 800; text-align: center;" title="Total Target 1 Unit/bln untuk ${foaCount} FOA">${tgtSummaryStr}</td>
            <td class="numeric" style="color: #4ade80; font-weight: 800;">${signDiff}${netDiff} Unit (${signDiff}${netDiffPct}%)</td>
            <td style="text-align: center;"><span style="background: #166534; color: #86efac; padding: 2px 8px; border-radius: 4px; font-size: 11px;">GROWTH</span></td>
            <td>-</td>
          </tr>
        `;
      }
    }
  }

  // -------------------------------------------------------------
  // FOA & 30 KECAMATAN MODEL FAVORIT EXPLORER
  // -------------------------------------------------------------
  function getFilteredDistricts() {
    if (!foaModelsData || !foaModelsData.districts) return [];

    let list = foaModelsData.districts;

    // Filter by Region Category
    if (foaActiveFilter === 'foa8') {
      list = list.filter(d => d.isFoa);
    } else if (foaActiveFilter === 'other22') {
      list = list.filter(d => !d.isFoa);
    }

    // Filter by Search Term
    if (foaSearchTerm) {
      const q = foaSearchTerm.toLowerCase().trim();
      list = list.filter(d => {
        const inName = d.name.toLowerCase().includes(q);
        const inTopCar = d.topCarOverall && d.topCarOverall.name.toLowerCase().includes(q);
        const inTopToyota = d.topToyotaCar && d.topToyotaCar.name.toLowerCase().includes(q);
        const inModels = (d.topModels || []).some(m => m.name.toLowerCase().includes(q));
        return inName || inTopCar || inTopToyota || inModels;
      });
    }

    return list;
  }

  function renderFoaModelsExplorer() {
    const list = getFilteredDistricts();

    // Update Counter
    const counterEl = document.getElementById('foa-showing-counter');
    if (counterEl) {
      counterEl.textContent = `Menampilkan ${list.length} dari 30 Kecamatan`;
    }

    // Update Active Filter Button Styles
    document.querySelectorAll('.foa-filter-btn').forEach(btn => {
      const f = btn.getAttribute('data-filter');
      if (f === foaActiveFilter) {
        btn.classList.add('active');
        btn.style.background = f === 'foa8' ? '#d97706' : '#0f172a';
        btn.style.color = '#ffffff';
        btn.style.borderColor = f === 'foa8' ? '#d97706' : '#0f172a';
        btn.style.fontWeight = '800';
      } else {
        btn.classList.remove('active');
        btn.style.background = '#ffffff';
        btn.style.color = '#334155';
        btn.style.borderColor = '#cbd5e1';
        btn.style.fontWeight = '700';
      }
    });

    // View Switcher Buttons
    const btnGrid = document.getElementById('btn-foa-view-grid');
    const btnTable = document.getElementById('btn-foa-view-table');
    const gridView = document.getElementById('foa-model-grid-view');
    const tableView = document.getElementById('foa-model-table-view');

    if (foaViewMode === 'grid') {
      if (btnGrid) {
        btnGrid.style.background = '#0f172a';
        btnGrid.style.color = '#ffffff';
      }
      if (btnTable) {
        btnTable.style.background = '#ffffff';
        btnTable.style.color = '#64748b';
      }
      if (gridView) gridView.style.display = 'grid';
      if (tableView) tableView.style.display = 'none';
      renderDistrictCards(list);
    } else {
      if (btnGrid) {
        btnGrid.style.background = '#ffffff';
        btnGrid.style.color = '#64748b';
      }
      if (btnTable) {
        btnTable.style.background = '#0f172a';
        btnTable.style.color = '#ffffff';
      }
      if (gridView) gridView.style.display = 'none';
      if (tableView) tableView.style.display = 'block';
      renderDistrictTable(list);
    }
  }

  function renderDistrictCards(list) {
    const gridEl = document.getElementById('foa-model-grid-view');
    if (!gridEl) return;

    if (list.length === 0) {
      gridEl.innerHTML = `
        <div style="grid-column: 1 / -1; padding: 40px 20px; text-align: center; background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 12px;">
          <i class="fa-solid fa-car-side" style="font-size: 32px; color: #94a3b8; margin-bottom: 10px;"></i>
          <h4 style="margin: 0; color: #334155; font-size: 15px; font-weight: 700;">Tidak ditemukan kecamatan dengan kata kunci "${foaSearchTerm}"</h4>
          <p style="margin: 6px 0 0 0; color: #64748b; font-size: 13px;">Coba gunakan nama kecamatan lain atau hapus filter pencarian.</p>
        </div>
      `;
      return;
    }

    gridEl.innerHTML = list.map(d => {
      // FOA Distinction
      const cardStyle = d.isFoa
        ? 'border: 2px solid #f59e0b; background: linear-gradient(180deg, #fffdf5 0%, #ffffff 50px); box-shadow: 0 4px 12px rgba(245, 158, 11, 0.09);'
        : 'border: 1px solid #e2e8f0; background: #ffffff; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);';

      const badgeHtml = d.isFoa
        ? `<span style="background: #fef3c7; color: #92400e; border: 1px solid #fde68a; font-weight: 800; font-size: 10.5px; padding: 3px 10px; border-radius: 20px; display: inline-flex; align-items: center; gap: 5px;">
            <i class="fa-solid fa-star" style="color: #d97706;"></i> 8 FOKUS FOA CABANG
           </span>`
        : `<span style="background: #f1f5f9; color: #475569; font-weight: 700; font-size: 10.5px; padding: 3px 10px; border-radius: 20px; display: inline-flex; align-items: center; gap: 5px;">
            <i class="fa-solid fa-city" style="color: #64748b;"></i> KOTA BANDUNG
           </span>`;

      // Top Car Hero Box
      const topCar = d.topCarOverall || { name: 'Data Belum Tersedia', units: 0, share: 0, merk: 'TOYOTA', isToyota: true };
      const isTopToyota = topCar.isToyota;
      const topCarBoxBg = isTopToyota ? '#f0fdf4' : '#fff7ed';
      const topCarBoxBorder = isTopToyota ? '#bbf7d0' : '#fed7aa';
      const topCarBoxColor = isTopToyota ? '#15803d' : '#c2410c';
      const topCarIcon = isTopToyota ? '<i class="fa-solid fa-crown" style="color: #16a34a;"></i>' : '<i class="fa-solid fa-fire" style="color: #ea580c;"></i>';

      // Top Toyota Car
      const topToyota = d.topToyotaCar || { name: '-', units: 0, share: 0 };

      // Mini Breakdown of Top 3 Models
      const top3 = (d.topModels || []).slice(0, 3);
      const top3BarsHtml = top3.map(m => {
        const isToy = m.isToyota;
        const barColor = isToy ? '#2563eb' : '#94a3b8';
        const brandBadge = isToy
          ? '<span style="font-size: 9.5px; font-weight: 800; color: #ffffff; background: #dc2626; padding: 1px 5px; border-radius: 4px;">TOYOTA</span>'
          : `<span style="font-size: 9.5px; font-weight: 700; color: #475569; background: #e2e8f0; padding: 1px 5px; border-radius: 4px;">${m.merk}</span>`;

        return `
          <div style="margin-bottom: 6px;">
            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px; margin-bottom: 2px;">
              <span style="font-weight: 700; color: #1e293b; display: inline-flex; align-items: center; gap: 5px; max-width: 70%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                ${brandBadge} ${m.name}
              </span>
              <span style="font-weight: 800; color: #0f172a;">${m.units} Unit <span style="font-weight: 600; color: #64748b;">(${m.share}%)</span></span>
            </div>
            <div style="height: 5px; width: 100%; background: #f1f5f9; border-radius: 10px; overflow: hidden;">
              <div style="height: 100%; width: ${Math.min(100, (m.share * 3))}%; background: ${barColor}; border-radius: 10px;"></div>
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="district-model-card" style="border-radius: 12px; padding: 18px; display: flex; flex-direction: column; justify-content: space-between; transition: transform 0.2s, box-shadow 0.2s; ${cardStyle}">
          <div>
            <!-- Card Header -->
            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 10px;">
              <div>
                ${badgeHtml}
                <h4 style="margin: 8px 0 0 0; font-size: 15px; font-weight: 800; color: #0f172a; display: flex; align-items: center; gap: 6px;">
                  <i class="fa-solid fa-location-dot" style="color: ${d.isFoa ? '#d97706' : '#dc2626'}; font-size: 13px;"></i>
                  KEC. ${d.name.toUpperCase()}
                </h4>
              </div>
              <div style="text-align: right;">
                <span style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; display: block;">Total Pasar Polreg</span>
                <span style="font-size: 13px; font-weight: 800; color: #0f172a;">${d.totalMarket.toLocaleString('id-ID')} <span style="font-size: 10.5px; font-weight: 600; color: #64748b;">Unit</span></span>
              </div>
            </div>

            <!-- Stats Bar -->
            <div style="display: flex; align-items: center; justify-content: space-between; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 7px 12px; margin-bottom: 12px; font-size: 11px;">
              <div>
                <span style="color: #64748b;">Toyota Share:</span>
                <strong style="color: #1d4ed8; margin-left: 4px;">${d.toyotaShare.toFixed(1)}%</strong>
              </div>
              <div style="border-left: 1px solid #cbd5e1; height: 14px; margin: 0 8px;"></div>
              <div>
                <span style="color: #64748b;">Tunas KC Sales:</span>
                <strong style="color: #047857; margin-left: 4px;">${d.tunasKcTotalDeliveries} Unit</strong>
              </div>
            </div>

            <!-- Hero Top Model #1 Box -->
            <div style="background: ${topCarBoxBg}; border: 1px solid ${topCarBoxBorder}; border-radius: 8px; padding: 10px 12px; margin-bottom: 12px;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
                <span style="font-size: 10px; font-weight: 800; color: ${topCarBoxColor}; text-transform: uppercase; letter-spacing: 0.5px; display: inline-flex; align-items: center; gap: 4px;">
                  ${topCarIcon} MODEL FAVORIT #1 WILAYAH
                </span>
                <span style="font-size: 10.5px; font-weight: 800; color: ${topCarBoxColor}; background: rgba(255,255,255,0.7); padding: 1px 6px; border-radius: 4px;">
                  ${topCar.units} Unit (${topCar.share}%)
                </span>
              </div>
              <div style="font-size: 13px; font-weight: 800; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${topCar.name}">
                ${topCar.name}
              </div>
            </div>

            <!-- Top Toyota Model Box -->
            <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 8px 12px; margin-bottom: 14px;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
                <span style="font-size: 10px; font-weight: 800; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.4px;">
                  <i class="fa-solid fa-car" style="color: #2563eb; margin-right: 3px;"></i> TOYOTA TERLARIS
                </span>
                <span style="font-size: 10.5px; font-weight: 800; color: #1d4ed8;">
                  ${topToyota.units} Unit (${topToyota.share}%)
                </span>
              </div>
              <div style="font-size: 12px; font-weight: 800; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${topToyota.name}">
                ${topToyota.name}
              </div>
            </div>

            <!-- Top 3 Model Breakdown -->
            <div style="margin-bottom: 14px;">
              <span style="font-size: 10.5px; font-weight: 700; color: #64748b; text-transform: uppercase; display: block; margin-bottom: 6px;">
                Dominasi 3 Model Teratas:
              </span>
              ${top3BarsHtml}
            </div>
          </div>

          <!-- Card Action Button -->
          <button type="button" class="btn-open-district-detail" data-id="${d.id}"
            style="width: 100%; padding: 8px 12px; border: 1px solid ${d.isFoa ? '#d97706' : '#cbd5e1'}; background: ${d.isFoa ? '#fffbeb' : '#f8fafc'}; color: ${d.isFoa ? '#92400e' : '#1e293b'}; border-radius: 8px; font-size: 11.5px; font-weight: 800; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; transition: all 0.2s;">
            <span>Lihat Rincian Seluruh Model</span>
            <i class="fa-solid fa-chevron-right" style="font-size: 10px;"></i>
          </button>
        </div>
      `;
    }).join('');

    // Attach click events
    gridEl.querySelectorAll('.btn-open-district-detail').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        if (id) openDistrictModal(id);
      });
    });
  }

  function renderDistrictTable(list) {
    const tbody = document.getElementById('tbody-foa-model-matrix');
    if (!tbody) return;

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="10" style="text-align: center; padding: 30px; color: #64748b;">
            Tidak ditemukan kecamatan yang sesuai dengan kriteria pencarian.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = list.map((d, idx) => {
      const isFoa = !!d.isFoa;
      const rowBg = isFoa ? 'background: #fffbeb; border-left: 4px solid #f59e0b;' : (idx % 2 === 1 ? 'background: #f8fafc;' : 'background: #ffffff;');
      const badge = isFoa
        ? `<span style="background: #fef3c7; color: #92400e; border: 1.5px solid #f59e0b; font-weight: 800; font-size: 10.5px; padding: 3px 8px; border-radius: 12px; white-space: nowrap; display: inline-flex; align-items: center; gap: 4px; box-shadow: 0 1px 2px rgba(245,158,11,0.15);"><i class="fa-solid fa-star" style="color: #d97706;"></i> 8 FOA UTAMA</span>`
        : `<span style="background: #f1f5f9; color: #64748b; font-weight: 600; font-size: 10px; padding: 2px 7px; border-radius: 12px; white-space: nowrap;">Kota Bandung</span>`;

      const topCar = d.topCarOverall || { name: '-', units: 0, share: 0, isToyota: true };
      const topCarStyle = topCar.isToyota
        ? 'color: #15803d; font-weight: 800;'
        : 'color: #c2410c; font-weight: 800;';

      const topToyota = d.topToyotaCar || { name: '-', units: 0, share: 0 };
      const top3Text = (d.topModels || []).slice(0, 3).map(m => `${m.name} (${m.units}u)`).join(', ');

      const noCell = isFoa
        ? `<span style="background: #fef3c7; color: #92400e; font-weight: 800; border: 1px solid #fde68a; border-radius: 4px; padding: 2px 6px; font-size: 11px;">#${idx + 1}</span>`
        : `${idx + 1}`;

      const nameCell = isFoa
        ? `<div style="display: flex; align-items: center; gap: 6px;">
             <i class="fa-solid fa-star" style="color: #f59e0b; font-size: 12px;"></i>
             <span style="font-weight: 800; color: #0f172a;">${d.name}</span>
             <span style="background: linear-gradient(135deg, #f59e0b, #d97706); color: #fff; font-size: 9px; padding: 1px 5px; border-radius: 3px; font-weight: 800;">FOA</span>
           </div>`
        : `<span style="font-weight: 700; color: #334155;"><i class="fa-solid fa-location-dot" style="color: #94a3b8; margin-right: 5px;"></i>${d.name}</span>`;

      return `
        <tr class="${isFoa ? 'row-foa-district' : ''}" style="${rowBg}">
          <td style="text-align: center; font-weight: 700; color: #64748b;">${noCell}</td>
          <td style="text-align: center;">${badge}</td>
          <td style="white-space: nowrap;">
            ${nameCell}
          </td>
          <td class="numeric" style="font-weight: 700;">${d.totalMarket.toLocaleString('id-ID')} Unit</td>
          <td class="numeric" style="font-weight: 800; color: #1d4ed8;">${d.toyotaShare.toFixed(1)}%</td>
          <td style="${topCarStyle} white-space: nowrap;">
            ${topCar.name} <span style="font-size: 11px; font-weight: 600; color: #64748b;">(${topCar.units}u / ${topCar.share}%)</span>
          </td>
          <td style="font-weight: 700; color: #1e293b; white-space: nowrap;">
            ${topToyota.name} <span style="font-size: 11px; color: #64748b;">(${topToyota.units}u)</span>
          </td>
          <td style="font-size: 11px; color: #475569; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${top3Text}">
            ${top3Text || '-'}
          </td>
          <td class="numeric" style="font-weight: 800; color: #047857;">${d.tunasKcTotalDeliveries} Unit</td>
          <td style="text-align: center;">
            <button type="button" class="btn-table-district-detail" data-id="${d.id}"
              style="padding: 4px 9px; font-size: 11px; font-weight: 700; border: 1px solid #cbd5e1; background: #ffffff; color: #1e293b; border-radius: 6px; cursor: pointer;">
              <i class="fa-solid fa-eye"></i> Detail
            </button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.btn-table-district-detail').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        if (id) openDistrictModal(id);
      });
    });
  }

  // -------------------------------------------------------------
  // MODAL DETAIL MODEL KECAMATAN
  // -------------------------------------------------------------
  function openDistrictModal(districtId) {
    if (!foaModelsData || !foaModelsData.districts) return;

    const d = foaModelsData.districts.find(item => item.id === districtId);
    if (!d) return;

    const modal = document.getElementById('modal-district-model-detail');
    const badgeEl = document.getElementById('modal-district-badge');
    const titleEl = document.getElementById('modal-district-title');
    const subtitleEl = document.getElementById('modal-district-subtitle');
    const bodyEl = document.getElementById('modal-district-body');

    if (!modal || !bodyEl) return;

    if (badgeEl) {
      badgeEl.innerHTML = d.isFoa
        ? '<i class="fa-solid fa-star" style="color: #d97706;"></i> ⭐ 8 FOKUS FOA CABANG'
        : '<i class="fa-solid fa-city"></i> KOTA BANDUNG';
      badgeEl.style.background = d.isFoa ? '#fef3c7' : '#f1f5f9';
      badgeEl.style.color = d.isFoa ? '#92400e' : '#475569';
    }

    if (titleEl) {
      titleEl.textContent = `KECAMATAN ${d.name.toUpperCase()}`;
    }

    if (subtitleEl) {
      subtitleEl.textContent = d.isFoa
        ? `Wilayah Prioritas Penjualan Cabang Kiara Condong &bull; Total Pasar: ${d.totalMarket.toLocaleString('id-ID')} Unit`
        : `Wilayah Kota Bandung &bull; Total Pasar Polreg: ${d.totalMarket.toLocaleString('id-ID')} Unit`;
    }

    // Top 10 Table Rows
    const models = d.topModels || [];
    const modelsRowsHtml = models.map((m, idx) => {
      const isToy = m.isToyota;
      const rankBadge = idx === 0
        ? '<span style="background: #fef3c7; color: #b45309; font-weight: 800; padding: 2px 7px; border-radius: 10px;">#1</span>'
        : `<span style="color: #64748b; font-weight: 700;">#${idx + 1}</span>`;

      const merkBadge = isToy
        ? '<span style="background: #fee2e2; color: #b91c1c; font-weight: 800; font-size: 10px; padding: 2px 6px; border-radius: 4px;">TOYOTA</span>'
        : `<span style="background: #f1f5f9; color: #475569; font-weight: 700; font-size: 10px; padding: 2px 6px; border-radius: 4px;">${m.merk}</span>`;

      return `
        <tr>
          <td style="text-align: center;">${rankBadge}</td>
          <td>${merkBadge}</td>
          <td style="font-weight: 800; color: #0f172a;">${m.name}</td>
          <td class="numeric" style="font-weight: 800; color: ${isToy ? '#1d4ed8' : '#334155'};">${m.units} Unit</td>
          <td class="numeric" style="font-weight: 700;">${m.share}%</td>
        </tr>
      `;
    }).join('');

    // Tunas KC Performance in this district
    const kcTop = (d.tunasKcTopModels || []).map(m => `
      <span style="background: #f0fdf4; border: 1px solid #bbf7d0; color: #166534; font-size: 11.5px; font-weight: 700; padding: 3px 9px; border-radius: 6px; display: inline-flex; align-items: center; gap: 4px;">
        <strong>${m.model}:</strong> ${m.units} Unit
      </span>
    `).join(' ') || '<span style="color: #64748b; font-size: 12px;">Belum ada pengiriman terdata</span>';

    // Sales Recommendation based on Top Car
    let recommendation = 'Tingkatkan penawaran produk Toyota dengan mengoptimalkan penetrasi segmen dominan di wilayah ini.';
    const topCarName = (d.topCarOverall?.name || '').toLowerCase();
    if (topCarName.includes('brio')) {
      recommendation = '💡 <strong>Strategi Rekomendasi:</strong> Segmen City Car/Hatchback LCGC sangat kuat (Brio memimpin). Fokuskan penetrasi pada <strong>Toyota All New Agya GR Sport</strong> & <strong>Calya</strong> dengan program DP hemat dan cicilan terjangkau.';
    } else if (topCarName.includes('xpander') || topCarName.includes('stargazer')) {
      recommendation = '💡 <strong>Strategi Rekomendasi:</strong> Segmen Low MPV menjadi medan tempur utama. Gencarkan promosi <strong>Toyota Avanza 1.5 G CVT</strong> & <strong>Veloz Q CVT</strong> dengan highlight fitur TSS & resale value Toyota.';
    } else if (topCarName.includes('sigra')) {
      recommendation = '💡 <strong>Strategi Rekomendasi:</strong> Pasar Entry MPV LCGC mendominasi. Maksimalkan penawaran <strong>Toyota Calya 1.2 G/E</strong> untuk kebutuhan keluarga muda & operasional wirausaha.';
    } else if (topCarName.includes('hiace')) {
      recommendation = '💡 <strong>Strategi Rekomendasi:</strong> Wilayah strategis bisnis travel, shuttle & logistik. Perkuat armada niaga penumpang dengan <strong>Toyota Hiace Commuter & Premio</strong> via paket kredit fleet TAFS/ACC.';
    } else if (topCarName.includes('zenix') || topCarName.includes('innova')) {
      recommendation = '💡 <strong>Strategi Rekomendasi:</strong> Wilayah kelas menengah atas dengan adopsi hybrid tinggi. Pertahankan dominasi <strong>Kijang Innova Zenix Hybrid (V & Q TSS)</strong> dengan ketersediaan unit cepat.';
    } else if (topCarName.includes('hr-v') || topCarName.includes('creta') || topCarName.includes('wr-v')) {
      recommendation = '💡 <strong>Strategi Rekomendasi:</strong> Peminat Compact SUV/Crossover sangat tinggi. Tampilkan display & test drive <strong>Toyota Yaris Cross HEV</strong> & <strong>Raize 1.0T GR Sport</strong> di pameran lokal.';
    }

    bodyEl.innerHTML = `
      <!-- Stats Summary 3 Cards -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-bottom: 18px;">
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px;">
          <span style="font-size: 11px; color: #64748b; font-weight: 700; text-transform: uppercase;">Total Pasar Wilayah</span>
          <div style="font-size: 20px; font-weight: 800; color: #0f172a; margin-top: 2px;">
            ${d.totalMarket.toLocaleString('id-ID')} <span style="font-size: 11px; color: #64748b; font-weight: 600;">Unit</span>
          </div>
        </div>
        <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 12px;">
          <span style="font-size: 11px; color: #1d4ed8; font-weight: 700; text-transform: uppercase;">Toyota Market Share</span>
          <div style="font-size: 20px; font-weight: 800; color: #1d4ed8; margin-top: 2px;">
            ${d.toyotaShare.toFixed(1)}%
          </div>
        </div>
        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px;">
          <span style="font-size: 11px; color: #047857; font-weight: 700; text-transform: uppercase;">Delivery Tunas KC</span>
          <div style="font-size: 20px; font-weight: 800; color: #047857; margin-top: 2px;">
            ${d.tunasKcTotalDeliveries} <span style="font-size: 11px; color: #047857; font-weight: 600;">Unit</span>
          </div>
        </div>
      </div>

      <!-- Recommendation Box -->
      <div style="background: #fefce8; border: 1px solid #fef08a; border-radius: 8px; padding: 12px 14px; margin-bottom: 18px; font-size: 12.5px; color: #854d0e; line-height: 1.5;">
        ${recommendation}
      </div>

      <!-- Tunas KC Delivered Models -->
      <div style="margin-bottom: 18px;">
        <span style="font-size: 11.5px; font-weight: 800; color: #334155; text-transform: uppercase; display: block; margin-bottom: 6px;">
          <i class="fa-solid fa-truck-ramp-box" style="color: #16a34a; margin-right: 4px;"></i> Penjualan Tunas Kiara Condong di Wilayah Ini:
        </span>
        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
          ${kcTop}
        </div>
      </div>

      <!-- Top 10 Models Table -->
      <div>
        <span style="font-size: 11.5px; font-weight: 800; color: #0f172a; text-transform: uppercase; display: block; margin-bottom: 8px;">
          <i class="fa-solid fa-ranking-star" style="color: #f59e0b; margin-right: 4px;"></i> Top 10 Model Terlaris di Pasar Kecamatan:
        </span>
        <div style="overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 8px;">
          <table class="corporate-data-table" style="width: 100%; font-size: 11.5px;">
            <thead>
              <tr>
                <th style="width: 40px; text-align: center;">Rank</th>
                <th>Brand</th>
                <th>Nama Model</th>
                <th class="numeric">Volume</th>
                <th class="numeric">Share (%)</th>
              </tr>
            </thead>
            <tbody>
              ${modelsRowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;

    modal.style.display = 'flex';
  }

  function closeDistrictModal() {
    const modal = document.getElementById('modal-district-model-detail');
    if (modal) modal.style.display = 'none';
  }

  function initSummaryEvents() {
    // Year switcher pills
    document.querySelectorAll('.summary-year-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const yr = btn.getAttribute('data-year');
        if (yr && yr !== currentYear) {
          currentYear = yr;
          renderSummaryView();
        }
      });
    });

    // Districts table filter buttons (all30, foa8, other22)
    document.querySelectorAll('.sum-dist-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const f = btn.getAttribute('data-filter');
        if (f && f !== sumDistFilter) {
          sumDistFilter = f;
          renderDistrictsTable();
        }
      });
    });

    // Districts table search input
    const distSearchInput = document.getElementById('sum-dist-search');
    if (distSearchInput) {
      distSearchInput.addEventListener('input', (e) => {
        sumDistSearch = e.target.value;
        renderDistrictsTable();
      });
    }

    // FOA filter pills
    document.querySelectorAll('.foa-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const f = btn.getAttribute('data-filter');
        if (f && f !== foaActiveFilter) {
          foaActiveFilter = f;
          renderFoaModelsExplorer();
        }
      });
    });

    // Search input
    const searchInput = document.getElementById('foa-model-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        foaSearchTerm = e.target.value;
        renderFoaModelsExplorer();
      });
    }

    // View mode buttons
    const btnGrid = document.getElementById('btn-foa-view-grid');
    const btnTable = document.getElementById('btn-foa-view-table');
    if (btnGrid) {
      btnGrid.addEventListener('click', () => {
        foaViewMode = 'grid';
        renderFoaModelsExplorer();
      });
    }
    if (btnTable) {
      btnTable.addEventListener('click', () => {
        foaViewMode = 'table';
        renderFoaModelsExplorer();
      });
    }

    // Modal close events
    const closeBtn = document.getElementById('btn-close-district-modal');
    if (closeBtn) {
      closeBtn.addEventListener('click', closeDistrictModal);
    }
    const modal = document.getElementById('modal-district-model-detail');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeDistrictModal();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDistrictModal();
    });

    // Global filter sync (Tahun & SPV) - only switch year if #filter-year actually changed
    let lastGlobalYear = (document.getElementById('filter-year')?.value) || '2026';
    window.addEventListener('filterChanged', () => {
      const globalYearEl = document.getElementById('filter-year');
      if (globalYearEl) {
        const yr = globalYearEl.value;
        if (yr !== lastGlobalYear) {
          lastGlobalYear = yr;
          if (yr === '2025' || yr === '2026') {
            currentYear = yr;
          }
        }
      }
      renderSummaryView();
    });
  }

  // Init
  document.addEventListener('DOMContentLoaded', () => {
    loadSummaryData();
    initSummaryEvents();
  });

  window.initSummaryFOA = function () {
    loadSummaryData();
    initSummaryEvents();
  };
})();
