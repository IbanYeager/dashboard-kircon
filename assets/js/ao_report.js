/**
 * AO REPORT 2026 - Tunas Toyota Kiaracondong
 * High-fidelity Native Excel Spreadsheet Viewer
 * Displays unaltered Excel sheets from January to October 2026
 */

(function () {
  'use strict';

  const AO_MONTHS = [
    { id: 'jan', label: 'Januari',   fullName: 'Januari 2026',   short: 'JAN', file: 'AO TUNAS TOYOTA JAN 2026.xlsx',     dateStr: '25 Jan 2026', size: '855 KB' },
    { id: 'feb', label: 'Februari',  fullName: 'Februari 2026',  short: 'FEB', file: 'AO TUNAS TOYOTA FEBUARI 2026.xlsx', dateStr: '25 Feb 2026', size: '857 KB' },
    { id: 'mar', label: 'Maret',     fullName: 'Maret 2026',     short: 'MAR', file: 'AO TUNAS TOYOTA MARET 2026.xlsx',   dateStr: '25 Mar 2026', size: '855 KB' },
    { id: 'apr', label: 'April',     fullName: 'April 2026',     short: 'APR', file: 'AO TUNAS TOYOTA APRIL 2026.xlsx',   dateStr: '25 Apr 2026', size: '855 KB' },
    { id: 'mei', label: 'Mei',       fullName: 'Mei 2026',       short: 'MEI', file: 'AO TUNAS TOYOTA MEI 2026.xlsx',     dateStr: '25 Mei 2026', size: '857 KB' },
    { id: 'jun', label: 'Juni',      fullName: 'Juni 2026',      short: 'JUN', file: 'AO TUNAS TOYOTA JUNI 2026.xlsx',    dateStr: '25 Jun 2026', size: '854 KB' },
    { id: 'jul', label: 'Juli',      fullName: 'Juli 2026',      short: 'JUL', file: 'AO TUNAS TOYOTA JULI 2026.xlsx',    dateStr: '25 Jul 2026', size: '856 KB' },
    { id: 'agu', label: 'Agustus',   fullName: 'Agustus 2026',   short: 'AGU', file: 'AO TUNAS TOYOTA AGUSTUS 2026.xlsx', dateStr: '25 Agu 2026', size: '857 KB' },
    { id: 'sep', label: 'September', fullName: 'September 2026', short: 'SEP', file: 'AO TUNAS TOYOTA SEPT 2026.xlsx',    dateStr: '25 Sep 2026', size: '862 KB' },
    { id: 'okt', label: 'Oktober',   fullName: 'Oktober 2026',   short: 'OKT', file: 'AO TUNAS TOYOTA OKT 2026.xlsx',     dateStr: '25 Okt 2026', size: '856 KB' },
    { id: 'nov', label: 'November',  fullName: 'November 2026',  short: 'NOV', file: 'AO TUNAS TOYOTA NOV 2026.xlsx',     dateStr: '25 Nov 2026', size: '825 KB' },
    { id: 'des', label: 'Desember',  fullName: 'Desember 2026',  short: 'DES', file: 'AO TUNAS TOYOTA DES 2026.xlsx',     dateStr: '16 Des 2026', size: '830 KB' }
  ];

  const AO_SHEETS = [
    { file: 'sheet002.htm', name: 'AO Report(0)',     icon: 'fa-chart-pie',          badge: 'Utama', isPrimary: true },
    { file: 'sheet003.htm', name: 'Remaining Target', icon: 'fa-bullseye',           badge: '' },
    { file: 'sheet004.htm', name: 'OS',               icon: 'fa-boxes-stacked',      badge: '' },
    { file: 'sheet005.htm', name: 'Pvt OS',           icon: 'fa-users-gear',         badge: '' },
    { file: 'sheet006.htm', name: 'Aging',            icon: 'fa-clock-rotate-left',  badge: '' },
    { file: 'sheet007.htm', name: 'Reason Unmatch',   icon: 'fa-triangle-exclamation', badge: '' },
    { file: 'sheet008.htm', name: 'Action Plan',      icon: 'fa-list-check',         badge: '' },
    { file: 'sheet009.htm', name: 'List',             icon: 'fa-table-list',         badge: '' },
    { file: 'sheet010.htm', name: 'List Model',       icon: 'fa-car',                badge: '' },
    { file: 'sheet001.htm', name: 'How To',           icon: 'fa-circle-info',        badge: '' }
  ];

  let currentMonthId = 'des'; // Default to latest month (Desember)
  let currentSheetFile = 'sheet002.htm'; // Default to AO Report(0)
  let currentZoom = 100;
  let isFullscreen = false;
  let isInitialized = false;

  // Initialize state from storage if exists
  try {
    const savedMonth = localStorage.getItem('ao_report_selected_month');
    if (savedMonth && AO_MONTHS.some(m => m.id === savedMonth)) {
      currentMonthId = savedMonth;
    }
    const savedSheet = localStorage.getItem('ao_report_selected_sheet');
    if (savedSheet && AO_SHEETS.some(s => s.file === savedSheet)) {
      currentSheetFile = savedSheet;
    }
  } catch (e) {
    // Ignore storage errors
  }

  function getMonthObj(id) {
    return AO_MONTHS.find(m => m.id === id) || AO_MONTHS[AO_MONTHS.length - 1];
  }

  function getSheetObj(file) {
    return AO_SHEETS.find(s => s.file === file) || AO_SHEETS[0];
  }

  function getCurrentSrc() {
    return `data/ao_report/${currentMonthId}/index_files/${currentSheetFile}`;
  }

  function getCurrentDownloadUrl() {
    const m = getMonthObj(currentMonthId);
    return `data/ao_report/files/${encodeURIComponent(m.file)}`;
  }

  function initAoReportTab() {
    if (!isInitialized) {
      buildMonthSelector();
      buildSheetTabs();
      bindControls();
      isInitialized = true;
    }
    updateView();
  }

  function buildMonthSelector() {
    const track = document.getElementById('ao-month-pills-track');
    if (!track) return;

    track.innerHTML = '';
    AO_MONTHS.forEach(m => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ao-month-pill-btn ${m.id === currentMonthId ? 'active' : ''}`;
      btn.setAttribute('data-month', m.id);
      btn.title = `Pilih Data AO Report Bulan ${m.fullName}`;
      btn.innerHTML = `<span class="ao-month-dot"></span><span>${m.label}</span>`;
      btn.addEventListener('click', () => {
        selectMonth(m.id);
      });
      track.appendChild(btn);
    });

    // Mobile Select
    const select = document.getElementById('ao-month-select-mobile');
    if (select) {
      select.innerHTML = '';
      AO_MONTHS.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = m.fullName;
        if (m.id === currentMonthId) opt.selected = true;
        select.appendChild(opt);
      });
      select.addEventListener('change', (e) => {
        selectMonth(e.target.value);
      });
    }
  }

  function buildSheetTabs() {
    const bar = document.getElementById('ao-sheet-tabs-bar');
    if (!bar) return;

    bar.innerHTML = '';
    AO_SHEETS.forEach(s => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ao-sheet-tab-btn ${s.file === currentSheetFile ? 'active' : ''}`;
      btn.setAttribute('data-sheet', s.file);
      btn.title = `Buka Lembar Kerja: ${s.name}`;
      btn.innerHTML = `
        <i class="fa-solid ${s.icon}"></i>
        <span>${s.name}</span>
        ${s.badge ? `<span style="font-size: 9.5px; padding: 1px 5px; border-radius: 4px; background: #ecfdf5; color: #059669; font-weight: 800; border: 1px solid #a7f3d0;">${s.badge}</span>` : ''}
      `;
      btn.addEventListener('click', () => {
        selectSheet(s.file);
      });
      bar.appendChild(btn);
    });
  }

  function bindControls() {
    // Zoom In
    const btnZoomIn = document.getElementById('ao-zoom-in');
    if (btnZoomIn) {
      btnZoomIn.addEventListener('click', () => changeZoom(10));
    }

    // Zoom Out
    const btnZoomOut = document.getElementById('ao-zoom-out');
    if (btnZoomOut) {
      btnZoomOut.addEventListener('click', () => changeZoom(-10));
    }

    // Zoom Reset
    const btnZoomReset = document.getElementById('ao-zoom-reset');
    if (btnZoomReset) {
      btnZoomReset.addEventListener('click', () => resetZoom());
    }

    // Fullscreen Toggle
    const btnFullscreen = document.getElementById('ao-btn-fullscreen');
    if (btnFullscreen) {
      btnFullscreen.addEventListener('click', toggleFullscreen);
    }

    const btnExitFullscreen = document.getElementById('ao-exit-fullscreen-btn');
    if (btnExitFullscreen) {
      btnExitFullscreen.addEventListener('click', toggleFullscreen);
    }

    // Open in New Tab
    const btnNewTab = document.getElementById('ao-btn-new-tab');
    if (btnNewTab) {
      btnNewTab.addEventListener('click', openInNewTab);
    }

    // Escape key to exit fullscreen
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isFullscreen) {
        toggleFullscreen();
      }
    });

    // Frame onload listener
    const frame = document.getElementById('ao-excel-frame');
    if (frame) {
      frame.addEventListener('load', () => {
        const loader = document.getElementById('ao-frame-loader');
        if (loader) loader.classList.add('hidden');
        applyZoomToFrame();
      });
    }
  }

  function selectMonth(monthId) {
    if (currentMonthId === monthId) return;
    currentMonthId = monthId;

    try {
      localStorage.setItem('ao_report_selected_month', monthId);
    } catch (e) {}

    // Update active pills
    document.querySelectorAll('.ao-month-pill-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-month') === monthId);
    });

    const mobileSelect = document.getElementById('ao-month-select-mobile');
    if (mobileSelect) mobileSelect.value = monthId;

    updateView();
  }

  function selectSheet(sheetFile) {
    if (currentSheetFile === sheetFile) return;
    currentSheetFile = sheetFile;

    try {
      localStorage.setItem('ao_report_selected_sheet', sheetFile);
    } catch (e) {}

    // Update active sheet tabs
    document.querySelectorAll('.ao-sheet-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-sheet') === sheetFile);
    });

    updateView();
  }

  function updateView() {
    const month = getMonthObj(currentMonthId);
    const sheet = getSheetObj(currentSheetFile);

    // Update Meta Labels
    const labelMonth = document.getElementById('ao-current-month-label');
    if (labelMonth) labelMonth.textContent = month.fullName;

    const labelFile = document.getElementById('ao-current-file-label');
    if (labelFile) labelFile.textContent = month.file;

    const labelSheet = document.getElementById('ao-current-sheet-label');
    if (labelSheet) labelSheet.textContent = sheet.name;

    const labelSize = document.getElementById('ao-current-size-label');
    if (labelSize) labelSize.textContent = month.size;

    // Update Download Button
    const btnDownload = document.getElementById('ao-btn-download-xlsx');
    if (btnDownload) {
      btnDownload.href = getCurrentDownloadUrl();
      btnDownload.setAttribute('download', month.file);
      btnDownload.title = `Unduh file Excel asli ${month.file}`;
    }

    // Show Loader & Load Frame
    const loader = document.getElementById('ao-frame-loader');
    if (loader) loader.classList.remove('hidden');

    const loaderTxt = document.getElementById('ao-loader-sheet-name');
    if (loaderTxt) {
      loaderTxt.textContent = `Memuat Lembar Kerja "${sheet.name}" (${month.fullName})...`;
    }

    const frame = document.getElementById('ao-excel-frame');
    if (frame) {
      const src = getCurrentSrc();
      if (frame.getAttribute('src') !== src) {
        frame.setAttribute('src', src);
      } else {
        if (loader) loader.classList.add('hidden');
      }
    }
  }

  function changeZoom(delta) {
    const nextZoom = Math.min(Math.max(currentZoom + delta, 60), 160);
    if (nextZoom === currentZoom) return;
    currentZoom = nextZoom;
    updateZoomDisplay();
    applyZoomToFrame();
  }

  function resetZoom() {
    currentZoom = 100;
    updateZoomDisplay();
    applyZoomToFrame();
  }

  function updateZoomDisplay() {
    const el = document.getElementById('ao-zoom-val');
    if (el) el.textContent = `${currentZoom}%`;
  }

  function applyZoomToFrame() {
    const frame = document.getElementById('ao-excel-frame');
    if (!frame) return;

    try {
      if (frame.contentDocument && frame.contentDocument.body) {
        frame.contentDocument.body.style.zoom = `${currentZoom}%`;
      } else {
        // Fallback for cross-origin or if direct body access not allowed
        frame.style.transform = currentZoom === 100 ? 'none' : `scale(${currentZoom / 100})`;
        frame.style.transformOrigin = 'top left';
        if (currentZoom !== 100) {
          frame.style.width = `${100 * (100 / currentZoom)}%`;
        } else {
          frame.style.width = '100%';
        }
      }
    } catch (e) {
      // Fallback
      frame.style.transform = currentZoom === 100 ? 'none' : `scale(${currentZoom / 100})`;
      frame.style.transformOrigin = 'top left';
    }
  }

  function toggleFullscreen() {
    const viewport = document.getElementById('ao-spreadsheet-viewport');
    if (!viewport) return;

    isFullscreen = !isFullscreen;
    viewport.classList.toggle('is-fullscreen', isFullscreen);

    const icon = document.querySelector('#ao-btn-fullscreen i');
    const label = document.querySelector('#ao-btn-fullscreen span');
    if (icon && label) {
      if (isFullscreen) {
        icon.className = 'fa-solid fa-compress';
        label.textContent = 'Tutup Layar Penuh';
      } else {
        icon.className = 'fa-solid fa-expand';
        label.textContent = 'Layar Penuh';
      }
    }

    if (isFullscreen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
  }

  function openInNewTab() {
    const src = getCurrentSrc();
    window.open(src, '_blank');
  }

  // Export functions to window
  window.initAoReportTab = initAoReportTab;
  window.selectAoMonth = selectMonth;
  window.selectAoSheet = selectSheet;

  // Global filter sync (Bulan & Kuartal AO Report)
  window.addEventListener('filterChanged', () => {
    const globalMonthEl = document.getElementById('filter-month');
    const globalQuarterEl = document.getElementById('filter-quarter');
    const mVal = globalMonthEl ? globalMonthEl.value : 'all';
    const qVal = globalQuarterEl ? globalQuarterEl.value : 'all';
    const map = {
      'Jan': 'jan', 'Feb': 'feb', 'Mar': 'mar', 'Apr': 'apr',
      'May': 'mei', 'Jun': 'jun', 'Jul': 'jul', 'Aug': 'agu',
      'Sep': 'sep', 'Oct': 'okt', 'Nov': 'nov'
    };
    const qMap = { '1': 'mar', '2': 'jun', '3': 'sep', '4': 'nov' };
    if (mVal !== 'all' && map[mVal]) {
      selectMonth(map[mVal]);
    } else if (mVal === 'all' && qVal !== 'all' && qMap[qVal]) {
      selectMonth(qMap[qVal]);
    } else if (mVal === 'all' && qVal === 'all') {
      selectMonth(AO_MONTHS[AO_MONTHS.length - 1].id);
    }
  });

  // Auto initialize if already on pane-ao-report
  document.addEventListener('DOMContentLoaded', () => {
    if (window.location.hash === '#pane-ao-report' || window.location.hash === 'pane-ao-report') {
      setTimeout(initAoReportTab, 150);
    }
  });

})();
