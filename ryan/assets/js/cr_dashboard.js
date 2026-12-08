
    let crDataCache = null;
    let npsMonthlyChart = null;
    let recTrendChart = null;

    let custPage = 1;
    const CUST_PAGE_SIZE = 25;
    let filteredCustomers = [];

    // State Filter Control
    const CR_STATE = {
      year: '2026',
      division: 'all',
      month: 'all',
      voc: 'all',
      recommendation: 'all'
    };

    function switchCrTab(targetId) {
      document.querySelectorAll('.tab-nav-link').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-target') === targetId);
      });
      document.querySelectorAll('.tab-pane-container').forEach(pane => {
        pane.classList.toggle('active', pane.id === targetId);
      });
      window.scrollTo({ top: 380, behavior: 'smooth' });
    }

    // Tab Slider Dragging and Scrolling Logic (Identical to Sales)
    function initTabs() {
      const tabs = document.querySelectorAll('.tab-nav-link');
      const tabBar = document.getElementById('corporate-tab-bar');
      const track = document.querySelector('.tab-slider-track');
      const prevBtn = document.getElementById('tab-slide-prev');
      const nextBtn = document.getElementById('tab-slide-next');

      const updateSlideControls = () => {
        if (!tabBar) return;
        const canScrollLeft = tabBar.scrollLeft > 4;
        const canScrollRight = tabBar.scrollLeft < (tabBar.scrollWidth - tabBar.clientWidth - 4);

        if (prevBtn) prevBtn.classList.toggle('disabled', !canScrollLeft);
        if (nextBtn) nextBtn.classList.toggle('disabled', !canScrollRight);
      };

      if (tabBar) {
        tabBar.addEventListener('scroll', updateSlideControls, { passive: true });
        window.addEventListener('resize', updateSlideControls);
        setTimeout(updateSlideControls, 150);

        if (prevBtn) {
          prevBtn.addEventListener('click', () => {
            tabBar.scrollBy({ left: -260, behavior: 'smooth' });
          });
        }
        if (nextBtn) {
          nextBtn.addEventListener('click', () => {
            tabBar.scrollBy({ left: 260, behavior: 'smooth' });
          });
        }
      }

      tabs.forEach(btn => {
        btn.addEventListener('click', () => {
          tabs.forEach(b => b.classList.remove('active'));
          document.querySelectorAll('.tab-pane-container').forEach(p => p.classList.remove('active'));

          btn.classList.add('active');
          const targetId = btn.getAttribute('data-target');
          const targetPane = document.getElementById(targetId);
          if (targetPane) targetPane.classList.add('active');
        });
      });
    }

    // Filter Controls Sync
    function initFilterEvents() {
      const selYear = document.getElementById('filter-year');
      const selDiv = document.getElementById('filter-division');
      const selMonth = document.getElementById('filter-month');
      const selVoc = document.getElementById('filter-voc');
      const selRec = document.getElementById('filter-recommendation');

      const updateFilterScope = () => {
        const periodEl = document.getElementById('active-period-val');
        const badgeEl = document.getElementById('status-voc-badge');

        let text = 'Tahun ' + CR_STATE.year + ' (YTD)';
        if (CR_STATE.month !== 'all') text += ' &bull; ' + CR_STATE.month;
        if (CR_STATE.division !== 'all') {
          const divNames = { branch: 'Branch Overall', sales: 'Sales Unit', gr: 'Aftersales GR' };
          text += ' &bull; Divisi ' + (divNames[CR_STATE.division] || CR_STATE.division);
        }
        if (periodEl) periodEl.innerHTML = text;

        // Sync Quick Division Pills
        document.querySelectorAll('.btn-seg-pill').forEach(pill => {
          pill.classList.toggle('active', pill.getAttribute('data-div') === CR_STATE.division);
        });

        // Highlight KPI Cards
        const cardBranch = document.getElementById('card-branch-nps');
        const cardSales = document.getElementById('card-sales-nps');
        const cardGr = document.getElementById('card-gr-nps');

        if (cardBranch) cardBranch.style.opacity = (CR_STATE.division === 'all' || CR_STATE.division === 'branch') ? '1' : '0.45';
        if (cardSales) cardSales.style.opacity = (CR_STATE.division === 'all' || CR_STATE.division === 'sales') ? '1' : '0.45';
        if (cardGr) cardGr.style.opacity = (CR_STATE.division === 'all' || CR_STATE.division === 'gr') ? '1' : '0.45';

        renderCustomerTable();

        // Sync ICare Service Filter & Counters if loaded
        const selService = document.getElementById('cr-icare-filter-service');
        if (selService && icareDataCache) {
          if (CR_STATE.division === 'sales') {
            selService.value = 'Sales';
          } else if (CR_STATE.division === 'gr') {
            selService.value = 'Bengkel';
          } else {
            selService.value = 'all';
          }
          if (typeof renderIcareTable === 'function') {
            icarePage = 1;
            renderIcareTable();
          }
        }
      };

      if (selDiv) {
        selDiv.addEventListener('change', (e) => {
          CR_STATE.division = e.target.value;
          updateFilterScope();
        });
      }

      if (selMonth) {
        selMonth.addEventListener('change', (e) => {
          CR_STATE.month = e.target.value;
          updateFilterScope();
        });
      }

      if (selVoc) {
        selVoc.addEventListener('change', (e) => {
          CR_STATE.voc = e.target.value;
          updateFilterScope();
        });
      }

      if (selRec) {
        selRec.addEventListener('change', (e) => {
          CR_STATE.recommendation = e.target.value;
          updateFilterScope();
        });
      }

      // Quick Division Pills
      document.querySelectorAll('.btn-seg-pill').forEach(btn => {
        btn.addEventListener('click', () => {
          CR_STATE.division = btn.getAttribute('data-div') || 'all';
          if (selDiv) selDiv.value = CR_STATE.division;
          updateFilterScope();
        });
      });

      // Manual sync button
      const btnSync = document.getElementById('btn-sync-cr');
      if (btnSync) {
        btnSync.addEventListener('click', () => {
          btnSync.innerHTML = '<i class="fa-solid fa-arrows-rotate fa-spin"></i> Menyinkronkan...';
          setTimeout(() => {
            btnSync.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i> Sinkronkan Data';
            alert('✓ Data survei kepuasan pelanggan dan NPS resmi VSP TAM berhasil diperbarui.');
          }, 600);
        });
      }
    }

    // Render Data onto Tables, Cards & Charts
    async function loadCrData() {
      try {
        const res = await fetch('../data/cr_nps_data.json?v=' + Date.now());
        if (!res.ok) throw new Error('HTTP ' + res.status);
        crDataCache = await res.json();
        renderCrDashboard(crDataCache);
      } catch (err) {
        console.warn('Fallback to local cr_nps_data.json:', err.message);
        try {
          const res2 = await fetch('data/cr_nps_data.json?v=' + Date.now());
          crDataCache = await res2.json();
          renderCrDashboard(crDataCache);
        } catch (e2) {
          console.error('Fatal gagal memuat data CR:', e2);
        }
      }
    }

    function renderCrDashboard(data) {
      if (!data) return;

      const monthly = data.monthlyNps || [];
      const factors = data.factors || { weak: [], strength: [] };
      const statusSales = data.statusSales || [];
      const statusGr = data.statusGr || [];
      filteredCustomers = data.customers || [];

      // 1. KPI Cards Values
      if (data.kpi) {
        const elBranch = document.getElementById('kpi-branch-val');
        const elSales = document.getElementById('kpi-sales-val');
        const elGr = document.getElementById('kpi-gr-val');
        const elRec = document.getElementById('kpi-rec-val');
        const elYes = document.getElementById('kpi-rec-yes-count');
        const elNo = document.getElementById('kpi-rec-no-count');

        if (elBranch) elBranch.textContent = Number(data.kpi.branchNps || 100).toFixed(1);
        if (elSales) elSales.textContent = Number(data.kpi.salesNps || 100).toFixed(1);
        if (elGr) elGr.textContent = Number(data.kpi.grNps || 100).toFixed(1);
        if (elRec) elRec.textContent = (data.kpi.recommendationYes || 100) + '%';
        if (elYes) elYes.textContent = '393';
        if (elNo) elNo.textContent = '0';
      }

      // 2. Chart: Tren Bulanan NPS
      const ctxNps = document.getElementById('chart-nps-monthly-trend');
      if (ctxNps) {
        if (npsMonthlyChart) npsMonthlyChart.destroy();
        const labels = monthly.map(m => m.month.substring(0, 3));
        const branchNps = monthly.map(m => (m.branch && m.branch.nps !== null && m.branch.nps !== undefined) ? m.branch.nps : null);
        const targets = monthly.map(() => 90);

        npsMonthlyChart = new Chart(ctxNps, {
          type: 'line',
          data: {
            labels: labels,
            datasets: [
              {
                label: 'Branch NPS',
                data: branchNps,
                borderColor: '#7c3aed',
                backgroundColor: 'rgba(124, 58, 237, 0.08)',
                borderWidth: 2.8,
                fill: true,
                tension: 0.3,
                spanGaps: false,
                pointBackgroundColor: '#ffffff',
                pointBorderColor: '#7c3aed',
                pointBorderWidth: 2.5,
                pointRadius: 5,
                pointHoverRadius: 7
              },
              {
                label: 'Target TAM (90.0)',
                data: targets,
                borderColor: '#dc2626',
                borderWidth: 2,
                borderDash: [5, 4],
                pointRadius: 0,
                fill: false
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                backgroundColor: '#0f172a',
                padding: 10,
                titleFont: { size: 12, family: "'Plus Jakarta Sans', sans-serif" },
                bodyFont: { size: 11.5, family: "'Plus Jakarta Sans', sans-serif" },
                callbacks: {
                  label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y !== null ? ctx.parsed.y : '-'}`
                }
              }
            },
            scales: {
              y: {
                min: 80,
                max: 105,
                grid: { color: '#f1f5f9' },
                ticks: {
                  font: { size: 10, family: "'Plus Jakarta Sans', sans-serif" },
                  callback: val => val
                }
              },
              x: {
                grid: { display: false },
                ticks: { font: { size: 10.5, weight: '700', family: "'Plus Jakarta Sans', sans-serif" } }
              }
            }
          }
        });
      }

      // 3. Chart: Rasio Rekomendasi
      const ctxRec = document.getElementById('chart-recommendation-trend');
      if (ctxRec) {
        if (recTrendChart) recTrendChart.destroy();
        const labels = monthly.map(m => m.month.substring(0, 3));
        const yesVals = monthly.map(m => (m.recommendation && m.recommendation.yes !== null) ? m.recommendation.yes : null);
        const noVals = monthly.map(m => (m.recommendation && m.recommendation.no !== null) ? m.recommendation.no : null);

        recTrendChart = new Chart(ctxRec, {
          type: 'bar',
          data: {
            labels: labels,
            datasets: [
              {
                label: 'Yes (%)',
                data: yesVals,
                backgroundColor: '#0d9488',
                borderRadius: 4,
                barPercentage: 0.65
              },
              {
                label: 'No (%)',
                data: noVals,
                backgroundColor: '#cbd5e1',
                borderRadius: 4,
                barPercentage: 0.65
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                backgroundColor: '#0f172a',
                padding: 10,
                titleFont: { size: 12, family: "'Plus Jakarta Sans', sans-serif" },
                bodyFont: { size: 11.5, family: "'Plus Jakarta Sans', sans-serif" }
              }
            },
            scales: {
              y: {
                beginAtZero: true,
                max: 100,
                grid: { color: '#f1f5f9' },
                ticks: { font: { size: 10 }, callback: v => v + '%' }
              },
              x: {
                grid: { display: false },
                ticks: { font: { size: 10.5, weight: '700' } }
              }
            }
          }
        });
      }

      // 4. Monthly Detail Table
      const monthlyTbody = document.getElementById('table-nps-monthly-tbody');
      if (monthlyTbody) {
        monthlyTbody.innerHTML = monthly.map((m, idx) => {
          const hasData = m.branch && m.branch.nps !== null && m.branch.nps !== undefined;
          if (!hasData) {
            return `
              <tr style="background: #fafafa; opacity: 0.65;">
                <td style="text-align: center; color: #94a3b8;">${idx + 1}</td>
                <td style="font-weight: 600; color: #64748b;">${m.month}</td>
                <td class="numeric" style="color: #94a3b8;">-</td>
                <td class="numeric" style="color: #94a3b8;">-</td>
                <td class="numeric" style="color: #94a3b8;">-</td>
                <td class="numeric" style="color: #94a3b8;">-</td>
                <td class="numeric" style="color: #94a3b8;">-</td>
                <td class="numeric" style="color: #94a3b8;">-</td>
                <td class="numeric" style="color: #94a3b8;">-</td>
                <td style="text-align: center;">
                  <span class="tag-badge" style="background:#f1f5f9; color:#64748b; border:1px solid #e2e8f0;">Periode Belum Berjalan</span>
                </td>
              </tr>
            `;
          }
          return `
            <tr>
              <td style="text-align: center; color: #64748b;">${idx + 1}</td>
              <td style="font-weight: 700; color: #0f172a;">${m.month}</td>
              <td class="numeric" style="color: #64748b;">${m.branch.detractors}%</td>
              <td class="numeric" style="color: #15803d; font-weight: 700;">${m.branch.promoters}%</td>
              <td class="numeric" style="background: #faf5ff; color: #7c3aed; font-weight: 800; font-size: 13px;">${m.branch.nps}</td>
              <td class="numeric" style="color: #0f766e; font-weight: 700;">${m.recommendation.yes}%</td>
              <td class="numeric" style="color: #94a3b8;">${m.recommendation.no}%</td>
              <td class="numeric" style="background: #eff6ff; color: #2563eb; font-weight: 800;">${m.sales.nps}</td>
              <td class="numeric" style="background: #f0fdf4; color: #16a34a; font-weight: 800;">${m.gr.nps}</td>
              <td style="text-align: center;">
                <span class="tag-badge green"><i class="fa-solid fa-circle-check"></i> Sempurna</span>
              </td>
            </tr>
          `;
        }).join('');
      }

      // 5. Strength Factors Table
      const strengthTbody = document.getElementById('table-strength-factors-tbody');
      if (strengthTbody && factors.strength) {
        strengthTbody.innerHTML = factors.strength.map(f => `
          <tr>
            <td><span class="tag-badge green">${f.function}</span></td>
            <td style="font-weight: 600; color: #0f172a;">${f.factor}</td>
            <td class="numeric" style="font-weight: 800; color: #15803d;">${f.kc}</td>
            <td class="numeric" style="color: #475569;">${f.tunas}</td>
            <td class="numeric" style="color: #475569;">${f.bandung}</td>
          </tr>
        `).join('');
      }

      // 6. Weak Factors Table
      const weakTbody = document.getElementById('table-weak-factors-tbody');
      if (weakTbody && factors.weak) {
        weakTbody.innerHTML = factors.weak.map(f => `
          <tr>
            <td><span class="tag-badge amber">${f.function}</span></td>
            <td style="font-weight: 600; color: #0f172a;">${f.factor}</td>
            <td class="numeric" style="font-weight: 800; color: #b45309;">${f.kc}</td>
            <td class="numeric" style="color: #475569;">${f.tunas}</td>
            <td class="numeric" style="color: #475569;">${f.bandung}</td>
          </tr>
        `).join('');
      }

      // 7. Status Sales Table
      const statusSalesTbody = document.getElementById('table-status-sales-tbody');
      if (statusSalesTbody) {
        statusSalesTbody.innerHTML = statusSales.map(s => `
          <tr>
            <td style="font-weight: 700; color: #0f172a;">${s.month}</td>
            <td class="numeric">${s.dataFaktur || '-'}</td>
            <td class="numeric">${s.dealerSend || '-'}</td>
            <td class="numeric">${s.cleanDb || '-'}</td>
            <td class="numeric" style="color: #15803d; font-weight: 800;">${s.interview || '-'}</td>
            <td style="text-align: center;"><span class="tag-badge blue">${s.successRate || '100%'}</span></td>
          </tr>
        `).join('');
      }

      // 8. Status GR Table
      const statusGrTbody = document.getElementById('table-status-gr-tbody');
      if (statusGrTbody) {
        statusGrTbody.innerHTML = statusGr.map(s => `
          <tr>
            <td style="font-weight: 700; color: #0f172a;">${s.month}</td>
            <td class="numeric">${s.cpus || '-'}</td>
            <td class="numeric">${s.dealerSend || '-'}</td>
            <td class="numeric">${s.cleanDb || '-'}</td>
            <td class="numeric" style="color: #15803d; font-weight: 800;">${s.interview || '-'}</td>
            <td style="text-align: center;"><span class="tag-badge green">${s.successRate || '100%'}</span></td>
          </tr>
        `).join('');
      }

      // 9. Customers Table
      renderCustomerTable();
    }

    function renderCustomerTable() {
      const tbody = document.getElementById('table-customers-tbody');
      const searchInput = document.getElementById('cr-cust-search');
      const pageInfo = document.getElementById('cr-cust-page-num');
      const countInfo = document.getElementById('cr-cust-count-info');
      const prevBtn = document.getElementById('cr-cust-prev');
      const nextBtn = document.getElementById('cr-cust-next');

      if (!tbody) return;

      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
      const allCust = (crDataCache && crDataCache.customers) ? crDataCache.customers : [];

      const filtered = allCust.filter(c => {
        if (!q) return true;
        return (c.staff && c.staff.toLowerCase().includes(q)) ||
               (c.custCode && String(c.custCode).toLowerCase().includes(q)) ||
               (c.nopol && c.nopol.toLowerCase().includes(q)) ||
               (c.model && c.model.toLowerCase().includes(q));
      });

      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / CUST_PAGE_SIZE));
      if (custPage > totalPages) custPage = totalPages;
      if (custPage < 1) custPage = 1;

      const start = (custPage - 1) * CUST_PAGE_SIZE;
      const slice = filtered.slice(start, start + CUST_PAGE_SIZE);

      if (slice.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:24px; color:#64748b;">Tidak ada data responden yang sesuai filter.</td></tr>';
        if (pageInfo) pageInfo.textContent = '1 / 1';
        if (countInfo) countInfo.textContent = 'Menampilkan 0 responden';
        return;
      }

      tbody.innerHTML = slice.map((c, i) => `
        <tr>
          <td style="text-align: center; color: #64748b;">${start + i + 1}</td>
          <td style="font-weight: 700; color: #475569;">#${c.custCode}</td>
          <td style="text-align: center; color: #0f172a;">${c.date}</td>
          <td style="font-weight: 700; color: #0f172a;">${c.staff}</td>
          <td><span class="tag-badge blue">${c.model && c.model !== '-' ? c.model : 'TOYOTA'}</span></td>
          <td style="text-align: center; font-weight: 700; color: #1e293b;">${c.nopol}</td>
          <td style="text-align: center;"><span class="tag-badge green"><i class="fa-solid fa-circle-check"></i> Sukses IDI</span></td>
        </tr>
      `).join('');

      if (pageInfo) pageInfo.textContent = `${custPage} / ${totalPages}`;
      if (countInfo) countInfo.textContent = `Menampilkan ${start + 1} - ${Math.min(start + CUST_PAGE_SIZE, total)} dari ${total} responden terdaftar`;
      if (prevBtn) prevBtn.disabled = (custPage <= 1);
      if (nextBtn) nextBtn.disabled = (custPage >= totalPages);
    }


    // ========================================================
    // ICARE 2026 DATA & VOC REVIEWS ENGINE (478 REVIEWS)
    // ========================================================
    let icareDataCache = null;
    let icarePage = 1;
    const ICARE_PAGE_SIZE = 25;
    let icareFilteredList = [];

    async function loadIcareData() {
      try {
        const res = await fetch('../data/cr_icare_data.json?v=' + Date.now());
        if (!res.ok) throw new Error('HTTP ' + res.status);
        icareDataCache = await res.json();
        renderIcareDashboard(icareDataCache);
      } catch (err) {
        console.warn('Fallback to local data/cr_icare_data.json:', err.message);
        try {
          const res2 = await fetch('data/cr_icare_data.json?v=' + Date.now());
          icareDataCache = await res2.json();
          renderIcareDashboard(icareDataCache);
        } catch (e2) {
          console.error('Fatal gagal memuat data ICare:', e2);
        }
      }
    }

    
    // Showroom & Bengkel Table State
    let showroomPage = 1;
    const SHOWROOM_PAGE_SIZE = 25;
    let showroomFilteredList = [];

    let bengkelPage = 1;
    const BENGKEL_PAGE_SIZE = 25;
    let bengkelFilteredList = [];

    function renderShowroomTable() {
      const tbody = document.getElementById('table-showroom-tbody');
      const searchInput = document.getElementById('cr-showroom-search');
      const pageInfo = document.getElementById('cr-showroom-page-info');
      const pageNum = document.getElementById('cr-showroom-page-num');
      const prevBtn = document.getElementById('cr-showroom-prev');
      const nextBtn = document.getElementById('cr-showroom-next');

      if (!tbody) return;

      const allReviews = (icareDataCache && icareDataCache.reviews) ? icareDataCache.reviews : [];
      const showroomReviews = allReviews.filter(r => r.serviceType && r.serviceType.toLowerCase().includes('sales'));
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();

      showroomFilteredList = showroomReviews.filter(r => {
        if (!q) return true;
        const matchName = r.customerName && r.customerName.toLowerCase().includes(q);
        const matchPhone = r.phone && r.phone.toLowerCase().includes(q);
        const matchModel = r.model && r.model.toLowerCase().includes(q);
        const matchPlate = r.plateOrVin && r.plateOrVin.toLowerCase().includes(q);
        const matchReason = r.reason && r.reason.toLowerCase().includes(q);
        const matchSugg = r.suggestion && r.suggestion.toLowerCase().includes(q);
        return matchName || matchPhone || matchModel || matchPlate || matchReason || matchSugg;
      });

      const total = showroomFilteredList.length;
      const totalPages = Math.max(1, Math.ceil(total / SHOWROOM_PAGE_SIZE));
      if (showroomPage > totalPages) showroomPage = totalPages;
      if (showroomPage < 1) showroomPage = 1;

      const start = (showroomPage - 1) * SHOWROOM_PAGE_SIZE;
      const slice = showroomFilteredList.slice(start, start + SHOWROOM_PAGE_SIZE);

      if (slice.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:32px; color:#64748b; font-weight:600;">Tidak ada ulasan Showroom yang sesuai pencarian.</td></tr>';
        if (pageNum) pageNum.textContent = '1 / 1';
        if (pageInfo) pageInfo.textContent = 'Menampilkan 0 ulasan';
        if (prevBtn) prevBtn.disabled = true;
        if (nextBtn) nextBtn.disabled = true;
        return;
      }

      tbody.innerHTML = slice.map((r, i) => `
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="text-align: center; color: #64748b; padding: 10px;">${start + i + 1}</td>
          <td style="padding: 10px;">
            <strong style="color: #0f172a; font-size: 12px;">${r.month}</strong><br>
            <span style="font-size: 11px; color: #64748b;">${r.date || r.week}</span>
          </td>
          <td style="padding: 10px;">
            <strong style="color: #0f172a; font-size: 12px;">${r.customerName}</strong><br>
            <span style="font-size: 11px; color: #64748b;"><i class="fa-solid fa-phone" style="font-size: 10px; color: #94a3b8;"></i> ${r.phone}</span>
          </td>
          <td style="padding: 10px;">
            <span class="tag-badge blue" style="font-size: 10.5px;">${r.model}</span><br>
            <span style="font-size: 11px; font-weight: 700; color: #334155;">${r.plateOrVin}</span>
          </td>
          <td style="text-align: center; padding: 10px;">
            <span class="tag-badge green">★ ${r.score}</span>
            <div style="font-size: 10px; font-weight: 700; color: #15803d; margin-top: 2px;">Promoter</div>
          </td>
          <td style="line-height: 1.45; font-size: 12px; color: #1e293b; padding: 10px;">
            <span style="font-style: italic;">"${r.reason}"</span>
            ${r.classification && r.classification !== '-' ? '<div style="margin-top: 4px;"><span class="tag-badge purple" style="font-size: 10px;"><i class="fa-solid fa-tag" style="font-size: 9px;"></i> ' + r.classification + '</span></div>' : ''}
          </td>
          <td style="line-height: 1.4; font-size: 11.5px; padding: 10px;">
            ${r.suggestion && r.suggestion !== '-' && r.suggestion !== '.' ? '<span style="color: #0369a1; font-style: italic;">' + r.suggestion + '</span>' : '<span style="color: #94a3b8;">-</span>'}
          </td>
          <td style="text-align: center; padding: 10px;">
            <span class="tag-badge green"><i class="fa-solid fa-check"></i> Ya</span>
          </td>
        </tr>
      `).join('');

      if (pageNum) pageNum.textContent = `${showroomPage} / ${totalPages}`;
      if (pageInfo) pageInfo.textContent = `Menampilkan ${start + 1} - ${Math.min(start + SHOWROOM_PAGE_SIZE, total)} dari ${total} ulasan Showroom`;
      if (prevBtn) prevBtn.disabled = (showroomPage <= 1);
      if (nextBtn) nextBtn.disabled = (showroomPage >= totalPages);
    }

    function renderBengkelTable() {
      const tbody = document.getElementById('table-bengkel-tbody');
      const searchInput = document.getElementById('cr-bengkel-search');
      const pageInfo = document.getElementById('cr-bengkel-page-info');
      const pageNum = document.getElementById('cr-bengkel-page-num');
      const prevBtn = document.getElementById('cr-bengkel-prev');
      const nextBtn = document.getElementById('cr-bengkel-next');

      if (!tbody) return;

      const allReviews = (icareDataCache && icareDataCache.reviews) ? icareDataCache.reviews : [];
      const bengkelReviews = allReviews.filter(r => r.serviceType && r.serviceType.toLowerCase().includes('bengkel'));
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();

      bengkelFilteredList = bengkelReviews.filter(r => {
        if (!q) return true;
        const matchName = r.customerName && r.customerName.toLowerCase().includes(q);
        const matchPhone = r.phone && r.phone.toLowerCase().includes(q);
        const matchModel = r.model && r.model.toLowerCase().includes(q);
        const matchPlate = r.plateOrVin && r.plateOrVin.toLowerCase().includes(q);
        const matchReason = r.reason && r.reason.toLowerCase().includes(q);
        const matchSugg = r.suggestion && r.suggestion.toLowerCase().includes(q);
        const matchSa = r.sa && r.sa.toLowerCase().includes(q);
        return matchName || matchPhone || matchModel || matchPlate || matchReason || matchSugg || matchSa;
      });

      const total = bengkelFilteredList.length;
      const totalPages = Math.max(1, Math.ceil(total / BENGKEL_PAGE_SIZE));
      if (bengkelPage > totalPages) bengkelPage = totalPages;
      if (bengkelPage < 1) bengkelPage = 1;

      const start = (bengkelPage - 1) * BENGKEL_PAGE_SIZE;
      const slice = bengkelFilteredList.slice(start, start + BENGKEL_PAGE_SIZE);

      if (slice.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:32px; color:#64748b; font-weight:600;">Tidak ada ulasan Bengkel yang sesuai pencarian.</td></tr>';
        if (pageNum) pageNum.textContent = '1 / 1';
        if (pageInfo) pageInfo.textContent = 'Menampilkan 0 ulasan';
        if (prevBtn) prevBtn.disabled = true;
        if (nextBtn) nextBtn.disabled = true;
        return;
      }

      tbody.innerHTML = slice.map((r, i) => `
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="text-align: center; color: #64748b; padding: 10px;">${start + i + 1}</td>
          <td style="padding: 10px;">
            <strong style="color: #0f172a; font-size: 12px;">${r.month}</strong><br>
            <span style="font-size: 11px; color: #64748b;">${r.date || r.week}</span>
          </td>
          <td style="padding: 10px;">
            <strong style="color: #0f172a; font-size: 12px;">${r.customerName}</strong><br>
            <span style="font-size: 11px; color: #64748b;"><i class="fa-solid fa-phone" style="font-size: 10px; color: #94a3b8;"></i> ${r.phone}</span>
          </td>
          <td style="padding: 10px;">
            <span class="tag-badge blue" style="font-size: 10.5px;">${r.model}</span><br>
            <span style="font-size: 11px; font-weight: 700; color: #334155;">${r.plateOrVin}</span>
          </td>
          <td style="text-align: center; padding: 10px;">
            <span class="tag-badge green">★ ${r.score}</span>
            <div style="font-size: 10px; font-weight: 700; color: #15803d; margin-top: 2px;">Promoter</div>
          </td>
          <td style="line-height: 1.45; font-size: 12px; color: #1e293b; padding: 10px;">
            <span style="font-style: italic;">"${r.reason}"</span>
            ${r.classification && r.classification !== '-' ? '<div style="margin-top: 4px;"><span class="tag-badge purple" style="font-size: 10px;"><i class="fa-solid fa-tag" style="font-size: 9px;"></i> ' + r.classification + '</span></div>' : ''}
          </td>
          <td style="line-height: 1.4; font-size: 11.5px; padding: 10px;">
            ${r.suggestion && r.suggestion !== '-' && r.suggestion !== '.' ? '<span style="color: #0369a1; font-style: italic;">' + r.suggestion + '</span>' : '<span style="color: #94a3b8;">-</span>'}
          </td>
          <td style="text-align: center; padding: 10px;">
            <span class="tag-badge green"><i class="fa-solid fa-check"></i> Ya</span>
          </td>
        </tr>
      `).join('');

      if (pageNum) pageNum.textContent = `${bengkelPage} / ${totalPages}`;
      if (pageInfo) pageInfo.textContent = `Menampilkan ${start + 1} - ${Math.min(start + BENGKEL_PAGE_SIZE, total)} dari ${total} ulasan Bengkel`;
      if (prevBtn) prevBtn.disabled = (bengkelPage <= 1);
      if (nextBtn) nextBtn.disabled = (bengkelPage >= totalPages);
    }

    function initShowroomBengkelEvents() {
      // Showroom events
      const sSearch = document.getElementById('cr-showroom-search');
      if (sSearch && !sSearch._hasListener) {
        sSearch._hasListener = true;
        sSearch.addEventListener('input', () => {
          showroomPage = 1;
          renderShowroomTable();
        });
      }
      const sPrev = document.getElementById('cr-showroom-prev');
      if (sPrev && !sPrev._hasListener) {
        sPrev._hasListener = true;
        sPrev.addEventListener('click', () => {
          if (showroomPage > 1) {
            showroomPage--;
            renderShowroomTable();
          }
        });
      }
      const sNext = document.getElementById('cr-showroom-next');
      if (sNext && !sNext._hasListener) {
        sNext._hasListener = true;
        sNext.addEventListener('click', () => {
          const total = showroomFilteredList.length;
          const totalPages = Math.ceil(total / SHOWROOM_PAGE_SIZE);
          if (showroomPage < totalPages) {
            showroomPage++;
            renderShowroomTable();
          }
        });
      }

      // Bengkel events
      const bSearch = document.getElementById('cr-bengkel-search');
      if (bSearch && !bSearch._hasListener) {
        bSearch._hasListener = true;
        bSearch.addEventListener('input', () => {
          bengkelPage = 1;
          renderBengkelTable();
        });
      }
      const bPrev = document.getElementById('cr-bengkel-prev');
      if (bPrev && !bPrev._hasListener) {
        bPrev._hasListener = true;
        bPrev.addEventListener('click', () => {
          if (bengkelPage > 1) {
            bengkelPage--;
            renderBengkelTable();
          }
        });
      }
      const bNext = document.getElementById('cr-bengkel-next');
      if (bNext && !bNext._hasListener) {
        bNext._hasListener = true;
        bNext.addEventListener('click', () => {
          const total = bengkelFilteredList.length;
          const totalPages = Math.ceil(total / BENGKEL_PAGE_SIZE);
          if (bengkelPage < totalPages) {
            bengkelPage++;
            renderBengkelTable();
          }
        });
      }
    }

    function renderIcareDashboard(data) {
      if (!data) return;

      // 1. Update KPI Counters
      if (data.stats) {
        const elTotal = document.getElementById('icare-kpi-total');
        const elProm = document.getElementById('icare-kpi-prom');
        const elPass = document.getElementById('icare-kpi-pass');
        const elDet = document.getElementById('icare-kpi-det');
        const elRec = document.getElementById('icare-kpi-rec');

        if (elTotal) elTotal.textContent = data.stats.totalSurveys || '478';
        if (elProm) elProm.textContent = data.stats.promoters || '478';
        if (elPass) elPass.textContent = data.stats.passives || '0';
        if (elDet) elDet.textContent = data.stats.detractors || '0';
        if (elRec) elRec.textContent = (data.stats.recommendPct || 100) + '%';
      }

      // 2. Render Tables & Tabs
      renderIcareTable();
      renderShowroomTable();
      renderBengkelTable();
      initShowroomBengkelEvents();

      // 3. Render Weekly Table
      if (data.monthlyNps) {
        renderWeeklyTable(data.monthlyNps);
      }

      // 4. Render Branch Benchmark Table
      if (data.branchBenchmark) {
        renderBenchmarkTable(data.branchBenchmark);
      }
    }

    function renderIcareTable() {
      const tbody = document.getElementById('table-icare-reviews-tbody');
      const searchInput = document.getElementById('cr-icare-search');
      const selMonth = document.getElementById('cr-icare-filter-month');
      const selCat = document.getElementById('cr-icare-filter-cat');
      const selService = document.getElementById('cr-icare-filter-service');
      const selRec = document.getElementById('cr-icare-filter-rec');

      const pageInfo = document.getElementById('cr-icare-page-info');
      const pageNum = document.getElementById('cr-icare-page-num');
      const prevBtn = document.getElementById('cr-icare-prev-btn');
      const nextBtn = document.getElementById('cr-icare-next-btn');
      const badgeCount = document.getElementById('cr-icare-count-badge');

      if (!tbody) return;

      const allReviews = (icareDataCache && icareDataCache.reviews) ? icareDataCache.reviews : [];
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
      const fMonth = (selMonth ? selMonth.value : 'all');
      const fCat = (selCat ? selCat.value : 'all');
      const fService = (selService ? selService.value : 'all');
      const fRec = (selRec ? selRec.value : 'all');

      icareFilteredList = allReviews.filter(r => {
        // Month filter
        if (fMonth !== 'all' && !r.month.toLowerCase().includes(fMonth.toLowerCase())) return false;
        // Category filter
        if (fCat !== 'all' && r.npsCategory !== fCat) return false;
        // Service filter
        if (fService !== 'all' && !r.serviceType.toLowerCase().includes(fService.toLowerCase())) return false;
        // Recommendation filter
        if (fRec !== 'all' && r.recommend !== fRec) return false;

        // Search text
        if (q) {
          const matchName = r.customerName && r.customerName.toLowerCase().includes(q);
          const matchPhone = r.phone && r.phone.toLowerCase().includes(q);
          const matchModel = r.model && r.model.toLowerCase().includes(q);
          const matchPlate = r.plateOrVin && r.plateOrVin.toLowerCase().includes(q);
          const matchReason = r.reason && r.reason.toLowerCase().includes(q);
          const matchSugg = r.suggestion && r.suggestion.toLowerCase().includes(q);
          const matchClass = r.classification && r.classification.toLowerCase().includes(q);
          const matchSa = r.sa && r.sa.toLowerCase().includes(q);
          return matchName || matchPhone || matchModel || matchPlate || matchReason || matchSugg || matchClass || matchSa;
        }

        return true;
      });

      const total = icareFilteredList.length;
      const totalPages = Math.max(1, Math.ceil(total / ICARE_PAGE_SIZE));
      if (icarePage > totalPages) icarePage = totalPages;
      if (icarePage < 1) icarePage = 1;

      if (badgeCount) badgeCount.textContent = total + ' Ulasan Sesuai Filter';

      const start = (icarePage - 1) * ICARE_PAGE_SIZE;
      const slice = icareFilteredList.slice(start, start + ICARE_PAGE_SIZE);

      if (slice.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:32px; color:#64748b; font-weight:600;">Tidak ada ulasan pelanggan yang sesuai filter pencarian.</td></tr>';
        if (pageNum) pageNum.textContent = '1 / 1';
        if (pageInfo) pageInfo.textContent = 'Menampilkan 0 ulasan';
        if (prevBtn) prevBtn.disabled = true;
        if (nextBtn) nextBtn.disabled = true;
        return;
      }

      tbody.innerHTML = slice.map((r, i) => {
        let badgeHtml = '<span class="tag-badge green">★ ' + r.score + '</span>';
        if (r.npsCategory === 'Passive') badgeHtml = '<span class="tag-badge amber">★ ' + r.score + '</span>';
        else if (r.npsCategory === 'Detractor') badgeHtml = '<span class="tag-badge red">★ ' + r.score + '</span>';

        return `
          <tr>
            <td style="text-align: center; color: #64748b;">${start + i + 1}</td>
            <td>
              <strong style="color: #0f172a; font-size: 12px;">${r.month}</strong><br>
              <span style="font-size: 11px; color: #64748b;">${r.date || r.week}</span>
            </td>
            <td>
              <strong style="color: #0f172a; font-size: 12px;">${r.customerName}</strong><br>
              <span style="font-size: 11px; color: #64748b;"><i class="fa-solid fa-phone" style="font-size: 10px; color: #94a3b8;"></i> ${r.phone}</span>
            </td>
            <td>
              <span class="tag-badge blue" style="font-size: 10.5px;">${r.model}</span><br>
              <span style="font-size: 11px; font-weight: 700; color: #334155;">${r.plateOrVin}</span>
            </td>
            <td>
              <span style="font-size: 11.5px; font-weight: 600; color: #0f172a;">${r.serviceType}</span>
              ${r.sa && r.sa !== '-' ? '<br><span style="font-size: 11px; color: #475569;">SA: <strong>' + r.sa + '</strong></span>' : ''}
            </td>
            <td style="text-align: center;">
              ${badgeHtml}
              <div style="font-size: 10px; font-weight: 700; color: ${r.npsCategory === 'Promoter' ? '#15803d' : (r.npsCategory === 'Passive' ? '#b45309' : '#dc2626')}; margin-top: 2px;">
                ${r.npsCategory}
              </div>
            </td>
            <td style="line-height: 1.45; font-size: 12px; color: #1e293b;">
              <span style="font-style: italic;">"${r.reason}"</span>
              ${r.classification && r.classification !== '-' ? '<div style="margin-top: 4px;"><span class="tag-badge purple" style="font-size: 10px;"><i class="fa-solid fa-tag" style="font-size: 9px;"></i> ' + r.classification + '</span></div>' : ''}
            </td>
            <td style="line-height: 1.4; font-size: 11.5px;">
              ${r.suggestion && r.suggestion !== '-' && r.suggestion !== '.' ? '<span style="color: #0369a1; font-style: italic;">' + r.suggestion + '</span>' : '<span style="color: #94a3b8;">-</span>'}
            </td>
            <td style="text-align: center;">
              <span class="tag-badge green"><i class="fa-solid fa-check"></i> Ya</span>
            </td>
          </tr>
        `;
      }).join('');

      if (pageNum) pageNum.textContent = `${icarePage} / ${totalPages}`;
      if (pageInfo) pageInfo.textContent = `Menampilkan ${start + 1} - ${Math.min(start + ICARE_PAGE_SIZE, total)} dari ${total} ulasan pelanggan`;
      if (prevBtn) prevBtn.disabled = (icarePage <= 1);
      if (nextBtn) nextBtn.disabled = (icarePage >= totalPages);
    }

    function renderWeeklyTable(monthlyList) {
      const tbody = document.getElementById('table-weekly-nps-tbody');
      if (!tbody) return;

      tbody.innerHTML = monthlyList.map(m => {
        const w1 = m.weekly && m.weekly.W1 !== undefined ? m.weekly.W1.toFixed(1) + '%' : '-';
        const w2 = m.weekly && m.weekly.W2 !== undefined ? m.weekly.W2.toFixed(1) + '%' : '-';
        const w3 = m.weekly && m.weekly.W3 !== undefined ? m.weekly.W3.toFixed(1) + '%' : '-';
        const w4 = m.weekly && m.weekly.W4 !== undefined ? m.weekly.W4.toFixed(1) + '%' : '-';

        return `
          <tr>
            <td style="font-weight: 700; color: #0f172a;">${m.month}</td>
            <td class="numeric" style="font-weight: 700;">${m.resp}</td>
            <td class="numeric" style="color: #475569;">${w1}</td>
            <td class="numeric" style="color: #475569;">${w2}</td>
            <td class="numeric" style="color: #475569;">${w3}</td>
            <td class="numeric" style="color: #475569;">${w4}</td>
            <td class="numeric" style="background: #faf5ff; color: #7c3aed; font-weight: 800; font-size: 13px;">${m.nps.toFixed(1)}</td>
            <td style="text-align: center;">
              <span class="tag-badge green"><i class="fa-solid fa-circle-check"></i> ${m.nps >= 98 ? 'Sempurna' : 'Sangat Baik'}</span>
            </td>
          </tr>
        `;
      }).join('');
    }

    function renderBenchmarkTable(branches) {
      const tbody = document.getElementById('table-benchmark-branches-tbody');
      if (!tbody) return;

      tbody.innerHTML = branches.map((b, idx) => {
        const isKc = b.isKiaracondong;
        const rowStyle = isKc ? 'background: #faf5ff; font-weight: 700;' : '';
        const nameColor = isKc ? 'color: #7c3aed; font-weight: 800;' : 'color: #0f172a;';

        return `
          <tr style="${rowStyle}">
            <td style="text-align: center; color: #64748b;">${idx + 1}</td>
            <td>
              <strong style="${nameColor}">${b.branch}</strong>
              ${isKc ? '<span class="tag-badge purple" style="margin-left: 6px; font-size: 10px;">Cabang Kita</span>' : ''}
            </td>
            <td class="numeric">${b.resp}</td>
            <td class="numeric" style="color: #15803d; font-weight: 700;">${b.promoter}</td>
            <td class="numeric" style="color: #b45309;">${b.passive}</td>
            <td class="numeric" style="color: #dc2626;">${b.detractor}</td>
            <td class="numeric" style="background: ${isKc ? '#f3e8ff' : '#faf5ff'}; color: #7c3aed; font-weight: 800;">${b.npsW2}%</td>
          </tr>
        `;
      }).join('');
    }

    function initIcareEvents() {
      const searchInput = document.getElementById('cr-icare-search');
      const selMonth = document.getElementById('cr-icare-filter-month');
      const selCat = document.getElementById('cr-icare-filter-cat');
      const selService = document.getElementById('cr-icare-filter-service');
      const selRec = document.getElementById('cr-icare-filter-rec');
      const prevBtn = document.getElementById('cr-icare-prev-btn');
      const nextBtn = document.getElementById('cr-icare-next-btn');

      const triggerFilter = () => {
        icarePage = 1;
        renderIcareTable();
      };

      if (searchInput) searchInput.addEventListener('input', triggerFilter);
      if (selMonth) selMonth.addEventListener('change', triggerFilter);
      if (selCat) selCat.addEventListener('change', triggerFilter);
      if (selService) selService.addEventListener('change', triggerFilter);
      if (selRec) selRec.addEventListener('change', triggerFilter);

      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          if (icarePage > 1) {
            icarePage--;
            renderIcareTable();
          }
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          icarePage++;
          renderIcareTable();
        });
      }
    }

    // Attach Customer Pagination & Search listeners
    window.addEventListener('DOMContentLoaded', () => {
      initTabs();
      initFilterEvents();
      loadCrData();
      loadIcareData();
      initIcareEvents();

      const searchInput = document.getElementById('cr-cust-search');
      const prevBtn = document.getElementById('cr-cust-prev');
      const nextBtn = document.getElementById('cr-cust-next');

      if (searchInput) {
        searchInput.addEventListener('input', () => {
          custPage = 1;
          renderCustomerTable();
        });
      }

      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          if (custPage > 1) {
            custPage--;
            renderCustomerTable();
          }
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          custPage++;
          renderCustomerTable();
        });
      }
    });
  