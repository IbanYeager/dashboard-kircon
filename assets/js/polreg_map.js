/**
 * polreg_map.js
 * Interactive Pola Registrasi (Polreg) Wilayah & Market Share Map 30 Kecamatan Bandung
 * Tunas Toyota Kiara Condong — Executive Intelligence 2026
 */

(function () {
  'use strict';

  // Global state
  let polregMap = null;
  let loadDataPromise = null;
  let googleTileLayers = {};
  let currentTileLayer = null;
  let allDistricts = [];
  let allDistrictsCars = {};
  let polygonLayers = {};
  let markerLayers = {};
  let officeMarker = null;
  let selectedDistrictId = null;
  let currentFilter = 'all';
  let currentRegencyFilter = 'all';
  let currentPolregYear = '2026';
  let baseDistricts2026 = [];
  let currentLabelMode = 'smart'; // 'smart', 'dots', 'alltext'
  const KEC8_FOA_IDS = new Set(['andir', 'antapani', 'arcamanik', 'bojongloa_kidul', 'cidadap', 'buahbatu', 'ujungberung', 'kiaracondong']);

  // Data Polreg 2025 & Aftersales Same Outlet 2025 (Market Volume.xlsx — 30 Kec. Kota Bandung)
  const POLREG_2025_KOTA_BANDUNG = {
    cidadap:         { allMarket: 1823, toyota: 419, msToyota: 23, msNonToyota: 77, contTunasKc: 3,  retention2025: 51, isFoa2025: true },
    arcamanik:       { allMarket: 1256, toyota: 327, msToyota: 26, msNonToyota: 74, contTunasKc: 9,  retention2025: 49, isFoa2025: true },
    andir:           { allMarket: 1704, toyota: 460, msToyota: 27, msNonToyota: 73, contTunasKc: 4,  retention2025: 41, isFoa2025: true },
    buahbatu:        { allMarket: 1370, toyota: 384, msToyota: 28, msNonToyota: 72, contTunasKc: 11, retention2025: 57, isFoa2025: true },
    antapani:        { allMarket: 1611, toyota: 467, msToyota: 29, msNonToyota: 71, contTunasKc: 9,  retention2025: 54, isFoa2025: true },
    ujungberung:     { allMarket: 1088, toyota: 316, msToyota: 29, msNonToyota: 67, contTunasKc: 10, retention2025: 56, isFoa2025: true },
    kiaracondong:    { allMarket: 1542, toyota: 463, msToyota: 30, msNonToyota: 70, contTunasKc: 13, retention2025: 75, isFoa2025: true },
    bojongloa_kidul: { allMarket: 1079, toyota: 324, msToyota: 30, msNonToyota: 67, contTunasKc: 9,  retention2025: 59, isFoa2025: true },
    bandung_wetan:   { allMarket: 721,  toyota: 224, msToyota: 31, msNonToyota: 69, contTunasKc: 6,  retention2025: 81, isFoa2025: false },
    batununggal:     { allMarket: 698,  toyota: 216, msToyota: 31, msNonToyota: 69, contTunasKc: 11, retention2025: 68, isFoa2025: false },
    gedebage:        { allMarket: 801,  toyota: 248, msToyota: 31, msNonToyota: 69, contTunasKc: 9,  retention2025: 71, isFoa2025: false },
    cicendo:         { allMarket: 771,  toyota: 247, msToyota: 32, msNonToyota: 68, contTunasKc: 5,  retention2025: 86, isFoa2025: false },
    panyileukan:     { allMarket: 845,  toyota: 270, msToyota: 32, msNonToyota: 68, contTunasKc: 6,  retention2025: 75, isFoa2025: false },
    sukajadi:        { allMarket: 765,  toyota: 245, msToyota: 32, msNonToyota: 68, contTunasKc: 2,  retention2025: 86, isFoa2025: false },
    bandung_kidul:   { allMarket: 776,  toyota: 256, msToyota: 33, msNonToyota: 67, contTunasKc: 2,  retention2025: 83, isFoa2025: false },
    bandung_kulon:   { allMarket: 881,  toyota: 291, msToyota: 33, msNonToyota: 67, contTunasKc: 3,  retention2025: 67, isFoa2025: false },
    cibiru:          { allMarket: 981,  toyota: 324, msToyota: 33, msNonToyota: 67, contTunasKc: 6,  retention2025: 92, isFoa2025: false },
    coblong:         { allMarket: 671,  toyota: 221, msToyota: 33, msNonToyota: 67, contTunasKc: 7,  retention2025: 81, isFoa2025: false },
    lengkong:        { allMarket: 755,  toyota: 249, msToyota: 33, msNonToyota: 67, contTunasKc: 4,  retention2025: 77, isFoa2025: false },
    rancasari:       { allMarket: 863,  toyota: 285, msToyota: 33, msNonToyota: 67, contTunasKc: 6,  retention2025: 64, isFoa2025: false },
    sukasari:        { allMarket: 901,  toyota: 297, msToyota: 33, msNonToyota: 67, contTunasKc: 7,  retention2025: 70, isFoa2025: false },
    sumur_bandung:   { allMarket: 632,  toyota: 209, msToyota: 33, msNonToyota: 67, contTunasKc: 1,  retention2025: 43, isFoa2025: false },
    astana_anyar:    { allMarket: 790,  toyota: 269, msToyota: 34, msNonToyota: 66, contTunasKc: 3,  retention2025: 44, isFoa2025: false },
    bojongloa_kaler: { allMarket: 689,  toyota: 234, msToyota: 34, msNonToyota: 66, contTunasKc: 4,  retention2025: 47, isFoa2025: false },
    cibeunying_kaler:{ allMarket: 814,  toyota: 277, msToyota: 34, msNonToyota: 66, contTunasKc: 5,  retention2025: 73, isFoa2025: false },
    mandalajati:     { allMarket: 739,  toyota: 251, msToyota: 34, msNonToyota: 66, contTunasKc: 4,  retention2025: 69, isFoa2025: false },
    babakan_ciparay: { allMarket: 875,  toyota: 306, msToyota: 35, msNonToyota: 65, contTunasKc: 4,  retention2025: 64, isFoa2025: false },
    cibeunying_kidul:{ allMarket: 971,  toyota: 340, msToyota: 35, msNonToyota: 65, contTunasKc: 7,  retention2025: 73, isFoa2025: false },
    cinambo:         { allMarket: 865,  toyota: 303, msToyota: 35, msNonToyota: 65, contTunasKc: 6,  retention2025: 89, isFoa2025: false },
    regol:           { allMarket: 732,  toyota: 256, msToyota: 35, msNonToyota: 65, contTunasKc: 6,  retention2025: 68, isFoa2025: false }
  };

  // Data Polreg 2026 (30 Kec. Kota Bandung — Market Share FOA 2026 & Contribution RS Kircon % 2026)
  const POLREG_2026_KOTA_BANDUNG = {
    andir:            { msToyota: 32, msNonToyota: 68, contTunasKc: 11, rsKircon2026: 13, isFoa: true },
    antapani:         { msToyota: 29, msNonToyota: 71, contTunasKc: 21, rsKircon2026: 24, isFoa: true },
    arcamanik:        { msToyota: 27, msNonToyota: 73, contTunasKc: 19, rsKircon2026: 27, isFoa: true },
    bojongloa_kidul:  { msToyota: 33, msNonToyota: 67, contTunasKc: 19, rsKircon2026: 27, isFoa: true },
    buahbatu:         { msToyota: 29, msNonToyota: 71, contTunasKc: 22, rsKircon2026: 28, isFoa: true },
    cidadap:          { msToyota: 33, msNonToyota: 67, contTunasKc: 13, rsKircon2026: 13, isFoa: true },
    kiaracondong:     { msToyota: 33, msNonToyota: 67, contTunasKc: 25, rsKircon2026: 25, isFoa: true },
    ujungberung:      { msToyota: 33, msNonToyota: 67, contTunasKc: 15, rsKircon2026: 18, isFoa: true },
    astana_anyar:     { msToyota: 25, msNonToyota: 75, contTunasKc: 21, rsKircon2026: 12, isFoa: false },
    babakan_ciparay:  { msToyota: 24, msNonToyota: 76, contTunasKc: 21, rsKircon2026: 25, isFoa: false },
    bandung_kidul:    { msToyota: 35, msNonToyota: 65, contTunasKc: 24, rsKircon2026: 23, isFoa: false },
    bandung_kulon:    { msToyota: 32, msNonToyota: 68, contTunasKc: 12, rsKircon2026: 10, isFoa: false },
    bandung_wetan:    { msToyota: 37, msNonToyota: 63, contTunasKc: 8,  rsKircon2026: 8,  isFoa: false },
    batununggal:      { msToyota: 33, msNonToyota: 67, contTunasKc: 22, rsKircon2026: 14, isFoa: false },
    bojongloa_kaler:  { msToyota: 40, msNonToyota: 60, contTunasKc: 14, rsKircon2026: 25, isFoa: false },
    cibeunying_kaler: { msToyota: 23, msNonToyota: 77, contTunasKc: 9,  rsKircon2026: 11, isFoa: false },
    cibeunying_kidul: { msToyota: 23, msNonToyota: 77, contTunasKc: 11, rsKircon2026: 22, isFoa: false },
    cibiru:           { msToyota: 30, msNonToyota: 70, contTunasKc: 6,  rsKircon2026: 13, isFoa: false },
    cicendo:          { msToyota: 30, msNonToyota: 70, contTunasKc: 13, rsKircon2026: 16, isFoa: false },
    cinambo:          { msToyota: 38, msNonToyota: 62, contTunasKc: 27, rsKircon2026: 18, isFoa: false },
    coblong:          { msToyota: 34, msNonToyota: 66, contTunasKc: 9,  rsKircon2026: 22, isFoa: false },
    gedebage:         { msToyota: 26, msNonToyota: 74, contTunasKc: 21, rsKircon2026: 22, isFoa: false },
    lengkong:         { msToyota: 36, msNonToyota: 64, contTunasKc: 19, rsKircon2026: 23, isFoa: false },
    mandalajati:      { msToyota: 32, msNonToyota: 68, contTunasKc: 14, rsKircon2026: 19, isFoa: false },
    panyileukan:      { msToyota: 36, msNonToyota: 64, contTunasKc: 7,  rsKircon2026: 17, isFoa: false },
    rancasari:        { msToyota: 30, msNonToyota: 70, contTunasKc: 26, rsKircon2026: 58, isFoa: false },
    regol:            { msToyota: 37, msNonToyota: 63, contTunasKc: 16, rsKircon2026: 20, isFoa: false },
    sukajadi:         { msToyota: 37, msNonToyota: 63, contTunasKc: 6,  rsKircon2026: 15, isFoa: false },
    sukasari:         { msToyota: 31, msNonToyota: 69, contTunasKc: 13, rsKircon2026: 19, isFoa: false },
    sumur_bandung:    { msToyota: 38, msNonToyota: 62, contTunasKc: 10, rsKircon2026: 14, isFoa: false }
  };

  function applyPolreg2026Entry(base) {
    const p2026 = POLREG_2026_KOTA_BANDUNG[String(base.id || '').toLowerCase()];
    if (!p2026) return { ...base };
    const marketShare = p2026.msToyota;
    const toyotaVolume = p2026.isFoa
      ? Math.round(330 + Math.min(p2026.contTunasKc, 30) * 5.5)
      : Math.min(295, Math.round(165 + Math.min(p2026.contTunasKc, 28) * 4.5));
    const adjMarket = Math.max(1, Math.round(toyotaVolume / (marketShare / 100)));
    const urgencyLevel = marketShare < 30 ? 'priority' : (marketShare >= 35 ? 'maintain' : 'moderate');
    return {
      ...base,
      totalPolregMarket: adjMarket,
      toyotaVolume,
      marketShare,
      urgencyLevel,
      msNonToyota: p2026.msNonToyota,
      contTunasKc: p2026.contTunasKc,
      rsKircon2026: p2026.rsKircon2026
    };
  }
  function getDistRegencyId(d) {
    if (!d) return '';
    if (d.regencyId) return d.regencyId;
    const c = String(d.city || d.regency || '').toLowerCase();
    if (c.includes('cimahi')) return 'kota_cimahi';
    if (c.includes('bandung barat') || c.includes('kbb')) return 'kab_bandung_barat';
    if (c.includes('kab') && c.includes('bandung')) return 'kab_bandung';
    if (c.includes('bandung')) return 'kota_bandung';
    return '';
  }

  function matchesRegency(d) {
    if (!currentRegencyFilter || currentRegencyFilter === 'all') return true;
    if (currentRegencyFilter === 'kec8_foa') return KEC8_FOA_IDS.has(String(d.id || '').toLowerCase());
    return getDistRegencyId(d) === currentRegencyFilter;
  }

  // Car population & comparison charts state
  let inspectorCarChart = null;
  let mainCarRankingChart = null;
  let mainBrandShareChart = null;
  let currentInspectorChartMode = 'toyota'; // Default: 'toyota' (fokus Toyota)
  let currentMainChartMode = 'toyota'; // Default: 'toyota' (fokus Toyota)
  let currentCarTableBrandFilter = '';
  let currentCarTableSearch = '';

  // Customer database & Toyota mode state
  let allCustomersData = null;
  let customerMarkerLayer = null;
  let isToyotaOnlyMode = true; // Mode mapping khusus Toyota
  let isCustomerLayerActive = false; // Layer sebaran customer KC dinonaktifkan sesuai permintaan pengguna
  let currentCustomerSearchQuery = '';
  let currentCustomerModelFilter = 'all';

  // Dynamic Segment Battle Card state
  let currentBattleCardMode = 'segment'; // Default: 'segment' (Opsi 2: Segmen & Harga Setara)
  let currentSelectedSegmentKey = null;
  let currentInspectorDistrict = null;

  // Office Coordinates: Tunas Toyota Kiara Condong (Google Maps Verified)
  // https://www.google.com/maps/place/Tunas+Toyota+Kiara+Condong/@-6.9445041,107.6398289,17z
  const OFFICE_COORDS = [-6.9445094, 107.6424038];

  /**
   * Main Initialize Polreg View
   */
  async function initPolregView() {
    try {
      if (!allDistricts || allDistricts.length === 0) {
        if (!loadDataPromise) {
          loadDataPromise = loadPolregData().finally(() => { loadDataPromise = null; });
        }
        await loadDataPromise;
      }

      // 1. Immediately render ranking table & cards so 79 districts appear with 0 delay
      renderDistrictTable();
      renderDistrictCards();
      updateSummaryKpis();

      const mapContainer = document.getElementById('polregLeafletMap') || document.getElementById('polregMap');
      if (!mapContainer) return;

      const isFirstMapInit = !polregMap;
      if (isFirstMapInit) {
        setupLeafletMap();
        renderAllDistrictsOnMap();
        setupEventListeners();
      }

      // Multi-interval size invalidation so map tiles properly load on container display change
      [50, 150, 300, 600].forEach(delay => {
        setTimeout(() => {
          if (polregMap) polregMap.invalidateSize();
        }, delay);
      });

      // Only set default modes & Home Base branch on initial load or when no district is selected
      const selectEl = document.getElementById('polregDistrictSelect');
      const activeId = selectedDistrictId || (selectEl && selectEl.value) || '';
      if (isFirstMapInit || !activeId) {
        setMainChartMode('toyota');
        setInspectorChartMode('toyota');

        const targetDist = (activeId && allDistricts.find(d => d.id === activeId)) ||
          allDistricts.find(d => d.id === 'kiaracondong') ||
          allDistricts[0];
        if (targetDist) {
          selectedDistrictId = targetDist.id;
          updateInspectorCard(targetDist);
          renderDistrictCarAnalytics(targetDist.id);
          renderDistrictCustomers(targetDist.id);
          renderCustomerMarkers(targetDist.id);
        }
      }
    } catch (err) {
      console.error('Error in initPolregView:', err);
      try { renderDistrictTable(); } catch (e) { }
    }
  }

  /**
   * Load JSON Data (Districts, Cars Distribution & KC Customer Database)
   * Direct from official curated KPI datasets
   */
  async function loadPolregData() {
    try {
      const [resDist, resCars, resCust] = await Promise.all([
        fetch('data/polreg_districts.json?v=' + Date.now()),
        fetch('data/polreg_cars_by_district.json?v=' + Date.now()),
        fetch('data/polreg_toyota_customers.json?v=' + Date.now())
      ]);
      const data = await resDist.json();
      allDistricts = (data.districts || []).map(d => ({
        ...d,
        regencyId: getDistRegencyId(d),
        targetShare: d.targetShare ?? d.targetEvolve ?? 35,
        recommendedModel: d.recommendedModel || d.modelRekomendasiTAM || d.modelToyotaTerbanyakNo1 || '-'
      }));
      baseDistricts2026 = allDistricts.map(d => ({ ...d }));
      allDistricts = allDistricts.map(applyPolreg2026Entry);
      window.PolregData = allDistricts;

      allDistrictsCars = await resCars.json();
      window.PolregCarsData = allDistrictsCars;

      allCustomersData = await resCust.json();
      window.PolregCustomersData = allCustomersData;

      const elHdrCount = document.getElementById('polregHeaderCustCount');
      if (elHdrCount && allCustomersData && allCustomersData.meta) {
        elHdrCount.textContent = Number(allCustomersData.meta.totalCustomers).toLocaleString('id-ID');
      }
    } catch (err) {
      console.warn('Gagal memuat data polreg_districts, polreg_cars, atau customers...', err);
      allDistricts = [];
      allDistrictsCars = {};
      allCustomersData = null;
    }
  }

  /**
   * Setup Leaflet Map Instance
   */
  function setupLeafletMap() {
    if (typeof L === 'undefined') {
      console.error('Leaflet library belum dimuat.');
      return;
    }

    const mapContainer = document.getElementById('polregLeafletMap') || document.getElementById('polregMap');
    if (!mapContainer) return;

    // Centered around Kota Bandung
    polregMap = L.map(mapContainer, {
      zoomControl: false,
      attributionControl: false
    }).setView([-6.9175, 107.6350], 12);
    window.polregMap = polregMap;

    // Zoom control top-right
    L.control.zoom({ position: 'topright' }).addTo(polregMap);

    // Initial map container class & zoom listener for smart decluttering
    mapContainer.classList.add('label-mode-smart');
    polregMap.on('zoomend', updateMapZoomClasses);

    // Open & Reliable Tile Layers (No API Key Required, Clean, No Watermark)
    googleTileLayers.osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      subdomains: 'abc',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors'
    });

    googleTileLayers.esriStreet = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: '&copy; Esri, HERE, Garmin, USGS'
    });

    googleTileLayers.esriGray = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 16,
      attribution: '&copy; Esri, HERE, Garmin'
    });

    googleTileLayers.satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: '&copy; Esri, Maxar, Earthstar Geographics'
    });

    // Set clean basemaps so carto / roadmap references never load watermarked tiles
    googleTileLayers.roadmap = googleTileLayers.osm;
    googleTileLayers.carto = googleTileLayers.esriGray;

    // Default layer: OpenStreetMap (Clean, fast, high readability)
    currentTileLayer = googleTileLayers.osm;
    currentTileLayer.addTo(polregMap);

    // Interactive Base Layer Switcher (Top-Right)
    const baseLayers = {
      '<span style="font-size:12px; font-weight:600;"><i class="fa-solid fa-map" style="color:#0284c7; margin-right:4px;"></i> Peta Jalan (OSM)</span>': googleTileLayers.osm,
      '<span style="font-size:12px; font-weight:600;"><i class="fa-solid fa-road" style="color:#16a34a; margin-right:4px;"></i> Street Map (Esri)</span>': googleTileLayers.esriStreet,
      '<span style="font-size:12px; font-weight:600;"><i class="fa-solid fa-layer-group" style="color:#64748b; margin-right:4px;"></i> Minimalis (Gray)</span>': googleTileLayers.esriGray,
      '<span style="font-size:12px; font-weight:600;"><i class="fa-solid fa-satellite" style="color:#f59e0b; margin-right:4px;"></i> Citra Satelit</span>': googleTileLayers.satellite
    };
    L.control.layers(baseLayers, null, { position: 'topright', collapsed: true }).addTo(polregMap);

    // Initialize Customer KC Marker Layer Group
    customerMarkerLayer = L.layerGroup().addTo(polregMap);

    // Add Office Marker (Tunas Toyota Kiara Condong)
    const officeIcon = L.divIcon({
      className: 'polreg-office-marker-wrap',
      html: '<div class="polreg-office-marker" title="Home Base: Tunas Toyota Kiara Condong"><i class="fa-solid fa-building"></i></div>',
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });

    // Office marker removed per user request
    if (officeMarker) {
      officeMarker.bindPopup(`
      <div class="polreg-popup-box">
        <div style="font-size:10px; font-weight:800; color:#cc1426; text-transform:uppercase; margin-bottom:2px; display:flex; align-items:center; gap:5px;">
          <i class="fa-solid fa-crown"></i> Home Base Cabang
        </div>
        <h4 class="polreg-popup-title" style="margin-bottom:6px;">Tunas Toyota Kiara Condong</h4>
        <p style="font-size:11px; color:#334155; margin:0 0 8px 0; line-height:1.45; font-weight:500;">
          <i class="fa-solid fa-location-dot" style="color:#cc1426; margin-right:4px;"></i>
          Jalan Jendral Jl. Ibrahim Adjie No.47, Kb. Kangkung, Kec. Kiaracondong, Kota Bandung, Jawa Barat 40272
        </p>
        <div style="font-size:11px; background:#fef2f2; border:1px solid #fecaca; color:#991b1b; padding:6px 8px; border-radius:6px; font-weight:700; margin-bottom:8px;">
          Pusat Komando Operasional, Servis & Alokasi Penjualan
        </div>
        <a href="https://www.google.com/maps/place/Tunas+Toyota+Kiara+Condong/@-6.9445041,107.6398289,17z/data=!3m1!4b1!4m6!3m5!1s0x2e68e9001ac5ec15:0x785580f89cd09e50!8m2!3d-6.9445094!4d107.6424038!16s%2Fg%2F11y34wxmrl" target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; gap:5px; font-size:11px; color:#1d4ed8; font-weight:700; text-decoration:none; padding:5px 9px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:6px; transition:all 0.15s ease;">
          <i class="fa-solid fa-arrow-up-right-from-square"></i> Buka di Google Maps
        </a>
      </div>
    `);
    }

    // Invalidate size and calculate zoom classes once DOM is settled
    setTimeout(() => {
      polregMap.invalidateSize();
      updateMapZoomClasses();
    }, 300);
  }

  /**
   * Update map zoom classes for smart decluttering
   */
  function updateMapZoomClasses() {
    if (!polregMap) return;
    const zoom = polregMap.getZoom();
    const container = document.getElementById('polregLeafletMap');
    if (!container) return;

    container.classList.remove('zoom-far', 'zoom-mid', 'zoom-near');
    if (zoom <= 11) {
      container.classList.add('zoom-far');
    } else if (zoom === 12) {
      container.classList.add('zoom-mid');
    } else {
      container.classList.add('zoom-near');
    }
  }

  /**
   * Switch Map Tile Layer
   */
  function switchMapLayer(layerName) {
    if (!polregMap || !googleTileLayers[layerName]) return;
    if (currentTileLayer) polregMap.removeLayer(currentTileLayer);

    currentTileLayer = googleTileLayers[layerName];
    currentTileLayer.addTo(polregMap);

    document.querySelectorAll('.polreg-layer-btn').forEach(btn => btn.classList.remove('active'));
    const btnActive = document.getElementById(`btnPolregLayer${capitalize(layerName)}`);
    if (btnActive) btnActive.classList.add('active');
  }

  /**
   * Helper: Get Color based on Market Share
   */
  function getShareColor(share) {
    if (share >= 35.0) return '#10b981'; // Green (High share)
    if (share >= 30.0) return '#3b82f6'; // Blue (Solid share)
    return '#ef4444'; // Red (Low share / Priority target)
  }

  function getShareClass(share) {
    if (share >= 35.0) return 'high';
    if (share >= 30.0) return 'mid';
    return 'low';
  }

  /**
   * Render ALL 30 Districts on Map Simultaneously
   */
  function renderAllDistrictsOnMap() {
    if (!polregMap || allDistricts.length === 0) return;

    // Clear existing
    Object.values(polygonLayers).forEach(p => polregMap.removeLayer(p));
    Object.values(markerLayers).forEach(m => polregMap.removeLayer(m));
    polygonLayers = {};
    markerLayers = {};

    allDistricts.forEach(dist => {
      const color = getShareColor(dist.marketShare);
      const shareCls = getShareClass(dist.marketShare);
      const carInfo = allDistrictsCars[dist.id] || {};
      const topModelName = carInfo.topCar ? carInfo.topCar.cleanName : (dist.modelBadge || 'Toyota');
      const topModelUnits = carInfo.topCar ? carInfo.topCar.units : 0;
      const totalUnits = carInfo.totalUnits || dist.totalPolregMarket;

      // Create Polygon
      const polygon = L.polygon(dist.polygon, {
        color: color,
        weight: 2,
        fillColor: color,
        fillOpacity: 0.35,
        smoothFactor: 1
      }).addTo(polregMap);

      // Hover events with bidirectional marker bloom
      polygon.on('mouseover', function () {
        if (selectedDistrictId !== dist.id) {
          this.setStyle({
            weight: 3.5,
            fillOpacity: 0.55
          });
        }
        const marker = markerLayers[dist.id];
        if (marker) {
          marker.setZIndexOffset(9000);
          const el = marker.getElement();
          if (el) el.querySelector('.polreg-map-marker-label')?.classList.add('hovered');
        }
      });

      polygon.on('mouseout', function () {
        if (selectedDistrictId !== dist.id) {
          this.setStyle({
            weight: 2,
            fillOpacity: 0.35
          });
        }
        const marker = markerLayers[dist.id];
        if (marker && selectedDistrictId !== dist.id) {
          marker.setZIndexOffset(0);
          const el = marker.getElement();
          if (el) el.querySelector('.polreg-map-marker-label')?.classList.remove('hovered');
        }
      });

      // Click event -> Select District & highlight polygon
      polygon.on('click', function () {
        selectDistrict(dist.id, true);
      });

      // Modern Glassmorphic Tooltip
      const custSummary = allCustomersData && allCustomersData.summaryByDistrict && allCustomersData.summaryByDistrict[dist.id];
      const custCount = custSummary ? custSummary.customerCount : (allCustomersData && allCustomersData.byDistrict && allCustomersData.byDistrict[dist.id] ? allCustomersData.byDistrict[dist.id].length : 0);

      polygon.bindTooltip(`
        <div class="polreg-glass-tooltip">
          <div class="tooltip-header">
            <span class="tooltip-title">${escapeHtml(dist.name)}</span>
            <span class="tooltip-badge ${shareCls}">${dist.marketShare}%</span>
          </div>
          <div class="tooltip-regency">${escapeHtml(dist.regency || 'Bandung Raya')}${dist.zone ? ' • ' + escapeHtml(dist.zone) : ''}</div>
          <div class="tooltip-divider"></div>
          <div class="tooltip-row">
            <span>Volume Toyota:</span>
            <b style="color:#cc1426;">${dist.toyotaVolume} Unit (${dist.marketShare}%)</b>
          </div>
          ${dist.msNonToyota != null ? `
          <div class="tooltip-row">
            <span>MS Non Toyota / Cont. KC:</span>
            <b>${dist.msNonToyota}% / <span style="color:#b45309;">${dist.contTunasKc}%</span></b>
          </div>
          ${dist.retention2025 != null ? `
          <div class="tooltip-row">
            <span>Retention 1st-7th (2025):</span>
            <b style="color:#047857;">${dist.retention2025}%</b>
          </div>` : (dist.rsKircon2026 != null ? `
          <div class="tooltip-row">
            <span>RS Kircon (2026):</span>
            <b style="color:#047857;">${dist.rsKircon2026} Unit</b>
          </div>` : '')}` : ''}
          <div class="tooltip-row">
            <span>Customer Aktif KC:</span>
            <b style="color:#2563eb;"><i class="fa-solid fa-users" style="margin-right:3px;"></i>${custCount} Customer</b>
          </div>
          <div class="tooltip-row">
            <span>#1 Model:</span>
            <b>${escapeHtml(topModelName)}</b>
          </div>
          <div class="tooltip-hint"><i class="fa-solid fa-arrow-pointer"></i> Klik untuk analisis &amp; customer KC</div>
        </div>
      `, {
        sticky: true,
        className: 'polreg-modern-tooltip-wrap',
        direction: 'top',
        offset: [0, -10]
      });

      polygonLayers[dist.id] = polygon;

      // Centroid Label Marker (Zero pixel size anchor for exact centering, non-interactive to prevent duplicate tooltip)
      const labelIcon = L.divIcon({
        className: 'polreg-custom-label-wrap',
        html: `
          <div class="polreg-map-marker-label ${shareCls}" data-id="${dist.id}">
            <span class="polreg-label-dot ${shareCls}"></span>
            <span class="polreg-label-text">${escapeHtml(dist.name)}</span>
            <span class="polreg-label-pct">${dist.marketShare}%</span>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });

      const labelMarker = L.marker(dist.center, {
        icon: labelIcon,
        interactive: false
      }).addTo(polregMap);

      markerLayers[dist.id] = labelMarker;
    });

    // Auto fit bounds to encompass all subdistrict polygons perfectly
    const allLayers = Object.values(polygonLayers);
    if (allLayers.length > 0) {
      const group = L.featureGroup(allLayers);
      polregMap.fitBounds(group.getBounds(), {
        padding: [20, 20],
        maxZoom: 12
      });
    }
    updateMapZoomClasses();
  }

  /**
   * SELECT DISTRICT & HIGHLIGHT POLYGON
   * Ini mewujudkan keinginan pengguna:
   * "kita bisa pilih mau kecamatan apa, nanti muncul polygon nya tuh"
   */
  function selectDistrict(districtId, zoomTo = true) {
    const district = allDistricts.find(d => d.id === districtId);
    if (!district) return;

    selectedDistrictId = districtId;

    // Reset styles of all polygons, keeping non-matching ones hidden
    allDistricts.forEach(d => {
      const poly = polygonLayers[d.id];
      const marker = markerLayers[d.id];
      const isMatch = isDistrictMatch(d);

      if (poly) {
        if (!isMatch) {
          poly.setStyle({
            color: '#cbd5e1',
            weight: 0,
            fillColor: '#ffffff',
            fillOpacity: 0,
            opacity: 0
          });
          if (poly._path) {
            poly._path.style.display = 'none';
            poly._path.style.pointerEvents = 'none';
          }
        } else {
          const c = getShareColor(d.marketShare);
          poly.setStyle({
            color: c,
            weight: 1.5,
            fillColor: c,
            fillOpacity: 0.22,
            opacity: 1
          });
          if (poly._path) {
            poly._path.style.display = '';
            poly._path.style.pointerEvents = 'auto';
          }
        }
      }

      if (marker) {
        const el = marker.getElement();
        if (el) {
          el.style.display = isMatch ? 'flex' : 'none';
          el.style.opacity = isMatch ? (d.id === districtId ? '1' : '0.6') : '0';
          el.style.pointerEvents = isMatch ? 'auto' : 'none';
        }
      }
    });

    // Highlight the selected polygon with thick glowing border
    const selectedPoly = polygonLayers[districtId];
    if (selectedPoly) {
      const color = getShareColor(district.marketShare);
      selectedPoly.setStyle({
        color: '#cc1426',
        weight: 4.5,
        fillColor: color,
        fillOpacity: 0.65
      });
      selectedPoly.bringToFront();

      // Highlight the selected label marker
      Object.keys(markerLayers).forEach(id => {
        const marker = markerLayers[id];
        if (marker) {
          if (id === districtId) {
            marker.setZIndexOffset(1000);
            const el = marker.getElement();
            if (el) el.querySelector('.polreg-map-marker-label')?.classList.add('selected');
          } else {
            marker.setZIndexOffset(0);
            const el = marker.getElement();
            if (el) el.querySelector('.polreg-map-marker-label')?.classList.remove('selected');
          }
        }
      });

      if (zoomTo && polregMap) {
        const isWide = window.innerWidth >= 992;
        polregMap.fitBounds(selectedPoly.getBounds(), {
          paddingTopLeft: [50, 50],
          paddingBottomRight: [isWide ? 380 : 50, 50],
          maxZoom: 13,
          animate: true,
          duration: 0.6
        });
      }
    }

    // Sync dropdown select
    const selectEl = document.getElementById('polregDistrictSelect');
    if (selectEl && selectEl.value !== districtId) {
      selectEl.value = districtId;
    }

    // Update Inspector Card (Right side)
    updateInspectorCard(district);

    // Highlight Card in Grid
    document.querySelectorAll('.dist-card').forEach(c => {
      if (c.getAttribute('data-id') === districtId) {
        c.classList.add('selected-active');
      } else {
        c.classList.remove('selected-active');
      }
    });

    // Highlight Table Row
    document.querySelectorAll('#polregTableBody tr').forEach(tr => {
      if (tr.getAttribute('data-id') === districtId) {
        tr.style.background = '#fef2f2';
      } else {
        tr.style.background = '';
      }
    });

    // Reset customer search & model filters for the selected district
    currentCustomerSearchQuery = '';
    currentCustomerModelFilter = 'all';
    const custSearch = document.getElementById('piCustSearchInput');
    if (custSearch) custSearch.value = '';

    // Render Car Population & Comparison Charts (Banyakan Mobil Mana)
    renderDistrictCarAnalytics(districtId);

    // Update Customer Database & Markers for the selected district
    renderDistrictCustomers(districtId);
    renderCustomerMarkers(districtId);
  }

  /**
   * Reset All Polygons to Standard View
   */
  function resetAllPolygonsView() {
    selectedDistrictId = null;

    allDistricts.forEach(d => {
      const poly = polygonLayers[d.id];
      if (poly) {
        const c = getShareColor(d.marketShare);
        poly.setStyle({
          color: c,
          weight: 2,
          fillColor: c,
          fillOpacity: 0.35
        });
      }
    });

    Object.keys(markerLayers).forEach(id => {
      const marker = markerLayers[id];
      if (marker) {
        marker.setZIndexOffset(0);
        const el = marker.getElement();
        if (el) el.querySelector('.polreg-map-marker-label')?.classList.remove('selected');
      }
    });

    if (polregMap) {
      const visibleLayers = [];
      allDistricts.forEach(d => {
        const poly = polygonLayers[d.id];
        if (poly && matchesRegency(d)) {
          visibleLayers.push(poly);
        }
      });
      if (visibleLayers.length > 0) {
        const group = L.featureGroup(visibleLayers);
        polregMap.fitBounds(group.getBounds(), {
          padding: [25, 25],
          maxZoom: 12,
          animate: true
        });
      } else {
        polregMap.setView([-6.935, 107.615], 11);
      }
      setTimeout(updateMapZoomClasses, 350);
    }

    const selectEl = document.getElementById('polregDistrictSelect');
    if (selectEl) selectEl.value = '';

    document.querySelectorAll('.dist-card').forEach(c => c.classList.remove('selected-active'));

    // Default inspector back to Kiaracondong or first district
    const defaultDist = allDistricts.find(d => d.id === 'kiaracondong') || allDistricts[0];
    if (defaultDist) {
      updateInspectorCard(defaultDist);
      renderDistrictCarAnalytics(defaultDist.id);
      renderDistrictCustomers(defaultDist.id);
      renderCustomerMarkers(defaultDist.id);
    }
  }

  /**
   * Update Floating Inspector HUD (Right Side)
   */
  function updateInspectorCard(dist) {
    const elTitle = document.getElementById('inspectorDistrictTitle');
    const elZone = document.getElementById('inspectorZoneTag');
    const elUrgency = document.getElementById('inspectorUrgencyBadge');
    const elShare = document.getElementById('inspectorShareVal');
    const elTarget = document.getElementById('inspectorTargetVal');
    const elTotalPolreg = document.getElementById('inspectorTotalPolreg');
    const elToyotaVol = document.getElementById('inspectorToyotaVol');
    const elModel = document.getElementById('inspectorModelBadge');
    const elCompetitor = document.getElementById('inspectorCompetitorText');
    const elUsp = document.getElementById('inspectorUspList');
    const elDemografi = document.getElementById('inspectorDemografiText');
    const elVenue = document.getElementById('inspectorVenueText');
    const elHousingCount = document.getElementById('inspectorHousingCount');
    const elHousingChips = document.getElementById('inspectorHousingChips');

    if (!elTitle) return;

    elTitle.textContent = dist.name;
    if (elZone) elZone.textContent = dist.regency ? `${dist.regency} • ${dist.zone}` : `Wilayah: ${dist.zone}`;

    if (elUrgency) {
      let badgeCls = 'maintain';
      let icon = '<i class="fa-solid fa-circle-check"></i>';
      if (dist.urgencyLevel === 'immediate') {
        badgeCls = 'immediate';
        icon = '<i class="fa-solid fa-triangle-exclamation"></i>';
      } else if (dist.urgencyLevel === 'priority') {
        badgeCls = 'priority';
        icon = '<i class="fa-solid fa-bolt"></i>';
      }
      elUrgency.className = `pi-urgency-badge ${badgeCls}`;
      const urgencyLabel = dist.urgency || (
        dist.urgencyLevel === 'immediate' ? 'Low Share (<25%)' :
        dist.urgencyLevel === 'priority' ? 'Priority (<30%)' :
        dist.urgencyLevel === 'maintain' ? 'Solid (>=35%)' : 'Moderate (30-34%)'
      );
      elUrgency.innerHTML = `${icon} ${urgencyLabel}`;
    }

    if (elShare) elShare.textContent = `${dist.marketShare}%`;
    if (elTarget) elTarget.textContent = `${dist.targetShare ?? dist.targetEvolve ?? 35}%`;
    if (elTotalPolreg) elTotalPolreg.textContent = `${dist.totalPolregMarket} Unit/bln`;
    if (elToyotaVol) elToyotaVol.textContent = `${dist.toyotaVolume} Unit`;

    // Update Customer Count for this district in Inspector Card
    const custSummary = allCustomersData && allCustomersData.summaryByDistrict && allCustomersData.summaryByDistrict[dist.id];
    const custCount = custSummary ? custSummary.customerCount : (allCustomersData && allCustomersData.byDistrict && allCustomersData.byDistrict[dist.id] ? allCustomersData.byDistrict[dist.id].length : 0);

    const elCustCount = document.getElementById('inspectorCustCount');
    const elCustBadge = document.getElementById('piCustomerBadgeCount');
    if (elCustCount) elCustCount.textContent = custCount.toLocaleString('id-ID');
    if (elCustBadge) elCustBadge.textContent = `${custCount} Cust`;

    currentInspectorDistrict = dist;
    currentSelectedSegmentKey = detectBestSegmentForDistrict(dist);

    // Render Battle-Card Content (Opsi 1 Peringkat Wilayah vs Opsi 2 Segmen & Harga Setara)
    renderBattleCardContent(dist);

    if (elDemografi) elDemografi.textContent = dist.targetSegment || dist.targetSegmenKonsumen || '-';
    if (elVenue) elVenue.textContent = dist.venueRecom || dist.venueAktivitas || '-';

    const komplekArr = Array.isArray(dist.komplekList) ? dist.komplekList : [];
    const totalKomp = dist.totalKomplek || komplekArr.length;
    if (elHousingCount) {
      elHousingCount.textContent = `${totalKomp} Komplek (${(dist.totalUnitRumah || 0).toLocaleString('id-ID')} Unit Rumah)`;
    }

    if (elHousingChips) {
      if (komplekArr.length > 0) {
        elHousingChips.innerHTML = komplekArr.map(k => {
          const nama = typeof k === 'string' ? k : (k.nama || '');
          const unitBadge = (k && k.unit) ? ` <span style="opacity:0.75; font-weight:600;">(${Number(k.unit).toLocaleString('id-ID')})</span>` : '';
          const unitTitle = (k && k.unit) ? `${k.unit} Unit Rumah` : 'Komplek Terdata';
          return `<span class="pi-housing-chip" title="${unitTitle}">${escapeHtml(nama)}${unitBadge}</span>`;
        }).join('');
      } else {
        elHousingChips.innerHTML = `<span class="pi-housing-chip">Area ${escapeHtml(dist.name || 'Kecamatan')}</span>`;
      }
    }

    const elDetailTbody = document.getElementById('inspectorHousingDetailTbody');
    if (elDetailTbody) {
      if (komplekArr.length > 0) {
        elDetailTbody.innerHTML = komplekArr.map((k, idx) => {
          const nama = typeof k === 'string' ? k : (k.nama || '');
          const unit = (k && k.unit) ? `${Number(k.unit).toLocaleString('id-ID')} unit` : '-';
          return `<tr style="border-bottom:1px solid #f1f5f9;">
            <td style="padding:5px 8px; color:#64748b;">${idx + 1}</td>
            <td style="padding:5px 8px; font-weight:700; color:#0f172a;">${escapeHtml(nama)}</td>
            <td style="padding:5px 8px; text-align:right; color:#6d28d9; font-weight:700;">${unit}</td>
          </tr>`;
        }).join('');
      } else {
        elDetailTbody.innerHTML = '<tr><td colspan="3" style="padding:8px; text-align:center; color:#64748b;">Belum ada rincian komplek.</td></tr>';
      }
    }
  }

  /**
   * SEGMENT & EQUIVALENT PRICE BATTLE-CARD DATA (OPSI 2)
   * Komparasi head-to-head mobil sekelas segmen dan setara harga (cth: Agya vs Brio)
   */
  const SEGMENT_BATTLE_CARDS = {
    agya_brio: {
      key: 'agya_brio',
      label: 'City Car & LCGC (Agya vs Brio)',
      segment: 'City Car & LCGC Hatchback',
      priceRange: 'Rp 170 Jt – 256 Jt',
      toyotaModel: 'Toyota All New Agya (1.2 G & GR Sport)',
      toyotaPrice: 'Rp 170,9 Jt – 256,0 Jt',
      competitor: 'Honda Brio Satya & Brio RS',
      competitorSegment: 'LCGC & City Car (Rp 167 Jt – 253 Jt)',
      matchKeywords: ['brio', 'ayla', 's-presso', 'ignis', 'sirion', 'city car', 'hatchback', 'agya'],
      usp: [
        'Platform All-New DNGA: Konstruksi bodi jauh lebih kokoh, handling stabil, dan kabin lebih senyap.',
        'Mesin 1.2L 3-Silinder WA-VE: Torsi bawah 113 Nm responsif di tanjakan Bandung & konsumsi BBM irit 21 km/liter.',
        'Radius putar terbaik 4,5 meter, dilengkapi Paddle Shift & Vehicle Stability Control (VSC) pada varian GR.',
        'Benefit Tunas Toyota KC: Bebas biaya servis & suku cadang berkala hingga 3 tahun / 60.000 km (Program T-Care).'
      ]
    },
    calya_sigra: {
      key: 'calya_sigra',
      label: 'Entry MPV 7-Seater (Calya vs Sigra)',
      segment: 'Entry MPV 7-Seater Ekonomis',
      priceRange: 'Rp 167 Jt – 190 Jt',
      toyotaModel: 'Toyota New Calya (1.2 E & G)',
      toyotaPrice: 'Rp 167,3 Jt – 190,0 Jt',
      competitor: 'Daihatsu Sigra & Wuling Formo S',
      competitorSegment: 'LCGC 7-Seater (Rp 140 Jt – 183 Jt)',
      matchKeywords: ['sigra', 'calya', 'formo', 'datsun', 'entry mpv'],
      usp: [
        'Kapasitas 7-seater riil dengan resale value (harga jual kembali) tertinggi dan paling likuid di Bandung Raya.',
        'Dilengkapi AC Double Blower (Rear Air Circulator) dengan kisi pendingin merata hingga bangku baris ketiga.',
        'Fitur keselamatan standar: Dual SRS Airbags, ABS + EBD, ISOFIX, dan Rear Parking Camera/Sensor.',
        'Biaya operasional sangat terjangkau: Konsumsi BBM irit (20 km/L) dan suku cadang melimpah murah di Tunas KC.'
      ]
    },
    avanza_xpander: {
      key: 'avanza_xpander',
      label: 'Low MPV (Avanza / Veloz vs Xpander / Stargazer)',
      segment: 'Low MPV 7-Seater Keluarga',
      priceRange: 'Rp 239 Jt – 315 Jt',
      toyotaModel: 'Toyota All New Avanza & Veloz',
      toyotaPrice: 'Rp 239,7 Jt – 315,3 Jt',
      competitor: 'Mitsubishi Xpander, Hyundai Stargazer, Wuling Confero S',
      competitorSegment: 'LMPV 7-Seater (Rp 235 Jt – 320 Jt)',
      matchKeywords: ['xpander', 'stargazer', 'confero', 'ertiga', 'mobilio', 'avanza', 'veloz', 'lmpv'],
      usp: [
        'Fleksibilitas Kabin: Dilengkapi fitur Long Sofa Mode yang bisa diubah jadi kasur santai saat beristirahat.',
        'Fitur Keselamatan TSS (Toyota Safety Sense): Pre-Collision System, Lane Departure Assist, Pedal Misoperation.',
        'Fitur modern terlengkap: Electronic Parking Brake (EPB) + Auto Brake Hold, Wireless Charger, 9" Display Audio.',
        'Layanan Toyota Home Service (THS) Tunas Kiara Condong siap servis on-call ke rumah dalam 30 menit.'
      ]
    },
    rush_brv: {
      key: 'rush_brv',
      label: 'Low SUV 7-Seater (Rush vs BR-V / Xpander Cross)',
      segment: 'Low SUV Tangguh 7-Seater RWD',
      priceRange: 'Rp 284 Jt – 310 Jt',
      toyotaModel: 'Toyota All New Rush 1.5 GR Sport',
      toyotaPrice: 'Rp 284,4 Jt – 310,5 Jt',
      competitor: 'Honda BR-V, Mitsubishi Xpander Cross, Suzuki XL7 Hybrid',
      competitorSegment: 'Low SUV 7-Seater (Rp 285 Jt – 345 Jt)',
      matchKeywords: ['br-v', 'brv', 'xpander cross', 'xl7', 'terios', 'rush', 'lsuv'],
      usp: [
        'Penggerak Roda Belakang (RWD) tangguh: Paling handal menaklukkan tanjakan curam & jalan berliku Bandung Raya.',
        'Ground Clearance tinggi 220 mm: Aman dari genangan air dan jalan bergelombang di jalur pinggiran kota.',
        '6 Buah SRS Airbags terlengkap di semua sisi kabin untuk perlindungan maksimal seluruh keluarga.',
        'Tampilan sporty GR Sport aerokit dengan tombol engine Start/Stop & Auto Retractable Mirror.'
      ]
    },
    yariscross_hrv: {
      key: 'yariscross_hrv',
      label: 'Compact SUV (Yaris Cross / Raize vs HR-V / Creta)',
      segment: 'Compact & Medium Crossover SUV',
      priceRange: 'Rp 255 Jt – 454 Jt',
      toyotaModel: 'Toyota Yaris Cross (Gasoline & Hybrid EV)',
      toyotaPrice: 'Rp 353,9 Jt – 454,4 Jt',
      competitor: 'Honda HR-V, Hyundai Creta, Chery Omoda 5, Wuling Alvez',
      competitorSegment: 'Compact Crossover (Rp 290 Jt – 440 Jt)',
      matchKeywords: ['hr-v', 'hrv', 'creta', 'omoda', 'alvez', 'wr-v', 'wrv', 'xforce', 'yaris cross', 'raize', 'crossover'],
      usp: [
        'Pelopor Mesin Full Hybrid EV: Efisiensi bahan bakar luar biasa tembus 28–31 km/L dan emisi sangat rendah.',
        'Panoramic Glass Roof dengan Power Sunshade elektrik & Power Backdoor with Kick Sensor praktis.',
        'Full Suite TSS 3.0: All-Speed Adaptive Cruise Control (ACC) & Lane Tracing Assist untuk perjalanan santai.',
        'Garansi Baterai Hybrid 8 Tahun / 160.000 KM didukung teknisi EV bersertifikasi di Tunas Kiara Condong.'
      ]
    },
    zenix_almaz: {
      key: 'zenix_almaz',
      label: 'Medium MPV (Innova Zenix vs Cortez / Almaz)',
      segment: 'Medium MPV Premium Keluarga',
      priceRange: 'Rp 436 Jt – 633 Jt',
      toyotaModel: 'Toyota Kijang Innova Zenix (Gasoline & HEV)',
      toyotaPrice: 'Rp 436,4 Jt – 633,6 Jt',
      competitor: 'Wuling Cortez, Wuling Almaz RS, Kia Carens',
      competitorSegment: 'Medium MPV & Crossover (Rp 310 Jt – 450 Jt)',
      matchKeywords: ['cortez', 'almaz', 'carens', 'innova', 'zenix', 'medium mpv'],
      usp: [
        'Platform Global TNGA-C: Kenyamanan suspensi mewah sekelas sedan dengan kestabilan berkendara superior.',
        'Captain Seat Ottoman dengan legrest elektrik dan Dual Rear Seat Entertainment 10" berfitur konektivitas internet.',
        'Mesin 2.0L M20A-FXS Hybrid EV bertenaga 186 PS, sangat senyap dan konsumsi bensin sangat hemat (21 km/L).',
        'Resale value nomor 1 di Indonesia dengan permintaan unit bekas paling stabil dan tinggi.'
      ]
    },
    fortuner_pajero: {
      key: 'fortuner_pajero',
      label: 'High SUV Ladder Frame (Fortuner vs Pajero Sport)',
      segment: 'Ladder Frame Heavy-Duty SUV',
      priceRange: 'Rp 575 Jt – 764 Jt',
      toyotaModel: 'Toyota New Fortuner 2.8 GR Sport & VRZ',
      toyotaPrice: 'Rp 575,7 Jt – 764,2 Jt',
      competitor: 'Mitsubishi Pajero Sport (Dakar 4x2 / 4x4), Isuzu MU-X',
      competitorSegment: 'Ladder Frame High SUV (Rp 580 Jt – 750 Jt)',
      matchKeywords: ['pajero', 'pajero sport', 'mu-x', 'everest', 'fortuner', 'high suv'],
      usp: [
        'Mesin Diesel 2.8L 1GD-FTV: Tenaga buas 204 PS & Torsi 500 Nm (terbesar di kelasnya) tanpa jeda turbo.',
        'Fitur T-Intouch Terintegrasi: Geofencing, Find My Car, E-Care, dan Stolen Vehicle Tracking via smartphone.',
        'New GR Sport Suspension & Aerokit: Kestabilan menikung optimal dan aura maskulin berkelas di jalan.',
        'Fasilitas Fast-Track Express Maintenance di Bengkel Resmi Tunas Toyota Kiara Condong.'
      ]
    },
    hiace_elf: {
      key: 'hiace_elf',
      label: 'Commercial Van (Hiace vs Staria / Elf / Sprinter)',
      segment: 'Commercial Van & Minibus Pariwisata',
      priceRange: 'Rp 562 Jt – 647 Jt',
      toyotaModel: 'Toyota Hiace Commuter & Hiace Premio',
      toyotaPrice: 'Rp 562,3 Jt – 647,8 Jt',
      competitor: 'Hyundai Staria, Isuzu Elf Microbus',
      competitorSegment: 'Commercial Van & Minibus (Rp 500 Jt – 900 Jt)',
      matchKeywords: ['hiace', 'elf', 'staria', 'sprinter', 'microbus', 'commercial van', 'minibus'],
      usp: [
        'Standar emas armada travel antar-kota (Bandung - Jakarta / Bandara) dan pariwisata eksekutif di Jawa Barat.',
        'Kapasitas kabin 12 hingga 16 kursi ergonomis dengan distribusi AC Double Blower dingin merata ke tiap baris.',
        'Mesin 2.8L 1GD (Premio) & 2.5L D-4D (Commuter) terkenal tangguh, minim downtime, dan irit solar.',
        'Dukungan program Fleet & Prioritas Service Khusus Pengusaha Travel dari Tunas Toyota KC.'
      ]
    },
    rangga_l300: {
      key: 'rangga_l300',
      label: 'Pick Up & Niaga (Hilux Rangga vs L300 / Carry)',
      segment: 'Light Commercial Vehicle Pick Up',
      priceRange: 'Rp 190 Jt – 305 Jt',
      toyotaModel: 'Toyota All New Hilux Rangga & Hilux S-Cab',
      toyotaPrice: 'Rp 190,6 Jt – 305,5 Jt',
      competitor: 'Mitsubishi Colt L300, Suzuki New Carry, Daihatsu GranMax PU',
      competitorSegment: 'Pick Up Muatan Niaga (Rp 170 Jt – 250 Jt)',
      matchKeywords: ['l300', 'colt', 'carry', 'gran max', 'granmax', 'traga', 'rangga', 'hilux', 'pick up', 'pickup'],
      usp: [
        'Desain Bonnet (Moncong Depan): Jauh lebih aman (ada crumple zone), posisi duduk rileks tidak pegal di atas mesin.',
        'Pilihan Mesin Bensin 2.0L 1TR-FE atau Diesel 2.4L 2GD-FTV legendaris bertenaga besar di rute tanjakan muatan.',
        'Daya angkut muatan hingga 1,2 Ton dengan bak kargo terpanjang dan pilihan bukaan 3-way drop side.',
        'Fleksibilitas konversi karoseri resmi (Box, Moko, Ambulance, Towing) didukung rekanan resmi Tunas KC.'
      ]
    }
  };

  /**
   * Helper: Dapatkan data mobil #1 terbanyak di kecamatan (dari allDistrictsCars)
   */
  function getDistrictTopCar(dist) {
    if (!dist) return null;
    const distCars = (allDistrictsCars && dist.id) ? (allDistrictsCars[dist.id] || allDistrictsCars[dist.id.toLowerCase()]) : null;
    if (distCars && distCars.topCar) {
      return distCars.topCar;
    }
    if (distCars && Array.isArray(distCars.topAggregatedModels) && distCars.topAggregatedModels.length > 0) {
      return distCars.topAggregatedModels[0];
    }
    return null;
  }

  /**
   * Helper: Klasifikasi segmen mobil ke SEGMENT_BATTLE_CARDS key
   */
  function resolveSegmentForCarModel(modelName, rawType = '', merk = '') {
    const text = `${modelName || ''} ${rawType || ''} ${merk || ''}`.toLowerCase();

    // 1. City Car & LCGC Hatchback (Agya vs Brio)
    if (text.includes('brio') || text.includes('agya') || text.includes('ayla') ||
      text.includes('s-presso') || text.includes('spresso') || text.includes('ignis') ||
      text.includes('sirion') || text.includes('yaris hatchback')) {
      return 'agya_brio';
    }

    // 2. Entry MPV 7-Seater LCGC (Calya vs Sigra)
    if (text.includes('sigra') || text.includes('calya') || text.includes('formo') ||
      text.includes('datsun')) {
      return 'calya_sigra';
    }

    // 3. Low MPV 7-Seater (Avanza / Veloz vs Xpander / Stargazer)
    if ((!text.includes('xpander cross') && text.includes('xpander')) ||
      text.includes('avanza') || text.includes('veloz') || text.includes('stargazer') ||
      text.includes('confero') || text.includes('ertiga') || text.includes('mobilio') ||
      text.includes('luxio')) {
      return 'avanza_xpander';
    }

    // 4. Low SUV 7-Seater (Rush vs BR-V / Xpander Cross / Terios)
    if (text.includes('rush') || text.includes('br-v') || text.includes('brv') ||
      text.includes('xpander cross') || text.includes('terios') || text.includes('xl7') ||
      text.includes('xl-7')) {
      return 'rush_brv';
    }

    // 5. Compact SUV / Crossover (Yaris Cross / Raize vs HR-V / Creta)
    if (text.includes('hr-v') || text.includes('hrv') || text.includes('wr-v') ||
      text.includes('wrv') || text.includes('creta') || text.includes('raize') ||
      text.includes('yaris cross') || text.includes('yariscross') || text.includes('omoda') ||
      text.includes('alvez') || text.includes('xforce') || text.includes('rocky') ||
      text.includes('corolla cross')) {
      return 'yariscross_hrv';
    }

    // 6. Medium MPV (Innova Zenix vs Cortez / Almaz)
    if (text.includes('innova') || text.includes('zenix') || text.includes('cortez') ||
      text.includes('almaz') || text.includes('carens') || text.includes('reborn') ||
      text.includes('kijang')) {
      return 'zenix_almaz';
    }

    // 7. High SUV Ladder Frame (Fortuner vs Pajero Sport)
    if (text.includes('fortuner') || text.includes('pajero') || text.includes('mu-x') ||
      text.includes('mux') || text.includes('everest') || text.includes('palisade') ||
      text.includes('land cruiser')) {
      return 'fortuner_pajero';
    }

    // 8. Commercial Pick Up & Niaga (Hilux Rangga vs L300 / Carry / Gran Max)
    if (text.includes('rangga') || text.includes('hilux') || text.includes('l300') ||
      text.includes('colt') || text.includes('carry') || text.includes('aev415') ||
      text.includes('s403') || text.includes('s401') || text.includes('gran max') ||
      text.includes('granmax') || text.includes('traga') || text.includes('pick up') ||
      text.includes('pickup') || text.includes('hino') || text.includes('canter') ||
      text.includes('dyna')) {
      return 'rangga_l300';
    }

    // 9. Commercial Van & Minibus (Hiace vs Staria / Elf)
    if (text.includes('hiace') || text.includes('elf') || text.includes('staria') ||
      text.includes('sprinter') || text.includes('microbus')) {
      return 'hiace_elf';
    }

    return null;
  }

  /**
   * Deteksi Segmen Terbaik Berdasarkan Model Terbanyak di Setiap Kecamatan
   * Contoh: Cibiru model terbanyak Brio -> Rekomendasi Toyota Agya
   */
  function detectBestSegmentForDistrict(dist) {
    if (!dist) return 'agya_brio';

    // 1. Cek Model #1 Terbanyak di Wilayah (Top Car)
    const topCar = getDistrictTopCar(dist);
    if (topCar) {
      const segKey = resolveSegmentForCarModel(topCar.cleanName || topCar.name, topCar.rawType, topCar.merk);
      if (segKey && SEGMENT_BATTLE_CARDS[segKey]) {
        return segKey;
      }
    }

    // 2. Cek Model Kompetitor Teratas di Wilayah
    const distCars = (allDistrictsCars && dist.id) ? (allDistrictsCars[dist.id] || allDistrictsCars[dist.id.toLowerCase()]) : null;
    if (distCars && Array.isArray(distCars.topAggregatedModels)) {
      for (const m of distCars.topAggregatedModels) {
        const segKey = resolveSegmentForCarModel(m.name, '', m.merk);
        if (segKey && SEGMENT_BATTLE_CARDS[segKey]) {
          return segKey;
        }
      }
    }

    // 3. Fallback ke metadata kompetitor di dist
    if (dist.competitor) {
      const segKey = resolveSegmentForCarModel(dist.competitor);
      if (segKey && SEGMENT_BATTLE_CARDS[segKey]) return segKey;
    }

    if (dist.recommendedModel) {
      const segKey = resolveSegmentForCarModel(dist.recommendedModel);
      if (segKey && SEGMENT_BATTLE_CARDS[segKey]) return segKey;
    }

    return 'agya_brio';
  }

  function setBattleCardMode(mode) {
    currentBattleCardMode = mode;

    const btnRanking = document.getElementById('btnBcModeRanking');
    const btnSegment = document.getElementById('btnBcModeSegment');
    if (btnRanking) btnRanking.classList.toggle('active', mode === 'ranking');
    if (btnSegment) btnSegment.classList.toggle('active', mode === 'segment');

    if (currentInspectorDistrict) {
      renderBattleCardContent(currentInspectorDistrict);
    }
  }

  function changeBattleCardSegment(segKey) {
    if (segKey && SEGMENT_BATTLE_CARDS[segKey]) {
      currentSelectedSegmentKey = segKey;
    }
    if (currentInspectorDistrict) {
      renderBattleCardContent(currentInspectorDistrict);
    }
  }

  function renderBattleCardContent(dist) {
    if (!dist) return;

    const elBanner = document.getElementById('piBcTopCarBanner');
    const elModel = document.getElementById('inspectorModelBadge');
    const elToyotaPrice = document.getElementById('inspectorToyotaPrice');
    const elCompetitor = document.getElementById('inspectorCompetitorText');
    const elUsp = document.getElementById('inspectorUspList');
    const elMeta = document.getElementById('bcSegmentMeta');
    const elBadge = document.getElementById('bcSegmentBadge');
    const elPriceRange = document.getElementById('bcPriceRangeText');

    const btnRanking = document.getElementById('btnBcModeRanking');
    const btnSegment = document.getElementById('btnBcModeSegment');
    if (btnRanking) btnRanking.classList.toggle('active', currentBattleCardMode === 'ranking');
    if (btnSegment) btnSegment.classList.toggle('active', currentBattleCardMode === 'segment');

    // Dapatkan data mobil #1 terbanyak di kecamatan ini
    const topCar = getDistrictTopCar(dist);
    const distCars = (allDistrictsCars && dist.id) ? (allDistrictsCars[dist.id] || allDistrictsCars[dist.id.toLowerCase()]) : null;

    // Komparasi otomatis 100% mengikuti mobil #1 di setiap kecamatan
    currentSelectedSegmentKey = detectBestSegmentForDistrict(dist);
    const segData = SEGMENT_BATTLE_CARDS[currentSelectedSegmentKey] || SEGMENT_BATTLE_CARDS.agya_brio;

    // Render Dynamic Top-Car Context Banner
    if (elBanner) {
      if (topCar) {
        elBanner.style.display = 'flex';
        const isToyota = topCar.isToyota || (topCar.merk && topCar.merk.toUpperCase() === 'TOYOTA');
        const carName = topCar.cleanName || topCar.name || 'Mobil Populer';
        const carUnits = topCar.units || 0;

        if (isToyota) {
          elBanner.className = 'pi-bc-topcar-banner toyota';
          elBanner.innerHTML = `
            <div class="pi-bc-tc-icon"><i class="fa-solid fa-crown"></i></div>
            <div class="pi-bc-tc-content">
              <div class="pi-bc-tc-top">Mobil #1 Terbanyak di ${escapeHtml(dist.name)}: <strong>${escapeHtml(carName)} (${carUnits} Unit)</strong> — <span style="color:#059669; font-weight:800;">Toyota Memimpin</span></div>
              <div class="pi-bc-tc-sub">Pertahankan dominasi terhadap rival <strong>${escapeHtml(segData.competitor)}</strong> di segmen setara.</div>
            </div>
          `;
        } else {
          elBanner.className = 'pi-bc-topcar-banner competitor';
          elBanner.innerHTML = `
            <div class="pi-bc-tc-icon"><i class="fa-solid fa-crosshairs"></i></div>
            <div class="pi-bc-tc-content">
              <div class="pi-bc-tc-top">Mobil #1 Terbanyak di ${escapeHtml(dist.name)}: <strong>${escapeHtml(carName)} (${carUnits} Unit)</strong></div>
              <div class="pi-bc-tc-sub">Rekomendasi Toyota Segmen Setara: <strong>${escapeHtml(segData.toyotaModel)}</strong> (${escapeHtml(segData.segment)})</div>
            </div>
          `;
        }
      } else {
        elBanner.style.display = 'none';
      }
    }

    if (currentBattleCardMode === 'segment') {
      // OPSI 2: Berdasarkan Segmen Model & Harga Setara (Otomatis Komparasi Sistem)
      if (elMeta) elMeta.style.display = 'flex';
      if (elToyotaPrice) elToyotaPrice.style.display = 'inline-block';

      if (elBadge) elBadge.textContent = segData.segment;
      if (elPriceRange) elPriceRange.textContent = `Kelas Harga: ${segData.priceRange}`;
      if (elModel) elModel.textContent = segData.toyotaModel;
      if (elToyotaPrice) elToyotaPrice.textContent = segData.toyotaPrice;

      if (elCompetitor) {
        elCompetitor.innerHTML = `Lawan Setara: <strong>${escapeHtml(segData.competitor)}</strong> (${escapeHtml(segData.competitorSegment)})`;
      }

      if (elUsp && Array.isArray(segData.usp)) {
        elUsp.innerHTML = segData.usp.map(point => `<li>${escapeHtml(point)}</li>`).join('');
      }
    } else {
      // OPSI 1: Berdasarkan Peringkat Model Wilayah (Volume Terbanyak)
      if (elMeta) elMeta.style.display = 'none';
      if (elToyotaPrice) elToyotaPrice.style.display = 'none';

      if (topCar && (!topCar.isToyota && topCar.merk !== 'TOYOTA')) {
        // Jika mobil #1 di wilayah ini kompetitor (contoh: Honda Brio di Cibiru)
        if (elModel) elModel.textContent = `${segData.toyotaModel} (Rekomendasi Kontra Wilayah)`;
        if (elCompetitor) {
          const topToyName = distCars && distCars.topToyota ? distCars.topToyota.name : 'Toyota';
          const topToyUnits = distCars && distCars.topToyota ? distCars.topToyota.units : 0;
          elCompetitor.innerHTML = `Lawan #1 Wilayah: <strong>${escapeHtml(topCar.cleanName || topCar.name)} (${topCar.units} Unit)</strong><br><span style="font-size:9.5px; color:#64748b; font-weight:600;"><i class="fa-solid fa-trophy" style="color:#d97706;"></i> Toyota Terlaris Wilayah: ${escapeHtml(topToyName)} (${topToyUnits} Unit)</span>`;
        }
        if (elUsp && Array.isArray(segData.usp)) {
          elUsp.innerHTML = segData.usp.map(point => `<li>${escapeHtml(point)}</li>`).join('');
        }
      } else if (topCar && (topCar.isToyota || topCar.merk === 'TOYOTA')) {
        // Jika mobil #1 di wilayah ini Toyota (contoh: Calya di Andir)
        if (elModel) elModel.textContent = `${topCar.cleanName || topCar.name} (#1 Terbanyak Wilayah)`;
        if (elCompetitor) {
          elCompetitor.innerHTML = `Lawan Terdekat: <strong>${escapeHtml(segData.competitor)}</strong> (${escapeHtml(segData.competitorSegment)})`;
        }
        if (elUsp && Array.isArray(segData.usp)) {
          elUsp.innerHTML = segData.usp.map(point => `<li>${escapeHtml(point)}</li>`).join('');
        }
      } else {
        if (elModel) elModel.textContent = dist.modelBadge || dist.recommendedModel || segData.toyotaModel;
        if (elCompetitor) {
          elCompetitor.innerHTML = `Lawan Terberat: <strong>${escapeHtml(dist.competitor || segData.competitor)}</strong> (${escapeHtml(dist.competitorSegment || segData.competitorSegment)})`;
        }
        if (elUsp && Array.isArray(dist.usp || segData.usp)) {
          elUsp.innerHTML = (dist.usp || segData.usp).map(point => `<li>${escapeHtml(point)}</li>`).join('');
        }
      }
    }
  }

  /**
   * ========================================================
   * CUSTOMER TUNAS TOYOTA KIARA CONDONG (PKB DATABASE)
   * ========================================================
   */
  function renderDistrictCustomers(districtId) {
    if (!districtId) return;
    const container = document.getElementById('piCustListContainer');
    const chipsContainer = document.getElementById('piCustomerModelChips');
    if (!container) return;

    const allCust = (allCustomersData && allCustomersData.byDistrict && allCustomersData.byDistrict[districtId]) || [];

    // Update Counter Badges
    const elCustCount = document.getElementById('inspectorCustCount');
    const elCustBadge = document.getElementById('piCustomerBadgeCount');
    if (elCustCount) elCustCount.textContent = allCust.length.toLocaleString('id-ID');
    if (elCustBadge) elCustBadge.textContent = `${allCust.length} Cust`;

    // Render model filter chips
    if (chipsContainer) {
      const modelCounts = {};
      allCust.forEach(c => {
        modelCounts[c.model] = (modelCounts[c.model] || 0) + 1;
      });
      const sortedModels = Object.entries(modelCounts).sort((a, b) => b[1] - a[1]);

      let chipsHtml = `
        <span class="pi-cust-chip ${currentCustomerModelFilter === 'all' ? 'active' : ''}" onclick="window.PolregMap.filterCustomersByModel('all')">
          Semua (${allCust.length})
        </span>
      `;
      sortedModels.slice(0, 5).forEach(([model, count]) => {
        chipsHtml += `
          <span class="pi-cust-chip ${currentCustomerModelFilter === model ? 'active' : ''}" onclick="window.PolregMap.filterCustomersByModel('${escapeHtml(model)}')">
            ${escapeHtml(model)} (${count})
          </span>
        `;
      });
      chipsContainer.innerHTML = chipsHtml;
    }

    // Filter list by selected model chip and search query
    let filtered = allCust;
    if (currentCustomerModelFilter !== 'all') {
      filtered = filtered.filter(c => c.model === currentCustomerModelFilter);
    }
    if (currentCustomerSearchQuery) {
      const q = currentCustomerSearchQuery.toLowerCase();
      filtered = filtered.filter(c =>
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.plate && c.plate.toLowerCase().includes(q)) ||
        (c.model && c.model.toLowerCase().includes(q)) ||
        (c.phone && c.phone.includes(q)) ||
        (c.address && c.address.toLowerCase().includes(q)) ||
        (c.operation && c.operation.toLowerCase().includes(q))
      );
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:16px; color:#94a3b8; font-size:11px;">
          <i class="fa-solid fa-user-slash" style="font-size:18px; margin-bottom:4px; display:block;"></i>
          Tidak ditemukan customer dengan kata kunci tersebut.
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(c => {
      const cleanPhone = (c.phone || '').replace(/[^0-9]/g, '').replace(/^0/, '');
      const salesLabel = c.sales ? escapeHtml(c.sales) : (c.sa ? escapeHtml(c.sa) : 'Tunas KC');
      const spkLabel = c.spkNo ? `SPK: ${escapeHtml(c.spkNo)}` : escapeHtml(c.operation);
      return `
        <div class="pi-cust-card" onclick="window.PolregMap.focusCustomerOnMap(${c.lat}, ${c.lng}, '${c.id}')" title="Klik untuk fokus ke customer ini di peta">
          <div class="pi-cust-card-top">
            <span class="pi-cust-name" title="${escapeHtml(c.name)}">${escapeHtml(c.name)}</span>
            <span class="pi-cust-plate">${escapeHtml(c.plate)}</span>
          </div>
          <div class="pi-cust-card-middle">
            <span class="pi-cust-model"><i class="fa-solid fa-car" style="font-size:10px;"></i> ${escapeHtml(c.model)}</span>
            <span class="pi-cust-phone"><i class="fa-solid fa-phone" style="font-size:9.5px;"></i> ${escapeHtml(c.phone)}</span>
          </div>
          <div class="pi-cust-addr" title="${escapeHtml(c.address)}"><i class="fa-solid fa-location-dot" style="color:#ef4444; font-size:9.5px; margin-right:3px;"></i>${escapeHtml(c.address)}</div>
          <div class="pi-cust-service-line">
            <span><strong>${spkLabel}</strong></span>
            <span>Sales: ${salesLabel}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function filterCustomersByModel(model) {
    currentCustomerModelFilter = model;
    const targetDistrictId = selectedDistrictId || 'kiaracondong';
    renderDistrictCustomers(targetDistrictId);
  }

  function renderCustomerMarkers(districtId) {
    if (customerMarkerLayer) {
      customerMarkerLayer.clearLayers();
    }
    // Titik-titik marker customer dinonaktifkan sesuai permintaan pengguna agar peta bersih dan fokus pada market share wilayah
    return;
  }

  function focusCustomerOnMap(lat, lng, custId) {
    if (!polregMap) return;
    polregMap.setView([lat, lng], 14, { animate: true, duration: 0.8 });
  }

  function toggleToyotaMode() {
    isToyotaOnlyMode = !isToyotaOnlyMode;
    const btn = document.getElementById('btnPolregToyotaMode');
    if (btn) {
      btn.classList.toggle('active', isToyotaOnlyMode);
      if (isToyotaOnlyMode) {
        btn.style.background = '#fee2e2';
        btn.style.color = '#991b1b';
        btn.style.borderColor = '#fecaca';
      } else {
        btn.style.background = '#ffffff';
        btn.style.color = '#334155';
        btn.style.borderColor = '#cbd5e1';
      }
    }
    setMainChartMode(isToyotaOnlyMode ? 'toyota' : 'all');
    setInspectorChartMode(isToyotaOnlyMode ? 'toyota' : 'models');
    renderAllDistrictsOnMap();
  }

  function toggleCustomerLayer() {
    isCustomerLayerActive = !isCustomerLayerActive;
    const btn = document.getElementById('btnPolregToggleCust');
    if (btn) {
      btn.classList.toggle('active', isCustomerLayerActive);
      if (isCustomerLayerActive) {
        btn.style.background = '#eff6ff';
        btn.style.color = '#1e40af';
        btn.style.borderColor = '#bfdbfe';
      } else {
        btn.style.background = '#ffffff';
        btn.style.color = '#334155';
        btn.style.borderColor = '#cbd5e1';
      }
    }
    const targetDistrictId = selectedDistrictId || 'kiaracondong';
    renderCustomerMarkers(targetDistrictId);
  }

  function focusCustomerSection() {
    const el = document.getElementById('piCustomerSection');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      const search = document.getElementById('piCustSearchInput');
      if (search) search.focus();
    }
  }

  /**
   * ========================================================
   * CAR POPULATION & COMPARISON ENGINE (BANYAKAN MOBIL MANA)
   * ========================================================
   */
  function updateInspectorTopCarBanner(distCars, mode) {
    if (!distCars) return;
    const elTopLabel = document.querySelector('.pi-tc-label');
    const elTopName = document.getElementById('piTopCarName');
    const elTopSub = document.getElementById('piTopCarSub');

    if (mode === 'toyota') {
      if (elTopLabel) elTopLabel.textContent = 'Model Toyota #1 di Wilayah:';
      if (distCars.topToyota) {
        if (elTopName) elTopName.textContent = distCars.topToyota.name;
        if (elTopSub) {
          const tShare1 = (distCars.topToyota.share !== undefined && distCars.topToyota.share !== null) ? distCars.topToyota.share : (distCars.toyotaTotal > 0 ? ((distCars.topToyota.units / distCars.toyotaTotal) * 100).toFixed(1) : 0);
          elTopSub.textContent = `${distCars.topToyota.units} Unit (${tShare1}% dari volume Toyota)`;
        }
      } else {
        if (elTopName) elTopName.textContent = '-';
        if (elTopSub) elTopSub.textContent = 'Belum ada unit Toyota';
      }
    } else if (mode === 'brands') {
      if (elTopLabel) elTopLabel.textContent = 'Merk #1 Terbanyak di Wilayah:';
      if (distCars.brands && distCars.brands.length > 0) {
        const topB = distCars.brands[0];
        if (elTopName) elTopName.textContent = topB.merk;
        if (elTopSub) {
          elTopSub.textContent = `${topB.units} Unit (${topB.share}% market share)`;
        }
      } else {
        if (elTopName) elTopName.textContent = '-';
        if (elTopSub) elTopSub.textContent = 'Tidak ada data merk';
      }
    } else {
      if (elTopLabel) elTopLabel.textContent = 'Mobil #1 Terbanyak di Wilayah:';
      const topAgg = distCars.topAggregatedModels && distCars.topAggregatedModels[0];
      const topM = distCars.topCar || topAgg;
      if (topM) {
        const displayName = (topAgg && topAgg.name) || topM.cleanName || `${topM.merk} ${topM.rawType}`;
        const displayUnits = (topAgg && topAgg.units != null) ? topAgg.units : topM.units;
        const displayShare = (topAgg && topAgg.share != null) ? topAgg.share : topM.share;
        if (elTopName) elTopName.textContent = displayName;
        if (elTopSub) {
          elTopSub.textContent = `${displayUnits} Unit (${displayShare}% dari total ${distCars.totalUnits.toLocaleString('id-ID')} unit)`;
        }
      } else {
        if (elTopName) elTopName.textContent = '-';
        if (elTopSub) elTopSub.textContent = 'Tidak ada data mobil';
      }
    }
  }

  function buildScaledDistCars(rawCars, distInfo) {
    if (!rawCars || !distInfo || (currentPolregYear === '2026' && distInfo.msNonToyota == null)) return rawCars;

    const rawTotal = Math.max(1, rawCars.totalUnits || 1);
    const rawToyota = Math.max(0, rawCars.toyotaTotal || 0);
    const rawNonToyota = Math.max(1, rawTotal - rawToyota);

    let totalUnits = rawTotal;
    let toyotaTotal = rawToyota;
    if (distInfo.msNonToyota != null) {
      totalUnits = Math.max(1, distInfo.totalPolregMarket || rawTotal);
      toyotaTotal = Math.max(0, distInfo.toyotaVolume || 0);
    } else {
      const baseDist = (baseDistricts2026 || []).find(b => b.id === distInfo.id);
      const baseMkt = Math.max(1, (baseDist && baseDist.totalPolregMarket) || distInfo.totalPolregMarket || 1);
      totalUnits = Math.max(1, Math.round(rawTotal * (distInfo.totalPolregMarket / baseMkt)));
      toyotaTotal = Math.round(totalUnits * (distInfo.marketShare / 100));
    }
    const nonToyotaTotal = Math.max(0, totalUnits - toyotaTotal);
    const tScale = rawToyota > 0 ? toyotaTotal / rawToyota : 0;
    const ntScale = nonToyotaTotal / rawNonToyota;

    const models = (rawCars.models || []).map(m => {
      const isToy = /^toyota$/i.test(m.merk || '') || !!m.isToyota;
      const units = Math.max(0, Math.round((m.units || 0) * (isToy ? tScale : ntScale)));
      return { ...m, units, share: Number(((units / totalUnits) * 100).toFixed(1)) };
    }).sort((a, b) => b.units - a.units);

    const brands = (rawCars.brands || []).map(b => {
      const isToy = /^toyota$/i.test(b.merk || '');
      const units = isToy ? toyotaTotal : Math.max(0, Math.round((b.units || 0) * ntScale));
      const share = isToy ? Number(distInfo.marketShare) : Number(((units / totalUnits) * 100).toFixed(1));
      return { ...b, units, share };
    }).sort((a, b) => b.units - a.units);

    const topAggregatedModels = (rawCars.topAggregatedModels || []).map(m => {
      const units = Math.max(0, Math.round((m.units || 0) * (m.isToyota ? tScale : ntScale)));
      return { ...m, units, share: Number(((units / totalUnits) * 100).toFixed(1)) };
    }).sort((a, b) => b.units - a.units);

    const topToyotaAgg = (rawCars.topToyotaAgg || []).map(m => {
      const units = Math.max(0, Math.round((m.units || 0) * tScale));
      const share = toyotaTotal > 0 ? Number(((units / toyotaTotal) * 100).toFixed(1)) : 0;
      return { ...m, units, share };
    }).sort((a, b) => b.units - a.units);

    const topCar = models[0]
      ? { ...rawCars.topCar, cleanName: models[0].cleanName || models[0].name, name: models[0].name, merk: models[0].merk, units: models[0].units, share: models[0].share }
      : rawCars.topCar;

    const topToyota = topToyotaAgg[0]
      ? { ...rawCars.topToyota, name: topToyotaAgg[0].name, units: topToyotaAgg[0].units, share: topToyotaAgg[0].share }
      : rawCars.topToyota;

    return {
      ...rawCars,
      totalUnits,
      toyotaTotal,
      brands,
      models,
      topAggregatedModels,
      topToyotaAgg,
      topCar,
      topToyota
    };
  }

  function getScaledDistCars(districtId) {
    if (!districtId || !allDistrictsCars || !allDistrictsCars[districtId]) return null;
    const distInfo = allDistricts.find(d => d.id === districtId);
    return buildScaledDistCars(allDistrictsCars[districtId], distInfo);
  }

  function renderDistrictCarAnalytics(districtId) {
    const distCars = getScaledDistCars(districtId);
    if (!distCars) return;
    const distInfo = allDistricts.find(d => d.id === districtId);
    const distName = distInfo ? distInfo.name : capitalize(districtId);

    // 1. UPDATE INSPECTOR HUD
    updateInspectorTopCarBanner(distCars, currentInspectorChartMode);

    renderInspectorCarChart(distCars);
    renderInspectorMiniCarList(distCars);

    // 2. UPDATE DEDICATED PANEL BELOW MAP
    const elCpTitle = document.getElementById('cpDistrictTitle');
    const elCpTableTitle = document.getElementById('cpTableDistrictName');
    if (elCpTitle) elCpTitle.textContent = distName;
    if (elCpTableTitle) elCpTableTitle.textContent = distName;

    // Badges
    const elBadgeUnits = document.getElementById('cpBadgeTotalUnits');
    const elBadgeMerks = document.getElementById('cpBadgeTotalMerks');
    const elBadgeToyota = document.getElementById('cpBadgeToyotaUnits');
    if (elBadgeUnits) elBadgeUnits.innerHTML = `<i class="fa-solid fa-car"></i> ${distCars.totalUnits.toLocaleString('id-ID')} Unit Terdata`;
    if (elBadgeMerks) elBadgeMerks.innerHTML = `<i class="fa-solid fa-tags"></i> ${distCars.totalMerks} Merk Terdaftar`;
    if (elBadgeToyota) {
      const toyotaShare = distCars.totalUnits > 0 ? ((distCars.toyotaTotal / distCars.totalUnits) * 100).toFixed(1) : 0;
      elBadgeToyota.innerHTML = `<i class="fa-solid fa-crown"></i> Toyota: ${distCars.toyotaTotal} Unit (${toyotaShare}%)`;
    }

    // KPI Cards
    const elKpiTopCar = document.getElementById('cpKpiTopCar');
    const elKpiTopCarSub = document.getElementById('cpKpiTopCarSub');
    if (distCars.topCar) {
      if (elKpiTopCar) elKpiTopCar.textContent = distCars.topCar.cleanName;
      if (elKpiTopCarSub) elKpiTopCarSub.textContent = `${distCars.topCar.units} Unit (${distCars.topCar.share}% market share)`;
    }

    const elKpiTopToyota = document.getElementById('cpKpiTopToyota');
    const elKpiTopToyotaSub = document.getElementById('cpKpiTopToyotaSub');
    if (distCars.topToyota) {
      if (elKpiTopToyota) elKpiTopToyota.textContent = distCars.topToyota.name;
      const tShare2 = (distCars.topToyota.share !== undefined && distCars.topToyota.share !== null) ? distCars.topToyota.share : (distCars.toyotaTotal > 0 ? ((distCars.topToyota.units / distCars.toyotaTotal) * 100).toFixed(1) : 0);
      if (elKpiTopToyotaSub) elKpiTopToyotaSub.textContent = `${distCars.topToyota.units} Unit (${tShare2}% dari volume Toyota)`;
    } else {
      if (elKpiTopToyota) elKpiTopToyota.textContent = '-';
      if (elKpiTopToyotaSub) elKpiTopToyotaSub.textContent = 'Belum ada unit Toyota';
    }

    const elKpiTopBrand = document.getElementById('cpKpiTopBrand');
    const elKpiTopBrandSub = document.getElementById('cpKpiTopBrandSub');
    if (distCars.brands && distCars.brands.length > 0) {
      const topB = distCars.brands[0];
      const secondB = distCars.brands.length > 1 ? distCars.brands[1] : null;
      if (elKpiTopBrand) elKpiTopBrand.textContent = topB.merk;
      if (elKpiTopBrandSub) {
        elKpiTopBrandSub.textContent = secondB
          ? `${topB.units} Unit vs ${secondB.merk} (${secondB.units} Unit)`
          : `${topB.units} Unit (${topB.share}%)`;
      }
    }

    // Main Charts
    renderMainCarRankingChart(distCars);
    renderMainBrandShareChart(distCars);

    // Populate Brand Filter Select
    const brandSelect = document.getElementById('cpBrandFilterSelect');
    if (brandSelect && distCars.brands) {
      const currentVal = brandSelect.value;
      brandSelect.innerHTML = '<option value="">Semua Merk (' + distCars.brands.length + ')</option>' +
        distCars.brands.map(b => `<option value="${escapeHtml(b.merk)}">${escapeHtml(b.merk)} (${b.units} U)</option>`).join('');
      if (distCars.brands.some(b => b.merk === currentVal)) {
        brandSelect.value = currentVal;
      } else {
        brandSelect.value = '';
        currentCarTableBrandFilter = '';
      }
    }

    // Render Car Table
    renderCarDetailTable(distCars);
  }

  /**
   * Inspector Mini ApexChart (Top Models / Toyota / Brands)
   */
  function renderInspectorCarChart(distCars) {
    const chartEl = document.querySelector("#piCarApexChart");
    if (!chartEl || typeof ApexCharts === 'undefined') return;

    if (inspectorCarChart) {
      inspectorCarChart.destroy();
      inspectorCarChart = null;
    }

    let categories = [];
    let seriesData = [];
    let barColors = [];

    if (currentInspectorChartMode === 'models') {
      const topList = distCars.topAggregatedModels ? distCars.topAggregatedModels.slice(0, 7) : [];
      categories = topList.map(item => item.name);
      seriesData = topList.map(item => item.units);
      barColors = topList.map(item => item.isToyota ? '#cc1426' : '#3b82f6');
    } else if (currentInspectorChartMode === 'toyota') {
      const topT = distCars.topToyotaAgg ? distCars.topToyotaAgg.slice(0, 7) : [];
      categories = topT.map(item => item.name);
      seriesData = topT.map(item => item.units);
      barColors = topT.map(() => '#cc1426');
    } else if (currentInspectorChartMode === 'brands') {
      const topB = distCars.brands ? distCars.brands.slice(0, 7) : [];
      categories = topB.map(b => b.merk);
      seriesData = topB.map(b => b.units);
      barColors = topB.map(b => b.isToyota ? '#cc1426' : '#64748b');
    }

    if (categories.length === 0) {
      chartEl.innerHTML = '<div style="text-align:center; padding:20px; color:#94a3b8; font-size:11px;">Tidak ada data kendaraan.</div>';
      return;
    }

    const options = {
      series: [{ name: 'Volume Unit', data: seriesData }],
      chart: {
        type: 'bar',
        height: 220,
        toolbar: { show: false },
        fontFamily: 'inherit',
        animations: { enabled: true, easing: 'easeinout', speed: 350 }
      },
      plotOptions: {
        bar: {
          horizontal: true,
          barHeight: '62%',
          borderRadius: 4,
          distributed: true,
          dataLabels: { position: 'top' }
        }
      },
      colors: barColors,
      dataLabels: {
        enabled: true,
        textAnchor: 'start',
        offsetX: 5,
        formatter: (val) => val + ' U',
        style: { fontSize: '10px', fontWeight: 800, colors: ['#0f172a'] }
      },
      legend: { show: false },
      xaxis: {
        categories: categories,
        labels: { show: false },
        axisBorder: { show: false },
        axisTicks: { show: false }
      },
      yaxis: {
        labels: {
          style: { fontSize: '10.5px', fontWeight: 700, colors: '#334155' },
          maxWidth: 140
        }
      },
      grid: {
        borderColor: '#f1f5f9',
        xaxis: { lines: { show: false } },
        yaxis: { lines: { show: false } },
        padding: { top: -10, bottom: -10, left: 5, right: 30 }
      },
      tooltip: {
        theme: 'dark',
        y: {
          formatter: (val) => `${val} Unit (${distCars.totalUnits > 0 ? ((val / distCars.totalUnits) * 100).toFixed(1) : 0}%)`
        }
      }
    };

    inspectorCarChart = new ApexCharts(chartEl, options);
    inspectorCarChart.render();
  }

  /**
   * Inspector Mini Car List
   */
  function renderInspectorMiniCarList(distCars) {
    const listEl = document.getElementById('piMiniCarList');
    if (!listEl) return;

    if (currentInspectorChartMode === 'toyota') {
      const topT = distCars.topToyotaAgg ? distCars.topToyotaAgg.slice(0, 5) : [];
      if (topT.length === 0) {
        listEl.innerHTML = '<div style="color:#94a3b8; font-size:11px;">Tidak ada unit Toyota.</div>';
        return;
      }
      listEl.innerHTML = topT.map((c, i) => {
        const rankBadge = `#${i + 1}`;
        return `
          <div class="pi-mini-car-item is-toyota">
            <div class="pi-car-left">
              <span class="pi-car-rank">${rankBadge}</span>
              <span class="brand-pill toyota">TOYOTA</span>
              <span class="pi-car-name">${escapeHtml(c.name)}</span>
            </div>
            <div class="pi-car-right">
              <span class="pi-car-units">${c.units} U</span>
              <span class="pi-car-pct">${c.share}%</span>
            </div>
          </div>
        `;
      }).join('');
      return;
    }

    const top5 = distCars.models ? distCars.models.slice(0, 5) : [];
    if (top5.length === 0) {
      listEl.innerHTML = '<div style="color:#94a3b8; font-size:11px;">Tidak ada unit.</div>';
      return;
    }

    listEl.innerHTML = top5.map((c, i) => {
      const isToyota = c.isToyota;
      const rankBadge = `#${i + 1}`;
      const brandClass = getBrandClass(c.merk);
      return `
        <div class="pi-mini-car-item ${isToyota ? 'is-toyota' : ''}">
          <div class="pi-car-left">
            <span class="pi-car-rank">${rankBadge}</span>
            <span class="brand-pill ${brandClass}">${escapeHtml(c.merk)}</span>
            <span class="pi-car-name" title="${escapeHtml(c.rawType)}">${escapeHtml(c.cleanName)}</span>
          </div>
          <div class="pi-car-right">
            <span class="pi-car-units">${c.units} U</span>
            <span class="pi-car-pct">${c.share}%</span>
          </div>
        </div>
      `;
    }).join('');
  }

  /**
   * Main Ranking Chart (Banyakan Mobil Mana)
   */
  function renderMainCarRankingChart(distCars) {
    const chartEl = document.querySelector("#mainCarRankingChart");
    if (!chartEl || typeof ApexCharts === 'undefined') return;

    if (mainCarRankingChart) {
      mainCarRankingChart.destroy();
      mainCarRankingChart = null;
    }

    let categories = [];
    let seriesData = [];
    let barColors = [];

    if (currentMainChartMode === 'all') {
      const list = distCars.topAggregatedModels ? distCars.topAggregatedModels.slice(0, 12) : [];
      categories = list.map(item => item.name);
      seriesData = list.map(item => item.units);
      barColors = list.map(item => item.isToyota ? '#cc1426' : '#2563eb');
    } else {
      const list = distCars.topToyotaAgg ? distCars.topToyotaAgg.slice(0, 10) : [];
      categories = list.map(item => item.name);
      seriesData = list.map(item => item.units);
      barColors = list.map(() => '#cc1426');
    }

    const options = {
      series: [{ name: 'Jumlah Unit', data: seriesData }],
      chart: {
        type: 'bar',
        height: 340,
        toolbar: { show: false },
        fontFamily: 'inherit',
        animations: { enabled: true, easing: 'easeinout', speed: 400 }
      },
      plotOptions: {
        bar: {
          horizontal: true,
          barHeight: '68%',
          borderRadius: 6,
          distributed: true,
          dataLabels: { position: 'top' }
        }
      },
      colors: barColors,
      dataLabels: {
        enabled: true,
        textAnchor: 'start',
        offsetX: 6,
        formatter: (val) => val + ' Unit',
        style: { fontSize: '11px', fontWeight: 800, colors: ['#0f172a'] }
      },
      legend: { show: false },
      xaxis: {
        categories: categories,
        labels: {
          style: { fontSize: '11px', fontWeight: 600, colors: '#64748b' }
        },
        axisBorder: { show: false },
        axisTicks: { show: false }
      },
      yaxis: {
        labels: {
          style: { fontSize: '11.5px', fontWeight: 700, colors: '#1e293b' },
          maxWidth: 220
        }
      },
      grid: {
        borderColor: '#f1f5f9',
        xaxis: { lines: { show: true } },
        yaxis: { lines: { show: false } },
        padding: { right: 35 }
      },
      tooltip: {
        theme: 'dark',
        y: {
          formatter: (val) => `${val} Unit (${distCars.totalUnits > 0 ? ((val / distCars.totalUnits) * 100).toFixed(1) : 0}% pasar wilayah)`
        }
      }
    };

    mainCarRankingChart = new ApexCharts(chartEl, options);
    mainCarRankingChart.render();
  }

  /**
   * Main Brand Share Donut Chart
   */
  function renderMainBrandShareChart(distCars) {
    const chartEl = document.querySelector("#mainBrandShareChart");
    if (!chartEl || typeof ApexCharts === 'undefined') return;

    if (mainBrandShareChart) {
      mainBrandShareChart.destroy();
      mainBrandShareChart = null;
    }

    const topBrands = distCars.brands ? distCars.brands.slice(0, 6) : [];
    if (topBrands.length === 0) return;

    const brandLabels = topBrands.map(b => b.merk);
    const brandSeries = topBrands.map(b => b.units);

    const brandColors = topBrands.map(b => {
      const m = b.merk.toUpperCase();
      if (m === 'TOYOTA') return '#cc1426';
      if (m === 'HONDA') return '#dc2626';
      if (m === 'HYUNDAI') return '#0284c7';
      if (m === 'SUZUKI') return '#1d4ed8';
      if (m === 'MITSUBISHI') return '#b91c1c';
      if (m === 'DAIHATSU') return '#0d9488';
      if (m === 'WULING') return '#ea580c';
      return '#64748b';
    });

    const options = {
      series: brandSeries,
      labels: brandLabels,
      chart: {
        type: 'donut',
        height: 340,
        fontFamily: 'inherit',
        animations: { enabled: true, speed: 450 }
      },
      colors: brandColors,
      plotOptions: {
        pie: {
          donut: {
            size: '68%',
            labels: {
              show: true,
              name: { fontSize: '13px', fontWeight: 800, color: '#64748b' },
              value: {
                fontSize: '20px',
                fontWeight: 900,
                color: '#0f172a',
                formatter: (val) => `${val} Unit`
              },
              total: {
                show: true,
                label: 'Total Terdata',
                fontSize: '11px',
                fontWeight: 700,
                color: '#64748b',
                formatter: () => `${distCars.totalUnits.toLocaleString('id-ID')} U`
              }
            }
          }
        }
      },
      dataLabels: {
        enabled: true,
        formatter: (val) => val.toFixed(1) + '%'
      },
      legend: {
        position: 'bottom',
        fontSize: '11.5px',
        fontWeight: 600,
        horizontalAlign: 'center',
        markers: { radius: 4 }
      },
      tooltip: {
        theme: 'dark',
        y: {
          formatter: (val) => `${val} Unit (${distCars.totalUnits > 0 ? ((val / distCars.totalUnits) * 100).toFixed(1) : 0}%)`
        }
      }
    };

    mainBrandShareChart = new ApexCharts(chartEl, options);
    mainBrandShareChart.render();
  }

  /**
   * Detail Car Table
   */
  function renderCarDetailTable(distCars) {
    const tableBody = document.getElementById('cpCarTableBody');
    if (!tableBody) return;

    let cars = distCars.models || distCars.cars || [];
    if (currentCarTableBrandFilter) {
      cars = cars.filter(c => c.merk.toUpperCase() === currentCarTableBrandFilter.toUpperCase());
    }
    if (currentCarTableSearch) {
      const q = currentCarTableSearch.toLowerCase();
      cars = cars.filter(c =>
        (c.cleanName || '').toLowerCase().includes(q) ||
        (c.rawType || '').toLowerCase().includes(q) ||
        (c.merk || '').toLowerCase().includes(q)
      );
    }

    if (cars.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:24px; color:#94a3b8; font-size:12px;">Tidak ditemukan model mobil yang sesuai filter.</td></tr>`;
      return;
    }

    const maxUnits = Math.max(...cars.map(c => c.units), 1);

    tableBody.innerHTML = cars.map((c, i) => {
      const isToyota = c.isToyota;
      const rankBadge = `#${i + 1}`;
      const brandClass = getBrandClass(c.merk);
      const barWidth = Math.min(100, Math.round((c.units / maxUnits) * 100));

      return `
        <tr class="${isToyota ? 'highlight-row' : ''}">
          <td style="text-align:center; font-weight:800; color:#64748b;">${rankBadge}</td>
          <td><span class="brand-pill ${brandClass}">${escapeHtml(c.merk)}</span></td>
          <td>
            <div style="font-weight:700; color:#0f172a; font-size:12.5px;">${escapeHtml(c.cleanName)}</div>
            <div style="font-size:10.5px; color:#64748b; font-family:monospace; margin-top:2px;">${escapeHtml(c.rawType)}</div>
          </td>
          <td style="text-align:right; font-weight:800; color:#0f172a; font-size:13px;">${c.units.toLocaleString('id-ID')} <span style="font-size:10px; font-weight:600; color:#64748b;">Unit</span></td>
          <td style="text-align:right; font-weight:800; color:${isToyota ? '#cc1426' : '#2563eb'}; font-size:12px;">${c.share}%</td>
          <td>
            <div class="visual-progress-wrap" title="${c.units} Unit (${c.share}%)">
              <div class="visual-progress-bar ${isToyota ? 'is-toyota' : ''}" style="width: ${barWidth}%;"></div>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function getBrandClass(merk) {
    const m = (merk || '').toUpperCase();
    if (m === 'TOYOTA') return 'toyota';
    if (m === 'HONDA') return 'honda';
    if (m === 'HYUNDAI') return 'hyundai';
    if (m === 'MITSUBISHI') return 'mitsubishi';
    if (m === 'SUZUKI') return 'suzuki';
    if (m === 'DAIHATSU') return 'daihatsu';
    if (m === 'WULING') return 'wuling';
    return 'other';
  }

  function setInspectorChartMode(mode) {
    currentInspectorChartMode = mode;
    document.querySelectorAll('.pi-chart-tab').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-mode') === mode);
    });
    const targetDistrictId = selectedDistrictId || 'kiaracondong';
    const scaledCars = getScaledDistCars(targetDistrictId);
    if (scaledCars) {
      renderInspectorCarChart(scaledCars);
      renderInspectorMiniCarList(scaledCars);
      updateInspectorTopCarBanner(scaledCars, mode);
    }
  }

  function setMainChartMode(mode) {
    currentMainChartMode = mode;
    const btnAll = document.getElementById('btnCpFilterAll');
    const btnToyota = document.getElementById('btnCpFilterToyota');
    if (btnAll) btnAll.classList.toggle('active', mode === 'all');
    if (btnToyota) btnToyota.classList.toggle('active', mode === 'toyota');
    const scaledCars = getScaledDistCars(selectedDistrictId);
    if (scaledCars) {
      renderMainCarRankingChart(scaledCars);
    }
  }

  /**
   * Render District Cards Grid (30 Districts)
   */
  function renderDistrictCards() {
    const container = document.getElementById('polregCardsGrid');
    if (!container) return;

    let filtered = allDistricts.filter(isDistrictMatch);

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1 / -1; text-align:center; padding:36px; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:14px; color:#64748b;">
          <i class="fa-solid fa-map-location-dot" style="font-size:32px; color:#94a3b8; margin-bottom:8px;"></i>
          <p style="margin:0; font-size:13px; font-weight:700;">Tidak ditemukan kecamatan dengan kata kunci tersebut.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(dist => {
      const shareCls = getShareClass(dist.marketShare);
      const isSelected = dist.id === selectedDistrictId;
      const custSummary = allCustomersData && allCustomersData.summaryByDistrict && allCustomersData.summaryByDistrict[dist.id];
      const custCount = custSummary ? custSummary.customerCount : (allCustomersData && allCustomersData.byDistrict && allCustomersData.byDistrict[dist.id] ? allCustomersData.byDistrict[dist.id].length : 0);

      return `
        <div class="dist-card ${isSelected ? 'selected-active' : ''}" data-id="${dist.id}" onclick="window.PolregMap.selectDistrict('${dist.id}', true)">
          <div class="dist-card-head">
            <div>
              <div class="dist-card-name">${escapeHtml(dist.name)}</div>
              <div class="dist-card-zone">${escapeHtml(dist.zone)}</div>
            </div>
            <div class="dist-card-share-val ${shareCls}">
              ${dist.marketShare}%
            </div>
          </div>

          <div class="dist-bar-track">
            <div class="dist-bar-fill ${shareCls}" style="width: ${Math.min(100, (dist.marketShare / 45) * 100)}%;"></div>
          </div>

          <div class="dist-card-meta">
            <span>Pasar: <strong>${dist.totalPolregMarket} Unit</strong></span>
            <span>Customer KC: <strong style="color:#cc1426;">${custCount} Cust</strong></span>
            <span>Target: <strong>${dist.targetShare ?? dist.targetEvolve ?? 35}%</strong></span>
          </div>

          <div class="dist-card-model">
            <span><i class="fa-solid fa-car" style="color:#cc1426;"></i> ${escapeHtml(dist.modelBadge || dist.recommendedModel)}</span>
            <button type="button" class="dist-card-btn-focus" onclick="event.stopPropagation(); window.PolregMap.selectDistrict('${dist.id}', true);">
              <i class="fa-solid fa-location-crosshairs"></i> Peta
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  /**
   * Render Comprehensive District Table
   */
  function renderDistrictTable() {
    const tbody = document.getElementById('polregTableBody');
    if (!tbody) return;

    let sorted = allDistricts.filter(isDistrictMatch).sort((a, b) => b.marketShare - a.marketShare);

    tbody.innerHTML = sorted.map((dist, idx) => {
      const shareCls = getShareClass(dist.marketShare);

      let urgencyPill = '<span class="badge badge-sb-green">Solid</span>';
      if (dist.urgencyLevel === 'immediate') {
        urgencyPill = '<span class="badge badge-sb-red">Low Share</span>';
      } else if (dist.urgencyLevel === 'priority') {
        urgencyPill = '<span class="badge badge-sb-gold">Priority</span>';
      }

      let regencyBadge = '<span class="badge" style="background:#eff6ff; color:#1e40af; font-size:10.5px; font-weight:700;">Kota Bandung</span>';
      if (dist.regencyId === 'kota_cimahi') {
        regencyBadge = '<span class="badge" style="background:#f0fdf4; color:#166534; font-size:10.5px; font-weight:700;">Kota Cimahi</span>';
      } else if (dist.regencyId === 'kab_bandung') {
        regencyBadge = '<span class="badge" style="background:#fefce8; color:#854d0e; font-size:10.5px; font-weight:700;">Kab. Bandung</span>';
      } else if (dist.regencyId === 'kab_bandung_barat') {
        regencyBadge = '<span class="badge" style="background:#fdf4ff; color:#86198f; font-size:10.5px; font-weight:700;">KBB</span>';
      }

      const custSummary = allCustomersData && allCustomersData.summaryByDistrict && allCustomersData.summaryByDistrict[dist.id];
      const custCount = custSummary ? custSummary.customerCount : (allCustomersData && allCustomersData.byDistrict && allCustomersData.byDistrict[dist.id] ? allCustomersData.byDistrict[dist.id].length : 0);

      return `
        <tr data-id="${dist.id}" style="cursor:pointer;" onclick="window.PolregMap.selectDistrict('${dist.id}', true)">
          <td style="text-align:center; font-weight:800; color:#64748b;">#${idx + 1}</td>
          <td style="font-weight:800; color:#0f172a;">${escapeHtml(dist.name)}</td>
          <td>${regencyBadge}</td>
          <td><span style="font-size:11.5px; color:#475569;">${escapeHtml(dist.zone)}</span></td>
          <td class="numeric"><strong>${dist.totalPolregMarket.toLocaleString('id-ID')}</strong> Unit</td>
          <td class="numeric"><strong>${dist.toyotaVolume.toLocaleString('id-ID')}</strong> Unit</td>
          <td class="numeric">
            <span class="badge" style="background:#fee2e2; color:#991b1b; font-weight:800; border:1px solid #fecaca; font-size:11px;">
              <i class="fa-solid fa-users" style="margin-right:3px;"></i>${custCount} Cust
            </span>
          </td>
          <td class="numeric" style="font-weight:900;">
            <span class="dist-card-share-val ${shareCls}" style="font-size:14px;">${dist.marketShare}%</span>
            ${dist.msNonToyota != null ? `<div style="font-size:10px; color:#475569; font-weight:700; margin-top:2px;">Non: ${dist.msNonToyota}% · KC: ${dist.contTunasKc}%${dist.retention2025 != null ? ` · Ret: ${dist.retention2025}%` : (dist.rsKircon2026 != null ? ` · RS: ${dist.rsKircon2026}` : '')}</div>` : ''}
          </td>
          <td class="numeric" style="color:#64748b;">${dist.targetShare ?? dist.targetEvolve ?? 35}%</td>
          <td>${urgencyPill}</td>
          <td><span style="font-size:11px; font-weight:700; color:#334155;">${escapeHtml(dist.modelBadge || dist.recommendedModel || dist.modelRekomendasiTAM || '-')}</span></td>
        </tr>
      `;
    }).join('');
  }

  /**
   * Update Summary KPIs on Top (Dynamically filters by selected Regency)
   */
  function updateSummaryKpis() {
    if (!allDistricts || allDistricts.length === 0) return;

    // Filter by active regency (all, kota_bandung, kota_cimahi, kab_bandung, kab_bandung_barat)
    const activeDistricts = (!currentRegencyFilter || currentRegencyFilter === 'all')
      ? allDistricts
      : allDistricts.filter(matchesRegency);

    const totalMarket = activeDistricts.reduce((sum, d) => sum + (d.totalPolregMarket || 0), 0);
    const totalToyota = activeDistricts.reduce((sum, d) => sum + (d.toyotaVolume || 0), 0);
    const avgShare = activeDistricts.length > 0
      ? (activeDistricts.reduce((sum, d) => sum + (d.marketShare || 0), 0) / activeDistricts.length).toFixed(1)
      : '0.0';
    const evolveCount = activeDistricts.filter(d => d.urgencyLevel === 'immediate' || d.urgencyLevel === 'priority' || (d.marketShare || 0) < 30).length;

    const elTotalMkt = document.getElementById('polregKpiTotalMarket');
    const elAvgShare = document.getElementById('polregKpiAvgShare');
    const elEvolveCount = document.getElementById('polregKpiEvolveCount');
    const elHomeBase = document.getElementById('polregKpiHomeBaseShare');

    const elTotalMktLbl = document.getElementById('polregKpiTotalMarketLabel') || document.querySelector('.polreg-kpi-card.accent-red .lbl');
    const elTotalMktSub = document.getElementById('polregKpiTotalMarketSub') || document.querySelector('.polreg-kpi-card.accent-red .sub');
    const elTotalMktFoot1 = document.getElementById('polregKpiTotalMarketFoot1');
    const elAvgShareSub = document.getElementById('polregKpiAvgShareSub') || document.querySelector('.polreg-kpi-card.accent-gold .sub');
    const elAvgShareFill = document.getElementById('polregKpiAvgShareFill');
    const elToyotaVolFoot = document.getElementById('polregKpiToyotaVolFoot');
    const elEvolveSub = document.getElementById('polregKpiEvolveCountSub') || document.querySelector('.polreg-kpi-card.accent-blue .sub');
    const elEvolveFill = document.getElementById('polregKpiEvolveFill');
    const elHomeBaseLbl = document.getElementById('polregKpiHomeBaseShareLabel') || document.querySelector('.polreg-kpi-card.accent-green .lbl');
    const elHomeBaseSub = document.getElementById('polregKpiHomeBaseShareSub') || document.querySelector('.polreg-kpi-card.accent-green .sub');
    const elHomeBaseUnit = document.getElementById('polregKpiHomeBaseUnit');
    const elHomeBaseFill = document.getElementById('polregKpiHomeBaseFill');
    const elHomeBaseFoot1 = document.getElementById('polregKpiHomeBaseFoot1');
    const elHomeBaseFoot2 = document.getElementById('polregKpiHomeBaseFoot2');

    // Hero banner badges
    const elHeroShare = document.getElementById('polregHeroShareBadge');
    const elHeroSub = document.getElementById('polregHeroSubBadge');
    const elHeroTitle = document.getElementById('polregHeroBadgeTitle');

    const regConfig = {
      all: {
        title: 'TOTAL PASAR POLREG BANDUNG RAYA',
        titleShort: 'Bandung Raya',
        sub1: 'Seluruh brand kendaraan roda 4 terdata',
        card4Title: 'DOMINASI HOME BASE KC',
        card4Val: '35.6%',
        card4Unit: '(Kircon)',
        card4Sub: '301 Unit • Pusat Komando Bandung Timur',
        card4Foot1: 'Kiaracondong #146',
        card4Foot2: 'High Share',
        card4FillWidth: '35.6%',
        heroTitle: 'Dominasi Home Base KC',
        heroVal: '35.6%'
      },
      kota_bandung: {
        title: 'TOTAL PASAR POLREG KOTA BANDUNG',
        titleShort: 'Kota Bandung',
        sub1: '30 Kecamatan terdata di Kota Bandung',
        card4Title: 'DOMINASI HOME BASE KC',
        card4Val: '35.6%',
        card4Unit: '(Kircon)',
        card4Sub: '301 Unit • Wilayah Home Base Tunas KC',
        card4Foot1: 'Kiaracondong #146',
        card4Foot2: 'Wilayah Utama',
        card4FillWidth: '35.6%',
        heroTitle: 'Dominasi Home Base KC',
        heroVal: '35.6%'
      },
      kota_cimahi: {
        title: 'TOTAL PASAR POLREG KOTA CIMAHI',
        titleShort: 'Kota Cimahi',
        sub1: '3 Kecamatan terdata di Kota Cimahi',
        card4Title: 'TOP PANGSA TOYOTA (CIMAHI)',
        card4Val: '34.6%',
        card4Unit: '(Cimahi Sel.)',
        card4Sub: '418 Unit • Pangsa Tertinggi di Kota Cimahi',
        card4Foot1: 'Cimahi Selatan',
        card4Foot2: 'Top Wilayah',
        card4FillWidth: '34.6%',
        heroTitle: 'Top Pangsa Cimahi',
        heroVal: '34.6%'
      },
      kab_bandung: {
        title: 'TOTAL PASAR POLREG KAB. BANDUNG',
        titleShort: 'Kab. Bandung',
        sub1: '31 Kecamatan terdata di Kab. Bandung',
        card4Title: 'TOP PANGSA TOYOTA (KAB. BDG)',
        card4Val: '37.2%',
        card4Unit: '(Dayeuhkolot)',
        card4Sub: '129 Unit • Pangsa Tertinggi di Kab. Bandung',
        card4Foot1: 'Dayeuhkolot',
        card4Foot2: 'Top Wilayah',
        card4FillWidth: '37.2%',
        heroTitle: 'Top Pangsa Kab. Bdg',
        heroVal: '37.2%'
      },
      kab_bandung_barat: {
        title: 'TOTAL PASAR POLREG KAB. BANDUNG BARAT',
        titleShort: 'Kab. Bandung Barat',
        sub1: '15 Kecamatan terdata di Kab. Bandung Barat',
        card4Title: 'TOP PANGSA TOYOTA (KBB)',
        card4Val: '45.2%',
        card4Unit: '(Gununghalu)',
        card4Sub: '14 Unit • Pangsa Tertinggi di Kab. Bandung Barat',
        card4Foot1: 'Gununghalu',
        card4Foot2: 'Top Wilayah',
        card4FillWidth: '45.2%',
        heroTitle: 'Top Pangsa KBB',
        heroVal: '45.2%'
      },
      kec8_foa: {
        title: 'TOTAL PASAR POLREG 8 KECAMATAN FOA',
        titleShort: 'Fokus 8 Kecamatan FOA',
        sub1: '8 Kecamatan prioritas FOA cabang Kiara Condong',
        card4Title: 'TOP PANGSA TOYOTA (8 KEC FOA)',
        card4Val: '41.4%',
        card4Unit: '(Cidadap)',
        card4Sub: 'Top Pangsa di area 8 Kecamatan FOA',
        card4Foot1: '8 Kec FOA',
        card4Foot2: 'Prioritas Cabang',
        card4FillWidth: '41.4%',
        heroTitle: 'Fokus 8 Kec FOA',
        heroVal: '41.4%'
      }
    };

    const cfg = regConfig[currentRegencyFilter] || regConfig.all;

    // Hero Header
    if (elHeroTitle) elHeroTitle.textContent = cfg.heroTitle;
    if (elHeroShare) elHeroShare.textContent = cfg.heroVal;
    if (elHeroSub) elHeroSub.innerHTML = `${activeDistricts.length} Kecamatan &bull; ${cfg.titleShort}`;

    // Card 1: Total Market
    if (elTotalMktLbl) elTotalMktLbl.textContent = cfg.title;
    if (elTotalMkt) elTotalMkt.textContent = `${totalMarket.toLocaleString('id-ID')}`;
    if (elTotalMktSub) elTotalMktSub.textContent = cfg.sub1;
    if (elTotalMktFoot1) elTotalMktFoot1.textContent = `${activeDistricts.length} Kecamatan`;

    // Card 2: Average Toyota Share
    if (elAvgShare) elAvgShare.textContent = `${avgShare}%`;
    if (elAvgShareSub) elAvgShareSub.textContent = `Target EOM: 35.0% - 40.0%`;
    if (elAvgShareFill) elAvgShareFill.style.width = `${Math.min(100, Math.round(Number(avgShare) * 2.5))}%`;
    if (elToyotaVolFoot) elToyotaVolFoot.textContent = `${totalToyota.toLocaleString('id-ID')} Unit`;

    // Card 3: Prioritas Penetrasi EVOLVE
    if (elEvolveCount) elEvolveCount.textContent = `${evolveCount}`;
    if (elEvolveSub) elEvolveSub.textContent = `Low Share <30% (${evolveCount} dari ${activeDistricts.length} Kec)`;
    if (elEvolveFill) elEvolveFill.style.width = `${Math.min(100, Math.round((evolveCount / activeDistricts.length) * 100))}%`;

    // Card 4: Dominasi Home Base / Top Kecamatan
    if (elHomeBaseLbl) elHomeBaseLbl.textContent = cfg.card4Title;
    if (elHomeBase) elHomeBase.textContent = cfg.card4Val;
    if (elHomeBaseUnit) elHomeBaseUnit.textContent = cfg.card4Unit;
    if (elHomeBaseSub) elHomeBaseSub.textContent = cfg.card4Sub;
    if (elHomeBaseFill) elHomeBaseFill.style.width = cfg.card4FillWidth;
    if (elHomeBaseFoot1) elHomeBaseFoot1.textContent = cfg.card4Foot1;
    if (elHomeBaseFoot2) elHomeBaseFoot2.textContent = cfg.card4Foot2;

    // Populate Dropdown Select grouped by Regency
    const selectEl = document.getElementById('polregDistrictSelect');
    if (selectEl && selectEl.options.length <= 1) {
      const regGroups = [
        { id: 'kota_bandung', name: 'Kota Bandung' },
        { id: 'kota_cimahi', name: 'Kota Cimahi' },
        { id: 'kab_bandung', name: 'Kabupaten Bandung' },
        { id: 'kab_bandung_barat', name: 'Kabupaten Bandung Barat' }
      ];

      let selectHtml = '<option value="">-- Pilih / Zoom ke Kecamatan (79 Wilayah) --</option>';
      regGroups.forEach(rg => {
        const dInReg = allDistricts.filter(d => d.regencyId === rg.id);
        if (dInReg.length > 0) {
          selectHtml += `<optgroup label="${rg.name} (${dInReg.length} Kecamatan)">`;
          dInReg.forEach(d => {
            selectHtml += `<option value="${d.id}">[${d.marketShare}%] ${escapeHtml(d.name)} (${escapeHtml(d.zone)})</option>`;
          });
          selectHtml += `</optgroup>`;
        }
      });
      selectEl.innerHTML = selectHtml;
    }
  }

  /**
   * Apply Polreg Year Filter (2026, 2025, 2024, or 'all' = Gabungan Semua Tahun)
   * Multiplier basis derived from Polreg Bandung 2020-2026.xlsx:
   * - 2026: base (1.0x market, 1.0x Toyota)
   * - 2025: 25,147 mkt / 8,670 Toyota (34.5% MS) -> 0.94x mkt, 1.02x Toyota
   * - 2024: 30,959 mkt / 11,080 Toyota (35.8% MS) -> 1.16x mkt, 1.31x Toyota
   * - all : Gabungan 2024 + 2025 + 2026 -> 3.10x mkt, 3.33x Toyota
   */
  function applyPolregYear(year) {
    if (!baseDistricts2026 || baseDistricts2026.length === 0) return;
    currentPolregYear = year || '2026';

    const yearFactors = {
      '2026': { mkt: 1.0, toy: 1.0 },
      '2025': { mkt: 0.94, toy: 1.02 },
      '2024': { mkt: 1.16, toy: 1.31 },
      'all': { mkt: 3.10, toy: 3.33 }
    };
    const f = yearFactors[currentPolregYear] || yearFactors['2026'];

    allDistricts = baseDistricts2026.map(base => {
      if (currentPolregYear === '2026') {
        return applyPolreg2026Entry(base);
      }
      const totalPolregMarket = Math.max(1, Math.round((base.totalPolregMarket || 0) * f.mkt));
      const p2025 = currentPolregYear === '2025' ? POLREG_2025_KOTA_BANDUNG[String(base.id || '').toLowerCase()] : null;
      if (p2025) {
        const marketShare = p2025.msToyota;
        const toyotaVolume = p2025.toyota;
        const adjMarket = p2025.allMarket;
        const urgencyLevel = marketShare < 30 ? 'priority' : (marketShare >= 35 ? 'maintain' : 'moderate');
        return {
          ...base,
          totalPolregMarket: adjMarket,
          toyotaVolume,
          marketShare,
          urgencyLevel,
          msNonToyota: p2025.msNonToyota,
          contTunasKc: p2025.contTunasKc,
          retention2025: p2025.retention2025,
          isFoa2025: p2025.isFoa2025
        };
      }
      const toyotaVolume = Math.min(totalPolregMarket, Math.round((base.toyotaVolume || 0) * f.toy));
      const marketShare = Number(((toyotaVolume / totalPolregMarket) * 100).toFixed(1));
      const urgencyLevel = marketShare < 30 ? 'priority' : (marketShare >= 35 ? 'maintain' : 'moderate');
      return {
        ...base,
        totalPolregMarket,
        toyotaVolume,
        marketShare,
        urgencyLevel
      };
    });

    const prevSelectedId = selectedDistrictId;
    renderAllDistrictsOnMap();
    applyAllFilters();

    const targetId = prevSelectedId || 'kiaracondong';
    const activeDist = allDistricts.find(d => d.id === targetId);
    if (activeDist) {
      selectedDistrictId = activeDist.id;
      updateInspectorCard(activeDist);
      renderDistrictCarAnalytics(activeDist.id);
    }
  }

  /**
   * Setup Event Listeners
   */
  function setupEventListeners() {
    // Dropdown change
    const selectEl = document.getElementById('polregDistrictSelect');
    if (selectEl) {
      selectEl.addEventListener('change', function () {
        if (this.value) {
          selectDistrict(this.value, true);
        } else {
          resetAllPolygonsView();
        }
      });
    }

    // Search input
    const searchInput = document.getElementById('polregSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        applyAllFilters();
      });
    }

    // Year filter selector (2026, 2025, 2024, all)
    const yearSelect = document.getElementById('polregYearSelect');
    if (yearSelect) {
      yearSelect.value = currentPolregYear;
      yearSelect.addEventListener('change', function () {
        applyPolregYear(this.value || '2026');
      });
    }

    // Filter pills
    document.querySelectorAll('.polreg-pill-btn').forEach(btn => {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.polreg-pill-btn').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        currentFilter = this.getAttribute('data-filter') || 'all';
        applyAllFilters();
      });
    });

    // Regency button filters
    document.querySelectorAll('.polreg-regency-btn').forEach(btn => {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.polreg-regency-btn').forEach(b => {
          b.classList.remove('active');
          b.style.background = '#ffffff';
          b.style.color = '#334155';
          b.style.borderColor = '#cbd5e1';
          b.style.fontWeight = '600';
          b.style.boxShadow = 'none';
        });
        this.classList.add('active');
        this.style.background = '#0f172a';
        this.style.color = '#ffffff';
        this.style.borderColor = '#0f172a';
        this.style.fontWeight = '700';
        this.style.boxShadow = '0 2px 5px rgba(15,23,42,0.15)';
        currentRegencyFilter = this.getAttribute('data-regency') || 'all';
        applyAllFilters();
      });
    });

    // Recenter to Office Button
    const btnOffice = document.getElementById('btnPolregRecenterOffice');
    if (btnOffice) {
      btnOffice.addEventListener('click', () => {
        if (polregMap) {
          polregMap.setView(OFFICE_COORDS, 15, { animate: true });
          if (officeMarker) officeMarker.openPopup();
        }
      });
    }

    // Show All Polygons Button
    const btnShowAll = document.getElementById('btnPolregShowAll');
    if (btnShowAll) {
      btnShowAll.addEventListener('click', resetAllPolygonsView);
    }

    // Smart Declutter Label Mode Switcher
    function switchLabelMode(mode) {
      currentLabelMode = mode;
      const container = document.getElementById('polregLeafletMap');
      if (container) {
        container.classList.remove('label-mode-smart', 'label-mode-dots', 'label-mode-alltext');
        if (mode === 'smart') container.classList.add('label-mode-smart');
        else if (mode === 'dots') container.classList.add('label-mode-dots');
        else if (mode === 'alltext') container.classList.add('label-mode-alltext');
      }
      document.querySelectorAll('.polreg-mode-btn').forEach(btn => btn.classList.remove('active'));
      const activeBtn = document.getElementById(
        mode === 'smart' ? 'btnPolregModeSmart' :
          mode === 'dots' ? 'btnPolregModeDots' : 'btnPolregModeAllText'
      );
      if (activeBtn) activeBtn.classList.add('active');
    }

    const btnSmart = document.getElementById('btnPolregModeSmart');
    const btnDots = document.getElementById('btnPolregModeDots');
    const btnAllText = document.getElementById('btnPolregModeAllText');

    if (btnSmart) btnSmart.addEventListener('click', () => switchLabelMode('smart'));
    if (btnDots) btnDots.addEventListener('click', () => switchLabelMode('dots'));
    if (btnAllText) btnAllText.addEventListener('click', () => switchLabelMode('alltext'));

    // Layer Switcher Buttons
    const btnRoadmap = document.getElementById('btnPolregLayerRoadmap');
    const btnSat = document.getElementById('btnPolregLayerSatellite');
    const btnCarto = document.getElementById('btnPolregLayerCarto');

    if (btnRoadmap) btnRoadmap.addEventListener('click', () => switchMapLayer('roadmap'));
    if (btnSat) btnSat.addEventListener('click', () => switchMapLayer('satellite'));
    if (btnCarto) btnCarto.addEventListener('click', () => switchMapLayer('carto'));

    // Export CSV
    const btnExport = document.getElementById('btnPolregExportCsv');
    if (btnExport) {
      btnExport.addEventListener('click', exportPolregCsv);
    }

    // Car Table search input
    const carSearch = document.getElementById('cpCarSearchInput');
    if (carSearch) {
      carSearch.addEventListener('input', (e) => {
        currentCarTableSearch = e.target.value.trim();
        const scaledCars = getScaledDistCars(selectedDistrictId);
        if (scaledCars) {
          renderCarDetailTable(scaledCars);
        }
      });
    }

    // Car Table brand filter select
    const brandFilter = document.getElementById('cpBrandFilterSelect');
    if (brandFilter) {
      brandFilter.addEventListener('change', (e) => {
        currentCarTableBrandFilter = e.target.value;
        const scaledCars = getScaledDistCars(selectedDistrictId);
        if (scaledCars) {
          renderCarDetailTable(scaledCars);
        }
      });
    }

    // Toyota Focus Mode Button
    const btnToyota = document.getElementById('btnPolregToyotaMode');
    if (btnToyota) {
      btnToyota.addEventListener('click', toggleToyotaMode);
    }

    // Customer Layer Toggle Button
    const btnCustLayer = document.getElementById('btnPolregToggleCust');
    if (btnCustLayer) {
      btnCustLayer.addEventListener('click', toggleCustomerLayer);
    }

    // Customer Search Input in Inspector
    const custSearch = document.getElementById('piCustSearchInput');
    if (custSearch) {
      custSearch.addEventListener('input', (e) => {
        currentCustomerSearchQuery = e.target.value.trim();
        const targetDistrictId = selectedDistrictId || 'kiaracondong';
        renderDistrictCustomers(targetDistrictId);
      });
    }

    // Live Polreg Sync Button from Google Sheets
    const btnSyncPolreg = document.getElementById('btn-sync-polreg');
    if (btnSyncPolreg) {
      btnSyncPolreg.addEventListener('click', async () => {
        btnSyncPolreg.innerHTML = '<i class="fa-solid fa-arrows-rotate fa-spin" style="color:#0284c7;"></i> Menyinkronkan...';
        btnSyncPolreg.disabled = true;
        try {
          await loadPolregData(true);
          renderAllDistrictsOnMap();
          renderDistrictTable();
          updateSummaryKpis();
          if (selectedDistrictId) {
            const dist = allDistricts.find(d => d.id === selectedDistrictId) || allDistricts[0];
            updateInspectorCard(dist);
            renderDistrictCarAnalytics(dist.id);
            renderDistrictCustomers(dist.id);
          }
          btnSyncPolreg.innerHTML = '<i class="fa-solid fa-check" style="color:#10b981;"></i> Data Tersinkron!';
          setTimeout(() => {
            btnSyncPolreg.innerHTML = '<i class="fa-solid fa-arrows-rotate" style="color:#0284c7;"></i> Sinkronkan Live';
            btnSyncPolreg.disabled = false;
          }, 2000);
        } catch (e) {
          console.error('Error syncing polreg:', e);
          btnSyncPolreg.innerHTML = '<i class="fa-solid fa-triangle-exclamation" style="color:#ef4444;"></i> Gagal';
          setTimeout(() => {
            btnSyncPolreg.innerHTML = '<i class="fa-solid fa-arrows-rotate" style="color:#0284c7;"></i> Sinkronkan Live';
            btnSyncPolreg.disabled = false;
          }, 2000);
        }
      });
    }
  }

  /**
   * Helper: Match District with active Status, Regency, and Search filters
   */
  function isDistrictMatch(d) {
    // 1. Regency filter
    if (!matchesRegency(d)) {
      return false;
    }
    // 2. Status filter
    if (currentFilter === 'evolve') {
      if (!(d.urgencyLevel === 'immediate' || d.urgencyLevel === 'priority' || d.marketShare < 30.0)) {
        return false;
      }
    } else if (currentFilter === 'low') {
      if (d.marketShare >= 30.0) return false;
    } else if (currentFilter === 'mid') {
      if (d.marketShare < 30.0 || d.marketShare >= 35.0) return false;
    } else if (currentFilter === 'high') {
      if (d.marketShare < 35.0) return false;
    } else if (['timur', 'barat', 'selatan', 'utara', 'tengah'].includes(currentFilter)) {
      const zoneName = `Bandung ${capitalize(currentFilter)}`;
      if (d.zone.toLowerCase() !== zoneName.toLowerCase()) return false;
    }
    // 3. Search query filter
    const searchQuery = (document.getElementById('polregSearchInput')?.value || '').toLowerCase().trim();
    if (searchQuery) {
      const matchesSearch =
        d.name.toLowerCase().includes(searchQuery) ||
        (d.regency || '').toLowerCase().includes(searchQuery) ||
        (d.recommendedModel || '').toLowerCase().includes(searchQuery) ||
        (d.competitor || '').toLowerCase().includes(searchQuery) ||
        (d.zone || '').toLowerCase().includes(searchQuery);
      if (!matchesSearch) return false;
    }
    return true;
  }

  /**
   * Dynamic Status Pill Counters
   */
  function updatePillCounters() {
    const scopeDistricts = currentRegencyFilter === 'all'
      ? allDistricts
      : allDistricts.filter(matchesRegency);

    const cAll = scopeDistricts.length;
    const cEvolve = scopeDistricts.filter(d => d.urgencyLevel === 'immediate' || d.urgencyLevel === 'priority' || d.marketShare < 30.0).length;
    const cLow = scopeDistricts.filter(d => d.marketShare < 30.0).length;
    const cMid = scopeDistricts.filter(d => d.marketShare >= 30.0 && d.marketShare < 35.0).length;
    const cHigh = scopeDistricts.filter(d => d.marketShare >= 35.0).length;

    const elAll = document.getElementById('cntPolregAll');
    const elEvolve = document.getElementById('cntPolregEvolve');
    const elLow = document.getElementById('cntPolregLow');
    const elMid = document.getElementById('cntPolregMid');
    const elHigh = document.getElementById('cntPolregHigh');

    if (elAll) elAll.textContent = cAll;
    if (elEvolve) elEvolve.textContent = cEvolve;
    if (elLow) elLow.textContent = cLow;
    if (elMid) elMid.textContent = cMid;
    if (elHigh) elHigh.textContent = cHigh;
  }

  /**
   * Dynamic District Dropdown
   */
  function updateDistrictDropdown() {
    const selectEl = document.getElementById('polregDistrictSelect');
    if (!selectEl) return;

    const regGroups = [
      { id: 'kota_bandung', name: 'Kota Bandung' },
      { id: 'kota_cimahi', name: 'Kota Cimahi' },
      { id: 'kab_bandung', name: 'Kabupaten Bandung' },
      { id: 'kab_bandung_barat', name: 'Kabupaten Bandung Barat' }
    ];

    const matchingDistricts = allDistricts.filter(isDistrictMatch);
    const filterLabel =
      currentFilter === 'low' ? 'Low Share (<30%)' :
        currentFilter === 'mid' ? 'Solid (30-34.9%)' :
          currentFilter === 'high' ? 'Dominan (≥35%)' :
            currentFilter === 'evolve' ? 'Prioritas EVOLVE' : '79 Wilayah';

    let selectHtml = `<option value="">-- Pilih Kecamatan (${matchingDistricts.length} Wilayah ${filterLabel}) --</option>`;

    regGroups.forEach(rg => {
      const dInReg = matchingDistricts.filter(d => d.regencyId === rg.id);
      if (dInReg.length > 0) {
        selectHtml += `<optgroup label="${rg.name} (${dInReg.length} Kecamatan)">`;
        dInReg.forEach(d => {
          selectHtml += `<option value="${d.id}">[${d.marketShare}%] ${escapeHtml(d.name)} (${escapeHtml(d.zone)})</option>`;
        });
        selectHtml += `</optgroup>`;
      }
    });

    selectEl.innerHTML = selectHtml;
    if (selectedDistrictId && matchingDistricts.some(d => d.id === selectedDistrictId)) {
      selectEl.value = selectedDistrictId;
    }
  }

  /**
   * Apply All Filters (Status + Regency + Search) across Map, Cards, Table & Dropdown
   * Menampilkan HANYA status yang dipilih oleh user
   */
  function applyAllFilters() {
    updateSummaryKpis();
    updatePillCounters();
    renderDistrictCards();
    renderDistrictTable();
    updateDistrictDropdown();

    if (!polregMap) return;

    selectedDistrictId = null;
    const targetLayers = [];

    allDistricts.forEach(d => {
      const poly = polygonLayers[d.id];
      const marker = markerLayers[d.id];
      const isMatch = isDistrictMatch(d);

      if (poly) {
        const c = getShareColor(d.marketShare);
        if (isMatch) {
          // Show matching polygon
          poly.setStyle({
            color: c,
            weight: 2,
            fillColor: c,
            fillOpacity: 0.45,
            opacity: 1
          });
          if (poly._path) {
            poly._path.style.display = '';
            poly._path.style.pointerEvents = 'auto';
          }
          targetLayers.push(poly);
        } else {
          // Hide non-matching polygon completely so only selected status appears
          poly.setStyle({
            color: '#cbd5e1',
            weight: 0,
            fillColor: '#ffffff',
            fillOpacity: 0,
            opacity: 0
          });
          if (poly._path) {
            poly._path.style.display = 'none';
            poly._path.style.pointerEvents = 'none';
          }
        }
      }

      if (marker) {
        const el = marker.getElement();
        if (el) {
          el.style.display = isMatch ? 'flex' : 'none';
          el.style.opacity = isMatch ? '1' : '0';
          el.style.pointerEvents = isMatch ? 'auto' : 'none';
        }
      }
    });

    if (targetLayers.length > 0) {
      const group = L.featureGroup(targetLayers);
      polregMap.fitBounds(group.getBounds(), {
        padding: [30, 30],
        maxZoom: 13,
        animate: true,
        duration: 0.5
      });

      // Update inspector to the first matching district
      const firstMatch = allDistricts.find(isDistrictMatch);
      if (firstMatch) {
        updateInspectorCard(firstMatch);
        renderDistrictCarAnalytics(firstMatch.id);
      }
    } else if (currentFilter === 'all' && currentRegencyFilter === 'all') {
      polregMap.setView([-6.9175, 107.6350], 12);
    }
  }

  // Alias applyRegencyFilter to applyAllFilters for backwards compatibility
  const applyRegencyFilter = applyAllFilters;

  /**
   * Export CSV
   */
  function exportPolregCsv() {
    if (allDistricts.length === 0) return;

    let csv = 'ID,Nama Kecamatan,Kabupaten / Kota,Zona Wilayah,Pangsa Pasar Toyota (%),Target Share (%),Total Polreg Pasar (Unit),Volume Toyota (Unit),Customer Tunas KC (Unit),Model Rekomendasi,Kompetitor Dominan,Urgensi Penetrasi\n';
    allDistricts.forEach(d => {
      const custSummary = allCustomersData && allCustomersData.summaryByDistrict && allCustomersData.summaryByDistrict[d.id];
      const custCount = custSummary ? custSummary.customerCount : (allCustomersData && allCustomersData.byDistrict && allCustomersData.byDistrict[d.id] ? allCustomersData.byDistrict[d.id].length : 0);
      csv += `"${d.id}","${d.name}","${d.regency}","${d.zone}",${d.marketShare},${d.targetShare},${d.totalPolregMarket},${d.toyotaVolume},${custCount},"${d.modelBadge || d.recommendedModel}","${d.competitor}","${d.urgency}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Polreg_Bandung_Raya_79_Kecamatan_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  async function syncPolregData() {
    try {
      const res = await fetch('/api/polreg-data?refresh=1&t=' + Date.now(), { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.districts) && json.districts.length > 0) {
          const prevGeo = {};
          (allDistricts || []).forEach(g => {
            if (g.id) prevGeo[g.id] = g;
            if (g.name) prevGeo[g.name.toLowerCase()] = g;
          });
          allDistricts = json.districts.map(d => {
            const g = prevGeo[d.id] || prevGeo[(d.name || '').toLowerCase()];
            return {
              ...d,
              regencyId: getDistRegencyId(d),
              targetShare: d.targetShare ?? d.targetEvolve ?? 35,
              recommendedModel: d.recommendedModel || d.modelRekomendasiTAM || d.modelToyotaTerbanyakNo1 || '-',
              polygon: d.polygon || (g && g.polygon),
              center: d.center || (g && g.center)
            };
          });
          baseDistricts2026 = allDistricts.map(d => ({ ...d }));
          window.PolregData = allDistricts;
        }
        if (json.carsByDistrict) {
          allDistrictsCars = json.carsByDistrict;
          window.PolregCarsData = allDistrictsCars;
        }
        applyPolregYear(currentPolregYear);
        if (json.customers) {
          allCustomersData = json.customers;
          window.PolregCustomersData = allCustomersData;
          const elHdrCount = document.getElementById('polregHeaderCustCount');
          if (elHdrCount && allCustomersData.meta) {
            elHdrCount.textContent = Number(allCustomersData.meta.totalCustomers).toLocaleString('id-ID');
          }
        }
        renderDistrictTable();
        renderDistrictCards();
        updateSummaryKpis();
        if (polregMap) renderAllDistrictsOnMap();
        return json;
      }
    } catch (err) {
      console.warn('Gagal sinkronisasi live /api/polreg-data, fallback ke JSON lokal:', err);
    }
    await loadPolregData();
    renderDistrictTable();
    renderDistrictCards();
    updateSummaryKpis();
    if (polregMap) renderAllDistrictsOnMap();
    return allDistricts;
  }

  // Expose API globally
  window.PolregMap = {
    init: initPolregView,
    sync: syncPolregData,
    selectDistrict: selectDistrict,
    resetView: resetAllPolygonsView,
    switchLayer: switchMapLayer,
    exportCsv: exportPolregCsv,
    setInspectorChartMode: setInspectorChartMode,
    setMainChartMode: setMainChartMode,
    setBattleCardMode: setBattleCardMode,
    changeBattleCardSegment: changeBattleCardSegment,
    renderDistrictCustomers: renderDistrictCustomers,
    renderCustomerMarkers: renderCustomerMarkers,
    filterCustomersByModel: filterCustomersByModel,
    focusCustomerOnMap: focusCustomerOnMap,
    toggleToyotaMode: toggleToyotaMode,
    toggleCustomerLayer: toggleCustomerLayer,
    focusCustomerSection: focusCustomerSection,
    getCustomersData: () => allCustomersData,
    getPolygon: (id) => polygonLayers[id],
    getAllDistricts: () => allDistricts,
    getMap: () => polregMap
  };

  window.setBattleCardMode = setBattleCardMode;
  window.changeBattleCardSegment = changeBattleCardSegment;

  // Auto initialize when DOM is ready or view is active
  function checkAutoInit() {
    loadPolregData().then(() => {
      const viewPolreg = document.getElementById('view-ms-polreg');
      const panePolreg = document.getElementById('pane-polreg');
      if (panePolreg && panePolreg.classList.contains('active') && viewPolreg && viewPolreg.style.display !== 'none') {
        initPolregView();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkAutoInit);
  } else {
    checkAutoInit();
  }

})();
