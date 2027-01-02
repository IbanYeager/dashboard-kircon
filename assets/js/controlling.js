/**
 * Controlling Harian & Mingguan Sales — 2-Way Sync Engine
 * Syncs with Google Spreadsheet 1mYMEPVXSJidgDAf7no-k5Nm-yMwhDtLwiWCgKIk88UA
 * via /api/controlling-data + Google Apps Script Web App.
 */
(function () {
  const LS_SCRIPT_KEY = 'tunas_controlling_apps_script_url';

  let state = {
    initialized: false,
    loading: false,
    mode: 'loading',
    appsScriptConfigured: false,
    syncedAt: null,
    sheets: [],
    activeView: 'cabang', // 'cabang' | sheetName
    search: '',
    onlyTargeted: false
  };

  function getSavedScriptUrl() {
    try {
      return localStorage.getItem(LS_SCRIPT_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function saveScriptUrlLocal(url) {
    try {
      if (url) localStorage.setItem(LS_SCRIPT_KEY, url);
    } catch (e) {}
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toNum(v) {
    if (v === '' || v == null) return 0;
    const n = Number(String(v).replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : 0;
  }

  function formatSyncTime(iso) {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch (e) {
      return iso;
    }
  }

  function updateStatusUI() {
    const badge = document.getElementById('ctrl-sync-badge');
    const kpiBadge = document.getElementById('ctrl-kpi-mode-badge');
    const kpiTime = document.getElementById('ctrl-kpi-last-sync');
    const kpiDesc = document.getElementById('ctrl-kpi-sync-desc');

    if (badge) {
      if (state.mode === 'two_way_apps_script') {
        badge.style.background = '#dcfce7';
        badge.style.color = '#15803d';
        badge.style.borderColor = '#86efac';
        badge.textContent = 'Sync 2 Arah Aktif';
      } else if (state.mode === 'live_csv_readonly') {
        badge.style.background = '#dbeafe';
        badge.style.color = '#1d4ed8';
        badge.style.borderColor = '#93c5fd';
        badge.textContent = 'Baca Live (Setup Sync 2 Arah untuk Edit)';
      } else {
        badge.style.background = '#fef3c7';
        badge.style.color = '#92400e';
        badge.style.borderColor = '#fde68a';
        badge.textContent = 'Snapshot Lokal';
      }
    }

    if (kpiBadge) {
      kpiBadge.textContent = state.mode === 'two_way_apps_script' ? '2-WAY LIVE' : 'READ ONLY';
      kpiBadge.className = 'tag-badge ' + (state.mode === 'two_way_apps_script' ? 'green' : 'amber');
    }
    if (kpiTime) kpiTime.textContent = formatSyncTime(state.syncedAt);
    if (kpiDesc) {
      kpiDesc.textContent = state.mode === 'two_way_apps_script'
        ? 'Perubahan di dashboard otomatis masuk ke Google Sheet'
        : 'Klik "Setup Sync 2 Arah" agar edit tersimpan ke Sheet';
    }
  }

  function getCabangSheet() {
    return state.sheets.find(s => /cabang/i.test(s.name)) || state.sheets[0] || null;
  }

  function parseCabangSheet(sheet) {
    if (!sheet || !Array.isArray(sheet.values)) return { rows: [], totals: null };
    const values = sheet.values;
    const formulas = Array.isArray(sheet.formulas) ? sheet.formulas : [];
    const byModel = new Map();

    const ensureEntry = (model) => {
      const key = model.trim().toUpperCase();
      if (!byModel.has(key)) {
        byModel.set(key, {
          model: model.trim(),
          cabang: { target: 0, actual: 0, targetCell: null, actualCell: null },
          feryanto: { target: 0, actual: 0, targetCell: null, actualCell: null },
          alvin: { target: 0, actual: 0, targetCell: null, actualCell: null }
        });
      }
      return byModel.get(key);
    };

    const makeCellMeta = (rIdx, cIdx, rawVal) => ({
      row: rIdx + 1,
      col: cIdx + 1,
      raw: rawVal == null ? '' : String(rawVal),
      isFormula: Boolean(formulas[rIdx] && formulas[rIdx][cIdx])
    });

    let totals = {
      cabang: { target: 0, actual: 0 },
      feryanto: { target: 0, actual: 0 },
      alvin: { target: 0, actual: 0 }
    };

    for (let r = 4; r < values.length; r++) {
      const row = values[r] || [];
      // Cabang: cols 0, 1, 2
      const mCab = (row[0] || '').trim();
      if (mCab) {
        if (/^grand total$/i.test(mCab)) {
          totals.cabang.target = toNum(row[1]);
          totals.cabang.actual = toNum(row[2]);
        } else {
          const e = ensureEntry(mCab);
          e.cabang.target = toNum(row[1]);
          e.cabang.actual = toNum(row[2]);
          e.cabang.targetCell = makeCellMeta(r, 1, row[1]);
          e.cabang.actualCell = makeCellMeta(r, 2, row[2]);
        }
      }

      // Feryanto: cols 3, 4, 5
      const mFer = (row[3] || '').trim();
      if (mFer) {
        if (/^grand total$/i.test(mFer)) {
          totals.feryanto.target = toNum(row[4]);
          totals.feryanto.actual = toNum(row[5]);
        } else {
          const e = ensureEntry(mFer);
          e.feryanto.target = toNum(row[4]);
          e.feryanto.actual = toNum(row[5]);
          e.feryanto.targetCell = makeCellMeta(r, 4, row[4]);
          e.feryanto.actualCell = makeCellMeta(r, 5, row[5]);
        }
      }

      // Alvin: cols 6, 7, 8
      const mAlv = (row[6] || '').trim();
      if (mAlv) {
        if (/^grand total$/i.test(mAlv)) {
          totals.alvin.target = toNum(row[7]);
          totals.alvin.actual = toNum(row[8]);
        } else {
          const e = ensureEntry(mAlv);
          e.alvin.target = toNum(row[7]);
          e.alvin.actual = toNum(row[8]);
          e.alvin.targetCell = makeCellMeta(r, 7, row[7]);
          e.alvin.actualCell = makeCellMeta(r, 8, row[8]);
        }
      }
    }

    const list = Array.from(byModel.values());
    // Recompute totals dynamically from rows if sheet totals were stale
    const sumField = (team, field) => list.reduce((acc, it) => acc + (it[team][field] || 0), 0);
    totals = {
      cabang: { target: sumField('cabang', 'target') || totals.cabang.target, actual: sumField('cabang', 'actual') },
      feryanto: { target: sumField('feryanto', 'target') || totals.feryanto.target, actual: sumField('feryanto', 'actual') },
      alvin: { target: sumField('alvin', 'target') || totals.alvin.target, actual: sumField('alvin', 'actual') }
    };

    return { sheetName: sheet.name, rows: list, totals };
  }

  function updateKpiCards(parsed) {
    if (!parsed || !parsed.totals) return;
    const t = parsed.totals;
    const setCard = (actId, descId, barId, act, tgt) => {
      const elAct = document.getElementById(actId);
      const elDesc = document.getElementById(descId);
      const elBar = document.getElementById(barId);
      const pctNum = tgt > 0 ? Math.min(100, (act / tgt) * 100) : 0;
      const pct = tgt > 0 ? ((act / tgt) * 100).toFixed(1) : '0.0';
      const gap = act - tgt;
      if (elAct) elAct.innerHTML = `${act} <span style="font-size: 14px; font-weight: 600; color: #64748b;">/ ${tgt} Unit</span>`;
      if (elDesc) elDesc.textContent = `Achievement: ${pct}% • Gap: ${gap >= 0 ? '+' : ''}${gap} Unit`;
      if (elBar) elBar.style.width = `${pctNum.toFixed(1)}%`;
    };
    setCard('ctrl-kpi-cabang-act', 'ctrl-kpi-cabang-desc', 'ctrl-kpi-cabang-bar', t.cabang.actual, t.cabang.target);
    setCard('ctrl-kpi-fer-act', 'ctrl-kpi-fer-desc', 'ctrl-kpi-fer-bar', t.feryanto.actual, t.feryanto.target);
    setCard('ctrl-kpi-alv-act', 'ctrl-kpi-alv-desc', 'ctrl-kpi-alv-bar', t.alvin.actual, t.alvin.target);

    // 4th KPI Card: Total SPK Cabang (Desember) from spv feryanto + SPV ALVIN sheets
    let spkTgt = 0;
    let spkAct = 0;
    (state.sheets || []).forEach(s => {
      if (!/spv\s+(feryanto|alvin)/i.test(s.name || '')) return;
      (s.values || []).forEach(r => {
        const no = String(r[0] || '').trim();
        const nm = String(r[1] || '').trim();
        if (/^\d+$/.test(no) && nm) {
          spkTgt += toNum(r[3]);
          spkAct += toNum(r[4]);
        }
      });
    });
    const elSpkAct = document.getElementById('ctrl-kpi-spk-act');
    const elSpkDesc = document.getElementById('ctrl-kpi-spk-desc');
    const elSpkBar = document.getElementById('ctrl-kpi-spk-bar');
    const spkPctNum = spkTgt > 0 ? Math.min(100, (spkAct / spkTgt) * 100) : 0;
    const spkPct = spkTgt > 0 ? ((spkAct / spkTgt) * 100).toFixed(1) : '0.0';
    const spkGap = spkAct - spkTgt;
    if (elSpkAct) elSpkAct.innerHTML = `${spkAct} <span style="font-size: 14px; font-weight: 600; color: #64748b;">/ ${spkTgt} SPK</span>`;
    if (elSpkDesc) elSpkDesc.textContent = `Achievement: ${spkPct}% • Gap: ${spkGap >= 0 ? '+' : ''}${spkGap} SPK`;
    if (elSpkBar) elSpkBar.style.width = `${spkPctNum.toFixed(1)}%`;
  }

  function renderSubTabs() {
    const container = document.getElementById('ctrl-sheet-tabs');
    if (!container) return;

    const MONTHS_ID_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const MONTHS_ID_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const now = new Date();
    const curMName = MONTHS_ID_FULL[now.getMonth()];
    const curMShort = MONTHS_ID_SHORT[now.getMonth()];
    const curYr = now.getFullYear();

    const cabTitleEl = document.getElementById('ctrl-kpi-cabang-title');
    if (cabTitleEl) cabTitleEl.textContent = `Cabang ${curMName} ${curYr}`;

    const btns = [{ key: 'cabang', label: `Controlling Cabang & Tim (${curMShort} ${curYr})` }];
    state.sheets.forEach(s => {
      btns.push({ key: s.name, label: `Tab: ${s.name}` });
    });

    container.innerHTML = btns.map(b => {
      const active = state.activeView === b.key;
      return `<button type="button" class="ctrl-subtab-btn ${active ? 'active' : ''}" data-view="${esc(b.key)}" style="padding: 7px 14px; border-radius: 8px; border: 1px solid ${active ? '#0f766e' : '#cbd5e1'}; background: ${active ? '#0f766e' : '#ffffff'}; color: ${active ? '#ffffff' : '#334155'}; font-size: 12px; font-weight: 700; cursor: pointer;">${esc(b.label)}</button>`;
    }).join('');

    container.querySelectorAll('.ctrl-subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeView = btn.getAttribute('data-view');
        renderSubTabs();
        renderContent();
      });
    });
  }

  function computeAutoDerivedUpdates(sh, rowIdx, colIdx) {
    const extraUpdates = [];
    if (!sh || !Array.isArray(sh.values)) return extraUpdates;
    const values = sh.values;
    const formulas = Array.isArray(sh.formulas) ? sh.formulas : [];
    const rowArr = values[rowIdx];
    if (!rowArr) return extraUpdates;

    // 1. Find header row(s) with TGT / AKT / GAP triplets (e.g. TGT SPK, AKT SPK, GAP, TGT DO, AKT DO, GAP)
    for (let hr = 0; hr < Math.min(10, values.length); hr++) {
      const hRow = values[hr] || [];
      for (let c = 0; c < hRow.length - 2; c++) {
        const h0 = String(hRow[c] || '').toUpperCase().trim();
        const h1 = String(hRow[c + 1] || '').toUpperCase().trim();
        const h2 = String(hRow[c + 2] || '').toUpperCase().trim();
        const isTriplet = (h0.includes('TGT') || h0.includes('TARGET')) &&
                          (h1.includes('AKT') || h1.includes('ACTUAL')) &&
                          h2.includes('GAP');
        if (!isTriplet) continue;
        if (rowIdx <= hr) continue;
        if (colIdx !== c && colIdx !== c + 1) continue;

        const tgt = toNum(rowArr[c]);
        const akt = toNum(rowArr[c + 1]);
        const gap = akt - tgt;
        rowArr[c + 2] = String(gap);
        const isGapFormula = Boolean(formulas[rowIdx] && formulas[rowIdx][c + 2]);
        if (!isGapFormula) {
          extraUpdates.push({ row: rowIdx + 1, col: c + 3, value: gap });
        }
      }
    }

    // 2. Auto-update any "Grand Total" / "Total" row in the same column if it's not a formula
    for (let r = rowIdx + 1; r < values.length; r++) {
      const rArr = values[r] || [];
      const rowText = rArr.slice(0, Math.max(1, colIdx)).map(x => String(x || '').toUpperCase()).join(' ');
      if (/\bGRAND TOTAL\b/.test(rowText)) {
        let sum = 0;
        for (let sr = 4; sr < r; sr++) {
          sum += toNum((values[sr] || [])[colIdx]);
        }
        rArr[colIdx] = String(sum);
        const isTotFormula = Boolean(formulas[r] && formulas[r][colIdx]);
        if (!isTotFormula) {
          extraUpdates.push({ row: r + 1, col: colIdx + 1, value: sum });
        }
        break;
      }
    }

    return extraUpdates;
  }

  async function pushCellUpdate(sheetName, row, col, value, inputEl) {
    const statusDot = inputEl ? inputEl.parentElement.querySelector('.ctrl-save-dot') : null;
    if (statusDot) {
      statusDot.textContent = '...';
      statusDot.style.color = '#d97706';
    }

    const sh = state.sheets.find(s => s.name === sheetName);
    if (sh && sh.values && sh.values[row - 1]) {
      sh.values[row - 1][col - 1] = String(value);
    }
    const extraUpdates = computeAutoDerivedUpdates(sh, row - 1, col - 1);
    const allUpdates = [{ row, col, value }, ...extraUpdates];

    try {
      const payload = allUpdates.length > 1
        ? { action: 'batchUpdate', sheetName, updates: allUpdates, appsScriptUrl: getSavedScriptUrl() }
        : { action: 'updateCell', sheetName, row, col, value, appsScriptUrl: getSavedScriptUrl() };

      const res = await fetch('/api/controlling-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!json.ok) {
        if (json.needsAppsScript) {
          const setupPanel = document.getElementById('ctrl-setup-panel');
          if (setupPanel) setupPanel.style.display = 'block';
        }
        if (statusDot) {
          statusDot.textContent = '!';
          statusDot.style.color = '#dc2626';
          statusDot.title = json.error || 'Gagal menyimpan';
        }
        alert(json.error || 'Gagal menyimpan ke Google Sheet.');
        return false;
      }

      // If Apps Script returned recalculated sheet values & formulas, apply them!
      if (sh && Array.isArray(json.values) && json.values.length > 0) {
        sh.values = json.values;
        if (Array.isArray(json.formulas)) sh.formulas = json.formulas;
      }

      state.syncedAt = json.syncedAt || new Date().toISOString();
      updateStatusUI();
      if (state.activeView === 'cabang') {
        updateKpiCards(parseCabangSheet(getCabangSheet()));
      } else {
        // Re-render raw sheet view so GAP & totals update immediately on screen
        renderContent();
      }
      if (statusDot) {
        statusDot.textContent = '✓';
        statusDot.style.color = '#16a34a';
        statusDot.title = 'Tersimpan ke Google Sheet';
      }
      return true;
    } catch (err) {
      if (statusDot) {
        statusDot.textContent = '!';
        statusDot.style.color = '#dc2626';
      }
      alert('Error koneksi: ' + err.message);
      return false;
    }
  }

  function renderEditableNumberCell(sheetName, cellMeta, val, accentColor, withStepper = false) {
    if (!cellMeta) {
      return `<td style="text-align: center; color: #cbd5e1; padding: 8px 6px;">-</td>`;
    }
    if (cellMeta.isFormula) {
      return `<td style="text-align: right; padding: 8px 12px; font-weight: 800; color: ${accentColor}; background: #f8fafc;" title="Sel rumus otomatis dari Google Sheet">${val}</td>`;
    }
    return `
      <td style="text-align: right; padding: 6px 8px; white-space: nowrap;">
        <div style="display: inline-flex; align-items: center; justify-content: flex-end; gap: 3px;">
          ${withStepper ? `<button type="button" class="ctrl-step-btn" data-delta="-1" title="Kurangi 1">-</button>` : ''}
          <input type="number" min="0" value="${esc(val)}" data-sheet="${esc(sheetName)}" data-row="${cellMeta.row}" data-col="${cellMeta.col}"
            class="ctrl-cell-input"
            style="width: 50px; padding: 4px 6px; border: 1px solid #cbd5e1; border-radius: 6px; text-align: right; font-weight: 700; font-size: 12px; color: #0f172a; background: #ffffff;">
          ${withStepper ? `<button type="button" class="ctrl-step-btn" data-delta="1" title="Tambah 1">+</button>` : ''}
          <span class="ctrl-save-dot" style="font-size: 11px; font-weight: 800; width: 12px; display: inline-block; text-align: center;"></span>
        </div>
      </td>
    `;
  }

  function renderCabangView() {
    const area = document.getElementById('ctrl-content-area');
    const sheet = getCabangSheet();
    if (!sheet) {
      area.innerHTML = '<div style="padding: 28px; text-align: center; color: #64748b;">Sheet Cabang tidak ditemukan.</div>';
      return;
    }

    const parsed = parseCabangSheet(sheet);
    updateKpiCards(parsed);

    const q = state.search.trim().toLowerCase();
    const rows = parsed.rows.filter(r => {
      if (q && !r.model.toLowerCase().includes(q)) return false;
      if (state.onlyTargeted && r.cabang.target === 0 && r.feryanto.target === 0 && r.alvin.target === 0 &&
          r.cabang.actual === 0 && r.feryanto.actual === 0 && r.alvin.actual === 0) {
        return false;
      }
      return true;
    });

    const t = parsed.totals;
    const totCabPct = t.cabang.target > 0 ? ((t.cabang.actual / t.cabang.target) * 100).toFixed(1) : '0.0';
    area.innerHTML = `
      <div style="overflow-x: auto; max-height: 680px;">
        <table class="data-table ctrl-table" style="width: 100%; border-collapse: collapse; font-size: 12.5px;">
          <thead style="position: sticky; top: 0; z-index: 5;">
            <tr>
              <th rowspan="2" style="padding: 10px 14px; text-align: left; font-weight: 800; color: #0f172a; background: #f8fafc; border-bottom: 2px solid #cbd5e1; border-right: 1px solid #e2e8f0; min-width: 170px;">Model Kendaraan</th>
              <th colspan="3" style="padding: 7px 10px; text-align: center; font-weight: 800; color: #1e40af; background: #eff6ff; border-bottom: 1px solid #bfdbfe; border-right: 1px solid #e2e8f0;">CABANG DESEMBER 2026</th>
              <th colspan="2" style="padding: 7px 10px; text-align: center; font-weight: 800; color: #0369a1; background: #f0f9ff; border-bottom: 1px solid #bae6fd; border-right: 1px solid #e2e8f0;">TEAM FERYANTO</th>
              <th colspan="2" style="padding: 7px 10px; text-align: center; font-weight: 800; color: #166534; background: #f0fdf4; border-bottom: 1px solid #bbf7d0;">TEAM ALVIN</th>
            </tr>
            <tr style="border-bottom: 2px solid #cbd5e1;">
              <th style="padding: 7px 10px; text-align: right; background: #eff6ff; color: #1e40af; font-size: 11px;">Target</th>
              <th style="padding: 7px 10px; text-align: right; background: #dbeafe; color: #1d4ed8; font-size: 11px;">Actual</th>
              <th style="padding: 7px 10px; text-align: center; background: #eff6ff; color: #1e40af; font-size: 11px; border-right: 1px solid #e2e8f0;">Ach</th>
              <th style="padding: 7px 10px; text-align: right; background: #f0f9ff; color: #0369a1; font-size: 11px;">Target</th>
              <th style="padding: 7px 10px; text-align: right; background: #e0f2fe; color: #0284c7; font-size: 11px; border-right: 1px solid #e2e8f0;">Actual</th>
              <th style="padding: 7px 10px; text-align: right; background: #f0fdf4; color: #166534; font-size: 11px;">Target</th>
              <th style="padding: 7px 10px; text-align: right; background: #dcfce7; color: #15803d; font-size: 11px;">Actual</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r, idx) => {
              const ach = r.cabang.target > 0 ? ((r.cabang.actual / r.cabang.target) * 100).toFixed(0) : (r.cabang.actual > 0 ? '100' : '0');
              const achBg = Number(ach) >= 100 ? '#dcfce7' : (Number(ach) > 0 ? '#fef3c7' : '#f1f5f9');
              const achCol = Number(ach) >= 100 ? '#15803d' : (Number(ach) > 0 ? '#b45309' : '#64748b');
              return `
              <tr style="border-bottom: 1px solid #f1f5f9; ${idx % 2 === 1 ? 'background: #fafbfc;' : 'background: #ffffff;'}">
                <td style="padding: 8px 14px; font-weight: 700; color: #0f172a; border-right: 1px solid #f1f5f9;">${esc(r.model)}</td>
                ${renderEditableNumberCell(parsed.sheetName, r.cabang.targetCell, r.cabang.target, '#1e40af', false)}
                ${renderEditableNumberCell(parsed.sheetName, r.cabang.actualCell, r.cabang.actual, '#1d4ed8', true)}
                <td style="text-align: center; padding: 6px 8px; border-right: 1px solid #f1f5f9;">
                  <span style="display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 800; background: ${achBg}; color: ${achCol};">${ach}%</span>
                </td>
                ${renderEditableNumberCell(parsed.sheetName, r.feryanto.targetCell, r.feryanto.target, '#0369a1', false)}
                ${renderEditableNumberCell(parsed.sheetName, r.feryanto.actualCell, r.feryanto.actual, '#0284c7', true)}
                ${renderEditableNumberCell(parsed.sheetName, r.alvin.targetCell, r.alvin.target, '#166534', false)}
                ${renderEditableNumberCell(parsed.sheetName, r.alvin.actualCell, r.alvin.actual, '#15803d', true)}
              </tr>
              `;
            }).join('')}
          </tbody>
          <tfoot>
            <tr style="background: #f1f5f9; font-weight: 800; border-top: 2px solid #94a3b8;">
              <td style="padding: 11px 14px; color: #0f172a; border-right: 1px solid #cbd5e1;">GRAND TOTAL (${rows.length} Model)</td>
              <td style="text-align: right; padding: 11px 12px; color: #1e40af;">${t.cabang.target}</td>
              <td style="text-align: right; padding: 11px 12px; color: #1d4ed8;">${t.cabang.actual}</td>
              <td style="text-align: center; padding: 11px 8px; color: #1e40af; border-right: 1px solid #cbd5e1;">${totCabPct}%</td>
              <td style="text-align: right; padding: 11px 12px; color: #0369a1;">${t.feryanto.target}</td>
              <td style="text-align: right; padding: 11px 12px; color: #0284c7; border-right: 1px solid #cbd5e1;">${t.feryanto.actual}</td>
              <td style="text-align: right; padding: 11px 12px; color: #166534;">${t.alvin.target}</td>
              <td style="text-align: right; padding: 11px 12px; color: #15803d;">${t.alvin.actual}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;

    bindCellInputs(area);
  }

  function renderRawSheetView(sheetName) {
    const area = document.getElementById('ctrl-content-area');
    const sheet = state.sheets.find(s => s.name === sheetName);
    if (!sheet || !Array.isArray(sheet.values)) {
      area.innerHTML = '<div style="padding: 28px; text-align: center; color: #64748b;">Tab tidak ditemukan.</div>';
      return;
    }

    const q = state.search.trim().toLowerCase();
    const formulas = Array.isArray(sheet.formulas) ? sheet.formulas : [];
    const maxCols = sheet.cols || Math.max(1, ...sheet.values.map(r => r.length));

    const bodyRows = [];
    for (let r = 0; r < sheet.values.length; r++) {
      const rowArr = sheet.values[r] || [];
      if (q && !rowArr.some(c => String(c || '').toLowerCase().includes(q))) continue;
      bodyRows.push({ rIdx: r, rowArr });
    }

    const isHeaderLikeRow = (rIdx, rowArr) => {
      const joined = rowArr.map(x => String(x || '').toUpperCase()).join('|');
      if (rIdx === 0 && !joined.replace(/\|/g, '').trim()) return false;
      return /\b(NO|MODEL|TARGET|ACTUAL|TGT SPK|AKT SPK|GAP|KETERANGAN|CUSTOMER|LEASING|DESEMBER|HARIAN)\b/.test(joined);
    };

    area.innerHTML = `
      <div style="padding: 12px 16px; border-bottom: 1px solid #cbd5e1; background: linear-gradient(90deg, #f0fdfa 0%, #eff6ff 100%); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
        <span style="font-size: 12.5px; font-weight: 800; color: #0f766e;"><i class="fa-solid fa-table-cells" style="margin-right: 6px;"></i>Tab: ${esc(sheet.name)} (${sheet.rows} baris &times; ${maxCols} kolom) — Klik sel mana saja untuk edit langsung</span>
        <span style="font-size: 11px; color: #475569; font-weight: 600;">Sel biru = Rumus otomatis &bull; Enter / klik luar untuk simpan ke Google Sheet</span>
      </div>
      <div style="overflow: auto; max-height: 660px;">
        <table class="data-table ctrl-raw-table" style="width: 100%; border-collapse: collapse; font-size: 12px;">
          <tbody>
            ${bodyRows.map(({ rIdx, rowArr }) => {
              const joinedUpper = rowArr.map(x => String(x || '').toUpperCase()).join('|');
              const isHdr = isHeaderLikeRow(rIdx, rowArr);
              const isTotal = /\b(GRAND TOTAL|TOTAL)\b/.test(joinedUpper);
              const isEmptyRow = !joinedUpper.replace(/\|/g, '').trim();
              const rowBg = isHdr ? '#e0f2fe' : (isTotal ? '#dcfce7' : (isEmptyRow ? '#f8fafc' : (rIdx % 2 === 1 ? '#ffffff' : '#f8fafc')));

              return `
              <tr style="background: ${rowBg}; ${isHdr || isTotal ? 'font-weight: 800;' : ''}">
                <td style="padding: 5px 8px; color: #64748b; font-size: 11px; font-weight: 700; text-align: center; width: 34px; background: #f1f5f9;">${rIdx + 1}</td>
                ${Array.from({ length: maxCols }, (_, cIdx) => {
                  const val = rowArr[cIdx] == null ? '' : String(rowArr[cIdx]);
                  const trimmed = val.trim();
                  const isFormula = Boolean(formulas[rIdx] && formulas[rIdx][cIdx]);
                  const isNeg = /^-\d+/.test(trimmed);
                  const isBaik = /\bBAIK\b/i.test(trimmed);
                  const isBuruk = /\bBURUK\b/i.test(trimmed);

                  let cellBg = '';
                  let cellColor = '#0f172a';
                  if (isHdr) {
                    cellBg = '#e0f2fe';
                    cellColor = '#0c4a6e';
                  } else if (isTotal) {
                    cellBg = '#dcfce7';
                    cellColor = '#14532d';
                  } else if (isNeg || isBuruk) {
                    cellBg = '#fef2f2';
                    cellColor = '#dc2626';
                  } else if (isBaik) {
                    cellBg = '#f0fdf4';
                    cellColor = '#15803d';
                  } else if (isFormula) {
                    cellBg = '#eff6ff';
                    cellColor = '#1d4ed8';
                  }

                  if (isFormula) {
                    return `<td style="padding: 6px 10px; background: ${cellBg}; font-weight: 700; color: ${cellColor}; text-align: ${/^-?\d/.test(trimmed) ? 'right' : 'left'};" title="Sel rumus">${esc(val)}</td>`;
                  }
                  const isNumeric = /^-?\d+(\.\d+)?$/.test(trimmed);
                  return `
                    <td style="padding: 3px 6px; min-width: 72px; ${cellBg ? 'background:' + cellBg + ';' : ''}">
                      <div style="display: flex; align-items: center; gap: 2px;">
                        <input type="text" value="${esc(val)}" data-sheet="${esc(sheet.name)}" data-row="${rIdx + 1}" data-col="${cIdx + 1}"
                          class="ctrl-cell-input"
                          style="width: 100%; min-width: ${Math.max(54, Math.min(200, trimmed.length * 8 + 16))}px; padding: 4px 6px; border: 1px solid transparent; border-radius: 4px; font-size: 12px; font-weight: ${isHdr || isTotal || isNeg ? '700' : '500'}; text-align: ${isNumeric ? 'right' : 'left'}; background: transparent; color: ${cellColor};">
                        <span class="ctrl-save-dot" style="font-size: 10px; font-weight: 800; width: 10px;"></span>
                      </div>
                    </td>
                  `;
                }).join('')}
              </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    bindCellInputs(area);
  }

  function bindCellInputs(container) {
    container.querySelectorAll('.ctrl-cell-input').forEach(inp => {
      let initialVal = inp.value;
      inp.addEventListener('focus', () => {
        initialVal = inp.value;
        inp.style.borderColor = '#0d9488';
        inp.style.background = '#ffffff';
      });
      inp.addEventListener('blur', () => {
        inp.style.borderColor = inp.type === 'number' ? '#cbd5e1' : 'transparent';
        if (inp.value !== initialVal) {
          const sheetName = inp.getAttribute('data-sheet');
          const row = Number(inp.getAttribute('data-row'));
          const col = Number(inp.getAttribute('data-col'));
          const val = inp.type === 'number' && inp.value !== '' ? Number(inp.value) : inp.value;
          pushCellUpdate(sheetName, row, col, val, inp);
          initialVal = inp.value;
        }
      });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          inp.blur();
        }
      });
    });

    container.querySelectorAll('.ctrl-step-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.getAttribute('data-delta')) || 0;
        const inp = btn.parentElement.querySelector('.ctrl-cell-input');
        if (!inp) return;
        const cur = Number(inp.value) || 0;
        const next = Math.max(0, cur + delta);
        if (next === cur) return;
        inp.value = String(next);
        const sheetName = inp.getAttribute('data-sheet');
        const row = Number(inp.getAttribute('data-row'));
        const col = Number(inp.getAttribute('data-col'));
        pushCellUpdate(sheetName, row, col, next, inp);
      });
    });
  }

  function renderContent() {
    if (state.activeView === 'cabang') {
      renderCabangView();
    } else {
      renderRawSheetView(state.activeView);
    }
  }

  function parseCsvMatrix(csv) {
    const rows = [];
    let row = [], cur = '', inQ = false;
    for (let i = 0; i < csv.length; i++) {
      const ch = csv[i];
      if (ch === '"') {
        if (inQ && csv[i + 1] === '"') { cur += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === ',' && !inQ) {
        row.push(cur); cur = '';
      } else if ((ch === '\n' || ch === '\r') && !inQ) {
        if (ch === '\r' && csv[i + 1] === '\n') i++;
        row.push(cur);
        if (row.some(c => c !== '')) rows.push(row);
        row = []; cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur !== '' || row.length > 0) {
      row.push(cur);
      if (row.some(c => c !== '')) rows.push(row);
    }
    return rows;
  }

  async function syncLiveGoogleSheetsToDb() {
    const sid = '1mYMEPVXSJidgDAf7no-k5Nm-yMwhDtLwiWCgKIk88UA';
    const sheetNames = [
      'Cabang ', 'MDP DES KC', '8 Kecamatan ', 'spv feryanto', 'SPV ALVIN ',
      'DO DES', 'plan spk ', 'spk outs nov', 'SPK DESEMBER ', 'OLX',
      'TCO', 'ASURANSI', 'biaya iklan alvin', 'BIAYA IKLAN RIAN', 'HOT PROSPECT'
    ];
    const sheets = await Promise.all(sheetNames.map(async (name) => {
      const url = `https://docs.google.com/spreadsheets/d/${sid}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(name)}&_t=${Date.now()}`;
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const csv = await res.text();
        if (!csv || csv.trim().startsWith('<')) return null;
        const values = parseCsvMatrix(csv);
        const colCount = values.reduce((mx, r) => Math.max(mx, r.length), 0);
        return { name: name.trim(), rowCount: values.length, colCount, values };
      } catch (_) {
        return null;
      }
    }));
    const valid = sheets.filter(Boolean);
    if (!valid.length) return null;
    const payload = {
      ok: true,
      mode: 'live_csv_readonly',
      appsScriptConfigured: false,
      syncedAt: new Date().toISOString(),
      sheets: valid
    };
    try {
      await fetch('/api/snapshot?key=controlling_data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload, source: 'controlling_live_sync' })
      });
    } catch (_) {}
    return payload;
  }

  async function autoRollControllingMonthIfNeeded() {
    const MONTHS_ID_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const now = new Date();
    const mIdx = now.getMonth();
    const yr = now.getFullYear();
    if (yr !== 2027) return false;
    const targetMonthName = MONTHS_ID_FULL[mIdx];
    const rollKey = `${yr}-${mIdx}`;
    if (window._ctrlAutoRolledKey === rollKey) return false;

    const cab = (state.sheets || []).find(s => /^Cabang/i.test(s.name || ''));
    if (!cab || !cab.values || !cab.values[7]) return false;
    const hdr = String(cab.values[7][0] || '').trim();
    if (new RegExp(`${targetMonthName}\\s+${yr}`, 'i').test(hdr)) {
      window._ctrlAutoRolledKey = rollKey;
      return false; // Already on current month
    }

    window._ctrlAutoRolledKey = rollKey;
    try {
      const [rModel, rSales] = await Promise.all([
        fetch('https://docs.google.com/spreadsheets/d/1KmIWrwwD8CNxwlC_R96web3zcdZPvwCsna6lBM7BOqc/gviz/tq?tqx=out:csv&gid=0&t=' + Date.now()),
        fetch('https://docs.google.com/spreadsheets/d/1KmIWrwwD8CNxwlC_R96web3zcdZPvwCsna6lBM7BOqc/gviz/tq?tqx=out:csv&gid=698375917&t=' + Date.now())
      ]);
      if (!rModel.ok || !rSales.ok) return false;
      const csvModel = await rModel.text();
      const csvSales = await rSales.text();
      if (/^\s*<!doctype|^\s*<html/i.test(csvModel)) return false;

      const parseLine = (line) => {
        const out = []; let cur = '', inQ = false;
        for (let i = 0; i < line.length; i++) {
          const c = line[i];
          if (c === '"') { if (inQ && line[i+1] === '"') { cur += '"'; i++; } else inQ = !inQ; }
          else if (c === ',' && !inQ) { out.push(cur.trim()); cur = ''; }
          else cur += c;
        }
        out.push(cur.trim());
        return out;
      };
      const mRows = csvModel.split(/\r?\n/).map(parseLine);
      const sRows = csvSales.split(/\r?\n/).map(parseLine);

      const normM = (m) => String(m || '').toUpperCase().replace(/\s+/g, ' ').trim();
      const parseModelBlock = (start, end) => {
        const map = {};
        for (let i = start; i <= end && i < mRows.length; i++) {
          const m = normM(mRows[i][1]);
          const v = parseInt(mRows[i][2 + mIdx], 10) || 0;
          if (m && v > 0) {
            map[m] = v;
            if (m === 'AVANZA') map['AVANZA NEW'] = v;
            if (m === 'INNOVA') map['INNOVA REBORN'] = v;
            if (m === 'VELOZ HYBRID') { map['VELOZ HV'] = v; map['VELOZ'] = v; }
          }
        }
        return map;
      };
      const mCabMap = parseModelBlock(31, 79);
      const mFerMap = parseModelBlock(86, 134);
      const mAlvMap = parseModelBlock(142, 190);

      const spTarget = {};
      for (let i = 3; i < sRows.length; i++) {
        const nm = String(sRows[i][1] || '').trim().toUpperCase();
        const v = parseInt(sRows[i][3 + mIdx * 2], 10);
        if (nm && !isNaN(v)) spTarget[nm] = v;
      }

      const postBatch = async (sheetName, updates) => {
        if (!updates.length) return;
        await fetch('/api/controlling-data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'batchUpdate', sheetName, updates, appsScriptUrl: getSavedScriptUrl() })
        });
      };

      // Update Cabang
      const cabUpdates = [];
      const vals = cab.values || [];
      const fmls = cab.formulas || [];
      const hasFml = (r0, c0) => Boolean(fmls[r0] && fmls[r0][c0]);
      if (!hasFml(7, 0)) cabUpdates.push({ row: 8, col: 1, value: `Cabang ${targetMonthName} ${yr}` });
      if (!hasFml(8, 1)) cabUpdates.push({ row: 9, col: 2, value: `${targetMonthName} ${yr}` });
      if (!hasFml(8, 4)) cabUpdates.push({ row: 9, col: 5, value: targetMonthName });
      if (!hasFml(8, 7)) cabUpdates.push({ row: 9, col: 8, value: targetMonthName });

      for (let r0 = 10; r0 < vals.length; r0++) {
        const row = vals[r0] || [];
        const mC = normM(row[0]);
        if (mC && !/^(TOTAL|GRAND TOTAL|TTL)/i.test(mC)) {
          if (!hasFml(r0, 1)) cabUpdates.push({ row: r0 + 1, col: 2, value: mCabMap[mC] || '' });
          if (!hasFml(r0, 2)) cabUpdates.push({ row: r0 + 1, col: 3, value: '' });
        }
        const mF = normM(row[3]);
        if (mF && !/^(TOTAL|GRAND TOTAL|TTL)/i.test(mF)) {
          if (!hasFml(r0, 4)) cabUpdates.push({ row: r0 + 1, col: 5, value: mFerMap[mF] || '' });
          if (!hasFml(r0, 5)) cabUpdates.push({ row: r0 + 1, col: 6, value: '' });
        }
        const mA = normM(row[6]);
        if (mA && !/^(TOTAL|GRAND TOTAL|TTL)/i.test(mA)) {
          if (!hasFml(r0, 7)) cabUpdates.push({ row: r0 + 1, col: 8, value: mAlvMap[mA] || '' });
          if (!hasFml(r0, 8)) cabUpdates.push({ row: r0 + 1, col: 9, value: '' });
        }
        const spN = String(row[11] || '').trim().toUpperCase();
        if (spN && spTarget[spN] !== undefined && !hasFml(r0, 12)) {
          cabUpdates.push({ row: r0 + 1, col: 13, value: spTarget[spN] });
        }
      }
      await postBatch(cab.name, cabUpdates);

      // Update SPV sheets
      for (const sName of ['spv feryanto', 'SPV ALVIN ']) {
        const sh = (state.sheets || []).find(s => s.name.trim().toLowerCase() === sName.trim().toLowerCase());
        if (!sh) continue;
        const sUpdates = [];
        const sVals = sh.values || [];
        const sFmls = sh.formulas || [];
        const sHasFml = (r0, c0) => Boolean(sFmls[r0] && sFmls[r0][c0]);
        for (let r0 = 0; r0 < sVals.length; r0++) {
          const row = sVals[r0] || [];
          for (let c0 = 0; c0 < Math.min(5, row.length); c0++) {
            const v = String(row[c0] || '');
            if (/(JANUARI|FEBRUARI|MARET|APRIL|MEI|JUNI|JULI|AGUSTUS|SEPTEMBER|OKTOBER|NOVEMBER|DESEMBER)\s+202[67]/i.test(v) && !sHasFml(r0, c0)) {
              sUpdates.push({ row: r0 + 1, col: c0 + 1, value: v.replace(/(JANUARI|FEBRUARI|MARET|APRIL|MEI|JUNI|JULI|AGUSTUS|SEPTEMBER|OKTOBER|NOVEMBER|DESEMBER)\s+202[67]/i, `${targetMonthName.toUpperCase()} ${yr}`) });
            }
          }
          const spN = String(row[1] || '').trim().toUpperCase();
          if (spN && row[0] && /^\d+$/.test(String(row[0]).trim())) {
            if (spTarget[spN] !== undefined) {
              if (!sHasFml(r0, 6)) sUpdates.push({ row: r0 + 1, col: 7, value: spTarget[spN] });
              if (!sHasFml(r0, 3)) sUpdates.push({ row: r0 + 1, col: 4, value: spTarget[spN] });
            }
            if (!sHasFml(r0, 4)) sUpdates.push({ row: r0 + 1, col: 5, value: '' });
            if (!sHasFml(r0, 7)) sUpdates.push({ row: r0 + 1, col: 8, value: '' });
          }
        }
        await postBatch(sh.name, sUpdates);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  async function loadControllingData(forceLive = false) {
    if (state.loading) return;
    state.loading = true;
    const syncBtn = document.getElementById('ctrl-btn-sync');
    if (syncBtn) syncBtn.disabled = true;

    try {
      let json = null;
      if (forceLive) {
        json = await syncLiveGoogleSheetsToDb();
      }
      if (!json) {
        const savedUrl = getSavedScriptUrl();
        const qs = savedUrl ? `?appsScriptUrl=${encodeURIComponent(savedUrl)}` : '';
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 3000);
          const res = await fetch('/api/controlling-data' + qs, { cache: 'no-store', signal: ctrl.signal });
          clearTimeout(t);
          if (res.ok) json = await res.json();
        } catch (_) {}
      }
      if (!json || !json.ok || !Array.isArray(json.sheets)) {
        const resLocal = await fetch('../data/controlling_data.json?v=20261223');
        if (resLocal.ok) json = await resLocal.json();
      }
      if (json && json.ok && Array.isArray(json.sheets)) {
        state.mode = json.mode || 'live_csv_readonly';
        state.appsScriptConfigured = Boolean(json.appsScriptConfigured);
        state.syncedAt = json.syncedAt;
        state.sheets = json.sheets;
        if (state.mode === 'two_way_apps_script') {
          const rolled = await autoRollControllingMonthIfNeeded();
          if (rolled) {
            state.loading = false;
            return loadControllingData(true);
          }
        }
        updateStatusUI();
        renderSubTabs();
        renderContent();
      } else {
        throw new Error('Data controlling belum tersedia');
      }
    } catch (err) {
      const area = document.getElementById('ctrl-content-area');
      if (area) area.innerHTML = `<div style="padding: 24px; color: #dc2626;">Gagal memuat data controlling: ${esc(err.message)}</div>`;
    } finally {
      state.loading = false;
      if (syncBtn) syncBtn.disabled = false;
    }
  }

  function bindToolbarEvents() {
    const btnSync = document.getElementById('ctrl-btn-sync');
    if (btnSync && !btnSync._bound) {
      btnSync._bound = true;
      btnSync.addEventListener('click', () => loadControllingData(true));
    }

    const btnSetup = document.getElementById('ctrl-btn-setup');
    const setupPanel = document.getElementById('ctrl-setup-panel');
    const btnCloseSetup = document.getElementById('ctrl-btn-close-setup');
    const inputUrl = document.getElementById('ctrl-apps-script-input');

    if (btnSetup && setupPanel && !btnSetup._bound) {
      btnSetup._bound = true;
      btnSetup.addEventListener('click', () => {
        setupPanel.style.display = setupPanel.style.display === 'none' ? 'block' : 'none';
        if (inputUrl && !inputUrl.value) inputUrl.value = getSavedScriptUrl();
      });
    }
    if (btnCloseSetup && setupPanel && !btnCloseSetup._bound) {
      btnCloseSetup._bound = true;
      btnCloseSetup.addEventListener('click', () => { setupPanel.style.display = 'none'; });
    }

    const btnSaveUrl = document.getElementById('ctrl-btn-save-url');
    const setupMsg = document.getElementById('ctrl-setup-msg');
    if (btnSaveUrl && inputUrl && !btnSaveUrl._bound) {
      btnSaveUrl._bound = true;
      btnSaveUrl.addEventListener('click', async () => {
        const url = inputUrl.value.trim();
        if (!url) return;
        saveScriptUrlLocal(url);
        if (setupMsg) {
          setupMsg.style.color = '#0369a1';
          setupMsg.textContent = 'Menyimpan & menguji koneksi...';
        }
        try {
          const res = await fetch('/api/controlling-data', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'saveConfig', appsScriptUrl: url })
          });
          const json = await res.json();
          if (json.ok) {
            if (setupMsg) {
              setupMsg.style.color = '#15803d';
              setupMsg.textContent = 'Berhasil tersambung! Menyinkronkan data...';
            }
            await loadControllingData();
            if (setupPanel) setupPanel.style.display = 'none';
          } else {
            if (setupMsg) {
              setupMsg.style.color = '#dc2626';
              setupMsg.textContent = json.error || 'Gagal menyimpan URL.';
            }
          }
        } catch (err) {
          if (setupMsg) {
            setupMsg.style.color = '#dc2626';
            setupMsg.textContent = 'Error: ' + err.message;
          }
        }
      });
    }

    const searchInput = document.getElementById('ctrl-search-model');
    if (searchInput && !searchInput._bound) {
      searchInput._bound = true;
      searchInput.addEventListener('input', (e) => {
        state.search = e.target.value || '';
        renderContent();
      });
    }

    const onlyTargetChk = document.getElementById('ctrl-only-target');
    if (onlyTargetChk && !onlyTargetChk._bound) {
      onlyTargetChk._bound = true;
      onlyTargetChk.addEventListener('change', (e) => {
        state.onlyTargeted = Boolean(e.target.checked);
        renderContent();
      });
    }
  }

  window.initControllingTab = function () {
    bindToolbarEvents();
    if (!state.initialized) {
      state.initialized = true;
      loadControllingData();
    }
  };
})();
