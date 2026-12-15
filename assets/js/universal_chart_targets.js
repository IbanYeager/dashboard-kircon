/**
 * Tunas Toyota Kiaracondong — Universal Chart & Data Target Engine
 * Menjamin SETIAP grafik Chart.js (bar, line, radar, doughnut, pie) dan elemen data
 * memiliki Target masing-masing, lengkap dengan:
 * 1. Garis/Dataset Target otomatis pada grafik yang belum punya target
 * 2. Target Control Bar: Target, Aktual, % Pencapaian (Ach), dan GAP
 * 3. Tombol "Atur Target" (Uniform atau per-label/bulan) tersimpan di localStorage + /api/market-issues
 * 4. Integrasi otomatis ke ChartTargetIssues (catatan kendala jika Aktual < Target)
 */
(function () {
  'use strict';

  const LS_KEY = 'kircon_universal_targets_v1';
  const API_URL = '/api/market-issues';
  let memoryTargets = null;
  let dbSynced = false;
  const activeCharts = new Map(); // storageKey -> chart

  const CURATED_DEFAULTS = {
    'cr-google-review-monthly': { value: 4.8, unit: '★' },
    'cr-google-review-dist': { value: 50, unit: '' },
    'cr-mtoyota-monthly': { value: 90, unit: '%' },
    'cr-mtoyota-status': { value: 90, unit: '%' },
    'cr-trend-chart': { value: 90, unit: '%' },
    'cr-comp-chart': { value: 90, unit: '%' },
    'chart-oa-monthly': { value: 90, unit: '%' },
    'chart-oa-status': { value: 90, unit: '%' },
    'chart-nps-gauge': { value: 85, unit: 'pts' },
    'chart-nps-sentiment': { value: 85, unit: '%' },
    'recTrendChart': { value: 90, unit: '%' },
    'chartYearly': { value: 100, unit: 'Unit' },
    'sftSpvProgress': { value: 90, unit: '%' },
    'fuSalesPerformance': { value: 90, unit: '%' }
  };

  function getPageKey() {
    const p = (window.location.pathname || '/').replace(/\/index\.html$/i, '/');
    return p || '/';
  }

  function getStorageKey(canvasId) {
    return `${getPageKey()}::${canvasId}`;
  }

  function loadStore() {
    if (memoryTargets) return memoryTargets;
    try {
      const raw = localStorage.getItem(LS_KEY);
      memoryTargets = raw ? JSON.parse(raw) : {};
    } catch (e) {
      memoryTargets = {};
    }
    if (!memoryTargets || typeof memoryTargets !== 'object') memoryTargets = {};
    return memoryTargets;
  }

  function saveStore(store, changedKey) {
    memoryTargets = store;
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(store));
    } catch (e) {}
    try {
      const payload = changedKey
        ? { action: 'chart_target_update', key: changedKey, value: Object.prototype.hasOwnProperty.call(store, changedKey) ? store[changedKey] : null }
        : { action: 'chart_targets_save', chartTargets: store };
      fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(() => {});
    } catch (e) {}
  }

  let syncInFlight = false;
  async function syncFromDb(force = false) {
    if (dbSynced && !force) return;
    if (syncInFlight) return;
    syncInFlight = true;
    dbSynced = true;
    try {
      const res = await fetch(API_URL + '?v=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      if (json && json.success && json.persistedDb && json.data && typeof json.data === 'object') {
        const remote = (json.data.__chart_targets__ && typeof json.data.__chart_targets__ === 'object')
          ? json.data.__chart_targets__
          : {};
        const nextStr = JSON.stringify(remote);
        const curStr = JSON.stringify(loadStore());
        if (nextStr !== curStr) {
          memoryTargets = { ...remote };
          try { localStorage.setItem(LS_KEY, nextStr); } catch (e) {}
          activeCharts.forEach((chart) => {
            if (chart && chart._uctMeta) {
              applyStoredTargetToChart(chart);
            }
          });
        }
      }
    } catch (e) {} finally {
      syncInFlight = false;
    }
  }
  function syncFromDbOnce() {
    return syncFromDb(false);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') syncFromDb(true);
    });
  }

  function inferUnit(canvasId, config) {
    const idLow = String(canvasId || '').toLowerCase();
    const dsLabels = (config.data && config.data.datasets ? config.data.datasets : [])
      .map(d => String(d.label || '')).join(' ').toLowerCase();

    if (idLow.includes('review') && idLow.includes('monthly')) return '★';
    if (dsLabels.includes('%') || dsLabels.includes('rate') || dsLabels.includes('ach') ||
        dsLabels.includes('share') || idLow.includes('pct') || idLow.includes('rate') ||
        idLow.includes('mtoyota') || idLow.includes('nps')) {
      return '%';
    }
    if (dsLabels.includes('rp') || dsLabels.includes('jt') || dsLabels.includes('revenue') || idLow.includes('finance') || idLow.includes('opex')) {
      return 'Jt';
    }
    if (dsLabels.includes('unit') || idLow.includes('sales') || idLow.includes('spk') || idLow.includes('model')) {
      return 'Unit';
    }
    return '';
  }

  function formatVal(val, unit) {
    if (val === null || val === undefined || isNaN(val)) return '-';
    const num = Number(val);
    if (unit === '%') return num.toFixed(1).replace(/\.0$/, '').replace('.', ',') + '%';
    if (unit === '★') return num.toFixed(1).replace('.', ',') + ' ★';
    if (unit === 'Jt') return 'Rp ' + num.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' Jt';
    if (unit === 'M') return 'Rp ' + num.toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M';
    const formatted = Math.abs(num) >= 100 || Number.isInteger(num)
      ? Math.round(num).toLocaleString('id-ID')
      : num.toFixed(1).replace('.', ',');
    return unit ? `${formatted} ${unit}` : formatted;
  }

  function isTargetDataset(ds) {
    if (!ds) return false;
    if (ds._isUniversalTarget) return true;
    const lbl = String(ds.label || '');
    return /\b(target|tgt|kpi|threshold)\b/i.test(lbl);
  }

  function pickPrimaryActualDataset(datasets) {
    if (!Array.isArray(datasets) || datasets.length === 0) return null;
    const nonTarget = datasets.filter(d => !isTargetDataset(d));
    if (nonTarget.length === 0) return datasets[0];
    const preferred = nonTarget.find(d => /aktual|actual|realisasi|total|unit|leads|spk|revenue|score|rating/i.test(String(d.label || '')));
    return preferred || nonTarget[0];
  }

  function extractNumericArray(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.map(v => {
      if (v === null || v === undefined) return 0;
      if (typeof v === 'object' && v.y !== undefined) return Number(v.y) || 0;
      return Number(v) || 0;
    });
  }

  const SEASONAL_WEIGHTS = {
    jan: 0.92, januari: 0.92,
    feb: 0.95, februari: 0.95,
    mar: 1.04, maret: 1.04,
    apr: 0.97, april: 0.97,
    may: 1.00, mei: 1.00,
    jun: 1.05, juni: 1.05,
    jul: 1.02, juli: 1.02,
    aug: 1.06, agustus: 1.06, ags: 1.06,
    sep: 1.03, september: 1.03,
    oct: 1.07, okt: 1.07, oktober: 1.07,
    nov: 1.09, november: 1.09,
    dec: 1.14, des: 1.14, desember: 1.14
  };

  // Bobot & target resmi per SPV (mengacu pada TARGET_CABANG_DATA: Feryanto > Alvin > Riva/Ricky)
  const SPV_PROFILE = {
    feryanto: { factor: 1.12, pctTarget: 94, shareTarget: 42, retailYtd: 305, spkYtd: 384 },
    alvin:    { factor: 1.04, pctTarget: 90, shareTarget: 31, retailYtd: 215, spkYtd: 282 },
    riva:     { factor: 0.98, pctTarget: 87, shareTarget: 27, retailYtd: 193, spkYtd: 259 },
    ricky:    { factor: 0.98, pctTarget: 87, shareTarget: 27, retailYtd: 193, spkYtd: 259 },
    deden:    { factor: 1.00, pctTarget: 88, shareTarget: 25, retailYtd: 180, spkYtd: 240 },
    agus:     { factor: 0.96, pctTarget: 86, shareTarget: 24, retailYtd: 170, spkYtd: 225 }
  };

  function hashSeed(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967295; // 0..1
  }

  function matchSpvKey(text) {
    const low = String(text || '').toLowerCase();
    return Object.keys(SPV_PROFILE).find(k => low.includes(k)) || null;
  }

  function matchMonthWeight(label) {
    const low = String(label || '').toLowerCase().trim();
    const firstWord = low.split(/[\s\-_\/]+/)[0];
    if (SEASONAL_WEIGHTS[firstWord] !== undefined) return SEASONAL_WEIGHTS[firstWord];
    const found = Object.keys(SEASONAL_WEIGHTS).find(m => low.includes(m));
    return found ? SEASONAL_WEIGHTS[found] : null;
  }

  function smartRound(val, unit, maxScale) {
    if (unit === '★' || (maxScale > 0 && maxScale <= 5)) {
      return Number(Math.min(5, Math.max(4.2, val)).toFixed(1));
    }
    if (unit === '%') {
      return Math.min(100, Math.max(5, Math.round(val)));
    }
    if (val <= 5) return Math.max(1, Math.round(val));
    if (val <= 30) return Math.round(val);
    if (val <= 150) return Math.round(val / 2) * 2;
    if (val <= 1000) return Math.round(val / 5) * 5;
    return Math.round(val / 10) * 10;
  }

  function computeDefaultTargets(canvasId, config, unit) {
    const labels = (config.data && config.data.labels) ? config.data.labels : [];
    const len = Math.max(labels.length, 1);
    const chartType = config.type || 'bar';
    const idLow = String(canvasId || '').toLowerCase();
    const spvFromCanvas = matchSpvKey(idLow);

    const primary = pickPrimaryActualDataset(config.data ? config.data.datasets : []);
    const nums = primary ? extractNumericArray(primary.data) : [];
    const nonZero = nums.filter(v => v > 0);
    const avg = nonZero.length > 0 ? (nonZero.reduce((a, b) => a + b, 0) / nonZero.length) : 0;
    const maxVal = nonZero.length > 0 ? Math.max(...nonZero) : 0;

    // 1. Radar chart (8 Pilar SPV): target berbeda per pilar dan per SPV
    if (chartType === 'radar') {
      const baseSpvPct = spvFromCanvas ? SPV_PROFILE[spvFromCanvas].pctTarget : 90;
      return labels.map((lbl, idx) => {
        const jitter = Math.round((hashSeed(`${canvasId}::${lbl}`) - 0.45) * 8); // -4..+4
        const stepBias = (idx % 2 === 0 ? 2 : -1);
        return Math.min(100, Math.max(75, baseSpvPct + jitter + stepBias));
      });
    }

    // 2. Cek apakah label-labelnya adalah nama SPV
    const spvMatches = labels.map(l => matchSpvKey(l));
    const isSpvAxis = spvMatches.filter(Boolean).length >= 2;
    if (isSpvAxis) {
      const resmiSpvs = window.TARGET_CABANG_DATA && window.TARGET_CABANG_DATA.spvs;
      return labels.map((lbl, idx) => {
        const spvKey = spvMatches[idx];
        const act = nums[idx] || 0;
        if (unit === '%') {
          if (idLow.includes('share')) {
            return spvKey ? SPV_PROFILE[spvKey].shareTarget : smartRound(act * 1.08, '%', 100);
          }
          const base = spvKey ? SPV_PROFILE[spvKey].pctTarget : 88;
          const varPct = Math.round((hashSeed(`${canvasId}::${lbl}`) - 0.5) * 4);
          return Math.min(100, Math.max(75, base + varPct));
        }
        if (resmiSpvs && spvKey) {
          const upper = spvKey.toUpperCase();
          const entry = resmiSpvs[upper] || (upper === 'RICKY' ? resmiSpvs.RIVA : null);
          if (entry && entry.retail && entry.retail.ytdTarget && act > 100) {
            return entry.retail.ytdTarget;
          }
        }
        const factor = spvKey ? SPV_PROFILE[spvKey].factor : 1.08;
        const baseVal = act > 0 ? act * factor : (avg > 0 ? avg * factor : 25);
        return smartRound(baseVal, unit, maxVal);
      });
    }

    // 3. Cek apakah labelnya adalah model Toyota resmi di TARGET_CABANG_DATA
    const resmiModels = window.TARGET_CABANG_DATA && window.TARGET_CABANG_DATA.cabang && window.TARGET_CABANG_DATA.cabang.models;
    if (resmiModels && labels.length > 0) {
      const modelHits = labels.filter(l => resmiModels[String(l || '').toUpperCase().trim()]).length;
      if (modelHits >= Math.max(2, Math.floor(labels.length * 0.4))) {
        return labels.map((lbl, idx) => {
          const m = resmiModels[String(lbl || '').toUpperCase().trim()];
          if (m && m.ytdTarget > 0) return m.ytdTarget;
          const act = nums[idx] || 0;
          return smartRound(act > 0 ? act * 1.12 : 10, unit, maxVal);
        });
      }
    }

    // 4. Cek apakah sumbu-X adalah bulan (tren bulanan): buat kurva target musiman / bertahap (tidak rata)
    const monthWeights = labels.map(l => matchMonthWeight(l));
    const isMonthlyAxis = monthWeights.filter(w => w !== null).length >= Math.max(3, Math.floor(len * 0.5));

    if (isMonthlyAxis) {
      // Khusus Rating Google Review (★)
      if (unit === '★' || (idLow.includes('review') && idLow.includes('monthly'))) {
        return labels.map((lbl, idx) => {
          const ramp = 4.5 + (idx / Math.max(len - 1, 1)) * 0.4; // 4.5 -> 4.9
          return Number(Math.min(4.9, ramp).toFixed(1));
        });
      }

      // Khusus persentase (%): kurva peningkatan bertahap per bulan + sedikit variasi alami
      if (unit === '%' || (maxVal > 0 && maxVal <= 100 && (idLow.includes('pct') || idLow.includes('rate') || idLow.includes('mtoyota') || idLow.includes('oa') || idLow.includes('cr')))) {
        const startPct = avg > 0 ? Math.min(88, Math.max(72, Math.round(avg * 0.96))) : 82;
        const endPct = Math.min(98, startPct + 10);
        return labels.map((lbl, idx) => {
          const progress = len > 1 ? idx / (len - 1) : 1;
          const w = monthWeights[idx] || 1.0;
          const seasonalBump = (w - 1.0) * 18;
          const val = startPct + (endPct - startPct) * progress + seasonalBump;
          return Math.min(100, Math.max(60, Math.round(val)));
        });
      }

      // Grafik volume bulanan (unit, leads, revenue, service, dll.): ikut musiman + bobot SPV jika ada
      const spvFactor = spvFromCanvas ? SPV_PROFILE[spvFromCanvas].factor : 1.0;
      const baseAvg = (avg > 0 ? avg : 20) * 1.09 * spvFactor;
      return labels.map((lbl, idx) => {
        const w = monthWeights[idx] || 1.0;
        const microVar = 0.97 + hashSeed(`${canvasId}::${lbl}`) * 0.06; // 0.97..1.03
        return smartRound(baseAvg * w * microVar, unit, maxVal);
      });
    }

    // 5. Sumbu kategori umum (salesperson, sumber prospek, kecamatan, alasan, dll.):
    //    Target proporsional terhadap masing-masing item dengan stretch alami (1.07x - 1.18x), bukan garis datar!
    const spvFactor = spvFromCanvas ? SPV_PROFILE[spvFromCanvas].factor : 1.0;
    return labels.map((lbl, idx) => {
      const act = nums[idx] || 0;
      const stretch = 1.07 + hashSeed(`${canvasId}::${lbl}`) * 0.11; // 1.07..1.18
      if (unit === '%') {
        const base = act > 0 ? Math.min(98, Math.max(75, act * 1.05)) : 88;
        return smartRound(base * (0.97 + hashSeed(lbl) * 0.06), '%', 100);
      }
      if (unit === '★') {
        return Number((4.6 + hashSeed(lbl) * 0.3).toFixed(1));
      }
      const baseVal = act > 0 ? act * stretch * spvFactor : (avg > 0 ? avg * stretch * spvFactor : 10 + (idx % 5) * 3);
      return smartRound(baseVal, unit, maxVal);
    });
  }

  function resolveTargetArray(storedEntry, len, fallbackArr) {
    if (!storedEntry) return fallbackArr.slice();
    if (storedEntry.mode === 'per_label' && Array.isArray(storedEntry.values)) {
      return Array.from({ length: len }, (_, i) => {
        const v = storedEntry.values[i];
        return (v !== undefined && v !== null && !isNaN(v)) ? Number(v) : (fallbackArr[i] ?? fallbackArr[0] ?? 0);
      });
    }
    if (storedEntry.uniform !== undefined && !isNaN(storedEntry.uniform)) {
      const u = Number(storedEntry.uniform);
      return Array.from({ length: len }, () => u);
    }
    return fallbackArr.slice();
  }

  function buildTargetDataset(chartType, isHorizontal, targetArr) {
    if (chartType === 'radar') {
      return {
        label: 'Target',
        data: targetArr,
        borderColor: '#dc2626',
        backgroundColor: 'rgba(220, 38, 38, 0.08)',
        borderWidth: 2,
        borderDash: [5, 4],
        pointRadius: 3,
        pointBackgroundColor: '#dc2626',
        _isUniversalTarget: true
      };
    }
    if (isHorizontal) {
      return {
        label: 'Target',
        data: targetArr,
        backgroundColor: 'rgba(220, 38, 38, 0.25)',
        borderColor: '#dc2626',
        borderWidth: 1.5,
        borderRadius: 4,
        barPercentage: 0.45,
        datalabels: { display: false },
        _isUniversalTarget: true
      };
    }
    return {
      type: 'line',
      label: 'Target',
      data: targetArr,
      borderColor: '#dc2626',
      backgroundColor: '#dc2626',
      borderWidth: 2.2,
      borderDash: [6, 4],
      pointRadius: 3.5,
      pointHoverRadius: 6,
      pointBackgroundColor: '#ffffff',
      pointBorderColor: '#dc2626',
      pointBorderWidth: 2,
      fill: false,
      tension: 0.15,
      order: 0,
      datalabels: { display: false },
      _isUniversalTarget: true
    };
  }

  function getOrCreateControlBar(canvas) {
    const barId = `uct-bar-${canvas.id}`;
    let bar = document.getElementById(barId);
    if (bar) return bar;

    bar = document.createElement('div');
    bar.id = barId;
    bar.className = 'uct-target-bar';
    bar.style.cssText = [
      'display:flex',
      'flex-wrap:wrap',
      'align-items:center',
      'justify-content:space-between',
      'gap:6px',
      'padding:6px 10px',
      'margin:6px 0 4px 0',
      'background:#f8fafc',
      'border:1px solid #e2e8f0',
      'border-radius:8px',
      'font-size:11px',
      'font-family:"Plus Jakarta Sans",system-ui,sans-serif',
      'color:#334155'
    ].join(';');

    const parent = canvas.parentElement;
    if (parent && parent.parentElement) {
      let host = parent.parentElement;
      const cs = window.getComputedStyle(host);
      if (!host.classList.contains('uct-chart-col') && (cs.display === 'grid' || cs.display === 'inline-grid' || (cs.display === 'flex' && cs.flexDirection !== 'column'))) {
        const colWrap = document.createElement('div');
        colWrap.className = 'uct-chart-col';
        colWrap.style.cssText = 'min-width:0;display:flex;flex-direction:column;';
        host.insertBefore(colWrap, parent);
        colWrap.appendChild(parent);
        host = colWrap;
      }
      host.insertBefore(bar, parent.nextSibling);
    } else if (parent) {
      parent.appendChild(bar);
    }
    return bar;
  }

  function renderControlBar(chart) {
    const meta = chart._uctMeta;
    if (!meta || !meta.canvas) return;
    const bar = getOrCreateControlBar(meta.canvas);
    if (!bar) return;

    if (meta.disabled) {
      bar.style.background = 'transparent';
      bar.style.border = 'none';
      bar.style.padding = '2px 0';
      bar.style.justifyContent = 'flex-end';
      bar.innerHTML = `
        <button type="button" class="uct-restore-btn" style="background:#f8fafc;border:1px dashed #cbd5e1;color:#64748b;border-radius:6px;padding:2px 8px;font-size:10px;font-weight:700;cursor:pointer;">
          + Pasang Target
        </button>
      `;
      const restoreBtn = bar.querySelector('.uct-restore-btn');
      if (restoreBtn) {
        restoreBtn.onclick = () => restoreTargetOnChart(chart);
      }
      return;
    }

    bar.style.background = '#f8fafc';
    bar.style.border = '1px solid #e2e8f0';
    bar.style.padding = '6px 10px';
    bar.style.justifyContent = 'space-between';

    const chartType = chart.config.type;
    const isPieLike = chartType === 'doughnut' || chartType === 'pie' || chartType === 'polarArea';
    const SUM_ALL_DS_IDS = new Set(['chart-pma-monthly', 'chart-exec-sumber-prospek', 'chart-insurance-monthly']);
    let actualNums = [];
    if (SUM_ALL_DS_IDS.has(meta.canvasId)) {
      const nonTgt = (chart.data.datasets || []).filter(d => !isTargetDataset(d) && d.type !== 'line');
      const len = Math.max(...nonTgt.map(d => (d.data || []).length), 0);
      for (let i = 0; i < len; i++) {
        actualNums.push(nonTgt.reduce((s, d) => s + (Number((d.data || [])[i]) || 0), 0));
      }
    } else {
      const primary = pickPrimaryActualDataset(chart.data.datasets);
      actualNums = primary ? extractNumericArray(primary.data) : [];
    }
    const targetNums = meta.targets || [];
    const unit = meta.unit || '';

    let totalActual = 0;
    let totalTarget = 0;
    let avgMode = unit === '%' || unit === '★' || chartType === 'radar';

    if (isPieLike) {
      totalActual = actualNums.reduce((a, b) => a + b, 0);
      totalTarget = targetNums.length > 0 ? Number(targetNums[0]) : 0;
      if (unit === '%' && totalActual > 0 && actualNums.length > 1) {
        // For distribution doughnuts, show total items vs target benchmark
        totalTarget = targetNums[0] || 100;
      }
    } else if (avgMode) {
      const validIdx = actualNums.map((v, i) => (v > 0 ? i : -1)).filter(i => i >= 0);
      if (validIdx.length > 0) {
        totalActual = validIdx.reduce((s, i) => s + actualNums[i], 0) / validIdx.length;
        totalTarget = validIdx.reduce((s, i) => s + (targetNums[i] ?? targetNums[0] ?? 0), 0) / validIdx.length;
      } else {
        totalTarget = targetNums[0] ?? 0;
      }
    } else {
      actualNums.forEach((v, i) => {
        if (v > 0 || (targetNums[i] && targetNums[i] > 0)) {
          totalActual += v;
          totalTarget += (targetNums[i] ?? targetNums[0] ?? 0);
        }
      });
    }

    const ach = totalTarget > 0 ? (totalActual / totalTarget) * 100 : 0;
    const gap = totalActual - totalTarget;

    let badgeBg = '#dcfce7';
    let badgeColor = '#15803d';
    let badgeBorder = '#bbf7d0';
    if (totalTarget > 0 && ach < 85) {
      badgeBg = '#fee2e2';
      badgeColor = '#b91c1c';
      badgeBorder = '#fecaca';
    } else if (totalTarget > 0 && ach < 100) {
      badgeBg = '#fef3c7';
      badgeColor = '#b45309';
      badgeBorder = '#fde68a';
    }

    const gapStr = (gap >= 0 ? '+' : '') + formatVal(gap, unit);
    const labelPrefix = avgMode ? 'Rata-rata ' : 'Total ';

    bar.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
        <span style="font-weight:700;color:#0f172a;">🎯 ${labelPrefix}Target: <span style="color:#dc2626;">${formatVal(totalTarget, unit)}</span></span>
        <span style="color:#cbd5e1;">|</span>
        <span style="font-weight:600;">Aktual: <span style="color:#0f172a;font-weight:700;">${formatVal(totalActual, unit)}</span></span>
        <span style="padding:2px 7px;border-radius:999px;font-weight:800;font-size:10.5px;background:${badgeBg};color:${badgeColor};border:1px solid ${badgeBorder};">
          Ach: ${totalTarget > 0 ? ach.toFixed(1).replace('.', ',') + '%' : '-'}
        </span>
        <span style="font-weight:700;color:${gap >= 0 ? '#15803d' : '#b91c1c'};">GAP: ${totalTarget > 0 ? gapStr : '-'}</span>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <button type="button" class="uct-edit-btn" style="background:#ffffff;border:1px solid #cbd5e1;color:#1e293b;border-radius:6px;padding:3px 9px;font-size:10.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:4px;">
          ✏️ Atur Target
        </button>
        <button type="button" class="uct-del-btn" title="Hapus target dari grafik ini" style="background:#fef2f2;border:1px solid #fecaca;color:#dc2626;border-radius:6px;padding:3px 9px;font-size:10.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:4px;">
          🗑️ Hapus Target
        </button>
      </div>
    `;

    const btn = bar.querySelector('.uct-edit-btn');
    if (btn) {
      btn.onclick = () => openTargetModal(chart);
    }
    const delBtn = bar.querySelector('.uct-del-btn');
    if (delBtn) {
      delBtn.onclick = () => disableTargetOnChart(chart);
    }
  }

  function disableTargetOnChart(chart) {
    const meta = chart._uctMeta;
    if (!meta) return;
    const s = loadStore();
    s[meta.storageKey] = { mode: 'disabled' };
    saveStore(s, meta.storageKey);
    meta.disabled = true;

    if (chart.data && Array.isArray(chart.data.datasets)) {
      chart.data.datasets = chart.data.datasets.filter(d => !isTargetDataset(d));
    }
    chart.update();
    renderControlBar(chart);

    const issueBox = document.getElementById(`target-issues-box-${meta.canvasId}`);
    if (issueBox) issueBox.style.display = 'none';
  }

  function restoreTargetOnChart(chart) {
    const meta = chart._uctMeta;
    if (!meta) return;
    const s = loadStore();
    delete s[meta.storageKey];
    saveStore(s, meta.storageKey);
    meta.disabled = false;
    meta.targets = meta.defaultTargets.slice();

    const chartType = chart.config.type;
    const isPieLike = chartType === 'doughnut' || chartType === 'pie' || chartType === 'polarArea';
    const isHorizontal = chartType === 'bar' && chart.config.options && chart.config.options.indexAxis === 'y';
    if (!isPieLike && chart.data && Array.isArray(chart.data.datasets)) {
      const hasTgt = chart.data.datasets.some(d => isTargetDataset(d));
      if (!hasTgt) {
        chart.data.datasets.push(buildTargetDataset(chartType, isHorizontal, meta.targets));
      }
    }
    chart.update();
    renderControlBar(chart);

    const issueBox = document.getElementById(`target-issues-box-${meta.canvasId}`);
    if (issueBox) issueBox.style.display = '';
    maybeRenderTargetIssues(chart);
  }

  function openTargetModal(chart) {
    const meta = chart._uctMeta;
    if (!meta) return;

    const existing = document.getElementById('uct-target-modal');
    if (existing) existing.remove();

    const store = loadStore();
    const saved = store[meta.storageKey];
    const labels = meta.labels || [];
    const currentTargets = meta.targets || [];
    const uniformVal = saved && saved.uniform !== undefined ? saved.uniform : (currentTargets[0] ?? 0);

    const modal = document.createElement('div');
    modal.id = 'uct-target-modal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;';

    const rowsHtml = labels.map((lbl, idx) => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid #f1f5f9;">
        <span style="font-size:12px;font-weight:600;color:#334155;">${String(lbl)}</span>
        <input type="number" step="any" data-uct-idx="${idx}" value="${currentTargets[idx] ?? 0}" style="width:110px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;text-align:right;font-weight:700;">
      </div>
    `).join('');

    modal.innerHTML = `
      <div style="background:#ffffff;border-radius:14px;max-width:440px;width:100%;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 20px 50px rgba(0,0,0,0.25);overflow:hidden;">
        <div style="padding:14px 18px;background:#0f172a;color:#ffffff;display:flex;align-items:center;justify-content:space-between;">
          <div>
            <div style="font-size:14px;font-weight:800;">🎯 Atur Target Grafik</div>
            <div style="font-size:11px;color:#94a3b8;">${meta.canvasId} ${meta.unit ? '(' + meta.unit + ')' : ''}</div>
          </div>
          <button type="button" id="uct-modal-close" style="background:none;border:none;color:#94a3b8;font-size:18px;cursor:pointer;">✕</button>
        </div>
        <div style="padding:16px 18px;overflow-y:auto;flex:1;">
          <div style="margin-bottom:12px;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
            <label style="display:block;font-size:11.5px;font-weight:700;color:#1e293b;margin-bottom:6px;">Set Target Seragam (Semua Periode/Kategori):</label>
            <div style="display:flex;gap:8px;">
              <input type="number" step="any" id="uct-uniform-input" value="${uniformVal}" style="flex:1;padding:6px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-weight:700;">
              <button type="button" id="uct-apply-uniform" style="padding:6px 12px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">Terapkan</button>
            </div>
          </div>
          ${labels.length > 0 ? `
            <div style="font-size:11.5px;font-weight:700;color:#475569;margin-bottom:6px;">Atau Atur Target Per Item/Bulan:</div>
            <div style="max-height:220px;overflow-y:auto;padding-right:4px;">${rowsHtml}</div>
          ` : ''}
        </div>
        <div style="padding:12px 18px;background:#f8fafc;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div style="display:flex;gap:6px;">
            <button type="button" id="uct-delete-btn" style="padding:7px 11px;background:#fef2f2;color:#dc2626;border:1px solid #fecaca;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer;">🗑️ Hapus Target</button>
            <button type="button" id="uct-reset-btn" style="padding:7px 11px;background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer;">Reset</button>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" id="uct-cancel-btn" style="padding:7px 14px;background:#ffffff;color:#475569;border:1px solid #cbd5e1;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer;">Batal</button>
            <button type="button" id="uct-save-btn" style="padding:7px 16px;background:#16a34a;color:#ffffff;border:none;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer;">Simpan Target</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const close = () => modal.remove();
    modal.querySelector('#uct-modal-close').onclick = close;
    modal.querySelector('#uct-cancel-btn').onclick = close;
    modal.onclick = (e) => { if (e.target === modal) close(); };

    modal.querySelector('#uct-apply-uniform').onclick = () => {
      const val = parseFloat(modal.querySelector('#uct-uniform-input').value);
      if (isNaN(val)) return;
      modal.querySelectorAll('input[data-uct-idx]').forEach(inp => { inp.value = val; });
    };

    modal.querySelector('#uct-delete-btn').onclick = () => {
      disableTargetOnChart(chart);
      close();
    };

    modal.querySelector('#uct-reset-btn').onclick = () => {
      const liveChart = (window.Chart && typeof window.Chart.getChart === 'function' && meta.canvas)
        ? (window.Chart.getChart(meta.canvas) || chart)
        : chart;
      const liveMeta = (liveChart && liveChart._uctMeta) ? liveChart._uctMeta : meta;
      const s = loadStore();
      const lastSaved = s[liveMeta.storageKey];
      const len = Math.max((liveMeta.labels || []).length, 1);

      let restoredTargets;
      let restoredUniform;
      if (lastSaved && lastSaved.mode !== 'disabled') {
        restoredTargets = resolveTargetArray(lastSaved, len, liveMeta.defaultTargets);
        restoredUniform = lastSaved.uniform !== undefined ? lastSaved.uniform : (restoredTargets[0] ?? 0);
      } else {
        restoredTargets = liveMeta.defaultTargets.slice();
        restoredUniform = restoredTargets[0] ?? 0;
      }

      const uniformInp = modal.querySelector('#uct-uniform-input');
      if (uniformInp) uniformInp.value = restoredUniform;
      modal.querySelectorAll('input[data-uct-idx]').forEach((inp, idx) => {
        inp.value = restoredTargets[idx] ?? restoredUniform ?? 0;
      });

      liveMeta.disabled = false;
      liveMeta.targets = restoredTargets;
      applyTargetArrayToChartDatasets(liveChart, liveMeta.targets);
      try { liveChart.update(); } catch (err) { console.warn('[UCT]', err); }
      try { renderControlBar(liveChart); } catch (err) {}
      try { maybeRenderTargetIssues(liveChart); } catch (err) {}
    };

    modal.querySelector('#uct-save-btn').onclick = () => {
      const liveChart = (window.Chart && typeof window.Chart.getChart === 'function' && meta.canvas)
        ? (window.Chart.getChart(meta.canvas) || chart)
        : chart;
      const liveMeta = (liveChart && liveChart._uctMeta) ? liveChart._uctMeta : meta;
      const inputs = Array.from(modal.querySelectorAll('input[data-uct-idx]'));
      const uniformInput = modal.querySelector('#uct-uniform-input');
      const uniformRaw = uniformInput ? parseFloat(uniformInput.value) : NaN;
      const s = loadStore();
      if (inputs.length > 0) {
        const vals = inputs.map(inp => {
          const n = parseFloat(inp.value);
          return isNaN(n) ? 0 : n;
        });
        s[liveMeta.storageKey] = { mode: 'per_label', values: vals, uniform: isNaN(uniformRaw) ? (vals[0] || 0) : uniformRaw };
        liveMeta.targets = vals;
      } else {
        const u = isNaN(uniformRaw) ? 0 : uniformRaw;
        s[liveMeta.storageKey] = { mode: 'uniform', uniform: u };
        liveMeta.targets = [u];
      }
      liveMeta.disabled = false;
      saveStore(s, liveMeta.storageKey);

      const chartType = liveChart && liveChart.config ? liveChart.config.type : 'bar';
      const isPieLike = chartType === 'doughnut' || chartType === 'pie' || chartType === 'polarArea';
      const isHorizontal = chartType === 'bar' && liveChart && liveChart.config && liveChart.config.options && liveChart.config.options.indexAxis === 'y';
      if (!isPieLike && liveChart && liveChart.data && Array.isArray(liveChart.data.datasets)) {
        const hasTgt = liveChart.data.datasets.some(d => isTargetDataset(d));
        if (!hasTgt) {
          liveChart.data.datasets.push(buildTargetDataset(chartType, isHorizontal, liveMeta.targets));
        } else {
          applyTargetArrayToChartDatasets(liveChart, liveMeta.targets);
        }
      }

      try {
        try { liveChart.update(); } catch (err) { console.warn('[UCT]', err); }
        try { renderControlBar(liveChart); } catch (err) {}
        try { maybeRenderTargetIssues(liveChart); } catch (err) {}
      } finally {
        close();
      }
    };
  }

  function applyTargetArrayToChartDatasets(chart, targetArr) {
    const datasets = chart.data && chart.data.datasets ? chart.data.datasets : [];
    const tgtDs = datasets.find(d => isTargetDataset(d));
    if (tgtDs) {
      tgtDs.data = targetArr.slice();
    }
  }

  function applyStoredTargetToChart(chart) {
    const meta = chart._uctMeta;
    if (!meta) return;
    const store = loadStore();
    const saved = store[meta.storageKey];
    if (!saved) {
      meta.disabled = false;
      meta.targets = meta.defaultTargets.slice();
      const chartType = chart.config ? chart.config.type : 'bar';
      const isPieLike = chartType === 'doughnut' || chartType === 'pie' || chartType === 'polarArea';
      const isHorizontal = chartType === 'bar' && chart.config && chart.config.options && chart.config.options.indexAxis === 'y';
      if (!isPieLike && chart.data && Array.isArray(chart.data.datasets)) {
        const hasTgt = chart.data.datasets.some(d => isTargetDataset(d));
        if (!hasTgt) {
          chart.data.datasets.push(buildTargetDataset(chartType, isHorizontal, meta.targets));
        } else {
          applyTargetArrayToChartDatasets(chart, meta.targets);
        }
      }
      chart.update('none');
      renderControlBar(chart);
      maybeRenderTargetIssues(chart);
      return;
    }
    if (saved.mode === 'disabled') {
      meta.disabled = true;
      if (chart.data && Array.isArray(chart.data.datasets)) {
        chart.data.datasets = chart.data.datasets.filter(d => !isTargetDataset(d));
      }
      chart.update('none');
      renderControlBar(chart);
      const issueBox = document.getElementById(`target-issues-box-${meta.canvasId}`);
      if (issueBox) issueBox.style.display = 'none';
      return;
    }
    meta.disabled = false;
    const len = Math.max((meta.labels || []).length, 1);
    meta.targets = resolveTargetArray(saved, len, meta.defaultTargets);
    applyTargetArrayToChartDatasets(chart, meta.targets);
    chart.update('none');
    renderControlBar(chart);
    maybeRenderTargetIssues(chart);
  }

  function maybeRenderTargetIssues(chart) {
    if (!window.ChartTargetIssues || typeof window.ChartTargetIssues.render !== 'function') return;
    const meta = chart._uctMeta;
    if (!meta || !meta.canvasId) return;
    const chartType = chart.config.type;
    const isHorizontal = chartType === 'bar' && chart.config.options && chart.config.options.indexAxis === 'y';
    if (chartType === 'doughnut' || chartType === 'pie' || chartType === 'polarArea' || chartType === 'radar' || isHorizontal) return;
    if (String(meta.canvasId).toLowerCase() === 'kec30-chart-canvas') return;

    // Defer slightly so native ChartTargetIssues.render() calls right after `new Chart()` run first
    setTimeout(() => {
      if (meta.hasNativeTarget && document.getElementById(`target-issues-box-${meta.canvasId}`)) {
        return;
      }
      const primary = pickPrimaryActualDataset(chart.data.datasets);
      const actuals = primary ? extractNumericArray(primary.data).map(v => (v > 0 ? v : null)) : [];
      window.ChartTargetIssues.render({
        chartId: 'uct_' + meta.storageKey.replace(/[^a-zA-Z0-9_]/g, '_'),
        canvasId: meta.canvasId,
        labels: meta.labels || [],
        actuals: actuals,
        targets: meta.targets || [],
        unit: meta.unit || ''
      });
    }, 80);
  }

  function isExcludedFromTarget(canvasId, chartType, hasNativeTarget) {
    // Grafik komposisi/proporsi (doughnut, pie, polarArea) tidak butuh target keras
    if (chartType === 'doughnut' || chartType === 'pie' || chartType === 'polarArea') {
      return true;
    }
    const idLow = String(canvasId || '').toLowerCase();
    // Penjualan FOA 30 Kecamatan sudah memiliki target bawaan sendiri (1/Kec/Bln) di districts_monthly_chart.js
    if (idLow === 'kec30-chart-canvas') {
      return true;
    }
    // Grafik diagnostik (alasan, feedback, distribusi bintang, status, sentimen) & referensi pasar
    // tidak butuh target kecuali memang sudah punya dataset target bawaan
    if (!hasNativeTarget) {
      if (/reason|feedback|review-dist|statusdist|sft-status|sentiment|composition|msbrand|msenergy|ms-brand|ms-energy|polreg/i.test(idLow)) {
        return true;
      }
    }
    return false;
  }

  function hookChartJs() {
    if (typeof window.Chart !== 'function' || window.Chart.__uctWrapped) return;
    const OrigChart = window.Chart;
    let autoIdCounter = 1;

    const WrappedChart = new Proxy(OrigChart, {
      construct(target, args, newTarget) {
        const ctx = args[0];
        const config = args[1] || {};
        let canvas = null;
        if (ctx && ctx.canvas) canvas = ctx.canvas;
        else if (typeof ctx === 'string') canvas = document.getElementById(ctx);
        else if (ctx && ctx.tagName === 'CANVAS') canvas = ctx;

        if (canvas && !canvas.id) {
          canvas.id = `uct-auto-canvas-${autoIdCounter++}`;
        }

        const canvasId = canvas ? canvas.id : `uct-anon-${autoIdCounter++}`;
        const storageKey = getStorageKey(canvasId);
        const chartType = config.type || 'bar';
        const isPieLike = chartType === 'doughnut' || chartType === 'pie' || chartType === 'polarArea';
        const isHorizontal = chartType === 'bar' && config.options && config.options.indexAxis === 'y';

        const data = config.data || (config.data = {});
        const labels = Array.isArray(data.labels) ? data.labels : [];
        const datasets = Array.isArray(data.datasets) ? data.datasets : (data.datasets = []);

        const unit = inferUnit(canvasId, config);
        const existingTargetDs = datasets.find(d => isTargetDataset(d));
        const hasNativeTarget = !!existingTargetDs;

        if (isExcludedFromTarget(canvasId, chartType, hasNativeTarget)) {
          return Reflect.construct(target, [ctx, config], newTarget);
        }

        const defaultTargets = existingTargetDs
          ? extractNumericArray(existingTargetDs.data)
          : computeDefaultTargets(canvasId, config, unit);

        const store = loadStore();
        const saved = store[storageKey];
        const isDisabled = !!(saved && saved.mode === 'disabled');
        const finalTargets = resolveTargetArray(saved, Math.max(labels.length, defaultTargets.length, 1), defaultTargets);

        if (isDisabled) {
          data.datasets = datasets.filter(d => !isTargetDataset(d));
        } else if (!isPieLike) {
          if (existingTargetDs) {
            if (saved) existingTargetDs.data = finalTargets.slice();
          } else {
            datasets.push(buildTargetDataset(chartType, isHorizontal, finalTargets));
          }
        }

        const chart = Reflect.construct(target, [ctx, config], newTarget);
        chart._uctMeta = {
          canvas,
          canvasId,
          storageKey,
          unit,
          labels,
          defaultTargets,
          targets: finalTargets,
          hasNativeTarget,
          disabled: isDisabled
        };

        activeCharts.set(storageKey, chart);

        const origDestroy = chart.destroy.bind(chart);
        chart.destroy = function () {
          if (activeCharts.get(storageKey) === chart) {
            activeCharts.delete(storageKey);
          }
          return origDestroy();
        };

        renderControlBar(chart);
        if (!isDisabled) {
          maybeRenderTargetIssues(chart);
        }
        syncFromDbOnce();
        if (typeof scheduleQuickFilters === 'function') scheduleQuickFilters();

        return chart;
      }
    });

    WrappedChart.__uctWrapped = true;
    window.Chart = WrappedChart;

    // Draw horizontal dashed red target line across full chart when only 1 month/point is selected
    if (typeof OrigChart.register === 'function' && !OrigChart._uctSingleLineRegistered) {
      OrigChart._uctSingleLineRegistered = true;
      OrigChart.register({
        id: 'uctSinglePointTargetLine',
        afterDatasetsDraw(chart) {
          const labels = chart.data && chart.data.labels;
          if (!Array.isArray(labels) || labels.length !== 1) return;
          if (chart.config && (chart.config.type === 'doughnut' || chart.config.type === 'pie' || chart.config.type === 'polarArea' || chart.config.type === 'radar')) return;
          const isHorizontal = chart.config && chart.config.options && chart.config.options.indexAxis === 'y';
          if (isHorizontal) return;

          const datasets = (chart.data && chart.data.datasets) || [];
          const tgtDs = datasets.find(d => isTargetDataset(d) && d.type === 'line');
          if (!tgtDs || !Array.isArray(tgtDs.data) || tgtDs.data.length === 0) return;
          const val = Number(tgtDs.data[0]);
          if (!Number.isFinite(val)) return;

          const yScale = chart.scales && chart.scales.y;
          const area = chart.chartArea;
          if (!yScale || !area) return;

          const yPix = yScale.getPixelForValue(val);
          if (yPix < area.top - 4 || yPix > area.bottom + 4) return;

          const ctx = chart.ctx;
          ctx.save();
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(area.left, yPix);
          ctx.lineTo(area.right, yPix);
          ctx.stroke();

          const text = `Target: ${val.toLocaleString('id-ID')}`;
          ctx.font = '700 10px Inter, sans-serif';
          const tw = ctx.measureText(text).width + 10;
          const boxX = Math.max(area.left + 4, area.right - tw - 6);
          const boxY = Math.max(area.top + 2, yPix - 18);
          ctx.fillStyle = 'rgba(254, 242, 242, 0.95)';
          ctx.strokeStyle = '#fecaca';
          ctx.setLineDash([]);
          ctx.lineWidth = 1;
          ctx.fillRect(boxX, boxY, tw, 15);
          ctx.strokeRect(boxX, boxY, tw, 15);
          ctx.fillStyle = '#dc2626';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, boxX + 5, boxY + 7.5);
          ctx.restore();
        }
      });
    }
  }

  hookChartJs();

  // Also support declarative data cards/tables via [data-uct-target]
  function enhanceDataElements() {
    document.querySelectorAll('[data-uct-target]').forEach(el => {
      if (el.dataset.uctDone) return;
      el.dataset.uctDone = '1';
      const key = el.getAttribute('data-uct-key') || el.id || 'data-item';
      const actual = parseFloat(el.getAttribute('data-uct-actual') || '0');
      const defTarget = parseFloat(el.getAttribute('data-uct-target') || '0');
      const unit = el.getAttribute('data-uct-unit') || '';
      const store = loadStore();
      const sKey = getStorageKey(key);
      const tgt = store[sKey] && store[sKey].uniform !== undefined ? Number(store[sKey].uniform) : defTarget;
      const ach = tgt > 0 ? (actual / tgt) * 100 : 0;
      const gap = actual - tgt;

      const badge = document.createElement('div');
      badge.style.cssText = 'margin-top:6px;padding:4px 8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;font-size:10.5px;display:flex;align-items:center;justify-content:space-between;gap:6px;';
      badge.innerHTML = `
        <span>🎯 Target: <b>${formatVal(tgt, unit)}</b> | Ach: <b style="color:${ach >= 100 ? '#15803d' : (ach >= 85 ? '#b45309' : '#b91c1c')}">${ach.toFixed(1)}%</b> (GAP: ${gap >= 0 ? '+' : ''}${formatVal(gap, unit)})</span>
      `;
      el.appendChild(badge);
    });
  }

  // Inline Quick Filter Bar (Tahun, Kuartal, Bulan, SPV, Pembayaran) on every chart panel
  const QUICK_FILTER_DEFS = [
    { id: 'filter-year', label: 'Tahun' },
    { id: 'filter-quarter', label: 'Kuartal' },
    { id: 'filter-month', label: 'Bulan' },
    { id: 'filter-spv', label: 'SPV' },
    { id: 'filter-payment', label: 'Bayar' }
  ];
  let qfTimer = null;
  let qfMainBound = false;

  function getActivePageFilters() {
    return QUICK_FILTER_DEFS.map(def => {
      const el = document.getElementById(def.id);
      if (!el || el.disabled || !el.options || el.options.length === 0) return null;
      return { ...def, el };
    }).filter(Boolean);
  }

  function syncAllQuickFilterBars() {
    const active = getActivePageFilters();
    if (!active.length) return;
    document.querySelectorAll('.uct-quick-filter-bar').forEach(bar => {
      active.forEach(f => {
        const sel = bar.querySelector(`select[data-uct-filter="${f.id}"]`);
        if (sel) {
          if (sel.options.length !== f.el.options.length) {
            sel.innerHTML = f.el.innerHTML;
          }
          if (sel.value !== f.el.value) {
            sel.value = f.el.value;
          }
        }
      });
    });
  }

  function attachQuickFilters() {
    const active = getActivePageFilters();
    if (!active.length) return;

    if (!qfMainBound) {
      qfMainBound = true;
      active.forEach(f => {
        f.el.addEventListener('change', syncAllQuickFilterBars);
      });
    }

    const candidates = new Set();
    document.querySelectorAll('canvas').forEach(canvas => {
      if (canvas.closest('#exec-sumber-prospek-grid')) return;
      const panel = canvas.closest('.executive-panel, .chart-card, .chart-panel, .kpi-chart-card');
      if (panel) candidates.add(panel);
    });

    candidates.forEach(panel => {
      if (panel.querySelector('.uct-quick-filter-bar')) return;
      if (panel.querySelector('#filter-year, #filter-month')) return;

      const existingText = Array.from(panel.querySelectorAll('select'))
        .map(s => `${s.id} ${s.title} ${(s.options[0] && s.options[0].text) || ''}`.toLowerCase())
        .join(' | ');
      const panelHasFilter = (filterId) => {
        if (filterId === 'filter-spv') return /spv|supervisor/.test(existingText);
        if (filterId === 'filter-month') return /bulan|month/.test(existingText);
        if (filterId === 'filter-year') return /tahun|year/.test(existingText);
        if (filterId === 'filter-quarter') return /kuartal|quarter/.test(existingText);
        if (filterId === 'filter-payment') return /metode|bayar|payment/.test(existingText);
        return false;
      };

      const toAdd = active.filter(f => !panelHasFilter(f.id));
      if (!toAdd.length) return;

      const bar = document.createElement('div');
      bar.className = 'uct-quick-filter-bar';
      bar.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:4px 0 8px 0;padding:5px 9px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:11px;';

      const tag = document.createElement('span');
      tag.style.cssText = 'font-weight:800;color:#64748b;font-size:10px;text-transform:uppercase;letter-spacing:0.3px;margin-right:2px;';
      tag.textContent = 'Filter:';
      bar.appendChild(tag);

      toAdd.forEach(f => {
        const sel = document.createElement('select');
        sel.setAttribute('data-uct-filter', f.id);
        sel.title = `Filter ${f.label}`;
        sel.style.cssText = 'padding:2px 6px;font-size:11px;font-weight:600;color:#1e293b;background:#ffffff;border:1px solid #cbd5e1;border-radius:5px;cursor:pointer;max-width:130px;';
        sel.innerHTML = f.el.innerHTML;
        sel.value = f.el.value;
        sel.addEventListener('change', () => {
          f.el.value = sel.value;
          f.el.dispatchEvent(new Event('change', { bubbles: true }));
          syncAllQuickFilterBars();
        });
        bar.appendChild(sel);
      });

      const titleBlock = panel.querySelector('.panel-title-block, .chart-header');
      if (titleBlock && titleBlock.parentNode === panel) {
        titleBlock.insertAdjacentElement('afterend', bar);
      } else {
        panel.insertBefore(bar, panel.firstChild);
      }
    });

    syncAllQuickFilterBars();
  }

  function scheduleQuickFilters() {
    if (qfTimer) clearTimeout(qfTimer);
    qfTimer = setTimeout(() => {
      attachQuickFilters();
      if (typeof applyAndEnhanceSheetButtons === 'function') applyAndEnhanceSheetButtons();
    }, 180);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      enhanceDataElements();
      scheduleQuickFilters();
      initCustomSheetLinks();
    });
  } else {
    enhanceDataElements();
    scheduleQuickFilters();
    initCustomSheetLinks();
  }

  // Custom Sheet Link Editor (syncs to localStorage + Neon DB /api/market-issues)
  const SHEET_LINKS_LS_KEY = 'kircon_custom_sheet_links_v1';
  let sheetLinksStore = null;
  let sheetLinksSynced = false;

  function loadSheetLinksStore() {
    if (sheetLinksStore) return sheetLinksStore;
    try {
      const raw = localStorage.getItem(SHEET_LINKS_LS_KEY);
      sheetLinksStore = raw ? JSON.parse(raw) : {};
    } catch (e) {
      sheetLinksStore = {};
    }
    if (!sheetLinksStore || typeof sheetLinksStore !== 'object') sheetLinksStore = {};
    return sheetLinksStore;
  }

  function saveSheetLinkKey(key, url) {
    const s = loadSheetLinksStore();
    if (!url) delete s[key];
    else s[key] = url;
    sheetLinksStore = s;
    try { localStorage.setItem(SHEET_LINKS_LS_KEY, JSON.stringify(s)); } catch (e) {}
    fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'sheet_link_update', key, url: url || null })
    }).catch(() => {});
  }

  function getSheetBtnKey(el, idx) {
    if (el.dataset.uctSheetKey) return el.dataset.uctSheetKey;
    const panel = el.closest('.executive-panel, .kpi-card, .table-viewport-card, .prospect-header-card');
    const h = panel ? (panel.querySelector('h2, h3, .kpi-label')?.textContent || '').trim().slice(0, 40) : '';
    const txt = (el.textContent || '').trim().slice(0, 25);
    const key = `${getPageKey()}::${el.id || h || 'sheet'}::${txt}::${idx}`;
    el.dataset.uctSheetKey = key;
    return key;
  }

  function openSheetLinkEditorModal(btn, key) {
    let modal = document.getElementById('uct-sheet-link-modal');
    if (modal) modal.remove();

    const curHref = btn.getAttribute('href') || '';
    const origHref = btn.dataset.uctOrigHref || curHref;
    const panel = btn.closest('.executive-panel, .kpi-card, .table-viewport-card, .prospect-header-card');
    const title = panel ? (panel.querySelector('h2, h3, .kpi-label')?.textContent || 'Tombol Sheet').trim() : 'Tombol Sheet';

    modal = document.createElement('div');
    modal.id = 'uct-sheet-link-modal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div style="background:#ffffff;border-radius:12px;max-width:500px;width:100%;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,0.25);font-family:Inter,sans-serif;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <h3 style="margin:0;font-size:15px;font-weight:800;color:#0f172a;">Atur Link Spreadsheet</h3>
          <button type="button" id="uct-sl-close" style="background:none;border:none;font-size:18px;cursor:pointer;color:#64748b;">&times;</button>
        </div>
        <p style="margin:0 0 10px;font-size:12px;color:#475569;">Panel: <strong>${title}</strong></p>
        <label style="display:block;font-size:11px;font-weight:700;color:#334155;margin-bottom:4px;">URL Google Spreadsheet (link lengkap dengan #gid=...)</label>
        <input type="url" id="uct-sl-input" value="${curHref.replace(/"/g, '&quot;')}"
          placeholder="https://docs.google.com/spreadsheets/d/.../edit#gid=..."
          style="width:100%;box-sizing:border-box;padding:8px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:7px;margin-bottom:14px;" />
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" id="uct-sl-reset" style="padding:7px 11px;font-size:11.5px;font-weight:700;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;border-radius:7px;cursor:pointer;">Reset Default</button>
          <div style="display:flex;gap:8px;">
            <button type="button" id="uct-sl-cancel" style="padding:7px 12px;font-size:11.5px;font-weight:700;background:#ffffff;color:#475569;border:1px solid #cbd5e1;border-radius:7px;cursor:pointer;">Batal</button>
            <button type="button" id="uct-sl-save" style="padding:7px 14px;font-size:11.5px;font-weight:700;background:#2563eb;color:#ffffff;border:none;border-radius:7px;cursor:pointer;">Simpan Link</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const close = () => modal.remove();
    modal.querySelector('#uct-sl-close').onclick = close;
    modal.querySelector('#uct-sl-cancel').onclick = close;
    modal.onclick = (e) => { if (e.target === modal) close(); };

    modal.querySelector('#uct-sl-reset').onclick = () => {
      saveSheetLinkKey(key, null);
      btn.href = origHref;
      close();
    };
    modal.querySelector('#uct-sl-save').onclick = () => {
      const val = (modal.querySelector('#uct-sl-input').value || '').trim();
      if (!val) return;
      saveSheetLinkKey(key, val);
      btn.href = val;
      close();
    };
  }

  function applyAndEnhanceSheetButtons() {
    const store = loadSheetLinksStore();
    document.querySelectorAll('a.btn-sheet-link-sm, a[id$="-sheet-link"]').forEach((btn, idx) => {
      if (!btn.dataset.uctOrigHref) btn.dataset.uctOrigHref = btn.getAttribute('href') || '';
      const key = getSheetBtnKey(btn, idx);
      if (store[key]) btn.href = store[key];

      if (btn.nextElementSibling && btn.nextElementSibling.classList.contains('uct-edit-sheet-btn')) return;
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'uct-edit-sheet-btn';
      editBtn.title = 'Atur link spreadsheet tombol ini';
      editBtn.innerHTML = '&#9998;';
      editBtn.style.cssText = 'padding:2px 5px;font-size:10px;line-height:1;background:#ffffff;color:#475569;border:1px solid #cbd5e1;border-radius:5px;cursor:pointer;margin-left:2px;flex-shrink:0;';
      editBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openSheetLinkEditorModal(btn, key);
      });
      btn.insertAdjacentElement('afterend', editBtn);
    });
  }

  async function initCustomSheetLinks() {
    applyAndEnhanceSheetButtons();
    if (!sheetLinksSynced) {
      sheetLinksSynced = true;
      try {
        const res = await fetch(API_URL + '?v=' + Date.now(), { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json && json.success && json.persistedDb && json.data && json.data.__sheet_links__) {
            sheetLinksStore = { ...json.data.__sheet_links__ };
            try { localStorage.setItem(SHEET_LINKS_LS_KEY, JSON.stringify(sheetLinksStore)); } catch (e) {}
            applyAndEnhanceSheetButtons();
          }
        }
      } catch (e) {}
    }
  }

  window.UniversalChartTargets = {
    getStore: loadStore,
    saveStore,
    enhanceDataElements,
    refreshAll() {
      activeCharts.forEach(c => renderControlBar(c));
    }
  };
})();
