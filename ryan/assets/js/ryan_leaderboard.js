/**
 * ryan_leaderboard.js - Salesperson Leaderboard & Performance for Tim Ryan
 * Tunas Toyota Kiara Condong (#146)
 */

window.RyanLeaderboard = (function () {
  'use strict';

  function render() {
    const txs = RyanApp.getFilteredSales();
    const rankings = computeRankings(txs);
    renderTopCards(rankings);
    renderTable(rankings);
    initSearch();
  }

  function computeRankings(txs) {
    const salesMap = {};
    const totalTeamUnits = txs.reduce((sum, t) => sum + (t.qty !== undefined ? t.qty : 1), 0);

    txs.forEach(t => {
      const q = t.qty !== undefined ? t.qty : 1;
      const sp = (t.sales_person || t.salesPerson || 'Sales Lainnya').toUpperCase().trim();
      const omset = (t.harga_otr || t.otr || t.hargaTotalAR || 0);
      const mop = (t.method_of_payment || t.mop || '').toUpperCase();
      const m = (t.model || t.model_kendaraan || 'LAINNYA').toUpperCase().trim();

      if (!salesMap[sp]) {
        salesMap[sp] = {
          name: sp,
          units: 0,
          omset: 0,
          cash: 0,
          credit: 0,
          models: {}
        };
      }

      salesMap[sp].units += q;
      salesMap[sp].omset += omset;
      if (mop.includes('CASH') || mop.includes('TUNAI')) salesMap[sp].cash += q;
      else salesMap[sp].credit += q;

      salesMap[sp].models[m] = (salesMap[sp].models[m] || 0) + q;
    });

    const list = Object.values(salesMap).map(s => {
      // Find top model
      let topModel = '-';
      let maxCnt = 0;
      Object.entries(s.models).forEach(([mod, cnt]) => {
        if (cnt > maxCnt) { maxCnt = cnt; topModel = mod; }
      });

      const contribution = totalTeamUnits > 0 ? ((s.units / totalTeamUnits) * 100).toFixed(1) : '0.0';

      return {
        ...s,
        topModel,
        contribution
      };
    });

    return list.sort((a, b) => b.units - a.units);
  }

  function renderTopCards(rankings) {
    const container = document.getElementById('leaderboardTopCards');
    if (!container) return;

    const top3 = rankings.slice(0, 3);
    const badges = [
      { rank: 1, title: 'TOP SALES #1', icon: 'fa-trophy', bg: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)', text: '#92400e', border: '#f59e0b' },
      { rank: 2, title: 'TOP SALES #2', icon: 'fa-medal', bg: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)', text: '#334155', border: '#94a3b8' },
      { rank: 3, title: 'TOP SALES #3', icon: 'fa-award', bg: 'linear-gradient(135deg, #ffedd5 0%, #fed7aa 100%)', text: '#9a3412', border: '#f97316' }
    ];

    container.innerHTML = top3.map((s, idx) => {
      const b = badges[idx];
      return `
        <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; padding:18px; box-shadow:0 2px 4px rgba(0,0,0,0.04); position:relative; overflow:hidden;">
          <div style="position:absolute; right:12px; top:12px; background:${b.bg}; color:${b.text}; border:1px solid ${b.border}; border-radius:20px; padding:3px 10px; font-size:11px; font-weight:800; display:flex; align-items:center; gap:5px;">
            <i class="fa-solid ${b.icon}"></i> ${b.title}
          </div>
          <div style="margin-top:8px;">
            <div style="font-weight:800; font-size:1.1rem; color:#0f172a; margin-bottom:2px;">${RyanApp.escapeHtml(s.name)}</div>
            <div style="font-size:0.8rem; color:#64748b;">Wiraniaga Tim Ryan &bull; Kontribusi: <strong>${s.contribution}%</strong></div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:14px; padding-top:12px; border-top:1px solid #f1f5f9;">
            <div>
              <div style="font-size:0.7rem; color:#64748b; font-weight:600; text-transform:uppercase;">Volume Delivery (DO)</div>
              <div style="font-size:1.25rem; font-weight:800; color:#0284c7; margin-top:2px;">${s.units} <span style="font-size:0.8rem; color:#64748b; font-weight:500;">Unit</span></div>
            </div>
            <div>
              <div style="font-size:0.7rem; color:#64748b; font-weight:600; text-transform:uppercase;">Estimasi Omset OTR</div>
              <div style="font-size:1.15rem; font-weight:800; color:#15803d; margin-top:2px;">${RyanApp.formatJuta(s.omset)}</div>
            </div>
          </div>
          <div style="margin-top:10px; font-size:0.75rem; color:#475569; display:flex; justify-content:space-between;">
            <span>Kredit: <strong>${s.credit} Unit</strong> &bull; Tunai: <strong>${s.cash} Unit</strong></span>
            <span>Top: <strong>${RyanApp.escapeHtml(s.topModel)}</strong></span>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderTable(rankings) {
    const tbody = document.getElementById('leaderboardTableBody');
    if (!tbody) return;

    if (rankings.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:24px; color:#64748b;">Tidak ada data wiraniaga untuk tahun ini.</td></tr>`;
      return;
    }

    tbody.innerHTML = rankings.map((s, idx) => {
      const isEven = idx % 2 === 1;
      let rankBadge = `<span style="font-weight:700; color:#64748b;">#${idx + 1}</span>`;
      if (idx === 0) rankBadge = `<span style="background:#fef3c7; color:#92400e; border:1px solid #fde68a; padding:2px 7px; border-radius:5px; font-weight:800; font-size:11px;"><i class="fa-solid fa-trophy"></i> #1</span>`;
      else if (idx === 1) rankBadge = `<span style="background:#f1f5f9; color:#334155; border:1px solid #cbd5e1; padding:2px 7px; border-radius:5px; font-weight:800; font-size:11px;"><i class="fa-solid fa-medal"></i> #2</span>`;
      else if (idx === 2) rankBadge = `<span style="background:#ffedd5; color:#9a3412; border:1px solid #fed7aa; padding:2px 7px; border-radius:5px; font-weight:800; font-size:11px;"><i class="fa-solid fa-award"></i> #3</span>`;

      return `
        <tr class="leaderboard-row" data-name="${s.name.toLowerCase()}" style="border-bottom:1px solid #f1f5f9; background:${isEven ? '#f8fafc' : '#ffffff'};">
          <td style="text-align:center;">${rankBadge}</td>
          <td style="font-weight:800; color:#0f172a; font-size:12.5px;">${RyanApp.escapeHtml(s.name)}</td>
          <td style="text-align:right; font-weight:800; color:#0284c7; font-size:13px;">${s.units} Unit</td>
          <td style="text-align:right; font-weight:700; color:#15803d; font-size:12.5px;">${RyanApp.formatJuta(s.omset)}</td>
          <td style="text-align:center; font-weight:600; color:#475569;">${s.cash} Unit</td>
          <td style="text-align:center; font-weight:600; color:#2563eb;">${s.credit} Unit</td>
          <td style="text-align:center;">
            <span style="font-weight:700; color:#0f172a; background:#e0f2fe; border:1px solid #bae6fd; padding:2px 7px; border-radius:5px; font-size:11px;">
              ${s.contribution}%
            </span>
          </td>
          <td style="font-weight:700; color:#475569; font-size:11.5px;">${RyanApp.escapeHtml(s.topModel)}</td>
        </tr>
      `;
    }).join('');
  }

  function initSearch() {
    const input = document.getElementById('searchLeaderboard');
    if (!input) return;

    input.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      const rows = document.querySelectorAll('.leaderboard-row');
      rows.forEach(r => {
        const name = r.getAttribute('data-name') || '';
        if (name.includes(q)) r.style.display = '';
        else r.style.display = 'none';
      });
    });
  }

  return { render };
})();
