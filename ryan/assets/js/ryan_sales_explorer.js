/**
 * ryan_sales_explorer.js - Delivery (DO) Explorer Multi-Year for Tim Ryan
 * Tunas Toyota Kiara Condong (#146)
 */

window.RyanSalesExplorer = (function () {
  'use strict';

  const filters = {
    search: '',
    year: 'all',
    mop: 'all',
    model: 'all'
  };

  let currentPage = 1;
  let pageSize = 25;
  let isEventsInit = false;

  function render() {
    populateModelDropdown();
    renderTable();

    if (!isEventsInit) {
      initEvents();
      isEventsInit = true;
    }
  }

  function populateModelDropdown() {
    const sel = document.getElementById('filterDoModel');
    if (!sel || sel.children.length > 1) return;

    const txs = RyanApp.state.salesData ? RyanApp.state.salesData.records || [] : [];
    const models = new Set();
    txs.forEach(t => {
      const m = (t.model || t.model_kendaraan || '').toUpperCase().trim();
      if (m) models.add(m);
    });

    Array.from(models).sort().forEach(m => {
      const opt = document.createElement('option');
      opt.value = m;
      opt.textContent = m;
      sel.appendChild(opt);
    });
  }

  function getFilteredItems() {
    const data = RyanApp.state.salesData;
    if (!data || !data.records) return [];

    let txs = data.records;

    // Follow topbar year filter if not overridden
    if (filters.year !== 'all') {
      const y = parseInt(filters.year);
      txs = txs.filter(t => t.year === y);
    } else if (RyanApp.state.activeYear !== 'all') {
      const y = parseInt(RyanApp.state.activeYear);
      txs = txs.filter(t => t.year === y);
    }

    return txs.filter(t => {
      if (filters.mop !== 'all') {
        const mop = (t.method_of_payment || t.mop || '').toUpperCase();
        if (filters.mop === 'CASH' && !mop.includes('CASH') && !mop.includes('TUNAI')) return false;
        if (filters.mop === 'CREDIT' && (mop.includes('CASH') || mop.includes('TUNAI'))) return false;
      }

      if (filters.model !== 'all') {
        const m = (t.model || t.model_kendaraan || '').toUpperCase().trim();
        if (m !== filters.model) return false;
      }

      if (filters.search) {
        const q = filters.search.toLowerCase();
        const hay = `${t.customer || t.nama_stnk || ''} ${t.sales_person || t.salesPerson || ''} ${t.model || ''} ${t.invoice_no || ''} ${t.chasis || t.vin || ''} ${t.leasing || ''} ${t.city || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }

  function renderTable() {
    const tbody = document.getElementById('doTableBody');
    const infoCount = document.getElementById('doTableCountInfo');
    const prevBtn = document.getElementById('doPagePrev');
    const nextBtn = document.getElementById('doPageNext');
    const pageNumEl = document.getElementById('doPageCurrent');
    if (!tbody) return;

    const items = getFilteredItems();
    const total = items.length;
    const maxPage = Math.max(1, Math.ceil(total / pageSize));
    if (currentPage > maxPage) currentPage = maxPage;

    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, total);
    const pageItems = items.slice(startIdx, endIdx);

    if (infoCount) {
      infoCount.textContent = `Menampilkan ${startIdx + 1} – ${endIdx} dari ${total} transaksi DO Tim Ryan`;
    }

    if (pageNumEl) pageNumEl.textContent = `Halaman ${currentPage} / ${maxPage}`;
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= maxPage;

    if (pageItems.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:30px; color:#64748b;">Tidak ada data delivery yang sesuai filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = pageItems.map((t, idx) => {
      const mop = (t.method_of_payment || t.mop || '').toUpperCase();
      const isCash = mop.includes('CASH') || mop.includes('TUNAI');
      const mopBadge = isCash
        ? `<span style="background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:2px 7px; border-radius:4px; font-weight:800; font-size:10.5px;">CASH</span>`
        : `<span style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; padding:2px 7px; border-radius:4px; font-weight:800; font-size:10.5px;">${RyanApp.escapeHtml(t.leasing || 'KREDIT')}</span>`;

      return `
        <tr style="border-bottom:1px solid #f1f5f9; background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
          <td style="text-align:center; color:#94a3b8; font-weight:700; font-size:11px;">${startIdx + idx + 1}</td>
          <td>
            <div style="font-weight:700; color:#0f172a; font-size:12px;">${t.delivery_date || t.invoice_date || '-'}</div>
            <div style="font-size:10.5px; color:#64748b;">Thn ${t.year || '-'} &bull; ${t.month_name || ''}</div>
          </td>
          <td>
            <div style="font-weight:800; color:#0f172a; font-size:12px;">${RyanApp.escapeHtml(t.customer || t.nama_stnk || '-')}</div>
            <div style="font-size:10.5px; color:#64748b;">Inv: ${RyanApp.escapeHtml(t.invoice_no || '-')}</div>
          </td>
          <td>
            <div style="font-weight:800; color:#0f172a; font-size:12px;">${RyanApp.escapeHtml(t.model || '-')}</div>
            <div style="font-size:10.5px; color:#64748b; max-width:200px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${RyanApp.escapeHtml(t.tipe_kendaraan || '-')}</div>
          </td>
          <td>
            <span style="font-weight:700; color:#1e40af; background:#eff6ff; border:1px solid #bfdbfe; padding:2px 7px; border-radius:5px; font-size:11px;">
              ${RyanApp.escapeHtml(t.sales_person || t.salesPerson || '-')}
            </span>
          </td>
          <td style="text-align:right; font-weight:800; color:#15803d; font-size:12px;">
            ${RyanApp.formatRupiah(t.harga_otr || t.otr || t.hargaTotalAR)}
          </td>
          <td style="text-align:center;">${mopBadge}</td>
          <td style="font-size:11px; color:#475569;">${RyanApp.escapeHtml(t.city || t.owner_city || 'Bandung')}</td>
        </tr>
      `;
    }).join('');
  }

  function initEvents() {
    const search = document.getElementById('searchDo');
    const selMop = document.getElementById('filterDoMop');
    const selModel = document.getElementById('filterDoModel');
    const prevBtn = document.getElementById('doPagePrev');
    const nextBtn = document.getElementById('doPageNext');
    const btnExport = document.getElementById('btnExportDoCsv');

    if (search) {
      search.addEventListener('input', (e) => {
        filters.search = e.target.value.trim();
        currentPage = 1;
        renderTable();
      });
    }

    if (selMop) {
      selMop.addEventListener('change', (e) => {
        filters.mop = e.target.value;
        currentPage = 1;
        renderTable();
      });
    }

    if (selModel) {
      selModel.addEventListener('change', (e) => {
        filters.model = e.target.value;
        currentPage = 1;
        renderTable();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentPage > 1) { currentPage--; renderTable(); }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        currentPage++; renderTable();
      });
    }

    if (btnExport) {
      btnExport.addEventListener('click', () => {
        exportCsv();
      });
    }
  }

  function exportCsv() {
    const items = getFilteredItems();
    if (items.length === 0) return alert('Tidak ada data!');

    const headers = ['No', 'Invoice No', 'Delivery Date', 'Tahun', 'Bulan', 'Customer', 'Model', 'Tipe Kendaraan', 'Sales Person', 'Supervisor', 'Harga OTR', 'MOP', 'Leasing', 'Kota'];
    const rows = items.map((t, idx) => [
      idx + 1,
      `"${t.invoice_no || ''}"`,
      `"${t.delivery_date || t.invoice_date || ''}"`,
      `"${t.year || ''}"`,
      `"${t.month_name || ''}"`,
      `"${(t.customer || '').replace(/"/g, '""')}"`,
      `"${(t.model || '').replace(/"/g, '""')}"`,
      `"${(t.tipe_kendaraan || '').replace(/"/g, '""')}"`,
      `"${(t.sales_person || '').replace(/"/g, '""')}"`,
      '"Feryanto (Pak Ryan)"',
      t.harga_otr || t.otr || 0,
      `"${t.method_of_payment || ''}"`,
      `"${t.leasing || ''}"`,
      `"${t.city || ''}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Data_DO_Tim_Ryan_${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return { render };
})();
