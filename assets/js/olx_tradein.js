/**
 * olx_tradein.js - Trade-In OLX Autos & SPV Closing Module
 * Tunas Toyota Kiara Condong — Branch #146
 * Dynamic Live Sync with Google Sheets (Januari - November 2026 & Future Months)
 * Redesigned for crisp, executive corporate aesthetics.
 */

(function () {
  'use strict';

  let rawOlxData = null;
  const charts = {
    monthlyTrend: null,
    brandDonut: null
  };

  const TARGET_SPV = 2;
  const TARGET_CABANG = 6;

  // Filter state for appraisal table
  const tableFilters = {
    search: '',
    month: 'all',
    spv: 'all',
    status: 'all'
  };
  let currentPage = 1;
  let pageSize = 25;

  async function fetchLiveOlxDualSheets() {
    const parseCsvLine = (text) => {
      const res = [];
      let cur = '', inQ = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '"') {
          if (inQ && text[i + 1] === '"') { cur += '"'; i++; }
          else inQ = !inQ;
        } else if (c === ',' && !inQ) { res.push(cur.trim()); cur = ''; }
        else cur += c;
      }
      res.push(cur.trim());
      return res;
    };

    const MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    const urlJanNov = 'https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/gviz/tq?tqx=out:csv&gid=1623989443&t=' + Date.now();
    const urlDes = 'https://docs.google.com/spreadsheets/d/1mYMEPVXSJidgDAf7no-k5Nm-yMwhDtLwiWCgKIk88UA/gviz/tq?tqx=out:csv&gid=945597631&t=' + Date.now();
    const [r1, r2] = await Promise.all([fetch(urlJanNov), fetch(urlDes)]);
    if (!r1.ok) return null;
    const csv1 = await r1.text();
    const csv2 = r2.ok ? await r2.text() : '';
    if (/^\s*<!doctype|^\s*<html/i.test(csv1)) return null;

    const monthMap = {};
    const items = [];
    const brandCounts = {};
    const statusCounts = {};

    const process = (text, skipDes, defaultMonth) => {
      if (!text || /^\s*<!doctype|^\s*<html/i.test(text)) return;
      let curMonth = defaultMonth;
      let colOffset = 0;
      if (curMonth && !monthMap[curMonth]) {
        monthMap[curMonth] = { bulan: curMonth, year: 2026, alvin: 0, ryan: 0, riva: 0, other: 0, total: 0, appraisals: 0 };
      }
      text.split(/\r?\n/).forEach(line => {
        if (!line.trim()) return;
        const cols = parseCsvLine(line);
        const rowText = cols.join(' ');
        const mm = rowText.match(/(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\s*(\d{4})?/i);
        const isMonthHdr = mm && (cols.filter(Boolean).length <= 4 || /Hasil/i.test(rowText)) && !/^(Toyota|Daihatsu|Honda|Mitsubishi|Nissan|Hyundai|Wuling|Suzuki|Kia|Mazda)/i.test(cols[colOffset + 2] || '');
        if (isMonthHdr) {
          curMonth = mm[1].charAt(0).toUpperCase() + mm[1].slice(1).toLowerCase();
          if (skipDes && curMonth === 'Desember') return;
          if (!monthMap[curMonth]) monthMap[curMonth] = { bulan: curMonth, year: 2026, alvin: 0, ryan: 0, riva: 0, other: 0, total: 0, appraisals: 0 };
          return;
        }
        if (skipDes && curMonth === 'Desember') return;
        const sIdx = cols.findIndex(c => /^Sales$/i.test((c || '').trim()));
        if (sIdx >= 0 && /^Spv$/i.test((cols[sIdx + 1] || '').trim())) { colOffset = sIdx; return; }
        if (!curMonth) return;
        const sales = (cols[colOffset] || '').trim();
        const spv = (cols[colOffset + 1] || '').trim();
        const merk = (cols[colOffset + 2] || '').trim();
        const tipe = (cols[colOffset + 3] || '').trim();
        if (!sales || !merk || /^(Sales|Total|Target|Feryanto|ALVIN|Riva|Target Cabang)/i.test(sales)) return;
        const spvU = spv.toUpperCase();
        const hasil = (cols[colOffset + 10] || '').trim();
        const finalSt = (cols[colOffset + 11] || '').trim();
        const ket = (cols[colOffset + 12] || '').trim();
        const isDeal = /^deal$/i.test(hasil) || /^deal$/i.test(finalSt);
        const harga = parseInt((cols[colOffset + 6] || '').replace(/[^0-9]/g, ''), 10) || 0;

        monthMap[curMonth].appraisals++;
        if (isDeal) {
          monthMap[curMonth].total++;
          if (spvU.includes('ALVIN')) monthMap[curMonth].alvin++;
          else if (spvU.includes('RYAN') || spvU.includes('FERYANTO')) monthMap[curMonth].ryan++;
          else if (spvU.includes('RIVA')) monthMap[curMonth].riva++;
          else monthMap[curMonth].other++;
        }
        const bKey = merk.toUpperCase();
        brandCounts[bKey] = (brandCounts[bKey] || 0) + 1;
        const stKey = isDeal ? 'Deal' : (hasil || finalSt || 'Proses');
        statusCounts[stKey] = (statusCounts[stKey] || 0) + 1;
        items.push({
          bulan: curMonth, sales, spv: spvU.includes('ALVIN') ? 'Alvin' : ((spvU.includes('RYAN') || spvU.includes('FERYANTO')) ? 'Ryan' : (spvU.includes('RIVA') ? 'Riva' : spv)),
          merk, tipe, tahun: cols[colOffset + 4] || '', warna: cols[colOffset + 5] || '', harga, km: cols[colOffset + 7] || '',
          pajak: cols[colOffset + 8] || '', appraisal: cols[colOffset + 9] || '', hasil: isDeal ? 'Deal' : hasil, final_status: finalSt, ket, is_deal: isDeal
        });
      });
    };

    process(csv1, true, null);
    process(csv2, false, 'Desember');

    const trend = MONTHS.filter(m => monthMap[m]).map(m => {
      const d = monthMap[m];
      const isPre = m === 'Januari' || m === 'Februari';
      return {
        ...d,
        target_spv: TARGET_SPV,
        target_cabang: TARGET_CABANG,
        score_alvin: isPre ? 0 : (d.alvin >= TARGET_SPV ? 1 : -1),
        score_ryan: isPre ? 0 : (d.ryan >= TARGET_SPV ? 1 : -1),
        score_riva: isPre ? 0 : (d.riva >= TARGET_SPV ? 1 : -1),
        cabang_status: isPre ? 'pre-target' : (d.total >= TARGET_CABANG ? 'met' : 'miss'),
        is_pre_target: isPre
      };
    });

    const deals = items.filter(i => i.is_deal);
    const totalDealVal = deals.reduce((s, i) => s + i.harga, 0);
    const postTarget = trend.filter(t => !t.is_pre_target);
    return {
      source: 'Google Spreadsheet Live Dual-Sheet (Jan-Nov + Des)',
      updated_at: new Date().toISOString(),
      kpi: {
        total_deal_ytd: deals.length,
        total_deal_alvin: deals.filter(d => d.spv === 'Alvin').length,
        total_deal_ryan: deals.filter(d => d.spv === 'Ryan').length,
        total_deal_riva: deals.filter(d => d.spv === 'Riva').length,
        spv_monthly_target: TARGET_SPV,
        branch_monthly_target: TARGET_CABANG,
        target_start_month: 'Maret',
        target_months_count: postTarget.length,
        score_alvin: postTarget.reduce((s, t) => s + t.score_alvin, 0),
        score_ryan: postTarget.reduce((s, t) => s + t.score_ryan, 0),
        score_riva: postTarget.reduce((s, t) => s + t.score_riva, 0),
        alvin_met_count: postTarget.filter(t => t.alvin >= TARGET_SPV).length,
        ryan_met_count: postTarget.filter(t => t.ryan >= TARGET_SPV).length,
        riva_met_count: postTarget.filter(t => t.riva >= TARGET_SPV).length,
        cabang_met_count: postTarget.filter(t => t.total >= TARGET_CABANG).length,
        cabang_total_target: postTarget.length * TARGET_CABANG,
        total_appraisals_sheet: items.length,
        deals_in_sheet: deals.length,
        win_rate_sheet: items.length ? +((deals.length / items.length) * 100).toFixed(1) : 0,
        total_deal_value_sheet: totalDealVal,
        avg_deal_value_sheet: deals.length ? Math.round(totalDealVal / deals.length) : 0
      },
      monthly_trend: trend,
      brand_counts: brandCounts,
      status_counts: statusCounts,
      items
    };
  }

  async function loadOlxData(force = false) {
    if (rawOlxData && !force) return rawOlxData;

    // 1. Try serverless live API
    try {
      const url = '/api/olx-data' + (force ? '?refresh=1&t=' + Date.now() : '?t=' + Date.now());
      const res = await fetch(url);
      if (res.ok) {
        rawOlxData = await res.json();
        return rawOlxData;
      }
    } catch (e) {
      console.warn('API /api/olx-data offline/dilewati, coba live Google Sheets:', e);
    }

    // 2. Try direct Google Sheets Dual-Sheet (Jan-Nov + Des)
    try {
      const liveOlx = await fetchLiveOlxDualSheets();
      if (liveOlx) {
        rawOlxData = liveOlx;
        return rawOlxData;
      }
    } catch (e) {
      console.warn('Direct Google Sheets OLX gagal, gunakan fallback lokal:', e);
    }

    // 3. Fallback to static JSON file
    try {
      const res = await fetch('data/olx_tradein_analytics.json?v=' + Date.now());
      if (res.ok) {
        rawOlxData = await res.json();
        return rawOlxData;
      }
    } catch (e) {
      console.warn('Gagal memuat data/olx_tradein_analytics.json:', e);
    }
    return null;
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderKpiCards() {
    if (!rawOlxData || !rawOlxData.kpi) return;
    const kpi = rawOlxData.kpi;

    const totalEl = document.getElementById('olxKpiTotalDeals');
    if (totalEl) totalEl.textContent = `${kpi.total_deal_ytd || 0} Unit`;

    const winRateEl = document.getElementById('olxKpiWinRateBadge');
    if (winRateEl) {
      winRateEl.textContent = `${kpi.cabang_met_count || 0}/${kpi.target_months_count || 0} Bln Capai Target`;
      winRateEl.className = (kpi.cabang_met_count >= Math.ceil(kpi.target_months_count / 2)) ? 'kpi-pill success' : 'kpi-pill warning';
    }

    const branchTargetEl = document.getElementById('olxKpiBranchTargetBadge');
    if (branchTargetEl) branchTargetEl.textContent = '6 Unit / Bulan (2 Unit/SPV)';

    // Ryan Card
    const ryanEl = document.getElementById('olxKpiRyanDeals');
    if (ryanEl) ryanEl.textContent = `${kpi.total_deal_ryan || 0} Unit`;

    const ryanScoreEl = document.getElementById('olxKpiRyanScoreBadge');
    if (ryanScoreEl) {
      const sign = (kpi.score_ryan || 0) >= 0 ? '+' : '';
      ryanScoreEl.textContent = `Skor: ${sign}${kpi.score_ryan || 0} (${kpi.ryan_met_count || 0}/${kpi.target_months_count || 0} Capai)`;
      ryanScoreEl.style.background = (kpi.score_ryan || 0) >= 0 ? '#dcfce7' : '#fee2e2';
      ryanScoreEl.style.color = (kpi.score_ryan || 0) >= 0 ? '#15803d' : '#b91c1c';
    }

    // Alvin Card
    const alvinEl = document.getElementById('olxKpiAlvinDeals');
    if (alvinEl) alvinEl.textContent = `${kpi.total_deal_alvin || 0} Unit`;

    const alvinScoreEl = document.getElementById('olxKpiAlvinScoreBadge');
    if (alvinScoreEl) {
      const sign = (kpi.score_alvin || 0) >= 0 ? '+' : '';
      alvinScoreEl.textContent = `Skor: ${sign}${kpi.score_alvin || 0} (${kpi.alvin_met_count || 0}/${kpi.target_months_count || 0} Capai)`;
      alvinScoreEl.style.background = (kpi.score_alvin || 0) >= 0 ? '#dcfce7' : '#fee2e2';
      alvinScoreEl.style.color = (kpi.score_alvin || 0) >= 0 ? '#15803d' : '#b91c1c';
    }

    // Riva Card
    const rivaEl = document.getElementById('olxKpiRivaDeals');
    if (rivaEl) rivaEl.textContent = `${kpi.total_deal_riva || 0} Unit`;

    const rivaScoreEl = document.getElementById('olxKpiRivaScoreBadge');
    if (rivaScoreEl) {
      const sign = (kpi.score_riva || 0) >= 0 ? '+' : '';
      rivaScoreEl.textContent = `Skor: ${sign}${kpi.score_riva || 0} (${kpi.riva_met_count || 0}/${kpi.target_months_count || 0} Capai)`;
      rivaScoreEl.style.background = (kpi.score_riva || 0) >= 0 ? '#dcfce7' : '#fee2e2';
      rivaScoreEl.style.color = (kpi.score_riva || 0) >= 0 ? '#15803d' : '#b91c1c';
    }

    // Update Mini Summary Strip
    const stripTot = document.getElementById('olx-strip-total');
    if (stripTot) stripTot.textContent = `${kpi.total_appraisals_sheet || 0} Unit`;

    const stripDeals = document.getElementById('olx-strip-deals');
    if (stripDeals) stripDeals.textContent = `${kpi.total_deal_ytd || 0} Unit (${kpi.win_rate_sheet || 0}%)`;

    const stripVal = document.getElementById('olx-strip-val');
    if (stripVal) {
      const b = (kpi.total_deal_value_sheet || 0) / 1e9;
      stripVal.textContent = `Rp ${b.toFixed(2).replace('.', ',')} Miliar`;
    }

    const stripAvg = document.getElementById('olx-strip-avg');
    if (stripAvg && kpi.total_deal_ytd > 0) {
      const avg = (kpi.total_deal_value_sheet || 0) / kpi.total_deal_ytd / 1e6;
      stripAvg.textContent = `Rp ${avg.toFixed(0)} Jt`;
    }
  }

  function renderMonthlyTally() {
    if (!rawOlxData) return;
    const tbody = document.getElementById('olxMonthlyTallyBody');
    if (!tbody) return;

    const monthlyTrend = rawOlxData.monthly_trend || [];
    let totAlvin = 0, totRyan = 0, totRiva = 0, totAll = 0;
    let alvinMetCount = 0, ryanMetCount = 0, rivaMetCount = 0;
    let scoreAlvin = 0, scoreRyan = 0, scoreRiva = 0;
    let monthsTargetCount = 0;
    let cabangMetCount = 0;
    let totCabangTargetPeriod = 0;

    const rowsHtml = monthlyTrend.map(row => {
      totAlvin += row.alvin || 0;
      totRyan += row.ryan || 0;
      totRiva += row.riva || 0;
      totAll += row.total || 0;

      if (row.is_pre_target) {
        return `
          <tr style="background:#fafafa; border-bottom:1px solid #f1f5f9;">
            <td style="padding:9px 12px; font-weight:500; color:#475569;">
              ${escapeHtml(row.bulan)} <span style="font-size:0.68rem; color:#94a3b8; margin-left:4px;">(Pra-Target)</span>
            </td>
            <td style="padding:9px 12px; text-align:center; background:#f8fafc; border:1px solid #f1f5f9;">
              <div style="font-weight:700; font-size:0.92rem; color:#475569;">${row.alvin || 0} Unit</div>
              <div style="font-size:0.68rem; color:#94a3b8;">&ndash;</div>
            </td>
            <td style="padding:9px 12px; text-align:center; background:#f8fafc; border:1px solid #f1f5f9;">
              <div style="font-weight:700; font-size:0.92rem; color:#475569;">${row.ryan || 0} Unit</div>
              <div style="font-size:0.68rem; color:#94a3b8;">&ndash;</div>
            </td>
            <td style="padding:9px 12px; text-align:center; background:#f8fafc; border:1px solid #f1f5f9;">
              <div style="font-weight:700; font-size:0.92rem; color:#475569;">${row.riva || 0} Unit</div>
              <div style="font-size:0.68rem; color:#94a3b8;">&ndash;</div>
            </td>
            <td style="padding:9px 12px; text-align:center; font-weight:700; color:#0f172a; background:#f8fafc; border:1px solid #f1f5f9;">
              <div style="font-weight:700; font-size:0.92rem; color:#0f172a;">${row.total || 0} Unit</div>
              <div style="font-size:0.68rem; color:#94a3b8;">&ndash;</div>
            </td>
          </tr>
        `;
      }

      monthsTargetCount++;
      totCabangTargetPeriod += (row.total || 0);

      const aPass = (row.alvin || 0) >= TARGET_SPV;
      const ryPass = (row.ryan || 0) >= TARGET_SPV;
      const rvPass = (row.riva || 0) >= TARGET_SPV;
      const cPass = (row.total || 0) >= TARGET_CABANG;

      if (aPass) { scoreAlvin += 1; alvinMetCount++; } else { scoreAlvin += -1; }
      if (ryPass) { scoreRyan += 1; ryanMetCount++; } else { scoreRyan += -1; }
      if (rvPass) { scoreRiva += 1; rivaMetCount++; } else { scoreRiva += -1; }
      if (cPass) cabangMetCount++;

      const cabangGap = (row.total || 0) - TARGET_CABANG;

      const renderSpvActiveCell = (val) => {
        const act = val || 0;
        const isPass = act >= TARGET_SPV;
        if (!isPass) {
          return `
            <td style="padding:9px 12px; text-align:center; background:#fef2f2; border:1px solid #fee2e2;">
              <div style="font-weight:800; font-size:1.02rem; color:#dc2626;">
                ${act} <span style="font-size:0.75rem; color:#ef4444; font-weight:600;">/ Tgt 2</span>
              </div>
              <div style="margin-top:2px;">
                <span class="badge" style="background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; font-size:0.68rem; font-weight:800; padding:1px 6px; border-radius:4px; display:inline-flex; align-items:center; gap:3px;">
                  <i class="fa-solid fa-xmark"></i> -1 Poin
                </span>
              </div>
            </td>
          `;
        } else {
          return `
            <td style="padding:9px 12px; text-align:center; background:#f0fdf4; border:1px solid #dcfce7;">
              <div style="font-weight:800; font-size:1.02rem; color:#15803d;">
                ${act} <span style="font-size:0.75rem; color:#166534; font-weight:500;">/ Tgt 2</span>
              </div>
              <div style="margin-top:2px;">
                <span class="badge" style="background:#dcfce7; color:#15803d; border:1px solid #bbf7d0; font-size:0.68rem; font-weight:800; padding:1px 6px; border-radius:4px; display:inline-flex; align-items:center; gap:3px;">
                  <i class="fa-solid fa-check"></i> +1 Poin
                </span>
              </div>
            </td>
          `;
        }
      };

      return `
        <tr style="background:${cPass ? '#ffffff' : '#fffdfd'}; border-bottom:1px solid #f1f5f9;">
          <td style="padding:9px 12px; font-weight:600; color:#0f172a;">
            ${escapeHtml(row.bulan)} <span class="badge" style="background:#fee2e2; color:#b91c1c; font-size:0.65rem; font-weight:700; margin-left:4px; padding:1px 5px; border-radius:4px;">Target Aktif</span>
          </td>
          ${renderSpvActiveCell(row.alvin)}
          ${renderSpvActiveCell(row.ryan)}
          ${renderSpvActiveCell(row.riva)}
          <td style="padding:9px 12px; text-align:center; background:${cPass ? '#f0fdf4' : '#fef2f2'}; border:1px solid ${cPass ? '#dcfce7' : '#fee2e2'};">
            <div style="font-weight:800; font-size:1.02rem; color:${cPass ? '#15803d' : '#dc2626'};">
              ${row.total} <span style="font-size:0.75rem; color:${cPass ? '#166534' : '#ef4444'}; font-weight:500;">/ Tgt 6</span>
            </div>
            <div style="margin-top:2px;">
              ${cPass 
                ? `<span class="badge" style="background:#bbf7d0; color:#14532d; font-size:0.68rem; font-weight:700; padding:1px 5px; border-radius:4px; display:inline-flex; align-items:center; gap:3px;"><i class="fa-solid fa-circle-check"></i> Capai (${cabangGap >= 0 ? '+' + cabangGap : cabangGap})</span>`
                : `<span class="badge" style="background:#fee2e2; color:#b91c1c; font-size:0.68rem; font-weight:700; padding:1px 5px; border-radius:4px; display:inline-flex; align-items:center; gap:3px;"><i class="fa-solid fa-circle-minus"></i> Kurang ${TARGET_CABANG - row.total}</span>`
              }
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.innerHTML = rowsHtml;

    // Update Totals
    const setT = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setT('tallyTotalAlvin', `${totAlvin} Unit`);
    setT('tallyTotalRyan', `${totRyan} Unit`);
    setT('tallyTotalRiva', `${totRiva} Unit`);
    setT('tallyTotalAll', `${totAll} Unit`);

    // Update Evaluation Scores
    const alvinScoreEl = document.getElementById('tallyScoreAlvin');
    if (alvinScoreEl) {
      const fScore = scoreAlvin > 0 ? `+${scoreAlvin}` : `${scoreAlvin}`;
      alvinScoreEl.innerHTML = `
        <div style="font-weight:800; font-size:0.95rem; color:${scoreAlvin >= 0 ? '#15803d' : '#dc2626'};">Skor: ${fScore}</div>
        <div style="font-size:0.7rem; color:${scoreAlvin >= 0 ? '#166534' : '#b91c1c'}; font-weight:600;">${alvinMetCount}/${monthsTargetCount} Bln Capai Target</div>
      `;
    }

    const ryanScoreEl = document.getElementById('tallyScoreRyan');
    if (ryanScoreEl) {
      const fScore = scoreRyan > 0 ? `+${scoreRyan}` : `${scoreRyan}`;
      const missCount = monthsTargetCount - ryanMetCount;
      ryanScoreEl.innerHTML = `
        <div style="font-weight:800; font-size:0.95rem; color:${scoreRyan >= 0 ? '#15803d' : '#dc2626'};">Skor: ${fScore}</div>
        <div style="font-size:0.7rem; color:${scoreRyan >= 0 ? '#166534' : '#b91c1c'}; font-weight:600;">${ryanMetCount}/${monthsTargetCount} Bln Capai (${missCount}x Miss)</div>
      `;
    }

    const rivaScoreEl = document.getElementById('tallyScoreRiva');
    if (rivaScoreEl) {
      const fScore = scoreRiva > 0 ? `+${scoreRiva}` : `${scoreRiva}`;
      const missCount = monthsTargetCount - rivaMetCount;
      rivaScoreEl.innerHTML = `
        <div style="font-weight:800; font-size:0.95rem; color:#dc2626;">Skor: ${fScore}</div>
        <div style="font-size:0.7rem; color:#b91c1c; font-weight:600;">${rivaMetCount}/${monthsTargetCount} Bln Capai (${missCount}x Miss)</div>
      `;
    }

    const cabangScoreEl = document.getElementById('tallyScoreCabang');
    if (cabangScoreEl) {
      cabangScoreEl.innerHTML = `
        <div style="font-weight:800; font-size:0.95rem; color:#0f172a;">${totCabangTargetPeriod} / ${monthsTargetCount * TARGET_CABANG} Unit</div>
        <div style="font-size:0.7rem; color:#475569; font-weight:600;">${cabangMetCount} Bln Capai, ${monthsTargetCount - cabangMetCount} Bln Kurang</div>
      `;
    }
  }

  function renderOlxCharts() {
    if (!rawOlxData || typeof ApexCharts === 'undefined') return;

    // 1. Monthly Trend Bar Chart
    const trendEl = document.getElementById('olxMonthlyTrendChart');
    if (trendEl) {
      if (charts.monthlyTrend) {
        try { charts.monthlyTrend.destroy(); } catch (e) {}
      }
      trendEl.innerHTML = '';

      const trendData = rawOlxData.monthly_trend || [];
      const categories = trendData.map(d => d.bulan);
      const ryanVals = trendData.map(d => d.ryan || 0);
      const alvinVals = trendData.map(d => d.alvin || 0);
      const rivaVals = trendData.map(d => d.riva || 0);

      const kpiData = rawOlxData.kpi || {};
      const totRyan = kpiData.total_deal_ryan || ryanVals.reduce((a, b) => a + b, 0);
      const totAlvin = kpiData.total_deal_alvin || alvinVals.reduce((a, b) => a + b, 0);
      const totRiva = kpiData.total_deal_riva || rivaVals.reduce((a, b) => a + b, 0);

      const trendOptions = {
        series: [
          { name: `Pak Ryan (${totRyan} Unit)`, data: ryanVals },
          { name: `Pak Alvin (${totAlvin} Unit)`, data: alvinVals },
          { name: `Pak Riva (${totRiva} Unit)`, data: rivaVals }
        ],
        chart: {
          type: 'bar',
          height: 270,
          toolbar: { show: false },
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
        },
        plotOptions: {
          bar: {
            horizontal: false,
            columnWidth: '55%',
            borderRadius: 4
          }
        },
        dataLabels: { enabled: false },
        stroke: { show: true, width: 2, colors: ['transparent'] },
        colors: ['#2563eb', '#d97706', '#9333ea'],
        xaxis: {
          categories: categories,
          labels: { style: { colors: '#64748b', fontSize: '11px', fontWeight: 600 } }
        },
        yaxis: {
          title: { text: 'Unit Deal', style: { color: '#94a3b8', fontSize: '11px' } },
          labels: { style: { colors: '#64748b' }, formatter: (val) => Math.round(val) }
        },
        fill: { opacity: 1 },
        legend: {
          position: 'top',
          horizontalAlign: 'right',
          fontSize: '11px',
          fontWeight: 700,
          markers: { radius: 12 }
        },
        annotations: {
          yaxis: [
            {
              y: 2,
              borderColor: '#ef4444',
              strokeDashArray: 4,
              borderWidth: 2,
              label: {
                borderColor: '#ef4444',
                style: { color: '#ffffff', background: '#ef4444', fontSize: '10px', fontWeight: 700 },
                text: 'Target SPV: 2 Unit / Bln'
              }
            }
          ]
        },
        grid: { borderColor: '#f1f5f9' },
        tooltip: {
          y: {
            formatter: (val) => `${val} Unit Closing`
          }
        }
      };

      charts.monthlyTrend = new ApexCharts(trendEl, trendOptions);
      charts.monthlyTrend.render();
    }

    // 2. Brand Composition Donut Chart
    const brandEl = document.getElementById('olxBrandPieChart');
    if (brandEl) {
      if (charts.brandDonut) {
        try { charts.brandDonut.destroy(); } catch (e) {}
      }
      brandEl.innerHTML = '';

      let brandCounts = rawOlxData.brand_counts;
      if (!brandCounts || Object.keys(brandCounts).length === 0) {
        brandCounts = {};
        (rawOlxData.items || []).forEach(it => {
          const b = (it.merk || 'TOYOTA').trim().toUpperCase();
          brandCounts[b] = (brandCounts[b] || 0) + 1;
        });
      }
      const sortedBrands = Object.entries(brandCounts).sort((a, b) => b[1] - a[1]);
      const brandLabels = sortedBrands.map(b => b[0]);
      const brandSeries = sortedBrands.map(b => b[1]);

      const brandOptions = {
        series: brandSeries,
        labels: brandLabels,
        chart: {
          type: 'donut',
          height: 270,
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
        },
        colors: ['#dc2626', '#2563eb', '#16a34a', '#d97706', '#0891b2', '#9333ea', '#64748b', '#ea580c', '#65a30d', '#db2777'],
        stroke: { width: 2, colors: ['#ffffff'] },
        plotOptions: {
          pie: {
            donut: {
              size: '65%',
              labels: {
                show: true,
                total: {
                  show: true,
                  label: 'Total Unit',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#64748b',
                  formatter: (w) => `${w.globals.seriesTotals.reduce((a, b) => a + b, 0)} Unit`
                }
              }
            }
          }
        },
        legend: {
          position: 'right',
          fontSize: '11px',
          fontWeight: 600,
          markers: { radius: 10 }
        },
        tooltip: {
          y: {
            formatter: (val) => `${val} Unit Appraisal`
          }
        }
      };

      charts.brandDonut = new ApexCharts(brandEl, brandOptions);
      charts.brandDonut.render();
    }
  }

  // -------------------------------------------------------------
  // DETAILED APPRAISALS & TRADE-IN LEADS TABLE (EXECUTIVE DESIGN)
  // -------------------------------------------------------------
  function populateMonthFilterDropdown() {
    const sel = document.getElementById('olx-filter-month');
    if (!sel || !rawOlxData || !rawOlxData.monthly_trend) return;

    const currentVal = sel.value || 'all';
    const opts = ['<option value="all">Semua Bulan (Januari – November)</option>'];

    rawOlxData.monthly_trend.forEach(m => {
      opts.push(`<option value="${escapeHtml(m.bulan)}">${escapeHtml(m.bulan)} 2026 (${m.total} Deal / ${m.appraisals} Leads)</option>`);
    });

    sel.innerHTML = opts.join('');
    sel.value = currentVal;
  }

  function getFilteredItems() {
    if (!rawOlxData || !rawOlxData.items) return [];

    return rawOlxData.items.filter(item => {
      // Month
      if (tableFilters.month !== 'all' && item.bulan !== tableFilters.month) return false;
      // SPV
      if (tableFilters.spv !== 'all') {
        const itemSpv = (item.spv || '').toLowerCase();
        const filterSpv = tableFilters.spv.toLowerCase();
        if (!itemSpv.includes(filterSpv)) return false;
      }
      // Status
      if (tableFilters.status === 'deal' && !item.is_deal) return false;
      if (tableFilters.status === 'nego' && item.is_deal) return false;
      if (tableFilters.status === 'cek' && (!item.status.toLowerCase().includes('cek') && !item.hasil.toLowerCase().includes('cek'))) return false;
      if (tableFilters.status === 'cancel' && (item.is_deal || (!item.status.toLowerCase().includes('cancel') && !item.hasil.toLowerCase().includes('tidak masuk') && !item.keterangan.toLowerCase().includes('tidak')))) return false;

      // Search
      if (tableFilters.search) {
        const q = tableFilters.search.toLowerCase();
        const hay = `${item.sales} ${item.spv} ${item.spv_display} ${item.merk} ${item.type} ${item.warna} ${item.tahun} ${item.status} ${item.hasil} ${item.keterangan}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function formatStatusBadge(it) {
    if (it.is_deal) {
      return `<span style="display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:6px; font-size:11px; font-weight:800; background:#dcfce7; color:#15803d; border:1px solid #86efac; box-shadow:0 1px 2px rgba(22,163,74,0.12); white-space:nowrap;"><i class="fa-solid fa-circle-check"></i> DEAL</span>`;
    }

    const text = `${it.hasil || ''} ${it.status || ''} ${it.keterangan || ''}`.toLowerCase();

    if (text.includes('tidak masuk') || text.includes('selisih')) {
      return `<span style="display:inline-flex; align-items:center; gap:5px; padding:3px 9px; border-radius:6px; font-size:11px; font-weight:700; background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; white-space:nowrap;"><i class="fa-solid fa-circle-xmark"></i> Harga Kurang</span>`;
    }
    if (text.includes('cek unit') || text.includes('cek')) {
      return `<span style="display:inline-flex; align-items:center; gap:5px; padding:3px 9px; border-radius:6px; font-size:11px; font-weight:700; background:#fef3c7; color:#b45309; border:1px solid #fde68a; white-space:nowrap;"><i class="fa-solid fa-magnifying-glass"></i> Cek Unit</span>`;
    }
    if (text.includes('cancel') || text.includes('tidak jadi') || text.includes('tdk jadi') || text.includes('batal')) {
      return `<span style="display:inline-flex; align-items:center; gap:5px; padding:3px 9px; border-radius:6px; font-size:11px; font-weight:700; background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; white-space:nowrap;"><i class="fa-solid fa-ban"></i> Batal Jual</span>`;
    }
    // Default to Nego
    return `<span style="display:inline-flex; align-items:center; gap:5px; padding:3px 9px; border-radius:6px; font-size:11px; font-weight:700; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; white-space:nowrap;"><i class="fa-solid fa-comments"></i> Masih Nego</span>`;
  }

  function formatTargetCar(it) {
    const note = (it.keterangan || '').trim();
    if (!note || note === '-') {
      return '<span style="color:#94a3b8; font-size:11.5px;">–</span>';
    }

    const isDealNote = it.is_deal || /spk/i.test(note) || /^tt\s/i.test(note) || /tukar/i.test(note) || /ganti/i.test(note);
    if (isDealNote) {
      return `
        <span style="display:inline-flex; align-items:center; gap:5px; font-weight:800; color:#15803d; background:#ecfdf5; padding:3px 9px; border-radius:6px; border:1px solid #a7f3d0; font-size:11.5px; white-space:nowrap;">
          <i class="fa-solid fa-car-side" style="color:#10b981;"></i> ${escapeHtml(note)}
        </span>
      `;
    }

    return `<span style="color:#475569; font-size:11.5px; font-weight:500;">${escapeHtml(note)}</span>`;
  }

  function formatOldCar(it) {
    const merk = it.merk || 'TOYOTA';
    const type = it.type || '-';
    const year = it.tahun ? `Thn ${it.tahun}` : '';
    const color = it.warna ? `Warna ${it.warna}` : '';
    const details = [year, color].filter(Boolean).join(' • ');

    return `
      <div>
        <div style="font-weight:800; color:#0f172a; font-size:12.5px;">${escapeHtml(merk)} ${escapeHtml(type)}</div>
        <div style="font-size:11px; color:#64748b; margin-top:2px;">${escapeHtml(details)}</div>
      </div>
    `;
  }

  function formatSalesSpv(it) {
    let spvColor = '#2563eb', spvBg = '#eff6ff', spvBorder = '#bfdbfe';
    if (it.spv === 'ALVIN') {
      spvColor = '#b45309'; spvBg = '#fffbeb'; spvBorder = '#fde68a';
    } else if (it.spv === 'RIVA') {
      spvColor = '#7e22ce'; spvBg = '#faf5ff'; spvBorder = '#e9d5ff';
    }

    return `
      <div>
        <div style="font-weight:700; color:#0f172a; font-size:12.5px;">${escapeHtml(it.sales)}</div>
        <span style="display:inline-flex; align-items:center; gap:3px; background:${spvBg}; color:${spvColor}; border:1px solid ${spvBorder}; font-weight:800; font-size:10px; padding:1px 6px; border-radius:4px; margin-top:3px; white-space:nowrap;">
          <i class="fa-solid fa-user-tie" style="font-size:9px;"></i> ${escapeHtml(it.spv_display)}
        </span>
      </div>
    `;
  }

  function renderAppraisalsTable() {
    const tbody = document.getElementById('olx-appraisal-tbody');
    const infoCount = document.getElementById('olx-table-count-info');
    const prevBtn = document.getElementById('olx-page-prev');
    const nextBtn = document.getElementById('olx-page-next');
    const pageNumEl = document.getElementById('olx-page-current');
    if (!tbody) return;

    const items = getFilteredItems();
    const total = items.length;
    const maxPage = Math.max(1, Math.ceil(total / pageSize));
    if (currentPage > maxPage) currentPage = maxPage;

    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, total);
    const pageItems = items.slice(startIdx, endIdx);

    if (infoCount) {
      const dealsCount = items.filter(i => i.is_deal).length;
      infoCount.textContent = total > 0 
        ? `Menampilkan ${startIdx + 1} – ${endIdx} dari ${total} data appraisal (${dealsCount} Deal Closing)`
        : 'Tidak ada data appraisal yang cocok dengan filter';
    }

    if (pageNumEl) {
      pageNumEl.textContent = `Halaman ${currentPage} / ${maxPage}`;
    }

    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= maxPage;

    if (pageItems.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center; padding:36px 16px; color:#64748b;">
            <i class="fa-solid fa-car-tunnel" style="font-size:32px; margin-bottom:10px; opacity:0.35; color:#0f172a;"></i>
            <p style="margin:0; font-weight:700; font-size:13px; color:#334155;">Tidak ditemukan data appraisal yang sesuai filter.</p>
            <p style="margin:4px 0 0 0; font-size:11.5px; color:#94a3b8;">Coba ubah kata kunci pencarian atau reset filter.</p>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = pageItems.map((it, idx) => {
      const rowNum = startIdx + idx + 1;
      const isEven = idx % 2 === 1;

      // Styling row
      let trStyle = `border-bottom: 1px solid #f1f5f9; transition: background 0.15s ease;`;
      if (it.is_deal) {
        trStyle += ` background: #f0fdf4; border-left: 3px solid #16a34a;`;
      } else if (isEven) {
        trStyle += ` background: #f8fafc;`;
      } else {
        trStyle += ` background: #ffffff;`;
      }

      return `
        <tr style="${trStyle}">
          <td style="text-align:center; color:#94a3b8; font-weight:700; font-size:11px;">${rowNum}</td>
          <td>
            <span style="display:inline-block; font-weight:700; color:#334155; background:#f1f5f9; border:1px solid #e2e8f0; padding:2px 7px; border-radius:5px; font-size:11px; white-space:nowrap;">
              ${escapeHtml(it.bulan)}
            </span>
          </td>
          <td>
            ${formatSalesSpv(it)}
          </td>
          <td>
            ${formatOldCar(it)}
          </td>
          <td style="text-align:right;">
            <div style="font-weight:800; color:#0f172a; font-size:12.5px;">${it.harga_formatted}</div>
            <div style="font-size:11px; color:#64748b; margin-top:2px;">${escapeHtml(it.km || '-')} KM</div>
          </td>
          <td style="text-align:center;">
            ${formatStatusBadge(it)}
          </td>
          <td>
            ${formatTargetCar(it)}
          </td>
        </tr>
      `;
    }).join('');
  }

  function initTableEvents() {
    const selMonth = document.getElementById('olx-filter-month');
    const selSpv = document.getElementById('olx-filter-spv');
    const selStatus = document.getElementById('olx-filter-status');
    const searchInput = document.getElementById('olx-search-table');
    const prevBtn = document.getElementById('olx-page-prev');
    const nextBtn = document.getElementById('olx-page-next');
    const btnExport = document.getElementById('btnExportOlxCsv');
    const selPageSize = document.getElementById('olx-page-size');
    const btnReset = document.getElementById('btnResetOlxFilter');

    if (selMonth) {
      selMonth.addEventListener('change', (e) => {
        tableFilters.month = e.target.value;
        currentPage = 1;
        renderAppraisalsTable();
      });
    }

    if (selSpv) {
      selSpv.addEventListener('change', (e) => {
        tableFilters.spv = e.target.value;
        currentPage = 1;
        renderAppraisalsTable();
      });
    }

    if (selStatus) {
      selStatus.addEventListener('change', (e) => {
        tableFilters.status = e.target.value;
        currentPage = 1;
        renderAppraisalsTable();
      });
    }

    if (selPageSize) {
      selPageSize.addEventListener('change', (e) => {
        pageSize = parseInt(e.target.value) || 25;
        currentPage = 1;
        renderAppraisalsTable();
      });
    }

    if (searchInput) {
      let debounce = null;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(debounce);
        debounce = setTimeout(() => {
          tableFilters.search = e.target.value.trim();
          currentPage = 1;
          renderAppraisalsTable();
        }, 180);
      });
    }

    if (btnReset) {
      btnReset.addEventListener('click', () => {
        tableFilters.search = '';
        tableFilters.month = 'all';
        tableFilters.spv = 'all';
        tableFilters.status = 'all';
        currentPage = 1;
        if (searchInput) searchInput.value = '';
        if (selMonth) selMonth.value = 'all';
        if (selSpv) selSpv.value = 'all';
        if (selStatus) selStatus.value = 'all';
        renderAppraisalsTable();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentPage > 1) {
          currentPage--;
          renderAppraisalsTable();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        currentPage++;
        renderAppraisalsTable();
      });
    }

    if (btnExport) {
      btnExport.addEventListener('click', () => {
        exportOlxCsv();
      });
    }

    // Global filter sync (Bulan & SPV)
    window.addEventListener('filterChanged', () => {
      const globalSpvEl = document.getElementById('filter-spv');
      const globalMonthEl = document.getElementById('filter-month');
      let changed = false;

      if (globalSpvEl && selSpv) {
        const val = globalSpvEl.value;
        let mappedSpv = 'all';
        if (val === 'FERYANTO') mappedSpv = 'RYAN';
        else if (val === 'ALVIN') mappedSpv = 'ALVIN';
        else if (val === 'RIVA') mappedSpv = 'RIVA';

        if (tableFilters.spv !== mappedSpv) {
          tableFilters.spv = mappedSpv;
          selSpv.value = mappedSpv;
          changed = true;
        }
      }

      if (globalMonthEl && selMonth) {
        const mVal = globalMonthEl.value;
        const monthMap = {
          'Jan': 'Januari', 'Feb': 'Februari', 'Mar': 'Maret', 'Apr': 'April',
          'May': 'Mei', 'Jun': 'Juni', 'Jul': 'Juli', 'Aug': 'Agustus',
          'Sep': 'September', 'Oct': 'Oktober', 'Nov': 'November', 'Dec': 'Desember'
        };
        const mappedMonth = mVal === 'all' ? 'all' : (monthMap[mVal] || 'all');
        if (tableFilters.month !== mappedMonth) {
          tableFilters.month = mappedMonth;
          selMonth.value = mappedMonth;
          changed = true;
        }
      }

      if (changed) {
        currentPage = 1;
        renderAppraisalsTable();
        const filteredStrip = getFilteredItems();
        const filteredDeals = filteredStrip.filter(i => i.is_deal).length;
        const filteredWr = filteredStrip.length > 0 ? ((filteredDeals / filteredStrip.length) * 100).toFixed(1) : '0.0';
        const stripTot = document.getElementById('olx-strip-total');
        const stripDeals = document.getElementById('olx-strip-deals');
        if (tableFilters.spv === 'all' && tableFilters.month === 'all') {
          renderKpiCards();
        } else {
          if (stripTot) stripTot.textContent = `${filteredStrip.length} Unit`;
          if (stripDeals) stripDeals.textContent = `${filteredDeals} Unit (${filteredWr}%)`;
        }
      }
    });
  }

  function exportOlxCsv() {
    const items = getFilteredItems();
    if (items.length === 0) {
      alert('Tidak ada data untuk diekspor.');
      return;
    }

    const headers = ['No', 'Bulan', 'Sales Person', 'Tim SPV', 'Merk', 'Tipe Kendaraan', 'Tahun', 'Warna', 'Taksiran Harga (Rp)', 'Kilometer', 'Status Closing', 'Catatan Unit Baru / Keterangan', 'Is Deal'];
    const rows = items.map((it, idx) => [
      idx + 1,
      `"${it.bulan} 2026"`,
      `"${it.sales.replace(/"/g, '""')}"`,
      `"${it.spv_display}"`,
      `"${it.merk}"`,
      `"${it.type.replace(/"/g, '""')}"`,
      `"${it.tahun}"`,
      `"${it.warna}"`,
      it.harga || 0,
      `"${it.km}"`,
      it.is_deal ? 'DEAL' : `"${(it.hasil || it.status || 'Appraisal').replace(/"/g, '""')}"`,
      `"${(it.keterangan || '').replace(/"/g, '""')}"`,
      it.is_deal ? 'DEAL' : 'BELUM'
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rekap_olx_tradein_kiaracondong_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function renderOlxTab() {
    await loadOlxData();
    renderKpiCards();
    renderMonthlyTally();
    renderOlxCharts();
    populateMonthFilterDropdown();
    renderAppraisalsTable();

    // Hook sync button
    const btnSync = document.getElementById('btnSyncOlxLive');
    if (btnSync && !btnSync._hasOlxListener) {
      btnSync._hasOlxListener = true;
      btnSync.addEventListener('click', async () => {
        const icon = document.getElementById('iconSyncOlx');
        if (icon) icon.classList.add('fa-spin');
        btnSync.disabled = true;

        try {
          const fresh = await loadOlxData(true);
          if (fresh) {
            renderKpiCards();
            renderMonthlyTally();
            renderOlxCharts();
            populateMonthFilterDropdown();
            renderAppraisalsTable();
            alert(`Berhasil disinkronkan langsung dari Google Spreadsheet OLX!\n\nTotal Trade-In Deal: ${fresh.kpi?.total_deal_ytd || 0} Unit\nTotal Leads: ${fresh.kpi?.total_appraisals_sheet || 0} Unit (Januari – November 2026)\n\nData dan grafik otomatis diperbarui.`);
          }
        } catch (err) {
          alert('Gagal sinkronisasi OLX: ' + err.message);
        } finally {
          if (icon) icon.classList.remove('fa-spin');
          btnSync.disabled = false;
        }
      });
    }
  }

  // Global expose
  window.renderOlxTab = renderOlxTab;
  window.OlxTradeIn = {
    renderTab: renderOlxTab,
    sync: () => loadOlxData(true)
  };

  // Auto initialize if active
  document.addEventListener('DOMContentLoaded', () => {
    initTableEvents();
    const pane = document.getElementById('pane-olx');
    if (pane && pane.classList.contains('active')) {
      renderOlxTab();
    }
  });

})();
