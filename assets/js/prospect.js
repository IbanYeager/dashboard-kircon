/**
 * PROSPECT SALES PIPELINE INTELLIGENCE MODULE
 * Tunas Toyota Kiaracondong — Branch #146
 * Unified Corporate Dashboard Architecture
 * Data Source: Prospect Bulan ini 23-11-2026 11-10-05.xlsx (1.902 Records)
 */

(function () {
  'use strict';

  let rawProspects = [];
  let filteredProspects = [];
  let charts = {
    monthlyTrend: null,
    modelDist: null,
    sourceDist: null
  };

  let currentPage = 1;
  const pageSize = 20;

  // Local filter states
  const localFilters = {
    month: 'all', // 'all' or 1..11
    status: 'all',
    rating: 'all',
    model: 'all',
    source: 'all',
    search: ''
  };

  /**
   * Load data from /api/prospect-data with fallback to data/prospect_data.json
   */
  async function loadProspectData(forceRefresh = false) {
    if (rawProspects && rawProspects.length > 0 && !forceRefresh) return rawProspects;

    try {
      const url = '/api/prospect-data' + (forceRefresh ? '?refresh=1&t=' + Date.now() : '');
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        rawProspects = Array.isArray(json) ? json : (json.records || []);
        updateMetaUI((json && json.meta) ? json.meta : { total: rawProspects.length, source: 'Database / Spreadsheet Prospek' });
        return rawProspects;
      }
    } catch (e) {
      console.warn('API /api/prospect-data error, fallback to static:', e);
    }

    try {
      const resStatic = await fetch('data/prospect_data.json?v=' + Date.now());
      if (resStatic.ok) {
        let text = await resStatic.text();
        if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
        const list = JSON.parse(text);
        rawProspects = Array.isArray(list) ? list : (list.records || []);
        updateMetaUI({ total: rawProspects.length, source: 'Google Spreadsheet: Sheet Prospek' });
        return rawProspects;
      }
    } catch (e2) {
      console.error('Fallback static prospect_data.json failed:', e2);
      rawProspects = [];
    }

    return rawProspects;
  }

  function updateMetaUI(meta) {
    const elBadge = document.getElementById('prospect-badge-total');
    if (elBadge && meta && meta.total) {
      elBadge.textContent = `${formatNum(meta.total)} Total Prospek`;
    }
  }

  function formatNum(num) {
    if (num === null || num === undefined || isNaN(num)) return '0';
    return Number(num).toLocaleString('id-ID');
  }

  /**
   * Initialize module
   */
  async function initProspectModule() {
    await loadProspectData();
    populateDropdowns();
    setupEventListeners();
    setupMonthPills();
    applyProspectFilters();
  }

  /**
   * Populate filter dropdowns with unique options
   */
  function populateDropdowns() {
    const selModel = document.getElementById('prospectFilterModel');
    const selSource = document.getElementById('prospectFilterSource');

    if (selModel && selModel.options.length <= 1) {
      const map = {};
      rawProspects.forEach(p => {
        const m = (p.model || '').trim().toUpperCase();
        if (m) map[m] = (map[m] || 0) + 1;
      });
      Object.keys(map).sort((a, b) => map[b] - map[a]).forEach(m => {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = `${m} (${formatNum(map[m])})`;
        selModel.appendChild(opt);
      });
    }

    if (selSource && selSource.options.length <= 1) {
      const map = {};
      rawProspects.forEach(p => {
        const s = (p.lead_source || '').trim();
        if (s) map[s] = (map[s] || 0) + 1;
      });
      Object.keys(map).sort((a, b) => map[b] - map[a]).forEach(s => {
        const opt = document.createElement('option');
        opt.value = s;
        opt.textContent = `${s} (${formatNum(map[s])})`;
        selSource.appendChild(opt);
      });
    }
  }

  /**
   * Setup Month Pills (Identik AO Report)
   */
  function setupMonthPills() {
    const container = document.getElementById('prospect-month-pills');
    if (!container) return;

    container.addEventListener('click', (e) => {
      const pill = e.target.closest('.prospect-month-pill');
      if (!pill) return;

      container.querySelectorAll('.prospect-month-pill').forEach(btn => btn.classList.remove('active'));
      pill.classList.add('active');

      const mVal = pill.getAttribute('data-month');
      localFilters.month = mVal;
      applyProspectFilters();
    });
  }

  /**
   * Filter prospects based on global STATE and local filters
   */
  function applyProspectFilters() {
    const globalState = window.STATE || {};
    const globalSpv = globalState.spv || 'all';

    filteredProspects = rawProspects.filter(p => {
      // 1. Month Filter (from local month pills or global month/quarter if set)
      if (localFilters.month !== 'all') {
        const targetMonthNum = parseInt(localFilters.month, 10);
        if (p.month_num !== targetMonthNum) return false;
      } else if (globalState.quarter && globalState.quarter !== 'all') {
        const qNums = { '1': [1, 2, 3], '2': [4, 5, 6], '3': [7, 8, 9], '4': [10, 11, 12] };
        const allowed = qNums[globalState.quarter];
        if (allowed && !allowed.includes(p.month_num)) return false;
      }

      // 2. Global SPV Filter (FERYANTO / ALVIN / RIVA)
      if (globalSpv !== 'all') {
        const pSpv = (p.spv || '').toUpperCase();
        const gSpv = globalSpv.toUpperCase();
        if (!pSpv.includes(gSpv) && !gSpv.includes(pSpv)) return false;
      }

      // 3. Local Status Filter
      if (localFilters.status !== 'all') {
        const st = (p.status || '').toLowerCase();
        if (localFilters.status === 'won') {
          if (st !== 'won' && st !== 'out-sold') return false;
        } else if (localFilters.status === 'in progress') {
          if (st !== 'in progress') return false;
        } else if (localFilters.status === 'canceled') {
          if (st !== 'canceled' && st !== 'lost') return false;
        }
      }

      // 4. Local Rating Filter (Hot, Medium, Low)
      if (localFilters.rating !== 'all') {
        if ((p.rating || '').toLowerCase() !== localFilters.rating.toLowerCase()) return false;
      }

      // 5. Local Model Filter
      if (localFilters.model !== 'all') {
        if ((p.model || '').toUpperCase() !== localFilters.model.toUpperCase()) return false;
      }

      // 6. Local Source Filter
      if (localFilters.source !== 'all') {
        if ((p.lead_source || '').trim() !== localFilters.source.trim()) return false;
      }

      // 7. Search keyword
      if (localFilters.search) {
        const q = localFilters.search.toLowerCase().trim();
        const text = [
          p.id,
          p.customer_name,
          p.phone,
          p.sales_person,
          p.model,
          p.model_detail,
          p.topic,
          p.spv
        ].filter(Boolean).join(' ').toLowerCase();

        if (!text.includes(q)) return false;
      }

      return true;
    });

    currentPage = 1;
    renderKPIs();
    renderCharts();
    renderLeaderboard();
    renderTable();
  }

  /**
   * Render 4 KPI Cards (Identik Dashboard Hero Cards)
   */
  function renderKPIs() {
    const total = filteredProspects.length;
    const wonCount = filteredProspects.filter(p => {
      const st = (p.status || '').toLowerCase();
      return st === 'won' || st === 'out-sold';
    }).length;
    const inProgressCount = filteredProspects.filter(p => (p.status || '').toLowerCase() === 'in progress').length;
    const canceledCount = filteredProspects.filter(p => {
      const st = (p.status || '').toLowerCase();
      return st === 'canceled' || st === 'lost';
    }).length;
    const hotCount = filteredProspects.filter(p => (p.rating || '').toLowerCase() === 'hot').length;
    const mediumCount = filteredProspects.filter(p => (p.rating || '').toLowerCase() === 'medium').length;
    const lowCount = filteredProspects.filter(p => (p.rating || '').toLowerCase() === 'low').length;

    const winRate = total > 0 ? ((wonCount / total) * 100).toFixed(1).replace('.', ',') : '0,0';
    const hotRate = total > 0 ? ((hotCount / total) * 100).toFixed(1).replace('.', ',') : '0,0';
    const inProgPct = total > 0 ? ((inProgressCount / total) * 100).toFixed(1).replace('.', ',') : '0,0';
    const dropPct = total > 0 ? ((canceledCount / total) * 100).toFixed(1).replace('.', ',') : '0,0';
    const medPct = total > 0 ? ((mediumCount / total) * 100).toFixed(1).replace('.', ',') : '0,0';
    const lowPct = total > 0 ? ((lowCount / total) * 100).toFixed(1).replace('.', ',') : '0,0';

    // Model ranking
    const modelMap = {};
    filteredProspects.forEach(p => {
      const m = (p.model || 'LAINNYA').trim().toUpperCase();
      modelMap[m] = (modelMap[m] || 0) + 1;
    });
    const sortedModels = Object.entries(modelMap).sort((a, b) => b[1] - a[1]);
    const topModelName = sortedModels[0] ? sortedModels[0][0] : 'AVANZA';
    const topModelCount = sortedModels[0] ? sortedModels[0][1] : 0;
    const secondModel = sortedModels[1] ? `${sortedModels[1][0]} (${formatNum(sortedModels[1][1])} Prospek)` : '-';
    const thirdModel = sortedModels[2] ? `${sortedModels[2][0]} (${formatNum(sortedModels[2][1])} Prospek)` : '-';

    // 1. Card 1: Total Prospek
    const elTotal = document.getElementById('prospect-kpi-total');
    const elTotalBadge = document.getElementById('prospect-kpi-total-badge');
    const elTotalBar = document.getElementById('prospect-kpi-total-bar');
    const elTotalFtLeft = document.getElementById('prospect-kpi-total-ft-left');
    const elTotalFtRight = document.getElementById('prospect-kpi-total-ft-right');

    if (elTotal) elTotal.textContent = formatNum(total);
    if (elTotalBadge) elTotalBadge.textContent = `${formatNum(total)} Leads`;
    if (elTotalBar) elTotalBar.style.width = '100%';
    if (elTotalFtLeft) elTotalFtLeft.textContent = `${formatNum(inProgressCount)} Unit (${inProgPct}%)`;
    if (elTotalFtRight) elTotalFtRight.textContent = `${formatNum(canceledCount)} Unit (${dropPct}%)`;

    // 2. Card 2: Closing / Won
    const elWon = document.getElementById('prospect-kpi-won');
    const elWonBadge = document.getElementById('prospect-kpi-won-badge');
    const elWonBar = document.getElementById('prospect-kpi-won-bar');
    const elWonFtLeft = document.getElementById('prospect-kpi-won-ft-left');
    const elWonFtRight = document.getElementById('prospect-kpi-won-ft-right');

    if (elWon) elWon.textContent = formatNum(wonCount);
    if (elWonBadge) elWonBadge.textContent = `${winRate}% Win Rate`;
    if (elWonBar) elWonBar.style.width = `${Math.min(100, total > 0 ? (wonCount / total) * 100 : 0)}%`;
    if (elWonFtLeft) elWonFtLeft.textContent = `${winRate}% dari Total`;
    if (elWonFtRight) elWonFtRight.textContent = 'Pencapaian Prima';

    // 3. Card 3: Hot Leads
    const elHot = document.getElementById('prospect-kpi-hot');
    const elHotBadge = document.getElementById('prospect-kpi-hot-badge');
    const elHotBar = document.getElementById('prospect-kpi-hot-bar');
    const elHotFtLeft = document.getElementById('prospect-kpi-hot-ft-left');
    const elHotFtRight = document.getElementById('prospect-kpi-hot-ft-right');

    if (elHot) elHot.textContent = formatNum(hotCount);
    if (elHotBadge) elHotBadge.textContent = `${hotRate}% Prioritas`;
    if (elHotBar) elHotBar.style.width = `${Math.min(100, total > 0 ? (hotCount / total) * 100 : 0)}%`;
    if (elHotFtLeft) elHotFtLeft.textContent = `${formatNum(mediumCount)} Unit (${medPct}%)`;
    if (elHotFtRight) elHotFtRight.textContent = `${formatNum(lowCount)} Unit (${lowPct}%)`;

    // 4. Card 4: Top Model
    const elModel = document.getElementById('prospect-kpi-model');
    const elModelBadge = document.getElementById('prospect-kpi-model-badge');
    const elModelBar = document.getElementById('prospect-kpi-model-bar');
    const elModelFtLeft = document.getElementById('prospect-kpi-model-ft-left');
    const elModelFtRight = document.getElementById('prospect-kpi-model-ft-right');

    if (elModel) elModel.textContent = topModelName;
    if (elModelBadge) elModelBadge.textContent = `${formatNum(topModelCount)} Prospek`;
    if (elModelBar) elModelBar.style.width = '85%';
    if (elModelFtLeft) elModelFtLeft.textContent = secondModel;
    if (elModelFtRight) elModelFtRight.textContent = thirdModel;
  }

  /**
   * Render Visual Charts
   */
  function renderCharts() {
    if (typeof Chart === 'undefined') return;

    // 1. Monthly Trend Chart (Stacked: Won vs In Progress vs Canceled)
    const ctxMonthly = document.getElementById('prospectChartMonthly');
    if (ctxMonthly) {
      if (charts.monthlyTrend) charts.monthlyTrend.destroy();

      const allMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
      let maxMonthNum = 12;
      filteredProspects.forEach(p => {
        if (p.month_num && p.month_num > maxMonthNum && p.month_num <= 12) maxMonthNum = p.month_num;
      });
      const months = allMonths.slice(0, maxMonthNum);
      const wonData = new Array(maxMonthNum).fill(0);
      const spkData = new Array(maxMonthNum).fill(0);
      const inProgData = new Array(maxMonthNum).fill(0);
      const dropData = new Array(maxMonthNum).fill(0);

      filteredProspects.forEach(p => {
        const mIdx = p.month_num ? p.month_num - 1 : 0;
        if (mIdx >= 0 && mIdx < maxMonthNum) {
          const st = (p.status || '').toLowerCase();
          const sr = (p.status_reason || '').toLowerCase();
          if (sr === 'spk') spkData[mIdx]++;
          else if (st === 'won' || st === 'out-sold' || sr === 'won') wonData[mIdx]++;
          else if (st === 'in progress' || sr === 'in progress') inProgData[mIdx]++;
          else dropData[mIdx]++;
        }
      });

      charts.monthlyTrend = new Chart(ctxMonthly, {
        type: 'bar',
        data: {
          labels: months,
          datasets: [
            {
              label: 'Won (Deal)',
              data: wonData,
              backgroundColor: '#16a34a',
              borderRadius: 4,
              stack: 'status'
            },
            {
              label: 'SPK',
              data: spkData,
              backgroundColor: '#f59e0b',
              borderRadius: 4,
              stack: 'status'
            },
            {
              label: 'In Progress (Follow-Up)',
              data: inProgData,
              backgroundColor: '#2563eb',
              borderRadius: 4,
              stack: 'status'
            },
            {
              label: 'Canceled / Lost',
              data: dropData,
              backgroundColor: '#ef4444',
              borderRadius: 4,
              stack: 'status'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'top',
              align: 'end',
              labels: {
                boxWidth: 10,
                boxHeight: 10,
                usePointStyle: true,
                pointStyle: 'circle',
                font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' },
                color: '#475569'
              }
            },
            tooltip: {
              backgroundColor: '#0f172a',
              titleFont: { size: 12, weight: '700' },
              bodyFont: { size: 11 },
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                footer: function (items) {
                  let total = 0;
                  items.forEach(i => total += (i.parsed.y || 0));
                  return 'Total Prospek: ' + formatNum(total) + ' Unit';
                }
              }
            }
          },
          scales: {
            x: {
              stacked: true,
              grid: { display: false },
              ticks: { font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' }, color: '#64748b' }
            },
            y: {
              stacked: true,
              beginAtZero: true,
              suggestedMax: 350,
              grid: { color: '#f1f5f9' },
              ticks: { font: { family: 'Plus Jakarta Sans', size: 11 }, color: '#64748b' }
            }
          }
        }
      });
    }

    // 2. Top Model Distribution (Horizontal Bar)
    const ctxModel = document.getElementById('prospectChartModel');
    if (ctxModel) {
      if (charts.modelDist) charts.modelDist.destroy();

      const modelMap = {};
      filteredProspects.forEach(p => {
        const m = (p.model || 'LAINNYA').trim().toUpperCase();
        modelMap[m] = (modelMap[m] || 0) + 1;
      });

      const sorted = Object.entries(modelMap).sort((a, b) => b[1] - a[1]).slice(0, 7);
      const labels = sorted.map(s => s[0]);
      const dataVals = sorted.map(s => s[1]);

      charts.modelDist = new Chart(ctxModel, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{
            label: 'Total Prospek',
            data: dataVals,
            backgroundColor: '#0284c7',
            borderRadius: 6
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                label: function (ctx) {
                  return ' Total Prospek: ' + formatNum(ctx.parsed.x) + ' Unit';
                }
              }
            }
          },
          scales: {
            x: {
              beginAtZero: true,
              grid: { color: '#f1f5f9' },
              ticks: { font: { family: 'Plus Jakarta Sans', size: 11 }, color: '#64748b' }
            },
            y: {
              grid: { display: false },
              ticks: { font: { family: 'Plus Jakarta Sans', size: 11, weight: '700' }, color: '#0f172a' }
            }
          }
        }
      });
    }

    // 3. Lead Source Distribution (Doughnut)
    const ctxSource = document.getElementById('prospectChartSource');
    if (ctxSource) {
      if (charts.sourceDist) charts.sourceDist.destroy();

      const srcMap = {};
      filteredProspects.forEach(p => {
        let s = (p.lead_source || 'LAINNYA').trim();
        // Shorten label if too long
        if (s.includes(':')) s = s.split(':')[1].trim();
        srcMap[s] = (srcMap[s] || 0) + 1;
      });

      const sorted = Object.entries(srcMap).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const labels = sorted.map(s => s[0]);
      const dataVals = sorted.map(s => s[1]);

      charts.sourceDist = new Chart(ctxSource, {
        type: 'doughnut',
        data: {
          labels: labels,
          datasets: [{
            data: dataVals,
            backgroundColor: [
              '#2563eb',
              '#16a34a',
              '#f59e0b',
              '#8b5cf6',
              '#ec4899',
              '#64748b'
            ],
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'right',
              labels: {
                boxWidth: 10,
                boxHeight: 10,
                usePointStyle: true,
                pointStyle: 'circle',
                font: { family: 'Plus Jakarta Sans', size: 10.5, weight: '600' },
                color: '#334155'
              }
            },
            tooltip: {
              backgroundColor: '#0f172a',
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                label: function (ctx) {
                  const val = ctx.parsed;
                  const total = dataVals.reduce((a, b) => a + b, 0);
                  const pct = total > 0 ? ((val / total) * 100).toFixed(1).replace('.', ',') : 0;
                  return ` ${ctx.label}: ${formatNum(val)} (${pct}%)`;
                }
              }
            }
          },
          cutout: '65%'
        }
      });
    }
  }

  /**
   * Render Sales Person Leaderboard Table
   */
  function renderLeaderboard() {
    const elContainer = document.getElementById('prospect-leaderboard-body');
    if (!elContainer) return;

    const salesMap = {};
    filteredProspects.forEach(p => {
      const sp = (p.sales_person || 'SALES').trim().toUpperCase();
      if (!salesMap[sp]) {
        salesMap[sp] = {
          sales_person: sp,
          spv: p.spv || '-',
          total: 0,
          won: 0,
          inprog: 0,
          hot: 0
        };
      }
      salesMap[sp].total++;
      const st = (p.status || '').toLowerCase();
      if (st === 'won' || st === 'out-sold') salesMap[sp].won++;
      else if (st === 'in progress') salesMap[sp].inprog++;

      if ((p.rating || '').toLowerCase() === 'hot') salesMap[sp].hot++;
    });

    const sortedList = Object.values(salesMap)
      .sort((a, b) => (b.won - a.won) || (b.total - a.total))
      .slice(0, 10);

    if (sortedList.length === 0) {
      elContainer.innerHTML = '<tr><td colspan="7" style="text-align: center; color: #94a3b8; padding: 20px;">Tidak ada data sales person</td></tr>';
      return;
    }

    elContainer.innerHTML = sortedList.map((s, idx) => {
      const winRate = s.total > 0 ? ((s.won / s.total) * 100).toFixed(1).replace('.', ',') : '0,0';
      const rank = idx + 1;
      let rankBadge = `<span style="font-weight: 700; color: #64748b;">${rank}</span>`;
      if (rank === 1) rankBadge = '<span style="background: #fef08a; color: #854d0e; padding: 2px 7px; border-radius: 6px; font-weight: 800; font-size: 11px;">#1</span>';
      else if (rank === 2) rankBadge = '<span style="background: #e2e8f0; color: #334155; padding: 2px 7px; border-radius: 6px; font-weight: 800; font-size: 11px;">#2</span>';
      else if (rank === 3) rankBadge = '<span style="background: #ffedd5; color: #9a3412; padding: 2px 7px; border-radius: 6px; font-weight: 800; font-size: 11px;">#3</span>';

      return `
        <tr>
          <td style="text-align: center;">${rankBadge}</td>
          <td>
            <div style="font-weight: 700; color: #0f172a;">${escapeHtml(s.sales_person)}</div>
            <div style="font-size: 10.5px; color: #2563eb; font-weight: 600;">Tim ${escapeHtml(s.spv)}</div>
          </td>
          <td style="text-align: center; font-weight: 700; color: #0f172a;">${formatNum(s.total)}</td>
          <td style="text-align: center; font-weight: 700; color: #16a34a;">${formatNum(s.won)}</td>
          <td style="text-align: center; font-weight: 600; color: #2563eb;">${formatNum(s.inprog)}</td>
          <td style="text-align: center; font-weight: 600; color: #ea580c;">${formatNum(s.hot)}</td>
          <td style="text-align: right; font-weight: 800; color: #16a34a;">${winRate}%</td>
        </tr>
      `;
    }).join('');
  }

  /**
   * Render Interactive Data Table with Pagination
   */
  function renderTable() {
    const elTbody = document.getElementById('prospect-table-body');
    const elInfo = document.getElementById('prospect-pagination-info');
    const btnPrev = document.getElementById('prospect-btn-prev');
    const btnNext = document.getElementById('prospect-btn-next');

    if (!elTbody) return;

    const total = filteredProspects.length;
    const totalPages = Math.ceil(total / pageSize) || 1;

    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, total);
    const pageItems = filteredProspects.slice(startIdx, endIdx);

    if (elInfo) {
      elInfo.textContent = `Menampilkan ${total > 0 ? startIdx + 1 : 0}–${endIdx} dari ${formatNum(total)} prospek (Hal ${currentPage} / ${totalPages})`;
    }

    if (btnPrev) btnPrev.disabled = currentPage <= 1;
    if (btnNext) btnNext.disabled = currentPage >= totalPages;

    if (pageItems.length === 0) {
      elTbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 40px; color: #94a3b8;">
            <i class="fa-solid fa-folder-open" style="font-size: 28px; margin-bottom: 8px; display: block; color: #cbd5e1;"></i>
            Tidak ada data prospek yang sesuai dengan filter yang dipilih
          </td>
        </tr>
      `;
      return;
    }

    elTbody.innerHTML = pageItems.map((p, idx) => {
      const rowNum = startIdx + idx + 1;
      const statusBadge = getStatusBadge(p.status);
      const ratingBadge = getRatingBadge(p.rating);

      return `
        <tr>
          <td style="font-weight: 600; color: #64748b; text-align: center;">${rowNum}</td>
          <td>
            <div style="font-weight: 700; color: #0f172a; font-family: monospace; font-size: 11px;">${escapeHtml(p.id)}</div>
            <div style="font-size: 10.5px; color: #64748b;"><i class="fa-regular fa-calendar"></i> ${escapeHtml(p.date)}</div>
          </td>
          <td>
            <div style="font-weight: 700; color: #1e3a8a;">${escapeHtml(p.customer_name)}</div>
            <div style="font-size: 11px; color: #059669;"><i class="fa-brands fa-whatsapp"></i> ${escapeHtml(p.phone || '-')}</div>
          </td>
          <td>
            <div style="font-weight: 700; color: #0f172a;">${escapeHtml(p.model)}</div>
            <div style="font-size: 10.5px; color: #64748b;">${escapeHtml(p.model_detail || '-')}</div>
          </td>
          <td>
            <div style="font-weight: 600; color: #1e293b;">${escapeHtml(p.sales_person)}</div>
            <div style="font-size: 10.5px; color: #2563eb; font-weight: 600;">Tim ${escapeHtml(p.spv)}</div>
          </td>
          <td>
            <div style="font-size: 11px; color: #334155;">${escapeHtml(p.lead_source || '-')}</div>
            <div style="font-size: 10px; color: #94a3b8;">${escapeHtml(p.demand_structure || '-')}</div>
          </td>
          <td style="text-align: center;">${ratingBadge}</td>
          <td style="text-align: center;">${statusBadge}</td>
          <td style="font-size: 11px; color: #475569; max-width: 140px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHtml(p.topic)}">
            ${escapeHtml(p.topic || '-')}
          </td>
        </tr>
      `;
    }).join('');
  }

  function getStatusBadge(status) {
    const s = (status || '').toLowerCase();
    if (s === 'won' || s === 'out-sold') {
      return '<span class="prospect-tag-badge green"><i class="fa-solid fa-circle-check"></i> Won (Deal)</span>';
    } else if (s === 'in progress') {
      return '<span class="prospect-tag-badge blue"><i class="fa-solid fa-clock"></i> In Progress</span>';
    } else if (s === 'canceled' || s === 'lost') {
      return '<span class="prospect-tag-badge red"><i class="fa-solid fa-ban"></i> Canceled</span>';
    }
    return `<span class="prospect-tag-badge gray">${escapeHtml(status || '-')}</span>`;
  }

  function getRatingBadge(rating) {
    const r = (rating || '').toLowerCase();
    if (r === 'hot') {
      return '<span class="prospect-tag-badge red"><i class="fa-solid fa-fire"></i> Hot Leads</span>';
    } else if (r === 'medium') {
      return '<span class="prospect-tag-badge orange"><i class="fa-solid fa-bolt"></i> Medium</span>';
    }
    return '<span class="prospect-tag-badge gray"><i class="fa-solid fa-snowflake"></i> Low</span>';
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
   * Setup UI event listeners
   */
  function setupEventListeners() {
    // Search input
    const elSearch = document.getElementById('prospectSearchInput');
    if (elSearch) {
      elSearch.addEventListener('input', (e) => {
        localFilters.search = e.target.value;
        applyProspectFilters();
      });
    }

    // Filter Status
    const elStatus = document.getElementById('prospectFilterStatus');
    if (elStatus) {
      elStatus.addEventListener('change', (e) => {
        localFilters.status = e.target.value;
        applyProspectFilters();
      });
    }

    // Filter Rating
    const elRating = document.getElementById('prospectFilterRating');
    if (elRating) {
      elRating.addEventListener('change', (e) => {
        localFilters.rating = e.target.value;
        applyProspectFilters();
      });
    }

    // Filter Model
    const elModel = document.getElementById('prospectFilterModel');
    if (elModel) {
      elModel.addEventListener('change', (e) => {
        localFilters.model = e.target.value;
        applyProspectFilters();
      });
    }

    // Filter Source
    const elSource = document.getElementById('prospectFilterSource');
    if (elSource) {
      elSource.addEventListener('change', (e) => {
        localFilters.source = e.target.value;
        applyProspectFilters();
      });
    }

    // Reset button
    const btnReset = document.getElementById('btn-reset-prospect-filter');
    if (btnReset) {
      btnReset.addEventListener('click', (e) => {
        e.preventDefault();
        window.resetProspectFilters();
      });
    }

    // Pagination
    const btnPrev = document.getElementById('prospect-btn-prev');
    const btnNext = document.getElementById('prospect-btn-next');
    if (btnPrev) {
      btnPrev.addEventListener('click', () => {
        if (currentPage > 1) {
          currentPage--;
          renderTable();
        }
      });
    }
    if (btnNext) {
      btnNext.addEventListener('click', () => {
        const totalPages = Math.ceil(filteredProspects.length / pageSize);
        if (currentPage < totalPages) {
          currentPage++;
          renderTable();
        }
      });
    }

    // Export CSV
    const btnExport = document.getElementById('btn-export-prospect-csv');
    if (btnExport) {
      btnExport.addEventListener('click', (e) => {
        e.preventDefault();
        exportProspectCsv();
      });
    }
  }

  /**
   * Helper quick filters on window object
   */
  window.filterProspectStatus = function (status) {
    const sel = document.getElementById('prospectFilterStatus');
    if (sel) sel.value = status;
    localFilters.status = status;
    applyProspectFilters();
    scrollToTable();
  };

  window.filterProspectRating = function (rating) {
    const sel = document.getElementById('prospectFilterRating');
    if (sel) sel.value = rating;
    localFilters.rating = rating;
    applyProspectFilters();
    scrollToTable();
  };

  window.filterProspectModel = function (model) {
    const sel = document.getElementById('prospectFilterModel');
    if (sel) sel.value = model;
    localFilters.model = model;
    applyProspectFilters();
    scrollToTable();
  };

  window.resetProspectFilters = function () {
    localFilters.month = 'all';
    localFilters.status = 'all';
    localFilters.rating = 'all';
    localFilters.model = 'all';
    localFilters.source = 'all';
    localFilters.search = '';

    const elSearch = document.getElementById('prospectSearchInput');
    const elStatus = document.getElementById('prospectFilterStatus');
    const elRating = document.getElementById('prospectFilterRating');
    const elModel = document.getElementById('prospectFilterModel');
    const elSource = document.getElementById('prospectFilterSource');

    if (elSearch) elSearch.value = '';
    if (elStatus) elStatus.value = 'all';
    if (elRating) elRating.value = 'all';
    if (elModel) elModel.value = 'all';
    if (elSource) elSource.value = 'all';

    const pillWrap = document.getElementById('prospect-month-pills');
    if (pillWrap) {
      pillWrap.querySelectorAll('.prospect-month-pill').forEach(btn => {
        if (btn.getAttribute('data-month') === 'all') btn.classList.add('active');
        else btn.classList.remove('active');
      });
    }

    applyProspectFilters();
  };

  function scrollToTable() {
    const sec = document.getElementById('prospect-data-table-section');
    if (sec) sec.scrollIntoView({ behavior: 'smooth' });
  }

  /**
   * Export Filtered Prospects as CSV
   */
  function exportProspectCsv() {
    if (!filteredProspects || filteredProspects.length === 0) {
      alert('Tidak ada data prospek untuk diekspor');
      return;
    }

    const headers = [
      'Prospect ID', 'Tanggal', 'Tahun', 'Bulan', 'Nama Konsumen', 'No HP',
      'Model', 'Deskripsi Unit', 'Sales Person', 'Tim SPV', 'Sumber Prospek',
      'Kualifikasi', 'Status', 'Tipe Kebutuhan', 'Topic'
    ];

    const rows = filteredProspects.map(p => [
      p.id,
      p.date,
      p.year,
      p.month,
      `"${(p.customer_name || '').replace(/"/g, '""')}"`,
      `"${p.phone || ''}"`,
      `"${p.model || ''}"`,
      `"${(p.model_detail || '').replace(/"/g, '""')}"`,
      `"${(p.sales_person || '').replace(/"/g, '""')}"`,
      p.spv,
      `"${(p.lead_source || '').replace(/"/g, '""')}"`,
      p.rating,
      p.status,
      `"${p.demand_structure || ''}"`,
      `"${(p.topic || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Prospek_Sales_Tunas_Toyota_Kiaracondong_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // Global export
  window.ProspectModule = {
    init: initProspectModule,
    sync: async function () {
      await loadProspectData(true);
      populateDropdowns();
      applyProspectFilters();
      return rawProspects;
    },
    render: function () {
      if (!rawProspects || rawProspects.length === 0) {
        initProspectModule();
      } else {
        applyProspectFilters();
        setTimeout(() => {
          if (charts.monthlyTrend) charts.monthlyTrend.resize();
          if (charts.modelDist) charts.modelDist.resize();
          if (charts.sourceDist) charts.sourceDist.resize();
        }, 100);
      }
    },
    exportCsv: exportProspectCsv
  };

  // Auto-init when tab is opened
  function checkActiveTab() {
    const isProspectActive = (window.location.hash === '#pane-prospect') ||
      (document.getElementById('pane-prospect') && document.getElementById('pane-prospect').classList.contains('active'));
    if (isProspectActive) {
      initProspectModule();
    }
  }

  // Listen to tab changes
  document.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('.tab-nav-link');
    if (tabBtn && tabBtn.getAttribute('data-target') === 'pane-prospect') {
      window.ProspectModule.render();
    }
  });

  // Listen to global filter changes from dashboard.js
  window.addEventListener('filterChanged', () => {
    const globalMonthEl = document.getElementById('filter-month');
    if (globalMonthEl) {
      const mMap = { Jan: '1', Feb: '2', Mar: '3', Apr: '4', May: '5', Jun: '6', Jul: '7', Aug: '8', Sep: '9', Oct: '10', Nov: '11', Dec: '12' };
      const mapped = globalMonthEl.value === 'all' ? 'all' : (mMap[globalMonthEl.value] || 'all');
      localFilters.month = mapped;
      const container = document.getElementById('prospect-month-pills');
      if (container) {
        container.querySelectorAll('.prospect-month-pill').forEach(btn => {
          btn.classList.toggle('active', btn.getAttribute('data-month') === mapped);
        });
      }
    }
    if (rawProspects.length > 0) {
      applyProspectFilters();
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkActiveTab);
  } else {
    checkActiveTab();
  }

})();
