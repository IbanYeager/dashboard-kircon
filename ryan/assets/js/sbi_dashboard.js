/**
 * sbi_dashboard.js - Service Berkala Internal (SBI) & Customer Retention Module
 * Filtered specifically for SPV Ryan (Feryanto)
 * 100% Identical Architecture & Design Language to Dashboard Bengkel
 */

let sbiData = null;
let sbiFilteredRecords = [];
let sbiEventsInitialized = false;
let sbiCompareEventsInitialized = false;
let sbiCurrentPage = 1;
let sbiPageSize = 25;
let sbiRawPage = 1;
let sbiRawPageSize = 25;
let sbiRawTotalPages = 1;
let sbiSearchQuery = '';
let sbiFilterCai = 'all';
let sbiFilterSales = 'all';
let sbiFilterModel = 'all';
let sbiFilterJudgement = 'all';
let sbiFilterRingArea = 'all';
let sbiFilterStatusTcare = 'all';
let sbiFilterPotency = 'all';
let sbiActiveQuickFilter = 'all';
let sbiQuickFilter = 'all';
let sbiCurrentViewMode = 'all';

// Chart instances container
if (typeof charts === 'undefined') {
  var charts = {};
}
let sbiChartInstances = {};
if (typeof window !== 'undefined') {
  window.sbiChartInstances = sbiChartInstances;
}

function formatNum(num) {
  if (num === null || num === undefined || isNaN(num)) return '0';
  return Number(num).toLocaleString('id-ID');
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let sbiActiveYear = '2026';
let sbiActiveMonth = 'all';
let sbiActiveSpv = 'FERYANTO';

const SBI_GSHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/1b60d-JO50LU4KyywuULokmDIU7z3Ts_1/export?format=csv&gid=457735933';

async function fetchAndUpdateRyanSbiLive() {
  const res = await fetch(SBI_GSHEET_CSV_URL + '&_t=' + Date.now(), { cache: 'no-store' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const csvText = await res.text();
  if (!csvText || csvText.includes('<!DOCTYPE html>')) throw new Error('Invalid CSV response');
  const parsed = parseSbiClientCsv(csvText);
  if (parsed && Array.isArray(parsed.records) && parsed.records.length > 0) {
    const ryanRecs = parsed.records.filter(r => {
      const ss = (r.ss || '').toUpperCase();
      return ss.includes('FERY') || ss.includes('RYAN');
    });
    if (ryanRecs.length > 0) {
      sbiData = {
        meta: {
          ...parsed.meta,
          total_records: ryanRecs.length,
          spv: 'FERYANTO',
          source: 'live_google_sheets'
        },
        records: ryanRecs
      };
      try {
        localStorage.setItem('ryan_custom_sbi_data', JSON.stringify(sbiData));
      } catch (e) { }
      console.log('[OK] Synced Ryan SBI live from Google Sheets:', ryanRecs.length, 'records');
      renderSbi();
      return sbiData;
    }
  }
  return null;
}

async function loadSbiData(force = false) {
  if (sbiData && sbiData.records && sbiData.records.length > 0 && !force) {
    renderSbi();
    return sbiData;
  }

  let serverSbi = null;
  try {
    const res = await fetch('data/sbi_data.json?v=' + Date.now(), { cache: 'no-store' });
    if (res.ok) serverSbi = await res.json();
  } catch (err) {
    console.warn('Gagal memuat sbi_data.json:', err);
  }

  let cachedSbi = null;
  try {
    const raw = localStorage.getItem('ryan_custom_sbi_data');
    if (raw) {
      const parsedCache = JSON.parse(raw);
      if (parsedCache && Array.isArray(parsedCache.records) && parsedCache.records.length >= 100) {
        cachedSbi = parsedCache;
      } else {
        localStorage.removeItem('ryan_custom_sbi_data');
      }
    }
  } catch (e) {
    localStorage.removeItem('ryan_custom_sbi_data');
  }

  const serverTime = serverSbi?.meta?.updated_at ? new Date(serverSbi.meta.updated_at).getTime() : 0;
  const cachedTime = cachedSbi?.meta?.updated_at ? new Date(cachedSbi.meta.updated_at).getTime() : 0;
  if (cachedSbi && cachedSbi.records && cachedTime >= serverTime) {
    sbiData = cachedSbi;
  } else if (serverSbi) {
    sbiData = serverSbi;
  }

  if (sbiData) {
    console.log('[OK] Loaded SBI data:', sbiData.meta?.total_records, 'records');
    renderSbi();
  }

  if (force) {
    await fetchAndUpdateRyanSbiLive();
  } else {
    fetchAndUpdateRyanSbiLive().catch(err => {
      console.warn('Background Ryan SBI live sync warning:', err);
    });
  }

  return sbiData;
}

function parseSbiClientCsv(csvText) {
  const lines = csvText.split(/\r?\n/).filter(l => l.trim().length > 0);
  const rows = lines.map(line => {
    const res = [];
    let inside = false;
    let curr = '';
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inside = !inside;
      } else if (ch === ',' && !inside) {
        res.push(curr.trim());
        curr = '';
      } else {
        curr += ch;
      }
    }
    res.push(curr.trim());
    return res;
  });

  let hIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    const rStr = rows[i].join(' | ');
    if (rStr.includes('VIN') && rStr.includes('Nama') && rStr.includes('Model')) {
      hIdx = i;
      break;
    }
  }
  if (hIdx === -1) {
    console.warn('Header SBI (VIN/Nama/Model) tidak ditemukan pada CSV.');
    return null;
  }

  const dataRows = rows.slice(hIdx + 1).filter(r => (r[6] || '').trim() || (r[9] || '').trim());
  const records = dataRows.map((r, idx) => ({
    id: idx + 1,
    cai: r[0] || '',
    month_num: r[1] || '',
    month: r[2] || '',
    month_fu: r[3] || '',
    year: r[4] || '',
    year_fu: r[5] || '',
    vin: r[6] || '',
    no: r[7] || '',
    tgl_transaksi: r[8] || '',
    nama: r[9] || '',
    nama_cust: r[10] || '',
    type_cust: r[11] || '',
    telepon1: r[12] || '',
    telepon2: r[13] || '',
    telepon3: r[14] || '',
    model: r[15] || '',
    plat_no: r[16] || '',
    sales_person: r[17] || '',
    nomor_rangka: r[18] || '',
    alamat: r[19] || '',
    kab: r[20] || '',
    ss: r[21] || '',
    car_type: r[22] || '',
    no_wa: r[23] || '',
    fu_by: r[24] || '',
    tgl_fu: r[25] || '',
    notes_fu: r[26] || '',
    penggalian_mrs: r[27] || '',
    cai_to_dealer: r[28] || '',
    ket_fu: r[29] || '',
    sales: r[30] || '',
    potency_sales: r[31] || '',
    fu_sales: r[32] || '',
    fu_by_sales: r[33] || '',
    status_tcare: r[34] || '',
    bulan_cai_so: r[35] || '',
    ring_area: r[36] || '',
    cai_10k: r[37] || '',
    cai_20k: r[38] || '',
    cai_30k: r[39] || '',
    cai_40k: r[40] || '',
    cai_50k: r[41] || '',
    cai_60k: r[42] || '',
    cai_70k: r[43] || '',
    habit_ring_area: r[44] || '',
    habit_dealer: r[45] || '',
    judgement_cust: r[46] || ''
  }));

  return {
    meta: { total_records: records.length },
    records: records
  };
}

function updateSbiMonthPillBadges() {
  if (!sbiData || !sbiData.records) return;
  const monthNamesId = {
    'January': 'Januari', 'February': 'Februari', 'March': 'Maret',
    'April': 'April', 'May': 'Mei', 'June': 'Juni',
    'July': 'Juli', 'August': 'Agustus', 'September': 'September',
    'October': 'Oktober', 'November': 'November', 'December': 'Desember'
  };

  const currentYear = sbiActiveYear || '2026';
  const yearRecs = currentYear === 'all' 
    ? sbiData.records 
    : sbiData.records.filter(r => String(r.year) === String(currentYear));

  document.querySelectorAll('.btn-sbi-month-pill').forEach(btn => {
    const m = btn.getAttribute('data-month');
    if (m === 'all') return;
    
    const count = yearRecs.filter(r => (r.month || '').toUpperCase() === m.toUpperCase()).length;
    const baseName = monthNamesId[m] || m;
    if (count === 0) {
      btn.innerHTML = `${baseName} <span class="pill-zero-tag" title="Belum ada data untuk tahun ${currentYear}">(0)</span>`;
      btn.classList.add('is-empty');
    } else {
      btn.innerHTML = `${baseName}`;
      btn.classList.remove('is-empty');
    }
  });
}

function initSbiEvents() {
  if (sbiEventsInitialized) return;
  sbiEventsInitialized = true;

  // Year Pills Bar Click Events
  document.querySelectorAll('.btn-sbi-year-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btn-sbi-year-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      sbiActiveYear = btn.getAttribute('data-year') || '2026';

      const yearSelect = document.getElementById('sbi-filter-year');
      if (yearSelect) yearSelect.value = sbiActiveYear;

      updateSbiMonthPillBadges();
      sbiCurrentPage = 1;
      applySbiFiltersAndRender();
    });
  });

  // Month Pills Bar Click Events
  document.querySelectorAll('.btn-sbi-month-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btn-sbi-month-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      sbiActiveMonth = btn.getAttribute('data-month') || 'all';

      const monthSelect = document.getElementById('sbi-filter-month');
      if (monthSelect) monthSelect.value = sbiActiveMonth;

      sbiCurrentPage = 1;
      applySbiFiltersAndRender();
    });
  });

  // Filter change events
  ['sbi-filter-year', 'sbi-filter-month', 'sbi-filter-cai', 'sbi-filter-tcare',
   'sbi-filter-cartype', 'sbi-filter-judgement', 'sbi-filter-ss'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('change', () => {
        if (id === 'sbi-filter-year') {
          sbiActiveYear = el.value || '2026';
          document.querySelectorAll('.btn-sbi-year-pill').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-year') === sbiActiveYear);
          });
          updateSbiMonthPillBadges();
        } else if (id === 'sbi-filter-month') {
          sbiActiveMonth = el.value || 'all';
          document.querySelectorAll('.btn-sbi-month-pill').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-month') === sbiActiveMonth);
          });
        }
        sbiCurrentPage = 1;
        applySbiFiltersAndRender();
      });
    }
  });

  // SPV Tab Buttons Click Events
  document.querySelectorAll('.btn-spv-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btn-spv-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      sbiActiveSpv = btn.getAttribute('data-spv') || 'FERYANTO';
      renderSbiSalesPerSpv(sbiFilteredRecords);
    });
  });

  // Search input
  const searchInput = document.getElementById('sbi-search-input');
  if (searchInput) {
    let debounceTimer;
    searchInput.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        sbiCurrentPage = 1;
        applySbiFiltersAndRender();
      }, 150);
    });
  }

  // Quick Filter Pills
  document.querySelectorAll('.btn-sbi-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btn-sbi-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      sbiQuickFilter = btn.getAttribute('data-sbi-quick') || 'all';
      sbiCurrentPage = 1;
      applySbiFiltersAndRender();
    });
  });

  // Page Size selector
  const pageSizeSelect = document.getElementById('sbi-page-size');
  if (pageSizeSelect) {
    pageSizeSelect.addEventListener('change', () => {
      const val = pageSizeSelect.value;
      sbiPageSize = val === 'all' ? 99999 : parseInt(val, 10);
      sbiCurrentPage = 1;
      renderSbiTable();
    });
  }

  // Export CSV button
  const exportBtn = document.getElementById('btn-export-sbi');
  if (exportBtn) {
    exportBtn.addEventListener('click', exportSbiCsv);
  }

  // Live Sync button
  const syncBtn = document.getElementById('btn-sync-sbi-sheet');
  if (syncBtn) {
    syncBtn.addEventListener('click', syncSbiFromLiveSheet);
  }

  // Modal Close buttons
  const modalCloseBtn = document.getElementById('btn-close-sbi-modal');
  const modalOverlay = document.getElementById('sbi-detail-modal');
  if (modalCloseBtn) {
    modalCloseBtn.addEventListener('click', () => {
      if (modalOverlay) modalOverlay.style.display = 'none';
    });
  }
  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) modalOverlay.style.display = 'none';
    });
  }
}

function applySbiFiltersAndRender() {
  if (!sbiData || !sbiData.records) return;

  const fYear = sbiActiveYear || document.getElementById('sbi-filter-year')?.value || '2026';
  const fMonth = sbiActiveMonth || document.getElementById('sbi-filter-month')?.value || 'all';
  const fCai = document.getElementById('sbi-filter-cai')?.value || 'all';
  const fTcare = document.getElementById('sbi-filter-tcare')?.value || 'all';
  const fCartype = document.getElementById('sbi-filter-cartype')?.value || 'all';
  const fJudgement = document.getElementById('sbi-filter-judgement')?.value || 'all';
  const fSs = document.getElementById('sbi-filter-ss')?.value || 'all';
  const query = (document.getElementById('sbi-search-input')?.value || '').trim().toLowerCase();

  sbiFilteredRecords = sbiData.records.filter(r => {
    // Restrict strictly to SPV Ryan (Feryanto)
    const isRyan = (r.ss || '').toUpperCase().includes('FERYANTO') || (r.ss || '').toUpperCase().includes('RYAN');
    if (!isRyan) return false;
    // Year filter
    if (fYear !== 'all' && String(r.year) !== String(fYear)) return false;

    // Month filter (supports dynamic selection)
    if (fMonth !== 'all' && (r.month || '').toUpperCase() !== fMonth.toUpperCase()) return false;

    // CAI filter
    if (fCai !== 'all') {
      const isCai = (r.cai || '').toUpperCase() === 'CAI';
      if (fCai === 'CAI' && !isCai) return false;
      if (fCai === 'NOT CAI' && isCai) return false;
    }

    // T-Care filter
    if (fTcare !== 'all' && (r.status_tcare || '').toUpperCase() !== fTcare) return false;

    // Car type filter
    if (fCartype !== 'all') {
      const ct = (r.car_type || '').toUpperCase();
      if (!ct.includes(fCartype)) return false;
    }

    // Judgement filter
    if (fJudgement !== 'all') {
      const j = (r.judgement_cust || '').toUpperCase();
      if (!j.includes(fJudgement)) return false;
    }

    // SS filter
    if (fSs !== 'all') {
      const ssVal = (r.ss || '').toUpperCase();
      if (!ssVal.includes(fSs)) return false;
    }

    // Quick filter pill
    if (sbiQuickFilter === 'cai') {
      if ((r.cai || '').toUpperCase() !== 'CAI') return false;
    } else if (sbiQuickFilter === 'not-cai') {
      if ((r.cai || '').toUpperCase() === 'CAI') return false;
    } else if (sbiQuickFilter === 'hot') {
      if (!(r.judgement_cust || '').toUpperCase().includes('HOT')) return false;
    } else if (sbiQuickFilter === 'loss') {
      if (!(r.judgement_cust || '').toUpperCase().includes('LOSS')) return false;
    } else if (sbiQuickFilter === 'wajib-fu') {
      if (!(r.potency_sales || '').toUpperCase().includes('WAJIB')) return false;
    } else if (sbiQuickFilter === 'hybrid') {
      if (!(r.car_type || '').toUpperCase().includes('HYBRID')) return false;
    } else if (sbiQuickFilter === 'fleet') {
      if ((r.type_cust || '').toUpperCase() !== 'FLEET') return false;
    }

    // Text Search
    if (query) {
      const haystack = [
        r.vin, r.plat_no, r.nama, r.nama_cust, r.model,
        r.telepon1, r.no_wa, r.alamat, r.kab, r.notes_fu,
        r.penggalian_mrs, r.sales_person, r.ss, r.judgement_cust
      ].join(' ').toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  updateSbiQuickPillCounters();
  updateSbiKpis();
  renderSbiAIAnalysis(sbiFilteredRecords, fMonth);
  renderSbiCharts(sbiFilteredRecords);
  renderSbiNotesFu(sbiFilteredRecords);
  renderSbiSalesPerSpv(sbiFilteredRecords);
  renderSbiTable();
}

function updateSbiQuickPillCounters() {
  if (!sbiData || !sbiData.records) return;
  const fYear = sbiActiveYear || '2026';
  const yearRecs = fYear === 'all' 
    ? sbiData.records 
    : sbiData.records.filter(r => String(r.year) === String(fYear));

  let cntCai = 0, cntNotCai = 0, cntHot = 0, cntLoss = 0, cntWajib = 0, cntHybrid = 0, cntFleet = 0;
  yearRecs.forEach(r => {
    const isCai = (r.cai || '').toUpperCase() === 'CAI';
    if (isCai) cntCai++; else cntNotCai++;
    const j = (r.judgement_cust || '').toUpperCase();
    if (j.includes('HOT')) cntHot++;
    if (j.includes('LOSS')) cntLoss++;
    const p = (r.potency_sales || '').toUpperCase();
    if (p.includes('WAJIB')) cntWajib++;
    const ct = (r.car_type || '').toUpperCase();
    if (ct.includes('HYBRID')) cntHybrid++;
    if ((r.type_cust || '').toUpperCase() === 'FLEET') cntFleet++;
  });

  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = formatNum(v); };
  setT('pill-cnt-all', yearRecs.length);
  setT('pill-cnt-cai', cntCai);
  setT('pill-cnt-not-cai', cntNotCai);
  setT('pill-cnt-hot', cntHot);
  setT('pill-cnt-loss', cntLoss);
  setT('pill-cnt-wajib', cntWajib);
  setT('pill-cnt-hybrid', cntHybrid);
  setT('pill-cnt-fleet', cntFleet);
}

function updateSbiKpis() {
  const records = sbiFilteredRecords || [];
  const total = records.length;
  let caiCount = 0;
  let hybridCount = 0;
  let hotCount = 0;

  records.forEach(r => {
    if ((r.cai || '').toUpperCase() === 'CAI') caiCount++;
    if ((r.car_type || '').toUpperCase().includes('HYBRID')) hybridCount++;
    if ((r.judgement_cust || '').toUpperCase().includes('HOT')) hotCount++;
  });

  const notCaiCount = total - caiCount;
  const acvPct = total > 0 ? (caiCount / total * 100).toFixed(1) + '%' : '0.0%';
  const hybridPct = total > 0 ? (hybridCount / total * 100).toFixed(1) + '%' : '0.0%';
  const hotPct = total > 0 ? (hotCount / total * 100).toFixed(1) + '%' : '0.0%';

  const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setEl('sbi-kpi-total-dec', formatNum(total));
  setEl('sbi-kpi-total-cai', formatNum(caiCount));
  setEl('sbi-kpi-total-notcai', formatNum(notCaiCount));
  setEl('sbi-kpi-avg-acv', acvPct);
  setEl('sbi-kpi-total-hybrid', formatNum(hybridCount));
  setEl('sbi-kpi-hybrid-unit', `Unit (${hybridPct})`);
  setEl('sbi-kpi-total-hot', formatNum(hotCount));
  setEl('sbi-kpi-hot-unit', `Unit (${hotPct})`);

  // Update Active Month Badges & Header Title
  const monthNamesId = {
    'all': 'Semua Bulan',
    'January': 'Bulan Januari', 'February': 'Bulan Februari', 'March': 'Bulan Maret',
    'April': 'Bulan April', 'May': 'Bulan Mei', 'June': 'Bulan Juni',
    'July': 'Bulan Juli', 'August': 'Agustus', 'September': 'Bulan September',
    'October': 'Bulan Oktober', 'November': 'Bulan November', 'December': 'Bulan Desember'
  };
  const yrLabel = sbiActiveYear === 'all' ? 'Semua Tahun (2024-2026)' : `Tahun ${sbiActiveYear}`;
  const mLabel = monthNamesId[sbiActiveMonth] || sbiActiveMonth;
  const fullLabel = sbiActiveMonth === 'all' ? `${mLabel} (${yrLabel})` : `${mLabel} ${sbiActiveYear === 'all' ? '(Semua Tahun)' : sbiActiveYear}`;
  setEl('sbi-active-month-text', fullLabel);
  
  if (total > 0) {
    setEl('sbi-active-month-stats', `${formatNum(total)} Unit DEC | ${formatNum(caiCount)} Unit CAI (${acvPct})`);
  } else {
    setEl('sbi-active-month-stats', `0 Unit DEC | 0 Unit CAI (Belum Ada Data)`);
  }

  const titleEl = document.getElementById('sbi-month-bar-title-text');
  if (titleEl) {
    titleEl.textContent = `PILIH PERIODE BULAN MONITORING SBI (${sbiActiveYear === 'all' ? 'SEMUA TAHUN' : sbiActiveYear}):`;
  }
}

function renderSbiAIAnalysis(records, monthKey) {
  const periodLabel = document.getElementById('sbi-ai-period-label');
  const diagContainer = document.getElementById('sbi-ai-diag-text');
  const actionContainer = document.getElementById('sbi-ai-action-list');

  const monthNamesId = {
    'all': 'SEMUA BULAN',
    'January': 'JANUARI', 'February': 'FEBRUARI', 'March': 'MARET',
    'April': 'APRIL', 'May': 'MEI', 'June': 'JUNI',
    'July': 'JULI', 'August': 'AGUSTUS', 'September': 'SEPTEMBER',
    'October': 'OKTOBER', 'November': 'NOVEMBER', 'December': 'DESEMBER'
  };
  const yrStr = sbiActiveYear === 'all' ? '2024-2026' : sbiActiveYear;
  const mStr = monthNamesId[monthKey] || String(monthKey).toUpperCase();
  const labelText = `${mStr} ${yrStr}`;
  if (periodLabel) periodLabel.textContent = labelText;

  const total = records.length;
  if (total === 0) {
    if (diagContainer) {
      diagContainer.innerHTML = `
        <div class="sbi-ai-diag-item" style="border-left: 3px solid #f59e0b; background: rgba(245, 158, 11, 0.08); padding: 14px 16px; border-radius: 8px;">
          <div style="font-weight: 700; color: #fbbf24; font-size: 13px; margin-bottom: 4px; display: flex; align-items: center; gap: 6px;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            Data Belum Tersedia di Spreadsheet Live (0 Record)
          </div>
          <div style="font-size: 12px; color: #cbd5e1; line-height: 1.5;">
            Pada Google Spreadsheet live tab <strong>SBI</strong>, transaksi &amp; follow up untuk periode <strong>${labelText}</strong> belum diinput (0 Unit DEC / 0 Unit CAI).
            Untuk tahun berjalan 2026, pencatatan di spreadsheet saat ini baru tersedia sampai bulan <strong>September 2026</strong>.
          </div>
        </div>
      `;
    }
    if (actionContainer) {
      actionContainer.innerHTML = `
        <div class="sbi-ai-action-card" style="border-left: 3px solid #3b82f6;">
          <div class="sbi-action-num">i</div>
          <div class="sbi-action-body">
            <h4>Sinkronisasi Sheet SBI</h4>
            <p>Jika tim aftersales atau CRM telah menginput data ${labelText} di Google Spreadsheet, klik tombol <strong>"Sinkronkan Sheet SBI"</strong> di bagian atas untuk menarik data terbaru secara live.</p>
          </div>
        </div>
      `;
    }
    return;
  }

  const cai = records.filter(r => (r.cai || '').toUpperCase() === 'CAI').length;
  const notCai = total - cai;
  const acvPct = total > 0 ? (cai / total * 100).toFixed(1) : '0.0';

  // Count FU reasons for not cai
  const notCaiList = records.filter(r => (r.cai || '').toUpperCase() !== 'CAI');
  let cntLain = 0, cntLokasi = 0, cntNoKontak = 0, cntHub = 0, cntBooking = 0;
  notCaiList.forEach(r => {
    const n = (r.notes_fu || '').toUpperCase();
    if (n.includes('TEMPAT LAIN') || n.includes('BENGKEL LAIN') || n.includes('LUAR')) cntLain++;
    else if (n.includes('LOKASI') || n.includes('JARAK') || n.includes('JAUH') || n.includes('LUAR KOTA')) cntLokasi++;
    else if (n.includes('TIDAK DAPAT DIHUBUNGI') || n.includes('TIDAK AKTIF') || n.includes('SALAH SAMBUNG') || n.includes('NO HP')) cntNoKontak++;
    else if (n.includes('AKAN MENGHUBUNGI') || n.includes('JANJI')) cntHub++;
    else if (n.includes('BOOKING') || n.includes('RESCHEDULE')) cntBooking++;
  });

  const pctLain = notCai > 0 ? (cntLain / notCai * 100).toFixed(1) : '0.0';
  const pctLokasi = notCai > 0 ? (cntLokasi / notCai * 100).toFixed(1) : '0.0';
  const pctNoKontak = notCai > 0 ? (cntNoKontak / notCai * 100).toFixed(1) : '0.0';

  if (diagContainer) {
    diagContainer.innerHTML = `
      <div class="sbi-ai-diag-item">
        <strong>1. Rasio Konversi Kedatangan:</strong> Dari total potensi <strong>${formatNum(total)} unit</strong>, realisasi hadir mencapai <strong>${formatNum(cai)} unit (${acvPct}%)</strong>. Terdapat selisih <strong>${formatNum(notCai)} unit pelanggan</strong> yang belum masuk bengkel.
      </div>
      <div class="sbi-ai-diag-item">
        <strong>2. Attrition Tertinggi ke Bengkel Luar (${pctLain}%):</strong> Sebanyak <strong>${formatNum(cntLain)} pelanggan</strong> memilih servis di bengkel umum/luar resmi karena persepsi biaya atau keterikatan historis.
      </div>
      <div class="sbi-ai-diag-item">
        <strong>3. Hambatan Teritorial / Domisili (${pctLokasi}%):</strong> Sebanyak <strong>${formatNum(cntLokasi)} pelanggan</strong> berdomisili di luar radius perimeter bengkel (Bandung Barat, Kab. Bandung, Jakarta Selatan, Garut).
      </div>
      <div class="sbi-ai-diag-item">
        <strong>4. Contactability Barrier (${pctNoKontak}%):</strong> <strong>${formatNum(cntNoKontak)} kontak nasabah</strong> tidak dapat dihubungi melalui WhatsApp atau telepon langsung.
      </div>
    `;
  }

  if (actionContainer) {
    actionContainer.innerHTML = `
      <div class="sbi-ai-action-card">
        <div class="sbi-action-num">1</div>
        <div class="sbi-action-body">
          <h4>Program "Win-Back" Paket Hemat &amp; Garansi Resmi</h4>
          <p>Tawarkan paket bundling oli TMO + diskon jasa 20% khusus pelanggan yang terindikasi lari ke bengkel umum, dengan penegasan risiko hangusnya garansi mesin.</p>
          <div class="ai-wa-box">
            <div class="ai-wa-header">
              <span>💬 Template Pesan WhatsApp Follow-up (${labelText}):</span>
              <button type="button" class="btn-copy-wa" onclick="copySbiWaText(this)">📋 Salin Pesan</button>
            </div>
            <div class="ai-wa-text">Halo Bapak/Ibu, salam hangat dari Tunas Toyota Kiaracondong 🙏

Kami menginfokan bahwa kendaraan Toyota Bapak/Ibu telah memasuki jadwal Service Berkala Internal. Khusus bulan ini, nikmati Program Win-Back Spesial:
🎁 Paket Bundling Oli TMO Original + Diskon Jasa 20%
🔍 Gratis General Check-Up 23 Titik Kendaraan
🛡️ Garansi Mesin Resmi &amp; Riwayat Servis Toyota Terjamin

Mau kami bantu booking jadwal servis hari ini tanpa perlu antre? Cukup balas pesan ini untuk reservasi cepat. Terima kasih! 🚗✨</div>
          </div>
        </div>
      </div>

      <div class="sbi-ai-action-card">
        <div class="sbi-action-num">2</div>
        <div class="sbi-action-body">
          <h4>THS Express &amp; Shuttle Pickup Lintas Wilayah</h4>
          <p>Kerahkan armada Toyota Home Service (THS) khusus klaster Kab. Bandung Barat, Cimahi, dan Garut untuk menghilangkan alasan jarak tempuh jauh ke Kiaracondong.</p>
          <div class="ai-wa-box">
            <div class="ai-wa-header">
              <span>💬 Template Pesan WhatsApp Follow-up (${labelText}):</span>
              <button type="button" class="btn-copy-wa" onclick="copySbiWaText(this)">📋 Salin Pesan</button>
            </div>
            <div class="ai-wa-text">Halo Bapak/Ibu, salam dari Aftersales Tunas Toyota Kiaracondong 🙏

Terkendala jarak tempuh atau waktu kerja yang padat untuk ke bengkel? Kami hadirkan layanan Toyota Home Service (THS) langsung ke rumah/kantor Anda tanpa biaya kunjungan tambahan!

Teknisi resmi bersertifikat siap melakukan servis berkala tepat waktu di lokasi Anda dengan standar protokol resmi Toyota.

Apakah berkenan kami jadwalkan servis THS minggu ini? Cukup balas pesan ini dengan alamat &amp; waktu yang diinginkan. Terima kasih! 🏡🔧</div>
          </div>
        </div>
      </div>

      <div class="sbi-ai-action-card">
        <div class="sbi-action-num">3</div>
        <div class="sbi-action-body">
          <h4>Supervisi Harian Sales per SPV (Mandat Tindak Lanjut)</h4>
          <p>Tugaskan SPV (Feryanto, Caisariva, Alvin) untuk mereview daftar salesman yang memiliki tunggakan pelanggan Belum CAI setiap briefing pagi.</p>
          <div class="ai-wa-box">
            <div class="ai-wa-header">
              <span>💬 Template Pesan WhatsApp Briefing SPV/Sales (${labelText}):</span>
              <button type="button" class="btn-copy-wa" onclick="copySbiWaText(this)">📋 Salin Pesan</button>
            </div>
            <div class="ai-wa-text">📢 *MEMO INTERNAL AFTERSALES - PENGAWALAN RETENSI SBI*
🗓️ *Periode:* ${labelText}

Kepada Rekan-rekan SPV &amp; Salesman Tunas Toyota Kiaracondong:
Mohon prioritaskan follow-up data pelanggan Service Berkala Internal (Belum Masuk CAI):
1. Segera hubungi customer prioritas (Hot &amp; High Loyalty).
2. Tawarkan kemudahan booking jadwal atau opsi Toyota Home Service (THS).
3. Laporkan hasil kontak &amp; kendala pada sesi briefing harian besok pagi.

Mari maksimalkan konversi unit masuk dan kawal kepuasan pelanggan bersama! Semangat! 💪🔥</div>
          </div>
        </div>
      </div>

      <div class="sbi-ai-action-card">
        <div class="sbi-action-num">4</div>
        <div class="sbi-action-body">
          <h4>Pre-Call Reminder Otomatis T-7 &amp; Multi-Channel Blast</h4>
          <p>Jalankan blast WhatsApp otomatis terverifikasi pada H-7 sebelum jatuh tempo servis, diikuti reminder telepon H-3 untuk mengamankan slot booking.</p>
          <div class="ai-wa-box">
            <div class="ai-wa-header">
              <span>💬 Template Pesan WhatsApp Follow-up (${labelText}):</span>
              <button type="button" class="btn-copy-wa" onclick="copySbiWaText(this)">📋 Salin Pesan</button>
            </div>
            <div class="ai-wa-text">Halo Bapak/Ibu Pelanggan Setia Tunas Toyota Kiaracondong,

Mengingatkan kembali bahwa kendaraan Toyota Anda akan memasuki masa jatuh tempo Service Berkala dalam 7 hari ke depan. Servis berkala teratur sangat penting untuk menjaga keawetan mesin, efisiensi bahan bakar, dan kenyamanan keluarga.

Dapatkan kepastian slot servis dan teknisi terbaik kami tanpa antre:
📲 Balas pesan ini atau hubungi Hotline Booking kami untuk memilih jam kedatangan yang paling nyaman.

Kami siap memberikan pelayanan prima untuk kendaraan Anda. Sampai jumpa di Tunas Kiaracondong! 🚘🙌</div>
          </div>
        </div>
      </div>
    `;
  }
}

window.copySbiWaText = function(btn) {
  const box = btn.closest('.ai-wa-box');
  if (!box) return;
  const textEl = box.querySelector('.ai-wa-text');
  if (!textEl) return;

  const textToCopy = (textEl.textContent || textEl.innerText || '').trim();
  const doFeedback = () => {
    const origHtml = btn.innerHTML;
    btn.innerHTML = '✓ Tersalin!';
    btn.style.background = '#15803d';
    setTimeout(() => {
      btn.innerHTML = origHtml;
      btn.style.background = '';
    }, 2000);
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(textToCopy).then(doFeedback).catch(() => {
      fallbackSbiCopy(textToCopy, doFeedback);
    });
  } else {
    fallbackSbiCopy(textToCopy, doFeedback);
  }
};

window.copySbiFullSummary = function(btn) {
  const label = document.getElementById('sbi-ai-period-label')?.textContent || 'PERIODE AKTIF';
  const total = document.getElementById('sbi-kpi-total-dec')?.textContent || '0';
  const cai = document.getElementById('sbi-kpi-total-cai')?.textContent || '0';
  const notCai = document.getElementById('sbi-kpi-total-notcai')?.textContent || '0';
  const acv = document.getElementById('sbi-kpi-avg-acv')?.textContent || '0.0%';

  const fullReport = `📊 *RINGKASAN EKSEKUTIF ANALISA AI & RETENSI SBI*
📍 *Tunas Toyota Kiaracondong*
🗓️ *Periode:* ${label}

📈 *Pencapaian Kunci:*
• Total Potensi SBI (DEC): *${total} Unit*
• Realisasi Datang (CAI): *${cai} Unit* (${acv})
• Pelanggan Belum Masuk (NOT CAI): *${notCai} Unit*

🔍 *Faktor Penghambat Utama (Loss Drivers):*
1. Attrition ke Bengkel Luar / Umum (Persepsi Biaya)
2. Hambatan Teritorial / Domisili Jauh (Bandung Barat, Cimahi, Garut)
3. Contactability Barrier (No. HP tidak aktif / salah sambung)
4. Pelanggan Menunda / Belum Sempat Servis

🚀 *Rekomendasi Countermeasure Operasional:*
1. *Program Win-Back*: Paket bundling oli TMO + diskon jasa 20% & garansi resmi.
2. *THS Express & Shuttle*: Jemput bola servis di rumah/kantor untuk klaster luar wilayah.
3. *Supervisi Mandat Sales*: SPV mengawal daftar salesman yang memiliki tunggakan follow-up setiap briefing pagi.
4. *Pre-Call Reminder T-7*: Blast WhatsApp otomatis H-7 dan telepon konfirmasi H-3 sebelum jatuh tempo.

_Generated automatically via Tunas Toyota Kiaracondong Aftersales Dashboard_`;

  const doFeedback = () => {
    const origHtml = btn.innerHTML;
    btn.innerHTML = '✓ Laporan Tersalin!';
    btn.style.background = '#15803d';
    btn.style.color = '#ffffff';
    setTimeout(() => {
      btn.innerHTML = origHtml;
      btn.style.background = '';
      btn.style.color = '';
    }, 2500);
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(fullReport).then(doFeedback).catch(() => {
      fallbackSbiCopy(fullReport, doFeedback);
    });
  } else {
    fallbackSbiCopy(fullReport, doFeedback);
  }
};

function fallbackSbiCopy(text, callback) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    if (callback) callback();
  } catch (err) {
    console.error('Fallback copy failed', err);
  }
  document.body.removeChild(ta);
}

function renderSbiCharts(records) {
  if (!records) records = sbiFilteredRecords || [];
  const totalRec = records.length || 1;

  // -------------------------------------------------------------------------
  // TOP CHART A: TREN BULANAN REALISASI SBI (Jan - Des Tahun Aktif / 2026)
  // Potensi DEC vs Datang Servis CAI & % Acv per Bulan
  // -------------------------------------------------------------------------
  const monthlyCanvas = document.getElementById('chart-sbi-monthly');
  if (monthlyCanvas) {
    if (sbiChartInstances.monthly) sbiChartInstances.monthly.destroy();

    const targetYear = (sbiActiveYear && sbiActiveYear !== 'all') ? sbiActiveYear : '2026';
    const titleEl = document.getElementById('sbi-monthly-chart-title');
    if (titleEl) {
      titleEl.textContent = `Tren Bulanan Realisasi SBI ${targetYear}`;
    }

    const monthKeys = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const monthShorts = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];

    const recsForYear = (sbiData && sbiData.records) 
      ? sbiData.records.filter(r => {
          const isRyan = (r.ss || '').toUpperCase().includes('FERYANTO') || (r.ss || '').toUpperCase().includes('RYAN');
          return isRyan && String(r.year) === String(targetYear);
        })
      : [];

    const monthlyStats = monthKeys.map((mKey, idx) => {
      const mRecs = recsForYear.filter(r => (r.month || '').toUpperCase() === mKey.toUpperCase());
      const dec = mRecs.length;
      const cai = mRecs.filter(r => (r.cai || '').toUpperCase() === 'CAI').length;
      const acv = dec > 0 ? parseFloat((cai / dec * 100).toFixed(1)) : 0;
      return { key: mKey, short: monthShorts[idx], dec, cai, acv };
    });

    sbiChartInstances.monthly = new Chart(monthlyCanvas, {
      type: 'bar',
      data: {
        labels: monthlyStats.map(s => s.short),
        datasets: [
          {
            label: 'Potensi DEC',
            data: monthlyStats.map(s => s.dec),
            backgroundColor: 'rgba(59, 130, 246, 0.85)',
            borderColor: '#2563eb',
            borderWidth: 1,
            borderRadius: 4,
            yAxisID: 'y'
          },
          {
            label: 'Datang (CAI)',
            data: monthlyStats.map(s => s.cai),
            backgroundColor: 'rgba(16, 185, 129, 0.85)',
            borderColor: '#059669',
            borderWidth: 1,
            borderRadius: 4,
            yAxisID: 'y'
          },
          {
            label: '% Acv',
            data: monthlyStats.map(s => s.acv),
            type: 'line',
            borderColor: '#f59e0b',
            backgroundColor: '#f59e0b',
            borderWidth: 2.5,
            pointRadius: 4,
            pointHoverRadius: 6,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11, weight: '700' } } },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                if (ctx.dataset.yAxisID === 'y1') {
                  return `${ctx.dataset.label}: ${ctx.raw.toFixed(1)}%`;
                }
                return `${ctx.dataset.label}: ${ctx.raw} Unit`;
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            title: { display: true, text: 'Unit', font: { size: 11, weight: '700' } },
            grid: { color: '#f1f5f9' }
          },
          y1: {
            position: 'right',
            beginAtZero: true,
            max: 100,
            title: { display: true, text: 'Achievement (%)', font: { size: 11, weight: '700' } },
            grid: { drawOnChartArea: false },
            ticks: { callback: v => v + '%' }
          },
          x: { grid: { display: false }, ticks: { font: { size: 11, weight: '700' } } }
        }
      }
    });
  }

  // -------------------------------------------------------------------------
  // TOP CHART B: PERFORMA TAHUNAN (2024 - 2026)
  // Volume DEC & Pertumbuhan Unit Hybrid Toyota
  // -------------------------------------------------------------------------
  const yearlyCanvas = document.getElementById('chart-sbi-yearly');
  if (yearlyCanvas) {
    if (sbiChartInstances.yearly) sbiChartInstances.yearly.destroy();

    const years = ['2024', '2025', '2026'];
    const allRecs = (sbiData && sbiData.records) 
      ? sbiData.records.filter(r => (r.ss || '').toUpperCase().includes('FERYANTO') || (r.ss || '').toUpperCase().includes('RYAN')) 
      : [];
    const yearlyStats = years.map(yr => {
      const yrRecs = allRecs.filter(r => String(r.year) === yr);
      const dec = yrRecs.length;
      const hybrid = yrRecs.filter(r => (r.car_type || '').toUpperCase().includes('HYBRID')).length;
      const pctHybrid = dec > 0 ? (hybrid / dec * 100).toFixed(1) : '0.0';
      return { yr, dec, hybrid, pctHybrid };
    });

    sbiChartInstances.yearly = new Chart(yearlyCanvas, {
      type: 'bar',
      data: {
        labels: years.map(y => y === '2026' ? '2026 (YTD)' : y),
        datasets: [
          {
            label: 'Total DEC',
            data: yearlyStats.map(s => s.dec),
            backgroundColor: '#1e293b',
            borderRadius: 4
          },
          {
            label: 'Unit Hybrid',
            data: yearlyStats.map(s => s.hybrid),
            backgroundColor: '#10b981',
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11, weight: '700' } } },
          tooltip: {
            callbacks: {
              afterLabel: (ctx) => {
                if (ctx.datasetIndex === 1) {
                  const s = yearlyStats[ctx.dataIndex];
                  return `Pangsa Hybrid: ${s.pctHybrid}%`;
                }
                return '';
              }
            }
          }
        },
        scales: {
          y: { beginAtZero: true, grid: { color: '#f1f5f9' }, title: { display: true, text: 'Unit', font: { size: 11, weight: '700' } } },
          x: { grid: { display: false }, ticks: { font: { size: 11, weight: '700' } } }
        }
      }
    });
  }

  // -------------------------------------------------------------------------
  // CHART 1: GRAFIK SBI PER SUPERVISOR (SS)
  // FERYANTO, MUHAMMAD CAISARIVA, ALVIN
  // -------------------------------------------------------------------------
  const ssCanvas = document.getElementById('chart-sbi-ss');
  if (ssCanvas) {
    if (sbiChartInstances.ss) sbiChartInstances.ss.destroy();

    const ssList = ['FERYANTO'];
    const yrRecs = (sbiData?.records || []).filter(r => String(r.year) === String(sbiActiveYear || '2026'));
    const yrTotal = yrRecs.length || 1;
    const ssStats = ssList.map(name => {
      const spvRecs = yrRecs.filter(r => (r.ss || '').toUpperCase().includes(name));
      const dec = spvRecs.length;
      const cai = spvRecs.filter(r => (r.cai || '').toUpperCase() === 'CAI').length;
      const notCai = dec - cai;
      const acv = dec > 0 ? parseFloat((cai / dec * 100).toFixed(1)) : 0;
      const share = parseFloat((dec / yrTotal * 100).toFixed(1));
      return { name, dec, cai, notCai, acv, share };
    });

    sbiChartInstances.ss = new Chart(ssCanvas, {
      type: 'bar',
      data: {
        labels: ['RYAN (FERYANTO)'],
        datasets: [
          {
            label: 'Potensi DEC',
            data: ssStats.map(s => s.dec),
            backgroundColor: '#3b82f6',
            borderRadius: 4
          },
          {
            label: 'Datang (CAI)',
            data: ssStats.map(s => s.cai),
            backgroundColor: '#10b981',
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11, weight: '700' } } },
          tooltip: {
            callbacks: {
              afterLabel: (ctx) => {
                const s = ssStats[ctx.dataIndex];
                return `Acv: ${s.acv}% | Pangsa: ${s.share}%`;
              }
            }
          }
        },
        scales: {
          y: { beginAtZero: true, grid: { color: '#f1f5f9' }, title: { display: true, text: 'Unit' } },
          x: { grid: { display: false }, ticks: { font: { size: 10.5, weight: '700' } } }
        }
      }
    });

    // Populate explicit metric badges (Angka & Persentase)
    const ssStrip = document.getElementById('sbi-stats-ss');
    if (ssStrip) {
      ssStrip.innerHTML = ssStats.map(s => `
        <span class="sbi-metric-badge">
          <span class="m-label">${s.name.split(' ')[0]}:</span>
          <span class="m-val">${formatNum(s.cai)}/${formatNum(s.dec)} Unit</span>
          <span class="m-pct">${s.acv}% Acv</span>
        </span>
      `).join('');
    }
  }

  // -------------------------------------------------------------------------
  // CHART 2: GRAFIK SBI PER TYPE CUST (Retail, Fleet, Related Parties)
  // -------------------------------------------------------------------------
  const typeCustCanvas = document.getElementById('chart-sbi-type-cust');
  if (typeCustCanvas) {
    if (sbiChartInstances.typeCust) sbiChartInstances.typeCust.destroy();

    const typeList = ['Retail', 'Fleet', 'Related Parties'];
    const typeStats = typeList.map(name => {
      const typeRecs = records.filter(r => {
        const tc = (r.type_cust || '').toUpperCase();
        if (name === 'Retail') return tc.includes('RETAIL');
        if (name === 'Fleet') return tc.includes('FLEET') || tc.includes('CORPORATE');
        if (name === 'Related Parties') return tc.includes('RELATED') || tc.includes('PARTIES');
        return false;
      });
      const dec = typeRecs.length;
      const cai = typeRecs.filter(r => (r.cai || '').toUpperCase() === 'CAI').length;
      const acv = dec > 0 ? parseFloat((cai / dec * 100).toFixed(1)) : 0;
      const share = parseFloat((dec / totalRec * 100).toFixed(1));
      return { name, dec, cai, acv, share };
    });

    sbiChartInstances.typeCust = new Chart(typeCustCanvas, {
      type: 'bar',
      data: {
        labels: typeStats.map(s => s.name),
        datasets: [
          {
            label: 'Potensi DEC',
            data: typeStats.map(s => s.dec),
            backgroundColor: '#6366f1',
            borderRadius: 4
          },
          {
            label: 'Datang (CAI)',
            data: typeStats.map(s => s.cai),
            backgroundColor: '#059669',
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11, weight: '700' } } },
          tooltip: {
            callbacks: {
              afterLabel: (ctx) => {
                const s = typeStats[ctx.dataIndex];
                return `Acv: ${s.acv}% | Pangsa: ${s.share}%`;
              }
            }
          }
        },
        scales: {
          y: { beginAtZero: true, grid: { color: '#f1f5f9' }, title: { display: true, text: 'Unit' } },
          x: { grid: { display: false }, ticks: { font: { size: 11, weight: '700' } } }
        }
      }
    });

    const typeStrip = document.getElementById('sbi-stats-type-cust');
    if (typeStrip) {
      typeStrip.innerHTML = typeStats.map(s => `
        <span class="sbi-metric-badge">
          <span class="m-label">${s.name}:</span>
          <span class="m-val">${formatNum(s.cai)}/${formatNum(s.dec)} Unit</span>
          <span class="m-pct">${s.acv}% (${s.share}% share)</span>
        </span>
      `).join('');
    }
  }

  // -------------------------------------------------------------------------
  // CHART 3: GRAFIK SBI PER CAR TYPE (Non LCGC, LCGC, Hybrid)
  // -------------------------------------------------------------------------
  const carTypeCanvas = document.getElementById('chart-sbi-car-type');
  if (carTypeCanvas) {
    if (sbiChartInstances.carType) sbiChartInstances.carType.destroy();

    const segList = ['NON LCGC', 'LCGC', 'HYBRID'];
    const segStats = segList.map(name => {
      const segRecs = records.filter(r => (r.car_type || '').toUpperCase().includes(name));
      const dec = segRecs.length;
      const cai = segRecs.filter(r => (r.cai || '').toUpperCase() === 'CAI').length;
      const acv = dec > 0 ? parseFloat((cai / dec * 100).toFixed(1)) : 0;
      const share = parseFloat((dec / totalRec * 100).toFixed(1));
      return { name, dec, cai, acv, share };
    });

    sbiChartInstances.carType = new Chart(carTypeCanvas, {
      type: 'bar',
      data: {
        labels: segStats.map(s => s.name),
        datasets: [
          {
            label: 'Potensi DEC',
            data: segStats.map(s => s.dec),
            backgroundColor: '#475569',
            borderRadius: 4
          },
          {
            label: 'Datang (CAI)',
            data: segStats.map(s => s.cai),
            backgroundColor: '#8b5cf6',
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11, weight: '700' } } },
          tooltip: {
            callbacks: {
              afterLabel: (ctx) => {
                const s = segStats[ctx.dataIndex];
                return `Acv: ${s.acv}% | Pangsa: ${s.share}%`;
              }
            }
          }
        },
        scales: {
          y: { beginAtZero: true, grid: { color: '#f1f5f9' }, title: { display: true, text: 'Unit' } },
          x: { grid: { display: false }, ticks: { font: { size: 11, weight: '700' } } }
        }
      }
    });

    const carStrip = document.getElementById('sbi-stats-car-type');
    if (carStrip) {
      carStrip.innerHTML = segStats.map(s => `
        <span class="sbi-metric-badge">
          <span class="m-label">${s.name}:</span>
          <span class="m-val">${formatNum(s.cai)}/${formatNum(s.dec)} Unit</span>
          <span class="m-pct">${s.acv}% (${s.share}% share)</span>
        </span>
      `).join('');
    }
  }

  // -------------------------------------------------------------------------
  // CHART 4: GRAFIK PENCAPAIAN BERDASARKAN KOTA (DARI KOLOM KAB)
  // -------------------------------------------------------------------------
  const kabCanvas = document.getElementById('chart-sbi-kab');
  if (kabCanvas) {
    if (sbiChartInstances.kab) sbiChartInstances.kab.destroy();

    // Group by KAB
    const kabMap = {};
    records.forEach(r => {
      let k = (r.kab || 'LAINNYA').trim().toUpperCase();
      if (!k || k === '#N/A' || k === 'NO RECORD') k = 'LAINNYA';
      if (!kabMap[k]) kabMap[k] = { dec: 0, cai: 0 };
      kabMap[k].dec++;
      if ((r.cai || '').toUpperCase() === 'CAI') kabMap[k].cai++;
    });

    // Sort by DEC descending and take top 7 + Lainnya
    const sortedKab = Object.entries(kabMap).sort((a, b) => b[1].dec - a[1].dec);
    const top7 = sortedKab.slice(0, 7);
    const remainder = sortedKab.slice(7);
    let otherDec = 0, otherCai = 0;
    remainder.forEach(([_, v]) => { otherDec += v.dec; otherCai += v.cai; });

    const finalKabStats = top7.map(([k, v]) => ({
      name: k.replace('KOTA ', 'KOTA ').replace('KAB. ', 'KAB. '),
      dec: v.dec,
      cai: v.cai,
      acv: v.dec > 0 ? parseFloat((v.cai / v.dec * 100).toFixed(1)) : 0
    }));

    if (otherDec > 0) {
      finalKabStats.push({
        name: 'KOTA/KAB LAINNYA',
        dec: otherDec,
        cai: otherCai,
        acv: otherDec > 0 ? parseFloat((otherCai / otherDec * 100).toFixed(1)) : 0
      });
    }

    if (finalKabStats.length === 0) {
      finalKabStats.push({
        name: '(Belum Ada Data Wilayah)',
        dec: 0,
        cai: 0,
        acv: 0
      });
    }

    sbiChartInstances.kab = new Chart(kabCanvas, {
      type: 'bar',
      data: {
        labels: finalKabStats.map(s => s.name),
        datasets: [
          {
            label: 'Potensi DEC',
            data: finalKabStats.map(s => s.dec),
            backgroundColor: '#f59e0b',
            borderRadius: 4
          },
          {
            label: 'Datang (CAI)',
            data: finalKabStats.map(s => s.cai),
            backgroundColor: '#0284c7',
            borderRadius: 4
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11, weight: '700' } } },
          tooltip: {
            callbacks: {
              afterLabel: (ctx) => {
                const s = finalKabStats[ctx.dataIndex];
                return `Pencapaian: ${s.acv}%`;
              }
            }
          }
        },
        scales: {
          x: { beginAtZero: true, grid: { color: '#f1f5f9' }, title: { display: true, text: 'Unit' } },
          y: { grid: { display: false }, ticks: { font: { size: 10, weight: '600' } } }
        }
      }
    });

    const kabStrip = document.getElementById('sbi-stats-kab');
    if (kabStrip) {
      if (finalKabStats[0]?.name.includes('Belum Ada Data')) {
        kabStrip.innerHTML = '<span style="font-size: 11px; color: #94a3b8; font-style: italic;">Belum ada data wilayah kota/kabupaten pada periode ini</span>';
      } else {
        kabStrip.innerHTML = finalKabStats.slice(0, 5).map(s => `
          <span class="sbi-metric-badge">
            <span class="m-label">${s.name}:</span>
            <span class="m-val">${formatNum(s.cai)}/${formatNum(s.dec)} Unit</span>
            <span class="m-pct">${s.acv}%</span>
          </span>
        `).join('');
      }
    }
  }
}

function renderSbiNotesFu(records) {
  const container = document.getElementById('sbi-fu-notes-list');
  const totalNotCaiLabel = document.getElementById('sbi-fu-total-notcai');
  const badgeTop = document.getElementById('sbi-fu-badge-top');
  if (!container) return;

  const notCaiList = records.filter(r => (r.cai || '').toUpperCase() !== 'CAI');
  const totalNotCai = notCaiList.length;
  if (totalNotCaiLabel) totalNotCaiLabel.textContent = `${formatNum(totalNotCai)} Unit`;

  const categories = [
    { key: 'SERVICE DI TEMPAT LAIN', label: 'Service Di Tempat Lain / Umum', color: '#ef4444', count: 0 },
    { key: 'LOKASI', label: 'Lokasi / Jarak Jauh (Luar Kota)', color: '#f97316', count: 0 },
    { key: 'NOMER TIDAK DAPAT DIHUBUNGI', label: 'Nomor Tidak Dapat Dihubungi / Tidak Aktif', color: '#eab308', count: 0 },
    { key: 'AKAN MENGHUBUNGI BENGKEL', label: 'Janji Akan Menghubungi Bengkel', color: '#06b6d4', count: 0 },
    { key: 'BOOKING', label: 'Booking / Dalam Proses Penjadwalan', color: '#3b82f6', count: 0 },
    { key: 'LAINNYA', label: 'Belum Ada Notes / Lain-lain', color: '#94a3b8', count: 0 }
  ];

  notCaiList.forEach(r => {
    const n = (r.notes_fu || '').toUpperCase();
    if (n.includes('TEMPAT LAIN') || n.includes('BENGKEL LAIN') || n.includes('LUAR')) {
      categories[0].count++;
    } else if (n.includes('LOKASI') || n.includes('JARAK') || n.includes('JAUH') || n.includes('LUAR KOTA')) {
      categories[1].count++;
    } else if (n.includes('TIDAK DAPAT DIHUBUNGI') || n.includes('TIDAK AKTIF') || n.includes('SALAH SAMBUNG') || n.includes('NO HP')) {
      categories[2].count++;
    } else if (n.includes('AKAN MENGHUBUNGI') || n.includes('JANJI')) {
      categories[3].count++;
    } else if (n.includes('BOOKING') || n.includes('RESCHEDULE')) {
      categories[4].count++;
    } else {
      categories[5].count++;
    }
  });

  if (badgeTop && categories[0].count > 0) {
    const topPct = totalNotCai > 0 ? (categories[0].count / totalNotCai * 100).toFixed(1) : 0;
    badgeTop.textContent = `Top: Servis di Tempat Lain (${topPct}%)`;
  }

  container.innerHTML = categories.map(cat => {
    const pct = totalNotCai > 0 ? (cat.count / totalNotCai * 100).toFixed(1) : '0.0';
    return `
      <div class="sbi-fu-note-row">
        <div class="sbi-fu-note-info">
          <span class="sbi-fu-note-label">
            <span style="display:inline-block; width:9px; height:9px; border-radius:50%; background:${cat.color};"></span>
            ${cat.label}
          </span>
          <span class="sbi-fu-note-stats"><strong>${formatNum(cat.count)} Unit</strong> (${pct}%)</span>
        </div>
        <div class="sbi-fu-progress-track">
          <div class="sbi-fu-progress-fill" style="width: ${pct}%; background: ${cat.color};"></div>
        </div>
      </div>
    `;
  }).join('');
}

function renderSbiSalesPerSpv(records) {
  const tbody = document.getElementById('sbi-spv-sales-tbody');
  if (!tbody) return;

  const notCaiList = records.filter(r => (r.cai || '').toUpperCase() !== 'CAI');

  // Count per SPV and update button counters
  const spvNames = ['FERYANTO'];
  const spvIdMap = {
    'FERYANTO': 'cnt-spv-feryanto',
    'MUHAMMAD CAISARIVA': 'cnt-spv-caisariva',
    'ALVIN': 'cnt-spv-alvin'
  };

  const allNotCaiList = (sbiData?.records || []).filter(r => String(r.year) === String(sbiActiveYear || '2026') && (r.cai || '').toUpperCase() !== 'CAI');
  const spvTotals = {};
  spvNames.forEach(spv => {
    const spvNotCai = allNotCaiList.filter(r => (r.ss || '').toUpperCase().includes(spv));
    spvTotals[spv] = spvNotCai.length;
    const badgeEl = document.getElementById(spvIdMap[spv]);
    if (badgeEl) badgeEl.textContent = formatNum(spvNotCai.length);
  });

  // Filter records for active SPV
  const activeSpvNotCai = notCaiList.filter(r => (r.ss || '').toUpperCase().includes(sbiActiveSpv));
  const activeTotal = activeSpvNotCai.length || 1;

  // Group by sales person
  const salesMap = {};
  activeSpvNotCai.forEach(r => {
    let name = (r.sales_person || 'Tanpa Nama').trim();
    if (!name || name === '-' || name.toUpperCase() === 'NO RECORD') name = 'Tanpa Nama Sales';
    if (!salesMap[name]) {
      salesMap[name] = { count: 0, models: {} };
    }
    salesMap[name].count++;
    const m = (r.model || 'Toyota').trim();
    salesMap[name].models[m] = (salesMap[name].models[m] || 0) + 1;
  });

  const sortedSales = Object.entries(salesMap).sort((a, b) => b[1].count - a[1].count);

  if (sortedSales.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:16px; color:#64748b;">Tidak ada data pelanggan Belum CAI untuk SPV ${sbiActiveSpv} pada periode ini.</td></tr>`;
    return;
  }

  tbody.innerHTML = sortedSales.map(([name, data], idx) => {
    const share = (data.count / activeTotal * 100).toFixed(1);
    const topModel = Object.entries(data.models).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Toyota';
    return `
      <tr>
        <td style="text-align: center; color: #64748b; font-weight: 700;">${idx + 1}</td>
        <td><strong>${name}</strong></td>
        <td style="text-align: center;"><span class="sbi-sales-badge-count">${formatNum(data.count)} Unit</span></td>
        <td style="text-align: center; font-weight: 700; color: #2563eb;">${share}%</td>
        <td style="color: #475569;"><small>${topModel}</small></td>
      </tr>
    `;
  }).join('');
}

function renderSbiTable() {
  const tbody = document.getElementById('sbi-table-body');
  if (!tbody) return;

  const total = sbiFilteredRecords.length;
  const totalPages = Math.ceil(total / sbiPageSize) || 1;
  if (sbiCurrentPage > totalPages) sbiCurrentPage = totalPages;
  if (sbiCurrentPage < 1) sbiCurrentPage = 1;

  const startIdx = (sbiCurrentPage - 1) * sbiPageSize;
  const endIdx = Math.min(startIdx + sbiPageSize, total);
  const pageRecords = sbiFilteredRecords.slice(startIdx, endIdx);

  const rangeEl = document.getElementById('sbi-count-range');
  const totalEl = document.getElementById('sbi-count-total');
  const pageInfoEl = document.getElementById('sbi-page-info');

  if (rangeEl) rangeEl.textContent = total > 0 ? `${startIdx + 1} - ${endIdx}` : '0';
  if (totalEl) totalEl.textContent = formatNum(total);
  if (pageInfoEl) pageInfoEl.textContent = `Halaman ${sbiCurrentPage} dari ${totalPages}`;

  if (pageRecords.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="13" style="text-align: center; padding: 40px; color: #64748b;">
          <div style="font-size: 14px; font-weight: 600; margin-bottom: 4px;">Tidak ada data pelanggan SBI yang sesuai filter</div>
          <div style="font-size: 12px;">Coba atur ulang kata kunci pencarian atau filter di atas.</div>
        </td>
      </tr>
    `;
    renderSbiPaginationButtons(1, 1);
    return;
  }

  let html = '';
  pageRecords.forEach((rec, idx) => {
    const globalIdx = startIdx + idx + 1;
    const isCai = (rec.cai || '').toUpperCase() === 'CAI';
    const caiBadge = isCai ? '<span class="sbi-badge badge-cai">CAI</span>' : '<span class="sbi-badge badge-not-cai">NOT CAI</span>';

    // Car type badge
    let carTypeBadge = '<span class="sbi-badge badge-non-lcgc">NON LCGC</span>';
    const ctUpper = (rec.car_type || '').toUpperCase();
    if (ctUpper.includes('HYBRID')) carTypeBadge = '<span class="sbi-badge badge-hybrid">HYBRID</span>';
    else if (ctUpper.includes('LCGC')) carTypeBadge = '<span class="sbi-badge badge-lcgc">LCGC</span>';

    // Judgement badge
    const jUpper = (rec.judgement_cust || '').toUpperCase();
    let jBadge = `<span class="sbi-badge badge-loss">${escapeHtml(rec.judgement_cust || '-')}</span>`;
    if (jUpper.includes('HOT')) jBadge = `<span class="sbi-badge badge-hot">HOT</span>`;
    else if (jUpper.includes('HIGH')) jBadge = `<span class="sbi-badge badge-high">HIGH</span>`;
    else if (jUpper.includes('MEDIUM')) jBadge = `<span class="sbi-badge badge-med">MEDIUM</span>`;
    else if (jUpper.includes('LOW')) jBadge = `<span class="sbi-badge badge-low">LOW</span>`;
    else if (jUpper.includes('LOSS')) jBadge = `<span class="sbi-badge badge-loss">POTENCIAL LOSS</span>`;
    else if (jUpper.includes('NEW')) jBadge = `<span class="sbi-badge badge-new">NEW CUST</span>`;

    // T-Care badge
    const isTcareActive = (rec.status_tcare || '').toUpperCase() === 'ACTIVE';
    const tcareBadge = isTcareActive
      ? '<span class="sbi-badge badge-tcare-active">ACTIVE</span>'
      : `<span class="sbi-badge badge-tcare-finish">${escapeHtml(rec.status_tcare || '-')}</span>`;

    // Milestones strip
    const ms10 = rec.cai_10k && !rec.cai_10k.toUpperCase().includes('NOT');
    const ms20 = rec.cai_20k && !rec.cai_20k.toUpperCase().includes('NOT');
    const ms30 = rec.cai_30k && !rec.cai_30k.toUpperCase().includes('NOT');
    const ms40 = rec.cai_40k && !rec.cai_40k.toUpperCase().includes('NOT');
    const ms50 = rec.cai_50k && !rec.cai_50k.toUpperCase().includes('NOT');
    const ms60 = rec.cai_60k && !rec.cai_60k.toUpperCase().includes('NOT');
    const ms70 = rec.cai_70k && !rec.cai_70k.toUpperCase().includes('NOT');

    const msHtml = `
      <div class="milestone-strip" title="10K: ${rec.cai_10k || '-'} | 20K: ${rec.cai_20k || '-'} | 30K: ${rec.cai_30k || '-'} | 40K: ${rec.cai_40k || '-'}">
        <span class="m-dot ${ms10 ? 'done' : ''}">10K</span>
        <span class="m-dot ${ms20 ? 'done' : ''}">20K</span>
        <span class="m-dot ${ms30 ? 'done' : ''}">30K</span>
        <span class="m-dot ${ms40 ? 'done' : ''}">40K</span>
        <span class="m-dot ${ms50 ? 'done' : ''}">50K</span>
        <span class="m-dot ${ms60 ? 'done' : ''}">60K</span>
        <span class="m-dot ${ms70 ? 'done' : ''}">70K</span>
      </div>
    `;

    // Phone / WA link
    let phone = (rec.no_wa || rec.telepon1 || rec.telepon2 || '').replace(/[^0-9]/g, '');
    if (phone.startsWith('0')) phone = '62' + phone.substring(1);
    else if (phone.startsWith('8')) phone = '62' + phone;

    const waBtn = phone ? `
      <a href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer" class="btn-sbi-action btn-wa-action" title="Hubungi WhatsApp (+${phone})">
        WA
      </a>
    ` : '';

    html += `
      <tr>
        <td style="text-align: center; color: #64748b; font-size: 11px;">${globalIdx}</td>
        <td>${caiBadge}</td>
        <td style="font-size: 11px; white-space: nowrap;">${escapeHtml(rec.month || '')} ${escapeHtml(rec.year || '')}</td>
        <td><strong style="color: #0f172a; font-family: monospace;">${escapeHtml(rec.plat_no || '-')}</strong></td>
        <td>
          <div style="font-weight: 600; color: #0f172a;">${escapeHtml(rec.nama || '-')}</div>
          <span style="font-size: 10.5px; color: #64748b;">${escapeHtml(rec.type_cust || 'Retail')}</span>
        </td>
        <td style="font-weight: 500;">${escapeHtml(rec.model || '-')}</td>
        <td>${carTypeBadge}</td>
        <td style="font-size: 11px; color: #334155;">${escapeHtml(rec.ss || '-')}</td>
        <td style="font-size: 11.5px;" title="${escapeHtml(rec.penggalian_mrs || '')}">
          ${escapeHtml(rec.notes_fu || '-')}
        </td>
        <td>${jBadge}</td>
        <td>${tcareBadge}</td>
        <td>${msHtml}</td>
        <td style="text-align: center; white-space: nowrap;">
          <button type="button" class="btn-sbi-action btn-sbi-detail" data-id="${rec.id}">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            Detail
          </button>
          ${waBtn}
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;

  // Add click handlers for detail buttons
  tbody.querySelectorAll('.btn-sbi-detail').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = parseInt(btn.getAttribute('data-id'), 10);
      const rec = sbiData.records.find(r => r.id === id);
      if (rec) openSbiDetailModal(rec);
    });
  });

  renderSbiPaginationButtons(sbiCurrentPage, totalPages);
}

function renderSbiPaginationButtons(curr, total) {
  const container = document.getElementById('sbi-pagination-buttons');
  if (!container) return;

  if (total <= 1) {
    container.innerHTML = '';
    return;
  }

  let html = `
    <button type="button" class="btn-sbi-page" ${curr === 1 ? 'disabled' : ''} data-p="${curr - 1}">
      ‹ Prev
    </button>
  `;

  const delta = 2;
  const left = curr - delta;
  const right = curr + delta;
  const range = [];

  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || (i >= left && i <= right)) {
      range.push(i);
    }
  }

  let last = 0;
  range.forEach(p => {
    if (last && p - last > 1) {
      html += `<span style="padding: 0 4px; color: #94a3b8;">…</span>`;
    }
    html += `
      <button type="button" class="btn-sbi-page ${p === curr ? 'active' : ''}" data-p="${p}">
        ${p}
      </button>
    `;
    last = p;
  });

  html += `
    <button type="button" class="btn-sbi-page" ${curr === total ? 'disabled' : ''} data-p="${curr + 1}">
      Next ›
    </button>
  `;

  container.innerHTML = html;

  container.querySelectorAll('.btn-sbi-page').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = parseInt(btn.getAttribute('data-p'), 10);
      if (p && p >= 1 && p <= total) {
        sbiCurrentPage = p;
        renderSbiTable();
        // Smooth scroll table container to top
        document.querySelector('.sbi-table-wrap')?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  });
}

function openSbiDetailModal(rec) {
  const modal = document.getElementById('sbi-detail-modal');
  const titleEl = document.getElementById('sbi-modal-title');
  const caiBadge = document.getElementById('sbi-modal-cai-badge');
  const jBadge = document.getElementById('sbi-modal-judgement-badge');
  const body = document.getElementById('sbi-modal-body-content');

  if (!modal || !body) return;

  if (titleEl) titleEl.textContent = `Detail Pelanggan: ${rec.nama || '-'} (${rec.plat_no || rec.vin})`;

  if (caiBadge) {
    const isCai = (rec.cai || '').toUpperCase() === 'CAI';
    caiBadge.textContent = isCai ? 'CAI (Datang Servis)' : 'NOT CAI';
    caiBadge.className = isCai ? 'sbi-badge badge-cai' : 'sbi-badge badge-not-cai';
  }

  if (jBadge) {
    jBadge.textContent = rec.judgement_cust || '-';
    const ju = (rec.judgement_cust || '').toUpperCase();
    if (ju.includes('HOT')) jBadge.className = 'sbi-badge badge-hot';
    else if (ju.includes('HIGH')) jBadge.className = 'sbi-badge badge-high';
    else if (ju.includes('LOSS')) jBadge.className = 'sbi-badge badge-loss';
    else jBadge.className = 'sbi-badge badge-med';
  }

  let phone = (rec.no_wa || rec.telepon1 || rec.telepon2 || '').replace(/[^0-9]/g, '');
  if (phone.startsWith('0')) phone = '62' + phone.substring(1);
  else if (phone.startsWith('8')) phone = '62' + phone;

  const waBtnHtml = phone ? `
    <a href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer" style="display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; font-size: 11px; background: #25d366; color: #ffffff; border-radius: 4px; text-decoration: none; font-weight: 700; margin-left: 8px;">
      WhatsApp Langsung
    </a>
  ` : '';

  body.innerHTML = `
    <!-- Seksi 1: Data Kendaraan & Dokumen -->
    <div class="sbi-detail-section">
      <div class="sbi-detail-section-title">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="1" y="3" width="22" height="13" rx="2"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
        1. Identitas Kendaraan &amp; Transaksi
      </div>
      <div class="sbi-detail-grid">
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Nomor Polisi</span>
          <span class="sbi-detail-val" style="font-size: 14px; font-family: monospace;">${escapeHtml(rec.plat_no || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Model Kendaraan</span>
          <span class="sbi-detail-val">${escapeHtml(rec.model || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Tipe Kendaraan (Car Type)</span>
          <span class="sbi-detail-val">${escapeHtml(rec.car_type || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Nomor VIN / Rangka</span>
          <span class="sbi-detail-val" style="font-family: monospace; font-size: 11.5px;">${escapeHtml(rec.vin || rec.nomor_rangka || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Tanggal Transaksi</span>
          <span class="sbi-detail-val">${escapeHtml(rec.tgl_transaksi || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Periode Servis (Bulan &amp; Tahun)</span>
          <span class="sbi-detail-val">${escapeHtml(rec.month || '-')} ${escapeHtml(rec.year || '')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Bulan CAI (SO Kedatangan)</span>
          <span class="sbi-detail-val">${escapeHtml(rec.bulan_cai_so || '-')}</span>
        </div>
      </div>
    </div>

    <!-- Seksi 2: Profil & Kontak Pelanggan -->
    <div class="sbi-detail-section">
      <div class="sbi-detail-section-title">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        2. Profil &amp; Informasi Kontak Pelanggan
      </div>
      <div class="sbi-detail-grid">
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Nama Pelanggan</span>
          <span class="sbi-detail-val">${escapeHtml(rec.nama || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Segmentasi Pelanggan (Type Cust)</span>
          <span class="sbi-detail-val">${escapeHtml(rec.type_cust || 'Retail')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Telepon 1 &amp; WhatsApp</span>
          <span class="sbi-detail-val">${escapeHtml(rec.no_wa || rec.telepon1 || '-')} ${waBtnHtml}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Telepon 2 / 3</span>
          <span class="sbi-detail-val">${escapeHtml(rec.telepon2 || rec.telepon3 || '-')}</span>
        </div>
        <div class="sbi-detail-item" style="grid-column: span 2;">
          <span class="sbi-detail-label">Alamat Lengkap</span>
          <span class="sbi-detail-val">${escapeHtml(rec.alamat || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Kabupaten / Kota</span>
          <span class="sbi-detail-val">${escapeHtml(rec.kab || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Ring Area Tempat Tinggal</span>
          <span class="sbi-detail-val">${escapeHtml(rec.ring_area || '-')}</span>
        </div>
      </div>
    </div>

    <!-- Seksi 3: Aktivitas Follow Up & Interaksi Sales -->
    <div class="sbi-detail-section">
      <div class="sbi-detail-section-title">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
        3. Aktivitas Follow Up, Sales &amp; MRS
      </div>
      <div class="sbi-detail-grid">
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Service Sales (SS)</span>
          <span class="sbi-detail-val" style="color: #2563eb;">${escapeHtml(rec.ss || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Sales Person</span>
          <span class="sbi-detail-val">${escapeHtml(rec.sales_person || rec.sales || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Metode Follow Up</span>
          <span class="sbi-detail-val">${escapeHtml(rec.fu_by || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Tanggal Follow Up</span>
          <span class="sbi-detail-val">${escapeHtml(rec.tgl_fu || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Status Keterangan FU</span>
          <span class="sbi-detail-val">${escapeHtml(rec.ket_fu || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Hasil Follow Up (Notes)</span>
          <span class="sbi-detail-val">${escapeHtml(rec.notes_fu || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Potensi Sales</span>
          <span class="sbi-detail-val">${escapeHtml(rec.potency_sales || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">CAI To Dealer Tujuan</span>
          <span class="sbi-detail-val">${escapeHtml(rec.cai_to_dealer || '-')}</span>
        </div>
        <div class="sbi-detail-item" style="grid-column: span 2;">
          <span class="sbi-detail-label">Hasil Penggalian Keterangan MRS</span>
          <span class="sbi-detail-val" style="background: #f8fafc; padding: 8px; border-radius: 4px; border: 1px solid #e2e8f0;">${escapeHtml(rec.penggalian_mrs || '-')}</span>
        </div>
      </div>
    </div>

    <!-- Seksi 4: Program, Habit & Loyalitas -->
    <div class="sbi-detail-section">
      <div class="sbi-detail-section-title">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        4. Program T-Care, Habit Servis &amp; Judgement
      </div>
      <div class="sbi-detail-grid">
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Status Program T-Care</span>
          <span class="sbi-detail-val">${escapeHtml(rec.status_tcare || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Judgement Pelanggan</span>
          <span class="sbi-detail-val" style="color: #b91c1c;">${escapeHtml(rec.judgement_cust || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Habit Ring Area Servis</span>
          <span class="sbi-detail-val">${escapeHtml(rec.habit_ring_area || '-')}</span>
        </div>
        <div class="sbi-detail-item">
          <span class="sbi-detail-label">Habit Dealer Servis (Bengkel Langganan)</span>
          <span class="sbi-detail-val">${escapeHtml(rec.habit_dealer || '-')}</span>
        </div>
      </div>
    </div>

    <!-- Seksi 5: Riwayat Servis Berkala Kiara Condong -->
    <div class="sbi-detail-section">
      <div class="sbi-detail-section-title">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
        5. Riwayat Servis Berkala di Kiara Condong (10K – 70K)
      </div>
      <div class="sbi-milestone-grid">
        ${renderMsCard('10K', rec.cai_10k)}
        ${renderMsCard('20K', rec.cai_20k)}
        ${renderMsCard('30K', rec.cai_30k)}
        ${renderMsCard('40K', rec.cai_40k)}
        ${renderMsCard('50K', rec.cai_50k)}
        ${renderMsCard('60K', rec.cai_60k)}
        ${renderMsCard('70K', rec.cai_70k)}
      </div>
    </div>
  `;

  modal.style.display = 'flex';
}

function renderMsCard(label, val) {
  const isDone = val && !val.toUpperCase().includes('NOT') && !val.includes('-');
  return `
    <div class="sbi-ms-card ${isDone ? 'ms-active' : ''}">
      <div class="sbi-ms-label">${label}</div>
      <div class="sbi-ms-date">${escapeHtml(val || 'NOT CAI')}</div>
    </div>
  `;
}

function exportSbiCsv() {
  if (!sbiFilteredRecords || sbiFilteredRecords.length === 0) {
    alert('Tidak ada data terfilter untuk diekspor.');
    return;
  }

  const cols = [
    'id', 'cai', 'year', 'month', 'plat_no', 'nama', 'type_cust', 'model', 'car_type',
    'vin', 'telepon1', 'no_wa', 'alamat', 'kab', 'ss', 'sales_person', 'fu_by', 'tgl_fu',
    'notes_fu', 'penggalian_mrs', 'potency_sales', 'status_tcare', 'ring_area',
    'cai_10k', 'cai_20k', 'cai_30k', 'cai_40k', 'cai_50k', 'cai_60k', 'cai_70k',
    'habit_dealer', 'judgement_cust'
  ];

  let csv = cols.map(c => `"${c.toUpperCase()}"`).join(',') + '\n';

  sbiFilteredRecords.forEach(r => {
    const row = cols.map(c => `"${String(r[c] || '').replace(/"/g, '""')}"`);
    csv += row.join(',') + '\n';
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sbi_data_kiaracondong_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function syncSbiFromLiveSheet() {
  const syncBtn = document.getElementById('btn-sync-sbi-sheet');
  const spinIcon = document.getElementById('sbi-sync-spin-icon');
  const label = document.getElementById('sbi-sync-label');

  if (syncBtn) syncBtn.disabled = true;
  if (spinIcon) spinIcon.style.animation = 'spin 0.8s linear infinite';
  if (label) label.textContent = 'Menyinkronkan...';

  try {
    let syncedLive = false;
    const sheetId = '1b60d-JO50LU4KyywuULokmDIU7z3Ts_1';
    const gid = '457735933';
    const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&gid=${gid}&t=${Date.now()}`;
    const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}&t=${Date.now()}`;

    for (const url of [gvizUrl, exportUrl]) {
      try {
        const resp = await fetch(url);
        if (resp.ok) {
          const csvText = await resp.text();
          if (csvText && csvText.length > 5000 && csvText.includes('VIN')) {
            const parsed = parseSbiClientCsv(csvText);
            if (parsed && parsed.records && parsed.records.length > 0) {
              const ryanRecords = parsed.records.filter(r => {
                const ss = String(r.ss || '').toUpperCase();
                return (ss.includes('FERY') || ss.includes('RYAN')) && (r.year === '2024' || r.year === '2025' || r.year === '2026');
              });
              if (ryanRecords.length > 0) {
                sbiData = {
                  meta: {
                    total_records: ryanRecords.length,
                    last_synced: new Date().toISOString(),
                    source: 'Google Spreadsheet Live'
                  },
                  records: ryanRecords
                };
                syncedLive = true;
                break;
              }
            }
          }
        }
      } catch (fetchErr) {
        console.warn('Gagal fetch live sheet via', url, fetchErr);
      }
    }

    if (!syncedLive) {
      sbiData = null;
      await loadSbiData(true);
    } else {
      renderSbi();
    }

    const currentYearRecs = (sbiData?.records || []).filter(r => String(r.year) === String(sbiActiveYear || '2026'));
    const octCount = currentYearRecs.filter(r => (r.month || '').toUpperCase() === 'OCTOBER').length;
    const novCount = currentYearRecs.filter(r => (r.month || '').toUpperCase() === 'NOVEMBER').length;
    const msg = `Sinkronisasi Data SBI Berhasil! Terdata ${currentYearRecs.length} unit tahun ${sbiActiveYear || '2026'} (Oktober: ${octCount} Unit, November: ${novCount} Unit).`;
    if (typeof showFloatingToast === 'function') {
      showFloatingToast(msg, 'success');
    } else {
      alert(msg);
    }
  } catch (err) {
    console.error('Error saat sync SBI:', err);
    alert('Gagal menyinkronkan data SBI: ' + err.message);
  } finally {
    if (syncBtn) syncBtn.disabled = false;
    if (spinIcon) spinIcon.style.animation = '';
    if (label) label.textContent = 'Sinkronkan Sheet SBI';
  }
}

// ==========================================================================
// SBI YEAR-OVER-YEAR & MULTI-YEAR COMPARISON
// ==========================================================================
let sbiCompareBaseYear = '2025';
let sbiCompareTargetYear = '2026';
let sbiCompareMonthFilter = 'all';
let sbiCompareMonthlyMetric = 'cai'; // 'cai' or 'dec'
// sbiCompareEventsInitialized declared at line 10

const sbiMonthFilterMap = {
  'all': [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  'ytd': [1, 2, 3, 4, 5, 6, 7, 8, 9],
  'Q1': [1, 2, 3],
  'Q2': [4, 5, 6],
  'Q3': [7, 8, 9],
  'H1': [1, 2, 3, 4, 5, 6]
};

const sbiMonthLabels = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'
];

function initSbiCompareEvents() {
  if (sbiCompareEventsInitialized) return;
  sbiCompareEventsInitialized = true;

  // Preset Buttons
  document.querySelectorAll('.btn-sbi-preset[data-sbi-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btn-sbi-preset[data-sbi-preset]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const preset = btn.getAttribute('data-sbi-preset');
      if (preset === '2024-2025') {
        sbiCompareBaseYear = '2024';
        sbiCompareTargetYear = '2025';
      } else if (preset === '2025-2026') {
        sbiCompareBaseYear = '2025';
        sbiCompareTargetYear = '2026';
        if (sbiCompareMonthFilter === 'all') sbiCompareMonthFilter = 'ytd';
      } else if (preset === '2024-2026') {
        sbiCompareBaseYear = '2024';
        sbiCompareTargetYear = '2026';
        if (sbiCompareMonthFilter === 'all') sbiCompareMonthFilter = 'ytd';
      }

      const selBase = document.getElementById('sbi-compare-base-year');
      const selTarget = document.getElementById('sbi-compare-target-year');
      const selMonth = document.getElementById('sbi-compare-month-filter');
      if (selBase) selBase.value = sbiCompareBaseYear;
      if (selTarget) selTarget.value = sbiCompareTargetYear;
      if (selMonth) selMonth.value = sbiCompareMonthFilter;

      renderSbiComparison();
    });
  });

  // Base Year Select
  const selBase = document.getElementById('sbi-compare-base-year');
  if (selBase) {
    selBase.addEventListener('change', () => {
      sbiCompareBaseYear = selBase.value;
      updateSbiPresetActiveState();
      renderSbiComparison();
    });
  }

  // Target Year Select
  const selTarget = document.getElementById('sbi-compare-target-year');
  if (selTarget) {
    selTarget.addEventListener('change', () => {
      sbiCompareTargetYear = selTarget.value;
      updateSbiPresetActiveState();
      renderSbiComparison();
    });
  }

  // Month Period Filter Select
  const selMonth = document.getElementById('sbi-compare-month-filter');
  if (selMonth) {
    selMonth.addEventListener('change', () => {
      sbiCompareMonthFilter = selMonth.value;
      renderSbiComparison();
    });
  }

  // Monthly Metric Toggle (CAI vs DEC)
  const btnCai = document.getElementById('btn-sbi-cmp-metric-cai');
  const btnDec = document.getElementById('btn-sbi-cmp-metric-dec');
  if (btnCai && btnDec) {
    btnCai.addEventListener('click', () => {
      btnCai.classList.add('active');
      btnDec.classList.remove('active');
      sbiCompareMonthlyMetric = 'cai';
      renderSbiCompareMonthlyChart();
    });
    btnDec.addEventListener('click', () => {
      btnDec.classList.add('active');
      btnCai.classList.remove('active');
      sbiCompareMonthlyMetric = 'dec';
      renderSbiCompareMonthlyChart();
    });
  }
}

function updateSbiPresetActiveState() {
  const currentPair = `${sbiCompareBaseYear}-${sbiCompareTargetYear}`;
  document.querySelectorAll('.btn-sbi-preset[data-sbi-preset]').forEach(btn => {
    if (btn.getAttribute('data-sbi-preset') === currentPair) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

function getSbiRecordsForFilter(year, monthFilter) {
  if (!sbiData || !sbiData.records) return [];
  const allowed = sbiMonthFilterMap[monthFilter] || sbiMonthFilterMap['all'];
  return sbiData.records.filter(r => {
    const isRyan = (r.ss || '').toUpperCase().includes('FERYANTO') || (r.ss || '').toUpperCase().includes('RYAN');
    if (!isRyan) return false;
    if (String(r.year) !== String(year)) return false;
    const mNum = parseInt(r.month_num, 10);
    return allowed.includes(mNum);
  });
}

function computeSbiRecordMetrics(records) {
  const dec = records.length;
  let cai = 0;
  let hybrid = 0;
  let nonLcgc = 0;
  let lcgc = 0;
  let hot = 0;
  let high = 0;
  let med = 0;
  let low = 0;
  let potLoss = 0;
  let newCust = 0;
  let retail = 0;
  let fleet = 0;
  let tcare = 0;
  let ssFery = 0;
  let ssAdrian = 0;
  let ssCaisar = 0;
  let ssAlvin = 0;
  let ring1 = 0;

  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    const c = String(r.cai || '').toUpperCase();
    if (c === 'CAI') cai++;

    const car = String(r.car_type || '').toUpperCase();
    if (car.includes('HYBRID')) hybrid++;
    if (car.includes('NON LCGC')) nonLcgc++;
    else if (car === 'LCGC') lcgc++;

    const j = String(r.judgement_cust || '').toUpperCase();
    if (j === 'HOT') hot++;
    else if (j === 'HIGH') high++;
    else if (j === 'MEDIUM') med++;
    else if (j === 'LOW') low++;
    if (j.includes('LOSS')) potLoss++;
    if (j.includes('NEW CUST')) newCust++;

    const tc = String(r.type_cust || '').toUpperCase();
    if (tc.includes('RETAIL')) retail++;
    else if (tc.includes('FLEET')) fleet++;

    if (String(r.status_tcare || '').toUpperCase() === 'ACTIVE') tcare++;

    const s = String(r.ss || '').toUpperCase();
    if (s.includes('FERYANTO')) ssFery++;
    else if (s.includes('ADRIAN')) ssAdrian++;
    else if (s.includes('CAISARIVA')) ssCaisar++;
    else if (s.includes('ALVIN')) ssAlvin++;

    const ring = String(r.ring_area || '').toUpperCase();
    if (ring.includes('RING 1')) ring1++;
  }

  const notCai = dec - cai;
  const caiRate = dec > 0 ? (cai / dec * 100) : 0;
  const hybPct = dec > 0 ? (hybrid / dec * 100) : 0;

  return {
    dec, cai, notCai, caiRate,
    hybrid, hybPct, nonLcgc, lcgc,
    hot, high, med, low, potLoss, newCust,
    retail, fleet, tcare,
    ssFery, ssAdrian, ssCaisar, ssAlvin, ring1
  };
}

function formatSbiDelta(baseVal, targetVal, isRate = false, inverse = false) {
  const diff = targetVal - baseVal;
  let pctChange = 0;
  if (baseVal > 0) {
    pctChange = (diff / baseVal) * 100;
  } else if (targetVal > 0) {
    pctChange = 100;
  }

  let trend = 'flat';
  let badgeText = '— STABIL';

  if (Math.abs(diff) < 0.05) {
    trend = 'flat';
    badgeText = '— STABIL';
  } else if (diff > 0) {
    trend = inverse ? 'down' : 'up';
    badgeText = `▲ NAIK ${isRate ? diff.toFixed(1) + '%' : Math.abs(pctChange).toFixed(1) + '%'}`;
  } else {
    trend = inverse ? 'up' : 'down';
    badgeText = `▼ TURUN ${isRate ? Math.abs(diff).toFixed(1) + '%' : Math.abs(pctChange).toFixed(1) + '%'}`;
  }

  const diffStr = isRate
    ? (diff >= 0 ? `+${diff.toFixed(1)} ppt` : `${diff.toFixed(1)} ppt`)
    : (diff >= 0 ? `+${Math.round(diff).toLocaleString('id-ID')} Unit` : `${Math.round(diff).toLocaleString('id-ID')} Unit`);

  const pctStr = (diff >= 0 ? '+' : '') + pctChange.toFixed(1) + '%';

  return { diff, pctChange, diffStr, pctStr, trend, badgeText };
}

function renderSbiComparison() {
  if (!sbiData || !sbiData.records) return;

  const baseRecs = getSbiRecordsForFilter(sbiCompareBaseYear, sbiCompareMonthFilter);
  const targetRecs = getSbiRecordsForFilter(sbiCompareTargetYear, sbiCompareMonthFilter);

  const mBase = computeSbiRecordMetrics(baseRecs);
  const mTarget = computeSbiRecordMetrics(targetRecs);

  // 1. Update Labels
  const chartMLabel = document.getElementById('sbi-cmp-chart-m-label');
  if (chartMLabel) chartMLabel.textContent = `${sbiCompareBaseYear} vs ${sbiCompareTargetYear}`;

  const chartKLabel = document.getElementById('sbi-cmp-chart-k-label');
  if (chartKLabel) chartKLabel.textContent = `${sbiCompareBaseYear} vs ${sbiCompareTargetYear}`;

  const tblLabel = document.getElementById('sbi-cmp-tbl-label');
  if (tblLabel) {
    const pMap = {
      'all': 'Semua Bulan / 1 Tahun Penuh',
      'ytd': 'Januari s/d September (YTD)',
      'Q1': 'Kuartal 1 (Jan - Mar)',
      'Q2': 'Kuartal 2 (Apr - Jun)',
      'Q3': 'Kuartal 3 (Jul - Sep)',
      'H1': 'Semester 1 (Jan - Jun)'
    };
    tblLabel.textContent = `Tahun ${sbiCompareBaseYear} ke ${sbiCompareTargetYear} • ${pMap[sbiCompareMonthFilter] || 'Semua Bulan'}`;
  }

  const thBase = document.getElementById('th-sbi-cmp-base');
  if (thBase) thBase.textContent = `Tahun ${sbiCompareBaseYear}`;

  const thTarget = document.getElementById('th-sbi-cmp-target');
  if (thTarget) thTarget.textContent = `Tahun ${sbiCompareTargetYear}`;

  // 2. Update 5 Hero Delta Cards
  const setElemText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  const setBadge = (id, deltaObj) => {
    const el = document.getElementById(id);
    if (el) {
      el.className = `sbi-trend-badge ${deltaObj.trend}`;
      el.textContent = deltaObj.badgeText;
    }
  };

  // A. Potensi DEC
  const dDec = formatSbiDelta(mBase.dec, mTarget.dec);
  setElemText('sbi-cmp-dec-target', mTarget.dec.toLocaleString('id-ID'));
  setElemText('sbi-cmp-dec-base', mBase.dec.toLocaleString('id-ID'));
  setElemText('sbi-cmp-dec-diff', dDec.diffStr);
  setBadge('sbi-cmp-dec-badge', dDec);

  // B. Realisasi Datang CAI
  const dCai = formatSbiDelta(mBase.cai, mTarget.cai);
  setElemText('sbi-cmp-cai-target', mTarget.cai.toLocaleString('id-ID'));
  setElemText('sbi-cmp-cai-base', mBase.cai.toLocaleString('id-ID'));
  setElemText('sbi-cmp-cai-diff', dCai.diffStr);
  setBadge('sbi-cmp-cai-badge', dCai);

  // C. Rasio Kehadiran (% CAI)
  const dRate = formatSbiDelta(mBase.caiRate, mTarget.caiRate, true);
  setElemText('sbi-cmp-rate-target', mTarget.caiRate.toFixed(1) + '%');
  setElemText('sbi-cmp-rate-base', mBase.caiRate.toFixed(1) + '%');
  setElemText('sbi-cmp-rate-diff', dRate.diffStr);
  setBadge('sbi-cmp-rate-badge', dRate);

  // D. Unit Hybrid
  const dHyb = formatSbiDelta(mBase.hybrid, mTarget.hybrid);
  setElemText('sbi-cmp-hyb-target', mTarget.hybrid.toLocaleString('id-ID'));
  setElemText('sbi-cmp-hyb-base', mBase.hybrid.toLocaleString('id-ID'));
  setElemText('sbi-cmp-hyb-diff', dHyb.diffStr);
  setBadge('sbi-cmp-hyb-badge', dHyb);

  // E. Pelanggan HOT
  const dHot = formatSbiDelta(mBase.hot, mTarget.hot);
  setElemText('sbi-cmp-hot-target', mTarget.hot.toLocaleString('id-ID'));
  setElemText('sbi-cmp-hot-base', mBase.hot.toLocaleString('id-ID'));
  setElemText('sbi-cmp-hot-diff', dHot.diffStr);
  setBadge('sbi-cmp-hot-badge', dHot);

  // 3. Render Charts
  renderSbiCompareMonthlyChart();
  renderSbiCompareMetricsChart(mBase, mTarget);

  // 4. Render Table Matrix
  renderSbiCompareTable(mBase, mTarget);
}

function renderSbiCompareMonthlyChart() {
  const canvas = document.getElementById('chart-sbi-compare-monthly');
  if (!canvas) return;

  if (sbiChartInstances.compareMonthly) {
    sbiChartInstances.compareMonthly.destroy();
  }

  const allowedMonths = sbiMonthFilterMap[sbiCompareMonthFilter] || sbiMonthFilterMap['all'];
  const labels = allowedMonths.map(m => sbiMonthLabels[m - 1]);

  const baseMonthly = new Array(allowedMonths.length).fill(0);
  const targetMonthly = new Array(allowedMonths.length).fill(0);

  if (sbiData && sbiData.records) {
    sbiData.records.forEach(r => {
      const yr = String(r.year);
      const mNum = parseInt(r.month_num, 10);
      const mIdx = allowedMonths.indexOf(mNum);
      if (mIdx === -1) return;

      const isCai = String(r.cai || '').toUpperCase() === 'CAI';
      const val = (sbiCompareMonthlyMetric === 'cai') ? (isCai ? 1 : 0) : 1;

      if (yr === sbiCompareBaseYear) {
        baseMonthly[mIdx] += val;
      } else if (yr === sbiCompareTargetYear) {
        targetMonthly[mIdx] += val;
      }
    });
  }

  const metricTitle = sbiCompareMonthlyMetric === 'cai' ? 'Realisasi CAI' : 'Potensi DEC';

  sbiChartInstances.compareMonthly = new Chart(canvas, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [
        {
          label: `${metricTitle} ${sbiCompareBaseYear}`,
          data: baseMonthly,
          borderColor: '#64748b',
          backgroundColor: 'rgba(100, 116, 139, 0.15)',
          borderWidth: 2,
          borderDash: [5, 4],
          pointBackgroundColor: '#64748b',
          pointRadius: 4,
          pointHoverRadius: 6,
          tension: 0.25,
          fill: false
        },
        {
          label: `${metricTitle} ${sbiCompareTargetYear}`,
          data: targetMonthly,
          borderColor: sbiCompareMonthlyMetric === 'cai' ? '#059669' : '#2563eb',
          backgroundColor: sbiCompareMonthlyMetric === 'cai' ? 'rgba(5, 150, 105, 0.1)' : 'rgba(37, 99, 235, 0.1)',
          borderWidth: 2.5,
          pointBackgroundColor: sbiCompareMonthlyMetric === 'cai' ? '#059669' : '#2563eb',
          pointRadius: 4.5,
          pointHoverRadius: 7,
          tension: 0.25,
          fill: true
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top', labels: { boxWidth: 12, font: { size: 10.5, weight: '700' } } },
        tooltip: {
          callbacks: {
            afterBody: (items) => {
              if (items.length >= 2) {
                const bVal = items[0].raw || 0;
                const tVal = items[1].raw || 0;
                const diff = tVal - bVal;
                const pct = bVal > 0 ? ((diff / bVal) * 100).toFixed(1) + '%' : (tVal > 0 ? '+100%' : '0%');
                return `\nSelisih: ${diff >= 0 ? '+' : ''}${diff} Unit (${diff >= 0 ? '+' : ''}${pct})`;
              }
              return '';
            }
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: '#f1f5f9' },
          ticks: { font: { size: 10 } }
        },
        x: {
          grid: { display: false },
          ticks: { font: { size: 10, weight: '600' } }
        }
      }
    }
  });
}

function renderSbiCompareMetricsChart(mBase, mTarget) {
  const canvas = document.getElementById('chart-sbi-compare-metrics');
  if (!canvas) return;

  if (sbiChartInstances.compareMetrics) {
    sbiChartInstances.compareMetrics.destroy();
  }

  const metricLabels = ['Potensi DEC', 'Datang CAI', 'Hybrid HEV', 'Pelanggan HOT', 'Non-LCGC', 'Retail', 'T-Care Aktif'];
  const baseData = [mBase.dec, mBase.cai, mBase.hybrid, mBase.hot, mBase.nonLcgc, mBase.retail, mBase.tcare];
  const targetData = [mTarget.dec, mTarget.cai, mTarget.hybrid, mTarget.hot, mTarget.nonLcgc, mTarget.retail, mTarget.tcare];

  sbiChartInstances.compareMetrics = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: metricLabels,
      datasets: [
        {
          label: `Tahun ${sbiCompareBaseYear}`,
          data: baseData,
          backgroundColor: 'rgba(148, 163, 184, 0.85)',
          borderColor: '#94a3b8',
          borderWidth: 1,
          borderRadius: 4
        },
        {
          label: `Tahun ${sbiCompareTargetYear}`,
          data: targetData,
          backgroundColor: 'rgba(37, 99, 235, 0.85)',
          borderColor: '#1d4ed8',
          borderWidth: 1,
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', labels: { boxWidth: 12, font: { size: 10.5, weight: '700' } } },
        tooltip: {
          callbacks: {
            afterBody: (items) => {
              if (items.length >= 2) {
                const bVal = items[0].raw || 0;
                const tVal = items[1].raw || 0;
                const diff = tVal - bVal;
                const pct = bVal > 0 ? ((diff / bVal) * 100).toFixed(1) + '%' : (tVal > 0 ? '+100%' : '0%');
                return `\nSelisih: ${diff >= 0 ? '+' : ''}${diff} Unit (${diff >= 0 ? '+' : ''}${pct})`;
              }
              return '';
            }
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: '#f1f5f9' },
          ticks: { font: { size: 10 } }
        },
        x: {
          grid: { display: false },
          ticks: { font: { size: 9.5, weight: '600' } }
        }
      }
    }
  });
}

function renderSbiCompareTable(mBase, mTarget) {
  const tbody = document.getElementById('sbi-compare-tbody');
  if (!tbody) return;

  const rows = [
    // Section 1: Volume & Kehadiran Servis
    {
      category: 'VOLUME & REALISASI SERVIS',
      icon: '🎯',
      name: 'Total Potensi Servis (DEC)',
      base: mBase.dec,
      target: mTarget.dec,
      isRate: false,
      unit: 'Unit',
      note: 'Total unit yang terjadwal servis berkala dalam database SBI'
    },
    {
      icon: '✅',
      name: 'Realisasi Hadir Servis (CAI)',
      base: mBase.cai,
      target: mTarget.cai,
      isRate: false,
      unit: 'Unit',
      note: 'Unit yang berhasil datang dan melakukan servis di bengkel'
    },
    {
      icon: '⏳',
      name: 'Belum Hadir Servis (NOT CAI)',
      base: mBase.notCai,
      target: mTarget.notCai,
      isRate: false,
      inverse: true,
      unit: 'Unit',
      note: 'Unit belum hadir / tertunda; angka lebih rendah menunjukkan efisiensi follow-up'
    },
    {
      icon: '📈',
      name: 'Tingkat Kehadiran (% CAI / Acv)',
      base: mBase.caiRate,
      target: mTarget.caiRate,
      isRate: true,
      unit: '%',
      note: 'Persentase keberhasilan konversi potensi DEC menjadi realisasi servis'
    },

    // Section 2: Elektrifikasi & Karakter Unit
    {
      category: 'ELEKTRIFIKASI & KATEGORI KENDARAAN',
      icon: '⚡',
      name: 'Unit Hybrid Electric (HEV)',
      base: mBase.hybrid,
      target: mTarget.hybrid,
      isRate: false,
      unit: 'Unit',
      note: 'Kendaraan elektrifikasi Toyota (Innova Zenix, Yaris Cross HEV, dll)'
    },
    {
      icon: '🔋',
      name: 'Pangsa Hybrid (% dari Total Potensi)',
      base: mBase.hybPct,
      target: mTarget.hybPct,
      isRate: true,
      unit: '%',
      note: 'Proporsi adopsi kendaraan ramah lingkungan di portofolio SBI'
    },
    {
      icon: '🚙',
      name: 'Unit Non-LCGC',
      base: mBase.nonLcgc,
      target: mTarget.nonLcgc,
      isRate: false,
      unit: 'Unit',
      note: 'Kendaraan segmen menengah-atas (Avanza, Veloz, Rush, Innova, Fortuner)'
    },
    {
      icon: '🚗',
      name: 'Unit LCGC (Calya & Agya)',
      base: mBase.lcgc,
      target: mTarget.lcgc,
      isRate: false,
      unit: 'Unit',
      note: 'Kendaraan segmen entry level / LCGC'
    },

    // Section 3: Segmentasi Loyalitas (Judgement TAM)
    {
      category: 'SEGMENTASI LOYALITAS PELANGGAN (TAM)',
      icon: '🔥',
      name: 'Pelanggan HOT (Loyal KC)',
      base: mBase.hot,
      target: mTarget.hot,
      isRate: false,
      unit: 'Unit',
      note: 'Pelanggan paling loyal dan selalu servis di Tunas Kiaracondong'
    },
    {
      icon: '⭐',
      name: 'Pelanggan HIGH (Potensi Tinggi)',
      base: mBase.high,
      target: mTarget.high,
      isRate: false,
      unit: 'Unit',
      note: 'Pelanggan dengan rekam jejak loyalitas servis yang kuat'
    },
    {
      icon: '🟡',
      name: 'Pelanggan MEDIUM (Peluang Retensi)',
      base: mBase.med,
      target: mTarget.med,
      isRate: false,
      unit: 'Unit',
      note: 'Pelanggan potensial yang membutuhkan pendekatan pengingat servis'
    },
    {
      icon: '⚠️',
      name: 'Resiko Churn (Potencial Loss)',
      base: mBase.potLoss,
      target: mTarget.potLoss,
      isRate: false,
      inverse: true,
      unit: 'Unit',
      note: 'Pelanggan berisiko pindah bengkel; penurunan angka berarti retensi membaik'
    },
    {
      icon: '🌱',
      name: 'Pelanggan Baru (New Cust Potency)',
      base: mBase.newCust,
      target: mTarget.newCust,
      isRate: false,
      unit: 'Unit',
      note: 'Pelanggan baru pertama kali terdata dalam database SBI'
    },

    // Section 4: Segmen Pelanggan & T-Care
    {
      category: 'SEGMEN PELANGGAN & PROGRAM T-CARE',
      icon: '👤',
      name: 'Pelanggan Retail (Perorangan)',
      base: mBase.retail,
      target: mTarget.retail,
      isRate: false,
      unit: 'Unit',
      note: 'Pemilik mobil pribadi perorangan'
    },
    {
      icon: '🏢',
      name: 'Pelanggan Fleet (Armada / Perusahaan)',
      base: mBase.fleet,
      target: mTarget.fleet,
      isRate: false,
      unit: 'Unit',
      note: 'Kendaraan operasional perusahaan & instansi'
    },
    {
      icon: '🛡️',
      name: 'Program T-Care (Status ACTIVE)',
      base: mBase.tcare,
      target: mTarget.tcare,
      isRate: false,
      unit: 'Unit',
      note: 'Kendaraan yang memiliki hak gratis servis berkala T-Care aktif'
    },

    // Section 5: Service Advisor (SS)
    {
      category: 'PERFORMA SERVICE ADVISOR (SS)',
      icon: '👨‍🔧',
      name: 'SS Feryanto',
      base: mBase.ssFery,
      target: mTarget.ssFery,
      isRate: false,
      unit: 'Unit',
      note: 'Volume penanganan follow-up dan penerimaan oleh SS Feryanto'
    },


    // Section 6: Zonasi Wilayah
    {
      category: 'ZONASI WILAYAH PELANGGAN',
      icon: '📍',
      name: 'Ring 1 (Wilayah Inti Bengkel KC)',
      base: mBase.ring1,
      target: mTarget.ring1,
      isRate: false,
      unit: 'Unit',
      note: 'Pelanggan berdomisili paling dekat dengan bengkel Tunas Kiaracondong'
    }
  ];

  let html = '';
  let currentCat = '';

  rows.forEach(r => {
    if (r.category && r.category !== currentCat) {
      currentCat = r.category;
      html += `
        <tr style="background: #f8fafc; border-top: 1.5px solid #e2e8f0; border-bottom: 1.5px solid #e2e8f0;">
          <td colspan="7" style="font-size: 11px; font-weight: 800; color: #1e293b; letter-spacing: 0.5px; padding: 7px 12px; text-transform: uppercase;">
            ${currentCat}
          </td>
        </tr>
      `;
    }

    const d = formatSbiDelta(r.base, r.target, r.isRate, r.inverse);
    const baseDisplay = r.isRate ? r.base.toFixed(1) + '%' : r.base.toLocaleString('id-ID');
    const targetDisplay = r.isRate ? r.target.toFixed(1) + '%' : r.target.toLocaleString('id-ID');
    const diffColor = d.trend === 'up' ? '#15803d' : (d.trend === 'down' ? '#b91c1c' : '#475569');

    html += `
      <tr>
        <td style="font-weight: 600; color: #0f172a;">
          <span style="margin-right: 6px;">${r.icon}</span>${r.name}
        </td>
        <td style="font-weight: 700; color: #475569;">${baseDisplay}</td>
        <td style="font-weight: 800; color: #0f172a;">${targetDisplay}</td>
        <td style="font-weight: 800; color: ${diffColor};">${d.diffStr}</td>
        <td style="font-weight: 700; color: ${diffColor};">${d.pctStr}</td>
        <td style="text-align: center;">
          <span class="sbi-trend-badge ${d.trend}">${d.badgeText}</span>
        </td>
        <td style="font-size: 11px; color: #64748b; line-height: 1.35;">${r.note}</td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

function renderSbi() {
  if (!sbiData) return;
  initSbiEvents();
  initSbiCompareEvents();
  updateSbiMonthPillBadges();
  renderSbiComparison();
  applySbiFiltersAndRender();
}

if (typeof window !== 'undefined') {
  window.loadSbiData = loadSbiData;
  window.renderSbi = renderSbi;
}


// ==========================================================================
// 

// Auto load SBI data when DOM is ready or pane is shown
document.addEventListener('DOMContentLoaded', () => {
  loadSbiData().catch(e => console.warn('SBI Load error:', e));

  // Connect with tab switcher
  const sbiTabBtn = document.querySelector('[data-target="pane-sbi"]');
  if (sbiTabBtn) {
    sbiTabBtn.addEventListener('click', () => {
      setTimeout(() => {
        if (!sbiData) {
          loadSbiData();
        } else {
          renderSbi();
        }
      }, 50);
    });
  }
});
