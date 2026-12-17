/**
 * spv_sbi.js — Modul SBI (Service Booking & Retention T-Care) Khusus Dashboard SPV
 * Otomatis memfilter data SBI berdasarkan window.FORCED_SPV (FERYANTO / ALVIN).
 */
(function () {
  'use strict';

  let sbiRecords = null;
  let sbiFiltered = [];
  let sbiPage = 1;
  const sbiPageSize = 25;

  function normSpv(s) {
    const u = String(s || '').toUpperCase().trim();
    if (u.includes('RYAN') || u.includes('FERYANTO')) return 'FERYANTO';
    if (u.includes('ALVIN')) return 'ALVIN';
    if (u.includes('RIVA')) return 'RIVA';
    return u;
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function loadSpvSbiData() {
    if (sbiRecords) return sbiRecords;
    const paths = ['/bengkel/data/sbi_data.json', '../bengkel/data/sbi_data.json', 'bengkel/data/sbi_data.json', 'data/sbi_data.json'];
    for (const p of paths) {
      try {
        const res = await fetch(p + '?v=' + Date.now());
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.records)) {
            const forced = (typeof window !== 'undefined' && window.FORCED_SPV) ? normSpv(window.FORCED_SPV) : '';
            sbiRecords = forced ? json.records.filter(r => normSpv(r.ss) === forced) : json.records;
            return sbiRecords;
          }
        }
      } catch (e) {}
    }
    sbiRecords = [];
    return sbiRecords;
  }

  function populateFilters() {
    if (!sbiRecords) return;
    const yearSel = document.getElementById('spv-sbi-filter-year');
    const salesSel = document.getElementById('spv-sbi-filter-sales');
    if (yearSel && yearSel.options.length <= 1) {
      const years = Array.from(new Set(sbiRecords.map(r => r.year).filter(Boolean))).sort((a, b) => b - a);
      years.forEach(y => {
        const opt = document.createElement('option');
        opt.value = y;
        opt.textContent = 'Tahun ' + y;
        yearSel.appendChild(opt);
      });
    }
    if (salesSel && salesSel.options.length <= 1) {
      const salesList = Array.from(new Set(sbiRecords.map(r => (r.sales_person || r.sales || '').trim()).filter(Boolean))).sort();
      salesList.forEach(s => {
        const opt = document.createElement('option');
        opt.value = s;
        opt.textContent = s;
        salesSel.appendChild(opt);
      });
    }
  }

  function applyFilters() {
    if (!sbiRecords) return;
    const yr = document.getElementById('spv-sbi-filter-year')?.value || 'all';
    const fu = document.getElementById('spv-sbi-filter-fu')?.value || 'all';
    const sl = document.getElementById('spv-sbi-filter-sales')?.value || 'all';
    const q = (document.getElementById('spv-sbi-search')?.value || '').trim().toLowerCase();

    sbiFiltered = sbiRecords.filter(r => {
      if (yr !== 'all' && String(r.year) !== yr) return false;
      const ket = String(r.ket_fu || '').toUpperCase();
      if (fu === 'SUDAH' && !ket.includes('SUDAH')) return false;
      if (fu === 'BELUM' && ket.includes('SUDAH')) return false;
      const sp = (r.sales_person || r.sales || '').trim();
      if (sl !== 'all' && sp !== sl) return false;
      if (q) {
        const hay = `${r.nama || ''} ${r.nama_cust || ''} ${r.model || ''} ${sp} ${r.vin || ''} ${r.plat_no || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    renderKpis();
    renderTable();
  }

  function renderKpis() {
    const total = sbiFiltered.length;
    const sudahFu = sbiFiltered.filter(r => String(r.ket_fu || '').toUpperCase().includes('SUDAH')).length;
    const belumFu = total - sudahFu;
    const datang = sbiFiltered.filter(r => String(r.potency_sales || '').toUpperCase().includes('DATANG')).length;

    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('spv-sbi-kpi-total', total.toLocaleString('id-ID') + ' Unit');
    set('spv-sbi-kpi-sudah', sudahFu.toLocaleString('id-ID') + ' (' + (total ? ((sudahFu / total) * 100).toFixed(1) : '0.0') + '%)');
    set('spv-sbi-kpi-belum', belumFu.toLocaleString('id-ID') + ' Unit');
    set('spv-sbi-kpi-datang', datang.toLocaleString('id-ID') + ' Unit');
  }

  function renderTable() {
    const tbody = document.getElementById('spv-sbi-tbody');
    const info = document.getElementById('spv-sbi-page-info');
    if (!tbody) return;

    const total = sbiFiltered.length;
    const totalPages = Math.max(1, Math.ceil(total / sbiPageSize));
    if (sbiPage > totalPages) sbiPage = totalPages;
    const start = (sbiPage - 1) * sbiPageSize;
    const slice = sbiFiltered.slice(start, start + sbiPageSize);

    if (slice.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:30px; color:#64748b;">Tidak ada data SBI yang sesuai filter.</td></tr>';
    } else {
      tbody.innerHTML = slice.map((r, i) => {
        const isSudah = String(r.ket_fu || '').toUpperCase().includes('SUDAH');
        const badgeFu = isSudah
          ? '<span style="background:#dcfce7;color:#15803d;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:700;">SUDAH FU</span>'
          : '<span style="background:#fee2e2;color:#dc2626;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:700;">BELUM FU</span>';
        const cust = r.nama || r.nama_cust || '-';
        const sp = r.sales_person || r.sales || '-';
        const wa = r.no_wa ? `<a href="https://wa.me/${esc(r.no_wa)}" target="_blank" style="color:#059669;font-weight:700;text-decoration:none;"><i class="fa-brands fa-whatsapp"></i> ${esc(r.no_wa)}</a>` : '-';
        return `
          <tr>
            <td style="text-align:center; color:#64748b; font-weight:700;">${start + i + 1}</td>
            <td><div style="font-weight:700;color:#0f172a;">${esc(cust)}</div><div style="font-size:10.5px;color:#64748b;">${esc(r.vin || '-')}</div></td>
            <td><div style="font-weight:700;color:#1e293b;">${esc(r.model || '-')}</div><div style="font-size:10.5px;color:#64748b;">${esc(r.month || '')} ${esc(r.year || '')}</div></td>
            <td>${esc(sp)}</td>
            <td>${wa}</td>
            <td style="text-align:center;">${badgeFu}</td>
            <td style="font-size:11.5px;color:#334155;">${esc(r.potency_sales || '-')}</td>
            <td style="font-size:11.5px;color:#475569;">${esc(r.notes_fu || r.penggalian_mrs || '-')}</td>
          </tr>
        `;
      }).join('');
    }

    if (info) {
      const from = total === 0 ? 0 : start + 1;
      const to = Math.min(start + sbiPageSize, total);
      info.textContent = `Menampilkan ${from} - ${to} dari ${total.toLocaleString('id-ID')} data SBI`;
    }
    const prevBtn = document.getElementById('spv-sbi-prev');
    const nextBtn = document.getElementById('spv-sbi-next');
    if (prevBtn) prevBtn.disabled = sbiPage <= 1;
    if (nextBtn) nextBtn.disabled = sbiPage >= totalPages;
  }

  window.initSpvSbiTab = async function () {
    await loadSpvSbiData();
    populateFilters();
    ['spv-sbi-filter-year', 'spv-sbi-filter-fu', 'spv-sbi-filter-sales'].forEach(id => {
      const el = document.getElementById(id);
      if (el && !el._hasSbiListener) {
        el._hasSbiListener = true;
        el.addEventListener('change', () => { sbiPage = 1; applyFilters(); });
      }
    });
    const searchEl = document.getElementById('spv-sbi-search');
    if (searchEl && !searchEl._hasSbiListener) {
      searchEl._hasSbiListener = true;
      searchEl.addEventListener('input', () => { sbiPage = 1; applyFilters(); });
    }
    const prevBtn = document.getElementById('spv-sbi-prev');
    const nextBtn = document.getElementById('spv-sbi-next');
    if (prevBtn && !prevBtn._hasSbiListener) {
      prevBtn._hasSbiListener = true;
      prevBtn.addEventListener('click', () => { if (sbiPage > 1) { sbiPage--; renderTable(); } });
    }
    if (nextBtn && !nextBtn._hasSbiListener) {
      nextBtn._hasSbiListener = true;
      nextBtn.addEventListener('click', () => { sbiPage++; renderTable(); });
    }
    applyFilters();
  };
})();
