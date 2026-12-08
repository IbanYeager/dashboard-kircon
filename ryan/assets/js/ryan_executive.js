/**
 * ryan_executive.js - Executive Summary & Trend Analytics for SPV Ryan
 * Tunas Toyota Kiara Condong (#146)
 */

window.RyanExecutive = (function () {
  'use strict';

  let charts = {
    monthlyTrend: null,
    modelDist: null,
    hybrid: null,
    foa: null,
    leasing: null
  };

  const MONTH_ORDER = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH_NAMES_ID = {
    'Jan': 'Januari', 'Feb': 'Februari', 'Mar': 'Maret', 'Apr': 'April',
    'May': 'Mei', 'Jun': 'Juni', 'Jul': 'Juli', 'Aug': 'Agustus',
    'Sep': 'September', 'Oct': 'Oktober', 'Nov': 'November', 'Dec': 'Desember'
  };

  function render() {
    const txs = RyanApp.getFilteredSales();
    renderKpis(txs);
    renderMonthlyChart(txs);
    renderModelChart(txs);
    renderHybridChart(txs);
    renderFoaChart(txs);
    renderLeasingChart(txs);
    renderTargetTable(txs);
  }

  function renderKpis(txs) {
    const totalUnits = txs.reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);
    const totalOmset = txs.reduce((sum, t) => sum + (t.harga_otr || t.otr || t.hargaTotalAR || 0), 0);
    
    let cash = 0, credit = 0;
    txs.forEach(t => {
      const q = t.qty !== undefined ? t.qty : 1;
      const mop = (t.method_of_payment || t.mop || '').toUpperCase();
      if (mop.includes('CASH') || mop.includes('TUNAI')) cash += q;
      else credit += q;
    });

    // Update KPI Elements
    const elTotUnits = document.getElementById('execKpiTotalUnits');
    if (elTotUnits) elTotUnits.textContent = `${totalUnits} Unit`;

    const elTotOmset = document.getElementById('execKpiTotalOmset');
    if (elTotOmset) elTotOmset.textContent = RyanApp.formatJuta(totalOmset);

    const elCreditShare = document.getElementById('execKpiCreditShare');
    if (elCreditShare) {
      const pct = totalUnits > 0 ? ((credit / totalUnits) * 100).toFixed(1) : 0;
      elCreditShare.textContent = `${credit} Unit (${pct}%)`;
    }

    const elCashShare = document.getElementById('execKpiCashShare');
    if (elCashShare) {
      const pct = totalUnits > 0 ? ((cash / totalUnits) * 100).toFixed(1) : 0;
      elCashShare.textContent = `${cash} Unit (${pct}%)`;
    }

    // Mini Highlights: SBI and OLX
    const sbiData = RyanApp.state.sbiData;
    if (sbiData && sbiData.summary) {
      const sbiSum = sbiData.summary.all;
      const elSbi = document.getElementById('execHighlightSbi');
      if (elSbi) elSbi.textContent = `${sbiSum.caiRate}% CAI (${sbiSum.datangCount} Datang Servis)`;
    }

    const olxData = RyanApp.state.olxData;
    if (olxData && olxData.kpi) {
      const elOlx = document.getElementById('execHighlightOlx');
      if (elOlx) elOlx.textContent = `${olxData.kpi.total_deals} Unit Deal (Skor: +${olxData.kpi.total_score || 4})`;
    }
  }

  function renderMonthlyChart(txs) {
    const el = document.getElementById('chartExecMonthlyTrend');
    if (!el || typeof ApexCharts === 'undefined') return;

    if (charts.monthlyTrend) {
      try { charts.monthlyTrend.destroy(); } catch (e) {}
    }
    el.innerHTML = '';

    // Group by month
    const cashByMonth = {};
    const creditByMonth = {};
    MONTH_ORDER.forEach(m => { cashByMonth[m] = 0; creditByMonth[m] = 0; });

    txs.forEach(t => {
      const q = t.qty !== undefined ? t.qty : 1;
      let m = t.month_name || '';
      if (!m && t.month) {
        const idx = parseInt(t.month) - 1;
        if (idx >= 0 && idx < 12) m = MONTH_ORDER[idx];
      }
      if (m && cashByMonth[m] !== undefined) {
        const mop = (t.method_of_payment || t.mop || '').toUpperCase();
        if (mop.includes('CASH') || mop.includes('TUNAI')) cashByMonth[m] += q;
        else creditByMonth[m] += q;
      }
    });

    const categories = MONTH_ORDER.map(m => MONTH_NAMES_ID[m] || m);
    const creditSeries = MONTH_ORDER.map(m => creditByMonth[m]);
    const cashSeries = MONTH_ORDER.map(m => cashByMonth[m]);

    const options = {
      series: [
        { name: 'Kredit Leasing', data: creditSeries },
        { name: 'Tunai (Cash)', data: cashSeries }
      ],
      chart: {
        type: 'bar',
        height: 300,
        stacked: true,
        toolbar: { show: false },
        fontFamily: 'Inter, sans-serif'
      },
      colors: ['#2563eb', '#10b981'],
      plotOptions: {
        bar: {
          horizontal: false,
          borderRadius: 4,
          columnWidth: '50%'
        }
      },
      dataLabels: { enabled: false },
      stroke: { show: true, width: 1, colors: ['#fff'] },
      xaxis: {
        categories: categories,
        labels: { style: { colors: '#64748b', fontSize: '11px', fontWeight: 600 } }
      },
      yaxis: {
        title: { text: 'Volume Unit DO', style: { color: '#94a3b8', fontSize: '11px' } },
        labels: { style: { colors: '#64748b' } }
      },
      legend: {
        position: 'top',
        horizontalAlign: 'right',
        fontSize: '11px',
        fontWeight: 600
      },
      grid: { borderColor: '#f1f5f9' },
      tooltip: {
        y: { formatter: (val) => `${val} Unit` }
      }
    };

    charts.monthlyTrend = new ApexCharts(el, options);
    charts.monthlyTrend.render();
  }

  function renderModelChart(txs) {
    const el = document.getElementById('chartExecModelDistribution');
    if (!el || typeof ApexCharts === 'undefined') return;

    if (charts.modelDist) {
      try { charts.modelDist.destroy(); } catch (e) {}
    }
    el.innerHTML = '';

    const modelMap = {};
    txs.forEach(t => {
      const q = t.qty !== undefined ? t.qty : 1;
      let m = (t.model || t.model_kendaraan || 'LAINNYA').toUpperCase().trim();
      if (m.includes('AVANZA')) m = 'AVANZA';
      else if (m.includes('CALYA')) m = 'CALYA';
      else if (m.includes('ZENIX') || m.includes('INNOVA ZENIX')) m = 'INNOVA ZENIX';
      else if (m.includes('INNOVA')) m = 'INNOVA REBORN';
      else if (m.includes('VELOZ')) m = 'VELOZ';
      else if (m.includes('RUSH')) m = 'RUSH';
      else if (m.includes('AGYA')) m = 'AGYA';
      else if (m.includes('RAIZE')) m = 'RAIZE';
      else if (m.includes('FORTUNER')) m = 'FORTUNER';
      else if (m.includes('HIACE')) m = 'HIACE';
      else if (m.includes('YARIS')) m = 'YARIS / CROSS';
      else if (m.includes('HILUX') || m.includes('RANGGA')) m = 'HILUX / RANGGA';
      else m = 'LAINNYA';

      modelMap[m] = (modelMap[m] || 0) + q;
    });

    const sorted = Object.entries(modelMap).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const labels = sorted.map(s => s[0]);
    const values = sorted.map(s => s[1]);

    const options = {
      series: [{ name: 'Unit Delivery', data: values }],
      chart: {
        type: 'bar',
        height: 300,
        toolbar: { show: false },
        fontFamily: 'Inter, sans-serif'
      },
      plotOptions: {
        bar: {
          horizontal: true,
          borderRadius: 5,
          barHeight: '62%'
        }
      },
      colors: ['#0284c7'],
      dataLabels: {
        enabled: true,
        formatter: (val) => `${val} Unit`,
        style: { fontSize: '11px', fontWeight: 700 }
      },
      xaxis: {
        categories: labels,
        labels: { style: { colors: '#64748b' } }
      },
      yaxis: {
        labels: { style: { colors: '#334155', fontWeight: 700, fontSize: '11px' } }
      },
      grid: { borderColor: '#f1f5f9' },
      tooltip: {
        y: { formatter: (val) => `${val} Unit Delivery` }
      }
    };

    charts.modelDist = new ApexCharts(el, options);
    charts.modelDist.render();
  }

  function renderHybridChart(txs) {
    const el = document.getElementById('chartExecHybridFocus');
    if (!el || typeof ApexCharts === 'undefined') return;

    if (charts.hybrid) {
      try { charts.hybrid.destroy(); } catch (e) {}
    }
    el.innerHTML = '';

    const hybridMap = {
      'Innova Zenix HEV': 0,
      'Veloz Hybrid (HV)': 0,
      'Yaris Cross HEV': 0,
      'Alphard HEV / Lainnya': 0
    };

    txs.forEach(t => {
      const q = t.qty !== undefined ? t.qty : 1;
      const full = ((t.model || '') + ' ' + (t.tipe_kendaraan || '') + ' ' + (t.model_detail || '')).toUpperCase();
      if (full.includes('ZENIX') && (full.includes('HV') || full.includes('HEV') || full.includes('HYBRID'))) {
        hybridMap['Innova Zenix HEV'] += q;
      } else if (full.includes('VELOZ') && (full.includes('HV') || full.includes('HYBRID'))) {
        hybridMap['Veloz Hybrid (HV)'] += q;
      } else if (full.includes('YARIS CROSS') && (full.includes('HV') || full.includes('HYBRID'))) {
        hybridMap['Yaris Cross HEV'] += q;
      } else if (full.includes('HYBRID') || full.includes('HEV')) {
        hybridMap['Alphard HEV / Lainnya'] += q;
      }
    });

    const series = Object.values(hybridMap);
    const labels = Object.keys(hybridMap);
    const totalHybrid = series.reduce((a, b) => a + b, 0);

    const totalEl = document.getElementById('execHybridTotalLabel');
    if (totalEl) totalEl.textContent = `${totalHybrid} Unit Hybrid`;

    const options = {
      series: series.some(v => v > 0) ? series : [1],
      labels: series.some(v => v > 0) ? labels : ['Belum Ada Transaksi Hybrid'],
      chart: { type: 'donut', height: 260, fontFamily: 'Inter, sans-serif' },
      colors: ['#0284c7', '#10b981', '#f59e0b', '#8b5cf6'],
      plotOptions: {
        pie: {
          donut: {
            size: '68%',
            labels: {
              show: true,
              total: {
                show: true,
                label: 'Total Hybrid',
                fontSize: '11px',
                color: '#64748b',
                formatter: () => `${totalHybrid} Unit`
              }
            }
          }
        }
      },
      legend: { position: 'bottom', fontSize: '10.5px' },
      stroke: { width: 2, colors: ['#fff'] }
    };

    charts.hybrid = new ApexCharts(el, options);
    charts.hybrid.render();
  }

  function renderFoaChart(txs) {
    const el = document.getElementById('chartExecFoa');
    if (!el || typeof ApexCharts === 'undefined') return;

    if (charts.foa) {
      try { charts.foa.destroy(); } catch (e) {}
    }
    el.innerHTML = '';

    const foaCounts = { 'KOTA BANDUNG': 0, 'KAB. BANDUNG': 0, 'KAB. BANDUNG BARAT': 0, 'KOTA CIMAHI': 0, 'OTHERS': 0 };

    txs.forEach(t => {
      const q = t.qty !== undefined ? t.qty : 1;
      const city = (t.city || t.kota || t.owner_city || '').toUpperCase();
      if (city.includes('KOTA BANDUNG') && !city.includes('BARAT')) foaCounts['KOTA BANDUNG'] += q;
      else if (city.includes('KAB') && city.includes('BANDUNG') && !city.includes('BARAT')) foaCounts['KAB. BANDUNG'] += q;
      else if (city.includes('BARAT') || city.includes('KBB')) foaCounts['KAB. BANDUNG BARAT'] += q;
      else if (city.includes('CIMAHI')) foaCounts['KOTA CIMAHI'] += q;
      else foaCounts['OTHERS'] += q;
    });

    const labels = ['Kota Bandung', 'Kab. Bandung', 'Kab. Bandung Barat', 'Kota Cimahi', 'Others'];
    const series = [
      foaCounts['KOTA BANDUNG'],
      foaCounts['KAB. BANDUNG'],
      foaCounts['KAB. BANDUNG BARAT'],
      foaCounts['KOTA CIMAHI'],
      foaCounts['OTHERS']
    ];

    const totalFoa = series.reduce((a, b) => a + b, 0);
    const foaTotEl = document.getElementById('execFoaTotalLabel');
    if (foaTotEl) foaTotEl.textContent = `${totalFoa} Unit (FOA)`;

    const options = {
      series: series,
      labels: labels,
      chart: { type: 'donut', height: 260, fontFamily: 'Inter, sans-serif' },
      colors: ['#0284c7', '#10b981', '#f59e0b', '#8b5cf6', '#94a3b8'],
      plotOptions: {
        pie: {
          donut: {
            size: '68%',
            labels: {
              show: true,
              total: {
                show: true,
                label: 'Total Wilayah',
                fontSize: '11px',
                color: '#64748b',
                formatter: () => `${totalFoa} Unit`
              }
            }
          }
        }
      },
      legend: { position: 'bottom', fontSize: '10.5px' },
      stroke: { width: 2, colors: ['#fff'] }
    };

    charts.foa = new ApexCharts(el, options);
    charts.foa.render();
  }

  function renderLeasingChart(txs) {
    const el = document.getElementById('chartExecLeasing');
    if (!el || typeof ApexCharts === 'undefined') return;

    if (charts.leasing) {
      try { charts.leasing.destroy(); } catch (e) {}
    }
    el.innerHTML = '';

    const leasingCounts = { MSCP: 0, MTF: 0, 'KKB BCA': 0, OTHERS: 0 };
    let creditTotal = 0;

    txs.forEach(t => {
      const q = t.qty !== undefined ? t.qty : 1;
      const mop = (t.method_of_payment || t.mop || '').toUpperCase();
      if (mop.includes('CASH') || mop.includes('TUNAI')) return; // Kredit only

      creditTotal += q;
      let l = (t.leasing || t.nama_leasing || 'OTHERS').toUpperCase();
      if (l.includes('MANDIRI') || l.includes('MTF')) leasingCounts.MTF += q;
      else if (l.includes('TAFS') || l.includes('ACC') || l.includes('MSCP')) leasingCounts.MSCP += q;
      else if (l.includes('BCA')) leasingCounts['KKB BCA'] += q;
      else leasingCounts.OTHERS += q;
    });

    const labels = ['MSCP (TAFS & ACC)', 'MTF (Mandiri)', 'KKB BCA', 'Others / Lainnya'];
    const series = [leasingCounts.MSCP, leasingCounts.MTF, leasingCounts['KKB BCA'], leasingCounts.OTHERS];

    const leasingTotEl = document.getElementById('execLeasingTotalLabel');
    if (leasingTotEl) leasingTotEl.textContent = `${creditTotal} Unit Kredit`;

    const options = {
      series: series.some(v => v > 0) ? series : [1],
      labels: series.some(v => v > 0) ? labels : ['Belum Ada Kredit'],
      chart: { type: 'donut', height: 260, fontFamily: 'Inter, sans-serif' },
      colors: ['#2563eb', '#10b981', '#f59e0b', '#94a3b8'],
      plotOptions: {
        pie: {
          donut: {
            size: '68%',
            labels: {
              show: true,
              total: {
                show: true,
                label: 'Total Kredit',
                fontSize: '11px',
                color: '#64748b',
                formatter: () => `${creditTotal} Unit`
              }
            }
          }
        }
      },
      legend: { position: 'bottom', fontSize: '10.5px' },
      stroke: { width: 2, colors: ['#fff'] }
    };

    charts.leasing = new ApexCharts(el, options);
    charts.leasing.render();
  }

  function renderTargetTable(txs) {
    const tbody = document.getElementById('execTargetTableBody');
    if (!tbody) return;

    // Standard model targets for SPV Ryan (dummy / scaled to active year)
    const activeYear = RyanApp.state.activeYear;
    const yearScale = activeYear === 'all' ? 3 : 1;

    const baseTargets = [
      { model: 'AVANZA', target: 41 * yearScale },
      { model: 'CALYA', target: 37 * yearScale },
      { model: 'INNOVA ZENIX', target: 40 * yearScale },
      { model: 'VELOZ', target: 52 * yearScale },
      { model: 'INNOVA REBORN', target: 31 * yearScale },
      { model: 'HIACE', target: 21 * yearScale },
      { model: 'AGYA', target: 8 * yearScale },
      { model: 'RUSH', target: 15 * yearScale },
      { model: 'RAIZE', target: 12 * yearScale },
      { model: 'YARIS CROSS', target: 10 * yearScale }
    ];

    const actualMap = {};
    txs.forEach(t => {
      const q = t.qty !== undefined ? t.qty : 1;
      let m = (t.model || t.model_kendaraan || 'LAINNYA').toUpperCase().trim();
      if (m.includes('AVANZA')) actualMap['AVANZA'] = (actualMap['AVANZA'] || 0) + q;
      else if (m.includes('CALYA')) actualMap['CALYA'] = (actualMap['CALYA'] || 0) + q;
      else if (m.includes('ZENIX')) actualMap['INNOVA ZENIX'] = (actualMap['INNOVA ZENIX'] || 0) + q;
      else if (m.includes('INNOVA')) actualMap['INNOVA REBORN'] = (actualMap['INNOVA REBORN'] || 0) + q;
      else if (m.includes('VELOZ')) actualMap['VELOZ'] = (actualMap['VELOZ'] || 0) + q;
      else if (m.includes('HIACE')) actualMap['HIACE'] = (actualMap['HIACE'] || 0) + q;
      else if (m.includes('AGYA')) actualMap['AGYA'] = (actualMap['AGYA'] || 0) + q;
      else if (m.includes('RUSH')) actualMap['RUSH'] = (actualMap['RUSH'] || 0) + q;
      else if (m.includes('RAIZE')) actualMap['RAIZE'] = (actualMap['RAIZE'] || 0) + q;
      else if (m.includes('YARIS')) actualMap['YARIS CROSS'] = (actualMap['YARIS CROSS'] || 0) + q;
    });

    tbody.innerHTML = baseTargets.map((item, idx) => {
      const act = actualMap[item.model] || 0;
      const tgt = item.target;
      const achv = tgt > 0 ? ((act / tgt) * 100).toFixed(1) : '100.0';
      const gap = act - tgt;
      const isPassed = act >= tgt;

      return `
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="text-align:center; color:#94a3b8; font-weight:700;">${idx + 1}</td>
          <td style="font-weight:800; color:#0f172a;">${item.model}</td>
          <td style="text-align:right; font-weight:700; color:#475569;">${tgt} Unit</td>
          <td style="text-align:right; font-weight:800; color:${isPassed ? '#15803d' : '#dc2626'};">${act} Unit</td>
          <td style="text-align:center;">
            <span style="display:inline-block; padding:3px 9px; border-radius:6px; font-size:11px; font-weight:800; background:${isPassed ? '#dcfce7' : '#fee2e2'}; color:${isPassed ? '#15803d' : '#b91c1c'}; border:1px solid ${isPassed ? '#86efac' : '#fecaca'};">
              ${achv}%
            </span>
          </td>
          <td style="text-align:center;">
            <span style="font-weight:700; font-size:11.5px; color:${gap >= 0 ? '#15803d' : '#dc2626'};">
              ${gap >= 0 ? '+' + gap : gap} Unit
            </span>
          </td>
        </tr>
      `;
    }).join('');
  }

  return { render };
})();
