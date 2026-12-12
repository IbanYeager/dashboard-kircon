(function () {
  'use strict';

  const SHEET_ID = '1KmIWrwwD8CNxwlC_R96web3zcdZPvwCsna6lBM7BOqc';
  const SHEET_GID = '0';
  const SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${SHEET_GID}`;
  const LOCAL_JSON_URL = 'data/forecast_2027.json';
  const STORAGE_FORECAST_KEY = 'forecast_2027_cache_v1';
  const STORAGE_ACTION_KEY = 'forecast_action_plan_v1';

  const DEFAULT_TAKEOVER = [
    {
      year: '2024',
      title: '2024 — Fase Takeover & Stabilisasi',
      kpi: 'RS 754 Unit | Market Share 29.8% | PMA 85%',
      challenge: 'Struktur tim sales belum merata, database prospek belum terpusat, dan rasio konversi SPK ke DO masih fluktuatif.'
    },
    {
      year: '2025',
      title: '2025 — Fase Konsolidasi & Ekspansi FOA',
      kpi: 'RS 824 Unit | Market Share 32.1% | FOA 556 Unit',
      challenge: 'Penetrasi 8 kecamatan fokus FOA perlu diperkuat, retensi customer leasing & repeat order masih di bawah potensi maksimal.'
    },
    {
      year: '2026',
      title: '2026 — Current Activity & Akselerasi',
      kpi: 'RS YTD 868 Unit | PMA 797 Unit | FOA 601 Unit',
      challenge: 'Menjaga konsistensi aktivitas funneling 5-harian (SPM), optimalisasi leads digital, serta persiapan target GAS POL 2027 (918 RS).'
    }
  ];

  const DEFAULT_PILLARS = [
    {
      code: '01',
      title: 'Lead Generation & Digital Funnel',
      desc: 'Optimalisasi M-Toyota, TikTok/IG Live, Google Review, dan database 7.400+ nasabah untuk suplai prospek harian.'
    },
    {
      code: '02',
      title: 'Activity Discipline (SPM 5-Harian)',
      desc: 'Kontrol ketat rasio Leads → Prospect → Hot Prospect → SPK Firm → RS per siklus 5 hari untuk setiap tim SPV.'
    },
    {
      code: '03',
      title: 'Area Mastery (PMA & 8 Kec. FOA)',
      desc: 'Dominasi kecamatan fokus FOA Kota Bandung dan penetrasi segmen komersial/fleet bersama leasing partner.'
    },
    {
      code: '04',
      title: 'People, Productivity & Retention',
      desc: 'Coaching mingguan wiraniaga under-perform, cross-selling asuransi/TMO, dan sinkronisasi after-sales ke sales.'
    }
  ];

  const DEFAULT_ACTION_PLANS = [
    {
      id: 'ap-1',
      aspek: 'Sales & Market',
      aktivitas: 'Ekspansi 8 Kecamatan Fokus FOA & Canvassing Segmen Commercial/Fleet',
      kpi: 'FOA ≥ 579 Unit (70% PMA) & Commercial Share ≥ 25%',
      timeline: 'Q1–Q4 2027',
      pic: 'Kacab & All SPV',
      status: 'On Track'
    },
    {
      id: 'ap-2',
      aspek: 'Digital & Leads',
      aktivitas: 'Scale-up Konten TikTok/IG Live & Follow-up Database 7.400+ Nasabah',
      kpi: 'Min. 250 Digital Leads/Bln & CR Prospect ≥ 40%',
      timeline: 'Jan–Des 2027',
      pic: 'Digital Team & Sales Admin',
      status: 'In Progress'
    },
    {
      id: 'ap-3',
      aspek: 'People & SPM',
      aktivitas: 'Review Mingguan SPM 5-Harian & Coaching Wiraniaga Under-Target',
      kpi: '100% Tim Memenuhi Minimum Aktivitas & Produktivitas ≥ 3 Unit/Sales',
      timeline: 'Mingguan (2026–2027)',
      pic: 'SPV Ryan, Alvin, Riva',
      status: 'On Track'
    },
    {
      id: 'ap-4',
      aspek: 'Finance & Insurance',
      aktivitas: 'Kolaborasi Paket Kredit Leasing & Bundling Collaborated Insurance Share',
      kpi: 'Credit Share ≥ 78% & Insurance Penetration ≥ 85%',
      timeline: 'Q1–Q2 2027',
      pic: 'F&I Coordinator',
      status: 'Planned'
    },
    {
      id: 'ap-5',
      aspek: 'CR & After Sales',
      aktivitas: 'Program Retensi Service ke Sales (Trade-in & Repeat Order) + Google Review 5★',
      kpi: 'NPS ≥ 95% & Rating Google ≥ 4.9★',
      timeline: 'Berkelanjutan',
      pic: 'CR & Service Advisor',
      status: 'On Track'
    }
  ];

  const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
  const COMMERCIAL_KEYWORDS = ['hilux', 'hiace', 'dyna', 'travo', 'rangga', 'pickup', 'pick up', 'truck', 'bus', 'commercial'];

  let forecastData = null;
  let actionState = {
    takeover: DEFAULT_TAKEOVER.map((x) => ({ ...x })),
    pillars: DEFAULT_PILLARS.map((x) => ({ ...x })),
    plans: DEFAULT_ACTION_PLANS.map((x) => ({ ...x }))
  };

  let monthlyChart = null;
  let segmentChart = null;
  let activeCategory = 'ALL';
  let searchQuery = '';
  let editingPlanId = null;
  let initialized = false;

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function classifyCategory(segment, model) {
    const text = `${segment || ''} ${model || ''}`.toLowerCase();
    return COMMERCIAL_KEYWORDS.some((kw) => text.includes(kw)) ? 'Commercial' : 'Passenger';
  }

  function parseCsvLine(line) {
    const res = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        res.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    res.push(cur.trim());
    return res;
  }

  function toInt(val) {
    if (val == null || val === '') return 0;
    const cleaned = String(val).replace(/[^0-9.-]/g, '');
    const num = parseFloat(cleaned);
    return Number.isFinite(num) ? Math.round(num) : 0;
  }

  function parseGasPolCsv(csvText) {
    const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const rows = lines.map(parseCsvLine);

    let headerIdx = -1;
    for (let i = 0; i < rows.length; i++) {
      const joined = rows[i].join('|').toLowerCase();
      if (joined.includes('jan') && joined.includes('feb') && joined.includes('des')) {
        headerIdx = i;
        break;
      }
    }
    if (headerIdx === -1) {
      throw new Error('Header bulan Jan–Des tidak ditemukan di spreadsheet GAS POL 2027.');
    }

    const headerRow = rows[headerIdx];
    const monthCols = [];
    MONTH_LABELS.forEach((mLabel, idx) => {
      const alt = idx === 7 ? 'aug' : idx === 4 ? 'may' : idx === 11 ? 'dec' : mLabel.toLowerCase();
      const found = headerRow.findIndex((c) => {
        const cl = c.toLowerCase();
        return cl.startsWith(mLabel.toLowerCase()) || cl.startsWith(alt);
      });
      if (found !== -1) monthCols.push(found);
    });

    if (monthCols.length < 12) {
      throw new Error('Kolom 12 bulan tidak lengkap pada sheet.');
    }

    const segCol = headerRow.findIndex((c) => c.toLowerCase().includes('segment') || c.toLowerCase().includes('segmen'));
    const modCol = headerRow.findIndex((c) => c.toLowerCase().includes('model') || c.toLowerCase().includes('type'));
    const sIdx = segCol >= 0 ? segCol : 0;
    const mIdx = modCol >= 0 ? modCol : 1;

    const models = [];
    let currentSegment = '';
    let totalRS = 0;
    let totalPMA = 0;
    let totalFOA = 0;

    for (let i = headerIdx + 1; i < rows.length; i++) {
      const r = rows[i];
      const segVal = (r[sIdx] || '').trim();
      const modVal = (r[mIdx] || '').trim();
      const rowJoined = r.join(' ').toLowerCase();

      if (rowJoined.includes('total rs') || rowJoined.includes('grand total')) {
        const sumVal = monthCols.reduce((acc, col) => acc + toInt(r[col]), 0);
        if (sumVal > 0) totalRS = sumVal;
        continue;
      }
      if (rowJoined.includes('pma')) {
        const sumVal = monthCols.reduce((acc, col) => acc + toInt(r[col]), 0);
        if (sumVal > 0) totalPMA = sumVal;
        continue;
      }
      if (rowJoined.includes('foa')) {
        const sumVal = monthCols.reduce((acc, col) => acc + toInt(r[col]), 0);
        if (sumVal > 0) totalFOA = sumVal;
        continue;
      }

      if (segVal && !segVal.toLowerCase().startsWith('total')) {
        currentSegment = segVal;
      }
      if (!modVal || modVal.toLowerCase().startsWith('total') || modVal.toLowerCase().includes('subtotal')) {
        continue;
      }

      const months = monthCols.map((col) => toInt(r[col]));
      const total = months.reduce((a, b) => a + b, 0);
      if (total <= 0) continue;

      models.push({
        segment: currentSegment || 'Lainnya',
        model: modVal,
        category: classifyCategory(currentSegment, modVal),
        months,
        total
      });
    }

    const computedRS = models.reduce((acc, m) => acc + m.total, 0);
    if (!totalRS) totalRS = computedRS;
    if (!totalPMA) totalPMA = Math.round(totalRS * 0.9);
    if (!totalFOA) totalFOA = Math.round(totalPMA * 0.7);

    return {
      meta: {
        title: 'GAS POL 2027 — Forecast & Target Cabang Kiara Condong',
        sheet_id: SHEET_ID,
        gid: SHEET_GID,
        updated_at: new Date().toISOString()
      },
      targets: { rs: totalRS, pma: totalPMA, foa: totalFOA },
      months: MONTH_LABELS.slice(),
      models
    };
  }

  function loadLocalActionState() {
    try {
      const raw = localStorage.getItem(STORAGE_ACTION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.plans)) {
          actionState = {
            takeover: Array.isArray(parsed.takeover) && parsed.takeover.length ? parsed.takeover : DEFAULT_TAKEOVER.map((x) => ({ ...x })),
            pillars: Array.isArray(parsed.pillars) && parsed.pillars.length ? parsed.pillars : DEFAULT_PILLARS.map((x) => ({ ...x })),
            plans: parsed.plans
          };
        }
      }
    } catch (_) {}
  }

  async function fetchServerActionState() {
    try {
      const resp = await fetch('/api/market-issues');
      if (!resp.ok) return;
      const json = await resp.json();
      const serverPlan = json && json.data && json.data.__action_plan__;
      if (serverPlan && typeof serverPlan === 'object') {
        if (Array.isArray(serverPlan.takeover) && serverPlan.takeover.length) {
          actionState.takeover = serverPlan.takeover;
        }
        if (Array.isArray(serverPlan.pillars) && serverPlan.pillars.length) {
          actionState.pillars = serverPlan.pillars;
        }
        if (Array.isArray(serverPlan.plans)) {
          actionState.plans = serverPlan.plans;
        }
        try {
          localStorage.setItem(STORAGE_ACTION_KEY, JSON.stringify(actionState));
        } catch (_) {}
        renderTakeoverAndPillars();
        renderActionPlanTable();
      }
    } catch (_) {}
  }

  async function persistActionState() {
    try {
      localStorage.setItem(STORAGE_ACTION_KEY, JSON.stringify(actionState));
    } catch (_) {}
    try {
      await fetch('/api/market-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'action_plan_save',
          actionPlan: actionState
        })
      });
    } catch (_) {}
  }

  async function loadForecastData(forceRemote) {
    const statusEl = document.getElementById('fa-sync-status');
    if (forceRemote) {
      if (statusEl) statusEl.textContent = 'Menyinkronkan dari Google Sheets GAS POL 2027...';
      try {
        const resp = await fetch(SHEET_CSV_URL, { cache: 'no-store' });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const text = await resp.text();
        forecastData = parseGasPolCsv(text);
        try {
          localStorage.setItem(STORAGE_FORECAST_KEY, JSON.stringify(forecastData));
        } catch (_) {}
        if (statusEl) {
          statusEl.textContent = `Tersinkronisasi Live (${forecastData.models.length} model • ${new Date().toLocaleTimeString('id-ID')})`;
        }
        renderForecastSection();
        return;
      } catch (err) {
        if (statusEl) statusEl.textContent = `Gagal sync live (${err.message}), memakai data lokal.`;
      }
    }

    try {
      const cached = localStorage.getItem(STORAGE_FORECAST_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && Array.isArray(parsed.models) && parsed.models.length) {
          forecastData = parsed;
          if (statusEl) statusEl.textContent = `Data Cache (${parsed.models.length} model)`;
          renderForecastSection();
          return;
        }
      }
    } catch (_) {}

    try {
      const resp = await fetch(LOCAL_JSON_URL);
      if (resp.ok) {
        forecastData = await resp.json();
        if (statusEl) statusEl.textContent = `Data Master JSON (${forecastData.models.length} model)`;
        renderForecastSection();
      }
    } catch (_) {}
  }

  function buildShellHtml() {
    return `
      <div class="space-y-6">
        <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">GAS POL 2027</span>
              <span id="fa-sync-status" class="text-xs text-slate-500">Memuat data forecast...</span>
            </div>
            <h2 class="text-xl font-bold text-slate-800 mt-1">Forecast Market 2027, Ringkasan Takeover &amp; Action Plan</h2>
            <p class="text-sm text-slate-500">Proyeksi target penjualan 12 bulan (Jan–Des 2027), progress evaluasi 2024–2026, serta rencana aksi cabang.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <a href="https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit?gid=${SHEET_GID}#gid=${SHEET_GID}" target="_blank" rel="noopener noreferrer"
              class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition">
              Buka Sheet GAS POL 2027
            </a>
            <button type="button" id="fa-btn-sync-sheet"
              class="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-sm">
              Sinkronkan GAS POL 2027
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="fa-kpi-grid"></div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div class="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <div class="flex items-center justify-between mb-3">
              <div>
                <h3 class="text-sm font-bold text-slate-800">Tren Forecast Bulanan 2027 (Jan–Des)</h3>
                <p class="text-xs text-slate-500" id="fa-quarter-summary">Q1–Q4 Summary</p>
              </div>
            </div>
            <div class="h-64">
              <canvas id="chart-forecast-monthly"></canvas>
            </div>
          </div>
          <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <h3 class="text-sm font-bold text-slate-800 mb-1">Komposisi Passenger vs Commercial</h3>
            <p class="text-xs text-slate-500 mb-3">Distribusi target unit 2027</p>
            <div class="h-64">
              <canvas id="chart-forecast-segment"></canvas>
            </div>
          </div>
        </div>

        <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
            <div>
              <h3 class="text-base font-bold text-slate-800">Rincian Forecast per Segmen &amp; Model (2027)</h3>
              <p class="text-xs text-slate-500">Data bulanan Jan–Des 2027 hasil sinkronisasi sheet GAS POL 2027</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50" id="fa-cat-filters">
                <button type="button" data-cat="ALL" class="fa-cat-btn px-3 py-1 text-xs font-semibold rounded-md bg-slate-800 text-white">Semua</button>
                <button type="button" data-cat="Passenger" class="fa-cat-btn px-3 py-1 text-xs font-semibold rounded-md text-slate-600 hover:text-slate-900">Passenger</button>
                <button type="button" data-cat="Commercial" class="fa-cat-btn px-3 py-1 text-xs font-semibold rounded-md text-slate-600 hover:text-slate-900">Commercial</button>
              </div>
              <input type="text" id="fa-model-search" placeholder="Cari segmen / model..."
                class="px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left border-collapse">
              <thead>
                <tr class="bg-slate-900 text-white">
                  <th class="py-2.5 px-3 rounded-tl-lg">Segmen</th>
                  <th class="py-2.5 px-3">Model</th>
                  <th class="py-2.5 px-2">Kat.</th>
                  ${MONTH_LABELS.map((m) => `<th class="py-2.5 px-2 text-right">${m}</th>`).join('')}
                  <th class="py-2.5 px-3 text-right rounded-tr-lg">Total</th>
                </tr>
              </thead>
              <tbody id="fa-forecast-tbody" class="divide-y divide-slate-200"></tbody>
            </table>
          </div>
        </div>

        <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-5">
          <div>
            <h3 class="text-base font-bold text-slate-800">Ringkasan Takeover &amp; Progress (2024–2026)</h3>
            <p class="text-xs text-slate-500">Klik tombol Edit pada kartu untuk memperbarui KPI atau tantangan cabang.</p>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4" id="fa-takeover-grid"></div>

          <div class="pt-2 border-t border-slate-200">
            <h4 class="text-sm font-bold text-slate-800 mb-3">Sales Force System — 4 Pilar Penggerak</h4>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" id="fa-pillars-grid"></div>
          </div>
        </div>

        <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h3 class="text-base font-bold text-slate-800">Branch Action Plan (2026 / 2027)</h3>
              <p class="text-xs text-slate-500">Kelola rencana aksi cabang (Tambah, Edit, Hapus) — tersimpan otomatis ke database &amp; browser.</p>
            </div>
            <button type="button" id="fa-btn-add-plan"
              class="px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition shadow-sm">
              + Tambah Action Plan
            </button>
          </div>

          <div id="fa-plan-form-wrap" class="hidden mb-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <h4 id="fa-plan-form-title" class="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">Tambah Action Plan</h4>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Aspek</label>
                <input type="text" id="fa-input-aspek" placeholder="Misal: Sales & Market" class="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
              </div>
              <div class="md:col-span-2">
                <label class="block text-xs font-semibold text-slate-600 mb-1">Aktivitas / Program</label>
                <input type="text" id="fa-input-aktivitas" placeholder="Deskripsi aktivitas strategis..." class="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">KPI / Target</label>
                <input type="text" id="fa-input-kpi" placeholder="Misal: FOA >= 579 Unit" class="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Timeline</label>
                <input type="text" id="fa-input-timeline" placeholder="Misal: Q1–Q4 2027" class="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-xs font-semibold text-slate-600 mb-1">PIC</label>
                  <input type="text" id="fa-input-pic" placeholder="PIC" class="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-600 mb-1">Status</label>
                  <select id="fa-input-status" class="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                    <option value="Planned">Planned</option>
                    <option value="In Progress">In Progress</option>
                    <option value="On Track">On Track</option>
                    <option value="At Risk">At Risk</option>
                    <option value="Done">Done</option>
                  </select>
                </div>
              </div>
            </div>
            <div class="flex items-center justify-end gap-2 mt-3">
              <button type="button" id="fa-btn-cancel-plan" class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100">Batal</button>
              <button type="button" id="fa-btn-save-plan" class="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Simpan</button>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left border-collapse">
              <thead>
                <tr class="bg-slate-900 text-white">
                  <th class="py-2.5 px-3 rounded-tl-lg">No</th>
                  <th class="py-2.5 px-3">Aspek</th>
                  <th class="py-2.5 px-3">Aktivitas</th>
                  <th class="py-2.5 px-3">KPI / Target</th>
                  <th class="py-2.5 px-3">Timeline</th>
                  <th class="py-2.5 px-3">PIC</th>
                  <th class="py-2.5 px-3">Status</th>
                  <th class="py-2.5 px-3 text-right rounded-tr-lg">Aksi</th>
                </tr>
              </thead>
              <tbody id="fa-plan-tbody" class="divide-y divide-slate-200"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderForecastSection() {
    if (!forecastData) return;
    const models = Array.isArray(forecastData.models) ? forecastData.models : [];
    const targets = forecastData.targets || { rs: 918, pma: 826, foa: 579 };

    let passengerTotal = 0;
    let commercialTotal = 0;
    const monthlyTotals = new Array(12).fill(0);

    models.forEach((m) => {
      if (m.category === 'Commercial') commercialTotal += m.total;
      else passengerTotal += m.total;
      (m.months || []).forEach((val, idx) => {
        if (idx < 12) monthlyTotals[idx] += Number(val) || 0;
      });
    });

    const pmaPct = targets.rs ? ((targets.pma / targets.rs) * 100).toFixed(0) : '90';
    const foaPct = targets.pma ? ((targets.foa / targets.pma) * 100).toFixed(0) : '70';
    const passPct = targets.rs ? ((passengerTotal / targets.rs) * 100).toFixed(1) : '0';
    const commPct = targets.rs ? ((commercialTotal / targets.rs) * 100).toFixed(1) : '0';

    const kpiGrid = document.getElementById('fa-kpi-grid');
    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <div class="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p class="text-xs font-semibold text-slate-500 uppercase">Target RS 2027</p>
          <p class="text-2xl font-extrabold text-slate-900 mt-1">${targets.rs.toLocaleString('id-ID')} Unit</p>
          <p class="text-xs text-slate-500 mt-1">${models.length} Model Aktif (Jan–Des)</p>
        </div>
        <div class="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <p class="text-xs font-semibold text-blue-700 uppercase">Target PMA (2027)</p>
          <p class="text-2xl font-extrabold text-blue-900 mt-1">${targets.pma.toLocaleString('id-ID')} Unit</p>
          <p class="text-xs text-blue-700 mt-1">Porsi ${pmaPct}% dari Target RS</p>
        </div>
        <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
          <p class="text-xs font-semibold text-emerald-700 uppercase">Target FOA (2027)</p>
          <p class="text-2xl font-extrabold text-emerald-900 mt-1">${targets.foa.toLocaleString('id-ID')} Unit</p>
          <p class="text-xs text-emerald-700 mt-1">Porsi ${foaPct}% dari Target PMA</p>
        </div>
        <div class="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p class="text-xs font-semibold text-amber-700 uppercase">Passenger vs Commercial</p>
          <p class="text-lg font-extrabold text-amber-900 mt-1">${passengerTotal} / ${commercialTotal}</p>
          <p class="text-xs text-amber-700 mt-1">Pass ${passPct}% • Comm ${commPct}%</p>
        </div>
      `;
    }

    const q1 = monthlyTotals[0] + monthlyTotals[1] + monthlyTotals[2];
    const q2 = monthlyTotals[3] + monthlyTotals[4] + monthlyTotals[5];
    const q3 = monthlyTotals[6] + monthlyTotals[7] + monthlyTotals[8];
    const q4 = monthlyTotals[9] + monthlyTotals[10] + monthlyTotals[11];
    const qSummaryEl = document.getElementById('fa-quarter-summary');
    if (qSummaryEl) {
      qSummaryEl.textContent = `Q1: ${q1} Unit • Q2: ${q2} Unit • Q3: ${q3} Unit • Q4: ${q4} Unit`;
    }

    if (typeof Chart !== 'undefined') {
      const mCanvas = document.getElementById('chart-forecast-monthly');
      if (mCanvas) {
        if (monthlyChart) monthlyChart.destroy();
        monthlyChart = new Chart(mCanvas, {
          type: 'bar',
          data: {
            labels: MONTH_LABELS,
            datasets: [
              {
                label: 'Forecast RS 2027 (Unit)',
                data: monthlyTotals,
                backgroundColor: '#4f46e5',
                borderRadius: 6
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              y: { beginAtZero: true, grid: { color: '#f1f5f9' } },
              x: { grid: { display: false } }
            }
          }
        });
      }

      const sCanvas = document.getElementById('chart-forecast-segment');
      if (sCanvas) {
        if (segmentChart) segmentChart.destroy();
        segmentChart = new Chart(sCanvas, {
          type: 'doughnut',
          data: {
            labels: ['Passenger', 'Commercial'],
            datasets: [
              {
                data: [passengerTotal, commercialTotal],
                backgroundColor: ['#2563eb', '#f59e0b'],
                borderWidth: 2,
                borderColor: '#ffffff'
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom' } }
          }
        });
      }
    }

    renderForecastTable();
  }

  function renderForecastTable() {
    const tbody = document.getElementById('fa-forecast-tbody');
    if (!tbody || !forecastData) return;

    const q = searchQuery.trim().toLowerCase();
    const filtered = (forecastData.models || []).filter((m) => {
      if (activeCategory !== 'ALL' && m.category !== activeCategory) return false;
      if (q && !`${m.segment} ${m.model}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="16" class="py-6 text-center text-slate-400">Tidak ada model yang sesuai filter.</td></tr>`;
      return;
    }

    const colTotals = new Array(12).fill(0);
    let grandTotal = 0;

    const rowsHtml = filtered.map((m) => {
      grandTotal += m.total;
      const cells = (m.months || []).map((v, idx) => {
        if (idx < 12) colTotals[idx] += Number(v) || 0;
        return `<td class="py-2 px-2 text-right tabular-nums text-slate-700">${v || 0}</td>`;
      }).join('');
      const badgeCls = m.category === 'Commercial'
        ? 'bg-amber-100 text-amber-800 border-amber-200'
        : 'bg-blue-100 text-blue-800 border-blue-200';
      return `
        <tr class="hover:bg-slate-50">
          <td class="py-2 px-3 font-medium text-slate-700">${escapeHtml(m.segment)}</td>
          <td class="py-2 px-3 font-semibold text-slate-900">${escapeHtml(m.model)}</td>
          <td class="py-2 px-2"><span class="px-2 py-0.5 text-[10px] font-semibold rounded-full border ${badgeCls}">${escapeHtml(m.category)}</span></td>
          ${cells}
          <td class="py-2 px-3 text-right font-bold text-slate-900 tabular-nums">${m.total}</td>
        </tr>
      `;
    }).join('');

    const totalRow = `
      <tr class="bg-slate-100 font-bold text-slate-900">
        <td colspan="3" class="py-2.5 px-3">TOTAL (${filtered.length} Model)</td>
        ${colTotals.map((t) => `<td class="py-2.5 px-2 text-right tabular-nums">${t}</td>`).join('')}
        <td class="py-2.5 px-3 text-right tabular-nums">${grandTotal}</td>
      </tr>
    `;

    tbody.innerHTML = rowsHtml + totalRow;
  }

  function renderTakeoverAndPillars() {
    const tGrid = document.getElementById('fa-takeover-grid');
    if (tGrid) {
      tGrid.innerHTML = actionState.takeover.map((item, idx) => `
        <div class="border border-slate-200 rounded-xl p-4 bg-slate-50 flex flex-col justify-between gap-2">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="px-2 py-0.5 text-xs font-bold rounded bg-slate-800 text-white">${escapeHtml(item.year)}</span>
              <button type="button" data-edit-takeover="${idx}" class="text-xs font-semibold text-indigo-600 hover:underline">Edit</button>
            </div>
            <h4 class="text-sm font-bold text-slate-800">${escapeHtml(item.title)}</h4>
            <p class="text-xs font-semibold text-emerald-700 mt-1">${escapeHtml(item.kpi)}</p>
            <p class="text-xs text-slate-600 mt-2 leading-relaxed">${escapeHtml(item.challenge)}</p>
          </div>
        </div>
      `).join('');

      tGrid.querySelectorAll('[data-edit-takeover]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-edit-takeover'));
          const cur = actionState.takeover[idx];
          if (!cur) return;
          const newKpi = window.prompt(`Edit KPI ${cur.year}:`, cur.kpi);
          if (newKpi === null) return;
          const newChallenge = window.prompt(`Edit Tantangan / Progress ${cur.year}:`, cur.challenge);
          if (newChallenge === null) return;
          cur.kpi = newKpi.trim() || cur.kpi;
          cur.challenge = newChallenge.trim() || cur.challenge;
          persistActionState();
          renderTakeoverAndPillars();
        });
      });
    }

    const pGrid = document.getElementById('fa-pillars-grid');
    if (pGrid) {
      pGrid.innerHTML = actionState.pillars.map((p) => `
        <div class="border border-slate-200 rounded-xl p-3.5 bg-white">
          <div class="text-xs font-extrabold text-indigo-600 mb-1">PILAR ${escapeHtml(p.code)}</div>
          <div class="text-xs font-bold text-slate-800 mb-1">${escapeHtml(p.title)}</div>
          <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(p.desc)}</p>
        </div>
      `).join('');
    }
  }

  function statusBadge(status) {
    const s = (status || '').toLowerCase();
    if (s === 'on track' || s === 'done') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (s === 'in progress') return 'bg-blue-100 text-blue-800 border-blue-200';
    if (s === 'at risk') return 'bg-rose-100 text-rose-800 border-rose-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  }

  function renderActionPlanTable() {
    const tbody = document.getElementById('fa-plan-tbody');
    if (!tbody) return;
    if (!actionState.plans.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="py-6 text-center text-slate-400">Belum ada action plan. Klik "+ Tambah Action Plan" untuk menambahkan.</td></tr>`;
      return;
    }

    tbody.innerHTML = actionState.plans.map((p, idx) => `
      <tr class="hover:bg-slate-50">
        <td class="py-2.5 px-3 text-slate-500">${idx + 1}</td>
        <td class="py-2.5 px-3 font-semibold text-slate-800">${escapeHtml(p.aspek)}</td>
        <td class="py-2.5 px-3 text-slate-700">${escapeHtml(p.aktivitas)}</td>
        <td class="py-2.5 px-3 text-slate-700 font-medium">${escapeHtml(p.kpi)}</td>
        <td class="py-2.5 px-3 text-slate-600 whitespace-nowrap">${escapeHtml(p.timeline)}</td>
        <td class="py-2.5 px-3 text-slate-600">${escapeHtml(p.pic)}</td>
        <td class="py-2.5 px-3"><span class="px-2 py-0.5 text-[11px] font-semibold rounded-full border ${statusBadge(p.status)}">${escapeHtml(p.status)}</span></td>
        <td class="py-2.5 px-3 text-right whitespace-nowrap space-x-2">
          <button type="button" data-edit-plan="${escapeHtml(p.id)}" class="text-xs font-semibold text-indigo-600 hover:underline">Edit</button>
          <button type="button" data-del-plan="${escapeHtml(p.id)}" class="text-xs font-semibold text-rose-600 hover:underline">Hapus</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-edit-plan]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-edit-plan');
        const item = actionState.plans.find((x) => x.id === id);
        if (!item) return;
        editingPlanId = id;
        document.getElementById('fa-plan-form-title').textContent = 'Edit Action Plan';
        document.getElementById('fa-input-aspek').value = item.aspek || '';
        document.getElementById('fa-input-aktivitas').value = item.aktivitas || '';
        document.getElementById('fa-input-kpi').value = item.kpi || '';
        document.getElementById('fa-input-timeline').value = item.timeline || '';
        document.getElementById('fa-input-pic').value = item.pic || '';
        document.getElementById('fa-input-status').value = item.status || 'Planned';
        document.getElementById('fa-plan-form-wrap').classList.remove('hidden');
      });
    });

    tbody.querySelectorAll('[data-del-plan]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-del-plan');
        actionState.plans = actionState.plans.filter((x) => x.id !== id);
        persistActionState();
        renderActionPlanTable();
      });
    });
  }

  function bindEvents() {
    const syncBtn = document.getElementById('fa-btn-sync-sheet');
    if (syncBtn) {
      syncBtn.addEventListener('click', () => loadForecastData(true));
    }

    document.querySelectorAll('.fa-cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-cat') || 'ALL';
        document.querySelectorAll('.fa-cat-btn').forEach((b) => {
          b.className = b === btn
            ? 'fa-cat-btn px-3 py-1 text-xs font-semibold rounded-md bg-slate-800 text-white'
            : 'fa-cat-btn px-3 py-1 text-xs font-semibold rounded-md text-slate-600 hover:text-slate-900';
        });
        renderForecastTable();
      });
    });

    const searchInput = document.getElementById('fa-model-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value || '';
        renderForecastTable();
      });
    }

    const addBtn = document.getElementById('fa-btn-add-plan');
    const cancelBtn = document.getElementById('fa-btn-cancel-plan');
    const saveBtn = document.getElementById('fa-btn-save-plan');
    const formWrap = document.getElementById('fa-plan-form-wrap');

    if (addBtn) {
      addBtn.addEventListener('click', () => {
        editingPlanId = null;
        document.getElementById('fa-plan-form-title').textContent = 'Tambah Action Plan Baru';
        document.getElementById('fa-input-aspek').value = '';
        document.getElementById('fa-input-aktivitas').value = '';
        document.getElementById('fa-input-kpi').value = '';
        document.getElementById('fa-input-timeline').value = '';
        document.getElementById('fa-input-pic').value = '';
        document.getElementById('fa-input-status').value = 'Planned';
        formWrap.classList.remove('hidden');
      });
    }

    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        editingPlanId = null;
        formWrap.classList.add('hidden');
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const aspek = document.getElementById('fa-input-aspek').value.trim();
        const aktivitas = document.getElementById('fa-input-aktivitas').value.trim();
        const kpi = document.getElementById('fa-input-kpi').value.trim();
        const timeline = document.getElementById('fa-input-timeline').value.trim();
        const pic = document.getElementById('fa-input-pic').value.trim();
        const status = document.getElementById('fa-input-status').value;

        if (!aspek || !aktivitas) {
          window.alert('Aspek dan Aktivitas wajib diisi.');
          return;
        }

        if (editingPlanId) {
          const item = actionState.plans.find((x) => x.id === editingPlanId);
          if (item) {
            item.aspek = aspek;
            item.aktivitas = aktivitas;
            item.kpi = kpi || '-';
            item.timeline = timeline || '-';
            item.pic = pic || '-';
            item.status = status;
          }
        } else {
          actionState.plans.push({
            id: `ap-${Date.now()}`,
            aspek,
            aktivitas,
            kpi: kpi || '-',
            timeline: timeline || '-',
            pic: pic || '-',
            status
          });
        }

        editingPlanId = null;
        formWrap.classList.add('hidden');
        persistActionState();
        renderActionPlanTable();
      });
    }
  }

  function initForecastAction() {
    const container = document.getElementById('pane-forecast-action');
    if (!container || initialized) return;
    initialized = true;

    loadLocalActionState();
    container.innerHTML = buildShellHtml();
    bindEvents();
    renderTakeoverAndPillars();
    renderActionPlanTable();
    loadForecastData(false);
    fetchServerActionState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initForecastAction);
  } else {
    initForecastAction();
  }
})();
