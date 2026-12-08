/**
 * ryan_tco.js - TCO & Merchandise Module for Tim Ryan
 * Tunas Toyota Kiara Condong (#146)
 */

window.RyanTco = (function () {
  'use strict';

  function render() {
    const data = RyanApp.state.tcoData;
    if (!data || !data.records) return;

    renderKpis(data);
    renderTable(data.records);
  }

  function renderKpis(data) {
    const records = data.records || [];
    const total = records.length;
    const omset = records.reduce((sum, t) => sum + (t.price || 0), 0);
    const merchandise = records.filter(t => (t.type || '').toUpperCase() === 'MERCHANDISE').length;
    const tcoPart = records.filter(t => (t.type || '').toUpperCase() !== 'MERCHANDISE').length;

    const setT = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setT('tcoKpiTotalTx', `${total} Transaksi`);
    setT('tcoKpiOmset', RyanApp.formatRupiah(omset));
    setT('tcoKpiMerch', `${merchandise} Unit Item`);
    setT('tcoKpiPart', `${tcoPart} Unit Aksesoris`);
  }

  function renderTable(records) {
    const tbody = document.getElementById('tcoTableBody');
    if (!tbody) return;

    if (records.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px; color:#64748b;">Belum ada data TCO.</td></tr>`;
      return;
    }

    tbody.innerHTML = records.map((t, idx) => {
      return `
        <tr style="border-bottom:1px solid #f1f5f9; background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
          <td style="text-align:center; color:#94a3b8; font-weight:700; font-size:11px;">${idx + 1}</td>
          <td><span style="font-weight:700; color:#334155;">${RyanApp.escapeHtml(t.month_full || t.month || '-')} 2026</span></td>
          <td style="font-weight:800; color:#0f172a;">${RyanApp.escapeHtml(t.customer || '-')}</td>
          <td>
            <div style="font-weight:800; color:#0f172a;">${RyanApp.escapeHtml(t.part_name || '-')}</div>
            <div style="font-size:10.5px; color:#64748b;">${RyanApp.escapeHtml(t.type || '-')}</div>
          </td>
          <td>
            <span style="font-weight:700; color:#1e40af; background:#eff6ff; border:1px solid #bfdbfe; padding:2px 7px; border-radius:5px; font-size:11px;">
              ${RyanApp.escapeHtml(t.salesman || '-')}
            </span>
          </td>
          <td style="text-align:right; font-weight:800; color:#15803d;">${RyanApp.formatRupiah(t.price)}</td>
          <td style="text-align:center;">
            <span style="background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:2px 7px; border-radius:4px; font-weight:800; font-size:10px;">
              ${RyanApp.escapeHtml(t.lunas || 'LUNAS')}
            </span>
          </td>
        </tr>
      `;
    }).join('');
  }

  return { render };
})();
