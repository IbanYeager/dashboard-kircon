/**
 * Live TikTok Funnel & DO Contribution Module
 * Data source: Neon DB (/api/tiktok-data) seeded from FUNNEL TIKTOK.xlsx & synced from Master Google Sheet
 */
(function () {
  const SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
  const LS_GID_KEY = 'tunas_tiktok_sheet_gid';

  let tiktokData = null;
  let chartMonthly = null;
  let chartShare = null;
  let chartModels = null;

  function getSavedGid() {
    try { return localStorage.getItem(LS_GID_KEY) || ''; } catch (e) { return ''; }
  }

  function saveGidLocal(gid) {
    try { if (gid) localStorage.setItem(LS_GID_KEY, gid); } catch (e) {}
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function updateSheetButton(gid) {
    const btn = document.getElementById('tiktok-sheet-btn');
    if (!btn) return;
    const effectiveGid = gid || getSavedGid() || (tiktokData?.meta?.gid || '');
    btn.href = effectiveGid
      ? `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit?gid=${effectiveGid}#gid=${effectiveGid}`
      : `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`;
  }

  async function loadTiktokData(forceSync = false) {
    const badge = document.getElementById('tiktok-sync-badge');
    if (badge) badge.textContent = forceSync ? 'Menyinkronkan...' : 'Memuat...';

    const savedGid = getSavedGid();
    const qs = [];
    if (forceSync) qs.push('sync=true');
    if (savedGid) qs.push('gid=' + encodeURIComponent(savedGid));
    qs.push('_t=' + Date.now());

    try {
      const res = await fetch('/api/tiktok-data?' + qs.join('&'), { cache: 'no-store' });
      const json = await res.json();
      if (json && json.data && Array.isArray(json.data.months)) {
        tiktokData = json.data;
        if (json.gid) saveGidLocal(json.gid);
        updateSheetButton(json.gid);
        if (badge) {
          badge.textContent = json.source === 'google_sheets_to_db'
            ? 'Google Sheets -> Neon DB Live'
            : (json.source === 'neon_db' ? 'Neon DB Live' : 'FUNNEL TIKTOK.xlsx');
        }
        renderTiktokDashboard();
        return tiktokData;
      }
    } catch (e) {
      console.warn('API /api/tiktok-data error, trying local JSON:', e);
    }

    try {
      const resLocal = await fetch('data/live_tiktok_data.json?v=' + Date.now());
      if (resLocal.ok) {
        tiktokData = await resLocal.json();
        updateSheetButton('');
        if (badge) badge.textContent = 'Lokal (FUNNEL TIKTOK.xlsx)';
        renderTiktokDashboard();
      }
    } catch (e2) {}
    return tiktokData;
  }

  function renderTiktokDashboard() {
    if (!tiktokData || !Array.isArray(tiktokData.months)) return;
    const months = tiktokData.months;

    const filterSel = document.getElementById('tiktok-month-filter');
    if (filterSel && filterSel.options.length <= 1) {
      months.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.month;
        opt.textContent = m.label;
        filterSel.appendChild(opt);
      });
    }
    const selectedMonth = filterSel ? filterSel.value : 'ALL';
    const scoped = selectedMonth === 'ALL' ? months : months.filter(m => m.month === selectedMonth);

    const sum = (pathFn) => scoped.reduce((acc, m) => acc + (pathFn(m) || 0), 0);
    const act = {
      leads: sum(m => m.actual.leads),
      prospek: sum(m => m.actual.prospek),
      hot: sum(m => m.actual.hot),
      spk: sum(m => m.actual.spk),
      do: sum(m => m.actual.do)
    };
    const tgt = {
      leads: sum(m => m.target.leads),
      prospek: sum(m => m.target.prospek),
      hot: sum(m => m.target.hot),
      spk: sum(m => m.target.spk),
      do: sum(m => m.target.do)
    };
    const totCab = sum(m => m.total_do_cabang);
    const sharePct = totCab > 0 ? ((act.do / totCab) * 100).toFixed(1) : '0.0';

    const kpiGrid = document.getElementById('tiktok-kpi-grid');
    if (kpiGrid) {
      const cards = [
        { title: 'TOTAL LEADS', val: act.leads, t: tgt.leads, color: '#2563eb', bg: '#eff6ff' },
        { title: 'TOTAL PROSPEK', val: act.prospek, t: tgt.prospek, color: '#0284c7', bg: '#f0f9ff' },
        { title: 'TOTAL HOT PROSPEK', val: act.hot, t: tgt.hot, color: '#d97706', bg: '#fffbeb' },
        { title: 'TOTAL SPK', val: act.spk, t: tgt.spk, color: '#7c3aed', bg: '#f5f3ff' },
        { title: 'TOTAL DO TIKTOK', val: act.do, t: tgt.do, color: '#16a34a', bg: '#f0fdf4', extra: `Kontribusi Cabang: ${sharePct}% (${act.do}/${totCab} Unit)` }
      ];
      kpiGrid.innerHTML = cards.map(c => {
        const pct = c.t > 0 ? ((c.val / c.t) * 100).toFixed(1) : '0.0';
        const isOk = c.val >= c.t;
        return `
          <div style="background: #ffffff; border: 1px solid #e2e8f0; border-top: 3.5px solid ${c.color}; border-radius: 12px; padding: 14px 16px; box-shadow: 0 2px 6px rgba(15,23,42,0.04);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <span style="font-size: 11px; font-weight: 800; color: #475569;">${c.title}</span>
              <span style="font-size: 11px; font-weight: 800; padding: 2px 8px; border-radius: 999px; background: ${isOk ? '#dcfce7' : '#fef3c7'}; color: ${isOk ? '#15803d' : '#b45309'};">${pct}%</span>
            </div>
            <div style="font-size: 24px; font-weight: 800; color: #0f172a;">${c.val.toLocaleString('id-ID')} <span style="font-size: 12px; font-weight: 600; color: #64748b;">/ ${c.t.toLocaleString('id-ID')}</span></div>
            <div style="font-size: 11px; color: #64748b; margin-top: 4px; font-weight: 600;">${c.extra || ('Target: ' + c.t.toLocaleString('id-ID') + ' Unit')}</div>
          </div>
        `;
      }).join('');
    }

    // Monthly Table
    const tbody = document.getElementById('tiktok-monthly-tbody');
    if (tbody) {
      tbody.innerHTML = months.map((m, idx) => {
        const doPct = m.target.do > 0 ? ((m.actual.do / m.target.do) * 100).toFixed(1) : '0.0';
        const isGood = m.actual.do >= m.target.do;
        const mdlBadges = (m.models || []).map(md => `<span style="display:inline-block; background:#f1f5f9; border:1px solid #cbd5e1; padding:1px 6px; border-radius:4px; font-size:10.5px; font-weight:700; margin:1px;">${esc(md.model)}: ${md.qty}</span>`).join(' ');
        return `
          <tr style="border-bottom: 1px solid #f1f5f9; ${idx % 2 === 1 ? 'background:#fafbfc;' : ''}">
            <td style="padding: 8px 12px; font-weight: 800; color: #0f172a;">${esc(m.label)}</td>
            <td class="numeric">${m.actual.leads} <span style="color:#94a3b8; font-size:10.5px;">/${m.target.leads}</span></td>
            <td class="numeric">${m.actual.prospek} <span style="color:#94a3b8; font-size:10.5px;">/${m.target.prospek}</span></td>
            <td class="numeric">${m.actual.hot} <span style="color:#94a3b8; font-size:10.5px;">/${m.target.hot}</span></td>
            <td class="numeric">${m.actual.spk} <span style="color:#94a3b8; font-size:10.5px;">/${m.target.spk}</span></td>
            <td class="numeric" style="font-weight: 800; color: #1d4ed8;">${m.actual.do} <span style="color:#94a3b8; font-size:10.5px;">/${m.target.do}</span></td>
            <td style="text-align: center;"><span class="tag-badge ${isGood ? 'green' : 'amber'}">${doPct}%</span></td>
            <td class="numeric" style="font-weight: 700;">${m.total_do_cabang}</td>
            <td style="text-align: center; font-weight: 800; color: #0f766e;">${m.share_pct}%</td>
            <td style="padding: 6px 10px;">${mdlBadges || '-'}</td>
          </tr>
        `;
      }).join('');
    }

    // Model Breakdown Table (for selected scope)
    const modelTotals = {};
    scoped.forEach(m => {
      (m.models || []).forEach(md => {
        modelTotals[md.model] = (modelTotals[md.model] || 0) + md.qty;
      });
    });
    const modelList = Object.entries(modelTotals).sort((a, b) => b[1] - a[1]);
    const tbodyMdl = document.getElementById('tiktok-models-tbody');
    if (tbodyMdl) {
      tbodyMdl.innerHTML = modelList.map(([name, qty], i) => {
        const share = act.do > 0 ? ((qty / act.do) * 100).toFixed(1) : '0.0';
        return `
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="text-align: center; color: #64748b;">${i + 1}</td>
            <td style="font-weight: 800; color: #0f172a;">${esc(name)}</td>
            <td class="numeric" style="font-weight: 800; color: #1d4ed8;">${qty} Unit</td>
            <td style="text-align: center; font-weight: 700; color: #0f766e;">${share}%</td>
          </tr>
        `;
      }).join('');
    }

    // Charts
    if (typeof Chart !== 'undefined') {
      const ctx1 = document.getElementById('tiktok-chart-funnel');
      if (ctx1) {
        if (chartMonthly) chartMonthly.destroy();
        const TK_12 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        const tkMap = {};
        months.forEach(m => { tkMap[String(m.label || m.month || '').trim().toLowerCase().slice(0, 3)] = m; });
        const paddedTkMonths = TK_12.map(lbl => {
          const k = lbl.toLowerCase();
          const alt = k === 'agu' ? 'ags' : (k === 'des' ? 'dec' : k);
          return tkMap[k] || tkMap[alt] || { label: lbl, actual: { do: 0 }, target: { do: 15 } };
        });
        chartMonthly = new Chart(ctx1, {
          type: 'bar',
          data: {
            labels: paddedTkMonths.map(m => m.label),
            datasets: [
              {
                label: 'DO Aktual TikTok (Biru: Capai, Merah: Belum)',
                data: paddedTkMonths.map(m => m.actual.do),
                backgroundColor: paddedTkMonths.map(m => (m.actual.do >= m.target.do ? '#1d4ed8' : '#dc2626')),
                borderRadius: 4
              },
              { label: 'Target DO (15/bln)', type: 'line', data: paddedTkMonths.map(m => m.target.do), borderColor: '#dc2626', borderDash: [5, 4], borderWidth: 2, pointRadius: 2.5, fill: false }
            ]
          },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });
        if (window.ChartTargetIssues) {
          window.ChartTargetIssues.render({
            chartId: 'tiktok_do_monthly',
            canvasId: 'tiktok-chart-funnel',
            labels: paddedTkMonths.map(m => m.label),
            actuals: paddedTkMonths.map(m => m.actual.do),
            targets: paddedTkMonths.map(m => m.target.do),
            unit: 'Unit'
          });
        }
      }

      const ctx2 = document.getElementById('tiktok-chart-share');
      if (ctx2) {
        if (chartShare) chartShare.destroy();
        chartShare = new Chart(ctx2, {
          type: 'line',
          data: {
            labels: months.map(m => m.label),
            datasets: [
              { label: 'Kontribusi DO TikTok ke Cabang (%)', data: months.map(m => m.share_pct), borderColor: '#0f766e', backgroundColor: 'rgba(15,118,110,0.12)', fill: true, tension: 0.3, borderWidth: 2.5 }
            ]
          },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true, max: 35 } } }
        });
      }

      const ctx3 = document.getElementById('tiktok-chart-models');
      if (ctx3) {
        if (chartModels) chartModels.destroy();
        const palette = ['#2563eb', '#0d9488', '#7c3aed', '#d97706', '#16a34a', '#e11d48', '#0284c7', '#64748b'];
        chartModels = new Chart(ctx3, {
          type: 'bar',
          data: {
            labels: modelList.map(([name]) => name),
            datasets: [{
              label: 'Unit DO Live TikTok',
              data: modelList.map(([, qty]) => qty),
              backgroundColor: modelList.map((_, i) => palette[i % palette.length]),
              borderRadius: 4
            }]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { x: { beginAtZero: true, ticks: { precision: 0 } } }
          }
        });
      }
    }
  }

  function bindEvents() {
    const sel = document.getElementById('tiktok-month-filter');
    if (sel && !sel._bound) {
      sel._bound = true;
      sel.addEventListener('change', renderTiktokDashboard);
    }
    const btnSync = document.getElementById('tiktok-btn-sync');
    if (btnSync && !btnSync._bound) {
      btnSync._bound = true;
      btnSync.addEventListener('click', () => loadTiktokData(true));
    }
    const btnSetGid = document.getElementById('tiktok-btn-set-gid');
    if (btnSetGid && !btnSetGid._bound) {
      btnSetGid._bound = true;
      btnSetGid.addEventListener('click', async () => {
        const cur = getSavedGid() || '';
        const input = prompt('Masukkan GID tab Live TikTok di Spreadsheet Master (angka setelah #gid= pada URL):', cur);
        if (!input) return;
        const gid = input.replace(/[^0-9]/g, '').trim();
        if (!gid) return alert('GID harus berupa angka.');
        saveGidLocal(gid);
        await fetch('/api/tiktok-data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'setGid', gid })
        }).catch(() => {});
        updateSheetButton(gid);
        await loadTiktokData(true);
      });
    }
  }

  window.TiktokModule = {
    init: function () {
      bindEvents();
      if (!tiktokData) return loadTiktokData(false);
      renderTiktokDashboard();
    },
    sync: function () {
      return loadTiktokData(true);
    }
  };
})();
