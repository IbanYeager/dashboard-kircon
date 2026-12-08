/**
 * AR TIM RYAN (FERYANTO) MODULE
 * Tunas Toyota Kiaracondong #146
 * Source: Google Spreadsheet Master (Sheet: AR  shoowroom, GID: 1304926310)
 */

(function () {
  'use strict';

  let rawArData = null;
  let ryanRecords = [];
  let filteredRecords = [];
  let currentPage = 1;
  let pageSize = 25;
  let searchKeyword = '';
  let filterSales = 'all';
  let filterLeasing = 'all';

  function formatRp(num) {
    if (!num) return 'Rp 0';
    return 'Rp ' + Math.round(num).toLocaleString('id-ID');
  }

  async function loadArData(forceRefresh = false) {
    if (rawArData && !forceRefresh) return rawArData;

    try {
      const url = '/api/ar-data' + (forceRefresh ? '?t=' + Date.now() : '');
      const res = await fetch(url);
      if (res.ok) {
        rawArData = await res.json();
        return rawArData;
      }
    } catch (e) {
      console.warn('API /api/ar-data tidak tersedia, menggunakan fallback lokal:', e.message);
    }

    const pathsToTry = [
      'data/ar_data.json',
      './data/ar_data.json',
      '../data/ar_data.json',
      '/data/ar_data.json',
      'ryan/data/ar_data.json',
      '../ryan/data/ar_data.json'
    ];

    for (const p of pathsToTry) {
      try {
        const resLocal = await fetch(p + '?v=' + Date.now());
        if (resLocal.ok) {
          rawArData = await resLocal.json();
          return rawArData;
        }
      } catch (e2) { }
    }

    return null;
  }

  function getRyanArRecords() {
    if (!rawArData || !rawArData.showroom || !rawArData.showroom.records) return [];
    return rawArData.showroom.records.filter(r => {
      if (r.sales_person && typeof window.isSalesInRyanTeam === 'function') {
        return window.isSalesInRyanTeam(r.sales_person);
      }
      const spv = (r.spv || '').toUpperCase();
      return spv === 'FERYANTO' || spv.includes('RYAN');
    });
  }

  function renderRyanKpis(recs) {
    const totalCount = recs.length;
    const totalInv = recs.reduce((s, r) => s + (r.inv_amount || 0), 0);
    const totalLeasingBal = recs.reduce((s, r) => s + (r.leasing_balance || 0), 0);
    const totalBal = recs.reduce((s, r) => s + (r.balance || 0), 0);

    const elCount = document.getElementById('ar-ryan-kpi-count');
    const elInv = document.getElementById('ar-ryan-kpi-inv');
    const elLeasingBal = document.getElementById('ar-ryan-kpi-leasing-bal');
    const elBal = document.getElementById('ar-ryan-kpi-bal');

    if (elCount) elCount.textContent = totalCount + ' Unit';
    if (elInv) elInv.textContent = formatRp(totalInv);
    if (elLeasingBal) elLeasingBal.textContent = formatRp(totalLeasingBal);
    if (elBal) elBal.textContent = formatRp(totalBal);
  }

  function populateFilters(recs) {
    const elSales = document.getElementById('ar-ryan-filter-sales');
    const elLeasing = document.getElementById('ar-ryan-filter-leasing');

    if (elSales && elSales.options.length <= 1) {
      const salesSet = new Set();
      recs.forEach(r => { if (r.sales_person) salesSet.add(r.sales_person.trim()); });
      salesSet.forEach(s => {
        const opt = document.createElement('option');
        opt.value = s;
        opt.textContent = s;
        elSales.appendChild(opt);
      });
    }

    if (elLeasing && elLeasing.options.length <= 1) {
      const leasingSet = new Set();
      recs.forEach(r => { if (r.leasing) leasingSet.add(r.leasing.trim()); });
      leasingSet.forEach(l => {
        const opt = document.createElement('option');
        opt.value = l;
        opt.textContent = l;
        elLeasing.appendChild(opt);
      });
    }
  }

  function applyFilters() {
    filteredRecords = ryanRecords.filter(r => {
      if (filterSales !== 'all' && (r.sales_person || '').trim() !== filterSales) return false;
      if (filterLeasing !== 'all' && (r.leasing || '').trim() !== filterLeasing) return false;
      if (searchKeyword) {
        const q = searchKeyword.toLowerCase();
        const m = (r.inv_no || '').toLowerCase().includes(q) ||
          (r.customer || '').toLowerCase().includes(q) ||
          (r.sales_person || '').toLowerCase().includes(q) ||
          (r.do_no || '').toLowerCase().includes(q) ||
          (r.leasing || '').toLowerCase().includes(q) ||
          (r.keterangan || '').toLowerCase().includes(q);
        if (!m) return false;
      }
      return true;
    });

    renderRyanKpis(filteredRecords);
    renderTable();
    renderPagination();
  }

  function renderTable() {
    const tbody = document.getElementById('ar-ryan-table-tbody');
    if (!tbody) return;

    if (filteredRecords.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="11" style="text-align: center; padding: 40px; color: #64748b; font-size: 13px;">
            <i class="fa-solid fa-folder-open" style="font-size: 32px; color: #cbd5e1; margin-bottom: 10px; display: block;"></i>
            Tidak ada data piutang (AR) yang sesuai dengan filter.
          </td>
        </tr>
      `;
      return;
    }

    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = pageSize === 'all' ? filteredRecords.length : Math.min(startIdx + pageSize, filteredRecords.length);
    const pageRecords = pageSize === 'all' ? filteredRecords : filteredRecords.slice(startIdx, endIdx);

    let html = '';
    pageRecords.forEach((r, idx) => {
      const rowNum = startIdx + idx + 1;
      const isOverdue = r.keterangan && r.keterangan.toUpperCase().includes('TAGIH');
      const isBlmDelivery = r.keterangan && r.keterangan.toUpperCase().includes('DELIVERY');

      let ketBadge = `<span style="background: #f1f5f9; color: #475569; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 600;">${r.keterangan || '-'}</span>`;
      if (isOverdue) {
        ketBadge = `<span style="background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 700;"><i class="fa-solid fa-calendar-check" style="margin-right: 4px;"></i>${r.keterangan}</span>`;
      } else if (isBlmDelivery) {
        ketBadge = `<span style="background: #fef3c7; color: #b45309; border: 1px solid #fde68a; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 700;"><i class="fa-solid fa-truck-ramp-box" style="margin-right: 4px;"></i>${r.keterangan}</span>`;
      }

      html += `
        <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background=''">
          <td style="padding: 11px 14px; text-align: center; color: #64748b; font-weight: 600; font-size: 12px;">${rowNum}</td>
          <td style="padding: 11px 14px; font-weight: 700; color: #1e40af; font-size: 12px; font-family: monospace;">${r.inv_no}</td>
          <td style="padding: 11px 14px; color: #334155; font-size: 12px; white-space: nowrap;">${r.trans_date || '-'}</td>
          <td style="padding: 11px 14px; color: #dc2626; font-weight: 600; font-size: 12px; white-space: nowrap;">${r.due_date || '-'}</td>
          <td style="padding: 11px 14px; color: #475569; font-size: 12px; font-family: monospace;">${r.do_no || '-'}</td>
          <td style="padding: 11px 14px; font-weight: 700; color: #0f172a; font-size: 12.5px;">${r.customer}</td>
          <td style="padding: 11px 14px; color: #1e293b; font-weight: 600; font-size: 12px;">
            <span style="display: inline-block; background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 2px 7px; border-radius: 5px;">${r.sales_person}</span>
          </td>
          <td style="padding: 11px 14px; color: #0369a1; font-weight: 600; font-size: 12px;">${r.leasing}</td>
          <td style="padding: 11px 14px; text-align: right; font-weight: 700; color: #0f172a; font-size: 12px;">${formatRp(r.inv_amount)}</td>
          <td style="padding: 11px 14px; text-align: right; font-weight: 800; color: #2563eb; font-size: 12.5px;">${formatRp(r.leasing_balance)}</td>
          <td style="padding: 11px 14px;">${ketBadge}</td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
  }

  function renderPagination() {
    const elInfo = document.getElementById('ar-ryan-pagination-info');
    const elPrev = document.getElementById('ar-ryan-btn-prev');
    const elNext = document.getElementById('ar-ryan-btn-next');

    const total = filteredRecords.length;
    const totalPages = pageSize === 'all' ? 1 : Math.max(1, Math.ceil(total / pageSize));

    if (elInfo) {
      const start = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
      const end = pageSize === 'all' ? total : Math.min(start + pageSize - 1, total);
      elInfo.textContent = `Menampilkan ${start} - ${end} dari total ${total} data piutang`;
    }

    if (elPrev) elPrev.disabled = currentPage <= 1;
    if (elNext) elNext.disabled = currentPage >= totalPages;
  }

  function exportCsv() {
    if (filteredRecords.length === 0) {
      alert('Tidak ada data AR untuk diexport!');
      return;
    }

    let csv = 'No,No Invoice,Tgl Transaksi,Jatuh Tempo,No DO,Customer,Sales Person,Supervisor,Leasing,Nilai Invoice,Sisa Piutang Leasing,Balance,Keterangan\n';
    filteredRecords.forEach((r, idx) => {
      const row = [
        idx + 1,
        `"${r.inv_no}"`,
        `"${r.trans_date}"`,
        `"${r.due_date}"`,
        `"${r.do_no}"`,
        `"${r.customer.replace(/"/g, '""')}"`,
        `"${r.sales_person.replace(/"/g, '""')}"`,
        `"FERYANTO"`,
        `"${r.leasing.replace(/"/g, '""')}"`,
        r.inv_amount,
        r.leasing_balance,
        r.balance,
        `"${(r.keterangan || '').replace(/"/g, '""')}"`
      ];
      csv += row.join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AR_Showroom_Tim_Ryan_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  async function initRyanArModule(forceRefresh = false) {
    await loadArData(forceRefresh);
    ryanRecords = getRyanArRecords();
    filteredRecords = [...ryanRecords];

    populateFilters(ryanRecords);
    renderRyanKpis(ryanRecords);
    renderTable();
    renderPagination();

    // Attach listeners
    const elSearch = document.getElementById('ar-ryan-filter-search');
    if (elSearch && !elSearch._hasArListener) {
      elSearch._hasArListener = true;
      elSearch.addEventListener('input', (e) => {
        searchKeyword = e.target.value.trim();
        currentPage = 1;
        applyFilters();
      });
    }

    const elSales = document.getElementById('ar-ryan-filter-sales');
    if (elSales && !elSales._hasArListener) {
      elSales._hasArListener = true;
      elSales.addEventListener('change', (e) => {
        filterSales = e.target.value;
        currentPage = 1;
        applyFilters();
      });
    }

    const elLeasing = document.getElementById('ar-ryan-filter-leasing');
    if (elLeasing && !elLeasing._hasArListener) {
      elLeasing._hasArListener = true;
      elLeasing.addEventListener('change', (e) => {
        filterLeasing = e.target.value;
        currentPage = 1;
        applyFilters();
      });
    }

    const elPageSize = document.getElementById('ar-ryan-page-size');
    if (elPageSize && !elPageSize._hasArListener) {
      elPageSize._hasArListener = true;
      elPageSize.addEventListener('change', (e) => {
        pageSize = e.target.value === 'all' ? 'all' : parseInt(e.target.value, 10);
        currentPage = 1;
        renderTable();
        renderPagination();
      });
    }

    const elPrev = document.getElementById('ar-ryan-btn-prev');
    if (elPrev && !elPrev._hasArListener) {
      elPrev._hasArListener = true;
      elPrev.addEventListener('click', () => {
        if (currentPage > 1) {
          currentPage--;
          renderTable();
          renderPagination();
        }
      });
    }

    const elNext = document.getElementById('ar-ryan-btn-next');
    if (elNext && !elNext._hasArListener) {
      elNext._hasArListener = true;
      elNext.addEventListener('click', () => {
        const total = filteredRecords.length;
        const totalPages = pageSize === 'all' ? 1 : Math.ceil(total / pageSize);
        if (currentPage < totalPages) {
          currentPage++;
          renderTable();
          renderPagination();
        }
      });
    }

    const elBtnReset = document.getElementById('ar-ryan-btn-reset');
    if (elBtnReset && !elBtnReset._hasArListener) {
      elBtnReset._hasArListener = true;
      elBtnReset.addEventListener('click', () => {
        searchKeyword = '';
        filterSales = 'all';
        filterLeasing = 'all';
        currentPage = 1;
        if (elSearch) elSearch.value = '';
        if (elSales) elSales.value = 'all';
        if (elLeasing) elLeasing.value = 'all';
        applyFilters();
      });
    }

    const elBtnExport = document.getElementById('ar-ryan-btn-export');
    if (elBtnExport && !elBtnExport._hasArListener) {
      elBtnExport._hasArListener = true;
      elBtnExport.addEventListener('click', exportCsv);
    }

    const elBtnSync = document.getElementById('ar-ryan-btn-sync');
    if (elBtnSync && !elBtnSync._hasArListener) {
      elBtnSync._hasArListener = true;
      elBtnSync.addEventListener('click', async () => {
        elBtnSync.disabled = true;
        elBtnSync.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyinkronkan...';
        await initRyanArModule(true);
        elBtnSync.innerHTML = '<i class="fa-solid fa-check"></i> Tersinkron!';
        setTimeout(() => {
          elBtnSync.disabled = false;
          elBtnSync.innerHTML = '<i class="fa-solid fa-rotate"></i> Sinkronkan AR';
        }, 1500);
      });
    }
  }

  window.initRyanArModule = initRyanArModule;

  // Auto initialize on load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initRyanArModule(false));
  } else {
    initRyanArModule(false);
  }
})();
