/**
 * ryan_sbi.js - Service Berkala Intake (SBI) & Aftersales Retention Module for SPV Ryan
 * Tunas Toyota Kiara Condong (#146)
 * Complete integration with Aftersales & Bengkel Database
 */

window.RyanSbi = (function () {
  'use strict';

  let charts = {
    milestones: null,
    salesRanking: null,
    potencyDonut: null
  };

  const tableFilters = {
    search: '',
    year: 'all',
    cai: 'all',
    potency: 'all',
    sales: 'all'
  };

  let currentPage = 1;
  let pageSize = 25;
  let isEventsInitialized = false;

  function render() {
    const sbiData = RyanApp.state.sbiData;
    if (!sbiData || !sbiData.records) return;

    renderKpis(sbiData);
    renderCharts(sbiData);
    populateSalesDropdown(sbiData);
    renderTable();

    if (!isEventsInitialized) {
      initTableEvents();
      isEventsInitialized = true;
    }
  }

  function renderKpis(sbiData) {
    const records = getActiveRecords(sbiData);
    const total = records.length;
    let cai = 0, datang = 0, followUp = 0, lost = 0;

    records.forEach(r => {
      if (r.cai === 'CAI') cai++;
      const pot = (r.potency_sales || '').toUpperCase();
      if (pot.includes('DATANG')) datang++;
      else if (pot.includes('FOLLOW')) followUp++;
      else if (pot.includes('LOST')) lost++;
    });

    const caiRate = total > 0 ? ((cai / total) * 100).toFixed(1) : '0.0';
    const datangRate = total > 0 ? ((datang / total) * 100).toFixed(1) : '0.0';

    const setT = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setT('sbiKpiTotal', `${total} Unit`);
    setT('sbiKpiCai', `${cai} Unit (${caiRate}%)`);
    setT('sbiKpiDatang', `${datang} Unit (${datangRate}%)`);
    setT('sbiKpiFollowUp', `${followUp} Unit`);
    setT('sbiKpiLost', `${lost} Unit`);
  }

  function getActiveRecords(sbiData) {
    const activeYear = RyanApp.state.activeYear;
    if (activeYear === 'all') return sbiData.records;
    return sbiData.records.filter(r => String(r.year) === activeYear);
  }

  function renderCharts(sbiData) {
    const records = getActiveRecords(sbiData);
    renderMilestonesChart(records);
    renderSalesRankingChart(records);
    renderPotencyDonut(records);
  }

  function renderMilestonesChart(records) {
    const el = document.getElementById('chartSbiMilestones');
    if (!el || typeof ApexCharts === 'undefined') return;

    if (charts.milestones) {
      try { charts.milestones.destroy(); } catch (e) {}
    }
    el.innerHTML = '';

    const counts = { '10.000 KM': 0, '20.000 KM': 0, '30.000 KM': 0, '40.000 KM': 0, '50.000 KM': 0 };
    records.forEach(r => {
      if (r.cai_10k && r.cai_10k !== 'NOT CAI' && r.cai_10k !== '-') counts['10.000 KM']++;
      if (r.cai_20k && r.cai_20k !== 'NOT CAI' && r.cai_20k !== '-') counts['20.000 KM']++;
      if (r.cai_30k && r.cai_30k !== 'NOT CAI' && r.cai_30k !== '-') counts['30.000 KM']++;
      if (r.cai_40k && r.cai_40k !== 'NOT CAI' && r.cai_40k !== '-') counts['40.000 KM']++;
      if (r.cai_50k && r.cai_50k !== 'NOT CAI' && r.cai_50k !== '-') counts['50.000 KM']++;
    });

    const categories = Object.keys(counts);
    const seriesData = Object.values(counts);

    const options = {
      series: [{ name: 'Unit Sudah Servis', data: seriesData }],
      chart: { type: 'bar', height: 260, toolbar: { show: false }, fontFamily: 'Inter, sans-serif' },
      colors: ['#10b981'],
      plotOptions: {
        bar: {
          borderRadius: 6,
          columnWidth: '45%',
          dataLabels: { position: 'top' }
        }
      },
      dataLabels: {
        enabled: true,
        formatter: (val) => `${val} Unit`,
        offsetY: -20,
        style: { fontSize: '11px', fontWeight: 700, colors: ['#334155'] }
      },
      xaxis: {
        categories: categories,
        labels: { style: { colors: '#64748b', fontSize: '11px', fontWeight: 600 } }
      },
      yaxis: {
        title: { text: 'Volume Kendaraan Servis', style: { color: '#94a3b8', fontSize: '11px' } },
        labels: { style: { colors: '#64748b' } }
      },
      grid: { borderColor: '#f1f5f9' },
      tooltip: {
        y: { formatter: (val) => `${val} Unit Pelanggan Servis Berkala` }
      }
    };

    charts.milestones = new ApexCharts(el, options);
    charts.milestones.render();
  }

  function renderSalesRankingChart(records) {
    const el = document.getElementById('chartSbiSalesRanking');
    if (!el || typeof ApexCharts === 'undefined') return;

    if (charts.salesRanking) {
      try { charts.salesRanking.destroy(); } catch (e) {}
    }
    el.innerHTML = '';

    const salesMap = {};
    records.forEach(r => {
      const sp = (r.sales_person || r.sales || 'Unassigned').toUpperCase().trim();
      if (!salesMap[sp]) salesMap[sp] = { total: 0, datang: 0 };
      salesMap[sp].total++;
      if ((r.potency_sales || '').toUpperCase().includes('DATANG')) {
        salesMap[sp].datang++;
      }
    });

    const sorted = Object.entries(salesMap)
      .filter(([name]) => name !== 'UNASSIGNED')
      .sort((a, b) => b[1].datang - a[1].datang)
      .slice(0, 7);

    const categories = sorted.map(s => s[0]);
    const datangSeries = sorted.map(s => s[1].datang);
    const totalSeries = sorted.map(s => s[1].total);

    const options = {
      series: [
        { name: 'Sudah Datang Servis', data: datangSeries },
        { name: 'Total Database Nasabah', data: totalSeries }
      ],
      chart: { type: 'bar', height: 260, toolbar: { show: false }, fontFamily: 'Inter, sans-serif' },
      colors: ['#0284c7', '#cbd5e1'],
      plotOptions: {
        bar: {
          horizontal: true,
          borderRadius: 4,
          barHeight: '60%'
        }
      },
      dataLabels: { enabled: false },
      stroke: { show: true, width: 1, colors: ['#fff'] },
      xaxis: { categories: categories, labels: { style: { colors: '#64748b' } } },
      yaxis: { labels: { style: { colors: '#334155', fontWeight: 700, fontSize: '10.5px' } } },
      legend: { position: 'top', horizontalAlign: 'right', fontSize: '11px', fontWeight: 600 },
      grid: { borderColor: '#f1f5f9' },
      tooltip: {
        y: { formatter: (val) => `${val} Unit` }
      }
    };

    charts.salesRanking = new ApexCharts(el, options);
    charts.salesRanking.render();
  }

  function renderPotencyDonut(records) {
    const el = document.getElementById('chartSbiPotency');
    if (!el || typeof ApexCharts === 'undefined') return;

    if (charts.potencyDonut) {
      try { charts.potencyDonut.destroy(); } catch (e) {}
    }
    el.innerHTML = '';

    let datang = 0, followUp = 0, lost = 0;
    records.forEach(r => {
      const pot = (r.potency_sales || '').toUpperCase();
      if (pot.includes('DATANG')) datang++;
      else if (pot.includes('FOLLOW')) followUp++;
      else if (pot.includes('LOST')) lost++;
    });

    const series = [datang, followUp, lost];
    const labels = ['Sudah Datang Servis', 'Wajib Follow-Up', 'Lost / Pindah Bengkel'];
    const total = series.reduce((a, b) => a + b, 0);

    const options = {
      series: series.some(v => v > 0) ? series : [1],
      labels: series.some(v => v > 0) ? labels : ['Belum Ada Data'],
      chart: { type: 'donut', height: 260, fontFamily: 'Inter, sans-serif' },
      colors: ['#10b981', '#f59e0b', '#ef4444'],
      plotOptions: {
        pie: {
          donut: {
            size: '68%',
            labels: {
              show: true,
              total: {
                show: true,
                label: 'Total Kendaraan',
                fontSize: '11px',
                color: '#64748b',
                formatter: () => `${total} Unit`
              }
            }
          }
        }
      },
      legend: { position: 'bottom', fontSize: '10.5px' },
      stroke: { width: 2, colors: ['#fff'] }
    };

    charts.potencyDonut = new ApexCharts(el, options);
    charts.potencyDonut.render();
  }

  function populateSalesDropdown(sbiData) {
    const sel = document.getElementById('sbi-filter-sales');
    if (!sel || !sbiData.records) return;

    const currentVal = sel.value || 'all';
    const salesSet = new Set();
    sbiData.records.forEach(r => {
      const sp = (r.sales_person || r.sales || '').trim();
      if (sp) salesSet.add(sp.toUpperCase());
    });

    const sortedSales = Array.from(salesSet).sort();
    const opts = ['<option value="all">Semua Wiraniaga</option>'];
    sortedSales.forEach(sp => {
      opts.push(`<option value="${RyanApp.escapeHtml(sp)}">${RyanApp.escapeHtml(sp)}</option>`);
    });

    sel.innerHTML = opts.join('');
    sel.value = currentVal;
  }

  function getFilteredItems() {
    const sbiData = RyanApp.state.sbiData;
    if (!sbiData || !sbiData.records) return [];

    let records = getActiveRecords(sbiData);

    return records.filter(r => {
      // CAI filter
      if (tableFilters.cai !== 'all' && r.cai !== tableFilters.cai) return false;

      // Potency filter
      if (tableFilters.potency !== 'all') {
        const pot = (r.potency_sales || '').toUpperCase();
        if (tableFilters.potency === 'DATANG' && !pot.includes('DATANG')) return false;
        if (tableFilters.potency === 'FOLLOW' && !pot.includes('FOLLOW')) return false;
        if (tableFilters.potency === 'LOST' && !pot.includes('LOST')) return false;
      }

      // Sales filter
      if (tableFilters.sales !== 'all') {
        const sp = (r.sales_person || r.sales || '').toUpperCase();
        if (!sp.includes(tableFilters.sales)) return false;
      }

      // Search filter
      if (tableFilters.search) {
        const q = tableFilters.search.toLowerCase();
        const hay = `${r.nama || ''} ${r.telepon1 || ''} ${r.no_wa || ''} ${r.model || ''} ${r.sales_person || ''} ${r.sales || ''} ${r.vin || ''} ${r.notes_fu || ''} ${r.cai_to_dealer || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }

  function renderTable() {
    const tbody = document.getElementById('sbi-table-body');
    const infoCount = document.getElementById('sbi-table-count-info');
    const prevBtn = document.getElementById('sbi-page-prev');
    const nextBtn = document.getElementById('sbi-page-next');
    const pageNumEl = document.getElementById('sbi-page-current');
    if (!tbody) return;

    const items = getFilteredItems();
    const total = items.length;
    const maxPage = Math.max(1, Math.ceil(total / pageSize));
    if (currentPage > maxPage) currentPage = maxPage;

    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, total);
    const pageItems = items.slice(startIdx, endIdx);

    if (infoCount) {
      const datangCount = items.filter(i => (i.potency_sales || '').toUpperCase().includes('DATANG')).length;
      infoCount.textContent = total > 0
        ? `Menampilkan ${startIdx + 1} – ${endIdx} dari ${total} kendaraan nasabah Tim Ryan (${datangCount} Sudah Masuk Servis)`
        : 'Tidak ada data SBI yang cocok dengan filter';
    }

    if (pageNumEl) pageNumEl.textContent = `Halaman ${currentPage} / ${maxPage}`;
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= maxPage;

    if (pageItems.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align:center; padding:36px 16px; color:#64748b;">
            <i class="fa-solid fa-wrench" style="font-size:32px; margin-bottom:10px; opacity:0.35; color:#0f172a;"></i>
            <p style="margin:0; font-weight:700; font-size:13px; color:#334155;">Tidak ditemukan data servis berkala (SBI) yang sesuai filter.</p>
            <p style="margin:4px 0 0 0; font-size:11.5px; color:#94a3b8;">Coba ubah kata kunci pencarian atau reset filter.</p>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = pageItems.map((it, idx) => {
      const rowNum = startIdx + idx + 1;
      const isEven = idx % 2 === 1;

      // Phone formatting for WhatsApp link
      let rawPhone = String(it.no_wa || it.telepon1 || '').replace(/[^0-9]/g, '');
      if (rawPhone.startsWith('0')) rawPhone = '62' + rawPhone.slice(1);
      else if (rawPhone && !rawPhone.startsWith('62')) rawPhone = '62' + rawPhone;

      const waBtn = rawPhone.length > 8 ? `
        <a href="https://wa.me/${rawPhone}?text=Halo%20Bapak%2FIbu%20${encodeURIComponent(it.nama || 'Pelanggan')}%2C%20kami%20dari%20Tunas%20Toyota%20Kiara%20Condong%20mengingatkan%20jadwal%20servis%20berkala%20kendaraan%20Toyota%20Anda." target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; gap:4px; background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:2px 7px; border-radius:5px; font-size:10.5px; font-weight:700; text-decoration:none; margin-top:2px;">
          <i class="fa-brands fa-whatsapp" style="font-size:11px;"></i> Hubungi
        </a>
      ` : '';

      // CAI Badge
      const isCai = it.cai === 'CAI';
      const caiBadge = isCai 
        ? `<span style="display:inline-flex; align-items:center; gap:4px; padding:3px 8px; border-radius:6px; font-size:11px; font-weight:800; background:#dcfce7; color:#15803d; border:1px solid #86efac;"><i class="fa-solid fa-circle-check"></i> CAI</span>`
        : `<span style="display:inline-flex; align-items:center; gap:4px; padding:3px 8px; border-radius:6px; font-size:11px; font-weight:700; background:#fee2e2; color:#b91c1c; border:1px solid #fecaca;"><i class="fa-solid fa-circle-xmark"></i> NOT CAI</span>`;

      // Potency Badge
      const pot = (it.potency_sales || '').toUpperCase();
      let potBadge = '';
      if (pot.includes('DATANG')) {
        potBadge = `<span style="display:inline-flex; align-items:center; gap:4px; padding:3px 8px; border-radius:6px; font-size:11px; font-weight:800; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;"><i class="fa-solid fa-car"></i> Sudah Datang</span>`;
      } else if (pot.includes('FOLLOW')) {
        potBadge = `<span style="display:inline-flex; align-items:center; gap:4px; padding:3px 8px; border-radius:6px; font-size:11px; font-weight:700; background:#fef3c7; color:#b45309; border:1px solid #fde68a;"><i class="fa-solid fa-phone"></i> Wajib FU</span>`;
      } else {
        potBadge = `<span style="display:inline-flex; align-items:center; gap:4px; padding:3px 8px; border-radius:6px; font-size:11px; font-weight:700; background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1;"><i class="fa-solid fa-clock"></i> Lost / Pindah</span>`;
      }

      // Milestones history preview
      const msList = [];
      if (it.cai_10k && it.cai_10k !== 'NOT CAI' && it.cai_10k !== '-') msList.push('10K');
      if (it.cai_20k && it.cai_20k !== 'NOT CAI' && it.cai_20k !== '-') msList.push('20K');
      if (it.cai_30k && it.cai_30k !== 'NOT CAI' && it.cai_30k !== '-') msList.push('30K');
      if (it.cai_40k && it.cai_40k !== 'NOT CAI' && it.cai_40k !== '-') msList.push('40K');
      if (it.cai_50k && it.cai_50k !== 'NOT CAI' && it.cai_50k !== '-') msList.push('50K');
      
      const msBadges = msList.length > 0 
        ? msList.map(m => `<span style="display:inline-block; font-size:9.5px; font-weight:800; background:#ecfdf5; color:#059669; border:1px solid #a7f3d0; padding:1px 5px; border-radius:4px; margin-right:3px;">${m}</span>`).join('')
        : '<span style="color:#94a3b8; font-size:11px;">Belum Servis</span>';

      return `
        <tr style="border-bottom: 1px solid #f1f5f9; background: ${isEven ? '#f8fafc' : '#ffffff'};">
          <td style="text-align:center; color:#94a3b8; font-weight:700; font-size:11px;">${rowNum}</td>
          <td>
            <div style="font-weight:700; color:#0f172a; font-size:12px;">${it.tgl_transaksi || '-'}</div>
            <div style="font-size:10.5px; color:#64748b;">Thn ${it.year || '-'} &bull; ${it.month || ''}</div>
          </td>
          <td>
            <div style="font-weight:800; color:#0f172a; font-size:12.5px;">${RyanApp.escapeHtml(it.nama || '-')}</div>
            <div style="font-size:11px; color:#475569; margin-top:2px;">${RyanApp.escapeHtml(it.telepon1 || it.no_wa || '-')}</div>
            ${waBtn}
          </td>
          <td>
            <div style="font-weight:800; color:#0f172a; font-size:12px;">${RyanApp.escapeHtml(it.model || '-')}</div>
            <div style="font-size:10.5px; color:#64748b; margin-top:1px;">VIN: ${RyanApp.escapeHtml(it.vin || '-')}</div>
          </td>
          <td>
            <span style="font-weight:700; color:#1e40af; background:#eff6ff; border:1px solid #bfdbfe; padding:2px 7px; border-radius:5px; font-size:11px; white-space:nowrap;">
              ${RyanApp.escapeHtml(it.sales_person || it.sales || 'Sales Tim Ryan')}
            </span>
          </td>
          <td style="text-align:center;">${caiBadge}</td>
          <td style="text-align:center;">${potBadge}</td>
          <td>
            <div>${msBadges}</div>
            <div style="font-size:10.5px; color:#64748b; margin-top:3px; max-width:200px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${RyanApp.escapeHtml(it.notes_fu || it.penggalian_mrs || '')}">
              ${RyanApp.escapeHtml(it.notes_fu || it.penggalian_mrs || '-')}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function initTableEvents() {
    const searchInput = document.getElementById('sbi-search-table');
    const selCai = document.getElementById('sbi-filter-cai');
    const selPotency = document.getElementById('sbi-filter-potency');
    const selSales = document.getElementById('sbi-filter-sales');
    const btnReset = document.getElementById('btnResetSbiFilter');
    const prevBtn = document.getElementById('sbi-page-prev');
    const nextBtn = document.getElementById('sbi-page-next');
    const selPageSize = document.getElementById('sbi-page-size');
    const btnExport = document.getElementById('btnExportSbiCsv');

    if (searchInput) {
      let debounce = null;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(debounce);
        debounce = setTimeout(() => {
          tableFilters.search = e.target.value.trim();
          currentPage = 1;
          renderTable();
        }, 180);
      });
    }

    if (selCai) {
      selCai.addEventListener('change', (e) => {
        tableFilters.cai = e.target.value;
        currentPage = 1;
        renderTable();
      });
    }

    if (selPotency) {
      selPotency.addEventListener('change', (e) => {
        tableFilters.potency = e.target.value;
        currentPage = 1;
        renderTable();
      });
    }

    if (selSales) {
      selSales.addEventListener('change', (e) => {
        tableFilters.sales = e.target.value;
        currentPage = 1;
        renderTable();
      });
    }

    if (selPageSize) {
      selPageSize.addEventListener('change', (e) => {
        pageSize = parseInt(e.target.value) || 25;
        currentPage = 1;
        renderTable();
      });
    }

    if (btnReset) {
      btnReset.addEventListener('click', () => {
        tableFilters.search = '';
        tableFilters.cai = 'all';
        tableFilters.potency = 'all';
        tableFilters.sales = 'all';
        currentPage = 1;
        if (searchInput) searchInput.value = '';
        if (selCai) selCai.value = 'all';
        if (selPotency) selPotency.value = 'all';
        if (selSales) selSales.value = 'all';
        renderTable();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentPage > 1) {
          currentPage--;
          renderTable();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        currentPage++;
        renderTable();
      });
    }

    if (btnExport) {
      btnExport.addEventListener('click', () => {
        exportSbiCsv();
      });
    }
  }

  function exportSbiCsv() {
    const items = getFilteredItems();
    if (!items || items.length === 0) {
      alert('Tidak ada data untuk diekspor!');
      return;
    }

    const headers = ['No', 'Tgl Transaksi', 'Tahun', 'Bulan', 'Nama Customer', 'No Telepon/WA', 'Model Kendaraan', 'VIN/No Rangka', 'Sales Person', 'Supervisor', 'Status CAI', 'Potensi Sales', 'Dealer Servis', 'Catatan Follow-Up'];
    
    const rows = items.map((it, idx) => [
      idx + 1,
      `"${it.tgl_transaksi || ''}"`,
      `"${it.year || ''}"`,
      `"${it.month || ''}"`,
      `"${(it.nama || '').replace(/"/g, '""')}"`,
      `"${it.telepon1 || it.no_wa || ''}"`,
      `"${(it.model || '').replace(/"/g, '""')}"`,
      `"${it.vin || ''}"`,
      `"${(it.sales_person || it.sales || '').replace(/"/g, '""')}"`,
      '"Feryanto (Pak Ryan)"',
      `"${it.cai || ''}"`,
      `"${it.potency_sales || ''}"`,
      `"${it.cai_to_dealer || ''}"`,
      `"${(it.notes_fu || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Data_SBI_Retensi_Servis_SPV_Ryan_${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return { render };
})();
