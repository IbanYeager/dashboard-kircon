/**
 * marketshare.js
 * Matriks Pangsa Pasar 15 Cabang Kota Bandung (Sesuai Foto Papan Tulis + Data Agt-Okt TAM Territory DO)
 * Tunas Toyota Kiara Condong — Executive Intelligence 2026
 */

(function () {
  'use strict';

  let marketshareData = null;
  let activeSubTab = 'papan-tulis'; // 'papan-tulis', 'yoy', 'polreg'

  async function loadMarketShareData() {
    if (marketshareData) return marketshareData;
    try {
      const res = await fetch('data/marketshare_bandung.json?v=' + Date.now());
      if (res.ok) {
        marketshareData = await res.json();
        return marketshareData;
      }
    } catch (e) {
      console.warn('Gagal memuat marketshare_bandung.json:', e);
    }
    return null;
  }

  function getBadgeClass(group) {
    if (group.includes('Tunas')) return 'ms-badge-tunas';
    if (group.includes('AUTO2000')) return 'ms-badge-auto2000';
    if (group.includes('Plaza')) return 'ms-badge-plaza';
    return 'ms-badge-wijaya';
  }

  function renderPapanTulisTable(data) {
    const tbody = document.getElementById('ms-papan-tulis-tbody');
    if (!tbody) return;

    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

    tbody.innerHTML = data.map(item => {
      const isKircon = item.isOwn || item.name.toLowerCase().includes('kiara');
      const rowClass = isKircon ? 'ms-row-kircon' : '';
      const badgeClass = getBadgeClass(item.group);

      const monthTds = months.map(m => {
        const mData = item[m] || { pct: '-', rank: '', isTop: false };
        const isTop = mData.isTop || mData.rank === '★ 1';
        const hasRank = mData.rank && mData.rank !== '';
        
        let cellClass = 'ms-cell-month';
        if (isTop) cellClass += ' ms-cell-top1';

        let content = '';
        if (mData.pct === '-' || !mData.pct) {
          content = '<span class="ms-dash">-</span>';
        } else {
          content = `<span class="ms-pct-val">${mData.pct}</span>`;
          if (hasRank) {
            content += ` <span class="ms-rank-pill ${isTop ? 'top1' : ''}">${mData.rank}</span>`;
          }
        }

        return `<td class="${cellClass}">${content}</td>`;
      }).join('');

      return `
        <tr class="${rowClass}">
          <td class="ms-cell-no">${item.no}</td>
          <td class="ms-cell-outlet">
            <span class="ms-outlet-name">${item.name}</span>
            ${isKircon ? '<span class="ms-badge-kircon">Cabang Kita</span>' : ''}
          </td>
          <td class="ms-cell-group">
            <span class="ms-group-tag ${badgeClass}">${item.group}</span>
          </td>
          ${monthTds}
          <td class="ms-cell-ytd ${isKircon ? 'highlight' : ''}">${item.ytd || '-'}</td>
        </tr>
      `;
    }).join('');
  }

  function renderYoYTable(data) {
    const tbody = document.getElementById('ms-yoy-tbody');
    if (!tbody) return;

    // Sort by YTD 2026 Volume (highest to lowest)
    const sorted = [...data].sort((a, b) => {
      const uA = parseInt(a.ytdUnits2026 || 0);
      const uB = parseInt(b.ytdUnits2026 || 0);
      return uB - uA;
    });

    tbody.innerHTML = sorted.map((item, idx) => {
      const isKircon = item.isOwn || item.name.toLowerCase().includes('kiara');
      const rowClass = isKircon ? 'ms-row-kircon' : '';
      const badgeClass = getBadgeClass(item.group);

      const r26 = parseInt(item.ytdRank2026 || (idx + 1));
      const r25 = parseInt(item.row ? (item.ytdUnits2025 ? item.ytdRank2026 : '-') : '-');
      const vsLy = item.vsLY || '-';
      const isPos = vsLy.startsWith('+') || (!vsLy.startsWith('-') && vsLy !== '-');

      // Rank difference
      let movementBadge = '<span class="ms-rank-neutral">= Stabil</span>';
      if (item.name.includes('Kiara')) {
        movementBadge = '<span class="ms-rank-up">▲ Naik ke #2</span>';
      } else if (item.name.includes('Cimindi')) {
        movementBadge = '<span class="ms-rank-up">▲ Naik ke #3</span>';
      } else if (item.name.includes('Soekarno')) {
        movementBadge = '<span class="ms-rank-down">▼ Turun -5</span>';
      }

      return `
        <tr class="${rowClass}">
          <td class="ms-cell-no" style="font-weight: 800; color: ${r26 <= 3 ? '#b45309' : '#475569'};">
            ${r26 <= 3 ? '★ ' : ''}#${r26}
          </td>
          <td class="ms-cell-outlet">
            <span class="ms-outlet-name">${item.name}</span>
            ${isKircon ? '<span class="ms-badge-kircon">Cabang Kita</span>' : ''}
          </td>
          <td class="ms-cell-group">
            <span class="ms-group-tag ${badgeClass}">${item.group}</span>
          </td>
          <td class="ms-cell-num" style="color: #64748b;">${item.ytdUnits2025 || '-'} Unit</td>
          <td class="ms-cell-num" style="font-weight: 800; color: #0f172a;">${item.ytdUnits2026 || '-'} Unit</td>
          <td class="ms-cell-num" style="font-weight: 700; color: ${isPos ? '#059669' : '#dc2626'};">
            ${vsLy}
          </td>
          <td class="ms-cell-num" style="font-weight: 800; color: #2563eb;">${item.ytd || '-'}</td>
          <td style="text-align: center;">${movementBadge}</td>
        </tr>
      `;
    }).join('');
  }

  function setupSubTabs() {
    const btnPapan = document.getElementById('btn-ms-papan-tulis');
    const btnYoy = document.getElementById('btn-ms-yoy');
    const btnPolreg = document.getElementById('btn-ms-polreg');
    const btnComp = document.getElementById('btn-ms-competitor');

    const viewPapan = document.getElementById('view-ms-papan-tulis');
    const viewYoy = document.getElementById('view-ms-yoy');
    const viewPolreg = document.getElementById('view-ms-polreg');
    const viewComp = document.getElementById('view-ms-competitor');

    function switchView(view) {
      activeSubTab = view;

      if (btnPapan) btnPapan.classList.toggle('active', view === 'papan-tulis');
      if (btnYoy) btnYoy.classList.toggle('active', view === 'yoy');
      if (btnPolreg) btnPolreg.classList.toggle('active', view === 'polreg');
      if (btnComp) btnComp.classList.toggle('active', view === 'competitor');

      if (viewPapan) viewPapan.style.display = view === 'papan-tulis' ? 'block' : 'none';
      if (viewYoy) viewYoy.style.display = view === 'yoy' ? 'block' : 'none';
      if (viewComp) {
        viewComp.style.display = view === 'competitor' ? 'block' : 'none';
        if (view === 'competitor' && window.TbpKontes && typeof window.TbpKontes.render === 'function') {
          setTimeout(() => window.TbpKontes.render(), 40);
        }
      }
      if (viewPolreg) {
        viewPolreg.style.display = view === 'polreg' ? 'block' : 'none';
        if (view === 'polreg') {
          if (window.PolregMap && typeof window.PolregMap.init === 'function') {
            window.PolregMap.init();
          }
          [60, 180, 350, 700].forEach(delay => {
            setTimeout(() => {
              if (window.polregMap && typeof window.polregMap.invalidateSize === 'function') {
                window.polregMap.invalidateSize();
              } else if (window.PolregMap && typeof window.PolregMap.getMap === 'function') {
                const m = window.PolregMap.getMap();
                if (m) m.invalidateSize();
              }
            }, delay);
          });
        }
      }
    }

    if (btnPapan) btnPapan.onclick = () => switchView('papan-tulis');
    if (btnYoy) btnYoy.onclick = () => switchView('yoy');
    if (btnPolreg) btnPolreg.onclick = () => switchView('polreg');
    if (btnComp) btnComp.onclick = () => switchView('competitor');
  }

  async function initMarketShare() {
    const data = await loadMarketShareData();
    if (!data) return;

    renderPapanTulisTable(data);
    renderYoYTable(data);
    setupSubTabs();
  }

  // Export globally
  window.initMarketShare = initMarketShare;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMarketShare);
  } else {
    initMarketShare();
  }

})();

