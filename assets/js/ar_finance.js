/**
 * AR FINANCE CABANG MODULE (Showroom & Bengkel)
 * Tunas Toyota Kiaracondong #146
 * Source: Google Spreadsheet Master (AR Showroom & AR Bengkel)
 */

(function () {
  'use strict';

  let rawArData = null;
  let currentArTab = 'showroom'; // 'showroom' or 'bengkel'

  const FORCED_AR_SPV = (typeof window !== 'undefined' && window.FORCED_SPV) ? String(window.FORCED_SPV).toUpperCase() : '';

  // Showroom State
  let showroomRecords = [];
  let filteredShowroom = [];
  let srPage = 1;
  let srPageSize = 25;
  let srSearch = '';
  let srSpv = FORCED_AR_SPV || 'all';
  let srLeasing = 'all';

  // Bengkel State
  let bengkelRecords = [];
  let filteredBengkel = [];
  let bkPage = 1;
  let bkPageSize = 25;
  let bkSearch = '';
  let bkAging = 'all';

  function formatRp(num) {
    if (!num) return 'Rp 0';
    return 'Rp ' + Math.round(num).toLocaleString('id-ID');
  }

  function parseClientCsv(text) {
    const lines = text.split(/\r?\n/);
    const result = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      const row = [];
      let inside = false;
      let entry = '';
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
          if (inside && line[i+1] === '"') { entry += '"'; i++; }
          else { inside = !inside; }
        } else if (c === ',' && !inside) {
          row.push(entry.trim());
          entry = '';
        } else {
          entry += c;
        }
      }
      row.push(entry.trim());
      result.push(row);
    }
    return result;
  }

  async function fetchLiveGoogleSheetsAr() {
    try {
      const [resSr, resBk] = await Promise.all([
        fetch('https://docs.google.com/spreadsheets/d/1t9wzKG6-Fia6I61FiV_dAtkUw2_vTc_rMPzCWe7yZ7g/export?format=csv&gid=266801233'),
        fetch('https://docs.google.com/spreadsheets/d/1t9wzKG6-Fia6I61FiV_dAtkUw2_vTc_rMPzCWe7yZ7g/export?format=csv&gid=1356142208')
      ]);

      if (!resSr.ok || !resBk.ok) return null;
      const [csvSr, csvBk] = await Promise.all([resSr.text(), resBk.text()]);
      const rowsSr = parseClientCsv(csvSr);
      const rowsBk = parseClientCsv(csvBk);

      // Parse Showroom (gid=1304926310: NO, Inv, TransDate, DueDate, DO, Customer, SalesPerson, FinancingCompany, Keterangan, MonitoringKacab)
      const SALES_SPV_CLIENT = {
        'RAHMAWATI': 'FERYANTO', 'REGYAWAN KURNIA': 'FERYANTO', 'JAJANG NURJAMAN': 'FERYANTO',
        'DENI ALFIAN': 'FERYANTO', 'ERICK JANUAR LISAPALY': 'FERYANTO', 'GALIH HARISTIANTO': 'FERYANTO',
        'ISNA NURHAYATI': 'FERYANTO', 'KHARISMA GALIH PUTRA': 'FERYANTO', 'YANI ANDRIYANI': 'FERYANTO',
        'WENDI KANDAYAN': 'FERYANTO', 'RIZAL SAEPUL ROHMAN': 'FERYANTO', 'REZA PAHLEVI PUTRA PRIBADI': 'FERYANTO',
        'NOFIA NURIFAH': 'FERYANTO', 'INDAH PITALOKA': 'ALVIN', 'RIZKI RISMAWAN': 'ALVIN',
        'MUHAMMAD FADIL FAHMI RUSTANDI': 'ALVIN', 'ANDRI JAYA LAKSANA': 'ALVIN', 'ARDIAN PURNAMA': 'ALVIN',
        'DADI SOBARI': 'ALVIN', 'DENO': 'ALVIN', 'DERI NURSANDI': 'ALVIN', 'YENI': 'ALVIN',
        'NOVA KHAIRUNNISA SUMARNA': 'ALVIN', 'TOPIK HIDAYAT': 'ALVIN', 'ERI SISWANTO': 'ALVIN'
      };
      let srStart = rowsSr.findIndex(r => r[0] === 'NO' || (r[1] && r[1].includes('Inv')));
      if (srStart < 0) srStart = 1;
      const srHdrs = (rowsSr[srStart] || []).map(h => String(h || '').toLowerCase().trim());
      const findSrCol = (exact, partial) => {
        const idx = srHdrs.findIndex(h => h === exact);
        return idx >= 0 ? idx : srHdrs.findIndex(h => h.includes(partial));
      };
      const iFin = findSrCol('financing company', 'financing company');
      const iKet = findSrCol('keterangan', 'keterangan');
      const iMon = findSrCol('monitoring kacab', 'monitoring');
      const showroom = [];
      for (let i = srStart + 1; i < rowsSr.length; i++) {
        const r = rowsSr[i];
        if (!r[1]) continue;
        const spName = (r[6] || '-').trim();
        const spv = SALES_SPV_CLIENT[spName.toUpperCase()] || 'CABANG';
        showroom.push({
          inv_no: r[1] || '',
          tgl_transaksi: r[2] || '',
          jatuh_tempo: r[3] || '',
          do_no: r[4] || '-',
          customer: r[5] || '-',
          sales_person: spName,
          sales_name: spName,
          spv: spv,
          leasing: (iFin >= 0 ? r[iFin] : r[7]) || 'TUNAI / DIRECT',
          inv_amount: 0,
          leasing_balance: 0,
          balance: 0,
          keterangan: (iKet >= 0 ? r[iKet] : r[14]) || '-',
          monitoring_kacab: (iMon >= 0 ? r[iMon] : '') || '-'
        });
      }

      // Parse Bengkel (gid=1356142208)
      let bkStart = rowsBk.findIndex(r => (r[2] && r[2].includes('Inv')) || r[0] === 'BU');
      if (bkStart < 0) bkStart = 1;
      const bkHdrs = (rowsBk[bkStart] || []).map(h => String(h || '').toLowerCase().trim());
      const iBkMon = bkHdrs.findIndex(h => h.includes('monitoring kacab') || h.includes('monitoring'));
      const bengkel = [];
      for (let i = bkStart + 1; i < rowsBk.length; i++) {
        const r = rowsBk[i];
        if (!r[2] || String(r[2]).toLowerCase().includes('inv')) continue;
        const parseNum = v => parseFloat((v || '').replace(/[^0-9.-]/g, '')) || 0;
        bengkel.push({
          inv_no: r[2] || '',
          tgl_transaksi: r[3] || '',
          jatuh_tempo: r[4] || '',
          no_polisi: r[5] || '',
          customer: r[7] || '',
          inv_amount: parseNum(r[8]),
          balance: parseNum(r[10]),
          aging_category: r[13] || 'Not Overdue',
          remark: r[11] || '',
          monitoring_kacab: (iBkMon >= 0 ? r[iBkMon] : '') || '-'
        });
      }

      const srTotalInv = showroom.reduce((s, r) => s + r.inv_amount, 0);
      const srTotalLeasing = showroom.reduce((s, r) => s + r.leasing_balance, 0);
      const srTotalBal = showroom.reduce((s, r) => s + r.balance, 0);

      const bySpv = {
        FERYANTO: { count: 0, inv_amount: 0, leasing_balance: 0 },
        ALVIN: { count: 0, inv_amount: 0, leasing_balance: 0 },
        RIVA: { count: 0, inv_amount: 0, leasing_balance: 0 }
      };
      showroom.forEach(r => {
        if (bySpv[r.spv]) {
          bySpv[r.spv].count++;
          bySpv[r.spv].inv_amount += r.inv_amount;
          bySpv[r.spv].leasing_balance += r.leasing_balance;
        }
      });

      const bkTotalInv = bengkel.reduce((s, r) => s + r.inv_amount, 0);
      const bkTotalBal = bengkel.reduce((s, r) => s + r.balance, 0);
      const bkAging = {};
      bengkel.forEach(r => {
        const cat = r.aging_category || 'Not Overdue';
        if (!bkAging[cat]) bkAging[cat] = { count: 0, balance: 0 };
        bkAging[cat].count++;
        bkAging[cat].balance += r.balance;
      });

      return {
        meta: { source: 'Google Spreadsheet Master Live Direct Client', last_updated: new Date().toISOString() },
        showroom: { summary: { count: showroom.length, inv_amount: srTotalInv, leasing_balance: srTotalLeasing, balance: srTotalBal }, by_spv: bySpv, records: showroom },
        bengkel: { summary: { count: bengkel.length, inv_amount: bkTotalInv, balance: bkTotalBal }, by_aging: bkAging, records: bengkel }
      };
    } catch (e) {
      console.warn('Direct Google Sheets fetch failed (CORS or network):', e.message);
      return null;
    }
  }

  let arAppsScriptConfigured = false;

  async function applyArMonitoringOverrides(data) {
    if (!data) return data;
    try {
      const res = await fetch('/api/ar-data?monitoring=1&t=' + Date.now());
      if (res.ok) {
        const json = await res.json();
        arAppsScriptConfigured = Boolean(json && json.appsScriptConfigured);
        document.querySelectorAll('.btn-ar-sync-setup').forEach(btn => {
          if (arAppsScriptConfigured) {
            btn.style.background = '#dcfce7';
            btn.style.borderColor = '#86efac';
            btn.style.color = '#15803d';
            btn.innerHTML = '<i class="fa-solid fa-circle-check"></i> Sync Sheet Aktif';
          }
        });
        const ov = json && json.overrides ? json.overrides : {};
        if (ov.showroom && data.showroom && Array.isArray(data.showroom.records)) {
          data.showroom.records.forEach(r => {
            if (r.inv_no && ov.showroom[r.inv_no]) r.monitoring_kacab = ov.showroom[r.inv_no];
          });
        }
        if (ov.bengkel && data.bengkel && Array.isArray(data.bengkel.records)) {
          data.bengkel.records.forEach(r => {
            if (r.inv_no && ov.bengkel[r.inv_no]) r.monitoring_kacab = ov.bengkel[r.inv_no];
          });
        }
      }
    } catch (_) {}
    return data;
  }

  async function loadArData(forceRefresh = false) {
    if (rawArData && !forceRefresh) return rawArData;

    // 1. If forceRefresh requested, try direct live Google Sheets first or /api/ar-data
    if (forceRefresh) {
      try {
        const liveGsheets = await fetchLiveGoogleSheetsAr();
        if (liveGsheets) {
          rawArData = await applyArMonitoringOverrides(liveGsheets);
          return rawArData;
        }
      } catch (eg) {}
    }

    // 2. Try serverless endpoint
    try {
      const url = '/api/ar-data' + (forceRefresh ? '?refresh=1&t=' + Date.now() : '');
      const res = await fetch(url);
      if (res.ok) {
        rawArData = await applyArMonitoringOverrides(await res.json());
        return rawArData;
      }
    } catch (e) {
      console.warn('API /api/ar-data tidak tersedia, menggunakan fallback lokal:', e.message);
    }

    // 3. Try direct live Google Sheets (auto-sync when /api/ar-data is unavailable)
    try {
      const liveGsheets = await fetchLiveGoogleSheetsAr();
      if (liveGsheets) { rawArData = liveGsheets; return rawArData; }
    } catch (eg) {}

    // 4. Fallback to static JSON
    const pathsToTry = [
      '../data/ar_data.json',
      '/data/ar_data.json',
      'data/ar_data.json',
      './data/ar_data.json',
      '../finance/data/ar_data.json',
      '/finance/data/ar_data.json',
      'finance/data/ar_data.json'
    ];

    for (const p of pathsToTry) {
      try {
        const resLocal = await fetch(p + '?v=' + Date.now());
        if (resLocal.ok) {
          rawArData = await resLocal.json();
          return rawArData;
        }
      } catch (e2) {}
    }

    return null;
  }

  // 1. RENDER SHOWROOM
  function parseArDueDate(dStr) {
    const m = String(dStr || '').trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if (!m) return null;
    let yr = parseInt(m[3], 10);
    if (yr < 100) yr += 2000;
    return new Date(yr, parseInt(m[2], 10) - 1, parseInt(m[1], 10));
  }

  function renderShowroomKpis() {
    if (!rawArData || !rawArData.showroom) return;
    const bySpv = rawArData.showroom.by_spv;
    const recs = (srSpv !== 'all' || srLeasing !== 'all' || srSearch)
      ? (filteredShowroom || [])
      : (rawArData.showroom.records || []);
    const total = recs.length;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let overdue = 0;
    let current = 0;
    let tunai = 0;
    let leasing = 0;
    let hasKet = 0;

    recs.forEach(r => {
      const dd = parseArDueDate(r.due_date || r.jatuh_tempo);
      if (dd && dd < today) overdue++;
      else current++;

      const l = String(r.leasing || '').toUpperCase();
      if (!l || l.includes('TUNAI') || l.includes('DIRECT') || l.includes('CASH')) tunai++;
      else leasing++;

      const ket = String(r.keterangan || '').trim();
      if (ket && ket !== '-') hasKet++;
    });

    const elTotalInv = document.getElementById('ar-sr-kpi-inv');
    const elTotalLeasing = document.getElementById('ar-sr-kpi-leasing');
    const elLeasingSub = document.getElementById('ar-sr-kpi-leasing-sub');
    const elTotalBal = document.getElementById('ar-sr-kpi-bal');
    const elTotalCount = document.getElementById('ar-sr-kpi-count');

    const overPct = total > 0 ? ((overdue / total) * 100).toFixed(1) : '0.0';
    const curPct = total > 0 ? ((current / total) * 100).toFixed(1) : '0.0';

    if (elTotalCount) elTotalCount.textContent = `${total} Unit`;
    if (elTotalInv) elTotalInv.textContent = `${overdue} Unit (${overPct}%)`;
    if (elTotalBal) elTotalBal.textContent = `${current} Unit (${curPct}%)`;
    if (elTotalLeasing) elTotalLeasing.textContent = `${leasing} Leasing / ${tunai} Tunai`;
    if (elLeasingSub) elLeasingSub.textContent = `${hasKet} dari ${total} unit sudah ada keterangan tagih`;

    // SPV Mini Cards (without Rp 0)
    const elSpvRyan = document.getElementById('ar-sr-spv-ryan');
    const elSpvAlvin = document.getElementById('ar-sr-spv-alvin');
    const elSpvRiva = document.getElementById('ar-sr-spv-riva');

    if (elSpvRyan && bySpv.FERYANTO) {
      elSpvRyan.innerHTML = '<strong>' + bySpv.FERYANTO.count + ' Unit</strong>';
    }
    if (elSpvAlvin && bySpv.ALVIN) {
      elSpvAlvin.innerHTML = '<strong>' + bySpv.ALVIN.count + ' Unit</strong>';
    }
    if (elSpvRiva && bySpv.RIVA) {
      elSpvRiva.innerHTML = '<strong>' + bySpv.RIVA.count + ' Unit</strong>';
    }
  }

  function normalizeArSpv(val) {
    const up = String(val || '').trim().toUpperCase();
    if (up === 'RYAN') return 'FERYANTO';
    return up;
  }

  function applyShowroomFilters() {
    if (FORCED_AR_SPV) srSpv = normalizeArSpv(FORCED_AR_SPV);
    filteredShowroom = showroomRecords.filter(r => {
      if (srSpv !== 'all' && normalizeArSpv(r.spv) !== srSpv) return false;
      if (srLeasing !== 'all' && (r.leasing || '').trim() !== srLeasing) return false;
      if (srSearch) {
        const q = srSearch.toLowerCase();
        const m = (r.inv_no || '').toLowerCase().includes(q) ||
                  (r.customer || '').toLowerCase().includes(q) ||
                  (r.sales_person || '').toLowerCase().includes(q) ||
                  (r.do_no || '').toLowerCase().includes(q) ||
                  (r.leasing || '').toLowerCase().includes(q) ||
                  (r.keterangan || '').toLowerCase().includes(q);
        if (!m) return false;
      }
      return true;
    });

    renderShowroomKpis();
    renderShowroomTable();
    renderShowroomPagination();
  }

  function renderShowroomTable() {
    const tbody = document.getElementById('ar-sr-table-tbody');
    if (!tbody) return;

    if (filteredShowroom.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="11" style="text-align: center; padding: 40px; color: #64748b; font-size: 13px;">
            <i class="fa-solid fa-folder-open" style="font-size: 32px; color: #cbd5e1; margin-bottom: 10px; display: block;"></i>
            Tidak ada data piutang showroom yang sesuai filter.
          </td>
        </tr>
      `;
      return;
    }

    const startIdx = (srPage - 1) * srPageSize;
    const endIdx = srPageSize === 'all' ? filteredShowroom.length : Math.min(startIdx + srPageSize, filteredShowroom.length);
    const pageRecords = srPageSize === 'all' ? filteredShowroom : filteredShowroom.slice(startIdx, endIdx);

    let html = '';
    pageRecords.forEach((r, idx) => {
      const rowNum = startIdx + idx + 1;
      const spvBadgeColor = r.spv === 'FERYANTO' ? '#166534; background: #f0fdf4; border: 1px solid #bbf7d0;' :
                            r.spv === 'ALVIN' ? '#1e40af; background: #eff6ff; border: 1px solid #bfdbfe;' :
                            '#854d0e; background: #fefce8; border: 1px solid #fef08a;';

      html += `
        <tr style="border-bottom: 1px solid #f1f5f9; font-size: 12px; transition: background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
          <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">${rowNum}</td>
          <td style="padding: 10px 14px; font-weight: 700; color: #1e293b;">${r.inv_no || '-'}</td>
          <td style="padding: 10px 14px; color: #475569;">${r.tgl_transaksi || '-'}</td>
          <td style="padding: 10px 14px; color: #dc2626; font-weight: 600;">${r.jatuh_tempo || '-'}</td>
          <td style="padding: 10px 14px; color: #475569;">${r.do_no || '-'}</td>
          <td style="padding: 10px 14px; font-weight: 600; color: #0f172a;">${r.customer || '-'}</td>
          <td style="padding: 10px 14px;">
            <div style="font-weight: 600; color: #1e293b;">${r.sales_name || r.sales_person || '-'}</div>
            <span style="display: inline-block; padding: 1px 6px; border-radius: 4px; font-size: 10px; font-weight: 700; color: ${spvBadgeColor}">${r.spv || 'CABANG'}</span>
          </td>
          <td style="padding: 10px 14px; font-weight: 600; color: #2563eb;">${r.leasing || '-'}</td>
          <td style="padding: 10px 14px; color: #334155; font-weight: 600;">${r.keterangan || '-'}</td>
          <td style="padding: 8px 12px; min-width: 190px;">${renderMonitoringKacabInput('showroom', r.inv_no, r.monitoring_kacab)}</td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
  }

  function renderShowroomPagination() {
    const elInfo = document.getElementById('ar-sr-pagination-info');
    const elPrev = document.getElementById('ar-sr-btn-prev');
    const elNext = document.getElementById('ar-sr-btn-next');

    const total = filteredShowroom.length;
    const totalPages = srPageSize === 'all' ? 1 : Math.max(1, Math.ceil(total / srPageSize));

    if (elInfo) {
      const start = total === 0 ? 0 : (srPage - 1) * srPageSize + 1;
      const end = srPageSize === 'all' ? total : Math.min(start + srPageSize - 1, total);
      elInfo.textContent = `Menampilkan ${start} - ${end} dari total ${total} data`;
    }

    if (elPrev) elPrev.disabled = srPage <= 1;
    if (elNext) elNext.disabled = srPage >= totalPages;
  }

  // 2. RENDER BENGKEL
  function renderBengkelKpis() {
    if (!rawArData || !rawArData.bengkel) return;
    const recs = (bkAging !== 'all' || bkSearch)
      ? (filteredBengkel || [])
      : (rawArData.bengkel.records || []);
    const total = recs.length;

    const elTotalBal = document.getElementById('ar-bk-kpi-bal');
    const elTotalInv = document.getElementById('ar-bk-kpi-inv');
    const elInvSub = document.getElementById('ar-bk-kpi-inv-sub');
    const elTotalCount = document.getElementById('ar-bk-kpi-count');
    const elOverdueCount = document.getElementById('ar-bk-kpi-overdue-count');

    let overdueCount = 0;
    let currentCount = 0;
    let gt30Count = 0;
    let hasRemark = 0;

    recs.forEach(r => {
      const cat = r.aging_category || r.kategori_aging || 'Not Overdue';
      if (cat === 'Not Overdue') {
        currentCount++;
      } else {
        overdueCount++;
        if (['31-45', '46-90', '91-180'].includes(cat) || (r.aging_overdue > 30)) {
          gt30Count++;
        }
      }
      const rm = String(r.remark || '').trim();
      if (rm && rm !== '-') hasRemark++;
    });

    const overPct = total > 0 ? ((overdueCount / total) * 100).toFixed(1) : '0.0';
    const curPct = total > 0 ? ((currentCount / total) * 100).toFixed(1) : '0.0';

    if (elTotalCount) elTotalCount.textContent = `${total.toLocaleString('id-ID')} Faktur`;
    if (elOverdueCount) elOverdueCount.textContent = `${overdueCount.toLocaleString('id-ID')} Faktur (${overPct}%)`;
    if (elTotalBal) elTotalBal.textContent = `${currentCount.toLocaleString('id-ID')} Faktur (${curPct}%)`;
    if (elTotalInv) elTotalInv.textContent = `${gt30Count.toLocaleString('id-ID')} Faktur (>30 Hr)`;
    if (elInvSub) elInvSub.textContent = `${hasRemark.toLocaleString('id-ID')} dari ${total.toLocaleString('id-ID')} faktur ada remark`;
  }

  function applyBengkelFilters() {
    filteredBengkel = bengkelRecords.filter(r => {
      const cat = r.aging_category || r.kategori_aging || 'Not Overdue';
      if (bkAging !== 'all') {
        if (bkAging === 'not_overdue' && cat !== 'Not Overdue') return false;
        if (bkAging === 'overdue' && cat === 'Not Overdue') return false;
        if (bkAging === 'gt30') {
          if (!['31-45', '46-90', '91-180'].includes(cat) && !(r.aging_overdue > 30)) return false;
        } else if (bkAging !== 'not_overdue' && bkAging !== 'overdue' && cat !== bkAging) {
          return false;
        }
      }
      if (bkSearch) {
        const q = bkSearch.toLowerCase();
        const plate = r.no_polisi || r.plate_no || '';
        const m = (r.inv_no || '').toLowerCase().includes(q) ||
                  plate.toLowerCase().includes(q) ||
                  (r.customer || '').toLowerCase().includes(q) ||
                  (r.remark || '').toLowerCase().includes(q);
        if (!m) return false;
      }
      return true;
    });

    renderBengkelKpis();
    renderBengkelTable();
    renderBengkelPagination();
  }

  function renderBengkelTable() {
    const tbody = document.getElementById('ar-bk-table-tbody');
    if (!tbody) return;

    if (filteredBengkel.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 40px; color: #64748b; font-size: 13px;">
            <i class="fa-solid fa-folder-open" style="font-size: 32px; color: #cbd5e1; margin-bottom: 10px; display: block;"></i>
            Tidak ada data piutang bengkel yang sesuai filter.
          </td>
        </tr>
      `;
      return;
    }

    const startIdx = (bkPage - 1) * bkPageSize;
    const endIdx = bkPageSize === 'all' ? filteredBengkel.length : Math.min(startIdx + bkPageSize, filteredBengkel.length);
    const pageRecords = bkPageSize === 'all' ? filteredBengkel : filteredBengkel.slice(startIdx, endIdx);

    let html = '';
    pageRecords.forEach((r, idx) => {
      const rowNum = startIdx + idx + 1;
      const cat = r.aging_category || r.kategori_aging || 'Not Overdue';
      const isOverdue = cat !== 'Not Overdue';
      const overdueText = cat.toLowerCase().includes('overdue') ? cat : `Overdue ${cat} Hari`;
      const agingBadge = isOverdue
        ? `<span style="background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; padding: 2px 7px; border-radius: 5px; font-weight: 700; font-size: 11px;">${overdueText}</span>`
        : `<span style="background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 2px 7px; border-radius: 5px; font-weight: 700; font-size: 11px;">Not Overdue</span>`;

      const tglTrans = r.tgl_transaksi || r.trans_date || '-';
      const jatuhTempo = r.jatuh_tempo || r.due_date || '-';
      const noPol = r.no_polisi || r.plate_no || '-';

      html += `
        <tr style="border-bottom: 1px solid #f1f5f9; font-size: 12px; transition: background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
          <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">${rowNum}</td>
          <td style="padding: 10px 14px; font-weight: 700; color: #1e293b;">${r.inv_no || '-'}</td>
          <td style="padding: 10px 14px; color: #475569;">${tglTrans}</td>
          <td style="padding: 10px 14px; color: #dc2626; font-weight: 600;">${jatuhTempo}</td>
          <td style="padding: 10px 14px; font-weight: 700; color: #2563eb;">${noPol}</td>
          <td style="padding: 10px 14px; font-weight: 600; color: #0f172a;">${r.customer || '-'}</td>
          <td style="padding: 10px 14px;">${agingBadge}</td>
          <td style="padding: 10px 14px; color: #64748b; max-width: 220px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${r.remark}">${r.remark || '-'}</td>
          <td style="padding: 8px 12px; min-width: 190px;">${renderMonitoringKacabInput('bengkel', r.inv_no, r.monitoring_kacab)}</td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
  }

  function renderBengkelPagination() {
    const elInfo = document.getElementById('ar-bk-pagination-info');
    const elPrev = document.getElementById('ar-bk-btn-prev');
    const elNext = document.getElementById('ar-bk-btn-next');

    const total = filteredBengkel.length;
    const totalPages = bkPageSize === 'all' ? 1 : Math.max(1, Math.ceil(total / bkPageSize));

    if (elInfo) {
      const start = total === 0 ? 0 : (bkPage - 1) * bkPageSize + 1;
      const end = bkPageSize === 'all' ? total : Math.min(start + bkPageSize - 1, total);
      elInfo.textContent = `Menampilkan ${start} - ${end} dari total ${total} faktur`;
    }

    if (elPrev) elPrev.disabled = bkPage <= 1;
    if (elNext) elNext.disabled = bkPage >= totalPages;
  }

  // Event Listeners (Separated & Robust)
  function initArEventListeners() {
    // Showroom Listeners
    const elSrSearch = document.getElementById('ar-sr-filter-search');
    if (elSrSearch && !elSrSearch._hasListener) {
      elSrSearch._hasListener = true;
      elSrSearch.addEventListener('input', (e) => {
        srSearch = e.target.value.trim();
        srPage = 1;
        applyShowroomFilters();
      });
    }

    const elSrSpv = document.getElementById('ar-sr-filter-spv');
    if (elSrSpv) {
      if (FORCED_AR_SPV) {
        elSrSpv.value = FORCED_AR_SPV;
        elSrSpv.disabled = true;
      }
      if (!elSrSpv._hasListener) {
        elSrSpv._hasListener = true;
        elSrSpv.addEventListener('change', (e) => {
          srSpv = FORCED_AR_SPV || e.target.value;
          srPage = 1;
          applyShowroomFilters();
        });
      }
    }

    const elSrLeasing = document.getElementById('ar-sr-filter-leasing');
    if (elSrLeasing && !elSrLeasing._hasListener) {
      elSrLeasing._hasListener = true;
      elSrLeasing.addEventListener('change', (e) => {
        srLeasing = e.target.value;
        srPage = 1;
        applyShowroomFilters();
      });
    }

    const elSrPageSize = document.getElementById('ar-sr-page-size');
    if (elSrPageSize && !elSrPageSize._hasListener) {
      elSrPageSize._hasListener = true;
      elSrPageSize.addEventListener('change', (e) => {
        srPageSize = e.target.value === 'all' ? 'all' : parseInt(e.target.value, 10);
        srPage = 1;
        renderShowroomTable();
        renderShowroomPagination();
      });
    }

    const elSrPrev = document.getElementById('ar-sr-btn-prev');
    if (elSrPrev && !elSrPrev._hasListener) {
      elSrPrev._hasListener = true;
      elSrPrev.addEventListener('click', () => {
        if (srPage > 1) {
          srPage--;
          renderShowroomTable();
          renderShowroomPagination();
        }
      });
    }

    const elSrNext = document.getElementById('ar-sr-btn-next');
    if (elSrNext && !elSrNext._hasListener) {
      elSrNext._hasListener = true;
      elSrNext.addEventListener('click', () => {
        const total = filteredShowroom.length;
        const totalPages = srPageSize === 'all' ? 1 : Math.ceil(total / srPageSize);
        if (srPage < totalPages) {
          srPage++;
          renderShowroomTable();
          renderShowroomPagination();
        }
      });
    }

    // Bengkel Listeners
    const elBkSearch = document.getElementById('ar-bk-filter-search');
    if (elBkSearch && !elBkSearch._hasListener) {
      elBkSearch._hasListener = true;
      elBkSearch.addEventListener('input', (e) => {
        bkSearch = e.target.value.trim();
        bkPage = 1;
        applyBengkelFilters();
      });
    }

    const elBkAging = document.getElementById('ar-bk-filter-aging');
    if (elBkAging && !elBkAging._hasListener) {
      elBkAging._hasListener = true;
      elBkAging.addEventListener('change', (e) => {
        bkAging = e.target.value;
        bkPage = 1;
        applyBengkelFilters();
      });
    }

    const elBkPageSize = document.getElementById('ar-bk-page-size');
    if (elBkPageSize && !elBkPageSize._hasListener) {
      elBkPageSize._hasListener = true;
      elBkPageSize.addEventListener('change', (e) => {
        bkPageSize = e.target.value === 'all' ? 'all' : parseInt(e.target.value, 10);
        bkPage = 1;
        renderBengkelTable();
        renderBengkelPagination();
      });
    }

    const elBkPrev = document.getElementById('ar-bk-btn-prev');
    if (elBkPrev && !elBkPrev._hasListener) {
      elBkPrev._hasListener = true;
      elBkPrev.addEventListener('click', () => {
        if (bkPage > 1) {
          bkPage--;
          renderBengkelTable();
          renderBengkelPagination();
        }
      });
    }

    const elBkNext = document.getElementById('ar-bk-btn-next');
    if (elBkNext && !elBkNext._hasListener) {
      elBkNext._hasListener = true;
      elBkNext.addEventListener('click', () => {
        const total = filteredBengkel.length;
        const totalPages = bkPageSize === 'all' ? 1 : Math.ceil(total / bkPageSize);
        if (bkPage < totalPages) {
          bkPage++;
          renderBengkelTable();
          renderBengkelPagination();
        }
      });
    }

    // Global Sync Button
    const elBtnSync = document.getElementById('ar-btn-sync-all');
    if (elBtnSync && !elBtnSync._hasListener) {
      elBtnSync._hasListener = true;
      elBtnSync.addEventListener('click', async () => {
        elBtnSync.disabled = true;
        elBtnSync.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyinkronkan...';
        await initArFinanceModule(true);
        elBtnSync.innerHTML = '<i class="fa-solid fa-check"></i> Data AR Tersinkron!';
        setTimeout(() => {
          elBtnSync.disabled = false;
          elBtnSync.innerHTML = '<i class="fa-solid fa-rotate"></i> Sinkronkan AR dari Google Sheets';
        }, 1500);
      });
    }
  }

  async function initArFinanceModule(forceRefresh = false) {
    initArEventListeners();
    await loadArData(forceRefresh);
    if (!rawArData) {
      console.warn('Data AR tidak dapat dimuat');
      return;
    }

    showroomRecords = rawArData.showroom?.records || [];
    filteredShowroom = [...showroomRecords];

    bengkelRecords = rawArData.bengkel?.records || [];
    filteredBengkel = [...bengkelRecords];

    // Populate Showroom Leasing filter
    const elSrLeasing = document.getElementById('ar-sr-filter-leasing');
    if (elSrLeasing && elSrLeasing.options.length <= 1) {
      const leasingSet = new Set();
      showroomRecords.forEach(r => { if (r.leasing) leasingSet.add(r.leasing.trim()); });
      leasingSet.forEach(l => {
        const opt = document.createElement('option');
        opt.value = l;
        opt.textContent = l;
        elSrLeasing.appendChild(opt);
      });
    }

    if (FORCED_AR_SPV) {
      srSpv = normalizeArSpv(FORCED_AR_SPV);
    }
    applyShowroomFilters();

    renderBengkelKpis();
    renderBengkelKpis();
    renderBengkelTable();
    renderBengkelPagination();
  }

  function escapeAttr(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function renderMonitoringKacabInput(type, invNo, currentVal) {
    const cleanVal = (!currentVal || currentVal === '-') ? '' : String(currentVal);
    const safeInv = escapeAttr(invNo || '');
    const safeVal = escapeAttr(cleanVal);
    return `
      <div style="display:flex;align-items:center;gap:4px;">
        <input type="text"
          class="ar-mon-input"
          data-ar-type="${type}"
          data-ar-inv="${safeInv}"
          data-prev-val="${safeVal}"
          value="${safeVal}"
          placeholder="Ketik monitoring..."
          onkeydown="if(event.key==='Enter'){this.blur();}"
          onblur="window.saveArMonitoringKacab && window.saveArMonitoringKacab(this)"
          style="width:100%;min-width:155px;padding:5px 8px;font-size:11.5px;color:#0f172a;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;outline:none;transition:border-color 0.15s,background 0.15s;"
          onfocus="this.style.background='#ffffff';this.style.borderColor='#2563eb';" />
        <span class="ar-mon-status" style="font-size:10px;font-weight:700;white-space:nowrap;min-width:18px;text-align:center;"></span>
      </div>
    `;
  }

  window.saveArMonitoringKacab = async function (inputEl) {
    if (!inputEl) return;
    const type = inputEl.getAttribute('data-ar-type') || 'showroom';
    const invNo = inputEl.getAttribute('data-ar-inv') || '';
    const prevVal = inputEl.getAttribute('data-prev-val') || '';
    const nextVal = String(inputEl.value || '').trim();
    const statusEl = inputEl.parentElement ? inputEl.parentElement.querySelector('.ar-mon-status') : null;

    inputEl.style.background = '#f8fafc';
    inputEl.style.borderColor = '#cbd5e1';

    if (nextVal === prevVal) return;

    if (statusEl) {
      statusEl.textContent = '...';
      statusEl.style.color = '#64748b';
    }

    try {
      const res = await fetch('/api/ar-data?monitoring=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, inv_no: invNo, value: nextVal })
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error((json && json.error) || 'Gagal menyimpan');

      inputEl.setAttribute('data-prev-val', nextVal);
      const list = type === 'bengkel' ? bengkelRecords : showroomRecords;
      const targetRec = list.find(r => r.inv_no === invNo);
      if (targetRec) targetRec.monitoring_kacab = nextVal || '-';

      if (statusEl) {
        if (json.syncedSheet) {
          statusEl.innerHTML = '<i class="fa-solid fa-check" title="Tersimpan ke DB & Google Spreadsheet"></i>';
          statusEl.style.color = '#15803d';
        } else {
          statusEl.innerHTML = '<i class="fa-solid fa-database" title="Tersimpan ke DB. Klik Sync Sheet untuk menghubungkan langsung ke Google Spreadsheet."></i>';
          statusEl.style.color = '#2563eb';
        }
        setTimeout(() => {
          if (statusEl) statusEl.textContent = '';
        }, 3000);
      }
    } catch (err) {
      if (statusEl) {
        statusEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation" title="' + escapeAttr(err.message) + '"></i>';
        statusEl.style.color = '#dc2626';
      }
    }
  };

  window.openArSyncSetupModal = function () {
    let modal = document.getElementById('ar-sync-setup-modal');
    if (modal) {
      modal.style.display = 'flex';
      return;
    }

    const appsScriptCode = [
      'function doPost(e) {',
      '  try {',
      '    var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");',
      '    if (body.action !== "update_monitoring_kacab") return jsonOut({ ok: false, error: "Unknown action" });',
      '    var ss = SpreadsheetApp.getActiveSpreadsheet();',
      '    var sheetName = body.type === "bengkel" ? "AR Bengkel" : "AR Showroom";',
      '    var sh = ss.getSheetByName(sheetName);',
      '    if (!sh) return jsonOut({ ok: false, error: "Sheet not found: " + sheetName });',
      '    var values = sh.getDataRange().getValues();',
      '    var headerRow = -1, invCol = -1, monCol = -1;',
      '    for (var hr = 0; hr < Math.min(values.length, 6); hr++) {',
      '      var hdrs = values[hr].map(function(h){ return String(h || "").toLowerCase().trim(); });',
      '      var ic = hdrs.findIndex(function(h){ return h.indexOf("inv") >= 0; });',
      '      var mc = hdrs.findIndex(function(h){ return h.indexOf("monitoring kacab") >= 0 || h.indexOf("monitoring") >= 0; });',
      '      if (ic >= 0 && mc >= 0) { headerRow = hr; invCol = ic; monCol = mc; break; }',
      '    }',
      '    if (headerRow < 0) return jsonOut({ ok: false, error: "Header Inv / MONITORING KACAB tidak ditemukan" });',
      '    var targetInv = String(body.inv_no || "").trim();',
      '    for (var r = headerRow + 1; r < values.length; r++) {',
      '      if (String(values[r][invCol] || "").trim() === targetInv) {',
      '        sh.getRange(r + 1, monCol + 1).setValue(body.value || "");',
      '        return jsonOut({ ok: true, row: r + 1 });',
      '      }',
      '    }',
      '    return jsonOut({ ok: false, error: "Invoice tidak ditemukan: " + targetInv });',
      '  } catch (err) {',
      '    return jsonOut({ ok: false, error: String(err) });',
      '  }',
      '}',
      'function jsonOut(obj) {',
      '  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);',
      '}'
    ].join('\n');

    modal = document.createElement('div');
    modal.id = 'ar-sync-setup-modal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div style="background:#fff;border-radius:12px;max-width:640px;width:100%;padding:20px 22px;box-shadow:0 20px 45px rgba(15,23,42,0.25);max-height:90vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 style="margin:0;font-size:15px;font-weight:800;color:#0f172a;"><i class="fa-solid fa-plug" style="color:#2563eb;margin-right:6px;"></i>Sinkronisasi Monitoring Kacab ke Google Spreadsheet</h3>
          <button type="button" onclick="document.getElementById('ar-sync-setup-modal').style.display='none'" style="border:none;background:none;font-size:18px;cursor:pointer;color:#64748b;">&times;</button>
        </div>
        <p style="font-size:12px;color:#475569;margin:0 0 10px 0;line-height:1.5;">
          Setiap ketikan di kolom <strong>Monitoring Kacab</strong> otomatis tersimpan ke database dashboard. Agar otomatis tertulis langsung ke sheet <strong>AR Showroom</strong> &amp; <strong>AR Bengkel</strong> di Google Spreadsheet:
        </p>
        <ol style="font-size:12px;color:#334155;margin:0 0 12px 18px;padding:0;line-height:1.6;">
          <li>Buka Google Spreadsheet Finance &rarr; klik <strong>Ekstensi &rarr; Apps Script</strong>.</li>
          <li>Paste kode di bawah ini, lalu klik <strong>Deploy &rarr; New deployment &rarr; Web app</strong> (Execute as: <em>Me</em>, Who has access: <em>Anyone</em>).</li>
          <li>Copy URL Web App (` + '`https://script.google.com/macros/s/.../exec`' + `) lalu tempel di kolom di bawah.</li>
        </ol>
        <div style="position:relative;margin-bottom:12px;">
          <textarea id="ar-apps-script-code" readonly style="width:100%;height:150px;font-family:monospace;font-size:11px;padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;color:#0f172a;resize:vertical;">${escapeAttr(appsScriptCode)}</textarea>
          <button type="button" onclick="navigator.clipboard.writeText(document.getElementById('ar-apps-script-code').value);this.textContent='Tersalin!';setTimeout(()=>this.textContent='Salin Kode',1500);" style="position:absolute;top:8px;right:8px;padding:4px 10px;font-size:11px;font-weight:700;background:#1e293b;color:#fff;border:none;border-radius:6px;cursor:pointer;">Salin Kode</button>
        </div>
        <label style="display:block;font-size:11.5px;font-weight:700;color:#1e293b;margin-bottom:5px;">URL Web App Google Apps Script</label>
        <div style="display:flex;gap:8px;">
          <input type="url" id="ar-apps-script-url-input" placeholder="https://script.google.com/macros/s/.../exec" style="flex:1;padding:8px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;" />
          <button type="button" id="ar-save-apps-script-btn" style="padding:8px 14px;font-size:12px;font-weight:700;background:#2563eb;color:#fff;border:none;border-radius:6px;cursor:pointer;">Simpan</button>
        </div>
        <div id="ar-apps-script-msg" style="margin-top:8px;font-size:11.5px;font-weight:600;"></div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('ar-save-apps-script-btn').addEventListener('click', async () => {
      const urlVal = document.getElementById('ar-apps-script-url-input').value.trim();
      const msgEl = document.getElementById('ar-apps-script-msg');
      msgEl.textContent = 'Menyimpan...';
      msgEl.style.color = '#64748b';
      try {
        const res = await fetch('/api/ar-data?monitoring=1', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_config', appsScriptUrl: urlVal })
        });
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error || 'Gagal menyimpan');
        arAppsScriptConfigured = Boolean(json.appsScriptConfigured);
        msgEl.textContent = arAppsScriptConfigured ? 'Terhubung! Edit Monitoring Kacab sekarang otomatis masuk ke Google Spreadsheet.' : 'Konfigurasi dihapus.';
        msgEl.style.color = '#15803d';
        document.querySelectorAll('.btn-ar-sync-setup').forEach(btn => {
          if (arAppsScriptConfigured) {
            btn.style.background = '#dcfce7';
            btn.style.borderColor = '#86efac';
            btn.style.color = '#15803d';
            btn.innerHTML = '<i class="fa-solid fa-circle-check"></i> Sync Sheet Aktif';
          }
        });
      } catch (err) {
        msgEl.textContent = err.message;
        msgEl.style.color = '#dc2626';
      }
    });
  };

  window.initArFinanceModule = initArFinanceModule;
  window.initArEventListeners = initArEventListeners;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initArFinanceModule(false));
  } else {
    initArFinanceModule(false);
  }
})();
