/**
 * DISTRICTS MONTHLY SALES CHART (30 KECAMATAN KOTA BANDUNG)
 * Sumber Data: Master Google Spreadsheet Sheet "Summary 2026" (GID: 2109739455)
 * Tunas Toyota Kiaracondong #146
 * Konfigurasi Target 8 Fokus FOA: 1 Unit / Bulan per Kecamatan (Total 8 Unit / Bulan, 80 Unit YTD Jan-Okt)
 */

(function () {
  'use strict';

  const SYNC_LS_KEY = 'tunas_cabang_sync_v2_districts30';
  const GSHEET_URL = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/gviz/tq?tqx=out:csv&gid=2109739455';
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const MONTH_NAMES = {
    JAN: 'Januari', FEB: 'Februari', MAR: 'Maret', APR: 'April',
    MAY: 'Mei', JUN: 'Juni', JUL: 'Juli', AUG: 'Agustus',
    SEP: 'September', OCT: 'Oktober', NOV: 'November', DEC: 'Desember'
  };

  const CANONICAL_DISTRICTS_30 = [
    'ANDIR', 'ANTAPANI', 'ARCAMANIK', 'ASTANA ANYAR', 'BABAKAN CIPARAY',
    'BANDUNG KIDUL', 'BANDUNG KULON', 'BANDUNG WETAN', 'BATUNUNGGAL',
    'BOJONGLOA KALER', 'BOJONGLOA KIDUL', 'BUAH BATU', 'CIBEUNYING KALER',
    'CIBEUNYING KIDUL', 'CIBIRU', 'CICENDO', 'CIDADAP', 'CINAMBO',
    'COBLONG', 'GEDEBAGE', 'KIARACONDONG', 'LENGKONG', 'MANDALAJATI',
    'PANYILEUKAN', 'RANCASARI', 'REGOL', 'SUKAJADI', 'SUKASARI',
    'SUMUR BANDUNG', 'UJUNGBERUNG'
  ];

  const FOA_8_NAMES = [
    'ANDIR', 'ANTAPANI', 'ARCAMANIK', 'BOJONGLOA KIDUL',
    'BUAH BATU', 'CIDADAP', 'KIARACONDONG', 'UJUNG BERUNG', 'UJUNGBERUNG'
  ];

  // Target Rule: 1 Unit / Bulan per Kecamatan FOA
  const FOA_MONTHLY_TARGET_PER_DISTRICT = 1;
  const FOA_TOTAL_MONTHLY_TARGET = 8 * FOA_MONTHLY_TARGET_PER_DISTRICT; // 8 Unit / bln

  function normalizeDistrictName(raw) {
    let s = String(raw || '').toUpperCase().replace(/^KEC\.?\s*/i, '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    if (s === 'BUAHBATU') return 'BUAH BATU';
    if (s === 'UJUNG BERUNG') return 'UJUNGBERUNG';
    if (s === 'GEDE BAGE') return 'GEDEBAGE';
    if (s === 'ASTANAANYAR') return 'ASTANA ANYAR';
    if (s === 'MANDALA JATI') return 'MANDALAJATI';
    if (s === 'RANCA SARI') return 'RANCASARI';
    if (s === 'BOJONG LOA KIDUL') return 'BOJONGLOA KIDUL';
    if (s === 'BOJONG LOA KALER') return 'BOJONGLOA KALER';
    return s;
  }

  function getActiveMonthsCount(ds) {
    let maxIdx = 10; // Minimal Jan - Nov (11 bulan)
    const totals = (ds && ds.monthlyTotals) || {};
    MONTHS.forEach((m, idx) => {
      if ((totals[m] || 0) > 0 && idx > maxIdx) maxIdx = idx;
    });
    return maxIdx + 1;
  }

  // State
  let activeYear = '2026';
  let dataset = null;
  let hasSyncedLive = false;
  let currentMode = 'trend'; // 'trend', 'rank', 'matrix'
  let selectedDistrict = 'ALL'; // 'ALL', 'FOA8', 'OTHER22', or District Name
  let selectedMonth = 'ALL'; // 'ALL', 'JAN', 'FEB', etc.
  let activeFilterTab = 'all30'; // 'all30', 'foa8', 'other22'
  let searchQuery = '';
  let chartInstance = null;

  function parseCSVLine(line) {
    const result = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (inQuotes && line[i+1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (c === ',' && !inQuotes) {
        result.push(cur);
        cur = '';
      } else {
        cur += c;
      }
    }
    result.push(cur);
    return result;
  }

  function parseSpreadsheetData(csvText) {
    const lines = csvText.split(/\r?\n/);
    const districts = [];
    const monthlyTotals = {};
    MONTHS.forEach(m => monthlyTotals[m] = 0);
    let grandTotal = 0;

    // Smart Dynamic Header Detection: Find the row containing "30 KECAMATAN"
    let startRow = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('30 KECAMATAN')) {
        startRow = i + 1; // data starts directly on next row
        break;
      }
    }
    if (startRow === -1) {
      startRow = 37; // Standard 0-indexed row for 30 Kecamatan in Sheet
    }

    for (let r = startRow; r < lines.length; r++) {
      const cols = parseCSVLine(lines[r]);
      // District name is in col 15 (Column P), fallback to col 1 (Column B)
      let rawName = (cols[15] || '').trim();
      if (!rawName && cols[1] && cols[1].toUpperCase().includes('KEC.')) {
        rawName = cols[1].replace(/^KEC\.\s*/i, '').trim();
      }
      if (!rawName) continue;
      // Stop or skip non-district rows
      if (rawName.toUpperCase().includes('TOTAL') || rawName.toUpperCase().includes('KECAMATAN')) continue;

      const monthly = {};
      let total = 0;
      MONTHS.forEach((m, idx) => {
        const colIdx = 16 + idx;
        const val = parseInt(cols[colIdx] || 0) || 0;
        monthly[m] = val;
        monthlyTotals[m] += val;
        total += val;
      });

      const sheetTotal = parseInt(cols[28] || 0) || total;
      grandTotal += sheetTotal;

      const normName = rawName.toUpperCase().replace(/\s+/g, ' ');
      const isFoa = FOA_8_NAMES.some(f => normName.includes(f));

      // Calculate Target FOA (1 Unit / Bulan per Kecamatan FOA - finalized after all months parsed)
      const targetMonthly = isFoa ? FOA_MONTHLY_TARGET_PER_DISTRICT : 0;

      districts.push({
        no: districts.length + 1,
        name: normName,
        isFoa: isFoa,
        category: isFoa ? '8 Fokus FOA' : '22 Kecamatan Lainnya',
        monthly: monthly,
        total: sheetTotal,
        targetMonthly: targetMonthly,
        targetYtd: 0,
        achvPct: null,
        surplus: null
      });

      if (districts.length >= 30) break; // Collected all 30 districts
    }

      const activeMonths = getActiveMonthsCount({ monthlyTotals });
      const tgtPerKec = FOA_MONTHLY_TARGET_PER_DISTRICT * activeMonths;
      const tgtAllFoa = 8 * tgtPerKec;

      const ranked = [...districts].sort((a, b) => b.total - a.total);
      ranked.forEach((d, idx) => {
        d.rank = idx + 1;
        if (d.isFoa) {
          d.targetYtd = tgtPerKec;
          d.achvPct = tgtPerKec > 0 ? ((d.total / tgtPerKec) * 100).toFixed(1) : '0.0';
          d.surplus = d.total - tgtPerKec;
        }
      });

      const foaList = ranked.filter(d => d.isFoa);
      const foaActualTotal = foaList.reduce((acc, d) => acc + d.total, 0);
      const foaAchvTotal = tgtAllFoa > 0 ? ((foaActualTotal / tgtAllFoa) * 100).toFixed(1) : '0.0';

      return {
        meta: {
          source: 'Google Spreadsheet Master GID 2109739455 (Summary 2026)',
          last_updated: new Date().toISOString(),
          total_districts: ranked.length,
          grand_total_units: grandTotal,
          active_months: activeMonths,
          foa_target_rule: `1 Unit / Bulan per Kecamatan FOA (${tgtAllFoa} Unit YTD)`
        },
        months: MONTHS,
        monthlyTotals: monthlyTotals,
        grandTotal: grandTotal,
        activeMonths: activeMonths,
        foa8Total: foaActualTotal,
        foa8TargetYtd: tgtAllFoa,
        foa8AchvPct: foaAchvTotal,
        foa8Surplus: foaActualTotal - tgtAllFoa,
        other22Total: ranked.filter(d => !d.isFoa).reduce((acc, d) => acc + d.total, 0),
        districts: ranked
      };
  }

  function buildDatasetFromTransactions(txs) {
    if (!Array.isArray(txs) || txs.length === 0) return null;
    const txs2026 = txs.filter(t => String(t.year) === '2026');
    if (!txs2026.some(t => t.owner_district)) return null;
    const kotaBdg = txs2026.filter(t => (t.owner_city || t.city || '').toUpperCase().trim() === 'KOTA BANDUNG');
    if (kotaBdg.length === 0) return null;

    const map = {};
    CANONICAL_DISTRICTS_30.forEach(name => {
      map[name] = { name, monthly: {}, total: 0 };
      MONTHS.forEach(m => { map[name].monthly[m] = 0; });
    });
    const monthlyTotals = {};
    MONTHS.forEach(m => { monthlyTotals[m] = 0; });
    let grandTotal = 0;

    kotaBdg.forEach(t => {
      const dName = normalizeDistrictName(t.owner_district);
      const mKey = String(t.month || '').trim().slice(0, 3).toUpperCase();
      if (!MONTHS.includes(mKey) || !dName) return;
      if (!map[dName]) {
        map[dName] = { name: dName, monthly: {}, total: 0 };
        MONTHS.forEach(m => { map[dName].monthly[m] = 0; });
      }
      map[dName].monthly[mKey] += 1;
      map[dName].total += 1;
      monthlyTotals[mKey] += 1;
      grandTotal += 1;
    });

    const activeMonths = getActiveMonthsCount({ monthlyTotals });
    const tgtPerKec = FOA_MONTHLY_TARGET_PER_DISTRICT * activeMonths;
    const tgtAllFoa = 8 * tgtPerKec;

    const districts = Object.values(map).map((d, idx) => {
      const isFoa = FOA_8_NAMES.some(f => d.name.includes(f));
      const targetYtd = isFoa ? tgtPerKec : 0;
      return {
        no: idx + 1,
        name: d.name,
        isFoa,
        category: isFoa ? '8 Fokus FOA' : '22 Kecamatan Lainnya',
        monthly: d.monthly,
        total: d.total,
        targetMonthly: isFoa ? FOA_MONTHLY_TARGET_PER_DISTRICT : 0,
        targetYtd,
        achvPct: isFoa && targetYtd > 0 ? ((d.total / targetYtd) * 100).toFixed(1) : null,
        surplus: isFoa ? (d.total - targetYtd) : null
      };
    }).sort((a, b) => b.total - a.total);
    districts.forEach((d, idx) => { d.rank = idx + 1; });

    const foa8Total = districts.filter(d => d.isFoa).reduce((acc, d) => acc + d.total, 0);
    return {
      meta: {
        source: 'Master Spreadsheet Total DO 2026 (Owner City = KOTA BANDUNG)',
        last_updated: new Date().toISOString(),
        total_districts: districts.length,
        grand_total_units: grandTotal,
        active_months: activeMonths,
        foa_target_rule: `1 Unit / Bulan per Kecamatan FOA (${tgtAllFoa} Unit YTD)`
      },
      months: MONTHS,
      monthlyTotals,
      grandTotal,
      activeMonths,
      foa8Total,
      foa8TargetYtd: tgtAllFoa,
      foa8AchvPct: tgtAllFoa > 0 ? ((foa8Total / tgtAllFoa) * 100).toFixed(1) : '0.0',
      foa8Surplus: foa8Total - tgtAllFoa,
      other22Total: districts.filter(d => !d.isFoa).reduce((acc, d) => acc + d.total, 0),
      districts
    };
  }

  function applyTargetMetadata(ds) {
    if (!ds || !Array.isArray(ds.districts)) return ds;
    const activeMonths = getActiveMonthsCount(ds);
    const tgtPerKec = FOA_MONTHLY_TARGET_PER_DISTRICT * activeMonths;
    const tgtAllFoa = 8 * tgtPerKec;
    ds.activeMonths = activeMonths;
    let foa8Sum = 0;
    let other22Sum = 0;
    let grandSum = 0;
    ds.districts.forEach(d => {
      if (!Number.isFinite(d.total)) {
        d.total = MONTHS.reduce((s, m) => s + (Number(d.monthly && d.monthly[m]) || 0), 0);
      }
      grandSum += d.total;
      if (d.isFoa) {
        foa8Sum += d.total;
        d.targetMonthly = FOA_MONTHLY_TARGET_PER_DISTRICT;
        d.targetYtd = tgtPerKec;
        d.achvPct = tgtPerKec > 0 ? ((d.total / tgtPerKec) * 100).toFixed(1) : '0.0';
        d.surplus = d.total - tgtPerKec;
      } else {
        other22Sum += d.total;
      }
    });
    ds.grandTotal = grandSum;
    ds.foa8Total = foa8Sum;
    ds.other22Total = other22Sum;
    ds.districts.sort((a, b) => b.total - a.total);
    ds.districts.forEach((d, idx) => { d.rank = idx + 1; });
    ds.foa8TargetYtd = tgtAllFoa;
    ds.foa8AchvPct = tgtAllFoa > 0 ? ((ds.foa8Total / tgtAllFoa) * 100).toFixed(1) : '0.0';
    ds.foa8Surplus = ds.foa8Total - tgtAllFoa;
    return ds;
  }

  function saveDistrictCache(ds) {
    try {
      localStorage.setItem(SYNC_LS_KEY, JSON.stringify({ synced_at: Date.now(), data: ds }));
    } catch (e) { }
  }

  function loadDistrictCache() {
    try {
      const raw = localStorage.getItem(SYNC_LS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.data && Array.isArray(parsed.data.districts) ? parsed.data : null;
    } catch (e) { return null; }
  }

  async function loadData(forceLive = false) {
    if (activeYear === '2025') {
      try {
        const res25 = await fetch('data/districts_monthly_sales_30_2025.json?v=' + Date.now());
        if (res25.ok) {
          dataset = applyTargetMetadata(await res25.json());
          hasSyncedLive = true;
          renderAll();
          return dataset;
        }
      } catch (e) {
        console.warn('Loading districts_monthly_sales_30_2025.json failed:', e);
      }
    }

    if (!forceLive && !dataset) {
      const cached = loadDistrictCache();
      if (cached) {
        dataset = applyTargetMetadata(cached);
        renderAll();
      } else {
        try {
          const res = await fetch('data/districts_monthly_sales_30.json?v=' + Date.now());
          if (res.ok) {
            dataset = applyTargetMetadata(await res.json());
            renderAll();
          }
        } catch (e) {
          console.warn('Fallback loading local districts_monthly_sales_30.json failed:', e);
        }
      }
    }

    if (forceLive || !hasSyncedLive) {
      try {
        const gRes = await fetch(GSHEET_URL);
        if (gRes.ok) {
          const csv = await gRes.text();
          const parsed = parseSpreadsheetData(csv);
          if (parsed && parsed.districts && parsed.districts.length >= 25) {
            hasSyncedLive = true;
            dataset = applyTargetMetadata(parsed);
            saveDistrictCache(dataset);
            renderAll();
            return dataset;
          } else {
            console.warn('Live parsing yielded incomplete districts:', parsed ? parsed.districts.length : 0);
          }
        }
      } catch (err) {
        console.warn('Fetch live Google Sheets GID 2109739455 failed, trying /api/sales-data:', err);
      }

      try {
        const apiRes = await fetch('/api/sales-data' + (forceLive ? '?refresh=1&t=' + Date.now() : '?t=' + Date.now()));
        if (apiRes.ok) {
          const payload = await apiRes.json();
          const built = buildDatasetFromTransactions(payload.transactions || []);
          if (built && built.districts && built.districts.length >= 25) {
            hasSyncedLive = true;
            dataset = applyTargetMetadata(built);
            saveDistrictCache(dataset);
            renderAll();
            return dataset;
          }
        }
      } catch (apiErr) {
        console.warn('Fallback live /api/sales-data for 30 Kecamatan failed:', apiErr);
      }
    }

    return dataset;
  }

  function updateKpiCards() {
    if (!dataset) return;
    const elGrandTotal = document.getElementById('kec30-kpi-grand-total');
    const elMonthlyAvg = document.getElementById('kec30-kpi-monthly-avg');
    const elPeakMonth = document.getElementById('kec30-kpi-peak-month');
    const elTopDistrict = document.getElementById('kec30-kpi-top-district');
    const elFoaShare = document.getElementById('kec30-kpi-foa-share');

    if (elGrandTotal) elGrandTotal.textContent = `${dataset.grandTotal.toLocaleString('id-ID')} Unit`;

    const activeMonthsCount = getActiveMonthsCount(dataset);
    const avg = (dataset.grandTotal / activeMonthsCount).toFixed(1);
    if (elMonthlyAvg) elMonthlyAvg.textContent = `${avg} Unit/bln`;

    let maxMonth = 'NOV';
    let maxVal = 0;
    MONTHS.forEach(m => {
      if ((dataset.monthlyTotals[m] || 0) >= maxVal && (dataset.monthlyTotals[m] || 0) > 0) {
        maxVal = dataset.monthlyTotals[m];
        maxMonth = m;
      }
    });
    if (elPeakMonth) {
      elPeakMonth.innerHTML = `<strong>${MONTH_NAMES[maxMonth] || maxMonth}</strong> <span style="font-size: 11px; color: #166534; font-weight: 700;">(${maxVal} Unit)</span>`;
    }

    const topD = [...dataset.districts].sort((a, b) => b.total - a.total)[0];
    if (elTopDistrict && topD) {
      const pct = ((topD.total / dataset.grandTotal) * 100).toFixed(1);
      elTopDistrict.innerHTML = `<strong>${topD.name}</strong> <span style="font-size: 11px; color: #1e40af; font-weight: 700;">(${topD.total} Unit &bull; ${pct}%)</span>`;
    }

    // FOA 8 Share vs Target (1 Unit / Bulan per Kecamatan)
    if (elFoaShare) {
      const foaTargetYtd = dataset.foa8TargetYtd || (8 * FOA_MONTHLY_TARGET_PER_DISTRICT * activeMonthsCount);
      const foaAchv = dataset.foa8AchvPct || ((dataset.foa8Total / foaTargetYtd) * 100).toFixed(1);
      const surplus = dataset.foa8Total - foaTargetYtd;

      elFoaShare.innerHTML = `
        <div style="display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap;">
          <strong>${dataset.foa8Total} Unit</strong>
          <span style="font-size: 11.5px; color: #15803d; font-weight: 800;">vs Target ${foaTargetYtd} Unit (${foaAchv}%)</span>
        </div>
        <div style="font-size: 10.5px; color: #854d0e; font-weight: 600; margin-top: 2px;">
          <i class="fa-solid fa-bullseye" style="color: #d97706;"></i> Target 1 Unit/bln per kec &bull; ${surplus >= 0 ? 'Surplus +' + surplus : 'Gap ' + surplus} Unit
        </div>
      `;
    }
  }

  function populateDropdowns() {
    if (!dataset || !dataset.districts || dataset.districts.length === 0) return;
    const activeMonths = getActiveMonthsCount(dataset);
    const tgtPerKec = FOA_MONTHLY_TARGET_PER_DISTRICT * activeMonths;
    const tgtAllFoa = 8 * tgtPerKec;
    const selDist = document.getElementById('kec30-select-district');
    if (selDist) {
      const prevVal = selectedDistrict || selDist.value || 'ALL';
      let html = `
        <option value="ALL">Semua 30 Kecamatan (Total Bandung - ${dataset.grandTotal} Unit)</option>
        <option value="FOA8">⭐ 8 Fokus FOA (Aktual: ${dataset.foa8Total} / Target: ${dataset.foa8TargetYtd || tgtAllFoa} Unit &bull; ${dataset.foa8AchvPct}%)</option>
        <option value="OTHER22">22 Kecamatan Lainnya (${dataset.other22Total} Unit)</option>
        <optgroup label="8 Fokus FOA Utama (Target: 1 Unit / Bulan)">
      `;
      dataset.districts.filter(d => d.isFoa).forEach(d => {
        html += `<option value="${d.name}">⭐ ${d.name} (${d.total}/${tgtPerKec} Unit &bull; ${d.achvPct}% Achv)</option>`;
      });
      html += `</optgroup><optgroup label="22 Kecamatan Lainnya">`;
      dataset.districts.filter(d => !d.isFoa).forEach(d => {
        html += `<option value="${d.name}">#${d.rank} ${d.name} (${d.total} Unit)</option>`;
      });
      html += `</optgroup>`;
      selDist.innerHTML = html;

      // Restore value
      if (dataset.districts.some(d => d.name === prevVal) || ['ALL', 'FOA8', 'OTHER22'].includes(prevVal)) {
        selDist.value = prevVal;
      } else {
        selDist.value = 'ALL';
        selectedDistrict = 'ALL';
      }
    }

    const selMonth = document.getElementById('kec30-select-month');
    if (selMonth) {
      const prevMonth = selectedMonth || selMonth.value || 'ALL';
      selMonth.innerHTML = `<option value="ALL">Semua Bulan (YTD Total 2026 - ${dataset.grandTotal} Unit)</option>`;
      MONTHS.forEach(m => {
        const tot = dataset.monthlyTotals[m] || 0;
        selMonth.innerHTML += `<option value="${m}">${MONTH_NAMES[m]} 2026 (${tot} Unit)</option>`;
      });
      selMonth.value = prevMonth;
    }
  }

  function renderTrendChart() {
    const canvas = document.getElementById('kec30-chart-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (chartInstance) chartInstance.destroy();

    const activeMonths = getActiveMonthsCount(dataset);
    const tgtPerKec = FOA_MONTHLY_TARGET_PER_DISTRICT * activeMonths;
    const tgtAllFoa = 8 * tgtPerKec;
    const labels = MONTHS.map(m => m);
    let chartTitle = 'Tren Penjualan Bulanan Seluruh 30 Kecamatan';
    let chartData = [];
    let barColor = 'rgba(37, 99, 235, 0.85)';
    let borderColor = '#2563eb';
    let lineBorderColor = '#2563eb';
    let bgGradient = 'rgba(37, 99, 235, 0.15)';
    let targetDataset = null;

    if (selectedDistrict === 'ALL') {
      const targetYtdKota = activeYear === '2025' ? (window.SUMMARY_2025_FOA_TARGET || 425) : 556;
      const monthlyKotaTargets = activeYear === '2025'
        ? [36, 36, 35, 35, 35, 35, 35, 35, 35, 36, 36, 36]
        : [50, 52, 46, 48, 50, 50, 52, 52, 52, 52, 52, 52];
      const targetArr = MONTHS.map((m, idx) => idx < activeMonths ? monthlyKotaTargets[idx] : 0);
      chartTitle = `Tren Total Penjualan 30 Kecamatan se-Kota Bandung (YTD ${dataset.grandTotal} Unit vs Target ${targetYtdKota} Unit)`;
      chartData = MONTHS.map(m => dataset.monthlyTotals[m] || 0);
      barColor = chartData.map((val, idx) => {
        if (idx >= activeMonths) return 'rgba(148, 163, 184, 0.45)';
        return val >= targetArr[idx] ? 'rgba(37, 99, 235, 0.85)' : 'rgba(239, 68, 68, 0.85)';
      });
      borderColor = chartData.map((val, idx) => {
        if (idx >= activeMonths) return '#94a3b8';
        return val >= targetArr[idx] ? '#1d4ed8' : '#dc2626';
      });
      lineBorderColor = '#1d4ed8';

      targetDataset = {
        type: 'line',
        label: `Target Kota Bandung (YTD ${targetYtdKota} Unit)`,
        data: targetArr,
        borderColor: '#dc2626',
        backgroundColor: 'transparent',
        borderWidth: 2.2,
        borderDash: [6, 4],
        pointRadius: 4,
        pointBackgroundColor: '#dc2626',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        fill: false,
        order: 0
      };
    } else if (selectedDistrict === 'FOA8') {
      chartTitle = `Tren Penjualan Gabungan 8 Fokus FOA Utama &bull; Realisasi: <strong>${dataset.foa8Total} Unit</strong> vs Target: <strong>${tgtAllFoa} Unit</strong> (${dataset.foa8AchvPct}% Achv &bull; Target 1 Unit/bln per kec)`;
      chartData = MONTHS.map(m => {
        return dataset.districts.filter(d => d.isFoa).reduce((sum, d) => sum + (d.monthly[m] || 0), 0);
      });
      barColor = 'rgba(217, 119, 6, 0.85)';
      borderColor = '#d97706';
      lineBorderColor = '#d97706';
      bgGradient = 'rgba(217, 119, 6, 0.15)';

      targetDataset = {
        type: 'line',
        label: 'Target Bulanan 8 FOA (8 Unit/bln = 1 Unit/kec)',
        data: MONTHS.map((m, idx) => idx < activeMonths ? 8 : 0),
        borderColor: '#dc2626',
        backgroundColor: 'transparent',
        borderWidth: 2.2,
        borderDash: [6, 4],
        pointRadius: 4,
        pointBackgroundColor: '#dc2626',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        fill: false,
        order: 0
      };
    } else if (selectedDistrict === 'OTHER22') {
      chartTitle = `Tren Penjualan 22 Kecamatan Kota Bandung Lainnya (Total ${dataset.other22Total} Unit)`;
      chartData = MONTHS.map(m => {
        return dataset.districts.filter(d => !d.isFoa).reduce((sum, d) => sum + (d.monthly[m] || 0), 0);
      });
      barColor = 'rgba(100, 116, 139, 0.85)';
      borderColor = '#64748b';
      lineBorderColor = '#64748b';
      bgGradient = 'rgba(100, 116, 139, 0.15)';
    } else {
      const searchKey = (selectedDistrict || '').trim().toUpperCase();
      let d = dataset.districts.find(x => x.name.trim().toUpperCase() === searchKey);
      if (!d) {
        d = dataset.districts.find(x => x.name.replace(/^KEC\.\s*/i, '').trim().toUpperCase() === searchKey.replace(/^KEC\.\s*/i, ''));
      }
      if (!d) {
        console.warn('District not found in dataset:', selectedDistrict, 'Falling back to ALL');
        selectedDistrict = 'ALL';
        const selDist = document.getElementById('kec30-select-district');
        if (selDist) selDist.value = 'ALL';
        chartTitle = `Tren Total Penjualan 30 Kecamatan se-Kota Bandung (YTD ${dataset.grandTotal} Unit)`;
        chartData = MONTHS.map(m => dataset.monthlyTotals[m] || 0);
        barColor = 'rgba(37, 99, 235, 0.85)';
        borderColor = '#1d4ed8';
      } else {
        if (d.isFoa) {
          const surplusStr = d.surplus >= 0 ? `+${d.surplus} Surplus` : `${d.surplus} Unit`;
          chartTitle = `Tren Penjualan Kecamatan <strong>${d.name}</strong> (⭐ Fokus FOA) &bull; Aktual: <strong>${d.total} Unit</strong> / Target YTD: <strong>${tgtPerKec} Unit</strong> (${d.achvPct}% &bull; ${surplusStr})`;
          barColor = 'rgba(217, 119, 6, 0.85)';
          borderColor = '#d97706';
          lineBorderColor = '#d97706';
          bgGradient = 'rgba(217, 119, 6, 0.15)';

          targetDataset = {
            type: 'line',
            label: 'Target Bulanan FOA (1 Unit/bln)',
            data: MONTHS.map((m, idx) => idx < activeMonths ? 1 : 0),
            borderColor: '#dc2626',
            backgroundColor: 'transparent',
            borderWidth: 2.2,
            borderDash: [5, 4],
            pointRadius: 4,
            pointBackgroundColor: '#dc2626',
            pointBorderColor: '#ffffff',
            pointBorderWidth: 1.5,
            fill: false,
            order: 0
          };
        } else {
          chartTitle = `Tren Penjualan Bulanan Kecamatan <strong>${d.name}</strong> &bull; Total: <strong>${d.total} Unit</strong> (Rank #${d.rank})`;
          barColor = 'rgba(14, 165, 233, 0.85)';
          borderColor = '#0284c7';
          lineBorderColor = '#0284c7';
          bgGradient = 'rgba(14, 165, 233, 0.15)';
        }
        chartData = MONTHS.map(m => d.monthly[m] || 0);
      }
    }

    const titleEl = document.getElementById('kec30-chart-header-title');
    if (titleEl) titleEl.innerHTML = chartTitle;

    const datasets = [
      {
        type: 'bar',
        label: 'Penjualan Aktual (Unit)',
        data: chartData,
        backgroundColor: barColor,
        borderColor: borderColor,
        borderWidth: 1.5,
        borderRadius: 6,
        maxBarThickness: 36,
        order: 2
      },
      {
        type: 'line',
        label: 'Tren Garis (Unit)',
        data: chartData,
        borderColor: lineBorderColor,
        backgroundColor: bgGradient,
        borderWidth: 2.5,
        pointRadius: 5,
        pointBackgroundColor: '#ffffff',
        pointBorderColor: lineBorderColor,
        pointBorderWidth: 2.5,
        fill: true,
        tension: 0.35,
        order: 1
      }
    ];

    if (targetDataset) {
      datasets.push(targetDataset);
    }

    chartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            labels: { font: { size: 11, weight: 'bold' }, boxWidth: 14 }
          },
          tooltip: {
            backgroundColor: 'rgba(15, 23, 42, 0.94)',
            titleFont: { size: 12, weight: 'bold' },
            bodyFont: { size: 11.5 },
            padding: 10,
            callbacks: {
              title: (items) => `${MONTH_NAMES[items[0].label] || items[0].label} 2026`,
              label: (context) => {
                if (context.dataset.type === 'line' && !context.dataset.label.includes('Target')) return null;
                const val = context.raw || 0;

                if (context.dataset.label.includes('Target')) {
                  return ` 🎯 ${context.dataset.label}: ${val} Unit`;
                }

                // For FOA district
                const d = dataset.districts.find(x => x.name === selectedDistrict);
                if (d && d.isFoa) {
                  const target = 1;
                  const diff = val - target;
                  const status = diff >= 0 ? `✓ Tercapai (Surplus +${diff})` : `✗ Kurang ${Math.abs(diff)} Unit`;
                  return [
                    ` 📦 Volume Aktual: ${val} Unit`,
                    ` 🎯 Target: 1 Unit (${status})`
                  ];
                }

                if (selectedDistrict === 'FOA8') {
                  const target = 8;
                  const diff = val - target;
                  const status = diff >= 0 ? `✓ Tercapai (Surplus +${diff})` : `✗ Kurang ${Math.abs(diff)} Unit`;
                  return [
                    ` 📦 Volume Aktual 8 FOA: ${val} Unit`,
                    ` 🎯 Target Bulanan (8 Unit): ${status}`
                  ];
                }

                let pctOfTotal = dataset.grandTotal > 0 ? ((val / dataset.grandTotal) * 100).toFixed(1) : '0';
                return ` Volume Penjualan: ${val} Unit (${pctOfTotal}% dari YTD)`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { weight: 'bold', size: 11 } }
          },
          y: {
            beginAtZero: true,
            grid: { color: '#f1f5f9' },
            ticks: {
              stepSize: selectedDistrict === 'FOA8' || selectedDistrict === 'ALL' ? 5 : 1,
              callback: (v) => `${v} Unit`,
              font: { size: 10.5 }
            }
          }
        }
      }
    });
  }

  function renderRankChart() {
    const canvas = document.getElementById('kec30-chart-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (chartInstance) chartInstance.destroy();

    const activeMonths = getActiveMonthsCount(dataset);
    const tgtPerKec = FOA_MONTHLY_TARGET_PER_DISTRICT * activeMonths;
    let list = dataset.districts.map(d => {
      const val = selectedMonth === 'ALL' ? d.total : (d.monthly[selectedMonth] || 0);
      return {
        name: d.name,
        isFoa: d.isFoa,
        val: val,
        total: d.total,
        target: selectedMonth === 'ALL' ? (d.isFoa ? tgtPerKec : null) : (d.isFoa ? 1 : null),
        achvPct: d.achvPct
      };
    });

    if (activeFilterTab === 'foa8') {
      list = list.filter(d => d.isFoa);
    } else if (activeFilterTab === 'other22') {
      list = list.filter(d => !d.isFoa);
    }

    list.sort((a, b) => b.val - a.val);

    const labels = list.map(d => `${d.isFoa ? '⭐ ' : ''}${d.name}`);
    const dataVals = list.map(d => d.val);
    const bgColors = list.map(d => d.isFoa ? 'rgba(217, 119, 6, 0.85)' : 'rgba(37, 99, 235, 0.80)');
    const borderColors = list.map(d => d.isFoa ? '#b45309' : '#1d4ed8');

    const monthLabel = selectedMonth === 'ALL' ? 'Semua Bulan (YTD Total 2026)' : `Bulan ${MONTH_NAMES[selectedMonth]} 2026`;
    const titleEl = document.getElementById('kec30-chart-header-title');
    if (titleEl) {
      titleEl.innerHTML = `Peringkat Penjualan Kecamatan &bull; ${monthLabel} (${list.length} Wilayah) &bull; <span style="color: #b45309; font-size: 11.5px;">⭐ 8 FOA Target: ${selectedMonth === 'ALL' ? `${tgtPerKec} Unit YTD` : '1 Unit/Bulan'}</span>`;
    }

    chartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: `Penjualan ${selectedMonth === 'ALL' ? 'YTD' : selectedMonth} (Unit)`,
          data: dataVals,
          backgroundColor: bgColors,
          borderColor: borderColors,
          borderWidth: 1.2,
          borderRadius: 4,
          maxBarThickness: 18
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(15, 23, 42, 0.94)',
            titleFont: { size: 12, weight: 'bold' },
            bodyFont: { size: 11.5 },
            callbacks: {
              label: (context) => {
                const item = list[context.dataIndex];
                const val = context.raw || 0;
                const rows = [
                  ` Volume Terjual: ${val} Unit`,
                  ` Status: ${item.isFoa ? '⭐ 8 Fokus FOA (Prioritas)' : 'Kecamatan Kota Bandung'}`
                ];
                if (item.isFoa) {
                  const tgt = selectedMonth === 'ALL' ? tgtPerKec : 1;
                  const diff = val - tgt;
                  const status = diff >= 0 ? `✓ Tercapai (Surplus +${diff})` : `✗ Kurang ${Math.abs(diff)} Unit`;
                  rows.push(` 🎯 Target ${selectedMonth === 'ALL' ? 'YTD' : 'Bulanan'}: ${tgt} Unit (${status})`);
                  if (selectedMonth === 'ALL') {
                    rows.push(` Pencapaian vs Target: ${item.achvPct}%`);
                  }
                }
                return rows;
              }
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            grid: { color: '#f1f5f9' },
            ticks: { stepSize: 2, callback: v => `${v} Unit` }
          },
          y: {
            grid: { display: false },
            ticks: {
              font: { size: 10.5, weight: '600' },
              autoSkip: false
            }
          }
        }
      }
    });
  }

  function renderMatrixTable() {
    const tbody = document.getElementById('kec30-matrix-tbody');
    const tfoot = document.getElementById('kec30-matrix-tfoot');
    if (!tbody) return;

    let list = [...dataset.districts];

    if (activeFilterTab === 'foa8') {
      list = list.filter(d => d.isFoa);
    } else if (activeFilterTab === 'other22') {
      list = list.filter(d => !d.isFoa);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(d => d.name.toLowerCase().includes(q));
    }

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="17" style="text-align: center; padding: 24px; color: #94a3b8;">Tidak ada data kecamatan yang cocok dengan pencarian "${searchQuery}".</td></tr>`;
      return;
    }

    const activeMonths = getActiveMonthsCount(dataset);
    const tgtPerKec = FOA_MONTHLY_TARGET_PER_DISTRICT * activeMonths;
    const tgtAllFoa = 8 * tgtPerKec;
    let rowsHtml = '';
    list.forEach((d, idx) => {
      const isFoa = d.isFoa;
      const rowBg = isFoa ? '#fffbeb' : '#ffffff';
      const rowBorder = isFoa ? 'border-left: 4px solid #f59e0b;' : '';
      const sharePct = ((d.total / dataset.grandTotal) * 100).toFixed(1);

      let monthCells = '';
      MONTHS.forEach((m, mIdx) => {
        const val = d.monthly[m] || 0;
        let cellBg = '';
        let cellColor = '#334155';
        let cellTooltip = `${MONTH_NAMES[m]}: ${val} Unit`;

        if (isFoa && mIdx < activeMonths) {
          // FOA target evaluation: 1 unit/month
          if (val >= 1) {
            cellBg = val >= 3 ? 'background: #bbf7d0; color: #14532d; font-weight: 800;' : 'background: #dcfce7; color: #15803d; font-weight: 700;';
            cellTooltip += ` (✓ Capai Target 1 Unit)`;
          } else {
            cellBg = 'background: #fee2e2; color: #b91c1c; font-weight: 800;';
            cellTooltip += ` (✗ Di Bawah Target 1 Unit)`;
          }
        } else {
          if (val >= 10) {
            cellBg = 'background: #bbf7d0; color: #14532d; font-weight: 800;';
          } else if (val >= 5) {
            cellBg = 'background: #dbeafe; color: #1e40af; font-weight: 700;';
          } else if (val >= 3) {
            cellBg = 'background: #f1f5f9; color: #0f172a; font-weight: 600;';
          } else if (val === 0) {
            cellColor = '#cbd5e1';
          }
        }

        monthCells += `<td title="${cellTooltip}" style="text-align: center; padding: 6px 4px; ${cellBg} font-size: 11.5px; border: 1px solid #e2e8f0; cursor: default;">${val > 0 ? val : (isFoa && mIdx < activeMonths ? '<span style="color:#ef4444; font-size:10px;">0/1</span>' : '-')}</td>`;
      });

      // Target column content for FOA
      let targetCell = '';
      if (isFoa) {
        const achvColor = parseFloat(d.achvPct) >= 100 ? '#15803d' : '#b91c1c';
        const achvBg = parseFloat(d.achvPct) >= 100 ? '#ecfdf5' : '#fef2f2';
        targetCell = `
          <td style="text-align: center; padding: 6px 8px; font-size: 11px; background: ${achvBg}; border: 1px solid #e2e8f0;">
            <div style="font-weight: 800; color: ${achvColor};">${d.achvPct}%</div>
            <div style="font-size: 9.5px; color: #64748b;">(Tgt: ${tgtPerKec} Unit)</div>
          </td>
        `;
      } else {
        targetCell = `<td style="text-align: center; padding: 6px 8px; font-size: 10px; color: #94a3b8; border: 1px solid #e2e8f0;">-</td>`;
      }

      rowsHtml += `
        <tr style="background: ${rowBg}; ${rowBorder} transition: background 0.15s;">
          <td style="text-align: center; font-weight: 700; color: #64748b; font-size: 11px; padding: 8px 4px; border: 1px solid #e2e8f0;">#${d.rank}</td>
          <td style="padding: 8px 10px; font-weight: 700; color: #0f172a; font-size: 11.5px; border: 1px solid #e2e8f0; white-space: nowrap;">
            ${isFoa ? '<i class="fa-solid fa-star" style="color: #d97706; margin-right: 4px;" title="8 Fokus FOA Utama &bull; Target: 1 Unit / Bulan"></i>' : ''}
            <span>${d.name}</span>
            <span style="font-size: 9.5px; padding: 1px 5px; border-radius: 4px; margin-left: 4px; ${isFoa ? 'background: #fef3c7; color: #92400e; font-weight: 800;' : 'background: #f1f5f9; color: #64748b;'}">${isFoa ? 'FOA (1/bln)' : 'Kota Bdg'}</span>
          </td>
          ${monthCells}
          <td style="text-align: right; font-weight: 800; color: #1e40af; font-size: 12px; padding: 8px 10px; background: #eff6ff; border: 1px solid #bfdbfe;">${d.total} Unit</td>
          ${targetCell}
          <td style="text-align: right; font-weight: 700; color: #475569; font-size: 11px; padding: 8px 10px; border: 1px solid #e2e8f0;">${sharePct}%</td>
        </tr>
      `;
    });
    tbody.innerHTML = rowsHtml;

    // Table Footer Total Row
    if (tfoot) {
      let footMonthCells = '';
      MONTHS.forEach(m => {
        const val = dataset.monthlyTotals[m] || 0;
        footMonthCells += `<td style="text-align: center; font-size: 12px; font-weight: 800; color: #0f172a; padding: 8px 4px; border: 1px solid #cbd5e1; background: #f8fafc;">${val}</td>`;
      });

      const foaSummaryStr = `${dataset.foa8Total} / ${tgtAllFoa} Unit (${dataset.foa8AchvPct}%)`;

      tfoot.innerHTML = `
        <tr style="background: #f1f5f9; font-weight: 800; border-top: 2px solid #94a3b8;">
          <td colspan="2" style="text-align: right; padding: 9px 12px; font-size: 12px; color: #0f172a;">TOTAL BULANAN:</td>
          ${footMonthCells}
          <td style="text-align: right; font-size: 13px; font-weight: 900; color: #1e40af; padding: 9px 10px; background: #dbeafe; border: 1px solid #93c5fd;">${dataset.grandTotal} Unit</td>
          <td style="text-align: center; font-size: 10.5px; font-weight: 800; color: #15803d; background: #f0fdf4; border: 1px solid #bbf7d0;" title="Pencapaian 8 FOA vs Target 1 Unit/bln (${tgtAllFoa} Unit YTD)">${foaSummaryStr}</td>
          <td style="text-align: right; font-size: 12px; color: #0f172a; padding: 9px 10px; border: 1px solid #cbd5e1;">100.0%</td>
        </tr>
      `;
    }
  }

  function renderAll() {
    if (!dataset) return;
    updateKpiCards();
    populateDropdowns();

    const chartWrap = document.getElementById('kec30-chart-wrapper');
    const matrixWrap = document.getElementById('kec30-matrix-wrapper');
    const monthSelectWrap = document.getElementById('kec30-month-select-wrapper');
    const distSelectWrap = document.getElementById('kec30-district-select-wrapper');

    if (currentMode === 'trend') {
      if (chartWrap) chartWrap.style.display = 'block';
      if (matrixWrap) matrixWrap.style.display = 'none';
      if (monthSelectWrap) monthSelectWrap.style.display = 'none';
      if (distSelectWrap) distSelectWrap.style.display = 'inline-flex';
      renderTrendChart();
    } else if (currentMode === 'rank') {
      if (chartWrap) chartWrap.style.display = 'block';
      if (matrixWrap) matrixWrap.style.display = 'none';
      if (monthSelectWrap) monthSelectWrap.style.display = 'inline-flex';
      if (distSelectWrap) distSelectWrap.style.display = 'none';
      renderRankChart();
    } else if (currentMode === 'matrix') {
      if (chartWrap) chartWrap.style.display = 'none';
      if (matrixWrap) matrixWrap.style.display = 'block';
      if (monthSelectWrap) monthSelectWrap.style.display = 'none';
      if (distSelectWrap) distSelectWrap.style.display = 'none';
      renderMatrixTable();
    }
  }

  function setupEventListeners() {
    // Auto-resize chart on tab visibility
    const chartWrapEl = document.getElementById('kec30-chart-wrapper');
    if (chartWrapEl && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        if (chartInstance && typeof chartInstance.resize === 'function') {
          chartInstance.resize();
        }
      });
      ro.observe(chartWrapEl);
    }

    // Auto-refresh chart when pane becomes visible via hash
    window.addEventListener('hashchange', () => {
      if (window.location.hash === '#pane-summary-foa') {
        setTimeout(() => {
          renderAll();
          if (chartInstance && typeof chartInstance.resize === 'function') {
            chartInstance.resize();
          }
        }, 80);
      }
    });
    const btnModeTrend = document.getElementById('kec30-btn-mode-trend');
    const btnModeRank = document.getElementById('kec30-btn-mode-rank');
    const btnModeMatrix = document.getElementById('kec30-btn-mode-matrix');

    const setModeActive = (btn, mode) => {
      [btnModeTrend, btnModeRank, btnModeMatrix].forEach(b => {
        if (b) {
          b.classList.remove('active');
          b.style.background = '#ffffff';
          b.style.color = '#334155';
          b.style.borderColor = '#cbd5e1';
        }
      });
      if (btn) {
        btn.classList.add('active');
        btn.style.background = '#0f172a';
        btn.style.color = '#ffffff';
        btn.style.borderColor = '#0f172a';
      }
      currentMode = mode;
      renderAll();
    };

    if (btnModeTrend) btnModeTrend.onclick = () => setModeActive(btnModeTrend, 'trend');
    if (btnModeRank) btnModeRank.onclick = () => setModeActive(btnModeRank, 'rank');
    if (btnModeMatrix) btnModeMatrix.onclick = () => setModeActive(btnModeMatrix, 'matrix');

    const selDist = document.getElementById('kec30-select-district');
    if (selDist) {
      selDist.onchange = (e) => {
        selectedDistrict = e.target.value;
        if (currentMode === 'trend') renderTrendChart();
      };
    }

    const selMonth = document.getElementById('kec30-select-month');
    if (selMonth) {
      selMonth.onchange = (e) => {
        selectedMonth = e.target.value;
        if (currentMode === 'rank') renderRankChart();
      };
    }

    const filterBtns = document.querySelectorAll('.kec30-filter-pill');
    filterBtns.forEach(btn => {
      btn.onclick = () => {
        filterBtns.forEach(b => {
          b.classList.remove('active');
          b.style.background = '#ffffff';
          b.style.color = '#475569';
          b.style.borderColor = '#cbd5e1';
        });
        btn.classList.add('active');
        const filterVal = btn.getAttribute('data-filter');
        activeFilterTab = filterVal;

        if (filterVal === 'foa8') {
          btn.style.background = '#d97706';
          btn.style.color = '#ffffff';
          btn.style.borderColor = '#d97706';
          if (currentMode === 'trend') {
            const currentIsFoa = dataset && dataset.districts.some(d => d.isFoa && d.name === selectedDistrict);
            if (!currentIsFoa) {
              selectedDistrict = 'FOA8';
              const selDist = document.getElementById('kec30-select-district');
              if (selDist) selDist.value = 'FOA8';
            }
          }
        } else if (filterVal === 'other22') {
          btn.style.background = '#0f172a';
          btn.style.color = '#ffffff';
          btn.style.borderColor = '#0f172a';
          if (currentMode === 'trend') {
            const currentIsOther = dataset && dataset.districts.some(d => !d.isFoa && d.name === selectedDistrict);
            if (!currentIsOther) {
              selectedDistrict = 'OTHER22';
              const selDist = document.getElementById('kec30-select-district');
              if (selDist) selDist.value = 'OTHER22';
            }
          }
        } else {
          btn.style.background = '#0f172a';
          btn.style.color = '#ffffff';
          btn.style.borderColor = '#0f172a';
          if (currentMode === 'trend' && (selectedDistrict === 'FOA8' || selectedDistrict === 'OTHER22')) {
            selectedDistrict = 'ALL';
            const selDist = document.getElementById('kec30-select-district');
            if (selDist) selDist.value = 'ALL';
          }
        }

        renderAll();
      };
    });

    const searchInput = document.getElementById('kec30-search-input');
    if (searchInput) {
      searchInput.oninput = (e) => {
        searchQuery = e.target.value;
        if (currentMode === 'matrix') renderMatrixTable();
      };
    }

    const btnSync = document.getElementById('kec30-btn-sync');
    if (btnSync) {
      btnSync.onclick = async () => {
        btnSync.disabled = true;
        btnSync.innerHTML = '<i class="fa-solid fa-arrows-rotate fa-spin"></i> Menyinkronkan...';
        try {
          await loadData(true);
          btnSync.innerHTML = '<i class="fa-solid fa-check"></i> Tersinkron!';
          setTimeout(() => {
            btnSync.disabled = false;
            btnSync.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i> Sinkronkan Live';
          }, 1500);
        } catch (e) {
          console.error(e);
          btnSync.disabled = false;
          btnSync.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i> Sinkronkan Live';
        }
      };
    }

    const btnExport = document.getElementById('kec30-btn-export');
    if (btnExport) {
      btnExport.onclick = () => exportToCsv();
    }

    const syncGlobalMonthToDistricts = () => {
      const globalMonthEl = document.getElementById('filter-month');
      if (!globalMonthEl) return;
      const mVal = globalMonthEl.value;
      const nextMonth = mVal === 'all' ? 'ALL' : mVal.toUpperCase();
      if (selectedMonth !== nextMonth) {
        selectedMonth = nextMonth;
        const mSelect = document.getElementById('kec30-month-select');
        if (mSelect) mSelect.value = nextMonth;
        if (dataset) renderAll();
      }
    };
    window.addEventListener('filterChanged', syncGlobalMonthToDistricts);
    syncGlobalMonthToDistricts();
  }

  function exportToCsv() {
    if (!dataset) return;
    const activeMonths = getActiveMonthsCount(dataset);
    const tgtPerKec = FOA_MONTHLY_TARGET_PER_DISTRICT * activeMonths;
    let csv = 'Rank,Nama Kecamatan,Kategori,' + MONTHS.join(',') + ',Total Unit,Target YTD,Pencapaian Pct,Kontribusi Pct\r\n';
    dataset.districts.forEach(d => {
      const share = ((d.total / dataset.grandTotal) * 100).toFixed(1) + '%';
      const mVals = MONTHS.map(m => d.monthly[m] || 0).join(',');
      const tgt = d.isFoa ? `${tgtPerKec} Unit (1/bln)` : '-';
      const achv = d.isFoa ? `${d.achvPct}%` : '-';
      csv += `"${d.rank}","${d.name}","${d.category}",${mVals},"${d.total}","${tgt}","${achv}","${share}"\r\n`;
    });
    csv += `"","TOTAL KOTA BANDUNG","30 Kecamatan",${MONTHS.map(m => dataset.monthlyTotals[m] || 0).join(',')},"${dataset.grandTotal}","${dataset.foa8TargetYtd} Unit (8 FOA)","${dataset.foa8AchvPct}%","100.0%"\r\n`;

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Penjualan_30_Kecamatan_Target_FOA_1_Unit_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  window.DistrictsMonthlyChart = {
    init: function () {
      setupEventListeners();
      loadData(false);
    },
    setYear: function (yr) {
      const next = String(yr) === '2025' ? '2025' : '2026';
      if (activeYear === next) return;
      activeYear = next;
      dataset = null;
      hasSyncedLive = false;
      const pane = document.getElementById('pane-summary-foa');
      if (pane) {
        const h3 = pane.querySelector('h3');
        if (h3 && h3.textContent.includes('30 KECAMATAN')) {
          h3.textContent = `GRAFIK PENJUALAN TIAP BULAN DI 30 KECAMATAN (KOTA BANDUNG ${activeYear})`;
        }
      }
      loadData(false);
    },
    sync: function () {
      return loadData(true);
    },
    refreshFromTransactions: function (txs) {
      if (hasSyncedLive) return;
      const built = buildDatasetFromTransactions(txs);
      if (built && built.districts && built.districts.length >= 25) {
        dataset = applyTargetMetadata(built);
        saveDistrictCache(dataset);
        renderAll();
      }
    },
    render: renderAll,
    exportCsv: exportToCsv
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.DistrictsMonthlyChart.init());
  } else {
    window.DistrictsMonthlyChart.init();
  }
})();
