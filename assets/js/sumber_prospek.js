/**
 * Sumber Prospek Raw Data Viewer (Total DO 2026, 2025, 2024)
 * Displays raw Delivery Order transactions across 2026, 2025, and 2024
 * directly beneath the RS & FOA Sumber Prospek summary tables.
 */
(function () {
  'use strict';

  const PAGE_SIZE = 100;
  let allRows = [];
  let filteredRows = [];
  let currentPage = 1;
  let isLoaded = false;
  let isLoading = false;

  function esc(str) {
    if (str === null || str === undefined) return '-';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeRow2026(r) {
    return {
      year: String(r['Thn'] || r['Year'] || '2026').trim(),
      month: String(r['Month'] || '-').trim(),
      invDate: String(r['Invoice Date'] || '-').trim(),
      invNo: String(r['Invoice No.'] || r['SPK No.'] || '-').trim(),
      customer: String(r['Customer'] || '-').trim(),
      sumber: String(r['Sumber Prospek'] || r['SUMBE PROSPEK'] || '-').trim() || '-',
      model: String(r['Model1'] || r['Model2'] || '-').trim(),
      city: String(r['CITY'] || '-').trim(),
      district: String(r['Owner District'] || '-').trim(),
      sales: String(r['Sales Person'] || '-').trim(),
      spv: String(r['Supervisor'] || '-').trim(),
      mop: String(r['Method Of Payment'] || '-').trim()
    };
  }

  function normalizeRowHist(r) {
    return {
      year: String(r.year || '-').trim(),
      month: String(r.month || '-').trim(),
      invDate: String(r.inv_date || '-').trim(),
      invNo: String(r.inv_no || r.spk_no || '-').trim(),
      customer: String(r.customer || '-').trim(),
      sumber: String(r.sumber_prospek || r.source || '-').trim() || '-',
      model: String(r.model || '-').trim(),
      city: String(r.city || '-').trim(),
      district: String(r.district || '-').trim(),
      sales: String(r.sales_person || '-').trim(),
      spv: String(r.spv || '-').trim(),
      mop: String(r.mop || '-').trim()
    };
  }

  function populateSelect(id, values, defaultLabel) {
    const el = document.getElementById(id);
    if (!el) return;
    const prev = el.value || 'ALL';
    el.innerHTML = `<option value="ALL">${defaultLabel}</option>` +
      values.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
    if (prev !== 'ALL' && values.includes(prev)) el.value = prev;
  }

  function applyFilters() {
    const yearVal = (document.getElementById('sp-filter-year') || {}).value || 'ALL';
    const sumberVal = (document.getElementById('sp-filter-sumber') || {}).value || 'ALL';
    const spvVal = (document.getElementById('sp-filter-spv') || {}).value || 'ALL';
    const query = ((document.getElementById('sp-search-input') || {}).value || '').trim().toLowerCase();

    filteredRows = allRows.filter(r => {
      if (yearVal !== 'ALL' && r.year !== yearVal) return false;
      if (sumberVal !== 'ALL' && r.sumber !== sumberVal) return false;
      if (spvVal !== 'ALL' && r.spv !== spvVal) return false;
      if (query) {
        const hay = `${r.year} ${r.month} ${r.invNo} ${r.customer} ${r.sumber} ${r.model} ${r.city} ${r.district} ${r.sales} ${r.spv}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    currentPage = 1;
    renderTable();
  }

  function renderTable() {
    const tbody = document.getElementById('tbody-sumber-raw');
    const countEl = document.getElementById('sp-raw-count');
    const pageInfoEl = document.getElementById('sp-page-info');
    const prevBtn = document.getElementById('sp-btn-prev');
    const nextBtn = document.getElementById('sp-btn-next');
    if (!tbody) return;

    const total = filteredRows.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIdx = (currentPage - 1) * PAGE_SIZE;
    const endIdx = Math.min(startIdx + PAGE_SIZE, total);
    const slice = filteredRows.slice(startIdx, endIdx);

    if (countEl) {
      countEl.textContent = total === 0
        ? '0 transaksi ditemukan'
        : `Menampilkan ${startIdx + 1}–${endIdx} dari ${total.toLocaleString('id-ID')} transaksi DO`;
    }
    if (pageInfoEl) {
      pageInfoEl.textContent = `Halaman ${currentPage} / ${totalPages}`;
    }
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;

    if (slice.length === 0) {
      tbody.innerHTML = '<tr><td colspan="11" style="text-align:center; padding:28px; color:#64748b;">Tidak ada data transaksi DO yang sesuai filter.</td></tr>';
      return;
    }

    tbody.innerHTML = slice.map((r, i) => {
      const yrColor = r.year === '2026' ? '#1d4ed8; background:#eff6ff;' : (r.year === '2025' ? '#047857; background:#ecfdf5;' : '#6d28d9; background:#f5f3ff;');
      const sumberBadge = r.sumber !== '-'
        ? `<span style="display:inline-block; padding:2px 8px; border-radius:999px; font-size:11px; font-weight:700; background:#f1f5f9; color:#334155;">${esc(r.sumber)}</span>`
        : '<span style="color:#94a3b8;">-</span>';
      const mopStyle = r.mop.toUpperCase().includes('KREDIT')
        ? 'color:#1d4ed8; background:#eff6ff;'
        : 'color:#047857; background:#ecfdf5;';

      return `
        <tr>
          <td style="text-align:center; color:#64748b; font-size:12px;">${startIdx + i + 1}</td>
          <td style="text-align:center;"><span style="display:inline-block; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:800; ${yrColor}">${esc(r.year)}</span></td>
          <td style="font-size:12px; font-weight:600; color:#334155;">${esc(r.month)}</td>
          <td style="font-size:11.5px; color:#475569; white-space:nowrap;">${esc(r.invNo)}</td>
          <td style="font-weight:700; color:#0f172a; font-size:12.5px;">${esc(r.customer)}</td>
          <td>${sumberBadge}</td>
          <td style="font-weight:600; color:#1e293b; font-size:12px;">${esc(r.model)}</td>
          <td style="font-size:12px; color:#475569;">${esc(r.city)}${r.district && r.district !== '-' ? ' · ' + esc(r.district) : ''}</td>
          <td style="font-size:12px; color:#334155;">${esc(r.sales)}</td>
          <td style="font-size:12px; font-weight:600; color:#475569;">${esc(r.spv)}</td>
          <td style="text-align:center;"><span style="display:inline-block; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:700; ${mopStyle}">${esc(r.mop)}</span></td>
        </tr>
      `;
    }).join('');
  }

  function updateSummaryBadges() {
    const c26 = allRows.filter(r => r.year === '2026').length;
    const c25 = allRows.filter(r => r.year === '2025').length;
    const c24 = allRows.filter(r => r.year === '2024').length;
    const el26 = document.getElementById('sp-badge-2026');
    const el25 = document.getElementById('sp-badge-2025');
    const el24 = document.getElementById('sp-badge-2024');
    if (el26) el26.textContent = `${c26.toLocaleString('id-ID')} DO`;
    if (el25) el25.textContent = `${c25.toLocaleString('id-ID')} DO`;
    if (el24) el24.textContent = `${c24.toLocaleString('id-ID')} DO`;
  }

  async function loadSumberRawData() {
    if (isLoaded || isLoading) return;
    isLoading = true;
    const tbody = document.getElementById('tbody-sumber-raw');
    if (tbody) {
      tbody.innerHTML = '<tr><td colspan="11" style="text-align:center; padding:28px; color:#64748b;">Memuat raw data Total DO 2026, 2025, dan 2024...</td></tr>';
    }

    try {
      const [res26, resHist] = await Promise.all([
        fetch('data/sales_transactions.json').then(r => r.ok ? r.json() : []),
        fetch('data/sales_historical_2024_2025.json').then(r => r.ok ? r.json() : [])
      ]);

      const rows26 = Array.isArray(res26) ? res26.map(normalizeRow2026) : [];
      const rowsHist = Array.isArray(resHist) ? resHist.map(normalizeRowHist) : [];
      // Sort newest year first (2026 -> 2025 -> 2024)
      allRows = [...rows26, ...rowsHist].sort((a, b) => Number(b.year || 0) - Number(a.year || 0));

      const sumbers = [...new Set(allRows.map(r => r.sumber).filter(v => v && v !== '-'))].sort();
      const spvs = [...new Set(allRows.map(r => r.spv).filter(v => v && v !== '-'))].sort();
      populateSelect('sp-filter-sumber', sumbers, 'Semua Sumber Prospek');
      populateSelect('sp-filter-spv', spvs, 'Semua Supervisor');

      updateSummaryBadges();
      isLoaded = true;
      applyFilters();
    } catch (err) {
      console.error('Error loading Sumber Prospek raw data:', err);
      if (tbody) {
        tbody.innerHTML = '<tr><td colspan="11" style="text-align:center; padding:28px; color:#dc2626;">Gagal memuat raw data Total DO.</td></tr>';
      }
    } finally {
      isLoading = false;
    }
  }

  function bindEvents() {
    ['sp-filter-year', 'sp-filter-sumber', 'sp-filter-spv'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', applyFilters);
    });
    const searchEl = document.getElementById('sp-search-input');
    if (searchEl) searchEl.addEventListener('input', applyFilters);

    const prevBtn = document.getElementById('sp-btn-prev');
    const nextBtn = document.getElementById('sp-btn-next');
    if (prevBtn) prevBtn.addEventListener('click', () => {
      if (currentPage > 1) { currentPage--; renderTable(); }
    });
    if (nextBtn) nextBtn.addEventListener('click', () => {
      const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
      if (currentPage < totalPages) { currentPage++; renderTable(); }
    });

    // Load immediately when Sumber Prospek tab is clicked, or at startup
    const tabBtn = document.querySelector('.tab-nav-link[data-target="pane-sumber-prospek"]');
    if (tabBtn) {
      tabBtn.addEventListener('click', loadSumberRawData);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      bindEvents();
      loadSumberRawData();
    });
  } else {
    bindEvents();
    loadSumberRawData();
  }
})();

