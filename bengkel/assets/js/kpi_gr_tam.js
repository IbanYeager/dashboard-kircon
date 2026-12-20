(function () {
  'use strict';
  let data = null;

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function fmtPct(v) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return '-';
    return Number(v).toFixed(1) + '%';
  }

  function fmtNum(v) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return '-';
    return Math.round(Number(v)).toLocaleString('id-ID');
  }

  function render() {
    if (!data) return;
    const yrEl = document.getElementById('kpi-tam-year-select');
    const yr = yrEl ? yrEl.value : '2026';
    const yd = data.years[yr];
    if (!yd) return;

    const kc = yd.bandungOutlets.find(o => /kiara/i.test(o.name)) || {};
    const tunas = yd.groups.find(g => /tunas toyota/i.test(g.name)) || {};

    const cards = [
      { label: 'SBI 1st Total Rate (KC)', val: fmtPct(kc.sbi_1st_total_rate), sub: `${fmtNum(kc.sbi_1st_total_ytd)} unit YTD • Tunas Nas: ${fmtPct(tunas.sbi_1st_total_ytd)}`, color: '#0369a1' },
      { label: 'SBE 1-4 Years Rate (KC)', val: fmtPct(kc.sbe_1_4_ytd_rate), sub: `${fmtNum(kc.sbe_1_4_ytd_unit)} unit YTD • Tunas Nas: ${fmtPct(tunas.sbe_1_4_ytd)}`, color: '#0f766e' },
      { label: 'CPUS YTD (KC)', val: fmtNum(kc.cpus_ytd), sub: `Bulan ini: ${fmtNum(kc.cpus_month)} • Unit Entry: ${fmtNum(kc.unit_entry_total)}`, color: '#1d4ed8' },
      { label: 'T-CARE 1st-2nd Rate (KC)', val: fmtPct(kc.tcare_1_2), sub: `1st-7th: ${fmtPct(kc.tcare_1_7)} • T-Care Lite 1-2: ${fmtPct(kc.tcare_lite_1_2)}`, color: '#7e22ce' },
      { label: 'FIR Ratio & OTD (KC)', val: fmtPct(kc.fir_ratio), sub: `On-Time Delivery: ${fmtPct(kc.on_time_delivery)} • Success Call: ${fmtPct(kc.success_call_rate)}`, color: '#b45309' }
    ];

    const kpiBox = document.getElementById('kpi-tam-cards');
    if (kpiBox) {
      kpiBox.innerHTML = cards.map(c => `
        <div style="background:#fff; border:1px solid #cbd5e1; border-top:4px solid ${c.color}; border-radius:12px; padding:14px 16px;">
          <div style="font-size:11px; font-weight:700; color:#64748b; text-transform:uppercase;">${esc(c.label)}</div>
          <div style="font-size:22px; font-weight:800; color:#0f172a; margin:6px 0 4px;">${esc(c.val)}</div>
          <div style="font-size:11px; color:#475569;">${esc(c.sub)}</div>
        </div>
      `).join('');
    }

    const tbodyBandung = document.getElementById('tbody-kpi-tam-bandung');
    if (tbodyBandung) {
      tbodyBandung.innerHTML = yd.bandungOutlets.map(o => {
        const isKC = /kiara/i.test(o.name);
        return `
          <tr style="${isKC ? 'background:#ecfeff; font-weight:700;' : ''}">
            <td>${esc(o.name)} ${isKC ? '<span class="tag-badge green" style="margin-left:4px;">KC #146</span>' : ''}</td>
            <td class="numeric">${fmtPct(o.sbi_1st_same_rate)}</td>
            <td class="numeric">${fmtPct(o.sbi_1st_total_rate)}</td>
            <td class="numeric">${fmtPct(o.sbe_1_4_ytd_rate)}</td>
            <td class="numeric">${fmtPct(o.sbe_1_5_ytd_rate)}</td>
            <td class="numeric">${fmtNum(o.cpus_ytd)}</td>
            <td class="numeric">${fmtNum(o.unit_entry_total)}</td>
            <td class="numeric">${fmtPct(o.tcare_1_2)}</td>
            <td class="numeric">${fmtPct(o.fir_ratio)}</td>
            <td class="numeric">${fmtPct(o.on_time_delivery)}</td>
            <td class="numeric">${fmtPct(o.db_valid)}</td>
          </tr>
        `;
      }).join('');
    }

    const tbodyGroup = document.getElementById('tbody-kpi-tam-groups');
    if (tbodyGroup) {
      tbodyGroup.innerHTML = yd.groups.map(g => {
        const isTunas = /tunas toyota/i.test(g.name);
        return `
          <tr style="${isTunas ? 'background:#eff6ff; font-weight:700;' : ''}">
            <td style="text-align:center;">${esc(g.no)}</td>
            <td>${esc(g.name)}</td>
            <td class="numeric">${fmtPct(g.sbi_1st_so_ytd)}</td>
            <td class="numeric">${fmtPct(g.sbi_1st_total_ytd)}</td>
            <td class="numeric">${fmtPct(g.sbe_1_4_ytd)}</td>
            <td class="numeric">${fmtPct(g.sbe_1_5_ytd)}</td>
            <td class="numeric">${fmtPct(g.cpus_vs_tgt_ytd)}</td>
            <td class="numeric">${fmtPct(g.service_share_ytd)}</td>
            <td class="numeric">${fmtPct(g.tcare_1_2_ytd)}</td>
            <td class="numeric">${fmtPct(g.part_sales_vs_tgt_ytd)}</td>
            <td class="numeric">${fmtPct(g.fir_rate_ytd)}</td>
            <td class="numeric">${fmtPct(g.appointment_rate_ytd)}</td>
          </tr>
        `;
      }).join('');
    }
  }

  async function init() {
    try {
      const res = await fetch('data/kpi_gr_tam.json?v=20261220');
      if (!res.ok) return;
      data = await res.json();
      const sel = document.getElementById('kpi-tam-year-select');
      if (sel) sel.addEventListener('change', render);
      render();
    } catch (e) {
      console.warn('KPI GR TAM load error:', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
