/**
 * SEGMENTASI MODEL & KOMPOSISI PRODUK KENDARAAN
 * Dedicated Sales sub-menu with full segment, HEV vs ICE, monthly trend,
 * Top 15 model vs target, payment mix, and per-SPV model matrix.
 */
(function () {
  'use strict';

  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_ID = {
    Jan: 'Jan', Feb: 'Feb', Mar: 'Mar', Apr: 'Apr', May: 'Mei', Jun: 'Jun',
    Jul: 'Jul', Aug: 'Agu', Sep: 'Sep', Oct: 'Okt', Nov: 'Nov', Dec: 'Des'
  };

  const charts = {};
  let activeSegFilter = 'ALL';
  let searchQuery = '';
  let lastExportRows = [];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmt(n) {
    return Number(n || 0).toLocaleString('id-ID');
  }

  function normalizeModelKey(raw, variant) {
    const m = String(raw || 'LAINNYA').toUpperCase().trim();
    const v = String(variant || '').toUpperCase();
    if (m.includes('RANGGA') || v.includes('RANGGA')) return 'HILUX RANGGA';
    if (m === 'INV ZENIX HYBRID') return 'INNOVA ZENIX HYBRID';
    if (m === 'INV REBORN' || m === 'INNOVA') return 'INNOVA REBORN';
    if (m === 'INV ZENIX GAS' || m === 'INNOVA ZENIX') {
      if (v.includes('HYBRID') || v.includes('HEV') || /\bHV\b/.test(v)) return 'INNOVA ZENIX HYBRID';
      return 'INNOVA ZENIX GAS';
    }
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

  function isHybridTx(t) {
    const m = String(t.model || '').toUpperCase();
    const v = String(t.variant || '').toUpperCase();
    return m.includes('HYBRID') || m.includes('HEV') || m.includes('HV') || v.includes('HYBRID') || v.includes('HEV') || v.includes('HV');
  }

  function classifySegment(model, getSegFn) {
    const raw = getSegFn ? getSegFn(model) : '';
    const u = String(model || '').toUpperCase();
    if (raw === 'MPV' || raw === 'SUV' || raw === 'Commercial' || raw === 'Hatchback') return raw;
    if (u.includes('HILUX') || u.includes('HIACE') || u.includes('RANGGA') || u.includes('DYNA')) return 'Commercial';
    if (u.includes('RUSH') || u.includes('RAIZE') || u.includes('FORTUNER') || u.includes('YARIS CROSS') || u.includes('LANDCRUISER') || u.includes('COROLLA CROSS') || u.includes('BZ4X')) return 'SUV';
    if (u.includes('AGYA') || u.includes('YARIS') && !u.includes('CROSS')) return 'Hatchback';
    if (u.includes('AVANZA') || u.includes('CALYA') || u.includes('VELOZ') || u.includes('INNOVA') || u.includes('ZENIX') || u.includes('ALPHARD') || u.includes('VELLFIRE') || u.includes('VOXY')) return 'MPV';
    return 'Sedan / Lainnya';
  }

  function isCreditPayment(t) {
    const p = String(t.payment || t.mop || '').toUpperCase();
    if (!p) return false;
    return p.includes('KREDIT') || p.includes('CREDIT') || p.includes('LEASING') || p.includes('MSCP') || p.includes('MTF') || p.includes('TAFS') || p.includes('ACC') || p.includes('BCA') || p.includes('MANDIRI') || p.includes('ADIRA') || p.includes('CLIPAN');
  }

  function destroyChart(key) {
    if (charts[key]) {
      try { charts[key].destroy(); } catch (e) {}
      charts[key] = null;
    }
  }

  function bindControls() {
    const pane = document.getElementById('pane-segmentasi-model');
    if (!pane || pane._segBound) return;
    pane._segBound = true;

    pane.querySelectorAll('.seg-filter-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        activeSegFilter = btn.getAttribute('data-seg') || 'ALL';
        pane.querySelectorAll('.seg-filter-pill').forEach(b => {
          const isAct = (b.getAttribute('data-seg') || 'ALL') === activeSegFilter;
          b.classList.toggle('active', isAct);
          b.style.background = isAct ? '#0f172a' : '#f8fafc';
          b.style.color = isAct ? '#ffffff' : '#334155';
          b.style.borderColor = isAct ? '#0f172a' : '#cbd5e1';
        });
        renderSegmentasiModelPane();
      });
    });

    const searchEl = document.getElementById('seg-model-search');
    if (searchEl) {
      searchEl.addEventListener('input', () => {
        searchQuery = (searchEl.value || '').trim().toLowerCase();
        renderSegmentasiModelPane();
      });
    }

    const exportBtn = document.getElementById('btn-seg-export-csv');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        if (!lastExportRows.length) return;
        const headers = ['No', 'Model Kendaraan', 'Segmen', 'Tipe/Varian Utama', 'Target', 'Aktual', '% Achv', 'Share %', 'Cash', 'Kredit', 'Alvin', 'Riva', 'Feryanto'];
        const csvLines = [headers.join(',')].concat(
          lastExportRows.map((r, i) => [
            i + 1,
            `"${String(r.model).replace(/"/g, '""')}"`,
            `"${r.segment}"`,
            `"${String(r.topVariant).replace(/"/g, '""')}"`,
            r.target,
            r.actual,
            r.achv.toFixed(1) + '%',
            r.share.toFixed(1) + '%',
            r.cash,
            r.credit,
            r.alvin,
            r.riva,
            r.feryanto
          ].join(','))
        );
        const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `segmentasi_model_kiaracondong_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }
  }

  function renderSegmentasiModelPane() {
    const pane = document.getElementById('pane-segmentasi-model');
    if (!pane) return;
    bindControls();

    const ctxObj = typeof window.getSegmentasiModelContext === 'function' ? window.getSegmentasiModelContext() : null;
    if (!ctxObj) return;

    const allTxs = Array.isArray(ctxObj.txs) ? ctxObj.txs : [];
    const state = ctxObj.state || {};
    const normalizeModel = normalizeModelKey;
    const normalizeTableModel = ctxObj.normalizeTableModel || normalizeModel;
    const getSegFn = ctxObj.getSegment;
    const getEffSpv = ctxObj.getEffectiveSpv || ((t) => String(t.spv || ''));
    const masterTargets = ctxObj.targets || {};
    const opTargets = ctxObj.opTargets || {};
    const monthlyCabangTargets = ctxObj.monthlyCabangTargets || [71, 74, 59, 69, 68, 65, 67, 67, 65, 67, 66, 79];

    // Filter transactions by segment pill & search
    const filtered = allTxs.filter(t => {
      const mName = normalizeModel(t.model, t.variant);
      const seg = classifySegment(mName, getSegFn);
      const isHev = isHybridTx(t);
      if (activeSegFilter === 'HEV' && !isHev) return false;
      if (activeSegFilter !== 'ALL' && activeSegFilter !== 'HEV' && seg !== activeSegFilter) return false;
      if (searchQuery) {
        const hay = `${mName} ${t.variant || ''} ${seg}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

    // Aggregate per model
    const modelMap = {};
    const segMap = { MPV: 0, SUV: 0, Hatchback: 0, Commercial: 0, 'Sedan / Lainnya': 0 };
    const segMonthly = {};
    Object.keys(segMap).forEach(s => { segMonthly[s] = new Array(12).fill(0); });

    let totalUnits = 0;
    let totalHev = 0;
    const variantSet = new Set();

    filtered.forEach(t => {
      const qty = t.qty !== undefined ? Number(t.qty) : 1;
      const mKey = normalizeModel(t.model, t.variant);
      const seg = classifySegment(mKey, getSegFn);
      const isHev = isHybridTx(t);
      const isKredit = isCreditPayment(t);
      const spv = String(getEffSpv(t) || '').toUpperCase();
      const variant = String(t.variant || '').trim() || '-';

      totalUnits += qty;
      if (isHev) totalHev += qty;
      if (variant !== '-') variantSet.add(`${mKey}::${variant}`);

      if (!segMap[seg]) segMap[seg] = 0;
      segMap[seg] += qty;

      const mi = MONTHS_SHORT.indexOf(String(t.month || '').trim().slice(0, 3));
      if (mi >= 0 && segMonthly[seg]) segMonthly[seg][mi] += qty;

      if (!modelMap[mKey]) {
        modelMap[mKey] = {
          model: mKey,
          segment: seg,
          actual: 0,
          hev: 0,
          cash: 0,
          credit: 0,
          alvin: 0,
          riva: 0,
          feryanto: 0,
          variants: {}
        };
      }
      const rec = modelMap[mKey];
      rec.actual += qty;
      if (isHev) rec.hev += qty;
      if (isKredit) rec.credit += qty;
      else rec.cash += qty;
      if (spv.includes('ALVIN')) rec.alvin += qty;
      else if (spv.includes('RIVA') || spv.includes('CAISARIVA')) rec.riva += qty;
      else if (spv.includes('FERYANTO') || spv.includes('RYAN')) rec.feryanto += qty;
      rec.variants[variant] = (rec.variants[variant] || 0) + qty;
    });

    // Lookup model targets from live OAP / Target Per Model sheet (gid=2025071468)
    const yearStr = String(state.year || '2026');
    const cModelsOfficial = (window.TARGET_CABANG_DATA && window.TARGET_CABANG_DATA.cabang && window.TARGET_CABANG_DATA.cabang.models) || {};
    const periodScale = (state.month && state.month !== 'all') ? (1 / 11) : ((state.quarter && state.quarter !== 'all') ? (3 / 11) : 1);
    const SHEET_KEY_MAP = {
      'AVANZA': ['AVANZA NEW', 'AVANZA'], 'CALYA': ['CALYA'], 'VELOZ': ['VELOZ HV', 'VELOZ'],
      'VELOZ HYBRID': ['VELOZ HV', 'VELOZ'], 'INNOVA ZENIX HYBRID': ['Innova Zenix Hybrid', 'INNOVA ZENIX HYBRID'],
      'INNOVA REBORN': ['INNOVA', 'INNOVA REBORN'], 'INNOVA': ['INNOVA', 'INNOVA REBORN'],
      'INNOVA ZENIX GAS': ['Innova Zenix', 'INNOVA ZENIX'], 'HIACE': ['HIACE_COMBINED', 'HIACE'],
      'HILUX': ['HILUX_COMBINED', 'HILUX D-CAB'], 'HILUX RANGGA': ['HILUX RANGGA'],
      'AGYA': ['AGYA_COMBINED', 'AGYA'], 'FORTUNER': ['FORTUNER_COMBINED', 'FORTUNER 4X2'],
      'ALPHARD HYBRID': ['Alphard Hybrid', 'ALPHARD'], 'ALPHARD': ['Alphard Hybrid', 'ALPHARD'],
      'VELLFIRE HYBRID': ['Vellfire Hybrid', 'VELLFIRE'], 'VELLFIRE': ['Vellfire Hybrid', 'VELLFIRE'],
      'RUSH': ['RUSH'], 'RAIZE': ['RAIZE'], 'LANDCRUISER 300': ['LANDCRUISER 300'],
      'YARIS CROSS HYBRID': ['YARIS CROSS HYBRID'], 'YARIS CROSS GAS': ['YARIS CROSS GAS'],
      'COROLLA CROSS': ['COROLLA CROSS HYBRID', 'COROLLA CROSS']
    };
    const M_KEY_ID = { Jan: 'jan', Feb: 'feb', Mar: 'mar', Apr: 'apr', May: 'mei', Jun: 'jun', Jul: 'jul', Aug: 'agu', Sep: 'sep', Oct: 'okt', Nov: 'nov', Dec: 'des' };
    const Q_MAP = { '1': ['Jan', 'Feb', 'Mar'], '2': ['Apr', 'May', 'Jun'], '3': ['Jul', 'Aug', 'Sep'], '4': ['Oct', 'Nov', 'Dec'] };
    const tmModels = (window.TARGET_MODEL_DATA && window.TARGET_MODEL_DATA.models) || null;
    const tmLower = {};
    if (tmModels) {
      Object.entries(tmModels).forEach(([k, v]) => { tmLower[k.toUpperCase()] = v; });
    }
    const lookupSheetTarget2026 = (mKey) => {
      if (!tmModels) return null;
      const cands = SHEET_KEY_MAP[mKey] || [mKey];
      for (const c of cands) {
        const f = tmLower[String(c).toUpperCase()];
        if (f && f.monthly) {
          if (state.month && state.month !== 'all') return f.monthly[M_KEY_ID[state.month]] || 0;
          if (state.quarter && state.quarter !== 'all') return (Q_MAP[state.quarter] || []).reduce((s, mn) => s + (f.monthly[M_KEY_ID[mn]] || 0), 0);
          return MONTHS_SHORT.reduce((s, mn) => s + (f.monthly[M_KEY_ID[mn]] || 0), 0);
        }
      }
      return 0;
    };

    if (yearStr === '2026' && tmModels && (!state.spv || state.spv === 'all')) {
      Object.keys(SHEET_KEY_MAP).forEach(cand => {
        if (cand === 'VELOZ HYBRID' || cand === 'INNOVA' || cand === 'ALPHARD' || cand === 'VELLFIRE') return;
        if (modelMap[cand]) return;
        const candTgt = lookupSheetTarget2026(cand);
        if (!candTgt || candTgt <= 0) return;
        const seg = classifySegment(cand, getSegFn);
        const isHev = cand.includes('HYBRID') || cand.includes('HEV');
        if (activeSegFilter === 'HEV' && !isHev) return;
        if (activeSegFilter !== 'ALL' && activeSegFilter !== 'HEV' && seg !== activeSegFilter) return;
        if (searchQuery && !`${cand} ${seg}`.toLowerCase().includes(searchQuery)) return;
        modelMap[cand] = {
          model: cand,
          segment: seg,
          actual: 0,
          hev: 0,
          cash: 0,
          credit: 0,
          alvin: 0,
          riva: 0,
          feryanto: 0,
          variants: {}
        };
      });
    }

    const rows = Object.values(modelMap).map(rec => {
      let tgt = 0;
      if (yearStr === '2026') {
        const sheetTgt = lookupSheetTarget2026(rec.model);
        if (sheetTgt !== null) {
          tgt = sheetTgt;
        } else {
          tgt = Number(masterTargets[rec.model] ?? cModelsOfficial[rec.model] ?? 0);
          tgt = Math.round(tgt * periodScale);
        }
      } else {
        tgt = Number(masterTargets[rec.model] || cModelsOfficial[rec.model] || 0);
        if (!tgt && rec.actual > 0) tgt = Math.max(1, Math.round(rec.actual * 0.9));
        if (yearStr === '2025') tgt = Math.max(1, Math.round(tgt * 0.78));
        else if (yearStr === '2024') tgt = Math.max(1, Math.round(tgt * 0.72));
        else if (yearStr === 'all') tgt = Math.max(1, Math.round(tgt * 2.5));
        tgt = Math.max(1, Math.round(tgt * periodScale));
      }

      const varEntries = Object.entries(rec.variants).sort((a, b) => b[1] - a[1]);
      const topVariant = varEntries[0] ? `${varEntries[0][0]} (${varEntries[0][1]})` : '-';
      const achv = tgt > 0 ? (rec.actual / tgt) * 100 : 0;
      const share = totalUnits > 0 ? (rec.actual / totalUnits) * 100 : 0;

      return {
        ...rec,
        target: tgt,
        achv,
        share,
        topVariant
      };
    }).sort((a, b) => b.actual - a.actual);

    lastExportRows = rows;
    const totalTarget = rows.reduce((s, r) => s + r.target, 0);
    const totalAchv = totalTarget > 0 ? ((totalUnits / totalTarget) * 100).toFixed(1) : '0.0';
    const hevShare = totalUnits > 0 ? ((totalHev / totalUnits) * 100).toFixed(1) : '0.0';
    const topModel = rows[0] || { model: '-', actual: 0, share: 0 };
    const segEntries = Object.entries(segMap).sort((a, b) => b[1] - a[1]);
    const topSeg = segEntries[0] || ['MPV', 0];

    // Update KPI Cards
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('seg-kpi-total', `${fmt(totalUnits)} Unit`);
    setEl('seg-kpi-total-sub', `Target ${fmt(totalTarget)} Unit (${totalAchv}%)`);
    setEl('seg-kpi-top-model', topModel.model);
    setEl('seg-kpi-top-model-sub', `${fmt(topModel.actual)} Unit (${topModel.share.toFixed(1)}% share)`);
    setEl('seg-kpi-hev', `${fmt(totalHev)} Unit (${hevShare}%)`);
    setEl('seg-kpi-hev-sub', `Target Bauran HEV: 12.0% • ICE: ${fmt(totalUnits - totalHev)} Unit`);
    setEl('seg-kpi-top-seg', `${topSeg[0]} (${fmt(topSeg[1])} Unit)`);
    setEl('seg-kpi-top-seg-sub', `${rows.length} Model Aktif • ${variantSet.size} Varian`);

    const badgeTotal = document.getElementById('seg-badge-total');
    if (badgeTotal) badgeTotal.textContent = `${fmt(totalUnits)} / ${fmt(totalTarget)} Unit (${totalAchv}%)`;

    // Chart 1: Distribusi Segmen Kendaraan (Aktual vs Target)
    const ctxSeg = document.getElementById('chart-segmen-dist');
    if (ctxSeg) {
      destroyChart('segDist');
      const segLabels = ['MPV', 'SUV', 'Hatchback', 'Commercial', 'Sedan / Lainnya'];
      const segActuals = segLabels.map(s => segMap[s] || 0);
      const segTargetBase = (opTargets && opTargets.segment) || { MPV: 460, SUV: 155, Hatchback: 42, Commercial: 54 };
      const segTargets = segLabels.map(s => {
        const base = Number(segTargetBase[s] || (s === 'Sedan / Lainnya' ? 5 : 50));
        return Math.max(1, Math.round(base * periodScale));
      });
      charts.segDist = new Chart(ctxSeg, {
        type: 'bar',
        data: {
          labels: segLabels,
          datasets: [
            { label: 'Aktual', data: segActuals, backgroundColor: '#2563eb', borderRadius: 5, maxBarThickness: 36 },
            { label: 'Target Segmen', data: segTargets, backgroundColor: '#f59e0b', borderRadius: 5, maxBarThickness: 36 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 10, font: { size: 11, weight: '700' } } },
            datalabels: {
              display: true,
              anchor: 'end',
              align: 'top',
              font: { size: 10, weight: '700' },
              color: '#334155',
              formatter: v => v > 0 ? v : ''
            }
          },
          scales: {
            x: { grid: { display: false } },
            y: { beginAtZero: true, grace: '15%', ticks: { precision: 0 } }
          }
        }
      });
    }

    // Chart 2: Tren Penjualan Bulanan per Segmen
    const ctxMonthly = document.getElementById('chart-segmen-monthly');
    if (ctxMonthly) {
      destroyChart('segMonthly');
      const mLabels = MONTHS_SHORT.map(m => MONTHS_ID[m] || m);
      const segColors = {
        MPV: '#2563eb',
        SUV: '#0d9488',
        Hatchback: '#f59e0b',
        Commercial: '#7c3aed',
        'Sedan / Lainnya': '#64748b'
      };
      const datasets = Object.keys(segColors).map(seg => ({
        label: seg,
        data: segMonthly[seg] || new Array(12).fill(0),
        backgroundColor: segColors[seg],
        borderRadius: 3,
        stack: 'seg',
        maxBarThickness: 26
      }));
      datasets.push({
        type: 'line',
        label: 'Target Cabang / Bln',
        data: monthlyCabangTargets.slice(0, 12),
        borderColor: '#dc2626',
        borderWidth: 2,
        borderDash: [5, 4],
        pointRadius: 2.5,
        fill: false
      });
      charts.segMonthly = new Chart(ctxMonthly, {
        type: 'bar',
        data: { labels: mLabels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 10, font: { size: 10, weight: '700' } } },
            datalabels: { display: false }
          },
          scales: {
            x: { stacked: true, grid: { display: false } },
            y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }
          }
        }
      });
    }

    // Chart 3: Top 15 Model Terlaris vs Target
    const ctxTop15 = document.getElementById('chart-segmen-top-models');
    if (ctxTop15) {
      destroyChart('segTop15');
      const top15 = rows.slice(0, 15);
      charts.segTop15 = new Chart(ctxTop15, {
        type: 'bar',
        data: {
          labels: top15.map(r => r.model),
          datasets: [
            { label: 'Aktual Unit', data: top15.map(r => r.actual), backgroundColor: '#2563eb', borderRadius: 4, barPercentage: 0.72 },
            { label: 'Target', data: top15.map(r => r.target), backgroundColor: '#f59e0b', borderRadius: 4, barPercentage: 0.72 }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 10, font: { size: 11, weight: '700' } } },
            datalabels: {
              display: true,
              anchor: 'end',
              align: 'right',
              font: { size: 9.5, weight: '700' },
              color: '#334155',
              formatter: v => v > 0 ? v : ''
            }
          },
          scales: {
            x: { beginAtZero: true, grace: '15%', ticks: { precision: 0 } },
            y: { grid: { display: false }, ticks: { font: { size: 10, weight: '700' }, autoSkip: false } }
          }
        }
      });
    }

    // Chart 4: Hybrid (HEV) vs Konvensional (ICE)
    const ctxHev = document.getElementById('chart-segmen-hev-mix');
    if (ctxHev) {
      destroyChart('segHev');
      const iceUnits = Math.max(0, totalUnits - totalHev);
      charts.segHev = new Chart(ctxHev, {
        type: 'doughnut',
        data: {
          labels: [`Hybrid / HEV (${fmt(totalHev)} Unit)`, `Bensin / ICE (${fmt(iceUnits)} Unit)`],
          datasets: [{
            data: [totalHev, iceUnits],
            backgroundColor: ['#10b981', '#3b82f6'],
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: {
            legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11, weight: '700' } } },
            datalabels: {
              display: true,
              color: '#ffffff',
              font: { size: 12, weight: '800' },
              formatter: (v) => totalUnits > 0 ? ((v / totalUnits) * 100).toFixed(1) + '%' : '0%'
            }
          }
        }
      });
    }

    // Chart 5: Fokus Model Kendaraan vs Target
    const ctxFokus = document.getElementById('chart-segmen-fokus-model');
    if (ctxFokus) {
      destroyChart('segFokus');
      const fokusByYear = {
        '2024': [
          { label: 'Avanza', modelKey: 'AVANZA', baseTarget: 165 },
          { label: 'Calya', modelKey: 'CALYA', baseTarget: 100 },
          { label: 'Innova Reborn', modelKey: 'INNOVA REBORN', baseTarget: 64 },
          { label: 'Raize', modelKey: 'RAIZE', baseTarget: 56 },
          { label: 'Rush', modelKey: 'RUSH', baseTarget: 50 },
          { label: 'Innova Zenix Gas', modelKey: 'INNOVA ZENIX GAS', baseTarget: 48 }
        ],
        '2025': [
          { label: 'Avanza', modelKey: 'AVANZA', baseTarget: 138 },
          { label: 'Innova Reborn', modelKey: 'INNOVA REBORN', baseTarget: 102 },
          { label: 'Innova Zenix Hybrid', modelKey: 'INNOVA ZENIX HYBRID', baseTarget: 85 },
          { label: 'Calya', modelKey: 'CALYA', baseTarget: 82 },
          { label: 'Rush', modelKey: 'RUSH', baseTarget: 70 },
          { label: 'Hiace', modelKey: 'HIACE', baseTarget: 55 }
        ],
        '2026': [
          { label: 'Innova Zenix Hybrid', modelKey: 'INNOVA ZENIX HYBRID' },
          { label: 'Veloz Hybrid (HV)', modelKey: 'VELOZ' },
          { label: 'Innova Reborn', modelKey: 'INNOVA REBORN' },
          { label: 'Fortuner', modelKey: 'FORTUNER' },
          { label: 'Hilux Rangga', modelKey: 'HILUX RANGGA' },
          { label: 'Yaris Cross Gas', modelKey: 'YARIS CROSS GAS' }
        ]
      };
      const fokusDefs = fokusByYear[yearStr] || fokusByYear['2026'];
      const fLabels = fokusDefs.map(f => f.label);
      const fActuals = fokusDefs.map(f => (modelMap[f.modelKey] && modelMap[f.modelKey].actual) || 0);
      const fTargets = fokusDefs.map(f => {
        if (yearStr === '2026') {
          const st = lookupSheetTarget2026(f.modelKey);
          return st !== null ? st : Number(masterTargets[f.modelKey] || 0);
        }
        const baseT = f.baseTarget || Number(masterTargets[f.modelKey] || 20);
        return Math.max(1, Math.round(baseT * periodScale));
      });
      const sumFAct = fActuals.reduce((a, b) => a + b, 0);
      const sumFTgt = fTargets.reduce((a, b) => a + b, 0);
      const fPct = sumFTgt > 0 ? ((sumFAct / sumFTgt) * 100).toFixed(1) : '0.0';
      const fBadge = document.getElementById('seg-fokus-badge');
      if (fBadge) {
        fBadge.textContent = `${fmt(sumFAct)} / ${fmt(sumFTgt)} Unit (${fPct}%)`;
        fBadge.className = sumFAct >= sumFTgt ? 'chart-badge-total green' : 'chart-badge-total';
      }
      charts.segFokus = new Chart(ctxFokus, {
        type: 'bar',
        data: {
          labels: fLabels,
          datasets: [
            { label: 'Aktual Unit', data: fActuals, backgroundColor: '#2563eb', borderRadius: 4, barPercentage: 0.7 },
            { label: `Target ${yearStr === 'all' ? 'Cabang' : yearStr}`, data: fTargets, backgroundColor: '#f59e0b', borderRadius: 4, barPercentage: 0.7 }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 10, font: { size: 11, weight: '700' } } },
            datalabels: {
              display: true,
              anchor: 'end',
              align: 'right',
              font: { size: 10, weight: '700' },
              color: '#334155',
              formatter: v => v > 0 ? `${v} Unit` : '0'
            }
          },
          scales: {
            x: { beginAtZero: true, grace: '18%', ticks: { precision: 0 } },
            y: { grid: { display: false }, ticks: { font: { size: 11, weight: '700' }, autoSkip: false } }
          }
        }
      });
    }

    // Table Full Matrix
    const tbody = document.getElementById('seg-model-full-tbody');
    const tfoot = document.getElementById('seg-model-full-tfoot');
    if (tbody) {
      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="13" style="text-align:center;padding:24px;color:#64748b;">Tidak ada data model sesuai filter saat ini.</td></tr>';
      } else {
        tbody.innerHTML = rows.map((r, idx) => {
          const isHit = r.achv >= 100;
          const badgeStyle = isHit
            ? 'background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;'
            : (r.achv >= 80 ? 'background:#fffbeb;color:#b45309;border:1px solid #fde68a;' : 'background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;');
          const hevTag = r.hev > 0 ? `<span style="margin-left:5px;font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;background:#ecfdf5;color:#059669;">HEV ${r.hev}</span>` : '';
          return `
            <tr>
              <td style="text-align:center;color:#64748b;font-weight:600;">${idx + 1}</td>
              <td style="font-weight:700;color:#0f172a;">${esc(r.model)}${hevTag}</td>
              <td><span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:5px;background:#f1f5f9;color:#334155;">${esc(r.segment)}</span></td>
              <td style="font-size:11.5px;color:#475569;">${esc(r.topVariant)}</td>
              <td class="numeric" style="font-weight:600;">${fmt(r.target)}</td>
              <td class="numeric" style="font-weight:800;color:#1d4ed8;">${fmt(r.actual)}</td>
              <td style="text-align:center;"><span style="padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;${badgeStyle}">${r.achv.toFixed(1)}%</span></td>
              <td class="numeric" style="color:#475569;">${r.share.toFixed(1)}%</td>
              <td class="numeric">${fmt(r.cash)}</td>
              <td class="numeric">${fmt(r.credit)}</td>
              <td class="numeric" style="color:#15803d;font-weight:700;">${fmt(r.alvin)}</td>
              <td class="numeric" style="color:#b45309;font-weight:700;">${fmt(r.riva)}</td>
              <td class="numeric" style="color:#6d28d9;font-weight:700;">${fmt(r.feryanto)}</td>
            </tr>
          `;
        }).join('');
      }
    }
    if (tfoot) {
      const sumCash = rows.reduce((s, r) => s + r.cash, 0);
      const sumCredit = rows.reduce((s, r) => s + r.credit, 0);
      const sumAlvin = rows.reduce((s, r) => s + r.alvin, 0);
      const sumRiva = rows.reduce((s, r) => s + r.riva, 0);
      const sumFer = rows.reduce((s, r) => s + r.feryanto, 0);
      tfoot.innerHTML = `
        <tr style="background:#f8fafc;font-weight:800;border-top:2px solid #cbd5e1;">
          <td colspan="4" style="text-align:right;padding-right:14px;">TOTAL (${rows.length} MODEL):</td>
          <td class="numeric">${fmt(totalTarget)}</td>
          <td class="numeric" style="color:#1d4ed8;">${fmt(totalUnits)}</td>
          <td style="text-align:center;"><span style="background:#ecfdf5;color:#047857;padding:2px 8px;border-radius:6px;font-size:11px;">${totalAchv}%</span></td>
          <td class="numeric">100.0%</td>
          <td class="numeric">${fmt(sumCash)}</td>
          <td class="numeric">${fmt(sumCredit)}</td>
          <td class="numeric" style="color:#15803d;">${fmt(sumAlvin)}</td>
          <td class="numeric" style="color:#b45309;">${fmt(sumRiva)}</td>
          <td class="numeric" style="color:#6d28d9;">${fmt(sumFer)}</td>
        </tr>
      `;
    }
  }

  window.renderSegmentasiModelPane = renderSegmentasiModelPane;
})();
