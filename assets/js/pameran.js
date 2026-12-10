/**
 * pameran.js - Menu Pameran (Sumber Prospek: PAMERAN dari Total DO 2026)
 * Merender 2 Grafik Kerucut 3D (Semua Wilayah & Fokus 8 Kecamatan FOA)
 * serta KPI & Tabel Rincian DO Pameran.
 */
(function () {
  'use strict';

  let pameranData = null;
  let activeAreaFilter = 'all'; // 'all' | '8kec'
  let activeSpvFilter = 'all';  // 'all' | 'FERYANTO' | 'ALVIN' | 'RIVA'
  let searchQuery = '';

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function loadPameranData(forceRefresh = false) {
    const syncIcon = document.getElementById('pameran-sync-icon');
    if (syncIcon && forceRefresh) syncIcon.style.animation = 'spin 1s linear infinite';

    let loaded = null;
    try {
      const url = '/api/pameran-data' + (forceRefresh ? '?refresh=1&t=' + Date.now() : '');
      const res = await fetch(url);
      if (res.ok) loaded = await res.json();
    } catch (e) {
      console.warn('[Pameran] /api/pameran-data unavailable, trying fallback JSON:', e.message);
    }

    if (!loaded || !Array.isArray(loaded.records)) {
      try {
        const resLocal = await fetch('data/pameran_data.json?v=' + Date.now());
        if (resLocal.ok) loaded = await resLocal.json();
      } catch (e2) {
        console.error('[Pameran] Failed to load fallback pameran_data.json:', e2);
      }
    }

    if (syncIcon) syncIcon.style.animation = '';

    if (loaded && Array.isArray(loaded.records)) {
      pameranData = loaded;
      renderAll();
    }
  }

  function getFilteredRecords() {
    if (!pameranData || !Array.isArray(pameranData.records)) return [];
    const globalSpv = document.getElementById('filter-spv')?.value || 'all';
    const effSpv = activeSpvFilter !== 'all' ? activeSpvFilter : (globalSpv !== 'all' ? globalSpv.toUpperCase() : 'all');

    return pameranData.records.filter(r => {
      if (activeAreaFilter === '8kec' && !r.is8Kec) return false;
      if (effSpv !== 'all') {
        const s = (r.spv || '').toUpperCase();
        if (effSpv === 'FERYANTO' && !s.includes('FERYANTO') && !s.includes('RYAN')) return false;
        if (effSpv === 'ALVIN' && !s.includes('ALVIN')) return false;
        if (effSpv === 'RIVA' && !s.includes('RIVA')) return false;
      }
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const hay = `${r.customer} ${r.district} ${r.city} ${r.model} ${r.sales} ${r.spv} ${r.spkNo}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderFunnels(allRecs) {
    const mount = document.getElementById('pameran-funnel-mount');
    if (!mount) return;

    const kec8Recs = allRecs.filter(r => r.is8Kec);

    const calcStats = (recs) => {
      const total = recs.reduce((s, r) => s + (r.qty || 1), 0);
      const kredit = recs.filter(r => r.mop === 'KREDIT').reduce((s, r) => s + (r.qty || 1), 0);
      const pma = recs.filter(r => r.pma === 'PMA').reduce((s, r) => s + (r.qty || 1), 0);
      const kreditPct = total > 0 ? Math.round((kredit / total) * 100) + '%' : '0%';
      const pmaPct = total > 0 ? Math.round((pma / total) * 100) + '%' : '0%';
      return { total, kredit, pma, kreditPct, pmaPct };
    };

    const allS = calcStats(allRecs);
    const kec8S = calcStats(kec8Recs);
    const kec8ShareOfAll = allS.total > 0 ? Math.round((kec8S.total / allS.total) * 100) + '%' : '0%';

    const groups = [
      {
        key: 'ALL',
        label: 'SEMUA WILAYAH',
        desc: 'Gabungan Seluruh Wilayah (Total DO 2026)',
        theme: 'blue',
        stages: [
          { name: 'Total DO Pameran', value: allS.total, convNext: allS.pmaPct + ' PMA' },
          { name: 'Wilayah PMA', value: allS.pma, convNext: kec8ShareOfAll + ' FOA' },
          { name: '8 Kec FOA', value: kec8S.total, convNext: null }
        ]
      },
      {
        key: 'HIGH',
        label: 'FOKUS 8 KECAMATAN',
        desc: 'Priority 1 & 2 Territory (8 Kec FOA)',
        theme: 'green',
        stages: [
          { name: 'DO Pameran 8 Kec', value: kec8S.total, convNext: kec8S.kreditPct },
          { name: 'Pembelian Kredit', value: kec8S.kredit, convNext: null },
          { name: 'Pembelian Cash', value: Math.max(0, kec8S.total - kec8S.kredit), convNext: null }
        ]
      }
    ];

    const buildSvg = window.Salesforce360 && window.Salesforce360.build3DFunnelSvg;
    const funnelsHtml = groups.map(grp => `
      <div style="display: flex; flex-direction: column; align-items: center; padding: 14px 12px; border-radius: 10px; background: rgba(255,255,255,0.62); border: 1px solid rgba(203,213,225,0.6);">
        ${buildSvg ? buildSvg(grp.stages, grp.theme, grp.label) : `<div style="font-weight:800;">${grp.label}: ${grp.stages[0].value}</div>`}
        <div style="margin-top: 8px; text-align: center;">
          <span style="font-size: 11px; font-weight: 800; padding: 3px 11px; border-radius: 12px; ${grp.key === 'HIGH' ? 'background: #dcfce7; color: #166534; border: 1px solid #86efac;' : 'background: #dbeafe; color: #1e40af; border: 1px solid #93c5fd;'}">
            ${grp.desc}
          </span>
        </div>
      </div>
    `).join('');

    mount.innerHTML = `
      <div style="position: relative; background: #fefce8; border: 2px solid #94a3b8; border-radius: 14px; padding: 26px 18px 18px; box-shadow: 0 2px 10px rgba(15,23,42,0.04);">
        <div style="position: absolute; top: -14px; left: 50%; transform: translateX(-50%); background: #0f172a; color: #ffffff; padding: 4px 26px; border-radius: 6px; font-size: 13px; font-weight: 900; font-style: italic; letter-spacing: 0.8px; white-space: nowrap; box-shadow: 0 3px 8px rgba(0,0,0,0.2);">
          RESULT PAMERAN (TOTAL DO 2026)
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 14px;">
          <div style="font-size: 11.5px; color: #475569; font-weight: 700;">
            <i class="fa-solid fa-store" style="color: #2563eb; margin-right: 4px;"></i>
            Sumber Prospek <strong>PAMERAN</strong> (Total DO 2026):
            <strong>Semua Wilayah (${allS.total} DO &bull; ${allS.pma} PMA)</strong> &bull;
            <strong>Fokus 8 Kecamatan (${kec8S.total} DO &bull; ${kec8S.kredit} Kredit)</strong>
          </div>
          <a href="https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit?gid=0#gid=0" target="_blank" rel="noopener noreferrer"
            style="font-size: 11px; font-weight: 800; color: #1d4ed8; background: #ffffff; border: 1px solid #bfdbfe; padding: 3px 10px; border-radius: 16px; text-decoration: none; display: inline-flex; align-items: center; gap: 5px;">
            <i class="fa-solid fa-arrow-up-right-from-square"></i> Total DO 2026
          </a>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; max-width: 820px; margin: 0 auto; align-items: stretch;">
          ${funnelsHtml}
        </div>
      </div>
    `;
  }

  function renderKpis(allRecs) {
    const totalDo = allRecs.reduce((s, r) => s + (r.qty || 1), 0);
    const kec8Recs = allRecs.filter(r => r.is8Kec);
    const total8Kec = kec8Recs.reduce((s, r) => s + (r.qty || 1), 0);
    const pct8Kec = totalDo > 0 ? ((total8Kec / totalDo) * 100).toFixed(1) + '%' : '0.0%';

    const distCounts = {};
    const salesCounts = {};
    allRecs.forEach(r => {
      const d = (r.district || 'Lainnya').replace(/^KEC\.?\s*/i, '').trim() || 'Lainnya';
      distCounts[d] = (distCounts[d] || 0) + (r.qty || 1);
      const sp = r.sales || 'Lainnya';
      salesCounts[sp] = (salesCounts[sp] || 0) + (r.qty || 1);
    });
    const topDist = Object.entries(distCounts).sort((a, b) => b[1] - a[1])[0] || ['-', 0];
    const topSales = Object.entries(salesCounts).sort((a, b) => b[1] - a[1])[0] || ['-', 0];

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('pameran-kpi-total', totalDo.toLocaleString('id-ID'));
    setTxt('pameran-kpi-8kec', total8Kec.toLocaleString('id-ID'));
    setTxt('pameran-kpi-8kec-pct', pct8Kec);
    setTxt('pameran-kpi-top-dist', topDist[0]);
    setTxt('pameran-kpi-top-dist-sub', `${topDist[1]} Unit DO Pameran`);
    setTxt('pameran-kpi-top-sales', topSales[0]);
    setTxt('pameran-kpi-top-sales-sub', `${topSales[1]} Unit DO Pameran`);
    setTxt('pameran-sync-status-badge', `Terkoneksi Total DO 2026 (${totalDo} DO • ${total8Kec} di 8 Kec)`);
  }

  function renderTable(filtered) {
    const tbody = document.getElementById('pameran-tbody');
    const countEl = document.getElementById('pameran-table-count');
    if (countEl) countEl.textContent = `Menampilkan ${filtered.length} transaksi DO Pameran`;
    if (!tbody) return;

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748b;">Tidak ada data DO Pameran yang cocok dengan filter.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map((r, idx) => `
      <tr>
        <td style="text-align:center;font-weight:700;">${idx + 1}</td>
        <td><span class="tag-badge blue">${escapeHtml(r.month || '-')}</span></td>
        <td style="font-weight:700;color:#0f172a;">${escapeHtml(r.customer || '-')}</td>
        <td>
          <span style="font-weight:700;">${escapeHtml(r.district || '-')}</span>
          ${r.is8Kec ? '<span class="tag-badge green" style="font-size:9.5px;margin-left:4px;">8 Kec FOA</span>' : ''}
        </td>
        <td style="font-weight:700;color:#1d4ed8;">${escapeHtml(r.model || '-')}</td>
        <td>${escapeHtml(r.sales || '-')}</td>
        <td>${escapeHtml(r.spv || '-')}</td>
        <td><span class="tag-badge ${r.mop === 'KREDIT' ? 'blue' : 'green'}">${escapeHtml(r.mop || '-')}</span></td>
      </tr>
    `).join('');
  }

  function renderAll() {
    if (!pameranData || !Array.isArray(pameranData.records)) return;
    const allRecs = pameranData.records;
    renderKpis(allRecs);
    renderFunnels(allRecs);
    renderTable(getFilteredRecords());
  }

  function bindEvents() {
    const areaSel = document.getElementById('pameran-filter-area');
    if (areaSel && !areaSel.dataset.bound) {
      areaSel.dataset.bound = '1';
      areaSel.addEventListener('change', (e) => {
        activeAreaFilter = e.target.value || 'all';
        renderTable(getFilteredRecords());
      });
    }

    const spvSel = document.getElementById('pameran-filter-spv');
    if (spvSel && !spvSel.dataset.bound) {
      spvSel.dataset.bound = '1';
      spvSel.addEventListener('change', (e) => {
        activeSpvFilter = e.target.value || 'all';
        renderTable(getFilteredRecords());
      });
    }

    const searchEl = document.getElementById('pameran-search-input');
    if (searchEl && !searchEl.dataset.bound) {
      searchEl.dataset.bound = '1';
      searchEl.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim();
        renderTable(getFilteredRecords());
      });
    }

    const syncBtn = document.getElementById('btn-sync-pameran');
    if (syncBtn && !syncBtn.dataset.bound) {
      syncBtn.dataset.bound = '1';
      syncBtn.addEventListener('click', () => loadPameranData(true));
    }

    const tabBtn = document.querySelector('[data-target="pane-pameran"]');
    if (tabBtn && !tabBtn.dataset.pameranBound) {
      tabBtn.dataset.pameranBound = '1';
      tabBtn.addEventListener('click', () => {
        if (!pameranData) loadPameranData(false);
        else renderAll();
      });
    }
  }

  function init() {
    bindEvents();
    loadPameranData(false);
  }

  window.PameranModule = { init, reload: () => loadPameranData(true) };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

