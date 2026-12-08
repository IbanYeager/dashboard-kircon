/**
 * SPK OUTSTANDING DASHBOARD MODULE
 * Dealer Tunas Toyota Kiaracondong #146
 * Source: Active New Vehicle Sales Orders 24-11-2026 14-24-10.xlsx & Master Spreadsheet (OUTS SPK)
 */

(function () {
  'use strict';

  let rawData = null;
  let records = [];
  let filteredRecords = [];
  let currentPage = 1;
  let pageSize = 25;
  let sortField = 'trans_date';
  let sortDirection = 'desc';

  // Filters State
  const filters = {
    search: '',
    statusSpk: 'all',
    statusDo: 'all',
    supervisor: 'all',
    paymentMethod: 'all',
    modelGroup: 'all',
    aging: 'all',
    month: 'all',
    quarter: 'all'
  };

  function getSpkMonthKey(dateStr) {
    if (!dateStr) return '';
    const s = String(dateStr).trim();
    const mNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    // YYYY-MM-DD
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) {
      const idx = parseInt(iso[2], 10) - 1;
      return mNames[idx] || '';
    }
    // DD/MM/YYYY or DD-MM-YYYY
    const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmy) {
      const idx = parseInt(dmy[2], 10) - 1;
      return mNames[idx] || '';
    }
    return '';
  }

  async function loadData() {
    if (rawData) return rawData;
    try {
      const resp = await fetch('data/spk_outstanding.json?v=' + Date.now());
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      rawData = await resp.json();
      records = rawData.records || [];
      return rawData;
    } catch (err) {
      console.error('Failed to load SPK outstanding data:', err);
      return null;
    }
  }

  function applyFilters() {
    filteredRecords = records.filter(r => {
      // Search
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const match =
          (r.spk_no && r.spk_no.toLowerCase().includes(q)) ||
          (r.customer && r.customer.toLowerCase().includes(q)) ||
          (r.sales_person && r.sales_person.toLowerCase().includes(q)) ||
          (r.model_name && r.model_name.toLowerCase().includes(q)) ||
          (r.financing_company && r.financing_company.toLowerCase().includes(q)) ||
          (r.color_name && r.color_name.toLowerCase().includes(q));
        if (!match) return false;
      }

      // Status SPK
      if (filters.statusSpk !== 'all' && r.status_spk !== filters.statusSpk) {
        return false;
      }

      // Status DO
      if (filters.statusDo !== 'all') {
        if (filters.statusDo === 'DO' && r.status_do !== 'DO') return false;
        if (filters.statusDo === 'BELUM DO' && r.status_do !== 'BELUM DO' && r.status_do !== '-') return false;
        if (filters.statusDo === 'DES' && r.status_do !== 'DES') return false;
        if (filters.statusDo === 'BATAL' && r.status_do !== 'BATAL') return false;
      }

      // Supervisor
      if (filters.supervisor !== 'all' && r.supervisor !== filters.supervisor) {
        return false;
      }

      // Payment Method
      if (filters.paymentMethod !== 'all' && r.payment_method !== filters.paymentMethod) {
        return false;
      }

      // Model Group
      if (filters.modelGroup !== 'all' && r.model_group !== filters.modelGroup) {
        return false;
      }

      // Aging
      if (filters.aging !== 'all') {
        const days = r.aging_days || 0;
        if (filters.aging === '0-7' && days > 7) return false;
        if (filters.aging === '8-14' && (days < 8 || days > 14)) return false;
        if (filters.aging === '15-30' && (days < 15 || days > 30)) return false;
        if (filters.aging === '>30' && days <= 30) return false;
      }

      // Global Month / Quarter
      if (filters.month && filters.month !== 'all') {
        const mk = getSpkMonthKey(r.trans_date);
        if (mk && mk !== filters.month) return false;
      } else if (filters.quarter && filters.quarter !== 'all') {
        const qMap = { '1': ['Jan', 'Feb', 'Mar'], '2': ['Apr', 'May', 'Jun'], '3': ['Jul', 'Aug', 'Sep'], '4': ['Oct', 'Nov', 'Dec'] };
        const mk = getSpkMonthKey(r.trans_date);
        if (mk && qMap[filters.quarter] && !qMap[filters.quarter].includes(mk)) return false;
      }

      return true;
    });

    // Sorting
    filteredRecords.sort((a, b) => {
      let valA = a[sortField] || '';
      let valB = b[sortField] || '';

      if (sortField === 'aging_days') {
        valA = a.aging_days || 0;
        valB = b.aging_days || 0;
      } else if (typeof valA === 'string') {
        valA = valA.toLowerCase();
        valB = valB.toLowerCase();
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    currentPage = 1;
    renderKPIs();
    renderAnalytics();
    renderTable();
    renderPagination();
  }

  function renderKPIs() {
    const total = filteredRecords.length;
    const valid = filteredRecords.filter(r => r.status_spk === 'VALID').length;
    const batal = filteredRecords.filter(r => r.status_spk === 'BATAL').length;
    const doCount = filteredRecords.filter(r => r.status_do === 'DO').length;
    const leasing = filteredRecords.filter(r => r.payment_method === 'LEASING').length;
    const tunai = filteredRecords.filter(r => r.payment_method === 'TUNAI').length;

    const elTotal = document.getElementById('spk-kpi-total');
    const elValid = document.getElementById('spk-kpi-valid');
    const elValidPct = document.getElementById('spk-kpi-valid-pct');
    const elDo = document.getElementById('spk-kpi-do');
    const elLeasing = document.getElementById('spk-kpi-leasing');
    const elBatal = document.getElementById('spk-kpi-batal');

    if (elTotal) elTotal.textContent = total.toLocaleString('id-ID');
    if (elValid) elValid.textContent = valid.toLocaleString('id-ID');
    if (elValidPct) elValidPct.textContent = total > 0 ? ((valid / total) * 100).toFixed(1) + '%' : '0%';
    if (elDo) elDo.textContent = doCount.toLocaleString('id-ID');
    if (elLeasing) elLeasing.textContent = `${leasing} (${total > 0 ? ((leasing / total) * 100).toFixed(0) : 0}%) | Tunai: ${tunai}`;
    if (elBatal) elBatal.textContent = `${batal} (${total > 0 ? ((batal / total) * 100).toFixed(1) : 0}%)`;
  }

  function renderTable() {
    const tbody = document.getElementById('spk-table-tbody');
    if (!tbody) return;

    if (filteredRecords.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="12" style="text-align: center; padding: 40px; color: #64748b; font-size: 14px;">
            <i class="fa-solid fa-folder-open" style="font-size: 32px; color: #cbd5e1; margin-bottom: 10px; display: block;"></i>
            Tidak ada data SPK yang sesuai dengan filter yang dipilih.
          </td>
        </tr>
      `;
      return;
    }

    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = pageSize === 'all' ? filteredRecords.length : Math.min(startIdx + pageSize, filteredRecords.length);
    const pageRecords = pageSize === 'all' ? filteredRecords : filteredRecords.slice(startIdx, endIdx);

    let html = '';
    pageRecords.forEach((r, idx) => {
      const rowNum = startIdx + idx + 1;

      // Status SPK Badge
      let spkBadge = '';
      if (r.status_spk === 'VALID') {
        spkBadge = '<span style="background: #dcfce7; color: #15803d; border: 1px solid #86efac; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 11px;">VALID</span>';
      } else if (r.status_spk === 'BATAL') {
        spkBadge = '<span style="background: #ffe4e6; color: #be123c; border: 1px solid #fecdd3; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 11px;">BATAL</span>';
      } else {
        spkBadge = `<span style="background: #f1f5f9; color: #475569; padding: 3px 8px; border-radius: 6px; font-size: 11px;">${r.status_spk}</span>`;
      }

      // Status DO Badge
      let doBadge = '';
      if (r.status_do === 'DO') {
        doBadge = '<span style="background: #dbeafe; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 11px;"><i class="fa-solid fa-truck"></i> DO</span>';
      } else if (r.status_do === 'DES') {
        doBadge = '<span style="background: #ede9fe; color: #6d28d9; border: 1px solid #ddd6fe; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 11px;">DES</span>';
      } else if (r.status_do === 'BATAL') {
        doBadge = '<span style="background: #fef2f2; color: #991b1b; padding: 3px 8px; border-radius: 6px; font-size: 11px;">BATAL</span>';
      } else {
        doBadge = '<span style="background: #f8fafc; color: #94a3b8; border: 1px dashed #cbd5e1; padding: 3px 8px; border-radius: 6px; font-size: 11px;">Belum DO</span>';
      }

      // Aging Badge
      let agingColor = '#15803d';
      let agingBg = '#dcfce7';
      if (r.aging_days > 30) {
        agingColor = '#b91c1c';
        agingBg = '#fee2e2';
      } else if (r.aging_days > 14) {
        agingColor = '#c2410c';
        agingBg = '#ffedd5';
      } else if (r.aging_days > 7) {
        agingColor = '#1d4ed8';
        agingBg = '#dbeafe';
      }
      const agingBadge = `<span style="background: ${agingBg}; color: ${agingColor}; font-weight: 700; padding: 2px 7px; border-radius: 6px; font-size: 11px; display: inline-block;">${r.aging_days} Hari</span>`;

      // Payment Badge
      const payBadge = r.payment_method === 'LEASING'
        ? '<span style="background: #e0e7ff; color: #3730a3; padding: 3px 7px; border-radius: 6px; font-weight: 700; font-size: 11px;">LEASING</span>'
        : '<span style="background: #ccfbf1; color: #0f766e; padding: 3px 7px; border-radius: 6px; font-weight: 700; font-size: 11px;">TUNAI</span>';

      html += `
        <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
          <td style="padding: 11px 12px; font-size: 12px; color: #64748b; text-align: center;">${rowNum}</td>
          <td style="padding: 11px 12px; font-size: 12px; font-weight: 700; color: #1e293b; font-family: monospace;">
            <a href="javascript:void(0)" onclick="window.showSpkDetailModal('${r.spk_no}')" style="color: #2563eb; text-decoration: none;" title="Klik untuk lihat detail lengkap">${r.spk_no}</a>
          </td>
          <td style="padding: 11px 12px; font-size: 12px; color: #334155; white-space: nowrap;">${r.trans_date_display || '-'}</td>
          <td style="padding: 11px 12px; font-size: 12px; text-align: center;">${agingBadge}</td>
          <td style="padding: 11px 12px; font-size: 12px; font-weight: 600; color: #0f172a;">${r.customer || '-'}</td>
          <td style="padding: 11px 12px; font-size: 12px; color: #1e293b;">
            <div style="font-weight: 600;">${r.model_group}</div>
            <div style="font-size: 11px; color: #64748b; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${r.model_name}">${r.model_name}</div>
          </td>
          <td style="padding: 11px 12px; font-size: 11px; color: #475569;">${r.color_name || r.color_code || '-'}</td>
          <td style="padding: 11px 12px; font-size: 12px; font-weight: 600; color: #334155;">${r.sales_person || '-'}</td>
          <td style="padding: 11px 12px; font-size: 12px; color: #475569;">${r.supervisor || '-'}</td>
          <td style="padding: 11px 12px; font-size: 11px; white-space: nowrap;">
            <div>${payBadge}</div>
            <div style="font-size: 10px; color: #64748b; margin-top: 2px; max-width: 140px; overflow: hidden; text-overflow: ellipsis;" title="${r.financing_company}">${r.financing_company !== '-' ? r.financing_company : ''}</div>
          </td>
          <td style="padding: 11px 12px; text-align: center;">${doBadge}</td>
          <td style="padding: 11px 12px; text-align: center;">${spkBadge}</td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
  }

  function renderPagination() {
    const elInfo = document.getElementById('spk-pagination-info');
    const elPages = document.getElementById('spk-pagination-pages');
    const elPrev = document.getElementById('spk-btn-prev');
    const elNext = document.getElementById('spk-btn-next');

    const total = filteredRecords.length;
    if (total === 0) {
      if (elInfo) elInfo.textContent = 'Menampilkan 0 data SPK';
      if (elPages) elPages.innerHTML = '';
      if (elPrev) elPrev.disabled = true;
      if (elNext) elNext.disabled = true;
      return;
    }

    const totalPages = pageSize === 'all' ? 1 : Math.ceil(total / pageSize);
    const startIdx = pageSize === 'all' ? 1 : (currentPage - 1) * pageSize + 1;
    const endIdx = pageSize === 'all' ? total : Math.min(currentPage * pageSize, total);

    if (elInfo) {
      elInfo.textContent = `Menampilkan ${startIdx} - ${endIdx} dari ${total} data SPK`;
    }

    if (elPrev) elPrev.disabled = currentPage <= 1;
    if (elNext) elNext.disabled = currentPage >= totalPages;

    if (elPages) {
      let pageHtml = '';
      for (let p = 1; p <= totalPages; p++) {
        if (p === 1 || p === totalPages || (p >= currentPage - 2 && p <= currentPage + 2)) {
          const isActive = p === currentPage;
          pageHtml += `
            <button type="button" class="spk-page-btn ${isActive ? 'active' : ''}" onclick="window.spkGoToPage(${p})"
              style="padding: 5px 11px; border: 1px solid ${isActive ? '#2563eb' : '#cbd5e1'}; background: ${isActive ? '#2563eb' : '#ffffff'}; color: ${isActive ? '#ffffff' : '#334155'}; border-radius: 6px; font-size: 12px; font-weight: ${isActive ? '700' : '500'}; cursor: pointer; transition: all 0.15s;">
              ${p}
            </button>
          `;
        } else if (p === currentPage - 3 || p === currentPage + 3) {
          pageHtml += '<span style="color: #94a3b8; padding: 0 4px;">...</span>';
        }
      }
      elPages.innerHTML = pageHtml;
    }
  }

  function renderAnalytics() {
    if (!rawData) return;

    const activeSpvFilter = (filters && filters.spv && filters.spv !== 'all') ? filters.spv.toUpperCase() : 'all';

    // Supervisor Cards (hanya tampilkan SPV terpilih jika filter SPV aktif)
    const elSpvGrid = document.getElementById('spk-spv-analytics-grid');
    const elSpvBadge = document.getElementById('spk-spv-count-badge');
    if (elSpvGrid) {
      let spvHtml = '';
      const allSpvs = [
        { name: 'ALVIN', label: 'Tim Alvin', color: '#2563eb', bg: '#eff6ff' },
        { name: 'FERYANTO', label: 'Tim Feryanto', color: '#16a34a', bg: '#f0fdf4' },
        { name: 'MUHAMMAD CAISARIVA', label: 'Tim Riva', color: '#d97706', bg: '#fffbeb' }
      ];

      const visibleSpvs = activeSpvFilter === 'all'
        ? allSpvs
        : allSpvs.filter(s => s.name === activeSpvFilter || s.name.includes(activeSpvFilter) || (activeSpvFilter === 'RIVA' && s.name.includes('CAISARIVA')));

      if (elSpvBadge) {
        elSpvBadge.textContent = visibleSpvs.length === 1
          ? `1 Tim Supervisor (${visibleSpvs[0].label})`
          : `${visibleSpvs.length} Tim Supervisor`;
      }

      visibleSpvs.forEach(s => {
        const spvRecs = filteredRecords.filter(r => {
          const spvU = (r.supervisor || '').toUpperCase();
          return spvU === s.name || spvU.includes(s.name) || (s.name.includes('CAISARIVA') && spvU.includes('RIVA'));
        });
        const d = {
          total: spvRecs.length,
          valid: spvRecs.filter(r => r.status_spk === 'VALID').length,
          batal: spvRecs.filter(r => r.status_spk === 'BATAL').length,
          do: spvRecs.filter(r => r.status_do === 'DO').length,
          leasing: spvRecs.filter(r => r.payment_method === 'LEASING').length,
          tunai: spvRecs.filter(r => r.payment_method === 'TUNAI').length
        };
        const validPct = d.total > 0 ? ((d.valid / d.total) * 100).toFixed(0) : 0;
        const doPct = d.total > 0 ? ((d.do / d.total) * 100).toFixed(0) : 0;

        spvHtml += `
          <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); position: relative; overflow: hidden;">
            <div style="position: absolute; top: 0; left: 0; width: 4px; height: 100%; background: ${s.color};"></div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
              <div style="font-weight: 800; font-size: 14px; color: #1e293b;">${s.label}</div>
              <span style="background: ${s.bg}; color: ${s.color}; font-weight: 800; padding: 3px 8px; border-radius: 6px; font-size: 12px;">${d.total} SPK</span>
            </div>
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; text-align: center; margin-bottom: 12px;">
              <div style="background: #f8fafc; padding: 8px 4px; border-radius: 8px; border: 1px solid #f1f5f9;">
                <div style="font-size: 16px; font-weight: 800; color: #15803d;">${d.valid}</div>
                <div style="font-size: 10px; color: #64748b; font-weight: 600;">Valid (${validPct}%)</div>
              </div>
              <div style="background: #f8fafc; padding: 8px 4px; border-radius: 8px; border: 1px solid #f1f5f9;">
                <div style="font-size: 16px; font-weight: 800; color: #1d4ed8;">${d.do}</div>
                <div style="font-size: 10px; color: #64748b; font-weight: 600;">Sudah DO (${doPct}%)</div>
              </div>
              <div style="background: #f8fafc; padding: 8px 4px; border-radius: 8px; border: 1px solid #f1f5f9;">
                <div style="font-size: 16px; font-weight: 800; color: #b91c1c;">${d.batal}</div>
                <div style="font-size: 10px; color: #64748b; font-weight: 600;">Batal</div>
              </div>
            </div>
            <div style="font-size: 11px; color: #64748b; display: flex; justify-content: space-between; border-top: 1px dashed #e2e8f0; padding-top: 8px;">
              <span><i class="fa-solid fa-credit-card" style="color: #6366f1;"></i> Leasing: <strong>${d.leasing}</strong></span>
              <span><i class="fa-solid fa-money-bill-wave" style="color: #0d9488;"></i> Tunai: <strong>${d.tunai}</strong></span>
            </div>
          </div>
        `;

        // Jika hanya 1 SPV yang tampil, tambahkan rincian SPK per Wiraniaga di tim tersebut agar seimbang & bebas white space
        if (visibleSpvs.length === 1 && spvRecs.length > 0) {
          const salesMap = {};
          spvRecs.forEach(r => {
            const sp = (r.sales_person || 'Lainnya').trim();
            if (!salesMap[sp]) salesMap[sp] = { total: 0, valid: 0, doCount: 0, batal: 0 };
            salesMap[sp].total++;
            if (r.status_spk === 'VALID') salesMap[sp].valid++;
            if (r.status_do === 'DO') salesMap[sp].doCount++;
            if (r.status_spk === 'BATAL') salesMap[sp].batal++;
          });
          const topSales = Object.entries(salesMap).sort((a, b) => b[1].total - a[1].total);
          spvHtml += `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px;">
              <div style="font-size: 11.5px; font-weight: 800; color: #334155; margin-bottom: 8px; display: flex; justify-content: space-between;">
                <span><i class="fa-solid fa-user-tie" style="color: ${s.color}; margin-right: 5px;"></i>Rincian SPK Wiraniaga (${s.label})</span>
                <span style="color: #64748b; font-weight: 600;">${topSales.length} Sales</span>
              </div>
              <div style="display: flex; flex-direction: column; gap: 6px; max-height: 220px; overflow-y: auto;">
                ${topSales.map(([spName, st]) => `
                  <div style="display: flex; justify-content: space-between; align-items: center; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 7px; padding: 6px 10px; font-size: 11px;">
                    <span style="font-weight: 700; color: #0f172a;">${spName}</span>
                    <span style="color: #475569;"><strong>${st.total}</strong> SPK &bull; <span style="color:#15803d;">${st.valid} Valid</span> &bull; <span style="color:#1d4ed8;">${st.doCount} DO</span> &bull; <span style="color:#b91c1c;">${st.batal} Batal</span></span>
                  </div>
                `).join('')}
              </div>
            </div>
          `;
        }
      });
      elSpvGrid.innerHTML = spvHtml;
    }

    // Model Distribution Bars (dihitung dinamis dari filteredRecords agar sesuai filter SPV/periode)
    const elModelBars = document.getElementById('spk-model-bars-container');
    if (elModelBars) {
      const modelCounts = {};
      filteredRecords.forEach(r => {
        const m = r.model_group || 'LAINNYA';
        modelCounts[m] = (modelCounts[m] || 0) + 1;
      });
      const sortedModels = Object.entries(modelCounts).sort((a, b) => b[1] - a[1]);
      const maxCount = sortedModels[0] ? sortedModels[0][1] : 1;
      const totalRec = filteredRecords.length || 1;
      let modelHtml = '';

      sortedModels.forEach(([model, count]) => {
        const pct = ((count / maxCount) * 100).toFixed(0);
        const totalPct = ((count / totalRec) * 100).toFixed(1);
        modelHtml += `
          <div style="margin-bottom: 10px; cursor: pointer;" onclick="window.filterBySpkModel('${model}')" title="Klik untuk filter model ${model}">
            <div style="display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px;">
              <span style="font-weight: 700; color: #1e293b;">${model}</span>
              <span style="color: #64748b; font-size: 11px;"><strong>${count}</strong> Unit (${totalPct}%)</span>
            </div>
            <div style="height: 8px; background: #f1f5f9; border-radius: 999px; overflow: hidden;">
              <div style="height: 100%; width: ${pct}%; background: linear-gradient(90deg, #2563eb, #38bdf8); border-radius: 999px;"></div>
            </div>
          </div>
        `;
      });
      elModelBars.innerHTML = modelHtml || '<div style="text-align:center;color:#94a3b8;padding:24px;font-size:12px;">Tidak ada data model SPK pada filter ini.</div>';
    }
  }

  function exportFilteredCSV() {
    if (filteredRecords.length === 0) {
      alert('Tidak ada data SPK untuk diexport!');
      return;
    }

    const headers = [
      'No', 'No SPK', 'Tanggal SPK', 'Aging (Hari)', 'Status SPK', 'Status DO',
      'Nama Konsumen', 'Model Group', 'Deskripsi Model Kendaraan', 'Kode Warna',
      'Warna', 'Sales Person', 'Supervisor', 'Cara Bayar', 'Financing Company',
      'Stock Number', 'Branch', 'Created By', 'Created On'
    ];

    const rows = filteredRecords.map((r, i) => [
      i + 1,
      r.spk_no,
      r.trans_date_display,
      r.aging_days,
      r.status_spk,
      r.status_do,
      `"${(r.customer || '').replace(/"/g, '""')}"`,
      r.model_group,
      `"${(r.model_name || '').replace(/"/g, '""')}"`,
      r.color_code,
      `"${(r.color_name || '').replace(/"/g, '""')}"`,
      `"${(r.sales_person || '').replace(/"/g, '""')}"`,
      `"${(r.supervisor || '').replace(/"/g, '""')}"`,
      r.payment_method,
      `"${(r.financing_company || '').replace(/"/g, '""')}"`,
      r.stock_number,
      r.branch,
      r.created_by,
      r.created_on
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SPK_Outstanding_Kiaracondong_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Window Exports for UI bindings
  window.spkGoToPage = function (p) {
    currentPage = p;
    renderTable();
    renderPagination();
    const tableEl = document.getElementById('spk-outstanding-table-card');
    if (tableEl) tableEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  window.spkSortBy = function (field) {
    if (sortField === field) {
      sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      sortField = field;
      sortDirection = 'asc';
    }
    applyFilters();
  };

  window.filterBySpkModel = function (model) {
    const el = document.getElementById('spk-filter-model');
    if (el) {
      el.value = model;
      filters.modelGroup = model;
      applyFilters();
    }
  };

  window.showSpkDetailModal = function (spkNo) {
    const r = records.find(item => item.spk_no === spkNo);
    if (!r) return;

    let modal = document.getElementById('spk-detail-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'spk-detail-modal';
      modal.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px);
        display: flex; align-items: center; justify-content: center; z-index: 99999;
      `;
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div style="background: #ffffff; border-radius: 16px; width: 90%; max-width: 680px; max-height: 90vh; overflow-y: auto; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25); animation: spkModalFadeIn 0.2s ease;">
        <div style="padding: 20px 24px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; background: #f8fafc; border-radius: 16px 16px 0 0;">
          <div>
            <div style="font-size: 11px; text-transform: uppercase; font-weight: 800; color: #2563eb; letter-spacing: 0.5px;">Detail SPK Outstanding</div>
            <h3 style="margin: 2px 0 0; font-size: 18px; font-weight: 800; color: #0f172a;">${r.spk_no}</h3>
          </div>
          <button type="button" onclick="document.getElementById('spk-detail-modal').style.display='none'" style="background: none; border: none; font-size: 24px; color: #64748b; cursor: pointer; line-height: 1;">&times;</button>
        </div>
        <div style="padding: 24px;">
          <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-bottom: 20px;">
            <div style="background: #f8fafc; padding: 12px; border-radius: 10px; border: 1px solid #e2e8f0;">
              <div style="font-size: 11px; color: #64748b; font-weight: 600;">Status SPK</div>
              <div style="font-size: 15px; font-weight: 800; color: ${r.status_spk === 'VALID' ? '#15803d' : '#b91c1c'};">${r.status_spk}</div>
            </div>
            <div style="background: #f8fafc; padding: 12px; border-radius: 10px; border: 1px solid #e2e8f0;">
              <div style="font-size: 11px; color: #64748b; font-weight: 600;">Status Delivery (DO)</div>
              <div style="font-size: 15px; font-weight: 800; color: ${r.status_do === 'DO' ? '#1d4ed8' : '#334155'};">${r.status_do}</div>
            </div>
          </div>

          <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <tbody>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b; width: 38%;">Nama Konsumen</td><td style="padding: 8px 0; font-weight: 700; color: #0f172a;">${r.customer}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Tanggal SPK</td><td style="padding: 8px 0; font-weight: 600; color: #1e293b;">${r.trans_date_display} (${r.aging_days} hari lalu)</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Model Kendaraan</td><td style="padding: 8px 0; font-weight: 700; color: #1e293b;">${r.model_name}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Kode Model TAM</td><td style="padding: 8px 0; font-family: monospace; color: #475569;">${r.product_code || '-'}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Warna Eksterior</td><td style="padding: 8px 0; font-weight: 600; color: #334155;">${r.color_name} (Kode: ${r.color_code})</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Wiraniaga / Sales</td><td style="padding: 8px 0; font-weight: 700; color: #2563eb;">${r.sales_person}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Supervisor (SPV)</td><td style="padding: 8px 0; font-weight: 700; color: #1e293b;">${r.supervisor}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Cara Pembayaran</td><td style="padding: 8px 0; font-weight: 700;">${r.payment_method}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Leasing Partner</td><td style="padding: 8px 0; font-weight: 600; color: #475569;">${r.financing_company}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Branch / Cabang</td><td style="padding: 8px 0; color: #475569;">#${r.branch} - Tunas Toyota Kiaracondong</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Admin Penginput</td><td style="padding: 8px 0; color: #475569;">${r.created_by} (${r.created_on})</td></tr>
            </tbody>
          </table>
        </div>
        <div style="padding: 16px 24px; background: #f8fafc; border-top: 1px solid #e2e8f0; display: flex; justify-content: flex-end; gap: 10px; border-radius: 0 0 16px 16px;">
          <a href="https://docs.google.com/spreadsheets/d/1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4/edit#gid=1074199275" target="_blank" rel="noopener noreferrer" style="padding: 8px 16px; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; color: #1e293b; text-decoration: none; font-size: 12px; font-weight: 600;">
            <i class="fa-solid fa-arrow-up-right-from-square"></i> Buka di Spreadsheet
          </a>
          <button type="button" onclick="document.getElementById('spk-detail-modal').style.display='none'" style="padding: 8px 18px; background: #2563eb; color: #ffffff; border: none; border-radius: 8px; font-size: 12px; font-weight: 700; cursor: pointer;">
            Tutup
          </button>
        </div>
      </div>
    `;

    modal.style.display = 'flex';
  };

  window.initSpkOutstandingTab = async function () {
    const data = await loadData();
    if (!data) return;

    // Hook listeners
    const elSearch = document.getElementById('spk-filter-search');
    if (elSearch && !elSearch._hasSpkListener) {
      elSearch._hasSpkListener = true;
      elSearch.addEventListener('input', (e) => {
        filters.search = e.target.value.trim();
        applyFilters();
      });
    }

    const bindSelect = (id, prop) => {
      const el = document.getElementById(id);
      if (el && !el._hasSpkListener) {
        el._hasSpkListener = true;
        el.addEventListener('change', (e) => {
          filters[prop] = e.target.value;
          applyFilters();
        });
      }
    };

    bindSelect('spk-filter-status-spk', 'statusSpk');
    bindSelect('spk-filter-status-do', 'statusDo');
    bindSelect('spk-filter-supervisor', 'supervisor');
    bindSelect('spk-filter-payment', 'paymentMethod');
    bindSelect('spk-filter-model', 'modelGroup');
    bindSelect('spk-filter-aging', 'aging');

    const elPageSize = document.getElementById('spk-page-size');
    if (elPageSize && !elPageSize._hasSpkListener) {
      elPageSize._hasSpkListener = true;
      elPageSize.addEventListener('change', (e) => {
        pageSize = e.target.value === 'all' ? 'all' : parseInt(e.target.value, 10);
        currentPage = 1;
        renderTable();
        renderPagination();
      });
    }

    const elPrev = document.getElementById('spk-btn-prev');
    if (elPrev && !elPrev._hasSpkListener) {
      elPrev._hasSpkListener = true;
      elPrev.addEventListener('click', () => {
        if (currentPage > 1) {
          currentPage--;
          renderTable();
          renderPagination();
        }
      });
    }

    const elNext = document.getElementById('spk-btn-next');
    if (elNext && !elNext._hasSpkListener) {
      elNext._hasSpkListener = true;
      elNext.addEventListener('click', () => {
        const total = filteredRecords.length;
        const totalPages = pageSize === 'all' ? 1 : Math.ceil(total / pageSize);
        if (currentPage < totalPages) {
          currentPage++;
          renderTable();
          renderPagination();
        }
      });
    }

    const elBtnReset = document.getElementById('spk-btn-reset-filters');
    if (elBtnReset && !elBtnReset._hasSpkListener) {
      elBtnReset._hasSpkListener = true;
      elBtnReset.addEventListener('click', () => {
        filters.search = '';
        filters.statusSpk = 'all';
        filters.statusDo = 'all';
        filters.supervisor = 'all';
        filters.paymentMethod = 'all';
        filters.modelGroup = 'all';
        filters.aging = 'all';

        if (elSearch) elSearch.value = '';
        ['spk-filter-status-spk', 'spk-filter-status-do', 'spk-filter-supervisor', 'spk-filter-payment', 'spk-filter-model', 'spk-filter-aging'].forEach(id => {
          const sel = document.getElementById(id);
          if (sel) sel.value = 'all';
        });

        applyFilters();
      });
    }

    const elBtnExport = document.getElementById('spk-btn-export-csv');
    if (elBtnExport && !elBtnExport._hasSpkListener) {
      elBtnExport._hasSpkListener = true;
      elBtnExport.addEventListener('click', exportFilteredCSV);
    }

    renderAnalytics();
    applyFilters();
  };

  function syncGlobalFiltersToSpk() {
    const globalSpvEl = document.getElementById('filter-spv');
    const globalPayEl = document.getElementById('filter-payment');
    const globalMonthEl = document.getElementById('filter-month');
    const globalQuarterEl = document.getElementById('filter-quarter');
    let changed = false;

    if (globalSpvEl) {
      const nextSpv = globalSpvEl.value || 'all';
      if (filters.supervisor !== nextSpv) {
        filters.supervisor = nextSpv;
        const selSpv = document.getElementById('spk-filter-supervisor');
        if (selSpv) selSpv.value = nextSpv;
        changed = true;
      }
    }
    if (globalPayEl) {
      const nextPay = globalPayEl.value || 'all';
      if (filters.paymentMethod !== nextPay) {
        filters.paymentMethod = nextPay;
        const selPay = document.getElementById('spk-filter-payment');
        if (selPay) selPay.value = nextPay;
        changed = true;
      }
    }
    if (globalMonthEl) {
      const nextMonth = globalMonthEl.value || 'all';
      if (filters.month !== nextMonth) {
        filters.month = nextMonth;
        changed = true;
      }
    }
    if (globalQuarterEl) {
      const nextQ = globalQuarterEl.value || 'all';
      if (filters.quarter !== nextQ) {
        filters.quarter = nextQ;
        changed = true;
      }
    }

    if (changed && records.length > 0) {
      renderAnalytics();
      applyFilters();
    }
  }

  window.addEventListener('filterChanged', syncGlobalFiltersToSpk);

  // Pre-load data on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadData);
  } else {
    loadData();
  }

})();
