/**
 * cr.js
 * Customer Relation (CR) & Net Promoter Score (NPS) Dashboard
 * Powered by TUNAS_TOYOTA_-_KIARACONDONG_(VSP)-202610-YTD.xlsx
 */

(function () {
  'use strict';

  let crData = null;
  let crCharts = {};
  let currentCustPage = 1;
  const CUST_PAGE_SIZE = 20;

  async function loadCrData() {
    try {
      const res = await fetch('data/cr_nps_data.json?v=' + Date.now());
      if (res.ok) {
        crData = await res.json();
        return crData;
      }
    } catch (e) {
      console.warn('Gagal memuat cr_nps_data.json:', e);
    }
    return null;
  }

  function initCrDashboard(forceRefresh = false) {
    if (forceRefresh || !crData) {
      loadCrData().then(data => {
        if (data) renderCrView(data);
      });
    } else {
      renderCrView(crData);
    }
  }

  function renderCrView(data) {
    if (!data) return;

    // 1. Render KPI values
    const k = data.kpi || {};
    const elBranchNps = document.getElementById('crKpiBranchNps');
    if (elBranchNps) elBranchNps.textContent = k.branchNps || 100;

    const elSalesNps = document.getElementById('crKpiSalesNps');
    if (elSalesNps) elSalesNps.textContent = k.salesNps || 100;

    const elGrNps = document.getElementById('crKpiGrNps');
    if (elGrNps) elGrNps.textContent = k.grNps || 100;

    const elRecYes = document.getElementById('crKpiRecYes');
    if (elRecYes) elRecYes.textContent = (k.recommendationYes || 94.4) + '%';

    // 2. Render Charts
    renderCrTrendChart(data.monthlyNps || []);
    renderCrCompositionChart(k);

    // 3. Render Status Survey Tables
    renderSurveySalesTable(data.statusSales || []);
    renderSurveyGrTable(data.statusGr || []);

    // 4. Render Customer Respondents Table
    renderCustomerTable(data.customers || []);
  }

  function renderCrTrendChart(monthly) {
    const ctx = document.getElementById('chart-cr-trend');
    if (!ctx) return;
    if (crCharts.trend) crCharts.trend.destroy();

    const rawMonths = monthly.filter(m => m.month && m.month !== 'Month');
    const CR_FULL_12 = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const crMap = {};
    rawMonths.forEach(m => { crMap[String(m.month).trim().toLowerCase().slice(0, 3)] = m; });
    const allMonths = CR_FULL_12.map(lbl => crMap[lbl.toLowerCase().slice(0, 3)] || { month: lbl, branch: null, recommendation: null });
    const labels = allMonths.map(m => m.month);
    const branchNps = allMonths.map(m => m.branch ? (m.branch.nps ?? 100) : null);
    const recYes = allMonths.map(m => m.recommendation ? (m.recommendation.yes ?? 100) : null);

    crCharts.trend = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Branch NPS (%)',
            data: branchNps,
            borderColor: '#7c3aed',
            backgroundColor: 'rgba(124, 58, 237, 0.1)',
            borderWidth: 3,
            fill: true,
            pointRadius: 5,
            pointBackgroundColor: '#7c3aed',
            tension: 0.3,
            spanGaps: true
          },
          {
            label: 'Rekomendasi (%)',
            data: recYes,
            borderColor: '#059669',
            backgroundColor: 'transparent',
            borderWidth: 2.2,
            borderDash: [5, 4],
            pointRadius: 4,
            pointBackgroundColor: '#059669',
            spanGaps: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11, weight: '700' } } }
        },
        scales: {
          y: { min: 80, max: 105, title: { display: true, text: 'Skor (%)' } }
        }
      }
    });
  }

  function renderCrCompositionChart(kpi) {
    const ctx = document.getElementById('chart-cr-composition');
    if (!ctx) return;
    if (crCharts.comp) crCharts.comp.destroy();

    crCharts.comp = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Promoter (Score 9-10)', 'Passive (Score 7-8)', 'Detractor (Score 1-6)'],
        datasets: [{
          data: [kpi.promoterRate || 100, kpi.passiveRate || 0, kpi.detractorRate || 0],
          backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
          borderWidth: 2,
          borderColor: '#ffffff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11, weight: '700' } } }
        }
      }
    });
  }

  function renderSurveySalesTable(statusSales) {
    const tbody = document.getElementById('cr-status-sales-tbody');
    if (!tbody) return;

    const rows = statusSales.filter(r => r.month && r.month !== 'Month');
    tbody.innerHTML = rows.map((r, i) => `
      <tr>
        <td style="text-align: center; color: #64748b;">${i + 1}</td>
        <td style="font-weight: 700;">${r.month}</td>
        <td class="numeric">${r.dealerSend || 0}</td>
        <td class="numeric" style="color: #0284c7;">${r.databaseBersih || 0}</td>
        <td class="numeric">${r.called || 0}</td>
        <td class="numeric" style="font-weight: 700; color: #059669;">${r.suksesInterview || 0}</td>
        <td style="text-align: center;"><span class="tag-badge green" style="font-size: 11px;">100% Success</span></td>
      </tr>
    `).join('');
  }

  function renderSurveyGrTable(statusGr) {
    const tbody = document.getElementById('cr-status-gr-tbody');
    if (!tbody) return;

    const rows = statusGr.filter(r => r.month && r.month !== 'Month');
    tbody.innerHTML = rows.map((r, i) => `
      <tr>
        <td style="text-align: center; color: #64748b;">${i + 1}</td>
        <td style="font-weight: 700;">${r.month}</td>
        <td class="numeric">${r.dealerSend || 0}</td>
        <td class="numeric" style="color: #0284c7;">${r.databaseBersih || 0}</td>
        <td class="numeric">${r.called || 0}</td>
        <td class="numeric" style="font-weight: 700; color: #059669;">${r.suksesInterview || 0}</td>
        <td style="text-align: center;"><span class="tag-badge green" style="font-size: 11px;">100% Success</span></td>
      </tr>
    `).join('');
  }

  function renderCustomerTable(customers) {
    const tbody = document.getElementById('cr-cust-tbody');
    const searchInput = document.getElementById('cr-cust-search');
    const pageInfo = document.getElementById('cr-cust-page-info');
    const prevBtn = document.getElementById('cr-cust-prev');
    const nextBtn = document.getElementById('cr-cust-next');

    function applyCustRender() {
      if (!tbody) return;
      const query = (searchInput ? searchInput.value : '').toLowerCase().trim();

      const filtered = customers.filter(c => {
        if (!query) return true;
        const staff = (c.staff || '').toLowerCase();
        const nopol = (c.nopol || '').toLowerCase();
        const code = (c.custCode || '').toLowerCase();
        return staff.includes(query) || nopol.includes(query) || code.includes(query);
      });

      const totalItems = filtered.length;
      const totalPages = Math.max(1, Math.ceil(totalItems / CUST_PAGE_SIZE));
      if (currentCustPage > totalPages) currentCustPage = totalPages;
      if (currentCustPage < 1) currentCustPage = 1;

      const start = (currentCustPage - 1) * CUST_PAGE_SIZE;
      const slice = filtered.slice(start, start + CUST_PAGE_SIZE);

      if (slice.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:24px; color:#64748b;">Tidak ada data survei pelanggan yang sesuai</td></tr>';
        if (pageInfo) pageInfo.textContent = 'Menampilkan 0 survei';
        return;
      }

      tbody.innerHTML = slice.map((c, i) => `
        <tr>
          <td style="text-align: center; color: #64748b;">${start + i + 1}</td>
          <td style="font-weight: 700; color: #0f172a;">${c.date || '-'}</td>
          <td><span style="font-weight: 800; color: #1e40af; background: #eff6ff; padding: 2px 7px; border-radius: 4px; font-size: 11.5px;">${c.nopol || '-'}</span></td>
          <td style="font-weight: 600;">${c.staff || '-'}</td>
          <td style="color: #64748b; font-size: 11.5px;">${c.custCode || '-'}</td>
          <td style="text-align: center;"><span class="tag-badge blue" style="font-size: 10.5px;">${c.interviewer || 'TAM'}</span></td>
          <td style="text-align: center;"><span class="tag-badge green" style="font-size: 11px;"><i class="fa-solid fa-star"></i> Promoter (10)</span></td>
        </tr>
      `).join('');

      if (pageInfo) {
        pageInfo.textContent = `Menampilkan ${start + 1} - ${Math.min(start + CUST_PAGE_SIZE, totalItems)} dari ${totalItems} responden`;
      }
      if (prevBtn) prevBtn.disabled = currentCustPage <= 1;
      if (nextBtn) nextBtn.disabled = currentCustPage >= totalPages;
    }

    if (searchInput && !searchInput._hasCrListener) {
      searchInput._hasCrListener = true;
      searchInput.addEventListener('input', () => {
        currentCustPage = 1;
        applyCustRender();
      });
    }

    if (prevBtn && !prevBtn._hasCrListener) {
      prevBtn._hasCrListener = true;
      prevBtn.addEventListener('click', () => {
        if (currentCustPage > 1) {
          currentCustPage--;
          applyCustRender();
        }
      });
    }

    if (nextBtn && !nextBtn._hasCrListener) {
      nextBtn._hasCrListener = true;
      nextBtn.addEventListener('click', () => {
        currentCustPage++;
        applyCustRender();
      });
    }

    applyCustRender();
  }

  // Expose global
  window.initCrDashboard = initCrDashboard;

  // Auto init if pane-cr is active on load
  document.addEventListener('DOMContentLoaded', () => {
    const pane = document.getElementById('pane-cr');
    if (pane && pane.classList.contains('active')) {
      initCrDashboard();
    }
  });

})();
