/**
 * cr_mtoyota.js - Modul M-Toyota (Sales Only) di Dashboard CR
 * Sumber data: /api/one-account (Sheet 9_ONE_ACCOUNT_ID / Sales VDO) dengan fallback ../data/one_account_data.json
 */
(function () {
  'use strict';

  let oaData = null;
  let chartMonthly = null;
  let chartStatus = null;

  const SALES_SPV_MAP = {
    'REGYAWAN KURNIA': 'FERYANTO', 'RAHMAWATI': 'FERYANTO', 'ERICK JANUAR LISAPALY': 'FERYANTO',
    'YANI ANDRIYANI': 'FERYANTO', 'JAJANG NURJAMAN': 'FERYANTO', 'DENO': 'FERYANTO',
    'DENI ALFIAN': 'FERYANTO', 'GALIH HARISTIANTO': 'FERYANTO', 'JUARNA KARMAN PUTRA': 'FERYANTO',
    'DADAN DARMADI': 'FERYANTO', 'FANI PERMANI': 'FERYANTO', 'NOFIA NURIFAH': 'FERYANTO',
    'REZA PAHLEVI PUTRA PRIBADI': 'FERYANTO', 'SENOAJI': 'FERYANTO', 'DEAN NUR IMAN': 'FERYANTO',
    'ISNA NURHAYATI': 'FERYANTO', 'AGTHY EIKA PRATIWI': 'FERYANTO', 'FREDERICK NEO KAIAMAN': 'FERYANTO',
    'DENI SETIAWAN': 'FERYANTO', 'WENDI KANDAYAN': 'FERYANTO',
    'YENI': 'ALVIN', 'RIZKI RISMAWAN': 'ALVIN', 'INDAH PITALOKA': 'ALVIN',
    'DERI NURSANDI': 'ALVIN', 'ANDRI JAYA LAKSANA': 'ALVIN', 'MUHAMMAD FADIL FAHMI RUSTANDI': 'ALVIN',
    'TOPIK HIDAYAT': 'ALVIN', 'DADI SOBARI': 'ALVIN', 'ARDIAN PURNAMA': 'ALVIN',
    'NOVA KHAIRUNNISA SUMARNA': 'ALVIN', 'AHMAD MAULANA': 'ALVIN', 'FADHIL MUHAMMAD': 'ALVIN',
    'LUVITA DAMAYANTI': 'ALVIN', 'RICO ADE SAPUTRA': 'ALVIN', 'ARIEF PRABOWO': 'ALVIN',
    'HINGKI ZULFIKAR': 'ALVIN', 'INTAN OCTAVIA': 'ALVIN', 'REVALDO PANJAITAN': 'ALVIN',
    'KHARISMA GALIH PUTRA': 'RIVA', 'RIDWAN MUSTOFA': 'RIVA', 'GIYONO': 'RIVA',
    'RIZAL SAEPUL ROHMAN': 'RIVA', 'RIDWAN EFENDI': 'RIVA', 'RIDWAN DWI AZHARI': 'RIVA',
    'SYAFRIL AGUNG SEFILA': 'RIVA', 'AGUS SUPARMAN': 'RIVA', 'SINTA MUSTIKA': 'RIVA',
    'NURI LESTARI KRISTIANTY': 'RIVA', 'RENI NURBAYANI': 'RIVA', 'BADII ADITIA': 'RIVA',
    'DIAN SITI NURWENDAH': 'RIVA', 'WULAN FITRI ANDRIYANI': 'RIVA', 'SHOVIA SYAFANY': 'RIVA'
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getRecordSpv(r) {
    if (!r) return '';
    if (r.spv) return String(r.spv).toUpperCase();
    const s = String(r.sales || '').trim().toUpperCase();
    if (SALES_SPV_MAP[s]) return SALES_SPV_MAP[s];
    for (const [key, spv] of Object.entries(SALES_SPV_MAP)) {
      if (s.includes(key) || key.includes(s)) return spv;
    }
    return '';
  }

  async function loadData(forceRefresh = false) {
    const syncIcon = document.getElementById('cr-oa-sync-icon');
    if (syncIcon && forceRefresh) syncIcon.style.animation = 'spin 1s linear infinite';

    let loaded = null;
    try {
      const url = '/api/one-account' + (forceRefresh ? '?refresh=1&_t=' + Date.now() : '?_t=' + Date.now());
      const res = await fetch(url);
      if (res.ok) loaded = await res.json();
    } catch (e) {
      console.warn('[CR M-Toyota] /api/one-account unavailable, trying fallback JSON:', e.message);
    }

    if (!loaded || !Array.isArray(loaded.records)) {
      try {
        const resLocal = await fetch('../data/one_account_data.json?v=' + Date.now());
        if (resLocal.ok) loaded = await resLocal.json();
      } catch (e2) {
        console.error('[CR M-Toyota] Failed to load fallback JSON:', e2);
      }
    }

    if (syncIcon) syncIcon.style.animation = '';

    if (loaded && Array.isArray(loaded.records)) {
      oaData = loaded;
      populateMonthFilter();
      renderAll();
    }
  }

  const MONTH_RANK = {
    Jan: 1, Feb: 2, Mar: 3, Apr: 4, Mei: 5, May: 5, Jun: 6,
    Jul: 7, Agu: 8, Aug: 8, Sep: 9, Okt: 10, Oct: 10, Nov: 11, Des: 12, Dec: 12
  };
  const MONTH_FULL_MAP = {
    Jan: 'Januari', Feb: 'Februari', Mar: 'Maret', Apr: 'April', Mei: 'Mei', May: 'Mei',
    Jun: 'Juni', Jul: 'Juli', Agu: 'Agustus', Aug: 'Agustus', Sep: 'September',
    Okt: 'Oktober', Oct: 'Oktober', Nov: 'November', Des: 'Desember', Dec: 'Desember'
  };

  function getMonthlyList() {
    if (!oaData || !oaData.monthly) return [];
    const list = Array.isArray(oaData.monthly)
      ? oaData.monthly.map(m => ({ month: m.month, monthName: m.monthName || MONTH_FULL_MAP[m.month] || m.month }))
      : Object.keys(oaData.monthly).map(k => ({ month: k, monthName: MONTH_FULL_MAP[k] || k }));
    return list.sort((a, b) => (MONTH_RANK[a.month] || 99) - (MONTH_RANK[b.month] || 99));
  }

  function populateMonthFilter() {
    const monthEl = document.getElementById('cr-oa-filter-month');
    if (!monthEl || !oaData) return;
    const months = getMonthlyList();
    const prev = monthEl.value || 'all';
    monthEl.innerHTML = '<option value="all">Semua Bulan (YTD)</option>' +
      months.map(m => `<option value="${escapeHtml(m.month)}">${escapeHtml(m.monthName || m.month)}</option>`).join('');
    if ([...monthEl.options].some(o => o.value === prev)) monthEl.value = prev;
  }

  function getFilteredRecords() {
    if (!oaData || !Array.isArray(oaData.records)) return [];
    const spvVal = document.getElementById('cr-oa-filter-spv')?.value || 'all';
    const monthVal = document.getElementById('cr-oa-filter-month')?.value || 'all';
    const statusVal = document.getElementById('cr-oa-filter-status')?.value || 'all';
    const q = (document.getElementById('cr-search-oa')?.value || '').trim().toLowerCase();

    return oaData.records.filter(r => {
      if (spvVal !== 'all') {
        const spv = getRecordSpv(r);
        if (!spv.includes(spvVal.toUpperCase())) return false;
      }
      if (monthVal !== 'all' && r.month !== monthVal) return false;
      if (statusVal !== 'all' && (r.status || '').toUpperCase() !== statusVal.toUpperCase()) return false;
      if (q) {
        const hay = `${r.customer || ''} ${r.chassis || ''} ${r.sales || ''} ${r.vdo || ''} ${r.spk || ''} ${r.one_account_id || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderAll() {
    if (!oaData || !Array.isArray(oaData.records)) return;
    const spvVal = document.getElementById('cr-oa-filter-spv')?.value || 'all';
    const monthVal = document.getElementById('cr-oa-filter-month')?.value || 'all';

    // Scoped records for KPIs (respect SPV & Month, ignore status/search)
    const scopedRecs = oaData.records.filter(r => {
      if (spvVal !== 'all' && !getRecordSpv(r).includes(spvVal.toUpperCase())) return false;
      if (monthVal !== 'all' && r.month !== monthVal) return false;
      return true;
    });

    const total = scopedRecs.length;
    const registered = scopedRecs.filter(r => (r.status || '').toUpperCase() === 'TERDAFTAR').length;
    const pending = total - registered;
    const rate = total > 0 ? ((registered / total) * 100).toFixed(1) : '0.0';
    const pendingPct = total > 0 ? ((pending / total) * 100).toFixed(1) : '0.0';

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('cr-oa-kpi-total', total.toLocaleString('id-ID'));
    setTxt('cr-oa-kpi-registered', registered.toLocaleString('id-ID'));
    setTxt('cr-oa-kpi-rate-badge', `${rate}% Adopsi`);
    setTxt('cr-oa-kpi-pending', pending.toLocaleString('id-ID'));
    setTxt('cr-oa-kpi-pending-pct', `${pendingPct}% Pending`);
    setTxt('cr-oa-monthly-avg-badge', `${rate}% Rata-rata`);
    setTxt('cr-oa-status-total-badge', `${registered.toLocaleString('id-ID')} Terdaftar`);

    // Latest month KPI
    const monthlyList = getMonthlyList();
    const latestM = monthlyList[monthlyList.length - 1];
    if (latestM) {
      const mRecs = oaData.records.filter(r => r.month === latestM.month && (spvVal === 'all' || getRecordSpv(r).includes(spvVal.toUpperCase())));
      const mTot = mRecs.length;
      const mReg = mRecs.filter(r => (r.status || '').toUpperCase() === 'TERDAFTAR').length;
      const mRate = mTot > 0 ? ((mReg / mTot) * 100).toFixed(1) : '0.0';
      setTxt('cr-oa-kpi-latest-rate', `${mRate}%`);
      setTxt('cr-oa-kpi-latest-label', `${latestM.monthName || latestM.month} 2026`);
      setTxt('cr-oa-kpi-latest-detail', `${mReg} Terdaftar dari ${mTot} Unit Delivery`);
    }

    // Charts
    if (typeof Chart !== 'undefined') {
      const mLabels = monthlyList.map(m => m.month);
      const mRegData = monthlyList.map(m => oaData.records.filter(r => r.month === m.month && (spvVal === 'all' || getRecordSpv(r).includes(spvVal.toUpperCase())) && (r.status || '').toUpperCase() === 'TERDAFTAR').length);
      const mPendData = monthlyList.map(m => oaData.records.filter(r => r.month === m.month && (spvVal === 'all' || getRecordSpv(r).includes(spvVal.toUpperCase())) && (r.status || '').toUpperCase() !== 'TERDAFTAR').length);

      const ctxM = document.getElementById('chart-cr-oa-monthly');
      if (ctxM) {
        if (chartMonthly) chartMonthly.destroy();
        chartMonthly = new Chart(ctxM, {
          type: 'bar',
          data: {
            labels: mLabels,
            datasets: [
              { label: 'Terdaftar M-Toyota', data: mRegData, backgroundColor: '#10b981', borderRadius: 4 },
              { label: 'Belum Daftar / Pending', data: mPendData, backgroundColor: '#ef4444', borderRadius: 4 }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              x: { stacked: true, grid: { display: false } },
              y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }
            },
            plugins: {
              legend: { position: 'top', labels: { font: { size: 11, weight: 'bold' } } },
              datalabels: { display: false }
            }
          }
        });
      }

      const ctxS = document.getElementById('chart-cr-oa-status');
      if (ctxS) {
        if (chartStatus) chartStatus.destroy();
        chartStatus = new Chart(ctxS, {
          type: 'doughnut',
          data: {
            labels: ['Terdaftar M-Toyota', 'Belum Daftar'],
            datasets: [{
              data: [registered, pending],
              backgroundColor: ['#10b981', '#ef4444'],
              borderWidth: 2,
              borderColor: '#ffffff'
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '64%',
            plugins: {
              legend: { position: 'bottom', labels: { font: { size: 11, weight: 'bold' } } }
            }
          }
        });
      }
    }

    // Table
    const filtered = getFilteredRecords();
    setTxt('cr-oa-table-record-count', `Menampilkan ${filtered.length} dari ${oaData.records.length} data delivery VDO Sales`);
    const tbody = document.getElementById('cr-oa-tbody');
    if (tbody) {
      const slice = filtered.slice(0, 150);
      if (slice.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:24px;color:#64748b;">Tidak ada data M-Toyota Sales yang cocok dengan filter.</td></tr>';
      } else {
        tbody.innerHTML = slice.map((r, i) => {
          const isReg = (r.status || '').toUpperCase() === 'TERDAFTAR';
          return `
            <tr>
              <td style="text-align:center;font-weight:700;">${i + 1}</td>
              <td style="text-align:center;"><span class="tag-badge blue">${escapeHtml(r.month || '-')}</span></td>
              <td style="font-family:monospace;font-size:11px;">${escapeHtml(r.vdo || '-')}</td>
              <td>${escapeHtml(r.delivery_date || r.deliveryDate || '-')}</td>
              <td style="font-family:monospace;font-size:11px;">${escapeHtml(r.spk || '-')}</td>
              <td style="font-family:monospace;font-size:11px;">${escapeHtml(r.chassis || '-')}</td>
              <td style="font-weight:700;color:#0f172a;">${escapeHtml(r.customer || '-')}</td>
              <td>${escapeHtml(r.sales || '-')}</td>
              <td style="text-align:center;"><span class="tag-badge ${isReg ? 'green' : 'red'}">${escapeHtml(r.status || '-')}</span></td>
              <td style="font-family:monospace;font-size:11px;">${escapeHtml(r.one_account_id || r.oneAccountId || '-')}</td>
            </tr>
          `;
        }).join('');
      }
    }
  }

  function bindEvents() {
    ['cr-oa-filter-spv', 'cr-oa-filter-month', 'cr-oa-filter-status'].forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.dataset.bound) {
        el.dataset.bound = '1';
        el.addEventListener('change', renderAll);
      }
    });

    const searchEl = document.getElementById('cr-search-oa');
    if (searchEl && !searchEl.dataset.bound) {
      searchEl.dataset.bound = '1';
      searchEl.addEventListener('input', renderAll);
    }

    const syncBtn = document.getElementById('btn-sync-cr-oa');
    if (syncBtn && !syncBtn.dataset.bound) {
      syncBtn.dataset.bound = '1';
      syncBtn.addEventListener('click', () => loadData(true));
    }

    const tabBtn = document.querySelector('[data-target="pane-cr-mtoyota"]');
    if (tabBtn && !tabBtn.dataset.crOaBound) {
      tabBtn.dataset.crOaBound = '1';
      tabBtn.addEventListener('click', () => {
        setTimeout(() => {
          if (!oaData) loadData(false);
          else renderAll();
        }, 60);
      });
    }
  }

  function init() {
    bindEvents();
    loadData(false);
  }

  window.CrMtoyota = { init, reload: () => loadData(true) };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

