(function () {
  'use strict';
  let ehData = null;

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function render() {
    if (!ehData) return;
    const yr = document.getElementById('eh-year-select')?.value || '2026';

    // Trend cards (2024, 2025, 2026)
    const trendBox = document.getElementById('eh-trend-cards');
    if (trendBox) {
      trendBox.innerHTML = ehData.trend.map(t => `
        <div style="background:#fff; border:1px solid ${t.year === yr ? '#059669' : '#cbd5e1'}; border-top:4px solid ${t.year === yr ? '#059669' : '#64748b'}; border-radius:12px; padding:14px 16px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:12px; font-weight:800; color:#0f172a;">Survey EH ${esc(t.year)}</span>
            <span style="font-size:11px; font-weight:700; color:#059669; background:#ecfdf5; padding:2px 8px; border-radius:999px;">${t.respondents}/${t.totalEmployee} Resp</span>
          </div>
          <div style="font-size:24px; font-weight:800; color:#0f172a; margin:8px 0 4px;">${Number(t.ehScore).toFixed(1)}% <span style="font-size:12px; font-weight:600; color:#64748b;">EH Score</span></div>
          <div style="font-size:11.5px; color:#475569;">Response Rate: <strong>${Number(t.responseRate).toFixed(1)}%</strong> &bull; NPS: <strong>${Number(t.npsScore).toFixed(1)}%</strong></div>
        </div>
      `).join('');
    }

    const detailBox = document.getElementById('eh-detail-body');
    if (!detailBox) return;

    if (yr === '2024') {
      const y24 = ehData.y2024;
      detailBox.innerHTML = `
        <div style="background:#fff; border:1px solid #cbd5e1; border-radius:12px; padding:16px 18px; margin-bottom:16px;">
          <h4 style="margin:0 0 8px 0; font-size:14px; font-weight:800; color:#0f172a;">Improvement Plan EH 2024 (Tunas Kircon)</h4>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:12px; font-size:12px;">
            <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:8px; padding:12px;">
              <div style="font-weight:800; color:#065f46; margin-bottom:4px;">Strong Point</div>
              <div style="color:#334155;">${esc(y24.improvementPlan.strongPoint)}</div>
              <div style="margin-top:6px; font-weight:700; color:#047857;">Action: ${esc(y24.improvementPlan.strongAction)}</div>
            </div>
            <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:8px; padding:12px;">
              <div style="font-weight:800; color:#92400e; margin-bottom:4px;">Weak Point</div>
              <div style="color:#334155;">${esc(y24.improvementPlan.weakPoint)}</div>
              <div style="margin-top:6px; font-weight:700; color:#b45309;">Action: ${esc(y24.improvementPlan.weakAction)} (${esc(y24.improvementPlan.dueDate)} • ${esc(y24.improvementPlan.pic)})</div>
            </div>
          </div>
        </div>
        <div style="background:#fff; border:1px solid #cbd5e1; border-radius:12px; padding:16px 18px;">
          <h4 style="margin:0 0 10px 0; font-size:14px; font-weight:800; color:#0f172a;">Benchmark EH 2024 — Seluruh Cabang Tunas Toyota</h4>
          <div style="overflow-x:auto; max-height:380px;">
            <table class="corporate-data-table" style="font-size:11.5px;">
              <thead><tr><th>Cabang</th><th class="numeric">Karyawan</th><th class="numeric">Responden</th><th class="numeric">% EH Score</th><th class="numeric">% Response</th><th class="numeric">% NPS</th></tr></thead>
              <tbody>
                ${y24.branches.map(b => `
                  <tr style="${b.isKC ? 'background:#ecfdf5; font-weight:700;' : ''}">
                    <td>${esc(b.branch)} ${b.isKC ? '<span style="background:#059669; color:#fff; font-size:10px; padding:1px 6px; border-radius:6px; margin-left:4px;">KC #146</span>' : ''}</td>
                    <td class="numeric">${b.totalEmployee}</td>
                    <td class="numeric">${b.respondents}</td>
                    <td class="numeric">${Number(b.ehScore).toFixed(2)}%</td>
                    <td class="numeric">${Number(b.responseRate).toFixed(1)}%</td>
                    <td class="numeric">${Number(b.npsScore).toFixed(2)}%</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    const yd = yr === '2025' ? ehData.y2025 : ehData.y2026;
    detailBox.innerHTML = `
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:16px; margin-bottom:16px;">
        <div style="background:#fff; border:1px solid #cbd5e1; border-radius:12px; padding:16px 18px;">
          <h4 style="margin:0 0 10px 0; font-size:14px; font-weight:800; color:#0f172a;">Skor 16 Faktor Employee Happiness (${yr})</h4>
          <div style="overflow-x:auto; max-height:420px;">
            <table class="corporate-data-table" style="font-size:11.5px;">
              <thead><tr><th>No</th><th>Faktor Survey</th><th class="numeric">Ya</th><th class="numeric">% Ya</th></tr></thead>
              <tbody>
                ${yd.factors.map(f => `
                  <tr>
                    <td style="text-align:center;">${f.no}</td>
                    <td>${esc(f.label)}</td>
                    <td class="numeric">${f.yesCount}/${yd.respondents}</td>
                    <td class="numeric" style="font-weight:800; color:${f.pctYes >= 90 ? '#059669' : '#d97706'};">${Number(f.pctYes).toFixed(1)}%</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:16px;">
          <div style="background:#fff; border:1px solid #cbd5e1; border-radius:12px; padding:16px 18px;">
            <h4 style="margin:0 0 10px 0; font-size:14px; font-weight:800; color:#0f172a;">Breakdown per Divisi (${yr})</h4>
            <table class="corporate-data-table" style="font-size:12px;">
              <thead><tr><th>Divisi / Fungsi</th><th class="numeric">Responden</th><th class="numeric">Happy (Ya)</th><th class="numeric">% EH</th></tr></thead>
              <tbody>
                ${yd.byFunction.map(fn => `
                  <tr>
                    <td style="font-weight:700;">${esc(fn.name)}</td>
                    <td class="numeric">${fn.total}</td>
                    <td class="numeric">${fn.happy}</td>
                    <td class="numeric" style="font-weight:800; color:#059669;">${Number(fn.ehScore).toFixed(1)}%</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          ${yr === '2025' && yd.actionPlan ? `
            <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:12px; padding:16px 18px; font-size:12px;">
              <h4 style="margin:0 0 8px 0; font-size:14px; font-weight:800; color:#92400e;">Action Plan EH Survey 2025 (Kaizen)</h4>
              <p style="margin:0 0 6px 0; color:#334155;"><strong>Background:</strong> ${esc(yd.actionPlan.background)}</p>
              <p style="margin:0 0 6px 0; color:#334155;"><strong>Kaizen Plan:</strong> ${esc(yd.actionPlan.kaizenPlan)}</p>
              <p style="margin:0; color:#b45309;"><strong>Schedule:</strong> ${esc(yd.actionPlan.schedule)}</p>
            </div>
          ` : ''}

          <div style="background:#fff; border:1px solid #cbd5e1; border-radius:12px; padding:16px 18px;">
            <h4 style="margin:0 0 10px 0; font-size:14px; font-weight:800; color:#0f172a;">Suara Karyawan &amp; Masukan (${yr})</h4>
            <div style="max-height:240px; overflow-y:auto; display:flex; flex-direction:column; gap:8px;">
              ${yd.sampleFeedback.slice(0, 8).map(fb => `
                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:8px 10px; font-size:11.5px;">
                  <div style="font-weight:700; color:#0f172a;">${esc(fb.jabatan)} <span style="color:#64748b; font-weight:500;">(${esc(fb.fn)})</span></div>
                  <div style="color:#334155; margin-top:2px;">"${esc(fb.reason)}"</div>
                  ${fb.wish ? `<div style="color:#0369a1; margin-top:2px; font-style:italic;">Harapan: ${esc(fb.wish)}</div>` : ''}
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  async function init() {
    try {
      const res = await fetch('../data/employee_happiness.json?v=20261220');
      if (!res.ok) return;
      ehData = await res.json();
      document.getElementById('eh-year-select')?.addEventListener('change', render);
      render();
    } catch (e) {
      console.warn('Employee Happiness load error:', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
