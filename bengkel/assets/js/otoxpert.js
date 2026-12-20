(function () {
  'use strict';

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function fmtRp(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  }

  async function init() {
    try {
      const res = await fetch('data/otoxpert_data.json?v=20261220');
      if (!res.ok) return;
      const d = await res.json();

      // Fleet summary cards
      const fleetBox = document.getElementById('ox-fleet-summary');
      if (fleetBox) {
        fleetBox.innerHTML = [
          ...d.fleetMapping.summary.map(s => `
            <div style="background:#fff; border:1px solid #cbd5e1; border-left:4px solid #0284c7; border-radius:10px; padding:12px 14px;">
              <div style="font-size:11px; font-weight:700; color:#64748b;">${esc(s.branch)}</div>
              <div style="font-size:22px; font-weight:800; color:#0f172a; margin-top:4px;">${s.units} <span style="font-size:12px; font-weight:600; color:#475569;">Unit Fleet</span></div>
            </div>
          `),
          `<div style="background:#fff; border:1px solid #cbd5e1; border-left:4px solid #dc2626; border-radius:10px; padding:12px 14px;">
            <div style="font-size:11px; font-weight:700; color:#64748b;">Potensi Big Fleet (Sudeco + Indorent + TPI)</div>
            <div style="font-size:22px; font-weight:800; color:#b91c1c; margin-top:4px;">±3.000 <span style="font-size:12px; font-weight:600; color:#475569;">Unit All Brand</span></div>
          </div>`
        ].join('');
      }

      // Feasibility
      const feasBox = document.getElementById('ox-feasibility-box');
      if (feasBox) {
        const f = d.feasibility;
        feasBox.innerHTML = `
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; margin-bottom:12px;">
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px;">
              <div style="font-size:11px; color:#64748b; font-weight:700;">Target Volume</div>
              <div style="font-size:17px; font-weight:800; color:#0f172a;">${f.targetVolumePerMonth} unit/bln</div>
            </div>
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px;">
              <div style="font-size:11px; color:#64748b; font-weight:700;">Total GP / Bulan</div>
              <div style="font-size:17px; font-weight:800; color:#15803d;">${fmtRp(f.totalGpPerMonth)}</div>
            </div>
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px;">
              <div style="font-size:11px; color:#64748b; font-weight:700;">Total Opex / Bulan</div>
              <div style="font-size:17px; font-weight:800; color:#b45309;">${fmtRp(f.totalOpexPerMonth)}</div>
            </div>
            <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:8px; padding:10px;">
              <div style="font-size:11px; color:#065f46; font-weight:700;">Potential PBT / Bulan</div>
              <div style="font-size:17px; font-weight:800; color:#047857;">${fmtRp(f.potentialPbtPerMonth)}</div>
            </div>
          </div>
          <table class="corporate-data-table" style="font-size:11.5px;">
            <thead><tr><th>Komponen Opex</th><th>Detail</th><th class="numeric">Biaya / Bulan</th></tr></thead>
            <tbody>
              ${f.opexItems.map(i => `<tr><td style="font-weight:700;">${esc(i.item)}</td><td>${esc(i.detail)}</td><td class="numeric">${fmtRp(i.monthly)}</td></tr>`).join('')}
            </tbody>
          </table>
        `;
      }

      // Notulen
      const notulenBox = document.getElementById('tbody-ox-notulen');
      if (notulenBox) {
        notulenBox.innerHTML = d.notulen.map(n => `
          <tr>
            <td style="font-weight:800; color:#0369a1;">${esc(n.subject)}</td>
            <td>${esc(n.activity)}</td>
            <td style="color:#475569;">${esc(n.comment)}</td>
            <td style="font-weight:700; white-space:nowrap;">${esc(n.pic)}</td>
          </tr>
        `).join('');
      }

      // Kircon fleet accounts
      const kirconBox = document.getElementById('tbody-ox-kircon-fleet');
      if (kirconBox) {
        kirconBox.innerHTML = d.fleetMapping.kirconAccounts.map(a => `
          <tr>
            <td style="font-weight:700;">${esc(a.instansi)}</td>
            <td class="numeric" style="font-weight:800;">${a.qty} unit</td>
          </tr>
        `).join('');
      }

      // Gallery
      const gal = document.getElementById('ox-photo-gallery');
      if (gal) {
        gal.innerHTML = d.photos.map(p => `
          <a href="${esc(p.src)}" target="_blank" style="display:block; border:1px solid #cbd5e1; border-radius:10px; overflow:hidden; background:#fff; text-decoration:none;">
            <img src="${esc(p.src)}" alt="${esc(p.title)}" loading="lazy" style="width:100%; height:170px; object-fit:cover; display:block;">
            <div style="padding:8px 10px; font-size:11px; font-weight:700; color:#334155;">${esc(p.title)}</div>
          </a>
        `).join('');
      }
    } catch (e) {
      console.warn('OtoXpert load error:', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
