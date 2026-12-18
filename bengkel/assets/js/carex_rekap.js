/**
 * carex_rekap.js — Monitoring Care-X, Win Back, T-Care Xtra & Leads OLX (Sheet REKAP)
 * Source: Google Spreadsheet 12MTilr_UnNUIS-mt7qMA_NAgUBInz2HT (gid=868811077)
 */
(function () {
  'use strict';

  let rekapData = null;
  let activeProgram = 'carex'; // 'carex' | 'winback' | 'tcarextra' | 'leadsolx'
  let activeFoaFilter = 'all'; // 'all' | 'foa8' | 'other22'
  let searchQuery = '';
  let monthlyChart = null;
  let foaChart = null;

  async function fetchCarexRekap(forceRefresh = false) {
    const statusEl = document.getElementById('carex-sync-status');
    if (statusEl) statusEl.textContent = 'Menyinkronkan sheet REKAP...';

    const urls = [
      '/api/carex-rekap' + (forceRefresh ? '?refresh=1&t=' + Date.now() : '?t=' + Date.now()),
      'data/carex_rekap.json?v=' + Date.now(),
      '../data/carex_rekap.json?v=' + Date.now()
    ];

    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json && json.programs) {
            rekapData = json;
            if (statusEl) {
              const t = json.updated_at ? new Date(json.updated_at).toLocaleTimeString('id-ID') : 'Live';
              statusEl.textContent = `● Live Sync (${t})`;
            }
            renderCarexPane();
            return;
          }
        }
      } catch (e) {}
    }

    if (statusEl) statusEl.textContent = 'Gagal memuat data REKAP';
  }

  function pctBadgeHtml(pct) {
    let bg = '#fee2e2', fg = '#b91c1c';
    if (pct >= 50) { bg = '#dcfce7'; fg = '#15803d'; }
    else if (pct >= 25) { bg = '#fef3c7'; fg = '#b45309'; }
    return `<span style="display:inline-block; min-width:34px; text-align:center; padding:1px 5px; border-radius:6px; background:${bg}; color:${fg}; font-weight:800; font-size:10.5px;">${pct}%</span>`;
  }

  function renderCharts(prog, isLeadsOnly) {
    if (typeof Chart === 'undefined') return;
    const months = prog.months || [];
    const grand = prog.grandTotalRow || { months: {} };

    // 1. Monthly Trend Chart
    const ctxM = document.getElementById('chart-carex-monthly');
    if (ctxM) {
      if (monthlyChart) monthlyChart.destroy();
      const potArr = months.map(m => grand.months[m]?.potensi || 0);
      const caiArr = months.map(m => grand.months[m]?.cai || 0);
      const pctArr = months.map(m => grand.months[m]?.pct || 0);

      const datasets = isLeadsOnly
        ? [
            {
              label: prog.valueLabel || 'Leads',
              data: potArr,
              backgroundColor: '#2563eb',
              borderRadius: 6
            }
          ]
        : [
            {
              label: prog.valueLabel || 'Potensi',
              data: potArr,
              backgroundColor: 'rgba(148, 163, 184, 0.45)',
              borderColor: '#64748b',
              borderWidth: 1,
              borderRadius: 6,
              order: 2
            },
            {
              label: 'CAI (Masuk)',
              data: caiArr,
              backgroundColor: '#2563eb',
              borderRadius: 6,
              order: 2
            },
            {
              label: 'Conversion (%)',
              data: pctArr,
              type: 'line',
              yAxisID: 'yPct',
              borderColor: '#10b981',
              backgroundColor: '#10b981',
              borderWidth: 2.5,
              tension: 0.3,
              pointRadius: 4,
              order: 1
            }
          ];

      const scales = isLeadsOnly
        ? { y: { beginAtZero: true, title: { display: true, text: 'Unit', font: { size: 10.5 } } } }
        : {
            y: { beginAtZero: true, title: { display: true, text: 'Unit', font: { size: 10.5 } } },
            yPct: {
              position: 'right',
              beginAtZero: true,
              max: 100,
              grid: { drawOnChartArea: false },
              ticks: { callback: v => v + '%', font: { size: 10 } }
            }
          };

      monthlyChart = new Chart(ctxM, {
        type: 'bar',
        data: { labels: months, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 10, font: { size: 11, weight: '700' } } }
          },
          scales
        }
      });
    }

    // 2. Top 8 FOA Horizontal Bar Chart
    const ctxF = document.getElementById('chart-carex-foa');
    if (ctxF) {
      if (foaChart) foaChart.destroy();
      const foaList = (prog.rows || []).filter(r => r.isFoa);
      const foaDatasets = isLeadsOnly
        ? [
            {
              label: prog.valueLabel || 'Leads',
              data: foaList.map(r => r.totalPotensi),
              backgroundColor: '#ea580c',
              borderRadius: 5
            }
          ]
        : [
            {
              label: prog.valueLabel || 'Potensi',
              data: foaList.map(r => r.totalPotensi),
              backgroundColor: 'rgba(245, 158, 11, 0.35)',
              borderColor: '#d97706',
              borderWidth: 1,
              borderRadius: 5
            },
            {
              label: 'CAI',
              data: foaList.map(r => r.totalCai),
              backgroundColor: '#ea580c',
              borderRadius: 5
            }
          ];

      foaChart = new Chart(ctxF, {
        type: 'bar',
        data: {
          labels: foaList.map(r => r.kecamatan),
          datasets: foaDatasets
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 10, font: { size: 11, weight: '700' } } }
          },
          scales: {
            x: { beginAtZero: true },
            y: { ticks: { font: { size: 10.5, weight: '700' } } }
          }
        }
      });
    }

    renderRetensiTables();
  }

  function renderRetensiTables() {
    if (!rekapData || !rekapData.retensiTcare) return;
    const ret = rekapData.retensiTcare;

    const fmtDecPct = (v) => {
      if (v === null || v === undefined || Number.isNaN(v)) return '-';
      return String(v.toFixed(1)).replace('.', ',') + '%';
    };
    const fmtIntPct = (v) => {
      if (v === null || v === undefined || Number.isNaN(v)) return '-';
      return Math.round(v) + '%';
    };

    // 0. Tabel DATA TARIKAN CFAM TAM
    const cHead = document.getElementById('retensi-cfam-tam-thead');
    const cBody = document.getElementById('retensi-cfam-tam-tbody');
    const cPeriod = document.getElementById('retensi-cfam-tam-period');
    if (cHead && cBody && ret.cfamTam) {
      const cfam = ret.cfamTam;
      const cLabels = cfam.labels || ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
      const cVals = cfam.ownSales || [];
      if (cPeriod && cfam.period) cPeriod.textContent = cfam.period;
      cHead.innerHTML = `
        <tr>
          <th style="min-width:160px; text-align:left; background:#fef08a; color:#713f12; padding:7px 10px; font-size:11px; font-weight:800;">DATA TARIKAN CFAM TAM</th>
          ${cLabels.map(l => `<th class="numeric" style="text-align:center; background:#fef9c3; color:#713f12; padding:7px 8px; font-size:11px; border-left:1px solid #fde047;">${l}</th>`).join('')}
        </tr>
      `;
      cBody.innerHTML = `
        <tr style="background:#ffffff;">
          <td style="padding:7px 10px; font-weight:800; color:#047857; background:#ecfdf5;">OWN SALES</td>
          ${cLabels.map((_, i) => `<td class="numeric" style="text-align:center; padding:7px 8px; font-weight:800; color:#0f172a; border-left:1px solid #e2e8f0;">${fmtDecPct(cVals[i])}</td>`).join('')}
        </tr>
      `;
    }

    // 1. Tabel Retensi 1st - 8th
    const vHead = document.getElementById('retensi-visits-thead');
    const vBody = document.getElementById('retensi-visits-tbody');
    if (vHead && vBody && ret.visits) {
      const labels = ret.visits.labels || [];
      const sameArr = ret.visits.sameOutlet || [];
      const ownArr = ret.visits.ownSales || [];
      vHead.innerHTML = `
        <tr>
          <th style="min-width:140px; text-align:left; background:#fef3c7; color:#78350f; padding:7px 10px; font-size:11px;">KATEGORI</th>
          ${labels.map(l => `<th class="numeric" style="text-align:center; background:#fef3c7; color:#78350f; padding:7px 8px; font-size:11px; border-left:1px solid #fde68a;">${l}</th>`).join('')}
        </tr>
      `;
      vBody.innerHTML = `
        <tr style="background:#ffffff; border-bottom:1px solid #e2e8f0;">
          <td style="padding:7px 10px; font-weight:800; color:#1e3a8a; background:#eff6ff;">SAME OUTLET</td>
          ${labels.map((_, i) => `<td class="numeric" style="text-align:center; padding:7px 8px; font-weight:700; color:#0f172a; border-left:1px solid #e2e8f0;">${fmtDecPct(sameArr[i])}</td>`).join('')}
        </tr>
        <tr style="background:#f8fafc;">
          <td style="padding:7px 10px; font-weight:800; color:#047857; background:#ecfdf5;">OWN SALES</td>
          ${labels.map((_, i) => `<td class="numeric" style="text-align:center; padding:7px 8px; font-weight:700; color:#0f172a; border-left:1px solid #e2e8f0;">${fmtDecPct(ownArr[i])}</td>`).join('')}
        </tr>
      `;
    }

    // 2. Tabel Retensi 8 Kecamatan FOA
    const fHead = document.getElementById('retensi-foa-thead');
    const fBody = document.getElementById('retensi-foa-tbody');
    const fFoot = document.getElementById('retensi-foa-tfoot');
    if (fHead && fBody && fFoot && Array.isArray(ret.districts)) {
      const thSub = 'padding:6px 8px; font-size:10.5px; text-align:center; white-space:nowrap;';
      fHead.innerHTML = `
        <tr>
          <th rowspan="2" style="width:36px; text-align:center; padding:6px 6px; background:#f8fafc;">No</th>
          <th rowspan="2" style="min-width:140px; text-align:left; padding:6px 10px; background:#f8fafc;">Kec Bandung</th>
          <th colspan="4" style="text-align:center; background:#fef08a; color:#713f12; border-left:2px solid #cbd5e1; padding:6px 8px; font-size:11px;">SAME OUTLET</th>
          <th colspan="4" style="text-align:center; background:#fde047; color:#713f12; border-left:2px solid #cbd5e1; padding:6px 8px; font-size:11px;">OWN SALES</th>
        </tr>
        <tr>
          <th class="numeric" style="${thSub} background:#fefce8; border-left:2px solid #cbd5e1;">T-CARE</th>
          <th class="numeric" style="${thSub} background:#fefce8;">T-CARE LITE</th>
          <th class="numeric" style="${thSub} background:#fefce8;">T-CARE LITE+</th>
          <th class="numeric" style="${thSub} background:#fef9c3; font-weight:800;">TOTAL</th>
          <th class="numeric" style="${thSub} background:#fefce8; border-left:2px solid #cbd5e1;">T-CARE</th>
          <th class="numeric" style="${thSub} background:#fefce8;">T-CARE LITE</th>
          <th class="numeric" style="${thSub} background:#fefce8;">T-CARE LITE+</th>
          <th class="numeric" style="${thSub} background:#fef9c3; font-weight:800;">TOTAL</th>
        </tr>
      `;

      fBody.innerHTML = ret.districts.map((d, idx) => {
        const bg = idx % 2 === 1 ? 'background:#f8fafc;' : 'background:#ffffff;';
        return `
          <tr style="${bg} border-bottom:1px solid #e2e8f0;">
            <td style="text-align:center; padding:6px; font-weight:700; color:#64748b;">${d.no}</td>
            <td style="padding:6px 10px; font-weight:800; color:#9a3412; background:#fff7ed;">${d.kecamatan}</td>
            <td class="numeric" style="text-align:center; padding:6px 8px; border-left:2px solid #cbd5e1;">${fmtIntPct(d.sameOutlet?.tcare)}</td>
            <td class="numeric" style="text-align:center; padding:6px 8px;">${fmtIntPct(d.sameOutlet?.lite)}</td>
            <td class="numeric" style="text-align:center; padding:6px 8px;">${fmtIntPct(d.sameOutlet?.litePlus)}</td>
            <td class="numeric" style="text-align:center; padding:6px 8px; font-weight:800; background:#eff6ff; color:#1e3a8a;">${fmtIntPct(d.sameOutlet?.total)}</td>
            <td class="numeric" style="text-align:center; padding:6px 8px; border-left:2px solid #cbd5e1;">${fmtIntPct(d.ownSales?.tcare)}</td>
            <td class="numeric" style="text-align:center; padding:6px 8px;">${fmtIntPct(d.ownSales?.lite)}</td>
            <td class="numeric" style="text-align:center; padding:6px 8px;">${fmtIntPct(d.ownSales?.litePlus)}</td>
            <td class="numeric" style="text-align:center; padding:6px 8px; font-weight:800; background:#ecfdf5; color:#047857;">${fmtIntPct(d.ownSales?.total)}</td>
          </tr>
        `;
      }).join('');

      if (ret.totalFoa) {
        const t = ret.totalFoa;
        const tdTot = 'padding:7px 8px; text-align:center; font-weight:800; background:#0f172a !important; color:#ffffff !important;';
        fFoot.innerHTML = `
          <tr>
            <td colspan="2" style="padding:7px 10px; font-weight:900; background:#0f172a !important; color:#ffffff !important;">TOTAL 8 TARGET FOA</td>
            <td class="numeric" style="${tdTot} border-left:2px solid #334155;">${fmtIntPct(t.sameOutlet?.tcare)}</td>
            <td class="numeric" style="${tdTot}">${fmtIntPct(t.sameOutlet?.lite)}</td>
            <td class="numeric" style="${tdTot}">${fmtIntPct(t.sameOutlet?.litePlus)}</td>
            <td class="numeric" style="${tdTot} color:#60a5fa !important;">${fmtIntPct(t.sameOutlet?.total)}</td>
            <td class="numeric" style="${tdTot} border-left:2px solid #334155;">${fmtIntPct(t.ownSales?.tcare)}</td>
            <td class="numeric" style="${tdTot}">${fmtIntPct(t.ownSales?.lite)}</td>
            <td class="numeric" style="${tdTot}">${fmtIntPct(t.ownSales?.litePlus)}</td>
            <td class="numeric" style="${tdTot} color:#4ade80 !important;">${fmtIntPct(t.ownSales?.total)}</td>
          </tr>
        `;
      }
    }
  }

  function renderCarexPane() {
    if (!rekapData || !rekapData.programs) return;
    const prog = rekapData.programs[activeProgram] || rekapData.programs.carex;
    if (!prog) return;
    const isLeadsOnly = activeProgram === 'leadsolx';

    // Update program pills with conversion summary badge
    document.querySelectorAll('.carex-prog-btn').forEach(btn => {
      const k = btn.dataset.prog;
      const pInfo = rekapData.programs[k];
      const isAct = k === activeProgram;
      btn.classList.toggle('active', isAct);
      btn.style.background = isAct ? 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)' : '#ffffff';
      btn.style.color = isAct ? '#ffffff' : '#334155';
      btn.style.borderColor = isAct ? '#1e3a8a' : '#cbd5e1';
      btn.style.boxShadow = isAct ? '0 4px 12px rgba(30, 58, 138, 0.25)' : 'none';
      if (pInfo && pInfo.grandTotalRow) {
        const g = pInfo.grandTotalRow;
        const pctSpan = btn.querySelector('.carex-pill-pct');
        if (pctSpan) {
          pctSpan.textContent = k === 'leadsolx'
            ? `${g.totalPotensi} Leads`
            : `${g.totalCai}/${g.totalPotensi} (${g.totalPct}%)`;
        }
      }
    });

    // KPI Cards + progress bars
    const grand = prog.grandTotalRow || { totalPotensi: 0, totalCai: 0, totalPct: 0 };
    const foa = prog.foaTotalRow || { totalPotensi: 0, totalCai: 0, totalPct: 0 };
    const otherPot = Math.max(0, (grand.totalPotensi || 0) - (foa.totalPotensi || 0));
    const otherCai = Math.max(0, (grand.totalCai || 0) - (foa.totalCai || 0));
    const otherPct = otherPot > 0 ? Math.round((otherCai / otherPot) * 100) : 0;

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const setBar = (id, pct) => { const el = document.getElementById(id); if (el) el.style.width = `${Math.min(100, Math.max(0, pct))}%`; };

    const caiCardEl = document.getElementById('carex-kpi-cai-val')?.closest('.executive-panel');
    if (caiCardEl) caiCardEl.style.display = isLeadsOnly ? 'none' : '';

    setTxt('carex-kpi-pot-label', `Total ${prog.valueLabel} (30 Kec)`);
    setTxt('carex-kpi-pot-val', (grand.totalPotensi || 0).toLocaleString('id-ID'));
    setTxt('carex-kpi-cai-val', (grand.totalCai || 0).toLocaleString('id-ID'));
    setTxt('carex-kpi-cai-pct', `${grand.totalPct || 0}% Conversion`);
    setBar('carex-kpi-cai-bar', grand.totalPct || 0);

    if (isLeadsOnly) {
      const foaShare = grand.totalPotensi > 0 ? Math.round(((foa.totalPotensi || 0) / grand.totalPotensi) * 100) : 0;
      const otherShare = grand.totalPotensi > 0 ? Math.round((otherPot / grand.totalPotensi) * 100) : 0;
      setTxt('carex-kpi-foa-val', `${foa.totalPotensi || 0} Leads`);
      setTxt('carex-kpi-foa-pct', `${foaShare}% dari Total Leads`);
      setBar('carex-kpi-foa-bar', foaShare);

      setTxt('carex-kpi-other-val', `${otherPot} Leads`);
      setTxt('carex-kpi-other-pct', `${otherShare}% dari Total Leads`);
      setBar('carex-kpi-other-bar', otherShare);
    } else {
      setTxt('carex-kpi-foa-val', `${foa.totalCai || 0} / ${foa.totalPotensi || 0}`);
      setTxt('carex-kpi-foa-pct', `${foa.totalPct || 0}% CAI vs ${prog.valueLabel}`);
      setBar('carex-kpi-foa-bar', foa.totalPct || 0);

      setTxt('carex-kpi-other-val', `${otherCai} / ${otherPot}`);
      setTxt('carex-kpi-other-pct', `${otherPct}% CAI vs ${prog.valueLabel}`);
      setBar('carex-kpi-other-bar', otherPct);
    }

    const titleEl = document.getElementById('carex-table-title');
    if (titleEl) titleEl.textContent = `REKAP ${prog.label.toUpperCase()} — KECAMATAN KOTA BANDUNG (JULI – DESEMBER)`;

    renderCharts(prog, isLeadsOnly);

    // Build Compact Executive Table
    const thead = document.getElementById('carex-rekap-thead');
    const tbody = document.getElementById('carex-rekap-tbody');
    const tfoot = document.getElementById('carex-rekap-tfoot');
    if (!thead || !tbody || !tfoot) return;

    const months = prog.months || [];
    const thBase = 'padding:6px 5px; font-size:10px; white-space:nowrap;';
    if (isLeadsOnly) {
      thead.innerHTML = `
        <tr>
          <th style="width:32px; text-align:center; padding:6px 4px;">No</th>
          <th style="min-width:138px; position:sticky; left:0; background:#f8fafc; z-index:2; padding:6px 8px;">Kec Bandung</th>
          ${months.map(m => `<th class="numeric" style="text-align:center; background:#fffbeb; color:#92400e; border-left:2px solid #e2e8f0; padding:6px 8px; font-size:10.5px;">${m} (Leads)</th>`).join('')}
          <th class="numeric" style="text-align:center; background:#dbeafe; color:#1e3a8a; border-left:2px solid #93c5fd; padding:6px 8px; font-size:10.5px;">Total (Jul–Des)</th>
        </tr>
      `;
    } else {
      thead.innerHTML = `
        <tr>
          <th rowspan="2" style="width:32px; text-align:center; padding:6px 4px;">No</th>
          <th rowspan="2" style="min-width:138px; position:sticky; left:0; background:#f8fafc; z-index:2; padding:6px 8px;">Kec Bandung</th>
          ${months.map(m => `<th colspan="3" style="text-align:center; background:#fffbeb; color:#92400e; border-left:2px solid #e2e8f0; padding:6px 4px; font-size:10.5px;">${m}</th>`).join('')}
          <th colspan="3" style="text-align:center; background:#dbeafe; color:#1e3a8a; border-left:2px solid #93c5fd; padding:6px 4px; font-size:10.5px;">Total (Jul–Des)</th>
          <th rowspan="2" style="min-width:225px; text-align:left; background:#fff7ed; color:#9a3412; border-left:2px solid #fdba74; padding:6px 8px; font-size:10.5px;">Reason Not CAI (8 FOA)</th>
        </tr>
        <tr>
          ${months.map(() => `
            <th class="numeric" style="${thBase} border-left:2px solid #e2e8f0;">${prog.valueLabel === 'Leads' ? 'Lds' : 'Pot'}</th>
            <th class="numeric" style="${thBase}">CAI</th>
            <th class="numeric" style="${thBase}">%</th>
          `).join('')}
          <th class="numeric" style="${thBase} background:#eff6ff; border-left:2px solid #93c5fd;">${prog.valueLabel === 'Leads' ? 'Lds' : 'Pot'}</th>
          <th class="numeric" style="${thBase} background:#eff6ff;">CAI</th>
          <th class="numeric" style="${thBase} background:#eff6ff;">%</th>
        </tr>
      `;
    }

    const q = searchQuery.trim().toLowerCase();
    const filtered = (prog.rows || []).filter(r => {
      if (activeFoaFilter === 'foa8' && !r.isFoa) return false;
      if (activeFoaFilter === 'other22' && r.isFoa) return false;
      if (q && !r.kecamatan.toLowerCase().includes(q)) return false;
      return true;
    });

    const foaRows = filtered.filter(r => r.isFoa);
    const otherRows = filtered.filter(r => !r.isFoa);

    function escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function buildNotCaiCell(topReasons, totalCount, kecTarget, isTotalRow) {
      const borderCol = isTotalRow ? '#f59e0b' : '#fdba74';
      const bgStyle = isTotalRow ? 'background:#fef3c7;' : '';
      if (!totalCount) {
        return `<td style="padding:5px 8px; border-left:2px solid ${borderCol}; ${bgStyle} color:#94a3b8; font-size:10.5px;">0 Not CAI</td>`;
      }
      const chips = (topReasons || []).slice(0, 3).map(item =>
        `<span style="display:inline-flex; align-items:center; gap:3px; background:#fff; border:1px solid #fed7aa; color:#9a3412; border-radius:6px; padding:1px 6px; font-size:10px; font-weight:700;">${escapeHtml(item.label)} <strong style="color:#c2410c;">(${item.count})</strong></span>`
      ).join('');
      const extraCount = (topReasons || []).length > 3 ? `<span style="font-size:10px; color:#9a3412; font-weight:700;">+${topReasons.length - 3} lainnya</span>` : '';
      return `
        <td style="padding:5px 8px; border-left:2px solid ${borderCol}; ${bgStyle} vertical-align:middle; min-width:225px;">
          <div style="display:flex; flex-wrap:wrap; gap:4px; align-items:center;">
            ${chips}
            ${extraCount}
            <button type="button" class="carex-notcai-btn" data-kec="${escapeHtml(kecTarget)}" style="background:#ea580c; color:#ffffff; border:none; border-radius:6px; padding:2px 8px; font-size:10px; font-weight:800; cursor:pointer; white-space:nowrap;">
              Lihat ${totalCount} Detail
            </button>
          </div>
        </td>
      `;
    }

    function buildDistrictRow(r, idx) {
      const tdBase = 'padding:5px 5px; font-size:11px; white-space:nowrap;';
      const rowBg = r.isFoa ? 'background:#fffaf0;' : (idx % 2 === 1 ? 'background:#f8fafc;' : 'background:#ffffff;');
      const kecBg = r.isFoa
        ? 'background:#fff7ed; color:#9a3412; font-weight:800; border-left:3px solid #ea580c;'
        : `background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'}; color:#0f172a; font-weight:700;`;
      const kecBadge = r.isFoa
        ? `<span style="display:inline-flex; align-items:center; gap:4px;"><span style="background:#ea580c; color:#fff; font-size:9px; padding:1px 4px; border-radius:4px; font-weight:800;">FOA</span>${r.kecamatan}</span>`
        : r.kecamatan;
      if (isLeadsOnly) {
        return `
          <tr style="${rowBg}">
            <td style="text-align:center; font-weight:700; color:#64748b; padding:5px 4px; font-size:11px;">${r.no || '-'}</td>
            <td style="position:sticky; left:0; z-index:1; padding:5px 8px; font-size:11.5px; white-space:nowrap; ${kecBg}">${kecBadge}</td>
            ${months.map(m => {
              const cell = r.months[m] || { potensi: 0 };
              return `<td class="numeric" style="${tdBase} border-left:2px solid #e2e8f0; color:#0f172a; font-weight:700; text-align:center;">${cell.potensi}</td>`;
            }).join('')}
            <td class="numeric" style="${tdBase} font-weight:800; background:#eff6ff; border-left:2px solid #93c5fd; color:#1d4ed8; text-align:center;">${r.totalPotensi}</td>
          </tr>
        `;
      }

      const reasonTd = r.isFoa
        ? buildNotCaiCell(r.notCaiTopReasons, r.notCaiCount || 0, r.kecamatan, false)
        : `<td style="text-align:center; color:#cbd5e1; border-left:2px solid #e2e8f0; padding:5px 8px; font-size:11px;">-</td>`;

      return `
        <tr style="${rowBg}">
          <td style="text-align:center; font-weight:700; color:#64748b; padding:5px 4px; font-size:11px;">${r.no || '-'}</td>
          <td style="position:sticky; left:0; z-index:1; padding:5px 8px; font-size:11.5px; white-space:nowrap; ${kecBg}">${kecBadge}</td>
          ${months.map(m => {
            const cell = r.months[m] || { potensi: 0, cai: 0, pct: 0 };
            return `
              <td class="numeric" style="${tdBase} border-left:2px solid #e2e8f0; color:#475569;">${cell.potensi}</td>
              <td class="numeric" style="${tdBase} font-weight:700; color:#0f172a;">${cell.cai}</td>
              <td class="numeric" style="${tdBase}">${pctBadgeHtml(cell.pct)}</td>
            `;
          }).join('')}
          <td class="numeric" style="${tdBase} font-weight:800; background:#eff6ff; border-left:2px solid #93c5fd;">${r.totalPotensi}</td>
          <td class="numeric" style="${tdBase} font-weight:800; background:#eff6ff; color:#1d4ed8;">${r.totalCai}</td>
          <td class="numeric" style="${tdBase} background:#eff6ff;">${pctBadgeHtml(r.totalPct)}</td>
          ${reasonTd}
        </tr>
      `;
    }

    let html = foaRows.map((r, i) => buildDistrictRow(r, i)).join('');
    if (prog.foaTotalRow && activeFoaFilter !== 'other22' && !q) {
      const f = prog.foaTotalRow;
      const tdFoa = 'padding:6px 5px; font-size:11px; white-space:nowrap;';
      if (isLeadsOnly) {
        html += `
          <tr style="background:#fef3c7; font-weight:800; color:#78350f; border-top:2px solid #f59e0b; border-bottom:2px solid #f59e0b;">
            <td style="text-align:center; padding:6px 4px;">★</td>
            <td style="position:sticky; left:0; background:#fef3c7; z-index:1; font-weight:900; padding:6px 8px; font-size:11px; border-left:3px solid #d97706;">TOTAL 8 TARGET FOA</td>
            ${months.map(m => {
              const cell = f.months[m] || { potensi: 0 };
              return `<td class="numeric" style="${tdFoa} border-left:2px solid #fcd34d; text-align:center;">${cell.potensi}</td>`;
            }).join('')}
            <td class="numeric" style="${tdFoa} border-left:2px solid #f59e0b; text-align:center;">${f.totalPotensi}</td>
          </tr>
        `;
      } else {
        html += `
          <tr style="background:#fef3c7; font-weight:800; color:#78350f; border-top:2px solid #f59e0b; border-bottom:2px solid #f59e0b;">
            <td style="text-align:center; padding:6px 4px;">★</td>
            <td style="position:sticky; left:0; background:#fef3c7; z-index:1; font-weight:900; padding:6px 8px; font-size:11px; border-left:3px solid #d97706;">TOTAL 8 TARGET FOA</td>
            ${months.map(m => {
              const cell = f.months[m] || { potensi: 0, cai: 0, pct: 0 };
              return `
                <td class="numeric" style="${tdFoa} border-left:2px solid #fcd34d;">${cell.potensi}</td>
                <td class="numeric" style="${tdFoa}">${cell.cai}</td>
                <td class="numeric" style="${tdFoa}">${pctBadgeHtml(cell.pct)}</td>
              `;
            }).join('')}
            <td class="numeric" style="${tdFoa} border-left:2px solid #f59e0b;">${f.totalPotensi}</td>
            <td class="numeric" style="${tdFoa}">${f.totalCai}</td>
            <td class="numeric" style="${tdFoa}">${pctBadgeHtml(f.totalPct)}</td>
            ${buildNotCaiCell(f.notCaiTopReasons, f.notCaiCount || 0, 'ALL_FOA', true)}
          </tr>
        `;
      }
    }
    html += otherRows.map((r, i) => buildDistrictRow(r, i)).join('');
    const emptyColspan = isLeadsOnly ? (2 + months.length + 1) : (3 + months.length * 3 + 3);
    tbody.innerHTML = html || `<tr><td colspan="${emptyColspan}" style="text-align:center; padding:24px; color:#94a3b8;">Tidak ada kecamatan yang cocok.</td></tr>`;

    const tdFoot = 'padding:8px 5px; font-size:11px; white-space:nowrap; background:#0f172a !important; color:#ffffff !important;';
    if (isLeadsOnly) {
      tfoot.innerHTML = `
        <tr style="background:#0f172a !important; color:#ffffff !important; font-weight:800;">
          <td colspan="2" style="position:sticky; left:0; background:#0f172a !important; color:#ffffff !important; z-index:1; padding:8px; font-weight:900;">TOTAL 30 KECAMATAN</td>
          ${months.map(m => {
            const cell = (grand.months && grand.months[m]) || { potensi: 0 };
            return `<td class="numeric" style="${tdFoot} border-left:2px solid #334155; text-align:center;">${cell.potensi}</td>`;
          }).join('')}
          <td class="numeric" style="${tdFoot} border-left:2px solid #475569; color:#60a5fa !important; text-align:center;">${grand.totalPotensi}</td>
        </tr>
      `;
    } else {
      tfoot.innerHTML = `
        <tr style="background:#0f172a !important; color:#ffffff !important; font-weight:800;">
          <td colspan="2" style="position:sticky; left:0; background:#0f172a !important; color:#ffffff !important; z-index:1; padding:8px; font-weight:900;">TOTAL 30 KECAMATAN</td>
          ${months.map(m => {
            const cell = (grand.months && grand.months[m]) || { potensi: 0, cai: 0, pct: 0 };
            return `
              <td class="numeric" style="${tdFoot} border-left:2px solid #334155;">${cell.potensi}</td>
              <td class="numeric" style="${tdFoot} color:#60a5fa !important;">${cell.cai}</td>
              <td class="numeric" style="${tdFoot} color:#4ade80 !important;">${cell.pct}%</td>
            `;
          }).join('')}
          <td class="numeric" style="${tdFoot} border-left:2px solid #475569;">${grand.totalPotensi}</td>
          <td class="numeric" style="${tdFoot} color:#60a5fa !important;">${grand.totalCai}</td>
          <td class="numeric" style="${tdFoot} color:#4ade80 !important;">${grand.totalPct}%</td>
          <td style="${tdFoot} text-align:center; border-left:2px solid #475569; color:#94a3b8 !important;">Khusus 8 FOA</td>
        </tr>
      `;
    }

    tbody.querySelectorAll('.carex-notcai-btn').forEach(btn => {
      btn.addEventListener('click', () => openNotCaiModal(prog, btn.dataset.kec));
    });
  }

  function ensureNotCaiModal() {
    let modal = document.getElementById('carex-notcai-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'carex-notcai-modal';
    modal.style.cssText = 'display:none; position:fixed; inset:0; z-index:99999; background:rgba(15,23,42,0.65); backdrop-filter:blur(3px); align-items:center; justify-content:center; padding:16px;';
    modal.innerHTML = `
      <div style="background:#ffffff; width:100%; max-width:960px; max-height:88vh; border-radius:16px; box-shadow:0 24px 60px rgba(15,23,42,0.35); display:flex; flex-direction:column; overflow:hidden;">
        <div style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%); color:#ffffff; padding:14px 18px; display:flex; justify-content:space-between; align-items:center; gap:12px;">
          <div>
            <div id="carex-modal-subtitle" style="font-size:11px; font-weight:800; color:#fdba74; text-transform:uppercase; letter-spacing:0.5px;">NOT CAI — 8 TARGET FOA</div>
            <h3 id="carex-modal-title" style="margin:2px 0 0 0; font-size:16px; color:#ffffff;">Detail Reason Not CAI</h3>
          </div>
          <button type="button" id="carex-modal-close" style="background:rgba(255,255,255,0.14); color:#ffffff; border:none; width:32px; height:32px; border-radius:8px; font-size:18px; font-weight:800; cursor:pointer;">&times;</button>
        </div>
        <div style="padding:12px 18px; background:#f8fafc; border-bottom:1px solid #e2e8f0; display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
          <select id="carex-modal-bulan" style="padding:6px 10px; border-radius:8px; border:1px solid #cbd5e1; font-size:12px; font-weight:700;">
            <option value="all">Semua Bulan</option>
          </select>
          <select id="carex-modal-hasil" style="padding:6px 10px; border-radius:8px; border:1px solid #cbd5e1; font-size:12px; font-weight:700;">
            <option value="all">Semua Hasil FU</option>
          </select>
          <input type="text" id="carex-modal-search" placeholder="Cari VIN / Reason FU..." style="flex:1; min-width:180px; padding:6px 10px; border-radius:8px; border:1px solid #cbd5e1; font-size:12px;" />
        </div>
        <div id="carex-modal-chips" style="padding:10px 18px; background:#fffaf0; border-bottom:1px solid #fed7aa; display:flex; flex-wrap:wrap; gap:6px;"></div>
        <div style="flex:1; overflow:auto; padding:0 18px 16px 18px;">
          <table class="corporate-data-table" style="width:100%; border-collapse:collapse; font-size:12px; margin-top:10px;">
            <thead>
              <tr style="background:#f1f5f9; position:sticky; top:0; z-index:1;">
                <th style="padding:8px 6px; text-align:center; width:40px;">No</th>
                <th style="padding:8px 8px; text-align:left;">VIN</th>
                <th style="padding:8px 8px; text-align:left;">Kecamatan</th>
                <th style="padding:8px 8px; text-align:left;">Bulan</th>
                <th style="padding:8px 8px; text-align:left;">Hasil FU</th>
                <th style="padding:8px 8px; text-align:left;">Reason FU</th>
              </tr>
            </thead>
            <tbody id="carex-modal-tbody"></tbody>
          </table>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => { modal.style.display = 'none'; };
    modal.querySelector('#carex-modal-close').addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.style.display === 'flex') close(); });
    return modal;
  }

  function openNotCaiModal(prog, kecTarget) {
    const modal = ensureNotCaiModal();
    const esc = (s) => String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const foaRows = (prog.rows || []).filter(r => r.isFoa);
    const allRecords = kecTarget === 'ALL_FOA'
      ? foaRows.flatMap(r => r.notCaiRecords || [])
      : ((foaRows.find(r => r.kecamatan === kecTarget) || {}).notCaiRecords || []);

    const titleEl = modal.querySelector('#carex-modal-title');
    const subEl = modal.querySelector('#carex-modal-subtitle');
    const bulanSel = modal.querySelector('#carex-modal-bulan');
    const hasilSel = modal.querySelector('#carex-modal-hasil');
    const searchEl = modal.querySelector('#carex-modal-search');
    const chipsEl = modal.querySelector('#carex-modal-chips');
    const tbodyEl = modal.querySelector('#carex-modal-tbody');

    const labelKec = kecTarget === 'ALL_FOA' ? 'Semua 8 Kecamatan Target FOA' : `Kecamatan ${kecTarget}`;
    if (subEl) subEl.textContent = `${prog.label.toUpperCase()} — NOT CAI`;
    if (titleEl) titleEl.textContent = `${labelKec} (${allRecords.length} Data Not CAI)`;

    const months = Array.from(new Set(allRecords.map(r => r.bulan).filter(Boolean)));
    const hasils = Array.from(new Set(allRecords.map(r => r.hasilFu).filter(Boolean))).sort();
    bulanSel.innerHTML = `<option value="all">Semua Bulan</option>` + months.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
    hasilSel.innerHTML = `<option value="all">Semua Hasil FU</option>` + hasils.map(h => `<option value="${esc(h)}">${esc(h)}</option>`).join('');
    searchEl.value = '';

    const renderModalRows = () => {
      const bVal = bulanSel.value;
      const hVal = hasilSel.value;
      const q = searchEl.value.trim().toLowerCase();
      const filtered = allRecords.filter(r => {
        if (bVal !== 'all' && r.bulan !== bVal) return false;
        if (hVal !== 'all' && r.hasilFu !== hVal) return false;
        if (q) {
          const hay = `${r.vin} ${r.kecamatan} ${r.bulan} ${r.hasilFu} ${r.reasonFu}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const counts = {};
      filtered.forEach(r => { counts[r.hasilFu] = (counts[r.hasilFu] || 0) + 1; });
      chipsEl.innerHTML = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `<span style="background:#fff; border:1px solid #fdba74; color:#9a3412; border-radius:999px; padding:2px 10px; font-size:11px; font-weight:700;">${esc(k)}: <strong>${v}</strong></span>`)
        .join('') || '<span style="font-size:11.5px; color:#64748b;">Tidak ada data.</span>';

      tbodyEl.innerHTML = filtered.map((r, i) => `
        <tr style="border-bottom:1px solid #e2e8f0; ${i % 2 === 1 ? 'background:#f8fafc;' : ''}">
          <td style="padding:7px 6px; text-align:center; color:#64748b; font-weight:700;">${i + 1}</td>
          <td style="padding:7px 8px; font-family:monospace; font-weight:700; color:#0f172a;">${esc(r.vin)}</td>
          <td style="padding:7px 8px; font-weight:700; color:#9a3412;">${esc(r.kecamatan)}</td>
          <td style="padding:7px 8px;">${esc(r.bulan)}</td>
          <td style="padding:7px 8px;"><span style="background:#fef3c7; color:#92400e; padding:2px 7px; border-radius:6px; font-size:11px; font-weight:700;">${esc(r.hasilFu)}</span></td>
          <td style="padding:7px 8px; color:#334155;">${esc(r.reasonFu)}</td>
        </tr>
      `).join('') || `<tr><td colspan="6" style="text-align:center; padding:20px; color:#94a3b8;">Tidak ada data Not CAI yang cocok.</td></tr>`;
    };

    bulanSel.onchange = renderModalRows;
    hasilSel.onchange = renderModalRows;
    searchEl.oninput = renderModalRows;
    renderModalRows();
    modal.style.display = 'flex';
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.carex-prog-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeProgram = btn.dataset.prog || 'carex';
        renderCarexPane();
      });
    });

    const foaSel = document.getElementById('carex-foa-filter');
    if (foaSel) {
      foaSel.addEventListener('change', (e) => {
        activeFoaFilter = e.target.value || 'all';
        renderCarexPane();
      });
    }

    const searchInp = document.getElementById('carex-search-input');
    if (searchInp) {
      searchInp.addEventListener('input', (e) => {
        searchQuery = e.target.value || '';
        renderCarexPane();
      });
    }

    const syncBtn = document.getElementById('btn-sync-carex');
    if (syncBtn) {
      syncBtn.addEventListener('click', () => fetchCarexRekap(true));
    }

    fetchCarexRekap(false);
    document.querySelectorAll('.tab-nav-link[data-target="pane-carex"]').forEach(tab => {
      tab.addEventListener('click', () => {
        if (!rekapData) fetchCarexRekap(false);
        else setTimeout(renderCarexPane, 40);
      });
    });
  });
})();
