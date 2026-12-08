/**
 * ryan_database.js - Customer CRM Database & Follow-Up for Tim Ryan
 * Tunas Toyota Kiara Condong (#146)
 */

window.RyanDatabase = (function () {
  'use strict';

  let currentPage = 1;
  let pageSize = 25;
  let isEventsInit = false;
  let searchQuery = '';

  function render() {
    const data = RyanApp.state.databaseData;
    if (!data || !data.records) return;

    renderKpis(data);
    renderTable();

    if (!isEventsInit) {
      initEvents();
      isEventsInit = true;
    }
  }

  function renderKpis(data) {
    const records = data.records || [];
    const total = records.length;
    const followed = records.filter(r => r.isFollowedUp).length;
    const pending = total - followed;
    const closing = records.filter(r => r.spk || (r.modelSPK && r.modelSPK !== '-')).length;

    const setT = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setT('dbKpiTotal', `${total} Nasabah`);
    setT('dbKpiFollowed', `${followed} (${((followed / total) * 100).toFixed(1)}%)`);
    setT('dbKpiPending', `${pending} Pending`);
    setT('dbKpiClosing', `${closing} Closing SPK`);
  }

  function getFilteredItems() {
    const data = RyanApp.state.databaseData;
    if (!data || !data.records) return [];

    let items = data.records;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      items = items.filter(r => {
        const hay = `${r.nama || ''} ${r.phone || ''} ${r.salesFU || ''} ${r.latestModel || ''} ${r.vin || ''}`.toLowerCase();
        return hay.includes(q);
      });
    }
    return items;
  }

  function renderTable() {
    const tbody = document.getElementById('databaseTableBody');
    const infoCount = document.getElementById('databaseTableCountInfo');
    const prevBtn = document.getElementById('dbPagePrev');
    const nextBtn = document.getElementById('dbPageNext');
    const pageNumEl = document.getElementById('dbPageCurrent');
    if (!tbody) return;

    const items = getFilteredItems();
    const total = items.length;
    const maxPage = Math.max(1, Math.ceil(total / pageSize));
    if (currentPage > maxPage) currentPage = maxPage;

    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, total);
    const pageItems = items.slice(startIdx, endIdx);

    if (infoCount) {
      infoCount.textContent = `Menampilkan ${startIdx + 1} – ${endIdx} dari ${total} data nasabah CRM Tim Ryan`;
    }

    if (pageNumEl) pageNumEl.textContent = `Halaman ${currentPage} / ${maxPage}`;
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= maxPage;

    if (pageItems.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px; color:#64748b;">Tidak ada data nasabah.</td></tr>`;
      return;
    }

    tbody.innerHTML = pageItems.map((r, idx) => {
      return `
        <tr style="border-bottom:1px solid #f1f5f9; background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
          <td style="text-align:center; color:#94a3b8; font-weight:700; font-size:11px;">${startIdx + idx + 1}</td>
          <td>
            <div style="font-weight:800; color:#0f172a; font-size:12px;">${RyanApp.escapeHtml(r.nama || '-')}</div>
            <div style="font-size:10.5px; color:#64748b;">${RyanApp.escapeHtml(r.phone || '-')}</div>
          </td>
          <td>
            <div style="font-weight:700; color:#0f172a; font-size:12px;">${RyanApp.escapeHtml(r.latestModel || '-')}</div>
            <div style="font-size:10.5px; color:#64748b;">${RyanApp.escapeHtml(r.clusterName || '-')}</div>
          </td>
          <td>
            <span style="font-weight:700; color:#1e40af; background:#eff6ff; border:1px solid #bfdbfe; padding:2px 7px; border-radius:5px; font-size:11px;">
              ${RyanApp.escapeHtml(r.salesFU || '-')}
            </span>
          </td>
          <td style="text-align:center;">
            <span style="background:#fef3c7; color:#b45309; padding:2px 6px; border-radius:4px; font-weight:700; font-size:10px;">
              ${RyanApp.escapeHtml(r.priority || 'Normal')}
            </span>
          </td>
          <td style="text-align:center;">
            ${r.isFollowedUp 
              ? '<span style="background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:2px 6px; border-radius:4px; font-weight:800; font-size:10px;"><i class="fa-solid fa-check"></i> Followed</span>'
              : '<span style="background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; padding:2px 6px; border-radius:4px; font-weight:800; font-size:10px;">Pending</span>'
            }
          </td>
          <td style="font-size:11px; color:#475569;">${RyanApp.escapeHtml(r.remarks || r.reasonFU || '-')}</td>
        </tr>
      `;
    }).join('');
  }

  function initEvents() {
    const search = document.getElementById('searchDatabase');
    const prevBtn = document.getElementById('dbPagePrev');
    const nextBtn = document.getElementById('dbPageNext');

    if (search) {
      search.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim();
        currentPage = 1;
        renderTable();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentPage > 1) { currentPage--; renderTable(); }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        currentPage++; renderTable();
      });
    }
  }

  return { render };
})();
