/**
 * ryan_olx.js - Trade-In OLX Autos Module for Tim Ryan
 * Tunas Toyota Kiara Condong (#146)
 */

window.RyanOlx = (function () {
  'use strict';

  let charts = {
    monthly: null
  };

  const filters = {
    search: '',
    month: 'all',
    status: 'all'
  };

  let currentPage = 1;
  let pageSize = 25;
  let isEventsInit = false;

  function render() {
    const data = RyanApp.state.olxData;
    if (!data || !data.records) return;

    renderKpis(data);
    renderMonthlyChart(data);
    renderTallyTable(data);
    renderTable();

    if (!isEventsInit) {
      initEvents();
      isEventsInit = true;
    }
  }

  function renderKpis(data) {
    const kpi = data.kpi || {};
    const setT = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setT('olxKpiTotalDeals', `${kpi.total_deals || 0} Unit`);
    setT('olxKpiAppraisals', `${kpi.total_appraisals || 0} Leads`);
    setT('olxKpiWinRate', `${kpi.win_rate || 0}% Deal Rate`);
    setT('olxKpiValue', RyanApp.formatJuta(kpi.total_deal_value || 0));

    const scoreEl = document.getElementById('olxKpiScoreBadge');
    if (scoreEl) {
      const sign = (kpi.total_score || 0) >= 0 ? '+' : '';
      scoreEl.textContent = `Skor: ${sign}${kpi.total_score || 0} (${kpi.met_months || 0}/${kpi.target_months || 0} Bln Capai)`;
      scoreEl.style.background = (kpi.total_score || 0) >= 0 ? '#dcfce7' : '#fee2e2';
      scoreEl.style.color = (kpi.total_score || 0) >= 0 ? '#15803d' : '#b91c1c';
    }
  }

  function renderMonthlyChart(data) {
    const el = document.getElementById('chartOlxMonthlyTrend');
    if (!el || typeof ApexCharts === 'undefined') return;

    if (charts.monthly) {
      try { charts.monthly.destroy(); } catch (e) {}
    }
    el.innerHTML = '';

    const trend = data.monthly_trend || [];
    const categories = trend.map(t => t.bulan);
    const actuals = trend.map(t => t.actual);

    const options = {
      series: [{ name: 'Unit Deal Closing Tim Ryan', data: actuals }],
      chart: { type: 'bar', height: 260, toolbar: { show: false }, fontFamily: 'Inter, sans-serif' },
      colors: ['#2563eb'],
      plotOptions: { bar: { columnWidth: '45%', borderRadius: 4 } },
      dataLabels: { enabled: true, formatter: (val) => `${val} Unit` },
      xaxis: { categories: categories, labels: { style: { colors: '#64748b' } } },
      yaxis: { labels: { style: { colors: '#64748b' } } },
      annotations: {
        yaxis: [{
          y: 2,
          borderColor: '#ef4444',
          strokeDashArray: 4,
          borderWidth: 2,
          label: {
            borderColor: '#ef4444',
            style: { color: '#fff', background: '#ef4444', fontSize: '10px', fontWeight: 700 },
            text: 'Target SPV: 2 Unit / Bln'
          }
        }]
      },
      grid: { borderColor: '#f1f5f9' }
    };

    charts.monthly = new ApexCharts(el, options);
    charts.monthly.render();
  }

  function renderTallyTable(data) {
    const tbody = document.getElementById('olxTallyTableBody');
    if (!tbody) return;

    const trend = data.monthly_trend || [];
    tbody.innerHTML = trend.map(m => {
      const act = m.actual;
      const tgt = m.is_target_active ? 2 : 0;
      const isPass = !m.is_target_active || act >= 2;

      let badge = '';
      if (!m.is_target_active) {
        badge = '<span style="font-size:10px; color:#94a3b8;">(Pra-Target)</span>';
      } else if (isPass) {
        badge = '<span style="background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:1px 6px; border-radius:4px; font-size:10px; font-weight:800;"><i class="fa-solid fa-check"></i> +1 Poin</span>';
      } else {
        badge = '<span style="background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; padding:1px 6px; border-radius:4px; font-size:10px; font-weight:800;"><i class="fa-solid fa-xmark"></i> -1 Poin</span>';
      }

      return `
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="font-weight:700; color:#0f172a;">${RyanApp.escapeHtml(m.bulan)} 2026</td>
          <td style="text-align:center; color:#64748b; font-weight:600;">${m.is_target_active ? '2 Unit' : '-'}</td>
          <td style="text-align:center; font-weight:800; color:${isPass ? '#15803d' : '#dc2626'};">${act} Unit</td>
          <td style="text-align:center;">${badge}</td>
        </tr>
      `;
    }).join('');
  }

  function getFilteredItems() {
    const data = RyanApp.state.olxData;
    if (!data || !data.records) return [];

    return data.records.filter(r => {
      if (filters.month !== 'all' && r.bulan !== filters.month) return false;
      if (filters.status === 'deal' && !r.is_deal) return false;
      if (filters.status === 'nego' && r.is_deal) return false;

      if (filters.search) {
        const q = filters.search.toLowerCase();
        const hay = `${r.sales || ''} ${r.merk || ''} ${r.type || ''} ${r.warna || ''} ${r.status || ''} ${r.keterangan || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderTable() {
    const tbody = document.getElementById('olxAppraisalTbody');
    const infoCount = document.getElementById('olxTableCountInfo');
    const prevBtn = document.getElementById('olxPagePrev');
    const nextBtn = document.getElementById('olxPageNext');
    const pageNumEl = document.getElementById('olxPageCurrent');
    if (!tbody) return;

    const items = getFilteredItems();
    const total = items.length;
    const maxPage = Math.max(1, Math.ceil(total / pageSize));
    if (currentPage > maxPage) currentPage = maxPage;

    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, total);
    const pageItems = items.slice(startIdx, endIdx);

    if (infoCount) {
      const deals = items.filter(i => i.is_deal).length;
      infoCount.textContent = `Menampilkan ${startIdx + 1} – ${endIdx} dari ${total} data appraisal Tim Ryan (${deals} Deal Closing)`;
    }

    if (pageNumEl) pageNumEl.textContent = `Halaman ${currentPage} / ${maxPage}`;
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= maxPage;

    if (pageItems.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px; color:#64748b;">Tidak ada data appraisal yang cocok.</td></tr>`;
      return;
    }

    tbody.innerHTML = pageItems.map((it, idx) => {
      const rowNum = startIdx + idx + 1;
      const isEven = idx % 2 === 1;

      // Status Badge
      let statusBadge = '';
      if (it.is_deal) {
        statusBadge = `<span style="background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:3px 9px; border-radius:6px; font-size:11px; font-weight:800;"><i class="fa-solid fa-circle-check"></i> DEAL</span>`;
      } else {
        const text = `${it.hasil || ''} ${it.status || ''} ${it.keterangan || ''}`.toLowerCase();
        if (text.includes('tidak masuk') || text.includes('selisih')) {
          statusBadge = `<span style="background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; padding:3px 9px; border-radius:6px; font-size:11px; font-weight:700;"><i class="fa-solid fa-circle-xmark"></i> Harga Kurang</span>`;
        } else if (text.includes('cek')) {
          statusBadge = `<span style="background:#fef3c7; color:#b45309; border:1px solid #fde68a; padding:3px 9px; border-radius:6px; font-size:11px; font-weight:700;"><i class="fa-solid fa-magnifying-glass"></i> Cek Unit</span>`;
        } else if (text.includes('cancel') || text.includes('batal')) {
          statusBadge = `<span style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; padding:3px 9px; border-radius:6px; font-size:11px; font-weight:700;"><i class="fa-solid fa-ban"></i> Batal Jual</span>`;
        } else {
          statusBadge = `<span style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; padding:3px 9px; border-radius:6px; font-size:11px; font-weight:700;"><i class="fa-solid fa-comments"></i> Masih Nego</span>`;
        }
      }

      // Unit Baru / Note
      const note = (it.keterangan || '').trim();
      const isDealNote = it.is_deal || /spk/i.test(note) || /^tt\s/i.test(note);
      const noteFormatted = isDealNote && note && note !== '-'
        ? `<span style="color:#15803d; background:#ecfdf5; border:1px solid #a7f3d0; padding:2px 7px; border-radius:5px; font-weight:800; font-size:11px;"><i class="fa-solid fa-car-side"></i> ${RyanApp.escapeHtml(note)}</span>`
        : `<span style="font-size:11px; color:#475569;">${RyanApp.escapeHtml(note || '-')}</span>`;

      return `
        <tr style="border-bottom:1px solid #f1f5f9; background:${it.is_deal ? '#f0fdf4' : (isEven ? '#f8fafc' : '#ffffff')};">
          <td style="text-align:center; color:#94a3b8; font-weight:700; font-size:11px;">${rowNum}</td>
          <td>
            <span style="background:#f1f5f9; color:#334155; border:1px solid #e2e8f0; padding:2px 7px; border-radius:5px; font-weight:700; font-size:11px;">
              ${RyanApp.escapeHtml(it.bulan)}
            </span>
          </td>
          <td>
            <div style="font-weight:800; color:#0f172a; font-size:12px;">${RyanApp.escapeHtml(it.sales)}</div>
            <span style="background:#eff6ff; color:#2563eb; border:1px solid #bfdbfe; font-size:9.5px; font-weight:800; padding:1px 5px; border-radius:4px;">Tim Pak Ryan</span>
          </td>
          <td>
            <div style="font-weight:800; color:#0f172a; font-size:12px;">${RyanApp.escapeHtml(it.merk || '')} ${RyanApp.escapeHtml(it.type || '')}</div>
            <div style="font-size:10.5px; color:#64748b;">Thn ${it.tahun || '-'} &bull; Warna ${RyanApp.escapeHtml(it.warna || '-')}</div>
          </td>
          <td style="text-align:right;">
            <div style="font-weight:800; color:#0f172a; font-size:12px;">${it.harga_formatted || RyanApp.formatRupiah(it.harga_tawar)}</div>
            <div style="font-size:10.5px; color:#64748b;">${it.km || '-'} KM</div>
          </td>
          <td style="text-align:center;">${statusBadge}</td>
          <td>${noteFormatted}</td>
        </tr>
      `;
    }).join('');
  }

  function initEvents() {
    const search = document.getElementById('searchOlx');
    const selMonth = document.getElementById('filterOlxMonth');
    const selStatus = document.getElementById('filterOlxStatus');
    const prevBtn = document.getElementById('olxPagePrev');
    const nextBtn = document.getElementById('olxPageNext');

    if (search) {
      search.addEventListener('input', (e) => {
        filters.search = e.target.value.trim();
        currentPage = 1;
        renderTable();
      });
    }

    if (selMonth) {
      selMonth.addEventListener('change', (e) => {
        filters.month = e.target.value;
        currentPage = 1;
        renderTable();
      });
    }

    if (selStatus) {
      selStatus.addEventListener('change', (e) => {
        filters.status = e.target.value;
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
  }

  return { render };
})();
