/**
 * CR Real Promotor Monthly Issues & Editable Notes
 * Mirrors the Sales monthly issue editor pattern with Postgres + localStorage persistence.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'kircon_cr_rp_issues_v1';
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FULL_MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const DEFAULT_RP_VALS = [94, 96, 95, 95, 96, 94, 95, 96, 95, 95, 95, null];

  const DEFAULT_ISSUES_2026 = {
    Jan: {
      title: 'Penyesuaian Libur Awal Tahun & Proses STNK',
      desc: 'Sebagian kecil pelanggan (6%) menyoroti jeda proses administrasi STNK awal tahun serta jadwal follow up pasca libur tahun baru.'
    },
    Feb: {
      title: 'Serah Terima Unit & Follow Up H+3 Optimal',
      desc: 'Tim sales & CRC konsisten melakukan sapaan H+3 dan memastikan kelengkapan unit saat delivery sehingga Real Promotor naik ke 96%.'
    },
    Mar: {
      title: 'Antrean Bengkel Jelang Periode Mudik',
      desc: 'Peningkatan volume servis pra-mudik sempat membuat waktu tunggu ruang tunggu sedikit lebih lama di beberapa slot akhir pekan.'
    },
    Apr: {
      title: 'Normalisasi Antrean Pasca Libur Lebaran',
      desc: 'Penjadwalan ulang booking servis pasca Lebaran berjalan baik, namun 5% responden masih menunggu ketersediaan part tertentu.'
    },
    May: {
      title: 'Aktivasi Program CX Kiara & Mempesona',
      desc: 'Pendampingan langsung CRC kepada pelanggan baru dan servis berkala menjaga rasio promotor tetap tinggi di angka 96%.'
    },
    Jun: {
      title: 'Lonjakan Servis Liburan Sekolah',
      desc: 'Kepadatan bengkel pada pekan kedua dan ketiga Juni menyebabkan sedikit keterlambatan estimasi selesai pada 6% pelanggan.'
    },
    Jul: {
      title: 'Konsistensi Standar Pelayanan Showroom & GR',
      desc: 'Kecepatan respon chat WhatsApp dan follow up pasca servis kembali stabil sehingga Real Promotor terjaga di 95%.'
    },
    Aug: {
      title: 'Optimalisasi Personal Touch & Promo Kemerdekaan',
      desc: 'Program apresiasi pelanggan Agustus meningkatkan antusiasme rekomendasi pelanggan hingga mencapai 96%.'
    },
    Sep: {
      title: 'Stabilisasi Skor CX & Penanganan Cepat Masukan',
      desc: 'Penanganan langsung terhadap masukan pelanggan di hari yang sama menjaga tingkat promotor konsisten di 95%.'
    },
    Oct: {
      title: 'Penguatan Edukasi mTOYOTA & Serah Terima',
      desc: 'Penjelasan fitur T-Intouch dan jadwal servis gratis pertama membantu menjaga persepsi positif pelanggan di 95%.'
    },
    Nov: {
      title: 'Kesiapan Layanan Akhir Tahun & Follow Up',
      desc: 'Ketersediaan slot booking dan komunikasi proaktif SA/Sales mempertahankan Real Promotor tetap kuat di 95%.'
    }
  };

  let customStore = loadLocalStore();
  let monthlyValuesCache = [...DEFAULT_RP_VALS];

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadLocalStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveLocalStore(store) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  function getSelectedYear() {
    const sel = document.getElementById('filter-year');
    return sel && sel.value ? String(sel.value) : '2026';
  }

  function getMergedIssues(year) {
    const yr = String(year || getSelectedYear());
    const base = yr === '2026' ? DEFAULT_ISSUES_2026 : {};
    const result = {};
    Object.keys(base).forEach(k => { result[k] = { ...base[k], isCustom: false }; });

    const yrCustom = customStore[yr];
    if (yrCustom && typeof yrCustom === 'object') {
      Object.keys(yrCustom).forEach(m => {
        const item = yrCustom[m];
        if (item && (item.title || item.desc)) {
          result[m] = {
            title: item.title || (result[m] && result[m].title) || `Catatan ${m}`,
            desc: item.desc || '',
            isCustom: true
          };
        }
      });
    }
    return result;
  }

  function getIssue(year, monthShort) {
    const merged = getMergedIssues(year);
    return merged[monthShort] || null;
  }

  function setMonthlyValues(vals) {
    if (Array.isArray(vals) && vals.length > 0) {
      monthlyValuesCache = vals;
    }
  }

  function renderIssuePanel() {
    const container = document.getElementById('cr-rp-issue-panel');
    if (!container) return;

    const yr = getSelectedYear();
    const merged = getMergedIssues(yr);
    const hasCustom = customStore[yr] && Object.keys(customStore[yr]).length > 0;

    const activeMonths = MONTHS.filter((m, idx) => {
      const val = monthlyValuesCache[idx];
      return (val !== null && val !== undefined) || Boolean(merged[m]);
    });

    const cardsHtml = activeMonths.map(m => {
      const idx = MONTHS.indexOf(m);
      const val = monthlyValuesCache[idx];
      const hasVal = val !== null && val !== undefined;
      const nonVal = hasVal ? +(100 - val).toFixed(1) : null;
      const info = merged[m];
      const mFull = FULL_MONTHS[idx] || m;

      const isLow = hasVal && val <= 94;
      const bg = isLow ? '#fffbeb' : '#f0fdfa';
      const border = isLow ? '#fde68a' : '#99f6e4';
      const accent = isLow ? '#d97706' : '#0d9488';
      const titleCol = isLow ? '#92400e' : '#115e59';
      const badgeBg = isLow ? '#fef3c7' : '#ccfbf1';

      const scoreBadge = hasVal
        ? `<span style="font-size:10px; font-weight:800; color:${accent}; background:${badgeBg}; padding:1px 7px; border-radius:10px; white-space:nowrap;">${val}% &bull; Non ${nonVal}%</span>`
        : '';

      return `
        <div style="background:${bg}; border:1px solid ${border}; border-left:3.5px solid ${accent}; border-radius:8px; padding:8px 10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:3px;">
            <span style="font-size:11px; font-weight:800; color:${titleCol};">
              ${esc(mFull)} ${esc(yr)}${info ? ': ' + esc(info.title) : ''}
              ${info && info.isCustom ? '<span style="font-size:9px; font-weight:700; background:#dbeafe; color:#1d4ed8; padding:1px 5px; border-radius:6px; margin-left:4px;">Diedit</span>' : ''}
            </span>
            <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
              ${scoreBadge}
              <button type="button" class="btn-edit-cr-rp-issue" data-month="${m}" title="Edit issue ${esc(mFull)}"
                style="border:1px solid ${border}; background:#ffffff; color:${titleCol}; border-radius:5px; padding:2px 6px; font-size:10px; cursor:pointer;">
                <i class="fa-solid fa-pen"></i>
              </button>
            </div>
          </div>
          <p style="margin:0; font-size:11px; color:#334155; line-height:1.45;">
            ${info ? esc(info.desc) : '<span style="color:#94a3b8; font-style:italic;">Belum ada catatan issue untuk bulan ini. Klik ikon pensil untuk menambahkan.</span>'}
          </p>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div style="margin-top:14px; padding-top:12px; border-top:1px solid #f1f5f9;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
          <div style="font-size:11px; font-weight:800; color:#475569; text-transform:uppercase; letter-spacing:0.3px;">
            <i class="fa-solid fa-clipboard-list" style="margin-right:5px; color:#0d9488;"></i>Issue &amp; Penyebab Skor Real Promotor Bulanan (${esc(yr)})
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <button type="button" id="btn-cr-rp-add-issue"
              style="border:1px solid #99f6e4; background:#f0fdfa; color:#0f766e; border-radius:6px; padding:3px 9px; font-size:10.5px; font-weight:700; cursor:pointer;">
              <i class="fa-solid fa-pen-to-square" style="margin-right:4px;"></i>Input / Edit Issue
            </button>
            ${hasCustom ? `<button type="button" id="btn-cr-rp-reset-issues" style="border:1px solid #fecaca; background:#fef2f2; color:#dc2626; border-radius:6px; padding:3px 9px; font-size:10.5px; font-weight:700; cursor:pointer;">Reset Default</button>` : ''}
          </div>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:8px; max-height:245px; overflow-y:auto; padding-right:2px;">
          ${cardsHtml}
        </div>
      </div>
    `;

    container.querySelectorAll('.btn-edit-cr-rp-issue').forEach(btn => {
      btn.addEventListener('click', () => openModal(btn.getAttribute('data-month') || 'Jan'));
    });

    const btnAdd = document.getElementById('btn-cr-rp-add-issue');
    if (btnAdd) btnAdd.addEventListener('click', () => openModal('Jan'));

    const btnReset = document.getElementById('btn-cr-rp-reset-issues');
    if (btnReset) btnReset.addEventListener('click', handleResetYear);
  }

  function ensureModal() {
    if (document.getElementById('cr-rp-issue-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'cr-rp-issue-modal';
    modal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(15,23,42,0.55); z-index:99999; align-items:center; justify-content:center; backdrop-filter:blur(3px);';
    modal.innerHTML = `
      <div style="background:#ffffff; border-radius:12px; width:92%; max-width:500px; box-shadow:0 20px 40px rgba(0,0,0,0.22); border:1px solid #e2e8f0; overflow:hidden;">
        <div style="display:flex; justify-content:space-between; align-items:center; padding:14px 20px; background:#f8fafc; border-bottom:1px solid #e2e8f0;">
          <h4 style="margin:0; font-size:14.5px; font-weight:800; color:#0f172a;">
            <i class="fa-solid fa-pen-to-square" style="color:#0d9488; margin-right:6px;"></i>Edit Issue Real Promotor Bulanan
          </h4>
          <button type="button" id="cr-rp-modal-close" style="background:none; border:none; font-size:20px; cursor:pointer; color:#64748b; line-height:1;">&times;</button>
        </div>
        <form id="cr-rp-issue-form" style="padding:18px 20px; display:flex; flex-direction:column; gap:12px;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <div>
              <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:4px;">Tahun</label>
              <input type="text" id="cr-rp-input-year" readonly
                style="width:100%; box-sizing:border-box; padding:7px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px; font-weight:700; background:#f1f5f9; color:#334155;">
            </div>
            <div>
              <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:4px;">Bulan</label>
              <select id="cr-rp-input-month"
                style="width:100%; box-sizing:border-box; padding:7px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px; font-weight:700; background:#ffffff;">
                ${MONTHS.map((m, idx) => `<option value="${m}">${FULL_MONTHS[idx]}</option>`).join('')}
              </select>
            </div>
          </div>
          <div>
            <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:4px;">Judul / Penyebab Utama</label>
            <input type="text" id="cr-rp-input-title" required placeholder="Contoh: Antrean servis libur sekolah..."
              style="width:100%; box-sizing:border-box; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;">
          </div>
          <div>
            <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:4px;">Penjelasan Detail (Kenapa Angkanya Segitu)</label>
            <textarea id="cr-rp-input-desc" rows="3" required placeholder="Tuliskan penjelasan penyebab skor Real Promotor pada bulan tersebut..."
              style="width:100%; box-sizing:border-box; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px; resize:vertical;"></textarea>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:4px; padding-top:12px; border-top:1px solid #f1f5f9;">
            <button type="button" id="cr-rp-btn-delete"
              style="padding:7px 12px; border-radius:6px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; font-size:12px; font-weight:700; cursor:pointer;">
              Kembalikan Default
            </button>
            <div style="display:flex; gap:8px;">
              <button type="button" id="cr-rp-btn-cancel"
                style="padding:7px 14px; border-radius:6px; border:1px solid #cbd5e1; background:#ffffff; color:#475569; font-size:12px; font-weight:700; cursor:pointer;">
                Batal
              </button>
              <button type="submit" id="cr-rp-btn-save"
                style="padding:7px 16px; border-radius:6px; border:none; background:#0d9488; color:#ffffff; font-size:12px; font-weight:700; cursor:pointer;">
                Simpan Issue
              </button>
            </div>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => { modal.style.display = 'none'; };
    document.getElementById('cr-rp-modal-close').addEventListener('click', closeModal);
    document.getElementById('cr-rp-btn-cancel').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    document.getElementById('cr-rp-input-month').addEventListener('change', (e) => {
      fillModalFields(getSelectedYear(), e.target.value);
    });

    document.getElementById('cr-rp-issue-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const year = document.getElementById('cr-rp-input-year').value;
      const month = document.getElementById('cr-rp-input-month').value;
      const title = document.getElementById('cr-rp-input-title').value.trim();
      const desc = document.getElementById('cr-rp-input-desc').value.trim();

      if (!customStore[year]) customStore[year] = {};
      customStore[year][month] = { title, desc, updatedAt: new Date().toISOString() };
      saveLocalStore(customStore);

      const saveBtn = document.getElementById('cr-rp-btn-save');
      saveBtn.disabled = true;
      saveBtn.textContent = 'Menyimpan...';
      try {
        await fetch('/api/market-issues', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save', year: 'cr_' + year, kind: 'monthly', key: month, title, desc })
        });
      } catch (err) {}
      saveBtn.disabled = false;
      saveBtn.textContent = 'Simpan Issue';
      closeModal();
      renderIssuePanel();
    });

    document.getElementById('cr-rp-btn-delete').addEventListener('click', async () => {
      const year = document.getElementById('cr-rp-input-year').value;
      const month = document.getElementById('cr-rp-input-month').value;
      if (customStore[year] && customStore[year][month]) {
        delete customStore[year][month];
        if (Object.keys(customStore[year]).length === 0) delete customStore[year];
        saveLocalStore(customStore);
      }
      try {
        await fetch('/api/market-issues', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'delete', year: 'cr_' + year, kind: 'monthly', key: month })
        });
      } catch (err) {}
      closeModal();
      renderIssuePanel();
    });
  }

  function fillModalFields(year, month) {
    const info = getIssue(year, month);
    document.getElementById('cr-rp-input-year').value = year;
    document.getElementById('cr-rp-input-month').value = month;
    document.getElementById('cr-rp-input-title').value = info ? info.title : '';
    document.getElementById('cr-rp-input-desc').value = info ? info.desc : '';
  }

  function openModal(monthShort) {
    ensureModal();
    const yr = getSelectedYear();
    fillModalFields(yr, monthShort || 'Jan');
    document.getElementById('cr-rp-issue-modal').style.display = 'flex';
  }

  async function handleResetYear() {
    const yr = getSelectedYear();
    delete customStore[yr];
    saveLocalStore(customStore);
    try {
      await fetch('/api/market-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset', year: 'cr_' + yr })
      });
    } catch (err) {}
    renderIssuePanel();
  }

  async function syncFromServer() {
    try {
      const res = await fetch('/api/market-issues');
      if (!res.ok) return;
      const json = await res.json();
      if (json && json.success && json.data && typeof json.data === 'object') {
        Object.keys(json.data).forEach(k => {
          if (k.startsWith('cr_') && json.data[k] && json.data[k].monthly) {
            const yr = k.slice(3);
            customStore[yr] = { ...(customStore[yr] || {}), ...json.data[k].monthly };
          }
        });
        saveLocalStore(customStore);
        renderIssuePanel();
      }
    } catch (e) {}
  }

  window.CrRealPromotorIssues = {
    setMonthlyValues,
    renderIssuePanel,
    getIssue,
    openModal
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      renderIssuePanel();
      syncFromServer();
    });
  } else {
    renderIssuePanel();
    syncFromServer();
  }
})();

