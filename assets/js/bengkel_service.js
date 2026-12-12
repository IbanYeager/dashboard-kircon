/**
 * BENGKEL & AFTERSALES SERVICE PERFORMANCE MODULE
 * Tunas Toyota Kiara Condong — Branch #146
 * Data Source: data/bengkel_analytics.json & https://dashboard-bengkel-kiaracondong.vercel.app/
 */

(function () {
  'use strict';

  let rawBengkelData = null;
  let activeCategory = 'all';
  let searchQuery = '';
  let charts = {
    monthlyTrend: null,
    revenueComposition: null
  };

  function formatRpShort(val) {
    if (val === null || val === undefined || isNaN(val)) return '-';
    if (val >= 1000000000) {
      return 'Rp ' + (val / 1000000000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + ' M';
    }
    if (val >= 1000000) {
      return 'Rp ' + (val / 1000000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' Jt';
    }
    if (val >= 1000) {
      return 'Rp ' + (val / 1000).toLocaleString('id-ID', { minimumFractionDigits: 0 }) + ' Rb';
    }
    return 'Rp ' + Number(val).toLocaleString('id-ID');
  }

  function formatNumber(val, decimals = 0) {
    if (val === null || val === undefined || isNaN(val)) return '-';
    return Number(val).toLocaleString('id-ID', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Load bengkel data (syncs from bengkel/data/dashboard_data.json & localStorage if newer)
   */
  async function loadBengkelData() {
    if (rawBengkelData) return rawBengkelData;
    try {
      const res = await fetch('data/bengkel_analytics.json?v=' + Date.now());
      rawBengkelData = await res.json();

      // Overlay live/synced data from Neon DB, localStorage, or bengkel/data/dashboard_data.json
      let bData = null;
      try {
        const dbRes = await fetch('/bengkel/api/snapshot?key=bengkel_dashboard&v=' + Date.now(), { cache: 'no-store' });
        if (dbRes.ok) {
          const j = await dbRes.json();
          if (j && j.monthly_kpis) bData = j;
        }
      } catch (e) {}
      if (!bData) {
        try {
          const lsRaw = localStorage.getItem('bengkel_custom_dashboard_data');
          if (lsRaw) bData = JSON.parse(lsRaw);
        } catch (e) {}
      }
      if (!bData) {
        try {
          const bRes = await fetch('bengkel/data/dashboard_data.json?v=' + Date.now());
          if (bRes.ok) bData = await bRes.json();
        } catch (e) {}
      }

      if (bData && bData.monthly_kpis && bData.monthly_kpis['2026']) {
        const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
        const mk26 = bData.monthly_kpis['2026'];
        const rows = bData.ws_matrix_kabeng?.rows || [];
        const findRow = (no, kpiSub) => rows.find(r => String(r.no) === String(no) || String(r.kpi || '').toLowerCase().includes(kpiSub));
        const ueRow = findRow('1', 'unit entry');
        const cpusRow = findRow('2', 'cpus');
        const sbeRow = findRow('5', 'unit sbe');
        const tcareRow = findRow('6', 't-care');
        const revRow = findRow('12', 'revenue total');

        if (rows.length > 0) rawBengkelData.ws_matrix_rows = rows;
        rawBengkelData.monthly_trend = MONTHS_EN.map((mEn, idx) => {
          const mData = mk26[mEn] || {};
          return {
            month: mEn.slice(0, 3),
            month_id: MONTHS_ID[idx],
            ue: Number(mData.ue_total ?? ueRow?.months?.[idx] ?? 0) || 0,
            cpus: Number(mData.cpus ?? cpusRow?.months?.[idx] ?? 0) || 0,
            revenue: Number(mData.total_revenue ?? 0) || 0
          };
        });
        if (ueRow?.total) rawBengkelData.kpi.total_ue = ueRow.total;
        if (cpusRow?.total) rawBengkelData.kpi.total_cpus = cpusRow.total;
        if (sbeRow?.total) rawBengkelData.kpi.total_sbe = sbeRow.total;
        if (tcareRow?.total) rawBengkelData.kpi.total_tcare = tcareRow.total;
        if (revRow?.total) rawBengkelData.kpi.total_revenue = revRow.total < 1e9 ? Math.round(revRow.total * 1000) : Math.round(revRow.total);
      }

      return rawBengkelData;
    } catch (err) {
      console.error('Gagal memuat data/bengkel_analytics.json:', err);
      return null;
    }
  }

  /**
   * Render Master KPIs
   */
  function renderKpiCards() {
    if (!rawBengkelData || !rawBengkelData.kpi) return;
    const kpi = rawBengkelData.kpi;

    // 1. Hero Widget
    const heroRev = document.getElementById('bengkelHeroRevenue');
    if (heroRev) heroRev.textContent = 'Rp ' + (kpi.total_revenue / 1e9).toFixed(2) + ' M';

    // 2. 6 KPI Cards
    const ueEl = document.getElementById('bengkelKpiUe');
    if (ueEl) ueEl.textContent = formatNumber(kpi.total_ue);

    const cpusEl = document.getElementById('bengkelKpiCpus');
    if (cpusEl) cpusEl.textContent = formatNumber(kpi.total_cpus);

    const revEl = document.getElementById('bengkelKpiRevenue');
    if (revEl) revEl.textContent = 'Rp ' + (kpi.total_revenue / 1e9).toFixed(2);

    const gpEl = document.getElementById('bengkelKpiGp');
    if (gpEl) gpEl.textContent = 'Rp ' + (kpi.total_gp / 1e9).toFixed(2);

    const pbtEl = document.getElementById('bengkelKpiPbt');
    if (pbtEl) pbtEl.textContent = 'Rp ' + (kpi.total_pbt / 1e9).toFixed(2);

    const sbeEl = document.getElementById('bengkelKpiSbe');
    if (sbeEl) sbeEl.textContent = formatNumber(kpi.total_sbe);
  }

  /**
   * Render Charts (ApexCharts) with Direct Numbers
   */
  function renderCharts() {
    if (!rawBengkelData || typeof ApexCharts === 'undefined') return;

    // 1. Monthly Trend Bar Chart (UE vs CPUS)
    const trendEl = document.getElementById('bengkelMonthlyTrendChart');
    if (trendEl) {
      if (charts.monthlyTrend) {
        try { charts.monthlyTrend.destroy(); } catch (e) {}
      }
      trendEl.innerHTML = '';

      const ALL_B_12 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
      const rawTrend = rawBengkelData.monthly_trend || [];
      const bMap = {};
      rawTrend.forEach(d => { bMap[String(d.month_id || d.month || '').trim().toLowerCase().slice(0, 3)] = d; });
      const trendData = ALL_B_12.map(lbl => {
        const k = lbl.toLowerCase();
        const alt = k === 'mei' ? 'may' : (k === 'agt' ? 'agu' : (k === 'okt' ? 'oct' : (k === 'des' ? 'dec' : k)));
        return bMap[k] || bMap[alt] || { month_id: lbl, ue: 0, cpus: 0 };
      });
      const categories = trendData.map(d => d.month_id || d.month);
      const ueVals = trendData.map(d => d.ue || 0);
      const cpusVals = trendData.map(d => d.cpus || 0);

      const trendOptions = {
        series: [
          { name: 'Unit Entry (UE)', data: ueVals },
          { name: 'CPUS (Faktur PKB)', data: cpusVals }
        ],
        chart: {
          type: 'bar',
          height: 300,
          toolbar: { show: false },
          fontFamily: 'Plus Jakarta Sans, sans-serif'
        },
        plotOptions: {
          bar: {
            horizontal: false,
            columnWidth: '55%',
            borderRadius: 4,
            dataLabels: {
              position: 'top'
            }
          }
        },
        dataLabels: {
          enabled: true,
          offsetY: -16,
          formatter: function (val) {
            return val > 0 ? val : '';
          },
          style: {
            fontSize: '10px',
            fontWeight: 800,
            colors: ['#334155']
          }
        },
        stroke: { show: true, width: 2, colors: ['transparent'] },
        colors: ['#2563eb', '#059669'],
        xaxis: {
          categories: categories,
          labels: { style: { colors: '#64748b', fontSize: '11px', fontWeight: 600 } }
        },
        yaxis: {
          title: { text: 'Volume Unit', style: { color: '#94a3b8', fontSize: '11px' } },
          labels: { style: { colors: '#64748b' } },
          max: 1000
        },
        legend: {
          position: 'top',
          horizontalAlign: 'right',
          fontSize: '11px',
          fontWeight: 700,
          markers: { radius: 12 }
        },
        grid: { borderColor: '#f1f5f9' },
        tooltip: {
          y: {
            formatter: (val) => `${val} Unit Servis`
          }
        }
      };

      charts.monthlyTrend = new ApexCharts(trendEl, trendOptions);
      charts.monthlyTrend.render();
    }

    // 2. Revenue Composition Donut Chart
    const revEl = document.getElementById('bengkelRevenueDonutChart');
    if (revEl) {
      if (charts.revenueComposition) {
        try { charts.revenueComposition.destroy(); } catch (e) {}
      }
      revEl.innerHTML = '';

      const comp = rawBengkelData.revenue_composition || [];
      const labels = comp.map(c => c.label);
      const series = comp.map(c => Math.round(c.amount / 1000000)); // in Juta Rupiah
      const colors = comp.map(c => c.color || '#2563eb');

      const revOptions = {
        series: series,
        labels: labels,
        chart: {
          type: 'donut',
          height: 300,
          fontFamily: 'Plus Jakarta Sans, sans-serif'
        },
        colors: colors,
        stroke: { width: 2, colors: ['#ffffff'] },
        plotOptions: {
          pie: {
            donut: {
              size: '62%',
              labels: {
                show: true,
                total: {
                  show: true,
                  label: 'Total Revenue',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#64748b',
                  formatter: () => 'Rp ' + ((rawBengkelData?.kpi?.total_revenue || 0) / 1e9).toFixed(2).replace('.', ',') + ' M'
                }
              }
            }
          }
        },
        legend: {
          position: 'bottom',
          fontSize: '10.5px',
          fontWeight: 600,
          markers: { radius: 12 }
        },
        dataLabels: {
          enabled: true,
          formatter: function (val, opts) {
            const count = opts.w.config.series[opts.seriesIndex];
            return val >= 6 ? `${val.toFixed(0)}%` : '';
          },
          style: { fontSize: '10.5px', fontWeight: 800, colors: ['#ffffff'] },
          dropShadow: { enabled: true, top: 1, left: 1, blur: 2, opacity: 0.8 }
        },
        tooltip: {
          y: {
            formatter: (val) => `Rp ${val.toLocaleString('id-ID')} Juta`
          }
        }
      };

      charts.revenueComposition = new ApexCharts(revEl, revOptions);
      charts.revenueComposition.render();
    }
  }

  /**
   * Render Service Advisor (SA) Leaderboard
   */
  function renderSaLeaderboard() {
    if (!rawBengkelData) return;
    const container = document.getElementById('bengkelSaLeaderboardList');
    if (!container) return;

    const saList = rawBengkelData.sa_leaderboard || [];
    if (saList.length === 0) {
      container.innerHTML = '<div style="text-align: center; padding: 16px; color: #94a3b8;">Belum ada data SA.</div>';
      return;
    }

    const rankBadges = [
      { bg: '#fef3c7', text: '#b45309', border: '#f59e0b', label: '#1' },
      { bg: '#f1f5f9', text: '#475569', border: '#94a3b8', label: '#2' },
      { bg: '#ffedd5', text: '#c2410c', border: '#fb923c', label: '#3' }
    ];

    const html = saList.map((item, idx) => {
      const badgeStyle = rankBadges[idx] || { bg: '#f8fafc', text: '#64748b', border: '#cbd5e1', label: `#${idx + 1}` };
      const revM = (item.revenue / 1e9).toFixed(2);

      return `
        <div style="display: flex; align-items: flex-start; gap: 10px; padding: 12px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; box-shadow: 0 1px 3px rgba(0,0,0,0.03);">
          <div style="min-width: 34px; height: 34px; border-radius: 8px; background: ${badgeStyle.bg}; border: 1px solid ${badgeStyle.border}; color: ${badgeStyle.text}; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 12px; font-family: monospace;">
            ${badgeStyle.label}
          </div>
          <div style="flex: 1; min-width: 0;">
            <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2px;">
              <div style="font-weight: 800; font-size: 13.5px; color: #0f172a;">
                ${escapeHtml(item.sa)}
                <span style="font-size: 10px; font-weight: 700; color: #2563eb; background: #eff6ff; padding: 1px 6px; border-radius: 4px; margin-left: 4px;">Service Advisor</span>
              </div>
              <div style="font-weight: 900; font-size: 13.5px; color: #059669; font-family: 'JetBrains Mono', monospace;">
                Rp ${revM} M
              </div>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 11px; color: #64748b; margin-top: 4px;">
              <span>Unit Entry: <strong style="color: #0f172a;">${formatNumber(item.ue)}</strong> (${formatNumber(item.cpus)} CPUS)</span>
              <span>SBE: <strong style="color: #15803d;">${formatNumber(item.sbe)}</strong> &bull; T-Care: <strong>${formatNumber(item.tcare)}</strong></span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = html;
  }

  /**
   * Render WS Performance Matrix (Kabeng) Table
   */
  function renderMatrixTable() {
    if (!rawBengkelData) return;
    const tbody = document.getElementById('bengkelMatrixTbody');
    const chipCount = document.getElementById('bengkelMatrixChipCount');
    if (!tbody) return;

    const allRows = rawBengkelData.ws_matrix_rows || [];

    const filtered = allRows.filter(row => {
      // Category filter
      if (activeCategory !== 'all') {
        const cat = (row.category || '').toUpperCase();
        if (activeCategory === 'volume' && !cat.includes('VOLUME')) return false;
        if (activeCategory === 'revenue' && !cat.includes('REVENUE')) return false;
        if (activeCategory === 'gp' && !cat.includes('GROSS PROFIT')) return false;
        if (activeCategory === 'profit' && !cat.includes('OPEX') && !cat.includes('PBT')) return false;
        if (activeCategory === 'prod' && !cat.includes('PRODUKTIVITAS')) return false;
      }

      // Search query
      if (searchQuery) {
        const hay = `${row.no} ${row.kpi} ${row.category} ${row.satuan}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }

      return true;
    });

    if (chipCount) {
      chipCount.textContent = `Menampilkan ${filtered.length} dari ${allRows.length} Indikator KPI Bengkel`;
    }

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="15" style="text-align: center; padding: 32px; color: #64748b;">
            Tidak ada indikator KPI bengkel yang cocok dengan pencarian.
          </td>
        </tr>
      `;
      return;
    }

    const allMonthHeaders = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
    const maxMCount = 12;
    const monthHeaders = allMonthHeaders;

    tbody.innerHTML = filtered.map(r => {
      const isPercent = r.satuan === '%';
      const isRp = r.satuan === 'Rp';
      const isNegative = typeof r.total === 'number' && r.total < 0;

      const formatVal = (v) => {
        if (v === null || v === undefined || isNaN(v)) return '-';
        if (isPercent) return (v * 100).toFixed(1) + '%';
        if (isRp) {
          if (Math.abs(v) >= 1000000) return (v / 1000).toLocaleString('id-ID', { maximumFractionDigits: 0 });
          return Number(v).toLocaleString('id-ID', { maximumFractionDigits: 1 });
        }
        if (Number.isInteger(v)) return v.toLocaleString('id-ID');
        return Number(v).toFixed(2);
      };

      const monthCells = (r.months || []).slice(0, maxMCount).map((mVal, mIdx) => {
        const formatted = formatVal(mVal);
        return `<td style="text-align: right; padding: 7px 10px; font-variant-numeric: tabular-nums; font-size: 11px; ${mVal === null ? 'color:#cbd5e1;' : ''}">${formatted}</td>`;
      }).join('');

      const totalFormatted = formatVal(r.total);

      return `
        <tr style="${r.category.includes('GROSS PROFIT') ? 'background:#fafaf9;' : ''}">
          <td style="text-align: center; color: #64748b; font-weight: 700; font-family: monospace; font-size: 11px;">${r.no || '-'}</td>
          <td style="font-weight: 700; color: #0f172a; font-size: 11.5px;">
            ${escapeHtml(r.kpi)}
            <div style="font-size: 9.5px; color: #64748b; font-weight: 600; text-transform: uppercase;">${escapeHtml(r.category || '')}</div>
          </td>
          <td style="text-align: center; font-size: 10.5px; color: #475569; font-weight: 600;">${escapeHtml(r.satuan || '-')}</td>
          ${monthCells}
          <td style="text-align: right; font-weight: 800; font-size: 12px; font-family: 'JetBrains Mono', monospace; background: #f8fafc; color: ${isNegative ? '#dc2626' : (isRp ? '#059669' : '#0f172a')};">
            ${totalFormatted}
          </td>
        </tr>
      `;
    }).join('');
  }

  /**
   * Setup Event Listeners
   */
  let listenersSetup = false;
  function setupEventListeners() {
    if (listenersSetup) return;
    listenersSetup = true;

    // Category pills
    document.querySelectorAll('.bengkel-cat-pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-cat') || 'all';

        document.querySelectorAll('.bengkel-cat-pill-btn').forEach(b => {
          b.classList.remove('active');
          b.style.background = '#ffffff';
          b.style.color = '#475569';
          b.style.borderColor = '#cbd5e1';
        });

        btn.classList.add('active');
        btn.style.background = '#0f172a';
        btn.style.color = '#ffffff';
        btn.style.borderColor = '#0f172a';

        renderMatrixTable();
      });
    });

    // Search input
    const searchInput = document.getElementById('bengkelMatrixSearch');
    if (searchInput) {
      let debounceTimer = null;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          searchQuery = e.target.value.trim().toLowerCase();
          renderMatrixTable();
        }, 150);
      });
    }

    // Reset button
    const resetBtn = document.getElementById('bengkelMatrixReset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        activeCategory = 'all';
        searchQuery = '';
        if (searchInput) searchInput.value = '';

        document.querySelectorAll('.bengkel-cat-pill-btn').forEach(b => {
          if (b.getAttribute('data-cat') === 'all') {
            b.classList.add('active');
            b.style.background = '#0f172a';
            b.style.color = '#ffffff';
            b.style.borderColor = '#0f172a';
          } else {
            b.classList.remove('active');
            b.style.background = '#ffffff';
            b.style.color = '#475569';
            b.style.borderColor = '#cbd5e1';
          }
        });

        renderMatrixTable();
      });
    }
  }

  /**
   * Main render function
   */
  async function renderTab() {
    await loadBengkelData();
    setupEventListeners();
    renderKpiCards();
    renderCharts();
    renderSaLeaderboard();
    renderMatrixTable();
  }

  // Expose globally
  window.BengkelService = {
    renderTab: renderTab,
    sync: async function () {
      rawBengkelData = null;
      await renderTab();
      return rawBengkelData;
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (window.location.hash === '#pane-bengkel' || localStorage.getItem('activeDashboardTab') === 'pane-bengkel') {
      renderTab();
    }
  });

})();

