/**
 * CR CUSTOMER PROFILING MODULE
 * Live synced from Google Sheets: 1OZfxVhWvgGo2HVI8RQ8PwTiNXKcAnHp3SKCoSdCdeCQ
 */
(function () {
  'use strict';

  const API_URL = '/api/market-issues?__customer_profiling=1';
  let allRecords = [];
  let filteredRecords = [];
  let loaded = false;
  const cpCharts = {};

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normGen(raw) {
    const s = String(raw || '').toLowerCase();
    if (s.includes('milenial') || s.includes('generasi y')) return 'Milenial (Gen Y)';
    if (s.includes('generasi x') || s.includes('gen x')) return 'Generasi X';
    if (s.includes('generasi z') || s.includes('gen z')) return 'Generasi Z';
    if (s.includes('boomer')) return 'Baby Boomer';
    if (!s || s === '-' || s.includes('tidak ada')) return 'Lainnya / Belum Ada';
    return raw.trim();
  }

  function normMotive(raw) {
    const s = String(raw || '').toLowerCase();
    if (s.includes('menambah') || s.includes('additional')) return 'Additional Unit';
    if (s.includes('mengganti') || s.includes('replacement')) return 'Replacement';
    if (s.includes('keluarga')) return 'Untuk Keluarga';
    if (s.includes('upgrade')) return 'Upgrade Tipe';
    if (s.includes('bisnis') || s.includes('usaha')) return 'Kebutuhan Bisnis';
    if (!s || s === '-' || s.includes('belum menentukan')) return 'Lainnya / Belum';
    return raw.trim();
  }

  function normModel(raw) {
    const s = String(raw || '').toUpperCase().trim();
    if (!s || s === '-') return 'Lainnya';
    if (s.includes('ZENIX') && (s.includes('HV') || s.includes('HEV') || s.includes('HYBRID'))) return 'Innova Zenix Hybrid';
    if (s.includes('ZENIX')) return 'Innova Zenix';
    if (s.includes('REBORN') || s.includes('INNOVA')) return 'Innova Reborn';
    if (s.includes('VELOZ')) return 'Veloz';
    if (s.includes('AVANZA')) return 'Avanza';
    if (s.includes('CALYA')) return 'Calya';
    if (s.includes('RAIZE')) return 'Raize';
    if (s.includes('RUSH')) return 'Rush';
    if (s.includes('AGYA')) return 'Agya';
    if (s.includes('HIACE')) return 'Hiace';
    if (s.includes('HILUX')) return 'Hilux';
    if (s.includes('FORTUNER')) return 'Fortuner';
    if (s.includes('ALPHARD')) return 'Alphard';
    if (s.includes('YARIS')) return 'Yaris';
    return raw.trim();
  }

  function destroyCpChart(key) {
    if (cpCharts[key]) {
      try { cpCharts[key].destroy(); } catch (e) {}
      cpCharts[key] = null;
    }
  }

  function applyFilters() {
    const q = ((document.getElementById('cp-search-input') || {}).value || '').trim().toLowerCase();
    const spkF = (document.getElementById('cp-filter-spk') || {}).value || 'ALL';
    const genF = (document.getElementById('cp-filter-gender') || {}).value || 'ALL';
    const payF = (document.getElementById('cp-filter-payment') || {}).value || 'ALL';

    filteredRecords = allRecords.filter(r => {
      const spkLow = (r.spkStatus || '').toLowerCase();
      if (spkF === 'SUDAH' && !spkLow.includes('sudah')) return false;
      if (spkF === 'BELUM' && spkLow.includes('sudah')) return false;

      const gLow = (r.gender || '').toLowerCase();
      if (genF === 'L' && !gLow.includes('laki')) return false;
      if (genF === 'P' && !gLow.includes('perempuan')) return false;

      const pLow = (r.payment || '').toLowerCase();
      if (payF === 'KREDIT' && !pLow.includes('kredit')) return false;
      if (payF === 'TUNAI' && !pLow.includes('tunai') && !pLow.includes('cash')) return false;

      if (q) {
        const hay = `${r.customer} ${r.sales} ${r.job} ${r.district} ${r.address} ${r.interestedModel} ${r.motive} ${r.car1Brand} ${r.spkNo}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    renderDashboard();
  }

  function renderDashboard() {
    const list = filteredRecords;
    const total = list.length;

    const sudahSpk = list.filter(r => (r.spkStatus || '').toLowerCase().includes('sudah')).length;
    const belumSpk = total - sudahSpk;
    const spkPct = total > 0 ? ((sudahSpk / total) * 100).toFixed(1) : '0.0';

    const maleCnt = list.filter(r => (r.gender || '').toLowerCase().includes('laki')).length;
    const femaleCnt = list.filter(r => (r.gender || '').toLowerCase().includes('perempuan')).length;
    const kreditCnt = list.filter(r => (r.payment || '').toLowerCase().includes('kredit')).length;
    const tunaiCnt = total - kreditCnt;
    const nonToyotaCnt = list.filter(r => (r.hasNonToyota || '').toLowerCase() === 'ya').length;

    const genCounts = {};
    const motiveCounts = {};
    const modelCounts = {};

    list.forEach(r => {
      const g = normGen(r.car1UserGen);
      genCounts[g] = (genCounts[g] || 0) + 1;
      const m = normMotive(r.motive);
      motiveCounts[m] = (motiveCounts[m] || 0) + 1;
      const mdl = normModel(r.interestedModel);
      modelCounts[mdl] = (modelCounts[mdl] || 0) + 1;
    });

    const topGen = Object.entries(genCounts).sort((a, b) => b[1] - a[1])[0] || ['-', 0];
    const topMotive = Object.entries(motiveCounts).sort((a, b) => b[1] - a[1])[0] || ['-', 0];
    const topModel = Object.entries(modelCounts).sort((a, b) => b[1] - a[1])[0] || ['-', 0];

    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('cp-kpi-total', `${total} Profil`);
    setEl('cp-kpi-total-sub', `Sudah SPK: ${sudahSpk} (${spkPct}%) • Belum: ${belumSpk}`);
    setEl('cp-kpi-gen', topGen[0]);
    setEl('cp-kpi-gen-sub', `Laki-laki: ${maleCnt} • Perempuan: ${femaleCnt}`);
    setEl('cp-kpi-motive', topMotive[0]);
    setEl('cp-kpi-motive-sub', `Kredit: ${kreditCnt} • Tunai: ${tunaiCnt}`);
    setEl('cp-kpi-model', topModel[0]);
    setEl('cp-kpi-model-sub', `${topModel[1]} peminat • Punya non-Toyota: ${nonToyotaCnt}`);
    setEl('cp-count-badge', `${total} Konsumen`);

    // Chart 1: Generasi
    const ctxGen = document.getElementById('chart-cp-generation');
    if (ctxGen) {
      destroyCpChart('gen');
      const entries = Object.entries(genCounts).sort((a, b) => b[1] - a[1]);
      cpCharts.gen = new Chart(ctxGen, {
        type: 'doughnut',
        data: {
          labels: entries.map(e => e[0]),
          datasets: [{
            data: entries.map(e => e[1]),
            backgroundColor: ['#2563eb', '#7c3aed', '#10b981', '#f59e0b', '#64748b'],
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '58%',
          plugins: {
            legend: { position: 'bottom', labels: { boxWidth: 11, font: { size: 11, weight: '700' } } },
            datalabels: {
              display: true,
              color: '#ffffff',
              font: { size: 11, weight: '800' },
              formatter: v => v > 0 ? v : ''
            }
          }
        }
      });
    }

    // Chart 2: Motif Beli
    const ctxMotive = document.getElementById('chart-cp-motive');
    if (ctxMotive) {
      destroyCpChart('motive');
      const entries = Object.entries(motiveCounts).sort((a, b) => b[1] - a[1]);
      cpCharts.motive = new Chart(ctxMotive, {
        type: 'bar',
        data: {
          labels: entries.map(e => e[0]),
          datasets: [{
            label: 'Jumlah Konsumen',
            data: entries.map(e => e[1]),
            backgroundColor: '#7c3aed',
            borderRadius: 5,
            maxBarThickness: 32
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            datalabels: {
              display: true,
              anchor: 'end',
              align: 'right',
              font: { size: 10, weight: '700' },
              color: '#334155',
              formatter: v => v > 0 ? v : ''
            }
          },
          scales: {
            x: { beginAtZero: true, grace: '15%', ticks: { precision: 0 } },
            y: { grid: { display: false }, ticks: { font: { size: 11, weight: '700' } } }
          }
        }
      });
    }

    // Chart 3: Top Model Diminati
    const ctxModel = document.getElementById('chart-cp-model');
    if (ctxModel) {
      destroyCpChart('model');
      const entries = Object.entries(modelCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
      cpCharts.model = new Chart(ctxModel, {
        type: 'bar',
        data: {
          labels: entries.map(e => e[0]),
          datasets: [{
            label: 'Peminat',
            data: entries.map(e => e[1]),
            backgroundColor: '#2563eb',
            borderRadius: 5,
            maxBarThickness: 28
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            datalabels: {
              display: true,
              anchor: 'end',
              align: 'right',
              font: { size: 10, weight: '700' },
              color: '#334155',
              formatter: v => v > 0 ? v : ''
            }
          },
          scales: {
            x: { beginAtZero: true, grace: '15%', ticks: { precision: 0 } },
            y: { grid: { display: false }, ticks: { font: { size: 11, weight: '700' }, autoSkip: false } }
          }
        }
      });
    }

    // Chart 4: SPK & Payment Mix
    const ctxPay = document.getElementById('chart-cp-payment-spk');
    if (ctxPay) {
      destroyCpChart('pay');
      cpCharts.pay = new Chart(ctxPay, {
        type: 'bar',
        data: {
          labels: ['Sudah SPK', 'Belum SPK', 'Kredit', 'Tunai'],
          datasets: [{
            label: 'Konsumen',
            data: [sudahSpk, belumSpk, kreditCnt, tunaiCnt],
            backgroundColor: ['#10b981', '#f59e0b', '#2563eb', '#0d9488'],
            borderRadius: 5,
            maxBarThickness: 42
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            datalabels: {
              display: true,
              anchor: 'end',
              align: 'top',
              font: { size: 11, weight: '800' },
              color: '#0f172a',
              formatter: v => v > 0 ? v : ''
            }
          },
          scales: {
            x: { grid: { display: false }, ticks: { font: { size: 11, weight: '700' } } },
            y: { beginAtZero: true, grace: '15%', ticks: { precision: 0 } }
          }
        }
      });
    }

    // Table
    const tbody = document.getElementById('cp-table-tbody');
    if (tbody) {
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;padding:24px;color:#64748b;">Tidak ada data customer profiling yang cocok.</td></tr>';
      } else {
        tbody.innerHTML = list.map((r, i) => {
          const isSpk = (r.spkStatus || '').toLowerCase().includes('sudah');
          const spkBadge = isSpk
            ? `<span style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;padding:2px 7px;border-radius:5px;font-size:10.5px;font-weight:700;">Sudah (${esc(r.spkNo || '-')})</span>`
            : `<span style="background:#fffbeb;color:#b45309;border:1px solid #fde68a;padding:2px 7px;border-radius:5px;font-size:10.5px;font-weight:700;">Belum</span>`;
          return `
            <tr>
              <td style="text-align:center;color:#64748b;font-weight:600;">${i + 1}</td>
              <td style="font-weight:700;color:#0f172a;">${esc(r.customer)}<div style="font-size:10.5px;color:#64748b;font-weight:500;">${esc(r.phone || '-')}</div></td>
              <td>${esc(r.age || '-')} <span style="color:#64748b;font-size:10.5px;">(${esc(r.gender || '-')})</span></td>
              <td style="font-size:11.5px;">${esc(r.job || '-')}</td>
              <td style="font-size:11px;"><div>Masuk: <b>${esc(r.income || '-')}</b></div><div style="color:#64748b;">Keluar: ${esc(r.expense || '-')}</div></td>
              <td style="font-size:11px;"><b>${esc(r.district || '-')}</b><div style="color:#64748b;">Jarak: ${esc(r.distance || '-')}</div></td>
              <td style="font-weight:700;color:#1d4ed8;">${esc(r.interestedModel || '-')}</td>
              <td style="font-size:11px;">${esc(normMotive(r.motive))}</td>
              <td style="font-size:11px;font-weight:700;">${esc(r.payment || '-')}</td>
              <td>${spkBadge}</td>
              <td style="font-size:11px;">${esc(r.car1Brand || '-')} <span style="color:#64748b;">(${esc(r.carCount || '1')})</span></td>
              <td style="font-size:11.5px;font-weight:600;">${esc(r.sales || '-')}</td>
            </tr>
          `;
        }).join('');
      }
    }
  }

  function bindUi() {
    const pane = document.getElementById('pane-cr-customer-profiling');
    if (!pane || pane._cpBound) return;
    pane._cpBound = true;

    ['cp-search-input', 'cp-filter-spk', 'cp-filter-gender', 'cp-filter-payment'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(id === 'cp-search-input' ? 'input' : 'change', applyFilters);
    });

    const btnSync = document.getElementById('btn-cp-sync');
    if (btnSync) {
      btnSync.addEventListener('click', () => loadData(true));
    }
  }

  async function loadData(force = false) {
    if (loaded && !force) {
      applyFilters();
      return;
    }
    try {
      const res = await fetch(API_URL + '&t=' + Date.now(), { cache: 'no-store' });
      const json = await res.json();
      if (json && json.ok && Array.isArray(json.records)) {
        allRecords = json.records;
        loaded = true;
        applyFilters();
      }
    } catch (e) {
      console.warn('Gagal memuat Customer Profiling:', e);
    }
  }

  window.initCrCustomerProfiling = function () {
    bindUi();
    loadData(false);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', window.initCrCustomerProfiling);
  } else {
    window.initCrCustomerProfiling();
  }
})();
