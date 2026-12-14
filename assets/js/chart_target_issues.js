/**
 * UNIVERSAL TARGET-MISS ISSUE MODULE (dashboard-tunas-kiaracondong.vercel.app)
 * Full CRUD (Create, Read, Update, Delete) for months where Actual < Target
 * Persisted in localStorage + /api/market-issues (Neon DB + JSON fallback).
 */
(function () {
  'use strict';

  const LS_KEY = 'kircon_chart_target_issues_v1';
  const API_URL = '/api/market-issues';
  let memoryStore = null;
  let dbSynced = false;
  const activeConfigs = {};

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeMonthList(val) {
    if (!val) return [];
    if (Array.isArray(val)) return val.filter(x => x && !x._dismissed && (x.title || x.desc));
    if (typeof val === 'object' && !val._dismissed && (val.title || val.desc)) return [{ id: 'legacy_0', title: val.title || '', desc: val.desc || '' }];
    return [];
  }

  function isMonthDismissed(val) {
    return val && typeof val === 'object' && !Array.isArray(val) && val._dismissed === true;
  }

  function loadStore() {
    if (memoryStore) return memoryStore;
    try {
      const raw = localStorage.getItem(LS_KEY);
      memoryStore = raw ? JSON.parse(raw) : {};
    } catch (e) {
      memoryStore = {};
    }
    if (!memoryStore || typeof memoryStore !== 'object') memoryStore = {};
    return memoryStore;
  }

  function saveStore(store, changedChartId, changedMonthKey) {
    memoryStore = store;
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(store));
    } catch (e) {}
    try {
      const payload = (changedChartId && changedMonthKey)
        ? {
            action: 'chart_issue_update',
            chartId: changedChartId,
            monthKey: changedMonthKey,
            value: (store[changedChartId] && Object.prototype.hasOwnProperty.call(store[changedChartId], changedMonthKey))
              ? store[changedChartId][changedMonthKey]
              : null
          }
        : { action: 'chart_issues_save', chartIssues: store };
      fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(() => {});
    } catch (e) {}
  }

  let syncInFlight = false;
  async function syncFromDb(force = false) {
    if (dbSynced && !force) return;
    if (syncInFlight) return;
    syncInFlight = true;
    dbSynced = true;
    try {
      const res = await fetch(API_URL + '?v=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      if (json && json.success && json.persistedDb && json.data && typeof json.data === 'object') {
        const remote = (json.data.__chart_issues__ && typeof json.data.__chart_issues__ === 'object')
          ? json.data.__chart_issues__
          : {};
        const nextStr = JSON.stringify(remote);
        const curStr = JSON.stringify(loadStore());
        if (nextStr !== curStr) {
          memoryStore = JSON.parse(nextStr);
          try { localStorage.setItem(LS_KEY, nextStr); } catch (e) {}
          Object.keys(activeConfigs).forEach(cid => {
            renderBox(activeConfigs[cid]);
          });
        }
      }
    } catch (e) {} finally {
      syncInFlight = false;
    }
  }
  function syncFromDbOnce() {
    return syncFromDb(false);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') syncFromDb(true);
    });
  }

  function getOrCreateMount(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const mountId = `target-issues-box-${canvasId}`;
    let box = document.getElementById(mountId);
    if (!box) {
      box = document.createElement('div');
      box.id = mountId;
      box.style.marginTop = '10px';
      const parent = canvas.parentElement;
      if (parent && parent.parentElement) {
        let host = parent.parentElement;
        const cs = window.getComputedStyle(host);
        if (!host.classList.contains('uct-chart-col') && (cs.display === 'grid' || cs.display === 'inline-grid' || (cs.display === 'flex' && cs.flexDirection !== 'column'))) {
          const colWrap = document.createElement('div');
          colWrap.className = 'uct-chart-col';
          colWrap.style.cssText = 'min-width:0;display:flex;flex-direction:column;';
          host.insertBefore(colWrap, parent);
          colWrap.appendChild(parent);
          host = colWrap;
        }
        host.appendChild(box);
      } else if (parent) {
        parent.appendChild(box);
      }
    }
    return box;
  }

  function formatVal(val, unit) {
    if (val === null || val === undefined || isNaN(val)) return '-';
    if (unit === '%') return Number(val).toFixed(1).replace('.', ',') + '%';
    if (unit === 'Jt') return 'Rp ' + Number(val).toFixed(1).replace('.', ',') + ' Jt';
    if (unit === 'M') return 'Rp ' + Number(val).toFixed(2).replace('.', ',') + ' M';
    return Number(val).toLocaleString('id-ID') + (unit ? ' ' + unit : '');
  }

  function renderBox(cfg) {
    if (!cfg || !cfg.chartId || !cfg.canvasId) return;
    activeConfigs[cfg.chartId] = cfg;

    const box = getOrCreateMount(cfg.canvasId);
    if (!box) return;

    const labels = cfg.labels || [];
    const actuals = cfg.actuals || [];
    const targets = Array.isArray(cfg.targets)
      ? cfg.targets
      : labels.map(() => (typeof cfg.targets === 'number' ? cfg.targets : 0));
    const unit = cfg.unit || '';

    const missedMonths = [];
    labels.forEach((lbl, idx) => {
      const act = actuals[idx];
      const tgt = targets[idx];
      if (act !== null && act !== undefined && !isNaN(act) && tgt !== null && tgt !== undefined && tgt > 0 && Number(act) < Number(tgt)) {
        missedMonths.push({
          key: String(lbl),
          actual: Number(act),
          target: Number(tgt)
        });
      }
    });

    const store = loadStore();
    const chartIssues = store[cfg.chartId] || {};

    const visibleMissed = missedMonths.filter(m => !isMonthDismissed(chartIssues[m.key]));
    // Sertakan juga bulan yang punya catatan manual walaupun sudah capai target
    const extraNoteMonths = [];
    labels.forEach((lbl, idx) => {
      const key = String(lbl);
      const alreadyInMissed = visibleMissed.some(m => m.key === key);
      if (!alreadyInMissed && !isMonthDismissed(chartIssues[key]) && normalizeMonthList(chartIssues[key]).length > 0) {
        extraNoteMonths.push({
          key,
          actual: Number(actuals[idx] ?? 0),
          target: Number(targets[idx] ?? 0),
          isManual: true
        });
      }
    });
    const displayCards = [...visibleMissed, ...extraNoteMonths];
    const allMonthOptions = labels.map((lbl, idx) => ({
      key: String(lbl),
      actual: Number(actuals[idx] ?? 0)
    }));

    const cardsHtml = displayCards.map(m => {
      const list = normalizeMonthList(chartIssues[m.key]);
      const itemsHtml = list.length > 0
        ? list.map((item, idx) => `
            <div style="background:#ffffff; border:1px solid #fecdd3; border-radius:6px; padding:6px 8px; display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
              <div style="font-size:11px; color:#0f172a; line-height:1.4;">
                ${item.title ? `<strong style="color:#9f1239;">${escapeHtml(item.title)}:</strong> ` : ''}${escapeHtml(item.desc)}
              </div>
              <div style="display:flex; gap:4px; flex-shrink:0;">
                <button type="button" class="cti-btn-edit" data-month="${escapeHtml(m.key)}" data-idx="${idx}" style="font-size:10px; font-weight:700; padding:2px 7px; border-radius:5px; border:1px solid #cbd5e1; background:#ffffff; color:#0f172a; cursor:pointer;">Edit</button>
                <button type="button" class="cti-btn-del" data-month="${escapeHtml(m.key)}" data-idx="${idx}" style="font-size:10px; font-weight:700; padding:2px 7px; border-radius:5px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; cursor:pointer;">Hapus</button>
              </div>
            </div>
          `).join('')
        : `<div style="font-size:10.5px; color:#94a3b8; font-style:italic;">Belum ada catatan issue untuk bulan ini.</div>`;

      return `
        <div style="background:${list.length > 0 ? '#fff1f2' : '#f8fafc'}; border:1px solid ${list.length > 0 ? '#fecdd3' : '#e2e8f0'}; border-left:3px solid ${list.length > 0 ? '#dc2626' : (m.isManual ? '#2563eb' : '#f59e0b')}; border-radius:8px; padding:8px 10px; display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span style="font-size:11px; font-weight:800; color:${m.isManual ? '#1d4ed8' : '#9f1239'}; background:${m.isManual ? '#dbeafe' : '#ffe4e6'}; padding:1px 7px; border-radius:999px;">${escapeHtml(m.key)}</span>
              <span style="font-size:10.5px; font-weight:700; color:#475569;">Aktual: <strong style="color:${m.isManual ? '#0f172a' : '#dc2626'};">${formatVal(m.actual, unit)}</strong> / Target: <strong>${formatVal(m.target, unit)}</strong></span>
            </div>
            <div style="display:flex; gap:4px; align-items:center;">
              <button type="button" class="cti-btn-add-month" data-month="${escapeHtml(m.key)}" style="font-size:10px; font-weight:700; padding:2px 8px; border-radius:5px; border:1px solid #cbd5e1; background:#ffffff; color:#0f172a; cursor:pointer;">+ Tambah</button>
              <button type="button" class="cti-btn-dismiss-month" data-month="${escapeHtml(m.key)}" title="Hapus kartu issue bulan ini" style="font-size:10px; font-weight:700; padding:2px 7px; border-radius:5px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; cursor:pointer;">✕ Hapus</button>
            </div>
          </div>
          ${itemsHtml}
        </div>
      `;
    }).join('');

    const headerStatusHtml = displayCards.length > 0
      ? `<div style="font-size:11px; font-weight:800; color:#b91c1c;">⚠ Issue &amp; Catatan Target (${displayCards.length})</div>`
      : `<div></div>`;

    box.innerHTML = displayCards.length > 0 ? `
      <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:10px; padding:8px 12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:6px;">
          ${headerStatusHtml}
          <div style="display:flex; gap:6px; align-items:center;">
            <button type="button" class="cti-btn-clear-all" style="font-size:10.5px; font-weight:700; padding:3px 9px; border-radius:6px; border:1px solid #cbd5e1; background:#ffffff; color:#475569; cursor:pointer;">Hapus Semua</button>
            <button type="button" class="cti-btn-add" style="font-size:10.5px; font-weight:700; padding:3px 9px; border-radius:6px; border:1px solid #fecaca; background:#fef2f2; color:#b91c1c; cursor:pointer;">+ Tambah Issue</button>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(250px, 1fr)); gap:8px;">
          ${cardsHtml}
        </div>
        <div class="cti-editor" style="display:none; margin-top:10px; padding:10px 12px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px;">
          <div style="display:grid; grid-template-columns:130px 1fr; gap:8px; margin-bottom:8px;">
            <select class="cti-sel-month" style="padding:6px 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:11.5px; font-weight:700;">
              ${allMonthOptions.map(m => `<option value="${escapeHtml(m.key)}">${escapeHtml(m.key)} (${formatVal(m.actual, unit)})</option>`).join('')}
            </select>
            <input type="text" class="cti-inp-title" placeholder="Judul issue (mis: Stok / Follow Up / Promo)" style="padding:6px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:11.5px;">
          </div>
          <textarea class="cti-inp-desc" rows="2" placeholder="Tuliskan penyebab tidak mencapai target &amp; rencana perbaikan..." style="width:100%; box-sizing:border-box; padding:6px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:11.5px; margin-bottom:8px;"></textarea>
          <div style="display:flex; justify-content:flex-end; gap:6px;">
            <button type="button" class="cti-btn-cancel" style="padding:5px 12px; font-size:11px; font-weight:700; border:1px solid #cbd5e1; background:#ffffff; border-radius:6px; cursor:pointer;">Batal</button>
            <button type="button" class="cti-btn-save" style="padding:5px 12px; font-size:11px; font-weight:700; border:none; background:#dc2626; color:#ffffff; border-radius:6px; cursor:pointer;">Simpan Issue</button>
          </div>
        </div>
      </div>
    ` : `
      <div>
        <div style="display:flex; justify-content:flex-end;">
          <button type="button" class="cti-btn-add" style="font-size:10.5px; font-weight:700; padding:3px 9px; border-radius:6px; border:1px solid #e2e8f0; background:#f8fafc; color:#475569; cursor:pointer;">+ Tambah Issue</button>
        </div>
        <div class="cti-editor" style="display:none; margin-top:8px; padding:10px 12px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px;">
          <div style="display:grid; grid-template-columns:130px 1fr; gap:8px; margin-bottom:8px;">
            <select class="cti-sel-month" style="padding:6px 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:11.5px; font-weight:700;">
              ${allMonthOptions.map(m => `<option value="${escapeHtml(m.key)}">${escapeHtml(m.key)} (${formatVal(m.actual, unit)})</option>`).join('')}
            </select>
            <input type="text" class="cti-inp-title" placeholder="Judul issue (mis: Stok / Follow Up / Promo)" style="padding:6px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:11.5px;">
          </div>
          <textarea class="cti-inp-desc" rows="2" placeholder="Tuliskan penyebab tidak mencapai target &amp; rencana perbaikan..." style="width:100%; box-sizing:border-box; padding:6px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:11.5px; margin-bottom:8px;"></textarea>
          <div style="display:flex; justify-content:flex-end; gap:6px;">
            <button type="button" class="cti-btn-cancel" style="padding:5px 12px; font-size:11px; font-weight:700; border:1px solid #cbd5e1; background:#ffffff; border-radius:6px; cursor:pointer;">Batal</button>
            <button type="button" class="cti-btn-save" style="padding:5px 12px; font-size:11px; font-weight:700; border:none; background:#dc2626; color:#ffffff; border-radius:6px; cursor:pointer;">Simpan Issue</button>
          </div>
        </div>
      </div>
    `;

    const editor = box.querySelector('.cti-editor');
    const selMonth = box.querySelector('.cti-sel-month');
    const inpTitle = box.querySelector('.cti-inp-title');
    const inpDesc = box.querySelector('.cti-inp-desc');
    let editingIdx = -1;

    const openEditor = (mKey, idx = -1) => {
      if (!editor) return;
      editingIdx = idx;
      editor.style.display = 'block';
      if (mKey && selMonth) selMonth.value = mKey;
      if (selMonth) selMonth.disabled = idx >= 0;
      const list = normalizeMonthList((loadStore()[cfg.chartId] || {})[selMonth.value]);
      const cur = (idx >= 0 && list[idx]) ? list[idx] : {};
      if (inpTitle) inpTitle.value = cur.title || '';
      if (inpDesc) inpDesc.value = cur.desc || '';
      if (inpTitle) inpTitle.focus();
    };

    const btnAdd = box.querySelector('.cti-btn-add');
    if (btnAdd) btnAdd.addEventListener('click', () => openEditor((displayCards[0] || allMonthOptions[0])?.key, -1));

    const btnClearAll = box.querySelector('.cti-btn-clear-all');
    if (btnClearAll) {
      btnClearAll.addEventListener('click', () => {
        const st = loadStore();
        if (!st[cfg.chartId]) st[cfg.chartId] = {};
        displayCards.forEach(m => {
          st[cfg.chartId][m.key] = { _dismissed: true };
        });
        saveStore(st);
        renderBox(cfg);
      });
    }

    box.querySelectorAll('.cti-btn-dismiss-month').forEach(b => {
      b.addEventListener('click', () => {
        const mKey = b.getAttribute('data-month');
        const st = loadStore();
        if (!st[cfg.chartId]) st[cfg.chartId] = {};
        st[cfg.chartId][mKey] = { _dismissed: true };
        saveStore(st, cfg.chartId, mKey);
        renderBox(cfg);
      });
    });

    box.querySelectorAll('.cti-btn-add-month').forEach(b => {
      b.addEventListener('click', () => openEditor(b.getAttribute('data-month'), -1));
    });

    box.querySelectorAll('.cti-btn-edit').forEach(b => {
      b.addEventListener('click', () => openEditor(b.getAttribute('data-month'), Number(b.getAttribute('data-idx'))));
    });

    box.querySelectorAll('.cti-btn-del').forEach(b => {
      b.addEventListener('click', () => {
        const mKey = b.getAttribute('data-month');
        const idx = Number(b.getAttribute('data-idx'));
        const st = loadStore();
        if (!st[cfg.chartId]) st[cfg.chartId] = {};
        const list = normalizeMonthList(st[cfg.chartId][mKey]);
        if (idx >= 0 && idx < list.length) {
          list.splice(idx, 1);
          if (list.length > 0) st[cfg.chartId][mKey] = list;
          else delete st[cfg.chartId][mKey];
          saveStore(st, cfg.chartId, mKey);
        }
        renderBox(cfg);
      });
    });

    const btnCancel = box.querySelector('.cti-btn-cancel');
    if (btnCancel) btnCancel.addEventListener('click', () => { editor.style.display = 'none'; });

    const btnSave = box.querySelector('.cti-btn-save');
    if (btnSave) {
      btnSave.addEventListener('click', () => {
        const mKey = selMonth ? selMonth.value : '';
        const title = (inpTitle ? inpTitle.value : '').trim();
        const desc = (inpDesc ? inpDesc.value : '').trim();
        if (!mKey || !desc) {
          if (inpDesc) inpDesc.focus();
          return;
        }
        const st = loadStore();
        if (!st[cfg.chartId]) st[cfg.chartId] = {};
        const list = normalizeMonthList(st[cfg.chartId][mKey]);
        const entry = { id: Date.now().toString(36), title: title || `Issue ${mKey}`, desc };
        if (editingIdx >= 0 && editingIdx < list.length) {
          list[editingIdx] = { ...list[editingIdx], ...entry };
        } else {
          list.push(entry);
        }
        st[cfg.chartId][mKey] = list;
        saveStore(st, cfg.chartId, mKey);
        renderBox(cfg);
      });
    }
  }

  window.ChartTargetIssues = {
    render: function (cfg) {
      syncFromDbOnce();
      renderBox(cfg);
    }
  };
})();
