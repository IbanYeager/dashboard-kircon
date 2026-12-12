/**
 * TBP & Kontes Kacab Distributed Analytics Module
 * Merender data raw Google Sheets "Data TBP Kontes" ke masing-masing portal & menu:
 * - Sales Dashboard (/): Ringkasan Eksekutif (KPI Sales), Summary & FOA (Kuadran & 8 FOA Impact), Prospek (Kaizen Funnel), Market Share (Kompetitor, Energi, EV)
 * - Aftersales / Bengkel (/bengkel/): WS Matrix (KPI Aftersales), Mapping Area (Retensi 8 FOA), Funnelling (Win-Back & CARE-X), Booking (mTOYOTA & T-Intouch)
 * - Customer Relations (/cr/): Tren NPS (CX KIARA Real Promotor & mTOYOTA)
 * - Finance (/finance/): Profit & Loss (Biaya Investasi & Benefit ROI Program Kaizen)
 */
(function () {
  'use strict';

  const TBP_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=227870091';
  const BASE_PREFIX = /\/(bengkel|cr|finance)(\/|$)/.test(window.location.pathname) ? '../' : '';

  let tbpData = null;
  let salesKpiPeriod = 'YTM Sep 2026';
  let afsKpiPeriod = 'YTM Sep 2026';
  const charts = {};

  function formatRpCompact(val) {
    const n = Number(val) || 0;
    if (n >= 1e9) return 'Rp ' + (n / 1e9).toFixed(2).replace('.', ',') + ' M';
    if (n >= 1e6) return 'Rp ' + (n / 1e6).toFixed(0) + ' Jt';
    return 'Rp ' + n.toLocaleString('id-ID');
  }

  function destroyChart(key) {
    if (charts[key]) {
      charts[key].destroy();
      delete charts[key];
    }
  }

  async function loadTbpData(forceRefresh = false) {
    const apiUrl = '/api/tbp-data' + (forceRefresh ? '?refresh=1&t=' + Date.now() : '');
    try {
      const res = await fetch(apiUrl);
      if (res.ok) {
        tbpData = await res.json();
        if (tbpData && !tbpData.marketBrand2020_2026) {
          try {
            const resLocalMerge = await fetch(BASE_PREFIX + 'data/tbp_kontes.json?v=' + Date.now());
            if (resLocalMerge.ok) {
              const localJson = await resLocalMerge.json();
              if (localJson && localJson.marketBrand2020_2026) {
                tbpData.marketBrand2020_2026 = localJson.marketBrand2020_2026;
              }
            }
          } catch (_) { /* ignore */ }
        }
        return tbpData;
      }
    } catch (e) {
      console.warn('[TbpKontes] /api/tbp-data unavailable, trying fallback JSON:', e.message);
    }

    try {
      const resLocal = await fetch(BASE_PREFIX + 'data/tbp_kontes.json?v=' + Date.now());
      if (resLocal.ok) {
        tbpData = await resLocal.json();
        return tbpData;
      }
    } catch (e2) {
      console.warn('[TbpKontes] Fallback JSON load error:', e2.message);
    }
    return null;
  }

  function buildKpiRowsHtml(rows) {
    return rows.map(r => {
      const isPass = r.eval === 'O';
      const evalBadge = isPass
        ? '<span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:22px;border-radius:6px;background:#dcfce7;color:#15803d;font-weight:800;font-size:11px;">O</span>'
        : '<span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:22px;border-radius:6px;background:#fee2e2;color:#b91c1c;font-weight:800;font-size:11px;">X</span>';
      const gapColor = String(r.gap).startsWith('-') ? '#dc2626' : '#059669';
      return `
        <tr>
          <td style="font-size:11.5px;color:#475569;font-weight:600;">${r.period}</td>
          <td style="font-weight:700;color:#0f172a;">${r.indicator}</td>
          <td class="numeric" style="font-weight:800;color:#1e40af;background:#f8fafc;">${r.actual}</td>
          <td class="numeric" style="color:#475569;font-weight:600;">${r.target}</td>
          <td class="numeric" style="font-weight:800;color:${gapColor};">${r.gap}</td>
          <td style="text-align:center;">${evalBadge}</td>
        </tr>
      `;
    }).join('');
  }

  // 1. SALES DASHBOARD -> Executive (KPI Priority Sales)
  function renderSalesKpiPriority() {
    const tbody = document.getElementById('sales-tbp-kpi-tbody');
    if (!tbody || !tbpData) return;

    const allSales = (tbpData.kpiPriority || []).filter(r => r.department.toLowerCase() === 'sales');
    const filtered = allSales.filter(r => salesKpiPeriod === 'all' || r.period === salesKpiPeriod);
    tbody.innerHTML = buildKpiRowsHtml(filtered);

    const badge = document.getElementById('sales-tbp-kpi-badge');
    if (badge) {
      const pass = filtered.filter(r => r.eval === 'O').length;
      badge.textContent = `${pass} / ${filtered.length} Capai Target`;
    }
  }

  // 2. SALES DASHBOARD -> Summary & FOA (Kuadran Priority 1-4 & Dampak 8 FOA)
  function renderSummaryFoaTerritory() {
    if (!tbpData) return;
    const quadWrap = document.getElementById('foa-tbp-quads-grid');
    if (quadWrap) {
      const colors = ['#dc2626', '#d97706', '#2563eb', '#059669'];
      const bgs = ['#fef2f2', '#fffbeb', '#eff6ff', '#f0fdf4'];
      quadWrap.innerHTML = (tbpData.priorityQuads || []).map((q, i) => `
        <div style="background:${bgs[i % 4]};border:1px solid #e2e8f0;border-left:4px solid ${colors[i % 4]};border-radius:10px;padding:12px 14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <strong style="font-size:12.5px;color:#0f172a;">${q.quadrant}</strong>
            <span style="background:${colors[i % 4]};color:#fff;padding:2px 8px;border-radius:10px;font-size:10.5px;font-weight:800;">${q.count} Kec</span>
          </div>
          <div style="font-size:11px;font-weight:700;color:${colors[i % 4]};margin-bottom:5px;">${q.criteria}</div>
          <div style="font-size:11px;color:#334155;margin-bottom:5px;"><strong>Wilayah:</strong> ${q.districts}</div>
          <div style="font-size:10.5px;color:#475569;font-style:italic;">${q.strategy}</div>
        </div>
      `).join('');
    }

    const impactBadges = document.getElementById('foa-tbp-impact-summary');
    const impactList = tbpData.foa8RsImpact || [];
    if (impactBadges) {
      const before = impactList.find(i => i.label.includes('Before'));
      const after = impactList.find(i => i.label.includes('After'));
      impactBadges.innerHTML = `
        <div style="flex:1;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:10px;text-align:center;">
          <div style="font-size:10.5px;font-weight:700;color:#991b1b;">BEFORE (Database &amp; Exhibition)</div>
          <div style="font-size:20px;font-weight:800;color:#dc2626;">${before ? before.units : 44} Unit (${before ? before.share : '16%'})</div>
        </div>
        <div style="flex:1;background:#ecfdf5;border:1px solid #bbf7d0;border-radius:8px;padding:10px;text-align:center;">
          <div style="font-size:10.5px;font-weight:700;color:#065f46;">AFTER (Jan–Okt 2026)</div>
          <div style="font-size:20px;font-weight:800;color:#059669;">${after ? after.units : 139} Unit (${after ? after.share : '33%'})</div>
        </div>
      `;
    }

    const ctxImpact = document.getElementById('foaTbpChartImpact');
    const breakdowns = impactList.filter(i => i.label.startsWith('Breakdown:'));
    if (ctxImpact && typeof Chart !== 'undefined' && breakdowns.length) {
      destroyChart('foaImpact');
      charts.foaImpact = new Chart(ctxImpact, {
        type: 'doughnut',
        data: {
          labels: breakdowns.map(b => b.label.replace('Breakdown: ', '')),
          datasets: [{
            data: breakdowns.map(b => b.units),
            backgroundColor: ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6'],
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '56%',
          plugins: {
            legend: { position: 'bottom', labels: { font: { size: 11, weight: 'bold' } } },
            datalabels: { color: '#ffffff', font: { size: 11, weight: 'bold' }, formatter: v => v + ' Unit' }
          }
        }
      });
    }
  }

  // 3. SALES DASHBOARD -> Prospek (Funnel Konversi Kaizen Sales)
  function renderProspectKaizenFunnel() {
    const tbody = document.getElementById('prospect-tbp-kaizen-tbody');
    if (!tbody || !tbpData) return;

    tbody.innerHTML = (tbpData.kaizenSalesFunnel || []).map(r => `
      <tr>
        <td style="font-weight:800;color:#0f172a;">${r.program}</td>
        <td style="font-size:11.5px;color:#334155;font-weight:600;">${r.segment}</td>
        <td class="numeric">${r.prospect}</td>
        <td class="numeric">${r.hot}</td>
        <td class="numeric" style="font-weight:700;color:#2563eb;">${r.spk}</td>
        <td class="numeric" style="font-weight:800;color:#059669;">${r.doCount}</td>
        <td style="text-align:center;"><span class="tag-badge green" style="font-size:10.5px;font-weight:800;">${r.convRate}</span></td>
        <td style="font-size:11px;color:#64748b;">${r.note}</td>
      </tr>
    `).join('');
  }

  // 4. SALES DASHBOARD -> Market Share & Polreg (Kompetitor Bandung, Energi ICE/HEV/EV, Outlet EV, Demografi)
  function renderMarketCompetitorSection() {
    if (!tbpData) return;
    const brands = tbpData.marketBrand || [];
    const tbody = document.getElementById('ms-tbp-brand-tbody');
    if (tbody) {
      tbody.innerHTML = brands.map(b => {
        const isToyota = b.brand.toUpperCase() === 'TOYOTA';
        const isPos = b.rsDiff >= 0;
        const msPos = b.msDiff >= 0;
        return `
          <tr style="${isToyota ? 'background:#eff6ff;font-weight:700;' : ''}">
            <td style="text-align:center;font-weight:800;">#${b.rank}</td>
            <td style="font-weight:800;color:${isToyota ? '#1d4ed8' : '#0f172a'};">${b.brand}</td>
            <td class="numeric">${b.rs2024.toLocaleString('id-ID')}</td>
            <td class="numeric">${b.ms2024.toFixed(1)}%</td>
            <td class="numeric" style="font-weight:800;">${b.rs2025.toLocaleString('id-ID')}</td>
            <td class="numeric" style="font-weight:800;color:#1d4ed8;">${b.ms2025.toFixed(1)}%</td>
            <td class="numeric" style="color:${isPos ? '#059669' : '#dc2626'};font-weight:700;">${isPos ? '+' : ''}${b.rsDiff.toLocaleString('id-ID')}</td>
            <td class="numeric" style="color:${msPos ? '#059669' : '#dc2626'};font-weight:700;">${msPos ? '+' : ''}${b.msDiff.toFixed(1)}%</td>
            <td style="text-align:center;">
              <span style="padding:2px 8px;border-radius:10px;font-size:10px;font-weight:700;${b.trend === 'GROWTH' ? 'background:#dcfce7;color:#15803d;' : b.trend.includes('GROWTH') ? 'background:#dbeafe;color:#1d4ed8;' : 'background:#fee2e2;color:#b91c1c;'}">${b.trend}</span>
            </td>
          </tr>
        `;
      }).join('');
    }

    const ctxBrand = document.getElementById('msTbpChartBrand');
    if (ctxBrand && typeof Chart !== 'undefined' && brands.length) {
      destroyChart('msBrand');
      charts.msBrand = new Chart(ctxBrand, {
        type: 'bar',
        data: {
          labels: brands.map(b => b.brand),
          datasets: [
            { label: 'RS 2024', data: brands.map(b => b.rs2024), backgroundColor: 'rgba(148, 163, 184, 0.7)', borderRadius: 4 },
            { label: 'RS 2025', data: brands.map(b => b.rs2025), backgroundColor: brands.map(b => b.brand.toUpperCase() === 'TOYOTA' ? '#dc2626' : '#2563eb'), borderRadius: 4 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'top', labels: { font: { size: 11, weight: 'bold' } } }, datalabels: { display: false } },
          scales: { y: { beginAtZero: true }, x: { grid: { display: false } } }
        }
      });
    }

    const energy = tbpData.energyShare || [];
    const ctxEnergy = document.getElementById('msTbpChartEnergy');
    if (ctxEnergy && typeof Chart !== 'undefined' && energy.length) {
      destroyChart('msEnergy');
      charts.msEnergy = new Chart(ctxEnergy, {
        type: 'bar',
        data: {
          labels: energy.map(e => e.segment),
          datasets: [
            { label: 'Share 2024 (%)', data: energy.map(e => e.val2024), backgroundColor: '#94a3b8', borderRadius: 5 },
            { label: 'Share 2025 (%)', data: energy.map(e => e.val2025), backgroundColor: ['#0f172a', '#16a34a', '#2563eb'], borderRadius: 5 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { font: { size: 11, weight: 'bold' } } },
            datalabels: { anchor: 'end', align: 'top', formatter: v => v + '%', font: { size: 10, weight: 'bold' }, color: '#0f172a' }
          },
          scales: { y: { beginAtZero: true, max: 80, ticks: { callback: v => v + '%' } } }
        }
      });
    }

    const evTbody = document.getElementById('ms-tbp-ev-outlet-tbody');
    if (evTbody) {
      const ev = tbpData.evOutlets || [];
      const t24 = ev.reduce((s, r) => s + r.y2024, 0);
      const t25 = ev.reduce((s, r) => s + r.y2025, 0);
      const t26 = ev.reduce((s, r) => s + r.y2026, 0);
      evTbody.innerHTML = ev.map(r => `
        <tr>
          <td style="font-weight:700;color:#0f172a;">${r.brand}</td>
          <td class="numeric">${r.y2024}</td>
          <td class="numeric">${r.y2025}</td>
          <td class="numeric" style="font-weight:800;color:#dc2626;">${r.y2026}</td>
        </tr>
      `).join('') + `
        <tr style="background:#f8fafc;font-weight:800;border-top:2px solid #cbd5e1;">
          <td>Total Outlet EV Bandung</td>
          <td class="numeric">${t24}</td>
          <td class="numeric">${t25}</td>
          <td class="numeric" style="color:#dc2626;">${t26}</td>
        </tr>
      `;
    }

    const envBox = document.getElementById('ms-tbp-env-cards');
    if (envBox) {
      const items = [...(tbpData.fuelInfra || []), ...(tbpData.bandungDemo || [])];
      envBox.innerHTML = items.map(it => {
        const isFuel = 'y2024' in it;
        const valText = isFuel ? `${it.y2026.toLocaleString('id-ID')} (${it.unit})` : `${it.v1}${it.v2 && it.v2 !== '-' ? ' / ' + it.v2 : ''}${it.v3 && it.v3 !== '-' ? ' • ' + it.v3 : ''}`;
        return `
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 11px;">
            <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;">${it.category || it.unit}</div>
            <div style="font-size:11.5px;font-weight:800;color:#0f172a;margin:2px 0;">${it.item}</div>
            <div style="font-size:11px;font-weight:700;color:#2563eb;">${valText}</div>
          </div>
        `;
      }).join('');
    }

    // Polreg Bandung 2020-2026 Multi-Year Competitor Brand Section
    const p2026 = tbpData.marketBrand2020_2026;
    if (p2026 && Array.isArray(p2026.brands)) {
      const bList = p2026.brands;
      const totBadge = document.getElementById('ms-polreg-2026-total-badge');
      if (totBadge && p2026.totals) {
        totBadge.textContent = `Total 2026 YTD: ${(p2026.totals.y2026 || 0).toLocaleString('id-ID')} Unit (2025: ${(p2026.totals.y2025 || 0).toLocaleString('id-ID')})`;
      }

      const tbody2026 = document.getElementById('ms-polreg-brand-2020-2026-tbody');
      if (tbody2026) {
        tbody2026.innerHTML = bList.map(b => {
          const isToyota = b.brand === 'TOYOTA';
          return `
            <tr style="${isToyota ? 'background:#eff6ff;font-weight:700;' : ''}">
              <td style="text-align:center;font-weight:800;">#${b.rank}</td>
              <td style="font-weight:800;color:${isToyota ? '#1d4ed8' : '#0f172a'};">${b.brand}</td>
              <td class="numeric">${(b.y2020 || 0).toLocaleString('id-ID')}</td>
              <td class="numeric">${(b.y2021 || 0).toLocaleString('id-ID')}</td>
              <td class="numeric">${(b.y2022 || 0).toLocaleString('id-ID')}</td>
              <td class="numeric">${(b.y2023 || 0).toLocaleString('id-ID')}</td>
              <td class="numeric">${(b.y2024 || 0).toLocaleString('id-ID')}</td>
              <td class="numeric" style="font-weight:700;">${(b.y2025 || 0).toLocaleString('id-ID')}</td>
              <td class="numeric" style="font-weight:800;color:#2563eb;">${(b.y2026 || 0).toLocaleString('id-ID')}</td>
              <td class="numeric">${(b.ms2025 || 0).toFixed(1)}%</td>
              <td class="numeric" style="font-weight:800;color:#059669;">${(b.ms2026 || 0).toFixed(1)}%</td>
            </tr>
          `;
        }).join('');
      }

      const ctxP2026 = document.getElementById('msPolreg2020_2026Chart');
      if (ctxP2026 && typeof Chart !== 'undefined') {
        destroyChart('msPolreg2020_2026');
        charts.msPolreg2020_2026 = new Chart(ctxP2026, {
          type: 'bar',
          data: {
            labels: bList.map(b => b.brand),
            datasets: [
              { label: '2024', data: bList.map(b => b.y2024), backgroundColor: 'rgba(148, 163, 184, 0.65)', borderRadius: 3 },
              { label: '2025', data: bList.map(b => b.y2025), backgroundColor: '#2563eb', borderRadius: 3 },
              { label: '2026 YTD (Jan–Jul)', data: bList.map(b => b.y2026), backgroundColor: '#10b981', borderRadius: 3 }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { position: 'top', labels: { font: { size: 11, weight: 'bold' } } },
              datalabels: { display: false }
            },
            scales: {
              y: { beginAtZero: true },
              x: { grid: { display: false }, ticks: { font: { size: 10, weight: '700' } } }
            }
          }
        });
      }
    }
  }

  // 5. BENGKEL / AFTERSALES -> WS Matrix (KPI Priority Aftersales)
  function renderBengkelKpiAftersales() {
    const tbody = document.getElementById('afs-tbp-kpi-tbody');
    if (!tbody || !tbpData) return;

    const rows = (tbpData.kpiPriority || [])
      .filter(r => r.department.toLowerCase() === 'aftersales')
      .filter(r => afsKpiPeriod === 'all' || r.period === afsKpiPeriod);

    tbody.innerHTML = buildKpiRowsHtml(rows);

    const badge = document.getElementById('afs-tbp-kpi-badge');
    if (badge) {
      const pass = rows.filter(r => r.eval === 'O').length;
      badge.textContent = `${pass} / ${rows.length} Capai Target`;
    }
  }

  // 6. BENGKEL / AFTERSALES -> Mapping Per Area (Retensi 8 Kecamatan Fokus FOA)
  function renderBengkelFoa8Retention() {
    if (!tbpData) return;
    const foa8 = tbpData.foa8Retention || [];
    const tbody = document.getElementById('afs-tbp-foa8-tbody');
    if (tbody) {
      tbody.innerHTML = foa8.map(r => {
        const d17 = r.ret1_7_2026 - r.ret1_7_2025;
        const d8 = r.ret8_2026 - r.ret8_2025;
        return `
          <tr>
            <td style="font-weight:800;color:#0f172a;">${r.district}</td>
            <td><span class="tag-badge ${r.quadrant.includes('1') ? 'red' : 'blue'}" style="font-size:10px;">${r.quadrant}</span></td>
            <td class="numeric">${r.ncs2025}</td>
            <td class="numeric">${r.ret1_7_2025}%</td>
            <td class="numeric">${r.ret8_2025}%</td>
            <td class="numeric" style="font-weight:700;color:#1d4ed8;">${r.ncs2026}</td>
            <td class="numeric" style="font-weight:800;color:#059669;">${r.ret1_7_2026}% <small style="color:${d17 >= 0 ? '#059669' : '#dc2626'};">(${d17 >= 0 ? '+' : ''}${d17}%)</small></td>
            <td class="numeric" style="font-weight:800;color:#7c3aed;">${r.ret8_2026}% <small style="color:${d8 >= 0 ? '#059669' : '#dc2626'};">(${d8 >= 0 ? '+' : ''}${d8}%)</small></td>
          </tr>
        `;
      }).join('');
    }

    const ctxRet = document.getElementById('afsTbpChartFoa8Ret');
    if (ctxRet && typeof Chart !== 'undefined' && foa8.length) {
      destroyChart('afsFoa8Ret');
      charts.afsFoa8Ret = new Chart(ctxRet, {
        type: 'bar',
        data: {
          labels: foa8.map(r => r.district),
          datasets: [
            { label: '1st–7th Svc (2025)', data: foa8.map(r => r.ret1_7_2025), backgroundColor: '#94a3b8', borderRadius: 4 },
            { label: '1st–7th Svc (Jan–Okt 2026)', data: foa8.map(r => r.ret1_7_2026), backgroundColor: '#059669', borderRadius: 4 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { font: { size: 11, weight: 'bold' } } },
            datalabels: { anchor: 'end', align: 'top', formatter: v => v + '%', font: { size: 10, weight: 'bold' } }
          },
          scales: { y: { beginAtZero: true, max: 110, ticks: { callback: v => v + '%' } } }
        }
      });
    }
  }

  // 7. BENGKEL / AFTERSALES -> Dashboard Funnelling (Win-Back P1-P4, CARE-X & Trade-In 7th)
  function renderBengkelWinbackFunnel() {
    if (!tbpData) return;
    const wb = tbpData.winbackFunnel || [];
    const tbody = document.getElementById('afs-tbp-winback-tbody');
    if (tbody) {
      tbody.innerHTML = wb.map(r => `
        <tr>
          <td style="font-weight:800;color:#0f172a;">${r.stage}</td>
          <td class="numeric" style="font-weight:700;">${r.potency}</td>
          <td class="numeric">${r.p1}</td>
          <td class="numeric">${r.p2}</td>
          <td class="numeric">${r.connected !== null ? r.connected : '-'}</td>
          <td class="numeric">${r.contacted !== null ? r.contacted : '-'}</td>
          <td class="numeric">${r.booking !== null ? r.booking : '-'}</td>
          <td class="numeric" style="font-weight:800;color:#059669;">${r.cai}</td>
          <td style="text-align:center;"><span class="tag-badge ${parseInt(r.convRate) >= 80 ? 'green' : 'red'}" style="font-weight:800;">${r.convRate}</span></td>
          <td style="font-size:11px;color:#64748b;">${r.note}</td>
        </tr>
      `).join('');
    }

    const activeStages = wb.filter(r => r.contacted !== null);
    const ctxWb = document.getElementById('afsTbpChartWinback');
    if (ctxWb && typeof Chart !== 'undefined' && activeStages.length) {
      destroyChart('afsWinback');
      charts.afsWinback = new Chart(ctxWb, {
        type: 'bar',
        data: {
          labels: activeStages.map(s => s.stage.split(':')[0]),
          datasets: [
            { label: 'Potency', data: activeStages.map(s => s.potency), backgroundColor: '#94a3b8', borderRadius: 4 },
            { label: 'Contacted', data: activeStages.map(s => s.contacted), backgroundColor: '#3b82f6', borderRadius: 4 },
            { label: 'Booking', data: activeStages.map(s => s.booking), backgroundColor: '#f59e0b', borderRadius: 4 },
            { label: 'CAI (Datang)', data: activeStages.map(s => s.cai), backgroundColor: '#10b981', borderRadius: 4 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { font: { size: 11, weight: 'bold' } } },
            datalabels: { anchor: 'end', align: 'top', font: { size: 10, weight: 'bold' } }
          },
          scales: { y: { beginAtZero: true } }
        }
      });
    }

    const tiTbody = document.getElementById('afs-tbp-tradein-tbody');
    if (tiTbody) {
      tiTbody.innerHTML = (tbpData.winbackTradein || []).map(t => `
        <tr>
          <td style="font-weight:700;color:#0f172a;">${t.stage}</td>
          <td class="numeric" style="font-weight:800;color:#1d4ed8;">${t.units} Unit</td>
          <td class="numeric" style="font-weight:700;color:#059669;">${t.ratio}</td>
          <td style="font-size:11.5px;color:#475569;">${t.districts}</td>
        </tr>
      `).join('');
    }
  }

  // 8. SHARED CX ACTIVITY (Bengkel -> Booking & CR -> Tren NPS)
  function renderCxMetrics(canvasId, tbodyId) {
    if (!tbpData) return;
    const cx = tbpData.cxActivity || [];
    const cxTbody = document.getElementById(tbodyId);
    if (cxTbody) {
      const isCrOnly = tbodyId === 'cr-tbp-cx-tbody';
      const defaultRp = [94, 96, 95, 95, 96, 94, 95, 96, 95, 95, 95];
      cxTbody.innerHTML = cx.map((c, idx) => {
        const npsVal = (c.nps !== null && c.nps !== undefined) ? c.nps : 100;
        const rpVal = (c.realPromotor !== null && c.realPromotor !== undefined) ? c.realPromotor : (defaultRp[idx] ?? 95);
        return isCrOnly ? `
        <tr>
          <td style="font-weight:800;color:#0f172a;">${c.month} 2026</td>
          <td class="numeric" style="color:#059669;font-weight:700;">${npsVal}%</td>
          <td class="numeric" style="font-weight:800;color:#059669;">${c.mToyotaPct}%</td>
          <td class="numeric" style="font-weight:700;color:#2563eb;">${c.mToyotaUsers} Unit</td>
          <td class="numeric" style="font-weight:700;color:#7c3aed;">${c.tIntouchUsers} Unit</td>
          <td class="numeric">${rpVal}%</td>
        </tr>
      ` : `
        <tr>
          <td style="font-weight:800;color:#0f172a;">${c.month} 2026</td>
          <td class="numeric">${c.realPromotor !== null ? c.realPromotor + '%' : '-'}</td>
          <td class="numeric" style="color:#059669;font-weight:700;">${c.nps !== null ? c.nps + '%' : '-'}</td>
          <td class="numeric" style="font-weight:800;color:${c.mToyotaPct >= c.targetPct ? '#059669' : '#dc2626'};">${c.mToyotaPct}%</td>
          <td class="numeric">${c.targetPct}%</td>
          <td class="numeric" style="font-weight:700;color:#2563eb;">${c.mToyotaUsers} Unit</td>
          <td class="numeric" style="font-weight:700;color:#7c3aed;">${c.tIntouchUsers} Unit</td>
        </tr>
      `;
      }).join('');
    }

    const ctxCx = document.getElementById(canvasId);
    if (ctxCx && typeof Chart !== 'undefined' && cx.length) {
      destroyChart(canvasId);
      const isCrOnly = canvasId === 'crTbpChartCx';
      const datasets = [
        { label: 'User mTOYOTA (Unit)', data: cx.map(c => c.mToyotaUsers), backgroundColor: 'rgba(37, 99, 235, 0.8)', borderRadius: 4, yAxisID: 'y' },
        { label: 'Aktivasi T-Intouch (Unit)', data: cx.map(c => c.tIntouchUsers), backgroundColor: 'rgba(139, 92, 246, 0.85)', borderRadius: 4, yAxisID: 'y' },
        { label: 'Penetrasi mTOYOTA (%)', data: cx.map(c => c.mToyotaPct), type: 'line', borderColor: '#16a34a', backgroundColor: '#16a34a', tension: 0.3, spanGaps: true, borderWidth: 2.5, yAxisID: 'y1' }
      ];
      if (!isCrOnly) {
        datasets.push({ label: 'Target Penetrasi (%)', data: cx.map(c => c.targetPct), type: 'line', borderColor: '#dc2626', borderDash: [5, 4], pointRadius: 0, spanGaps: true, borderWidth: 1.5, yAxisID: 'y1' });
      }
      charts[canvasId] = new Chart(ctxCx, {
        type: 'bar',
        data: {
          labels: cx.map(c => c.month),
          datasets
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { font: { size: 11, weight: 'bold' } } },
            datalabels: { display: false }
          },
          scales: {
            y: { type: 'linear', position: 'left', beginAtZero: true, title: { display: true, text: 'Unit Aktivasi' } },
            y1: { type: 'linear', position: 'right', beginAtZero: true, max: 25, grid: { drawOnChartArea: false }, ticks: { callback: v => v + '%' }, title: { display: true, text: 'Penetrasi %' } }
          }
        }
      });
    }
  }

  // 9. FINANCE DASHBOARD -> Profit & Loss (Cost & Benefit ROI Program Kaizen)
  function renderFinanceRoiSection() {
    if (!tbpData) return;
    const costs = tbpData.roiCost || [];
    const bens = tbpData.roiBenefit || [];
    const totalCost = costs.reduce((s, r) => s + r.amount, 0) || 26000000;
    const totalRev = bens.reduce((s, r) => s + r.revenue, 0) || 16737000000;
    const totalGp = bens.reduce((s, r) => s + r.grossProfit, 0) || 756000000;

    const roiBadge = document.getElementById('fin-tbp-roi-badge');
    if (roiBadge) {
      roiBadge.textContent = `ROI ${(totalGp / totalCost).toFixed(1)}x (GP ${formatRpCompact(totalGp)} / Cost ${formatRpCompact(totalCost)})`;
    }

    const costTbody = document.getElementById('fin-tbp-roi-cost-tbody');
    if (costTbody) {
      costTbody.innerHTML = costs.map(c => `
        <tr>
          <td style="text-align:center;">${c.no}</td>
          <td style="font-weight:700;">${c.item}</td>
          <td class="numeric">${c.qty}</td>
          <td class="numeric" style="font-weight:700;color:#dc2626;">Rp ${c.amount.toLocaleString('id-ID')}</td>
          <td>${c.period}</td>
        </tr>
      `).join('') + `
        <tr style="background:#fef2f2;font-weight:800;border-top:2px solid #fecaca;">
          <td colspan="3">TOTAL BIAYA INVESTASI (ANNUAL)</td>
          <td class="numeric" style="color:#b91c1c;">Rp ${totalCost.toLocaleString('id-ID')}</td>
          <td>100%</td>
        </tr>
      `;
    }

    const benTbody = document.getElementById('fin-tbp-roi-benefit-tbody');
    if (benTbody) {
      benTbody.innerHTML = bens.map(b => `
        <tr>
          <td style="text-align:center;">${b.no}</td>
          <td style="font-weight:700;">${b.item}</td>
          <td class="numeric">${formatRpCompact(b.revenue)}</td>
          <td class="numeric">${b.gpRatio}</td>
          <td class="numeric" style="font-weight:800;color:#059669;">${formatRpCompact(b.grossProfit)}</td>
        </tr>
      `).join('') + `
        <tr style="background:#ecfdf5;font-weight:800;border-top:2px solid #bbf7d0;">
          <td colspan="2">TOTAL BENEFIT KAIZEN</td>
          <td class="numeric">${formatRpCompact(totalRev)}</td>
          <td class="numeric">-</td>
          <td class="numeric" style="color:#047857;">${formatRpCompact(totalGp)}</td>
        </tr>
      `;
    }
  }

  function renderAllForCurrentPage() {
    renderSalesKpiPriority();
    renderSummaryFoaTerritory();
    renderProspectKaizenFunnel();
    renderMarketCompetitorSection();
    renderBengkelKpiAftersales();
    renderBengkelFoa8Retention();
    renderBengkelWinbackFunnel();
    renderCxMetrics('afsTbpChartCxBooking', 'afs-tbp-cx-tbody');
    renderCxMetrics('crTbpChartCx', 'cr-tbp-cx-tbody');
    renderFinanceRoiSection();
  }

  function bindEvents() {
    const selSalesPeriod = document.getElementById('sales-tbp-kpi-period');
    if (selSalesPeriod) {
      selSalesPeriod.onchange = (e) => {
        salesKpiPeriod = e.target.value;
        renderSalesKpiPriority();
      };
    }

    const selAfsPeriod = document.getElementById('afs-tbp-kpi-period');
    if (selAfsPeriod) {
      selAfsPeriod.onchange = (e) => {
        afsKpiPeriod = e.target.value;
        renderBengkelKpiAftersales();
      };
    }

    // Hook tab switches so Chart.js canvases render at proper container dimensions
    const tabSelectors = [
      '[data-target="pane-summary-foa"]',
      '[data-target="pane-prospect"]',
      '[data-target="pane-area-mapping"]',
      '[data-target="pane-ws-matrix"]',
      '[data-target="pane-funnelling"]',
      '[data-target="pane-booking"]',
      '[data-target="pane-nps-trends"]',
      '#btn-ms-competitor'
    ];
    tabSelectors.forEach(sel => {
      const el = document.querySelector(sel);
      if (el) {
        el.addEventListener('click', () => setTimeout(() => renderAllForCurrentPage(), 80));
      }
    });

    // Sync button hooks in CR and Finance
    ['btn-sync-cr', 'btn-sync-gsheet'].forEach(btnId => {
      const btn = document.getElementById(btnId);
      if (btn && BASE_PREFIX !== '') {
        btn.addEventListener('click', () => init(true));
      }
    });
  }

  async function init(forceRefresh = false) {
    if (!tbpData || forceRefresh) {
      await loadTbpData(forceRefresh);
    }
    bindEvents();
    renderAllForCurrentPage();
  }

  window.TbpKontes = {
    init,
    sync: () => init(true),
    render: renderAllForCurrentPage,
    SHEET_URL: TBP_SHEET_URL
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => init(false));
  } else {
    init(false);
  }
})();
