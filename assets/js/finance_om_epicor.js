(function () {
  'use strict';
  let omData = null;
  let lkData = null;

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function fmtM(v) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return '-';
    const mio = Number(v) / 1e6;
    return mio.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' Jt';
  }

  function fmtJt(v) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return '-';
    return Number(v).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  function renderOm() {
    if (!omData) return;
    const yr = document.getElementById('om-epicor-year-select')?.value || '2026';
    const filterBandung = document.getElementById('om-epicor-bandung-only')?.checked || false;
    const yd = omData.years[yr];
    if (!yd) return;

    const list = filterBandung ? yd.branches.filter(b => b.isBandung) : yd.branches;
    const tbody = document.getElementById('tbody-om-epicor-branches');
    if (!tbody) return;

    tbody.innerHTML = list.map((b, idx) => `
      <tr style="${b.isKC ? 'background:#ecfeff; font-weight:700;' : ''}">
        <td style="text-align:center;">${idx + 1}</td>
        <td>${esc(b.code)}</td>
        <td>${esc(b.name)} ${b.isKC ? '<span style="background:#0891b2; color:#fff; font-size:10px; padding:1px 6px; border-radius:6px; margin-left:4px;">KC #146</span>' : ''}</td>
        <td class="numeric">${Number(b.nv_unit).toLocaleString('id-ID')}</td>
        <td class="numeric">${Number(b.entry).toLocaleString('id-ID')}</td>
        <td class="numeric">${fmtM(b.net_sales)}</td>
        <td class="numeric">${fmtM(b.gross_profit)}</td>
        <td class="numeric">${Number(b.gp_ratio).toFixed(2)}%</td>
        <td class="numeric" style="color:${b.ebt >= 0 ? '#15803d' : '#dc2626'}; font-weight:800;">${fmtM(b.ebt)}</td>
        <td class="numeric">${fmtM(b.ebt_budget)}</td>
        <td class="numeric">${Number(b.ebt_ach).toFixed(1)}%</td>
      </tr>
    `).join('');
  }

  function renderLk() {
    if (!lkData) return;
    const per = document.getElementById('lk-period-select')?.value || 'oct_2026';
    const rows = lkData[per] || [];
    const tbody = document.getElementById('tbody-lk-summary');
    if (!tbody) return;

    tbody.innerHTML = rows.slice(0, 25).map(r => `
      <tr>
        <td style="font-weight:700;">${esc(r.label)}</td>
        <td class="numeric">${fmtJt(r.priorYear)}</td>
        <td class="numeric" style="font-weight:800; color:#1d4ed8;">${fmtJt(r.ytdTotal)}</td>
      </tr>
    `).join('');
  }

  async function init() {
    try {
      const [r1, r2] = await Promise.all([
        fetch('../data/finance_om_epicor_branches.json?v=20261220'),
        fetch('../data/lk_toyota_summary.json?v=20261220')
      ]);
      if (r1.ok) omData = await r1.json();
      if (r2.ok) lkData = await r2.json();

      document.getElementById('om-epicor-year-select')?.addEventListener('change', renderOm);
      document.getElementById('om-epicor-bandung-only')?.addEventListener('change', renderOm);
      document.getElementById('lk-period-select')?.addEventListener('change', renderLk);

      renderOm();
      renderLk();
    } catch (e) {
      console.warn('OM Epicor / LK load error:', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
