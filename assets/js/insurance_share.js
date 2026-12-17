(function () {
  'use strict';

  const STORAGE_KEY = 'sales_insurance_share_v2';
  const TBP_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=138447456';

  const DEFAULT_PARTNERS = [
    { id: 'ins-tb', partner: 'Total Bersama', category: 'Collaborated', sharePct: 32.0, unitEst: 281, note: 'Total Bersama Insurance (Sheet Asuransi)' },
    { id: 'ins-aab', partner: 'AAB', category: 'Collaborated', sharePct: 31.0, unitEst: 272, note: 'Asuransi Astra Buana / AAB (Sheet Asuransi)' },
    { id: 'ins-none', partner: 'Tidak Asuransi', category: 'Non-Collaborated', sharePct: 3.0, unitEst: 26, note: 'Tanpa Asuransi / Kosong (Sheet Asuransi)' },
    { id: 'ins-other', partner: 'Other', category: 'Other', sharePct: 34.0, unitEst: 299, note: 'Perusahaan asuransi lainnya (Sheet Asuransi)' }
  ];

  let kpiStats = {
    ytmActual: 33.5,
    ytmTarget: 20.0,
    ytmGap: 13.5,
    prevActual: 39.0,
    prevTarget: 20.0,
    periodLabel: 'YTM Sep 2026'
  };

  let partnerRows = DEFAULT_PARTNERS.map((x) => ({ ...x }));
  let asuransiByYear = null;
  let currentMonthly = [];
  let selectedInsYear = 'all';
  let editingId = null;
  let barChart = null;
  let doughnutChart = null;
  let monthlyChart = null;
  let initialized = false;

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parsePct(val) {
    const num = parseFloat(String(val || '0').replace(/[^0-9.-]/g, ''));
    return Number.isFinite(num) ? num : 0;
  }

  async function loadOfficialTbpInsurance(forceRefresh = false) {
    try {
      const qs = forceRefresh ? `&refresh=1&t=${Date.now()}` : '';
      const rAs = await fetch(`/api/market-issues?__asuransi=1&year=all${qs}`, { cache: 'no-store' });
      if (rAs.ok) {
        const asJson = await rAs.json();
        if (asJson && asJson.ok && asJson.byYear) {
          asuransiByYear = asJson.byYear;
          applyAsuransiYear(selectedInsYear);
          return;
        }
      }
    } catch (_) {}

    let data = null;
    try {
      const r = await fetch('/api/tbp-data');
      if (r.ok) data = await r.json();
    } catch (_) {}

    if (!data) {
      try {
        const rLocal = await fetch('data/tbp_kontes.json');
        if (rLocal.ok) data = await rLocal.json();
      } catch (_) {}
    }

    if (data && Array.isArray(data.kpiPriority)) {
      const ytm = data.kpiPriority.find(
        (k) => String(k.indicator).toLowerCase().includes('collaborated insurance') && String(k.period).includes('2026')
      );
      const prev = data.kpiPriority.find(
        (k) => String(k.indicator).toLowerCase().includes('collaborated insurance') && String(k.period).includes('2025')
      );
      if (ytm) {
        kpiStats.ytmActual = parsePct(ytm.actual);
        kpiStats.ytmTarget = parsePct(ytm.target);
        kpiStats.ytmGap = parsePct(ytm.gap);
        kpiStats.periodLabel = ytm.period || 'YTM Sep 2026';
      }
      if (prev) {
        kpiStats.prevActual = parsePct(prev.actual);
        kpiStats.prevTarget = parsePct(prev.target);
      }
    }
  }

  function applyAsuransiYear(yr) {
    selectedInsYear = yr || 'all';
    if (!asuransiByYear) return;
    const entry = asuransiByYear[selectedInsYear] || asuransiByYear['2026'] || asuransiByYear['all'];
    if (!entry) return;
    partnerRows = (entry.breakdown || []).map(x => ({ ...x }));
    currentMonthly = Array.isArray(entry.monthly) ? entry.monthly : [];
    kpiStats.ytmActual = entry.collaboratedPct;
    kpiStats.ytmTarget = 20.0;
    kpiStats.ytmGap = Number((entry.collaboratedPct - 20.0).toFixed(1));
    kpiStats.prevActual = asuransiByYear['2025'] ? asuransiByYear['2025'].collaboratedPct : kpiStats.prevActual;
    const yrLbl = selectedInsYear === 'all' ? '2024–2026' : selectedInsYear;
    kpiStats.periodLabel = `Sheet Asuransi ${yrLbl} (${entry.total} Unit)`;
  }

  function loadLocalPartners() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.partners)) {
          partnerRows = parsed.partners;
        }
      }
    } catch (_) {}
  }

  async function fetchServerPartners() {
    try {
      const resp = await fetch('/api/market-issues');
      if (!resp.ok) return;
      const json = await resp.json();
      const srv = json && json.data && json.data.__insurance_share__;
      if (srv && Array.isArray(srv.partners)) {
        partnerRows = srv.partners;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ partners: partnerRows }));
        } catch (_) {}
        renderCharts();
        renderTable();
      }
    } catch (_) {}
  }

  async function persistPartners() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ partners: partnerRows }));
    } catch (_) {}
    try {
      await fetch('/api/market-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'insurance_share_save',
          insuranceShare: { partners: partnerRows }
        })
      });
    } catch (_) {}
  }

  function buildShellHtml() {
    return `
      <div class="table-viewport-card" style="border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff; padding: 18px 20px; box-shadow: 0 1px 3px rgba(15,23,42,0.04);">
        <div class="table-header-stripe flex-between" style="flex-wrap: wrap; gap: 10px; margin-bottom: 16px;">
          <div class="panel-title-block" style="margin-bottom: 0;">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <h3 style="margin-bottom: 0; font-size: 15px; font-weight: 800; color: #0f172a;">Collaborated Insurance Share (Sales)</h3>
              <span class="tag-badge green" id="ins-status-badge">Capai Target</span>
            </div>
            <p style="margin-top: 4px; font-size: 12px; color: #64748b;">Distribusi asuransi penjualan unit cabang dari Sheet <strong>Asuransi</strong> (Total Bersama, AAB, Tidak Asuransi, &amp; Other)</p>
          </div>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <select id="ins-year-filter" style="padding: 5px 10px; font-size: 11.5px; font-weight: 700; border: 1px solid #cbd5e1; border-radius: 7px; background: #fff; color: #0f172a; cursor: pointer;">
              <option value="all" selected>Semua Tahun (2024–2026)</option>
              <option value="2026">Tahun 2026</option>
              <option value="2025">Tahun 2025</option>
              <option value="2024">Tahun 2024</option>
            </select>
            <a href="${TBP_SHEET_URL}" target="_blank" rel="noopener noreferrer" class="btn-sheet-link-sm" title="Buka Sheet Asuransi di Spreadsheet Master Sales">
              Buka Sheet Asuransi
            </a>
          </div>
        </div>

        <div id="ins-kpi-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 16px;"></div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-bottom: 18px;">
          <div style="border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; background: #f8fafc;">
            <div style="font-size: 12.5px; font-weight: 700; color: #0f172a; margin-bottom: 8px;">Perbandingan Unit Asuransi (2024 vs 2025 vs 2026)</div>
            <div style="height: 210px;"><canvas id="chart-insurance-comparison"></canvas></div>
          </div>
          <div style="border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; background: #f8fafc;">
            <div style="font-size: 12.5px; font-weight: 700; color: #0f172a; margin-bottom: 8px;">Komposisi Asuransi Rekanan vs Non-Collaborated</div>
            <div style="height: 210px;"><canvas id="chart-insurance-partner"></canvas></div>
          </div>
        </div>

        <div style="border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; background: #f8fafc; margin-bottom: 18px;">
          <div style="font-size: 12.5px; font-weight: 700; color: #0f172a; margin-bottom: 8px;">Tren Asuransi Per Bulan (Jan–Des)</div>
          <div style="height: 240px;"><canvas id="chart-insurance-monthly"></canvas></div>
        </div>

        <div id="ins-form-wrap" style="display: none; margin-bottom: 14px; padding: 14px; border-radius: 10px; background: #f8fafc; border: 1px solid #cbd5e1;">
          <div id="ins-form-title" style="font-size: 12px; font-weight: 800; color: #334155; margin-bottom: 10px;">TAMBAH REKANAN ASURANSI</div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px;">
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Nama Asuransi / Rekanan</label>
              <input type="text" id="ins-input-partner" placeholder="Misal: Garda Oto" style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;" />
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Kategori</label>
              <select id="ins-input-category" style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;">
                <option value="Collaborated">Collaborated</option>
                <option value="Non-Collaborated">Non-Collaborated</option>
              </select>
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Share (%)</label>
              <input type="number" step="0.1" id="ins-input-share" placeholder="10.5" style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;" />
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Est. Unit</label>
              <input type="number" id="ins-input-unit" placeholder="85" style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;" />
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Keterangan</label>
              <input type="text" id="ins-input-note" placeholder="Catatan program..." style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;" />
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
            <button type="button" id="ins-btn-cancel" style="padding:6px 12px;font-size:11.5px;font-weight:700;border-radius:6px;border:1px solid #cbd5e1;background:#fff;color:#475569;cursor:pointer;">Batal</button>
            <button type="button" id="ins-btn-save" style="padding:6px 14px;font-size:11.5px;font-weight:700;border-radius:6px;border:none;background:#4f46e5;color:#fff;cursor:pointer;">Simpan</button>
          </div>
        </div>

        <div class="table-scroller">
          <table class="corporate-data-table" style="font-size: 12px;">
            <thead>
              <tr>
                <th>No</th>
                <th>Asuransi Rekanan</th>
                <th>Kategori</th>
                <th class="numeric">Share (%)</th>
                <th class="numeric">Total Unit</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody id="ins-partner-tbody"></tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderKpis() {
    const grid = document.getElementById('ins-kpi-grid');
    if (!grid) return;
    const findRow = (name) => (partnerRows || []).find(r => String(r.partner || '').toLowerCase() === name.toLowerCase()) || { unitEst: 0, sharePct: 0 };
    const tb = findRow('Total Bersama');
    const aab = findRow('AAB');
    const none = findRow('Tidak Asuransi');
    const other = findRow('Other');
    const totalUnits = (partnerRows || []).reduce((s, r) => s + (Number(r.unitEst) || 0), 0);
    const yrLbl = selectedInsYear === 'all' ? '2024–2026' : selectedInsYear;

    const badge = document.getElementById('ins-status-badge');
    if (badge) {
      badge.textContent = `Total Bersama + AAB: ${kpiStats.ytmActual.toFixed(1)}%`;
      badge.className = 'tag-badge green';
    }

    grid.innerHTML = `
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px 14px;">
        <div style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;">Total Unit (${yrLbl})</div>
        <div style="font-size:22px;font-weight:800;color:#0f172a;margin-top:2px;">${totalUnits.toLocaleString('id-ID')} Unit</div>
        <div style="font-size:11px;color:#64748b;margin-top:2px;">Data Sheet Asuransi Sales</div>
      </div>
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:12px 14px;">
        <div style="font-size:11px;font-weight:700;color:#1d4ed8;text-transform:uppercase;">Total Bersama</div>
        <div style="font-size:22px;font-weight:800;color:#1e3a8a;margin-top:2px;">${Number(tb.unitEst || 0).toLocaleString('id-ID')} Unit</div>
        <div style="font-size:11px;color:#2563eb;font-weight:700;margin-top:2px;">Share: ${Number(tb.sharePct || 0).toFixed(1)}%</div>
      </div>
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:12px 14px;">
        <div style="font-size:11px;font-weight:700;color:#15803d;text-transform:uppercase;">AAB</div>
        <div style="font-size:22px;font-weight:800;color:#166534;margin-top:2px;">${Number(aab.unitEst || 0).toLocaleString('id-ID')} Unit</div>
        <div style="font-size:11px;color:#16a34a;font-weight:700;margin-top:2px;">Share: ${Number(aab.sharePct || 0).toFixed(1)}%</div>
      </div>
      <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 14px;">
        <div style="font-size:11px;font-weight:700;color:#b45309;text-transform:uppercase;">Tidak Asuransi &amp; Other</div>
        <div style="font-size:15px;font-weight:800;color:#92400e;margin-top:4px;">Tidak Asuransi: ${Number(none.unitEst || 0).toLocaleString('id-ID')} (${Number(none.sharePct || 0).toFixed(1)}%)</div>
        <div style="font-size:12px;color:#475569;font-weight:700;margin-top:3px;">Other: ${Number(other.unitEst || 0).toLocaleString('id-ID')} Unit (${Number(other.sharePct || 0).toFixed(1)}%)</div>
      </div>
    `;
  }

  function renderCharts() {
    if (typeof Chart === 'undefined') return;
    const rows = partnerRows || [];
    const labels = rows.map(r => r.partner || '-');
    const units = rows.map(r => Number(r.unitEst) || 0);
    const shares = rows.map(r => Number(r.sharePct) || 0);
    const palette = ['#2563eb', '#10b981', '#f59e0b', '#64748b', '#8b5cf6', '#ec4899'];
    const colors = labels.map((_, i) => palette[i % palette.length]);

    const c1 = document.getElementById('chart-insurance-comparison');
    if (c1) {
      if (barChart) barChart.destroy();
      const hasMultiYear = !!(asuransiByYear && asuransiByYear['2024'] && asuransiByYear['2025'] && asuransiByYear['2026']);
      const datasets = hasMultiYear
        ? [
            {
              label: '2024',
              data: labels.map(lbl => {
                const f = (asuransiByYear['2024'].breakdown || []).find(x => x.partner === lbl);
                return f ? f.unitEst : 0;
              }),
              backgroundColor: '#94a3b8',
              borderRadius: 4
            },
            {
              label: '2025',
              data: labels.map(lbl => {
                const f = (asuransiByYear['2025'].breakdown || []).find(x => x.partner === lbl);
                return f ? f.unitEst : 0;
              }),
              backgroundColor: '#f59e0b',
              borderRadius: 4
            },
            {
              label: '2026',
              data: labels.map(lbl => {
                const f = (asuransiByYear['2026'].breakdown || []).find(x => x.partner === lbl);
                return f ? f.unitEst : 0;
              }),
              backgroundColor: '#2563eb',
              borderRadius: 4
            }
          ]
        : [{
            label: 'Unit',
            data: units,
            backgroundColor: colors,
            borderRadius: 6,
            maxBarThickness: 48
          }];

      barChart = new Chart(c1, {
        type: 'bar',
        data: { labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: hasMultiYear, position: 'top', labels: { boxWidth: 11, font: { size: 11, weight: 700 } } },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw} Unit`
              }
            }
          },
          scales: {
            y: { beginAtZero: true, grace: '15%', grid: { color: '#f1f5f9' } },
            x: { grid: { display: false } }
          }
        }
      });
    }

    const c2 = document.getElementById('chart-insurance-partner');
    if (c2) {
      if (doughnutChart) doughnutChart.destroy();
      doughnutChart = new Chart(c2, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{
            data: shares,
            backgroundColor: colors,
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11, weight: 600 } } },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  const idx = ctx.dataIndex;
                  return ` ${labels[idx]}: ${shares[idx]}% (${units[idx]} Unit)`;
                }
              }
            }
          }
        }
      });
    }

    const c3 = document.getElementById('chart-insurance-monthly');
    if (c3 && Array.isArray(currentMonthly) && currentMonthly.length > 0) {
      if (monthlyChart) monthlyChart.destroy();
      const mLabels = currentMonthly.map(m => m.month);
      monthlyChart = new Chart(c3, {
        type: 'bar',
        data: {
          labels: mLabels,
          datasets: [
            { label: 'Total Bersama', data: currentMonthly.map(m => m['Total Bersama'] || 0), backgroundColor: '#2563eb', borderRadius: 3 },
            { label: 'AAB', data: currentMonthly.map(m => m['AAB'] || 0), backgroundColor: '#10b981', borderRadius: 3 },
            { label: 'Tidak Asuransi', data: currentMonthly.map(m => m['Tidak Asuransi'] || 0), backgroundColor: '#f59e0b', borderRadius: 3 },
            { label: 'Other', data: currentMonthly.map(m => m['Other'] || 0), backgroundColor: '#64748b', borderRadius: 3 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 11, font: { size: 11, weight: 700 } } },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw} Unit`
              }
            }
          },
          scales: {
            x: { stacked: false, grid: { display: false } },
            y: { stacked: false, beginAtZero: true, grace: '14%', grid: { color: '#f1f5f9' } }
          }
        }
      });
    }
  }

  function renderTable() {
    const tbody = document.getElementById('ins-partner-tbody');
    if (!tbody) return;
    if (!partnerRows.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:18px;color:#94a3b8;">Belum ada data rekanan asuransi.</td></tr>';
      return;
    }

    tbody.innerHTML = partnerRows.map((r, idx) => {
      const badge = r.category === 'Collaborated'
        ? '<span style="padding:2px 8px;border-radius:10px;background:#dcfce7;color:#15803d;font-weight:700;font-size:11px;">Collaborated</span>'
        : '<span style="padding:2px 8px;border-radius:10px;background:#f1f5f9;color:#475569;font-weight:700;font-size:11px;">Non-Collaborated</span>';
      return `
        <tr>
          <td>${idx + 1}</td>
          <td style="font-weight:700;color:#0f172a;">${escapeHtml(r.partner)}</td>
          <td>${badge}</td>
          <td class="numeric" style="font-weight:700;color:#1e40af;">${Number(r.sharePct).toFixed(1)}%</td>
          <td class="numeric">${Number(r.unitEst || 0).toLocaleString('id-ID')}</td>
          <td style="color:#475569;">${escapeHtml(r.note)}</td>
        </tr>
      `;
    }).join('');
  }

  function bindEvents() {
    const yearSel = document.getElementById('ins-year-filter');
    if (yearSel) {
      yearSel.addEventListener('change', () => {
        applyAsuransiYear(yearSel.value);
        renderKpis();
        renderCharts();
        renderTable();
      });
    }
    const addBtn = document.getElementById('ins-btn-add');
    const cancelBtn = document.getElementById('ins-btn-cancel');
    const saveBtn = document.getElementById('ins-btn-save');
    const formWrap = document.getElementById('ins-form-wrap');

    if (addBtn) {
      addBtn.addEventListener('click', () => {
        editingId = null;
        document.getElementById('ins-form-title').textContent = 'TAMBAH REKANAN ASURANSI';
        document.getElementById('ins-input-partner').value = '';
        document.getElementById('ins-input-category').value = 'Collaborated';
        document.getElementById('ins-input-share').value = '';
        document.getElementById('ins-input-unit').value = '';
        document.getElementById('ins-input-note').value = '';
        formWrap.style.display = 'block';
      });
    }

    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        editingId = null;
        formWrap.style.display = 'none';
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const partner = document.getElementById('ins-input-partner').value.trim();
        const category = document.getElementById('ins-input-category').value;
        const sharePct = parseFloat(document.getElementById('ins-input-share').value) || 0;
        const unitEst = parseInt(document.getElementById('ins-input-unit').value, 10) || 0;
        const note = document.getElementById('ins-input-note').value.trim();

        if (!partner) {
          window.alert('Nama asuransi / rekanan wajib diisi.');
          return;
        }

        if (editingId) {
          const item = partnerRows.find((x) => x.id === editingId);
          if (item) {
            item.partner = partner;
            item.category = category;
            item.sharePct = sharePct;
            item.unitEst = unitEst;
            item.note = note || '-';
          }
        } else {
          partnerRows.push({
            id: `ins-${Date.now()}`,
            partner,
            category,
            sharePct,
            unitEst,
            note: note || '-'
          });
        }

        editingId = null;
        formWrap.style.display = 'none';
        persistPartners();
        renderCharts();
        renderTable();
      });
    }
  }

  async function initInsuranceShare() {
    const container = document.getElementById('sales-insurance-share-section');
    if (!container || initialized) return;
    initialized = true;

    loadLocalPartners();
    container.innerHTML = buildShellHtml();
    bindEvents();
    await loadOfficialTbpInsurance();
    renderKpis();
    renderCharts();
    renderTable();
    fetchServerPartners();
  }

  window.syncInsuranceShare = async function () {
    await loadOfficialTbpInsurance(true);
    if (initialized) {
      renderKpis();
      renderCharts();
      renderTable();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initInsuranceShare);
  } else {
    initInsuranceShare();
  }
})();
