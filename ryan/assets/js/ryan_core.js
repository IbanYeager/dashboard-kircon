/**
 * ryan_core.js - State Manager and Central Controller for SPV Ryan Dashboard
 * Tunas Toyota Kiara Condong (#146)
 */

const RyanApp = (function () {
  'use strict';

  // Global App State
  const state = {
    activeYear: '2026', // '2026', '2025', '2024', or 'all'
    activeTab: 'pane-executive',
    salesData: null,
    sbiData: null,
    prospectData: null,
    olxData: null,
    tcoData: null,
    databaseData: null,
    aoData: null,
    isLoading: true
  };

  // Format currency
  function formatRupiah(num) {
    if (!num || isNaN(num)) return 'Rp 0';
    return 'Rp ' + Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function formatJuta(num) {
    if (!num || isNaN(num)) return 'Rp 0';
    if (num >= 1e9) {
      return 'Rp ' + (num / 1e9).toFixed(2).replace('.', ',') + ' M';
    }
    return 'Rp ' + (num / 1e6).toFixed(0) + ' Jt';
  }

  function formatNumber(num) {
    if (!num || isNaN(num)) return '0';
    return Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Load all JSON datasets
  async function loadAllDatasets() {
    try {
      const [salesRes, sbiRes, prospectRes, olxRes, tcoRes, dbRes, aoRes] = await Promise.all([
        fetch('data/ryan_sales_data.json?v=' + Date.now()).then(r => r.ok ? r.json() : null),
        fetch('data/ryan_sbi_data.json?v=' + Date.now()).then(r => r.ok ? r.json() : null),
        fetch('data/ryan_prospect_data.json?v=' + Date.now()).then(r => r.ok ? r.json() : null),
        fetch('data/ryan_olx_data.json?v=' + Date.now()).then(r => r.ok ? r.json() : null),
        fetch('data/ryan_tco_data.json?v=' + Date.now()).then(r => r.ok ? r.json() : null),
        fetch('data/ryan_database_leads.json?v=' + Date.now()).then(r => r.ok ? r.json() : null),
        fetch('data/ryan_ao_report.json?v=' + Date.now()).then(r => r.ok ? r.json() : null)
      ]);

      state.salesData = salesRes;
      state.sbiData = sbiRes;
      state.prospectData = prospectRes;
      state.olxData = olxRes;
      state.tcoData = tcoRes;
      state.databaseData = dbRes;
      state.aoData = aoRes;
      state.isLoading = false;

      console.log('SPV Ryan datasets loaded successfully!');
      renderCurrentYearView();
      initNavigation();
      updateClock();
      setInterval(updateClock, 1000);

    } catch (err) {
      console.error('Failed to load datasets:', err);
      state.isLoading = false;
    }
  }

  // Navigation tab switching
  function initNavigation() {
    const navLinks = document.querySelectorAll('.tab-nav-link');
    navLinks.forEach(link => {
      link.addEventListener('click', function () {
        const targetId = this.getAttribute('data-target');
        if (!targetId) return;

        navLinks.forEach(l => l.classList.remove('active'));
        this.classList.add('active');

        document.querySelectorAll('.tab-pane-container').forEach(pane => {
          pane.classList.remove('active');
        });

        const targetPane = document.getElementById(targetId);
        if (targetPane) {
          targetPane.classList.add('active');
          state.activeTab = targetId;
          onTabChanged(targetId);
        }
      });
    });

    // Check URL hash
    if (window.location.hash) {
      const hash = window.location.hash.substring(1);
      const matchingLink = document.querySelector(`.tab-nav-link[data-target="${hash}"]`);
      if (matchingLink) {
        matchingLink.click();
      }
    }

    // Year buttons
    const yearBtns = document.querySelectorAll('.btn-year-filter');
    yearBtns.forEach(btn => {
      btn.addEventListener('click', function () {
        yearBtns.forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        state.activeYear = this.getAttribute('data-year');
        console.log('Active year changed to:', state.activeYear);
        renderCurrentYearView();
      });
    });
  }

  function onTabChanged(tabId) {
    if (tabId === 'pane-executive' && window.RyanExecutive) {
      window.RyanExecutive.render();
    } else if (tabId === 'pane-sbi' && window.RyanSbi) {
      window.RyanSbi.render();
    } else if (tabId === 'pane-leaderboard' && window.RyanLeaderboard) {
      window.RyanLeaderboard.render();
    } else if (tabId === 'pane-prospect' && window.RyanProspect) {
      window.RyanProspect.render();
    } else if (tabId === 'pane-olx' && window.RyanOlx) {
      window.RyanOlx.render();
    } else if (tabId === 'pane-tco' && window.RyanTco) {
      window.RyanTco.render();
    } else if (tabId === 'pane-database' && window.RyanDatabase) {
      window.RyanDatabase.render();
    } else if (tabId === 'pane-sales-explorer' && window.RyanSalesExplorer) {
      window.RyanSalesExplorer.render();
    }
  }

  function renderCurrentYearView() {
    // Update subtext or header badges about active year
    const activeYearLabel = state.activeYear === 'all' ? 'Semua Tahun (2024 - 2026)' : `Tahun ${state.activeYear}`;
    document.querySelectorAll('.active-year-label').forEach(el => {
      el.textContent = activeYearLabel;
    });

    // Render active tab and submodules
    if (window.RyanExecutive) window.RyanExecutive.render();
    if (window.RyanSbi) window.RyanSbi.render();
    if (window.RyanLeaderboard) window.RyanLeaderboard.render();
    if (window.RyanProspect) window.RyanProspect.render();
    if (window.RyanOlx) window.RyanOlx.render();
    if (window.RyanTco) window.RyanTco.render();
    if (window.RyanDatabase) window.RyanDatabase.render();
    if (window.RyanSalesExplorer) window.RyanSalesExplorer.render();
  }

  function updateClock() {
    const el = document.getElementById('topbarClock');
    if (!el) return;
    const now = new Date();
    const opts = { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit' };
    el.textContent = now.toLocaleTimeString('id-ID', opts) + ' WIB';
  }

  // Get filtered sales transactions based on current activeYear
  function getFilteredSales() {
    if (!state.salesData || !state.salesData.records) return [];
    if (state.activeYear === 'all') return state.salesData.records;
    const y = parseInt(state.activeYear);
    return state.salesData.records.filter(t => t.year === y);
  }

  // Get filtered SBI records based on current activeYear
  function getFilteredSbi() {
    if (!state.sbiData || !state.sbiData.records) return [];
    if (state.activeYear === 'all') return state.sbiData.records;
    const y = state.activeYear;
    return state.sbiData.records.filter(r => String(r.year) === y);
  }

  return {
    state,
    formatRupiah,
    formatJuta,
    formatNumber,
    escapeHtml,
    loadAllDatasets,
    getFilteredSales,
    getFilteredSbi,
    renderCurrentYearView
  };
})();

// Auto-run on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  RyanApp.loadAllDatasets();
});
