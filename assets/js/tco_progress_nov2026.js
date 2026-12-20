(function () {
  'use strict';

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function fmtRp(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  }

  async function init() {
    const box = document.getElementById('tco-progress-nov2026-panel');
    if (!box) return;
    try {
      const res = await fetch('data/tco_progress_nov2026.json?v=20261220');
      if (!res.ok) return;
      const d = await res.json();
      const oc26 = d.ocComparison.ytmOct2026;
      const oc25 = d.ocComparison.y2025;

      box.innerHTML = `
        <div style="background:#fff; border:1px solid #cbd5e1; border-left:5px solid #dc2626; border-radius:12px; padding:16px 20px; box-shadow:0 2px 8px rgba(15,23,42,0.04);">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
            <div>
              <h3 style="margin:0; font-size:15px; font-weight:800; color:#0f172a;">Yokoten Sharing PILOT TCO — Progress Activity (Update s/d ${esc(d.meta.updatedAsOf)})</h3>
              <p style="margin:2px 0 0; font-size:11.5px; color:#64748b;">Perbandingan OC TCO 2025 vs YTM Okt 2026, Initial Stock Upgrade, Program Bundling/Promo &amp; Top 10 Item</p>
            </div>
            <span style="background:#dcfce7; color:#15803d; border:1px solid #86efac; font-size:11px; font-weight:800; padding:4px 10px; border-radius:999px;">
              ${esc(oc26.rankNote)} (Skor OC: ${oc26.ocScore})
            </span>
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:10px; margin-bottom:14px;">
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px;">
              <div style="font-size:11px; color:#64748b; font-weight:700;">TCO Sales / Unit (YTM Okt '26)</div>
              <div style="font-size:18px; font-weight:800; color:#15803d; margin-top:3px;">${fmtRp(oc26.salesPerUnit)}</div>
              <div style="font-size:10.5px; color:#475569;">2025: ${fmtRp(oc25.salesPerUnit)} (Target Skor 3: ${fmtRp(oc26.targetSkor3)})</div>
            </div>
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px;">
              <div style="font-size:11px; color:#64748b; font-weight:700;">RTCO Sales Amount (YTM Okt '26)</div>
              <div style="font-size:18px; font-weight:800; color:#0369a1; margin-top:3px;">${fmtRp(oc26.rtco)}</div>
              <div style="font-size:10.5px; color:#475569;">2025: ${fmtRp(oc25.rtco)} • RS Model: ${oc26.rs} unit</div>
            </div>
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px;">
              <div style="font-size:11px; color:#64748b; font-weight:700;">Initial Stock Display Upgrade</div>
              <div style="font-size:18px; font-weight:800; color:#b45309; margin-top:3px;">${d.stockUpgrade.after.pcs} pcs (${fmtRp(d.stockUpgrade.after.value)})</div>
              <div style="font-size:10.5px; color:#475569;">Before: ${d.stockUpgrade.before.pcs} pcs (${fmtRp(d.stockUpgrade.before.value)})</div>
            </div>
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px;">
              <div style="font-size:11px; color:#64748b; font-weight:700;">Activity Program (29 Paket)</div>
              <div style="font-size:18px; font-weight:800; color:#7e22ce; margin-top:3px;">Rp 59,3 Juta</div>
              <div style="font-size:10.5px; color:#475569;">Bundling 35,3 Jt • Promo 11,9 Jt • Voucher 6,5 Jt • Awareness 5,6 Jt</div>
            </div>
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:12px;">
            <div>
              <div style="font-size:12px; font-weight:800; color:#0f172a; margin-bottom:6px;">OC TCO Bandung Area (YTM Okt 2026)</div>
              <table class="corporate-data-table" style="font-size:11.5px;">
                <thead><tr><th>Outlet</th><th class="numeric">RTCO</th><th class="numeric">Sales/Unit</th><th style="text-align:center;">Skor</th></tr></thead>
                <tbody>
                  ${d.ocComparison.bandungOct2026.map(b => `
                    <tr style="${/kiara/i.test(b.outlet) ? 'background:#ecfdf5; font-weight:700;' : ''}">
                      <td>${esc(b.outlet)}</td>
                      <td class="numeric">${fmtRp(b.rtco)}</td>
                      <td class="numeric">${fmtRp(b.salesPerUnit)}</td>
                      <td style="text-align:center; font-weight:800;">${b.score}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div>
              <div style="font-size:12px; font-weight:800; color:#0f172a; margin-bottom:6px;">Top Item &amp; Next Project (T-REC, Ambassador, Loyalty)</div>
              <div style="font-size:11.5px; color:#334155; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px; line-height:1.55;">
                <div><strong>Top TCO:</strong> ${d.topItems.tco.map(i => `${esc(i.name)} (${i.qty})`).join(', ')}</div>
                <div style="margin-top:4px;"><strong>Top Merch:</strong> ${d.topItems.merchandise.map(i => `${esc(i.name)} (${i.qty})`).join(', ')}</div>
                <div style="margin-top:4px;"><strong>Survey Offering (${d.surveyOffering.respondents} Resp):</strong> Kendala utama ${esc(d.surveyOffering.topObstacle)}</div>
              </div>
            </div>
          </div>
        </div>
      `;
    } catch (e) {
      console.warn('TCO Progress Nov 2026 load error:', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
