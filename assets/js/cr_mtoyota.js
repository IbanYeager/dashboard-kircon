/**
 * cr_mtoyota.js - Modul M-Toyota (Sales Only) di Dashboard CR
 * Sumber data: /api/one-account (Sheet 9_ONE_ACCOUNT_ID / Sales VDO) dengan fallback ../data/one_account_data.json
 */
(function () {
  'use strict';

  let oaData = null;
  let chartMonthly = null;
  let chartStatus = null;

  const SALES_SPV_MAP = {
    'REGYAWAN KURNIA': 'FERYANTO', 'RAHMAWATI': 'FERYANTO', 'ERICK JANUAR LISAPALY': 'FERYANTO',
    'YANI ANDRIYANI': 'FERYANTO', 'JAJANG NURJAMAN': 'FERYANTO', 'DENO': 'FERYANTO',
    'DENI ALFIAN': 'FERYANTO', 'GALIH HARISTIANTO': 'FERYANTO', 'JUARNA KARMAN PUTRA': 'FERYANTO',
    'DADAN DARMADI': 'FERYANTO', 'FANI PERMANI': 'FERYANTO', 'NOFIA NURIFAH': 'FERYANTO',
    'REZA PAHLEVI PUTRA PRIBADI': 'FERYANTO', 'SENOAJI': 'FERYANTO', 'DEAN NUR IMAN': 'FERYANTO',
    'ISNA NURHAYATI': 'FERYANTO', 'AGTHY EIKA PRATIWI': 'FERYANTO', 'FREDERICK NEO KAIAMAN': 'FERYANTO',
    'DENI SETIAWAN': 'FERYANTO', 'WENDI KANDAYAN': 'FERYANTO',
    'YENI': 'ALVIN', 'RIZKI RISMAWAN': 'ALVIN', 'INDAH PITALOKA': 'ALVIN',
    'DERI NURSANDI': 'ALVIN', 'ANDRI JAYA LAKSANA': 'ALVIN', 'MUHAMMAD FADIL FAHMI RUSTANDI': 'ALVIN',
    'TOPIK HIDAYAT': 'ALVIN', 'DADI SOBARI': 'ALVIN', 'ARDIAN PURNAMA': 'ALVIN',
    'NOVA KHAIRUNNISA SUMARNA': 'ALVIN', 'AHMAD MAULANA': 'ALVIN', 'FADHIL MUHAMMAD': 'ALVIN',
    'LUVITA DAMAYANTI': 'ALVIN', 'RICO ADE SAPUTRA': 'ALVIN', 'ARIEF PRABOWO': 'ALVIN',
    'HINGKI ZULFIKAR': 'ALVIN', 'INTAN OCTAVIA': 'ALVIN', 'REVALDO PANJAITAN': 'ALVIN',
    'KHARISMA GALIH PUTRA': 'RIVA', 'RIDWAN MUSTOFA': 'RIVA', 'GIYONO': 'RIVA',
    'RIZAL SAEPUL ROHMAN': 'RIVA', 'RIDWAN EFENDI': 'RIVA', 'RIDWAN DWI AZHARI': 'RIVA',
    'SYAFRIL AGUNG SEFILA': 'RIVA', 'AGUS SUPARMAN': 'RIVA', 'SINTA MUSTIKA': 'RIVA',
    'NURI LESTARI KRISTIANTY': 'RIVA', 'RENI NURBAYANI': 'RIVA', 'BADII ADITIA': 'RIVA',
    'DIAN SITI NURWENDAH': 'RIVA', 'WULAN FITRI ANDRIYANI': 'RIVA', 'SHOVIA SYAFANY': 'RIVA'
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getRecordSpv(r) {
    if (!r) return '';
    if (r.spv) return String(r.spv).toUpperCase();
    const s = String(r.sales || '').trim().toUpperCase();
    if (SALES_SPV_MAP[s]) return SALES_SPV_MAP[s];
    for (const [key, spv] of Object.entries(SALES_SPV_MAP)) {
      if (s.includes(key) || key.includes(s)) return spv;
    }
    return '';
  }

  async function loadData(forceRefresh = false) {
    const syncIcon = document.getElementById('cr-oa-sync-icon');
    if (syncIcon && forceRefresh) syncIcon.style.animation = 'spin 1s linear infinite';

    let loaded = null;
    try {
      const url = '/api/one-account' + (forceRefresh ? '?refresh=1&_t=' + Date.now() : '?_t=' + Date.now());
      const res = await fetch(url);
      if (res.ok) loaded = await res.json();
    } catch (e) {
      console.warn('[CR M-Toyota] /api/one-account unavailable, trying fallback JSON:', e.message);
    }

    if (!loaded || !Array.isArray(loaded.records)) {
      try {
        const resLocal = await fetch('../data/one_account_data.json?v=' + Date.now());
        if (resLocal.ok) loaded = await resLocal.json();
      } catch (e2) {
        console.error('[CR M-Toyota] Failed to load fallback JSON:', e2);
      }
    }

    if (syncIcon) syncIcon.style.animation = '';

    if (loaded && Array.isArray(loaded.records)) {
      oaData = loaded;
      populateMonthFilter();
      renderAll();
    }
  }

  const MONTH_RANK = {
    Jan: 1, Feb: 2, Mar: 3, Apr: 4, Mei: 5, May: 5, Jun: 6,
    Jul: 7, Agu: 8, Aug: 8, Sep: 9, Okt: 10, Oct: 10, Nov: 11, Des: 12, Dec: 12
  };
  const MONTH_FULL_MAP = {
    Jan: 'Januari', Feb: 'Februari', Mar: 'Maret', Apr: 'April', Mei: 'Mei', May: 'Mei',
    Jun: 'Juni', Jul: 'Juli', Agu: 'Agustus', Aug: 'Agustus', Sep: 'September',
    Okt: 'Oktober', Oct: 'Oktober', Nov: 'November', Des: 'Desember', Dec: 'Desember'
  };

  function getMonthlyList() {
    if (!oaData || !oaData.monthly) return [];
    const list = Array.isArray(oaData.monthly)
      ? oaData.monthly.map(m => ({ month: m.month, monthName: m.monthName || MONTH_FULL_MAP[m.month] || m.month }))
      : Object.keys(oaData.monthly).map(k => ({ month: k, monthName: MONTH_FULL_MAP[k] || k }));
    return list.sort((a, b) => (MONTH_RANK[a.month] || 99) - (MONTH_RANK[b.month] || 99));
  }

  function populateMonthFilter() {
    const monthEl = document.getElementById('cr-oa-filter-month');
    if (!monthEl || !oaData) return;
    const months = getMonthlyList();
    const prev = monthEl.value || 'all';
    monthEl.innerHTML = '<option value="all">Semua Bulan (YTD)</option>' +
      months.map(m => `<option value="${escapeHtml(m.month)}">${escapeHtml(m.monthName || m.month)}</option>`).join('');
    if ([...monthEl.options].some(o => o.value === prev)) monthEl.value = prev;
  }

  function getFilteredRecords() {
    if (!oaData || !Array.isArray(oaData.records)) return [];
    const spvVal = document.getElementById('cr-oa-filter-spv')?.value || 'all';
    const monthVal = document.getElementById('cr-oa-filter-month')?.value || 'all';
    const statusVal = document.getElementById('cr-oa-filter-status')?.value || 'all';
    const q = (document.getElementById('cr-search-oa')?.value || '').trim().toLowerCase();

    return oaData.records.filter(r => {
      if (spvVal !== 'all') {
        const spv = getRecordSpv(r);
        if (!spv.includes(spvVal.toUpperCase())) return false;
      }
      if (monthVal !== 'all' && r.month !== monthVal) return false;
      if (statusVal !== 'all' && (r.status || '').toUpperCase() !== statusVal.toUpperCase()) return false;
      if (q) {
        const hay = `${r.customer || ''} ${r.chassis || ''} ${r.sales || ''} ${r.vdo || ''} ${r.spk || ''} ${r.one_account_id || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  // === M-TOYOTA PENDING ISSUES (SYNCED WITH SALES DASHBOARD VIA tunas_oa_issues_v1 + /api/market-issues) ===
  const OA_ISSUE_STORAGE_KEY = 'tunas_oa_issues_v1';
  const OA_MONTH_FULL_LABELS = {
    Jan: 'Januari', Feb: 'Februari', Mar: 'Maret', Apr: 'April', May: 'Mei', Jun: 'Juni',
    Jul: 'Juli', Aug: 'Agustus', Sep: 'September', Oct: 'Oktober', Nov: 'November', Dec: 'Desember'
  };
  let crOaIssuesCache = null;
  let crOaIssuesSynced = false;
  let crOaLastArgs = null;

  function normCrOaMonth(m) {
    const s = String(m || '').trim();
    if (s === 'Mei') return 'May';
    if (s === 'Agu' || s === 'Ags') return 'Aug';
    if (s === 'Okt') return 'Oct';
    if (s === 'Des') return 'Dec';
    return s;
  }

  function loadLocalCrOaIssues() {
    try {
      const raw = localStorage.getItem(OA_ISSUE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
    return {};
  }

  function saveLocalCrOaIssues(store) {
    try {
      localStorage.setItem(OA_ISSUE_STORAGE_KEY, JSON.stringify(store || {}));
    } catch (e) {}
  }

  async function syncCrOaIssuesFromServer() {
    if (crOaIssuesSynced) return;
    crOaIssuesSynced = true;
    try {
      const res = await fetch('/api/market-issues?t=' + Date.now());
      if (!res.ok) return;
      const json = await res.json();
      const serverMap = json && json.success && json.data && json.data.__chart_issues__ && json.data.__chart_issues__.oa_pending_issues;
      if (serverMap && typeof serverMap === 'object') {
        crOaIssuesCache = { ...(crOaIssuesCache || loadLocalCrOaIssues()), ...serverMap };
        saveLocalCrOaIssues(crOaIssuesCache);
        if (crOaLastArgs) renderCrOaPendingIssues(...crOaLastArgs);
      }
    } catch (e) {}
  }

  function ensureCrOaIssueModal() {
    if (document.getElementById('cr-oa-issue-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'cr-oa-issue-modal';
    modal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(15,23,42,0.55); z-index:9999; align-items:center; justify-content:center; padding:16px; backdrop-filter:blur(2px);';
    modal.innerHTML = `
      <div style="background:#ffffff; border-radius:14px; width:100%; max-width:460px; box-shadow:0 20px 50px rgba(15,23,42,0.25); overflow:hidden;">
        <div style="padding:16px 20px; border-bottom:1px solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; background:#fef2f2;">
          <div style="display:flex; align-items:center; gap:8px;">
            <i class="fa-solid fa-triangle-exclamation" style="color:#dc2626;"></i>
            <h4 style="margin:0; font-size:15px; font-weight:800; color:#0f172a;">Tambah / Edit Issue M-Toyota</h4>
          </div>
          <button type="button" id="cr-oa-modal-close" style="background:none; border:none; font-size:18px; color:#64748b; cursor:pointer;">&times;</button>
        </div>
        <form id="cr-oa-issue-form" style="padding:18px 20px; display:flex; flex-direction:column; gap:12px;">
          <div>
            <label style="display:block; font-size:11.5px; font-weight:700; color:#475569; margin-bottom:5px;">Bulan</label>
            <select id="cr-oa-modal-month" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; font-weight:600; color:#0f172a;">
              <option value="Jan">Januari</option><option value="Feb">Februari</option><option value="Mar">Maret</option>
              <option value="Apr">April</option><option value="May">Mei</option><option value="Jun">Juni</option>
              <option value="Jul">Juli</option><option value="Aug">Agustus</option><option value="Sep">September</option>
              <option value="Oct">Oktober</option><option value="Nov">November</option><option value="Dec">Desember</option>
            </select>
          </div>
          <div>
            <label style="display:block; font-size:11.5px; font-weight:700; color:#475569; margin-bottom:5px;">Judul Issue / Penyebab Pending</label>
            <input type="text" id="cr-oa-modal-title" required placeholder="Contoh: Konsumen belum aktivasi OTP / HP ganti"
              style="width:100%; padding:9px 11px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; color:#0f172a; box-sizing:border-box;">
          </div>
          <div>
            <label style="display:block; font-size:11.5px; font-weight:700; color:#475569; margin-bottom:5px;">Keterangan &amp; Rencana Tindak Lanjut</label>
            <textarea id="cr-oa-modal-desc" rows="3" placeholder="Tuliskan detail kendala & langkah follow up sales/admin..."
              style="width:100%; padding:9px 11px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; color:#0f172a; resize:vertical; box-sizing:border-box;"></textarea>
          </div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:6px;">
            <button type="button" id="cr-oa-modal-delete" style="display:none; padding:8px 12px; border-radius:8px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; font-size:12px; font-weight:700; cursor:pointer;">
              <i class="fa-solid fa-trash"></i> Hapus Issue
            </button>
            <div style="display:flex; gap:8px; margin-left:auto;">
              <button type="button" id="cr-oa-modal-cancel" style="padding:8px 14px; border-radius:8px; border:1px solid #cbd5e1; background:#ffffff; color:#475569; font-size:12px; font-weight:700; cursor:pointer;">Batal</button>
              <button type="submit" style="padding:8px 16px; border-radius:8px; border:none; background:#dc2626; color:#ffffff; font-size:12px; font-weight:700; cursor:pointer;">Simpan Issue</button>
            </div>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => { modal.style.display = 'none'; };
    document.getElementById('cr-oa-modal-close').addEventListener('click', closeModal);
    document.getElementById('cr-oa-modal-cancel').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    document.getElementById('cr-oa-modal-month').addEventListener('change', () => {
      const mKey = document.getElementById('cr-oa-modal-month').value;
      const raw = (crOaIssuesCache || loadLocalCrOaIssues())[mKey];
      const existing = raw && !raw._dismissed ? raw : null;
      document.getElementById('cr-oa-modal-title').value = existing ? (existing.title || '') : '';
      document.getElementById('cr-oa-modal-desc').value = existing ? (existing.desc || '') : '';
      document.getElementById('cr-oa-modal-delete').style.display = existing ? 'inline-flex' : 'none';
    });

    document.getElementById('cr-oa-issue-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const monthKey = document.getElementById('cr-oa-modal-month').value;
      const title = document.getElementById('cr-oa-modal-title').value.trim();
      const desc = document.getElementById('cr-oa-modal-desc').value.trim();
      if (!title) return;
      if (!crOaIssuesCache) crOaIssuesCache = loadLocalCrOaIssues();
      const payload = { title, desc, updatedAt: new Date().toISOString() };
      crOaIssuesCache[monthKey] = payload;
      saveLocalCrOaIssues(crOaIssuesCache);
      closeModal();
      if (crOaLastArgs) renderCrOaPendingIssues(...crOaLastArgs);
      try {
        await fetch('/api/market-issues', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'chart_issue_update', chartId: 'oa_pending_issues', monthKey, value: payload })
        });
      } catch (err) {}
    });

    document.getElementById('cr-oa-modal-delete').addEventListener('click', async () => {
      const monthKey = document.getElementById('cr-oa-modal-month').value;
      await deleteCrOaIssue(monthKey);
      closeModal();
    });
  }

  function openCrOaIssueModal(monthKey) {
    ensureCrOaIssueModal();
    if (!crOaIssuesCache) crOaIssuesCache = loadLocalCrOaIssues();
    const mKey = normCrOaMonth(monthKey) || 'Jan';
    const raw = crOaIssuesCache[mKey];
    const existing = raw && !raw._dismissed ? raw : null;
    document.getElementById('cr-oa-modal-month').value = mKey;
    document.getElementById('cr-oa-modal-title').value = existing ? (existing.title || '') : '';
    document.getElementById('cr-oa-modal-desc').value = existing ? (existing.desc || '') : '';
    document.getElementById('cr-oa-modal-delete').style.display = existing ? 'inline-flex' : 'none';
    document.getElementById('cr-oa-issue-modal').style.display = 'flex';
  }

  async function deleteCrOaIssue(monthKey) {
    if (!crOaIssuesCache) crOaIssuesCache = loadLocalCrOaIssues();
    const mKey = normCrOaMonth(monthKey);
    const dismissPayload = { _dismissed: true, updatedAt: new Date().toISOString() };
    crOaIssuesCache[mKey] = dismissPayload;
    saveLocalCrOaIssues(crOaIssuesCache);
    if (crOaLastArgs) renderCrOaPendingIssues(...crOaLastArgs);
    try {
      await fetch('/api/market-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'chart_issue_update', chartId: 'oa_pending_issues', monthKey: mKey, value: dismissPayload })
      });
    } catch (err) {}
  }

  function renderCrOaPendingIssues(mLabels, mRegData, mPendData) {
    crOaLastArgs = [mLabels, mRegData, mPendData];
    if (!crOaIssuesCache) crOaIssuesCache = loadLocalCrOaIssues();
    syncCrOaIssuesFromServer();

    const btnAddHeader = document.getElementById('btn-cr-oa-add-issue');
    if (btnAddHeader && !btnAddHeader._hasCrOaListener) {
      btnAddHeader._hasCrOaListener = true;
      btnAddHeader.addEventListener('click', () => {
        let bestMonth = 'Jan';
        let maxPend = -1;
        if (crOaLastArgs) {
          const [labs, , pend] = crOaLastArgs;
          labs.forEach((k, i) => {
            if ((pend[i] || 0) > maxPend) { maxPend = pend[i] || 0; bestMonth = normCrOaMonth(k); }
          });
        }
        openCrOaIssueModal(bestMonth);
      });
    }

    const container = document.getElementById('cr-oa-issues-list');
    if (!container) return;

    const rows = mLabels.map((rawMonth, idx) => {
      const mKey = normCrOaMonth(rawMonth);
      const reg = mRegData[idx] || 0;
      const pend = mPendData[idx] || 0;
      const tot = reg + pend;
      const rate = tot > 0 ? Number(((reg / tot) * 100).toFixed(1)) : null;
      const rawEntry = crOaIssuesCache[mKey] || null;
      const isDismissed = Boolean(rawEntry && rawEntry._dismissed);
      const savedIssue = rawEntry && !rawEntry._dismissed ? rawEntry : null;
      const isHighPending = !isDismissed && (pend >= 10 || (tot > 0 && (pend / tot) > 0.15));
      return { mKey, label: OA_MONTH_FULL_LABELS[mKey] || rawMonth, reg, pend, tot, rate, savedIssue, isHighPending };
    }).filter(r => r.savedIssue || r.isHighPending);

    if (rows.length === 0) {
      container.innerHTML = `
        <div style="padding:16px; border:1px dashed #cbd5e1; border-radius:10px; background:#f8fafc; text-align:center; color:#64748b; font-size:12.5px;">
          Belum ada bulan dengan Pending tinggi atau catatan issue. Klik <strong>+ Tambah Issue</strong> untuk menambahkan catatan manual.
        </div>`;
      return;
    }

    container.innerHTML = rows.map(r => {
      const rateTxt = r.rate !== null ? `${r.rate.toFixed(1)}% Adopsi` : '-';
      const hasIssue = Boolean(r.savedIssue);
      const borderCol = hasIssue ? '#fca5a5' : '#fecaca';
      const bgCol = hasIssue ? '#fffafa' : '#ffffff';
      return `
        <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:12px 14px; border:1px solid ${borderCol}; border-left:4px solid #dc2626; border-radius:10px; background:${bgCol};">
          <div style="flex:1; min-width:240px;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
              <span style="font-size:13px; font-weight:800; color:#0f172a;">${escapeHtml(r.label)}</span>
              <span style="font-size:11px; font-weight:800; color:#dc2626; background:#fef2f2; border:1px solid #fecaca; padding:2px 8px; border-radius:999px;">
                ${r.pend} Pending (Merah)
              </span>
              <span style="font-size:11px; font-weight:700; color:#475569; background:#f1f5f9; padding:2px 8px; border-radius:999px;">
                ${r.reg}/${r.tot} Terdaftar &bull; ${rateTxt}
              </span>
            </div>
            ${hasIssue ? `
              <div style="font-size:13px; font-weight:700; color:#991b1b; margin-top:4px;">${escapeHtml(r.savedIssue.title)}</div>
              ${r.savedIssue.desc ? `<div style="font-size:12px; color:#475569; margin-top:2px; line-height:1.45;">${escapeHtml(r.savedIssue.desc)}</div>` : ''}
            ` : `
              <div style="font-size:12px; color:#94a3b8; font-style:italic; margin-top:3px;">Pending tinggi terdeteksi &mdash; belum ada catatan issue.</div>
            `}
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            ${hasIssue ? `
              <button type="button" class="btn-cr-oa-edit-issue" data-month="${r.mKey}" style="padding:6px 10px; border-radius:7px; border:1px solid #cbd5e1; background:#ffffff; color:#1e293b; font-size:11.5px; font-weight:700; cursor:pointer;">
                <i class="fa-solid fa-pen"></i> Edit
              </button>
              <button type="button" class="btn-cr-oa-del-issue" data-month="${r.mKey}" style="padding:6px 10px; border-radius:7px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; font-size:11.5px; font-weight:700; cursor:pointer;">
                <i class="fa-solid fa-trash"></i> Hapus
              </button>
            ` : `
              <button type="button" class="btn-cr-oa-edit-issue" data-month="${r.mKey}" style="padding:6px 11px; border-radius:7px; border:none; background:#dc2626; color:#ffffff; font-size:11.5px; font-weight:700; cursor:pointer;">
                <i class="fa-solid fa-plus"></i> Tambah Issue
              </button>
              <button type="button" class="btn-cr-oa-del-issue" data-month="${r.mKey}" style="padding:6px 10px; border-radius:7px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; font-size:11.5px; font-weight:700; cursor:pointer;" title="Hapus dari daftar issue">
                <i class="fa-solid fa-trash"></i> Hapus
              </button>
            `}
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.btn-cr-oa-edit-issue').forEach(btn => {
      btn.addEventListener('click', () => openCrOaIssueModal(btn.getAttribute('data-month')));
    });
    container.querySelectorAll('.btn-cr-oa-del-issue').forEach(btn => {
      btn.addEventListener('click', () => deleteCrOaIssue(btn.getAttribute('data-month')));
    });
  }

  function renderAll() {
    if (!oaData || !Array.isArray(oaData.records)) return;
    const spvVal = document.getElementById('cr-oa-filter-spv')?.value || 'all';
    const monthVal = document.getElementById('cr-oa-filter-month')?.value || 'all';

    // Scoped records for KPIs (respect SPV & Month, ignore status/search)
    const scopedRecs = oaData.records.filter(r => {
      if (spvVal !== 'all' && !getRecordSpv(r).includes(spvVal.toUpperCase())) return false;
      if (monthVal !== 'all' && r.month !== monthVal) return false;
      return true;
    });

    const total = scopedRecs.length;
    const registered = scopedRecs.filter(r => (r.status || '').toUpperCase() === 'TERDAFTAR').length;
    const pending = total - registered;
    const rate = total > 0 ? ((registered / total) * 100).toFixed(1) : '0.0';
    const pendingPct = total > 0 ? ((pending / total) * 100).toFixed(1) : '0.0';

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('cr-oa-kpi-total', total.toLocaleString('id-ID'));
    setTxt('cr-oa-kpi-registered', registered.toLocaleString('id-ID'));
    setTxt('cr-oa-kpi-rate-badge', `${rate}% Adopsi`);
    setTxt('cr-oa-kpi-pending', pending.toLocaleString('id-ID'));
    setTxt('cr-oa-kpi-pending-pct', `${pendingPct}% Pending`);
    setTxt('cr-oa-monthly-avg-badge', `${rate}% Rata-rata`);
    setTxt('cr-oa-status-total-badge', `${registered.toLocaleString('id-ID')} Terdaftar`);

    // Latest month KPI
    const monthlyList = getMonthlyList();
    const latestM = monthlyList[monthlyList.length - 1];
    if (latestM) {
      const mRecs = oaData.records.filter(r => r.month === latestM.month && (spvVal === 'all' || getRecordSpv(r).includes(spvVal.toUpperCase())));
      const mTot = mRecs.length;
      const mReg = mRecs.filter(r => (r.status || '').toUpperCase() === 'TERDAFTAR').length;
      const mRate = mTot > 0 ? ((mReg / mTot) * 100).toFixed(1) : '0.0';
      setTxt('cr-oa-kpi-latest-rate', `${mRate}%`);
      setTxt('cr-oa-kpi-latest-label', `${latestM.monthName || latestM.month} 2026`);
      setTxt('cr-oa-kpi-latest-detail', `${mReg} Terdaftar dari ${mTot} Unit Delivery`);
    }

    // Charts
    if (typeof Chart !== 'undefined') {
      const mLabels = monthlyList.map(m => m.month);
      const mRegData = monthlyList.map(m => oaData.records.filter(r => r.month === m.month && (spvVal === 'all' || getRecordSpv(r).includes(spvVal.toUpperCase())) && (r.status || '').toUpperCase() === 'TERDAFTAR').length);
      const mPendData = monthlyList.map(m => oaData.records.filter(r => r.month === m.month && (spvVal === 'all' || getRecordSpv(r).includes(spvVal.toUpperCase())) && (r.status || '').toUpperCase() !== 'TERDAFTAR').length);

      const ctxM = document.getElementById('chart-cr-oa-monthly');
      if (ctxM) {
        if (chartMonthly) chartMonthly.destroy();
        chartMonthly = new Chart(ctxM, {
          type: 'bar',
          data: {
            labels: mLabels,
            datasets: [
              { label: 'Terdaftar M-Toyota', data: mRegData, backgroundColor: '#10b981', borderRadius: 4 },
              { label: 'Belum Daftar / Pending', data: mPendData, backgroundColor: '#ef4444', borderRadius: 4 }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              x: { stacked: true, grid: { display: false } },
              y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }
            },
            plugins: {
              legend: { position: 'top', labels: { font: { size: 11, weight: 'bold' } } },
              datalabels: { display: false }
            }
          }
        });
      }

      renderCrOaPendingIssues(mLabels, mRegData, mPendData);

      const ctxS = document.getElementById('chart-cr-oa-status');
      if (ctxS) {
        if (chartStatus) chartStatus.destroy();
        chartStatus = new Chart(ctxS, {
          type: 'doughnut',
          data: {
            labels: ['Terdaftar M-Toyota', 'Belum Daftar'],
            datasets: [{
              data: [registered, pending],
              backgroundColor: ['#10b981', '#ef4444'],
              borderWidth: 2,
              borderColor: '#ffffff'
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '64%',
            plugins: {
              legend: { position: 'bottom', labels: { font: { size: 11, weight: 'bold' } } }
            }
          }
        });
      }
    }

    // Table
    const filtered = getFilteredRecords();
    setTxt('cr-oa-table-record-count', `Menampilkan ${filtered.length} dari ${oaData.records.length} data delivery VDO Sales`);
    const tbody = document.getElementById('cr-oa-tbody');
    if (tbody) {
      const slice = filtered.slice(0, 150);
      if (slice.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:24px;color:#64748b;">Tidak ada data M-Toyota Sales yang cocok dengan filter.</td></tr>';
      } else {
        tbody.innerHTML = slice.map((r, i) => {
          const isReg = (r.status || '').toUpperCase() === 'TERDAFTAR';
          return `
            <tr>
              <td style="text-align:center;font-weight:700;">${i + 1}</td>
              <td style="text-align:center;"><span class="tag-badge blue">${escapeHtml(r.month || '-')}</span></td>
              <td style="font-family:monospace;font-size:11px;">${escapeHtml(r.vdo || '-')}</td>
              <td>${escapeHtml(r.delivery_date || r.deliveryDate || '-')}</td>
              <td style="font-family:monospace;font-size:11px;">${escapeHtml(r.spk || '-')}</td>
              <td style="font-family:monospace;font-size:11px;">${escapeHtml(r.chassis || '-')}</td>
              <td style="font-weight:700;color:#0f172a;">${escapeHtml(r.customer || '-')}</td>
              <td>${escapeHtml(r.sales || '-')}</td>
              <td style="text-align:center;"><span class="tag-badge ${isReg ? 'green' : 'red'}">${escapeHtml(r.status || '-')}</span></td>
              <td style="font-family:monospace;font-size:11px;">${escapeHtml(r.one_account_id || r.oneAccountId || '-')}</td>
            </tr>
          `;
        }).join('');
      }
    }
  }

  function bindEvents() {
    ['cr-oa-filter-spv', 'cr-oa-filter-month', 'cr-oa-filter-status'].forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.dataset.bound) {
        el.dataset.bound = '1';
        el.addEventListener('change', renderAll);
      }
    });

    const searchEl = document.getElementById('cr-search-oa');
    if (searchEl && !searchEl.dataset.bound) {
      searchEl.dataset.bound = '1';
      searchEl.addEventListener('input', renderAll);
    }

    const syncBtn = document.getElementById('btn-sync-cr-oa');
    if (syncBtn && !syncBtn.dataset.bound) {
      syncBtn.dataset.bound = '1';
      syncBtn.addEventListener('click', () => loadData(true));
    }

    const tabBtn = document.querySelector('[data-target="pane-cr-mtoyota"]');
    if (tabBtn && !tabBtn.dataset.crOaBound) {
      tabBtn.dataset.crOaBound = '1';
      tabBtn.addEventListener('click', () => {
        setTimeout(() => {
          if (!oaData) loadData(false);
          else renderAll();
        }, 60);
      });
    }
  }

  function init() {
    bindEvents();
    loadData(false);
  }

  window.CrMtoyota = { init, reload: () => loadData(true) };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

