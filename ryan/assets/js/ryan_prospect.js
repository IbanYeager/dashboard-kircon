/**
 * ryan_prospect.js - Prospek Kendaraan CRM Pipeline for Tim Ryan
 * Tunas Toyota Kiara Condong (#146)
 */

window.RyanProspect = (function () {
  'use strict';

  let charts = {
    trend: null,
    topModels: null
  };

  const filters = {
    search: '',
    status: 'all',
    rating: 'all'
  };

  let currentPage = 1;
  let pageSize = 25;
  let isEventsInit = false;

  function render() {
    const data = RyanApp.state.prospectData;
    if (!data || !data.records) return;

    renderKpis(data);
    renderCharts(data.records);
    renderTable();

    if (!isEventsInit) {
      initEvents();
      isEventsInit = true;
    }
  }

  function renderKpis(data) {
    const records = data.records || [];
    const total = records.length;
    const won = records.filter(r => (r.status || '').toLowerCase() === 'won').length;
    const hot = records.filter(r => (r.rating || '').toLowerCase() === 'hot').length;
    const winRate = total > 0 ? ((won / total) * 100).toFixed(1) : '0.0';

    const setT = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setT('prospectKpiTotal', `${total} Prospek`);
    setT('prospectKpiWon', `${won} Unit Won (${winRate}%)`);
    setT('prospectKpiHot', `${hot} Hot Leads`);

    // Top model
    const mCounts = {};
    records.forEach(r => {
      const m = (r.model || 'CALYA').toUpperCase().trim();
      mCounts[m] = (mCounts[m] || 0) + 1;
    });
    const topM = Object.entries(mCounts).sort((a, b) => b[1] - a[1])[0];
    if (topM) setT('prospectKpiTopModel', `${topM[0]} (${topM[1]} Prospek)`);
  }

  function renderCharts(records) {
    // 1. Monthly Trend
    const trendEl = document.getElementById('chartProspectTrend');
    if (trendEl && typeof ApexCharts !== 'undefined') {
      if (charts.trend) {
        try { charts.trend.destroy(); } catch (e) {}
      }
      trendEl.innerHTML = '';

      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const wonByM = Array(12).fill(0);
      const progByM = Array(12).fill(0);
      const lostByM = Array(12).fill(0);

      records.forEach(r => {
        let mIdx = r.month_num ? r.month_num - 1 : 0;
        if (mIdx < 0 || mIdx > 11) mIdx = 0;
        const st = (r.status || '').toLowerCase();
        if (st === 'won') wonByM[mIdx]++;
        else if (st === 'lost' || st.includes('drop')) lostByM[mIdx]++;
        else progByM[mIdx]++;
      });

      const options = {
        series: [
          { name: 'Won (Deal / SPK)', data: wonByM },
          { name: 'In Progress (Follow-Up)', data: progByM },
          { name: 'Canceled / Lost', data: lostByM }
        ],
        chart: { type: 'bar', height: 260, stacked: true, toolbar: { show: false }, fontFamily: 'Inter, sans-serif' },
        colors: ['#10b981', '#2563eb', '#ef4444'],
        plotOptions: { bar: { columnWidth: '50%', borderRadius: 3 } },
        xaxis: { categories: months, labels: { style: { colors: '#64748b' } } },
        yaxis: { labels: { style: { colors: '#64748b' } } },
        legend: { position: 'top', horizontalAlign: 'right', fontSize: '11px', fontWeight: 600 },
        grid: { borderColor: '#f1f5f9' }
      };

      charts.trend = new ApexCharts(trendEl, options);
      charts.trend.render();
    }

    // 2. Top Inquired Models
    const modelEl = document.getElementById('chartProspectTopModels');
    if (modelEl && typeof ApexCharts !== 'undefined') {
      if (charts.topModels) {
        try { charts.topModels.destroy(); } catch (e) {}
      }
      modelEl.innerHTML = '';

      const counts = {};
      records.forEach(r => {
        let m = (r.model || 'LAINNYA').toUpperCase().trim();
        counts[m] = (counts[m] || 0) + 1;
      });

      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const labels = sorted.map(s => s[0]);
      const series = sorted.map(s => s[1]);

      const options = {
        series: [{ name: 'Jumlah Prospek', data: series }],
        chart: { type: 'bar', height: 260, toolbar: { show: false }, fontFamily: 'Inter, sans-serif' },
        plotOptions: { bar: { horizontal: true, borderRadius: 4, barHeight: '58%' } },
        colors: ['#0284c7'],
        xaxis: { categories: labels, labels: { style: { colors: '#64748b' } } },
        yaxis: { labels: { style: { colors: '#334155', fontWeight: 700 } } },
        dataLabels: { enabled: true, formatter: (val) => `${val} Unit` },
        grid: { borderColor: '#f1f5f9' }
      };

      charts.topModels = new ApexCharts(modelEl, options);
      charts.topModels.render();
    }
  }

  function getFilteredItems() {
    const data = RyanApp.state.prospectData;
    if (!data || !data.records) return [];

    return data.records.filter(r => {
      if (filters.status !== 'all' && (r.status || '').toLowerCase() !== filters.status.toLowerCase()) return false;
      if (filters.rating !== 'all' && (r.rating || '').toLowerCase() !== filters.rating.toLowerCase()) return false;

      if (filters.search) {
        const q = filters.search.toLowerCase();
        const hay = `${r.customer_name || ''} ${r.phone || ''} ${r.sales_person || ''} ${r.model || ''} ${r.model_detail || ''} ${r.topic || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderTable() {
    const tbody = document.getElementById('prospectTableBody');
    const infoCount = document.getElementById('prospectTableCountInfo');
    const prevBtn = document.getElementById('prospectPagePrev');
    const nextBtn = document.getElementById('prospectPageNext');
    const pageNumEl = document.getElementById('prospectPageCurrent');
    if (!tbody) return;

    const items = getFilteredItems();
    const total = items.length;
    const maxPage = Math.max(1, Math.ceil(total / pageSize));
    if (currentPage > maxPage) currentPage = maxPage;

    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, total);
    const pageItems = items.slice(startIdx, endIdx);

    if (infoCount) {
      const wonCnt = items.filter(i => (i.status || '').toLowerCase() === 'won').length;
      infoCount.textContent = `Menampilkan ${startIdx + 1} – ${endIdx} dari ${total} prospek CRM Tim Ryan (${wonCnt} Won Deal)`;
    }

    if (pageNumEl) pageNumEl.textContent = `Halaman ${currentPage} / ${maxPage}`;
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= maxPage;

    if (pageItems.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px; color:#64748b;">Tidak ada data prospek yang cocok.</td></tr>`;
      return;
    }

    tbody.innerHTML = pageItems.map((r, idx) => {
      const isWon = (r.status || '').toLowerCase() === 'won';
      const isHot = (r.rating || '').toLowerCase() === 'hot';

      const statusBadge = isWon
        ? `<span style="background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:2px 7px; border-radius:5px; font-weight:800; font-size:10.5px;"><i class="fa-solid fa-circle-check"></i> WON</span>`
        : `<span style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; padding:2px 7px; border-radius:5px; font-weight:700; font-size:10.5px;">${RyanApp.escapeHtml(r.status || 'Progress')}</span>`;

      const ratingBadge = isHot
        ? `<span style="background:#ffedd5; color:#c2410c; border:1px solid #fdba74; padding:2px 6px; border-radius:4px; font-weight:800; font-size:10px;"><i class="fa-solid fa-fire"></i> HOT</span>`
        : `<span style="background:#f1f5f9; color:#475569; padding:2px 6px; border-radius:4px; font-size:10px;">${RyanApp.escapeHtml(r.rating || 'Medium')}</span>`;

      return `
        <tr style="border-bottom:1px solid #f1f5f9; background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
          <td style="text-align:center; color:#94a3b8; font-weight:700; font-size:11px;">${startIdx + idx + 1}</td>
          <td>
            <div style="font-weight:800; color:#0f172a; font-size:12px;">${RyanApp.escapeHtml(r.customer_name || '-')}</div>
            <div style="font-size:10.5px; color:#64748b;">${RyanApp.escapeHtml(r.phone || '-')}</div>
          </td>
          <td>
            <div style="font-weight:700; color:#0f172a; font-size:12px;">${RyanApp.escapeHtml(r.model || '-')}</div>
            <div style="font-size:10.5px; color:#64748b; max-width:200px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${RyanApp.escapeHtml(r.model_detail || '-')}</div>
          </td>
          <td>
            <span style="font-weight:700; color:#1e40af; background:#eff6ff; border:1px solid #bfdbfe; padding:2px 7px; border-radius:5px; font-size:11px;">
              ${RyanApp.escapeHtml(r.sales_person || '-')}
            </span>
          </td>
          <td style="text-align:center;">${ratingBadge}</td>
          <td style="text-align:center;">${statusBadge}</td>
          <td style="font-size:11px; color:#64748b;">${RyanApp.escapeHtml(r.lead_source || r.topic || '-')}</td>
        </tr>
      `;
    }).join('');
  }

  function initEvents() {
    const search = document.getElementById('searchProspect');
    const selStatus = document.getElementById('filterProspectStatus');
    const selRating = document.getElementById('filterProspectRating');
    const prevBtn = document.getElementById('prospectPagePrev');
    const nextBtn = document.getElementById('prospectPageNext');

    if (search) {
      search.addEventListener('input', (e) => {
        filters.search = e.target.value.trim();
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

    if (selRating) {
      selRating.addEventListener('change', (e) => {
        filters.rating = e.target.value;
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
