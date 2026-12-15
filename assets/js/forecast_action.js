(function () {
  'use strict';

  const SHEET_ID = '1KmIWrwwD8CNxwlC_R96web3zcdZPvwCsna6lBM7BOqc';
  const SHEET_GID = '0';
  const SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${SHEET_GID}`;
  const LOCAL_JSON_URL = '/data/forecast_2027.json';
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
  const QUARTER_MAP = {
    Q1: { label: 'Q1 2027 (Next Quarter)', months: [0, 1, 2], names: ['Jan', 'Feb', 'Mar'] },
    Q2: { label: 'Q2 2027', months: [3, 4, 5], names: ['Apr', 'Mei', 'Jun'] },
    Q3: { label: 'Q3 2027', months: [6, 7, 8], names: ['Jul', 'Agt', 'Sep'] },
    Q4: { label: 'Q4 2027', months: [9, 10, 11], names: ['Okt', 'Nov', 'Des'] }
  };
  const DEFAULT_QUARTER_STRATEGIES = {
    Q1: {
      product: 'Akselerasi volume LCGC (Calya/Agya), Avanza/Veloz, dan Rush serta penyiapan stok awal tahun untuk segmen komersial Hilux/Hiace.',
      area: 'Dominasi 8 Kecamatan Fokus FOA Kota Bandung melalui canvassing rutin dan pameran mall/public display di awal kuartal.',
      promo: 'Paket DP ringan awal tahun bersama leasing rekanan (TAF/ACC) + bundling Collaborated Insurance Share >= 35%.'
    },
    Q2: {
      product: 'Optimalisasi momentum Lebaran & pasca-Lebaran pada segmen MPV (Innova Zenix, Avanza, Veloz) serta unit fleet.',
      area: 'Follow-up database prospek tertunda Q1 dan aktivasi program Trade-In pelanggan servis bengkel.',
      promo: 'Program spesial mudik/Lebaran, cashback trade-in OLX, dan percepatan approval kredit H+1.'
    },
    Q3: {
      product: 'Dorong penetrasi Hybrid (Zenix HEV, Yaris Cross HEV) dan segmen Commercial (Hilux Rangga, Hiace Commuter/Premio).',
      area: 'Ekspansi korporasi/B2B di Kabupaten Bandung & Cimahi untuk pengadaan armada operasional.',
      promo: 'Skema fleet financing khusus perusahaan & event test drive komunitas/keluarga.'
    },
    Q4: {
      product: 'Maksimalkan closing SPK akhir tahun untuk seluruh lini Passenger & Commercial demi mengamankan target 918 RS.',
      area: 'Penyisiran hot prospect di seluruh 30 kecamatan PMA dan percepatan DO sebelum tutup buku.',
      promo: 'Promo tutup tahun (Year-End Sale), paket servis TMO gratis, dan pengamanan alokasi unit fast-moving.'
    }
  };

  const DEFAULT_STAR_SUMMARY = {
    situation: 'Pasca takeover cabang, pencapaian Ratio Sales in FOA 2025 masih 53% (vs target 55%), namun di YTM 2026 meningkat signifikan menjadi 71% (vs target 64%) dengan RS 868 unit YTD.',
    task: 'Menjaga konsistensi penguasaan 8 kecamatan fokus FOA, mengakselerasi target GAS POL 2027 (918 RS), serta mempertahankan NPS 100% dan T-Care retention.',
    action: 'Penerapan 4 pilar Sales Force System, kontrol ketat SPM 5-harian, kolaborasi leasing & Collaborated Insurance Share (33.5%), serta PDCA mingguan bersama Kepala Bengkel.',
    result: 'Mayoritas KPI Priority Sales & Aftersales berstatus Capai Target (O), Collaborated Insurance Share +13.5% di atas target, dan Google Review mencapai 4.9★ (894 ulasan).'
  };

  const DEFAULT_PDCA_LOGS = [
    {
      id: 'pdca-1',
      date: '2026-12-12',
      dept: 'Sales',
      finding: 'Konversi prospek ke SPK Firm pada siklus 6–10 Desember di segmen Commercial masih perlu percepatan.',
      rootCause: 'Follow-up penawaran fleet & proses approval kredit beberapa konsumen corporate membutuhkan kelengkapan dokumen tambahan.',
      action: 'Daily morning briefing SPV fokus hot prospect commercial + pendampingan langsung tim leasing ke konsumen corporate.',
      pic: 'SPV Ryan, Alvin, Riva',
      status: 'In Progress'
    },
    {
      id: 'pdca-2',
      date: '2026-12-11',
      dept: 'After Sales',
      finding: 'Menjaga rasio PSDN >= 100% dan PM Rate T-Care Non-LCGC tetap di atas target kuartal.',
      rootCause: 'Sebagian pelanggan servis berkala ke-4/ke-5 belum melakukan booking melalui mToyota.',
      action: 'Reminder H-7 oleh CRO & Service Advisor + aktivasi mToyota Corner saat pelanggan menunggu di bengkel.',
      pic: 'Kepala Bengkel & CRO',
      status: 'On Track'
    }
  ];

  let forecastData = null;
  let actionState = {
    takeover: DEFAULT_TAKEOVER.map((x) => ({ ...x })),
    pillars: DEFAULT_PILLARS.map((x) => ({ ...x })),
    plans: DEFAULT_ACTION_PLANS.map((x) => ({ ...x })),
    quarterStrategies: JSON.parse(JSON.stringify(DEFAULT_QUARTER_STRATEGIES)),
    starSummary: { ...DEFAULT_STAR_SUMMARY },
    pdcaLogs: DEFAULT_PDCA_LOGS.map((x) => ({ ...x }))
  };

  let monthlyChart = null;
  let segmentChart = null;
  let quarterTopChart = null;
  let selectedQuarter = 'Q1';
  let activeCategory = 'ALL';
  let searchQuery = '';
  let editingPlanId = null;
  let editingPdcaId = null;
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
            plans: parsed.plans,
            quarterStrategies: parsed.quarterStrategies && typeof parsed.quarterStrategies === 'object'
              ? parsed.quarterStrategies
              : JSON.parse(JSON.stringify(DEFAULT_QUARTER_STRATEGIES))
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
        if (serverPlan.quarterStrategies && typeof serverPlan.quarterStrategies === 'object') {
          actionState.quarterStrategies = serverPlan.quarterStrategies;
        }
        if (serverPlan.starSummary && typeof serverPlan.starSummary === 'object') {
          actionState.starSummary = serverPlan.starSummary;
        }
        if (Array.isArray(serverPlan.pdcaLogs)) {
          actionState.pdcaLogs = serverPlan.pdcaLogs;
        }
        try {
          localStorage.setItem(STORAGE_ACTION_KEY, JSON.stringify(actionState));
        } catch (_) {}
        renderTakeoverAndPillars();
        renderActionPlanTable();
        renderNextQuarterSection();
        renderPdcaTable();
      }
    } catch (_) {}
  }

  async function renderCrossTakeoverKpis() {
    const grid = document.getElementById('fa-cross-takeover-grid');
    if (!grid) return;

    let tbp = null;
    try {
      const r = await fetch('/api/tbp-data');
      if (r.ok) tbp = await r.json();
    } catch (_) {}
    if (!tbp) {
      try {
        const r2 = await fetch('/data/tbp_kontes.json');
        if (r2.ok) tbp = await r2.json();
      } catch (_) {}
    }

    const kpis = (tbp && Array.isArray(tbp.kpiPriority)) ? tbp.kpiPriority : [];
    const findKpi = (kw, periodPref = '2026') =>
      kpis.find((k) => String(k.indicator).toLowerCase().includes(kw) && String(k.period).includes(periodPref))
      || kpis.find((k) => String(k.indicator).toLowerCase().includes(kw));

    const foa = findKpi('ratio sales in foa');
    const rs = findKpi('rs (outlet');
    const cpus = findKpi('cpus');
    const tcare = findKpi('pm rate t-care');
    const npsSales = findKpi('nps sales');

    const cards = [
      {
        label: 'M/S & Ratio FOA/PMA',
        val: foa ? `${foa.actual}` : '71%',
        sub: foa ? `Target ${foa.target} (${foa.gap})` : 'Target 64% (+7%)',
        tone: 'blue'
      },
      {
        label: 'RS vs Target (Sales)',
        val: rs ? `${rs.actual} Unit` : '650 Unit',
        sub: rs ? `Target ${rs.target} (${rs.gap})` : 'YTD 868 Unit',
        tone: 'indigo'
      },
      {
        label: 'CPUS vs Target (Bengkel)',
        val: cpus ? `${cpus.actual}` : 'Sesuai TBP',
        sub: cpus ? `Target ${cpus.target} (${cpus.gap})` : 'After Sales',
        tone: 'emerald'
      },
      {
        label: 'T-Care vs Target',
        val: tcare ? `${tcare.actual}` : 'On Target',
        sub: tcare ? `Target ${tcare.target} (${tcare.gap})` : 'Retention Program',
        tone: 'amber'
      },
      {
        label: 'NPS & Google Review',
        val: npsSales ? `${npsSales.actual} | 4.9★` : '100% | 4.9★',
        sub: 'NPS Promotor & 894 Ulasan',
        tone: 'emerald'
      }
    ];

    const toneMap = {
      blue: 'background:#eff6ff;border-color:#bfdbfe;color:#1e3a8a;',
      indigo: 'background:#eef2ff;border-color:#c7d2fe;color:#312e81;',
      emerald: 'background:#ecfdf5;border-color:#a7f3d0;color:#064e3b;',
      amber: 'background:#fffbeb;border-color:#fde68a;color:#78350f;'
    };

    grid.innerHTML = cards.map((c) => `
      <div style="border:1px solid;border-radius:10px;padding:12px;${toneMap[c.tone] || toneMap.blue}">
        <div style="font-size:10.5px;font-weight:800;text-transform:uppercase;opacity:0.85;">${escapeHtml(c.label)}</div>
        <div style="font-size:17px;font-weight:800;margin-top:4px;">${escapeHtml(c.val)}</div>
        <div style="font-size:11px;margin-top:2px;opacity:0.9;">${escapeHtml(c.sub)}</div>
      </div>
    `).join('');
  }

  function renderPdcaTable() {
    const tbody = document.getElementById('fa-pdca-tbody');
    if (!tbody) return;
    const logs = Array.isArray(actionState.pdcaLogs) ? actionState.pdcaLogs : [];
    if (!logs.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="py-6 text-center text-slate-400">Belum ada catatan Daily PDCA.</td></tr>';
      return;
    }

    tbody.innerHTML = logs.map((p) => `
      <tr class="hover:bg-slate-50">
        <td class="py-2.5 px-3 text-slate-600 whitespace-nowrap">${escapeHtml(p.date)}</td>
        <td class="py-2.5 px-3 font-bold text-slate-800 whitespace-nowrap">${escapeHtml(p.dept)}</td>
        <td class="py-2.5 px-3 text-slate-700">${escapeHtml(p.finding)}</td>
        <td class="py-2.5 px-3 text-slate-600">${escapeHtml(p.rootCause)}</td>
        <td class="py-2.5 px-3 text-slate-800 font-medium">${escapeHtml(p.action)}</td>
        <td class="py-2.5 px-3 text-slate-600 whitespace-nowrap">${escapeHtml(p.pic)}</td>
        <td class="py-2.5 px-3"><span class="px-2 py-0.5 text-[11px] font-semibold rounded-full border ${statusBadge(p.status)}">${escapeHtml(p.status)}</span></td>
        <td class="py-2.5 px-3 text-right whitespace-nowrap space-x-2">
          <button type="button" data-edit-pdca="${escapeHtml(p.id)}" class="text-xs font-semibold text-indigo-600">Edit</button>
          <button type="button" data-del-pdca="${escapeHtml(p.id)}" class="text-xs font-semibold text-rose-600">Hapus</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-edit-pdca]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-edit-pdca');
        const item = actionState.pdcaLogs.find((x) => x.id === id);
        if (!item) return;
        editingPdcaId = id;
        document.getElementById('fa-pdca-form-title').textContent = 'Edit Catatan Daily PDCA';
        document.getElementById('fa-pdca-date').value = item.date || '';
        document.getElementById('fa-pdca-dept').value = item.dept || 'Sales';
        document.getElementById('fa-pdca-pic').value = item.pic || '';
        document.getElementById('fa-pdca-status').value = item.status || 'In Progress';
        document.getElementById('fa-pdca-finding').value = item.finding || '';
        document.getElementById('fa-pdca-root').value = item.rootCause || '';
        document.getElementById('fa-pdca-action').value = item.action || '';
        document.getElementById('fa-pdca-form-wrap').classList.remove('hidden');
      });
    });

    tbody.querySelectorAll('[data-del-pdca]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-del-pdca');
        actionState.pdcaLogs = actionState.pdcaLogs.filter((x) => x.id !== id);
        persistActionState();
        renderPdcaTable();
      });
    });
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

        <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4" id="fa-next-quarter-card">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 text-[11px] font-bold rounded bg-blue-50 text-blue-700 border border-blue-200">Business Strategy</span>
                <h3 class="text-base font-bold text-slate-800">Forecast Market Next Quarter</h3>
              </div>
              <p class="text-xs text-slate-500 mt-0.5">Proyeksi volume kuartal berikutnya, top 5 model prioritas, dan strategi bisnis cabang.</p>
            </div>
            <div class="flex items-center gap-2">
              <select id="fa-quarter-select" class="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-700">
                <option value="Q1" selected>Q1 2027 (Next Quarter)</option>
                <option value="Q2">Q2 2027 (Apr–Jun)</option>
                <option value="Q3">Q3 2027 (Jul–Sep)</option>
                <option value="Q4">Q4 2027 (Okt–Des)</option>
              </select>
              <button type="button" id="fa-btn-edit-qstrat"
                class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50">
                Edit Strategi
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" id="fa-quarter-kpis"></div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div class="border border-slate-200 rounded-xl p-4 bg-slate-50">
              <div class="flex items-center justify-between mb-2">
                <h4 class="text-xs font-bold uppercase tracking-wider text-slate-700">Top 5 Model Prioritas Kuartal</h4>
                <div id="fa-quarter-months-badges" class="flex items-center gap-1.5"></div>
              </div>
              <div class="h-52">
                <canvas id="chart-forecast-quarter-top"></canvas>
              </div>
            </div>
            <div class="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3" id="fa-quarter-strategy-box"></div>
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
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 class="text-base font-bold text-slate-800">Ringkasan Takeover, Isu Lintas Departemen &amp; Format S-T-A-R</h3>
              <p class="text-xs text-slate-500">Konsolidasi KPI Takeover (Sales, Bengkel, CR), Progress 2024–2026, Sales Force System, dan Narasi S-T-A-R.</p>
            </div>
            <button type="button" id="fa-btn-edit-star" class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50">
              Edit Narasi S-T-A-R
            </button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3" id="fa-cross-takeover-grid"></div>
          <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <h4 class="text-sm font-bold text-slate-800">Progress Takeover (2024 – 2026)</h4>
            <button type="button" id="fa-btn-add-takeover" class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">+ Tambah Fase</button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4" id="fa-takeover-grid"></div>

          <div class="pt-2 border-t border-slate-200">
            <div class="flex items-center justify-between gap-2 mb-3">
              <h4 class="text-sm font-bold text-slate-800">Narasi Evaluasi Cabang (Format S – T – A – R)</h4>
              <button type="button" id="fa-btn-add-star" class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">+ Tambah Narasi</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" id="fa-star-grid"></div>
          </div>

          <div class="pt-2 border-t border-slate-200">
            <div class="flex items-center justify-between gap-2 mb-3">
              <h4 class="text-sm font-bold text-slate-800">Sales Force System — 4 Pilar Penggerak (Quick Monitoring, Quick Action)</h4>
              <button type="button" id="fa-btn-add-pillar" class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">+ Tambah Pilar</button>
            </div>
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

        <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h3 class="text-base font-bold text-slate-800">Daily PDCA Document &amp; Improvement Point (Sales &amp; After Sales)</h3>
              <p class="text-xs text-slate-500">Catatan monitoring PDCA harian/mingguan, akar masalah, dan tindakan perbaikan cabang.</p>
            </div>
            <button type="button" id="fa-btn-add-pdca"
              class="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-sm">
              + Tambah Daily PDCA
            </button>
          </div>

          <div id="fa-pdca-form-wrap" class="hidden mb-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <h4 id="fa-pdca-form-title" class="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">Tambah Catatan Daily PDCA</h4>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Tanggal</label>
                <input type="date" id="fa-pdca-date" class="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Departemen</label>
                <select id="fa-pdca-dept" class="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                  <option value="Sales">Sales</option>
                  <option value="After Sales">After Sales</option>
                  <option value="CR">Customer Relation (CR)</option>
                  <option value="Finance">Finance &amp; Admin</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">PIC &amp; Status</label>
                <div class="grid grid-cols-2 gap-2">
                  <input type="text" id="fa-pdca-pic" placeholder="PIC" class="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
                  <select id="fa-pdca-status" class="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                    <option value="In Progress">In Progress</option>
                    <option value="On Track">On Track</option>
                    <option value="Done">Done</option>
                    <option value="At Risk">At Risk</option>
                  </select>
                </div>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Temuan / Issue (Check)</label>
                <input type="text" id="fa-pdca-finding" placeholder="Kondisi / gap terhadap target..." class="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Akar Masalah (Root Cause)</label>
                <input type="text" id="fa-pdca-root" placeholder="Penyebab utama gap..." class="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Tindakan Perbaikan (Act / Improvement)</label>
                <input type="text" id="fa-pdca-action" placeholder="Langkah perbaikan & countermeasure..." class="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
              </div>
            </div>
            <div class="flex items-center justify-end gap-2 mt-3">
              <button type="button" id="fa-btn-cancel-pdca" class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100">Batal</button>
              <button type="button" id="fa-btn-save-pdca" class="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700">Simpan PDCA</button>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left border-collapse">
              <thead>
                <tr class="bg-slate-900 text-white">
                  <th class="py-2.5 px-3 rounded-tl-lg">Tanggal</th>
                  <th class="py-2.5 px-3">Dept</th>
                  <th class="py-2.5 px-3">Temuan (Check)</th>
                  <th class="py-2.5 px-3">Root Cause</th>
                  <th class="py-2.5 px-3">Improvement / Countermeasure (Act)</th>
                  <th class="py-2.5 px-3">PIC</th>
                  <th class="py-2.5 px-3">Status</th>
                  <th class="py-2.5 px-3 text-right rounded-tr-lg">Aksi</th>
                </tr>
              </thead>
              <tbody id="fa-pdca-tbody" class="divide-y divide-slate-200"></tbody>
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

    renderNextQuarterSection();
    renderForecastTable();
  }

  function renderNextQuarterSection() {
    if (!forecastData) return;
    const qInfo = QUARTER_MAP[selectedQuarter] || QUARTER_MAP.Q1;
    const models = Array.isArray(forecastData.models) ? forecastData.models : [];
    const totalFullYear = (forecastData.targets && forecastData.targets.rs) || models.reduce((s, m) => s + m.total, 0) || 1;

    const monthSums = qInfo.months.map((mIdx) =>
      models.reduce((acc, m) => acc + (Number((m.months || [])[mIdx]) || 0), 0)
    );
    const qTotal = monthSums.reduce((a, b) => a + b, 0);
    const qSharePct = ((qTotal / totalFullYear) * 100).toFixed(1);
    const avgPerMonth = (qTotal / 3).toFixed(1);

    let qPass = 0;
    let qComm = 0;
    const modelTotals = models.map((m) => {
      const sum = qInfo.months.reduce((acc, mIdx) => acc + (Number((m.months || [])[mIdx]) || 0), 0);
      if (m.category === 'Commercial') qComm += sum;
      else qPass += sum;
      return { model: m.model, segment: m.segment, sum };
    });

    const kpiWrap = document.getElementById('fa-quarter-kpis');
    if (kpiWrap) {
      kpiWrap.innerHTML = `
        <div class="bg-indigo-50 border border-indigo-200 rounded-xl p-3.5">
          <p class="text-[11px] font-bold text-indigo-700 uppercase">Forecast ${escapeHtml(qInfo.label)}</p>
          <p class="text-xl font-extrabold text-indigo-900 mt-0.5">${qTotal} Unit</p>
          <p class="text-[11px] text-indigo-700 mt-0.5">Target RS Kuartalan</p>
        </div>
        <div class="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
          <p class="text-[11px] font-bold text-slate-600 uppercase">Porsi Full Year 2027</p>
          <p class="text-xl font-extrabold text-slate-900 mt-0.5">${qSharePct}%</p>
          <p class="text-[11px] text-slate-500 mt-0.5">Dari total ${totalFullYear} unit</p>
        </div>
        <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
          <p class="text-[11px] font-bold text-emerald-700 uppercase">Passenger / Commercial</p>
          <p class="text-lg font-extrabold text-emerald-900 mt-0.5">${qPass} / ${qComm}</p>
          <p class="text-[11px] text-emerald-700 mt-0.5">Komposisi unit kuartal</p>
        </div>
        <div class="bg-amber-50 border border-amber-200 rounded-xl p-3.5">
          <p class="text-[11px] font-bold text-amber-700 uppercase">Rata-rata / Bulan</p>
          <p class="text-xl font-extrabold text-amber-900 mt-0.5">${avgPerMonth} Unit</p>
          <p class="text-[11px] text-amber-700 mt-0.5">Run-rate ${qInfo.names.join('–')}</p>
        </div>
      `;
    }

    const badgesEl = document.getElementById('fa-quarter-months-badges');
    if (badgesEl) {
      badgesEl.innerHTML = qInfo.names.map((name, i) => `
        <span class="px-2 py-0.5 text-[11px] font-bold rounded bg-white border border-slate-200 text-slate-700">${name}: ${monthSums[i]}</span>
      `).join('');
    }

    const top5 = modelTotals.sort((a, b) => b.sum - a.sum).slice(0, 5);
    if (typeof Chart !== 'undefined') {
      const qCanvas = document.getElementById('chart-forecast-quarter-top');
      if (qCanvas) {
        if (quarterTopChart) quarterTopChart.destroy();
        quarterTopChart = new Chart(qCanvas, {
          type: 'bar',
          data: {
            labels: top5.map((x) => x.model),
            datasets: [{
              label: `Target ${selectedQuarter} (Unit)`,
              data: top5.map((x) => x.sum),
              backgroundColor: '#2563eb',
              borderRadius: 6
            }]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { beginAtZero: true, grid: { color: '#e2e8f0' } },
              y: { grid: { display: false } }
            }
          }
        });
      }
    }

    function openFaTextModal(titleText, fields, onSave) {
      let modal = document.getElementById('fa-crud-text-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'fa-crud-text-modal';
        modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;padding:16px;';
        document.body.appendChild(modal);
      }
      modal.style.display = 'flex';
      const fieldsHtml = fields.map((f, idx) => `
        <div style="margin-bottom:10px;">
          <label style="display:block;font-size:11.5px;font-weight:700;color:#334155;margin-bottom:4px;">${escapeHtml(f.label)}</label>
          ${f.type === 'textarea'
            ? `<textarea id="fa-crud-field-${idx}" rows="3" style="width:100%;padding:8px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:8px;color:#0f172a;resize:vertical;">${escapeHtml(f.value || '')}</textarea>`
            : `<input type="text" id="fa-crud-field-${idx}" value="${escapeHtml(f.value || '')}" style="width:100%;padding:8px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:8px;color:#0f172a;" />`
          }
        </div>
      `).join('');
      modal.innerHTML = `
        <div style="background:#fff;border-radius:12px;max-width:520px;width:100%;padding:18px 20px;box-shadow:0 20px 45px rgba(15,23,42,0.25);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h3 style="margin:0;font-size:14px;font-weight:800;color:#0f172a;">${escapeHtml(titleText)}</h3>
            <button type="button" id="fa-crud-close-x" style="border:none;background:none;font-size:18px;cursor:pointer;color:#64748b;">&times;</button>
          </div>
          ${fieldsHtml}
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
            <button type="button" id="fa-crud-cancel" style="padding:7px 14px;font-size:12px;font-weight:600;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#334155;cursor:pointer;">Batal</button>
            <button type="button" id="fa-crud-save" style="padding:7px 14px;font-size:12px;font-weight:700;border:none;border-radius:8px;background:#4f46e5;color:#fff;cursor:pointer;">Simpan</button>
          </div>
        </div>
      `;
      const closeModal = () => { modal.style.display = 'none'; };
      document.getElementById('fa-crud-close-x').onclick = closeModal;
      document.getElementById('fa-crud-cancel').onclick = closeModal;
      document.getElementById('fa-crud-save').onclick = () => {
        const vals = fields.map((f, idx) => document.getElementById(`fa-crud-field-${idx}`).value.trim());
        onSave(vals);
        closeModal();
      };
    }

    function normalizeQuarterStrategyList(qKey) {
      if (!actionState.quarterStrategies) {
        actionState.quarterStrategies = JSON.parse(JSON.stringify(DEFAULT_QUARTER_STRATEGIES));
      }
      const raw = actionState.quarterStrategies[qKey] || DEFAULT_QUARTER_STRATEGIES[qKey];
      if (Array.isArray(raw)) return raw;
      const list = [
        { id: `${qKey}-1`, title: '1. Fokus Produk & Segmen', desc: raw.product || '' },
        { id: `${qKey}-2`, title: '2. Strategi Area (PMA & 8 Kec. FOA)', desc: raw.area || '' },
        { id: `${qKey}-3`, title: '3. Program Pembiayaan, Asuransi & Promo', desc: raw.promo || '' }
      ];
      actionState.quarterStrategies[qKey] = list;
      return list;
    }

    const stratList = normalizeQuarterStrategyList(selectedQuarter);
    const stratBox = document.getElementById('fa-quarter-strategy-box');
    if (stratBox) {
      const palette = ['text-indigo-700', 'text-emerald-700', 'text-amber-700', 'text-sky-700', 'text-rose-700'];
      stratBox.innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <h4 class="text-xs font-bold uppercase tracking-wider text-slate-700">Business Strategy — ${escapeHtml(qInfo.label)}</h4>
          <button type="button" id="fa-btn-add-qstrat-card" class="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">+ Tambah Kotak</button>
        </div>
        ${stratList.length === 0 ? '<div class="text-xs text-slate-400 italic py-3">Belum ada kotak strategi. Klik "+ Tambah Kotak".</div>' : stratList.map((item, idx) => `
          <div class="bg-white border border-slate-200 rounded-lg p-3">
            <div class="flex items-center justify-between gap-2 mb-0.5">
              <div class="text-[11px] font-bold ${palette[idx % palette.length]}">${escapeHtml(item.title)}</div>
              <div class="flex items-center gap-2 shrink-0">
                <button type="button" data-edit-qstrat="${idx}" class="text-[11px] font-semibold text-indigo-600 hover:underline">Edit</button>
                <button type="button" data-del-qstrat="${idx}" class="text-[11px] font-semibold text-rose-600 hover:underline">Hapus</button>
              </div>
            </div>
            <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(item.desc)}</p>
          </div>
        `).join('')}
      `;

      const addBtn = document.getElementById('fa-btn-add-qstrat-card');
      if (addBtn) {
        addBtn.onclick = () => {
          openFaTextModal(`Tambah Kotak Strategi (${selectedQuarter})`, [
            { label: 'Judul Strategi', type: 'text', value: `${stratList.length + 1}. ` },
            { label: 'Deskripsi', type: 'textarea', value: '' }
          ], ([title, desc]) => {
            if (!title) return;
            stratList.push({ id: `${selectedQuarter}-${Date.now()}`, title, desc: desc || '-' });
            persistActionState();
            renderNextQuarterSection();
          });
        };
      }

      stratBox.querySelectorAll('[data-edit-qstrat]').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute('data-edit-qstrat'));
          const cur = stratList[idx];
          if (!cur) return;
          openFaTextModal(`Edit Strategi (${selectedQuarter})`, [
            { label: 'Judul Strategi', type: 'text', value: cur.title },
            { label: 'Deskripsi', type: 'textarea', value: cur.desc }
          ], ([title, desc]) => {
            if (title) cur.title = title;
            if (desc !== '') cur.desc = desc;
            persistActionState();
            renderNextQuarterSection();
          });
        };
      });

      stratBox.querySelectorAll('[data-del-qstrat]').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute('data-del-qstrat'));
          stratList.splice(idx, 1);
          persistActionState();
          renderNextQuarterSection();
        };
      });
    }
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

  function openFaModalGlobal(titleText, fields, onSave) {
    let modal = document.getElementById('fa-crud-text-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'fa-crud-text-modal';
      modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;padding:16px;';
      document.body.appendChild(modal);
    }
    modal.style.display = 'flex';
    const fieldsHtml = fields.map((f, idx) => `
      <div style="margin-bottom:10px;">
        <label style="display:block;font-size:11.5px;font-weight:700;color:#334155;margin-bottom:4px;">${escapeHtml(f.label)}</label>
        ${f.type === 'textarea'
          ? `<textarea id="fa-crud-field-${idx}" rows="3" style="width:100%;padding:8px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:8px;color:#0f172a;resize:vertical;">${escapeHtml(f.value || '')}</textarea>`
          : `<input type="text" id="fa-crud-field-${idx}" value="${escapeHtml(f.value || '')}" style="width:100%;padding:8px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:8px;color:#0f172a;" />`
        }
      </div>
    `).join('');
    modal.innerHTML = `
      <div style="background:#fff;border-radius:12px;max-width:520px;width:100%;padding:18px 20px;box-shadow:0 20px 45px rgba(15,23,42,0.25);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 style="margin:0;font-size:14px;font-weight:800;color:#0f172a;">${escapeHtml(titleText)}</h3>
          <button type="button" id="fa-crud-close-x" style="border:none;background:none;font-size:18px;cursor:pointer;color:#64748b;">&times;</button>
        </div>
        ${fieldsHtml}
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" id="fa-crud-cancel" style="padding:7px 14px;font-size:12px;font-weight:600;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#334155;cursor:pointer;">Batal</button>
          <button type="button" id="fa-crud-save" style="padding:7px 14px;font-size:12px;font-weight:700;border:none;border-radius:8px;background:#4f46e5;color:#fff;cursor:pointer;">Simpan</button>
        </div>
      </div>
    `;
    const closeModal = () => { modal.style.display = 'none'; };
    document.getElementById('fa-crud-close-x').onclick = closeModal;
    document.getElementById('fa-crud-cancel').onclick = closeModal;
    document.getElementById('fa-crud-save').onclick = () => {
      const vals = fields.map((f, idx) => document.getElementById(`fa-crud-field-${idx}`).value.trim());
      onSave(vals);
      closeModal();
    };
  }

  function ensureStarItems() {
    if (Array.isArray(actionState.starItems)) return actionState.starItems;
    const s = actionState.starSummary || DEFAULT_STAR_SUMMARY;
    actionState.starItems = [
      { key: 'S — Situation', text: s.situation, bg: 'bg-slate-50 border-slate-200 text-slate-800' },
      { key: 'T — Task', text: s.task, bg: 'bg-blue-50 border-blue-200 text-blue-900' },
      { key: 'A — Action', text: s.action, bg: 'bg-indigo-50 border-indigo-200 text-indigo-900' },
      { key: 'R — Result', text: s.result, bg: 'bg-emerald-50 border-emerald-200 text-emerald-900' }
    ];
    return actionState.starItems;
  }

  function renderTakeoverAndPillars() {
    const tGrid = document.getElementById('fa-takeover-grid');
    if (tGrid) {
      tGrid.innerHTML = actionState.takeover.map((item, idx) => `
        <div class="border border-slate-200 rounded-xl p-4 bg-slate-50 flex flex-col justify-between gap-2">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="px-2 py-0.5 text-xs font-bold rounded bg-slate-800 text-white">${escapeHtml(item.year)}</span>
              <div class="flex items-center gap-2">
                <button type="button" data-edit-takeover="${idx}" class="text-xs font-semibold text-indigo-600 hover:underline">Edit</button>
                <button type="button" data-del-takeover="${idx}" class="text-xs font-semibold text-rose-600 hover:underline">Hapus</button>
              </div>
            </div>
            <h4 class="text-sm font-bold text-slate-800">${escapeHtml(item.title)}</h4>
            <p class="text-xs font-semibold text-emerald-700 mt-1">${escapeHtml(item.kpi)}</p>
            <p class="text-xs text-slate-600 mt-2 leading-relaxed">${escapeHtml(item.challenge)}</p>
          </div>
        </div>
      `).join('');

      const addTakeoverBtn = document.getElementById('fa-btn-add-takeover');
      if (addTakeoverBtn) {
        addTakeoverBtn.onclick = () => {
          openFaModalGlobal('Tambah Fase Takeover / Tahun', [
            { label: 'Tahun / Label', type: 'text', value: '2027' },
            { label: 'Judul Fase', type: 'text', value: '' },
            { label: 'Ringkasan KPI', type: 'text', value: '' },
            { label: 'Tantangan / Progress', type: 'textarea', value: '' }
          ], ([year, title, kpi, challenge]) => {
            if (!year || !title) return;
            actionState.takeover.push({ year, title, kpi: kpi || '-', challenge: challenge || '-' });
            persistActionState();
            renderTakeoverAndPillars();
          });
        };
      }

      tGrid.querySelectorAll('[data-edit-takeover]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-edit-takeover'));
          const cur = actionState.takeover[idx];
          if (!cur) return;
          openFaModalGlobal(`Edit Fase ${cur.year}`, [
            { label: 'Tahun / Label', type: 'text', value: cur.year },
            { label: 'Judul Fase', type: 'text', value: cur.title },
            { label: 'Ringkasan KPI', type: 'text', value: cur.kpi },
            { label: 'Tantangan / Progress', type: 'textarea', value: cur.challenge }
          ], ([year, title, kpi, challenge]) => {
            cur.year = year || cur.year;
            cur.title = title || cur.title;
            cur.kpi = kpi || cur.kpi;
            cur.challenge = challenge || cur.challenge;
            persistActionState();
            renderTakeoverAndPillars();
          });
        });
      });

      tGrid.querySelectorAll('[data-del-takeover]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-del-takeover'));
          actionState.takeover.splice(idx, 1);
          persistActionState();
          renderTakeoverAndPillars();
        });
      });
    }

    const pGrid = document.getElementById('fa-pillars-grid');
    if (pGrid) {
      pGrid.innerHTML = actionState.pillars.map((p, idx) => `
        <div class="border border-slate-200 rounded-xl p-3.5 bg-white">
          <div class="flex items-center justify-between gap-2 mb-1">
            <div class="text-xs font-extrabold text-indigo-600">PILAR ${escapeHtml(p.code)}</div>
            <div class="flex items-center gap-2">
              <button type="button" data-edit-pillar="${idx}" class="text-[11px] font-semibold text-indigo-600 hover:underline">Edit</button>
              <button type="button" data-del-pillar="${idx}" class="text-[11px] font-semibold text-rose-600 hover:underline">Hapus</button>
            </div>
          </div>
          <div class="text-xs font-bold text-slate-800 mb-1">${escapeHtml(p.title)}</div>
          <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(p.desc)}</p>
        </div>
      `).join('');

      const addPillarBtn = document.getElementById('fa-btn-add-pillar');
      if (addPillarBtn) {
        addPillarBtn.onclick = () => {
          openFaModalGlobal('Tambah Pilar Sales Force', [
            { label: 'Nomor / Kode Pilar', type: 'text', value: String(actionState.pillars.length + 1).padStart(2, '0') },
            { label: 'Judul Pilar', type: 'text', value: '' },
            { label: 'Deskripsi', type: 'textarea', value: '' }
          ], ([code, title, desc]) => {
            if (!title) return;
            actionState.pillars.push({ code: code || '05', title, desc: desc || '-' });
            persistActionState();
            renderTakeoverAndPillars();
          });
        };
      }

      pGrid.querySelectorAll('[data-edit-pillar]').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute('data-edit-pillar'));
          const cur = actionState.pillars[idx];
          if (!cur) return;
          openFaModalGlobal(`Edit PILAR ${cur.code}`, [
            { label: 'Nomor / Kode Pilar', type: 'text', value: cur.code },
            { label: 'Judul Pilar', type: 'text', value: cur.title },
            { label: 'Deskripsi', type: 'textarea', value: cur.desc }
          ], ([code, title, desc]) => {
            cur.code = code || cur.code;
            cur.title = title || cur.title;
            cur.desc = desc || cur.desc;
            persistActionState();
            renderTakeoverAndPillars();
          });
        };
      });

      pGrid.querySelectorAll('[data-del-pillar]').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute('data-del-pillar'));
          actionState.pillars.splice(idx, 1);
          persistActionState();
          renderTakeoverAndPillars();
        };
      });
    }

    const starGrid = document.getElementById('fa-star-grid');
    if (starGrid) {
      const items = ensureStarItems();
      const bgs = [
        'bg-slate-50 border-slate-200 text-slate-800',
        'bg-blue-50 border-blue-200 text-blue-900',
        'bg-indigo-50 border-indigo-200 text-indigo-900',
        'bg-emerald-50 border-emerald-200 text-emerald-900'
      ];
      starGrid.innerHTML = items.map((x, idx) => `
        <div class="border rounded-xl p-3.5 ${x.bg || bgs[idx % bgs.length]}">
          <div class="flex items-center justify-between gap-2 mb-1">
            <div class="text-xs font-extrabold uppercase">${escapeHtml(x.key)}</div>
            <div class="flex items-center gap-2">
              <button type="button" data-edit-star-item="${idx}" class="text-[11px] font-semibold text-indigo-700 hover:underline">Edit</button>
              <button type="button" data-del-star-item="${idx}" class="text-[11px] font-semibold text-rose-600 hover:underline">Hapus</button>
            </div>
          </div>
          <p class="text-xs leading-relaxed">${escapeHtml(x.text)}</p>
        </div>
      `).join('');

      const addStarBtn = document.getElementById('fa-btn-add-star');
      if (addStarBtn) {
        addStarBtn.onclick = () => {
          openFaModalGlobal('Tambah Narasi Evaluasi', [
            { label: 'Label / Kategori', type: 'text', value: '' },
            { label: 'Isi Narasi', type: 'textarea', value: '' }
          ], ([key, text]) => {
            if (!key) return;
            items.push({ key, text: text || '-', bg: bgs[items.length % bgs.length] });
            persistActionState();
            renderTakeoverAndPillars();
          });
        };
      }

      starGrid.querySelectorAll('[data-edit-star-item]').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute('data-edit-star-item'));
          const cur = items[idx];
          if (!cur) return;
          openFaModalGlobal(`Edit ${cur.key}`, [
            { label: 'Label / Kategori', type: 'text', value: cur.key },
            { label: 'Isi Narasi', type: 'textarea', value: cur.text }
          ], ([key, text]) => {
            cur.key = key || cur.key;
            cur.text = text || cur.text;
            persistActionState();
            renderTakeoverAndPillars();
          });
        };
      });

      starGrid.querySelectorAll('[data-del-star-item]').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute('data-del-star-item'));
          items.splice(idx, 1);
          persistActionState();
          renderTakeoverAndPillars();
        };
      });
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

    const qSelect = document.getElementById('fa-quarter-select');
    if (qSelect) {
      qSelect.addEventListener('change', (e) => {
        selectedQuarter = e.target.value || 'Q1';
        renderNextQuarterSection();
      });
    }

    const editQStratBtn = document.getElementById('fa-btn-edit-qstrat');
    if (editQStratBtn) {
      editQStratBtn.addEventListener('click', () => {
        if (!actionState.quarterStrategies) {
          actionState.quarterStrategies = JSON.parse(JSON.stringify(DEFAULT_QUARTER_STRATEGIES));
        }
        const cur = actionState.quarterStrategies[selectedQuarter] || DEFAULT_QUARTER_STRATEGIES[selectedQuarter];
        const p1 = window.prompt(`Strategi Produk & Segmen (${selectedQuarter}):`, cur.product);
        if (p1 === null) return;
        const p2 = window.prompt(`Strategi Area & FOA (${selectedQuarter}):`, cur.area);
        if (p2 === null) return;
        const p3 = window.prompt(`Program Pembiayaan & Promo (${selectedQuarter}):`, cur.promo);
        if (p3 === null) return;
        actionState.quarterStrategies[selectedQuarter] = {
          product: p1.trim() || cur.product,
          area: p2.trim() || cur.area,
          promo: p3.trim() || cur.promo
        };
        persistActionState();
        renderNextQuarterSection();
      });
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

    const editStarBtn = document.getElementById('fa-btn-edit-star');
    if (editStarBtn) {
      editStarBtn.addEventListener('click', () => {
        if (!actionState.starSummary) actionState.starSummary = { ...DEFAULT_STAR_SUMMARY };
        const s = actionState.starSummary;
        const vS = window.prompt('S — Situation:', s.situation);
        if (vS === null) return;
        const vT = window.prompt('T — Task:', s.task);
        if (vT === null) return;
        const vA = window.prompt('A — Action:', s.action);
        if (vA === null) return;
        const vR = window.prompt('R — Result:', s.result);
        if (vR === null) return;
        actionState.starSummary = {
          situation: vS.trim() || s.situation,
          task: vT.trim() || s.task,
          action: vA.trim() || s.action,
          result: vR.trim() || s.result
        };
        persistActionState();
        renderTakeoverAndPillars();
      });
    }

    const addPdcaBtn = document.getElementById('fa-btn-add-pdca');
    const cancelPdcaBtn = document.getElementById('fa-btn-cancel-pdca');
    const savePdcaBtn = document.getElementById('fa-btn-save-pdca');
    const pdcaFormWrap = document.getElementById('fa-pdca-form-wrap');

    if (addPdcaBtn) {
      addPdcaBtn.addEventListener('click', () => {
        editingPdcaId = null;
        document.getElementById('fa-pdca-form-title').textContent = 'Tambah Catatan Daily PDCA';
        document.getElementById('fa-pdca-date').value = new Date().toISOString().slice(0, 10);
        document.getElementById('fa-pdca-dept').value = 'Sales';
        document.getElementById('fa-pdca-pic').value = '';
        document.getElementById('fa-pdca-status').value = 'In Progress';
        document.getElementById('fa-pdca-finding').value = '';
        document.getElementById('fa-pdca-root').value = '';
        document.getElementById('fa-pdca-action').value = '';
        pdcaFormWrap.classList.remove('hidden');
      });
    }

    if (cancelPdcaBtn) {
      cancelPdcaBtn.addEventListener('click', () => {
        editingPdcaId = null;
        pdcaFormWrap.classList.add('hidden');
      });
    }

    if (savePdcaBtn) {
      savePdcaBtn.addEventListener('click', () => {
        const date = document.getElementById('fa-pdca-date').value || new Date().toISOString().slice(0, 10);
        const dept = document.getElementById('fa-pdca-dept').value;
        const pic = document.getElementById('fa-pdca-pic').value.trim();
        const status = document.getElementById('fa-pdca-status').value;
        const finding = document.getElementById('fa-pdca-finding').value.trim();
        const rootCause = document.getElementById('fa-pdca-root').value.trim();
        const action = document.getElementById('fa-pdca-action').value.trim();

        if (!finding || !action) {
          window.alert('Temuan (Check) dan Tindakan Perbaikan (Act) wajib diisi.');
          return;
        }
        if (!Array.isArray(actionState.pdcaLogs)) actionState.pdcaLogs = [];

        if (editingPdcaId) {
          const item = actionState.pdcaLogs.find((x) => x.id === editingPdcaId);
          if (item) {
            item.date = date;
            item.dept = dept;
            item.pic = pic || '-';
            item.status = status;
            item.finding = finding;
            item.rootCause = rootCause || '-';
            item.action = action;
          }
        } else {
          actionState.pdcaLogs.unshift({
            id: `pdca-${Date.now()}`,
            date,
            dept,
            pic: pic || '-',
            status,
            finding,
            rootCause: rootCause || '-',
            action
          });
        }
        editingPdcaId = null;
        pdcaFormWrap.classList.add('hidden');
        persistActionState();
        renderPdcaTable();
      });
    }
  }

  function injectStyles() {
    if (document.getElementById('fa-scoped-styles')) return;
    const style = document.createElement('style');
    style.id = 'fa-scoped-styles';
    style.textContent = `
      #pane-forecast-action { font-family: 'Plus Jakarta Sans', 'Inter', system-ui, sans-serif; color: #0f172a; }
      #pane-forecast-action .hidden { display: none !important; }
      #pane-forecast-action .space-y-6 > * + * { margin-top: 20px; }
      #pane-forecast-action .space-y-5 > * + * { margin-top: 16px; }
      #pane-forecast-action .space-y-4 > * + * { margin-top: 14px; }
      #pane-forecast-action .space-y-3 > * + * { margin-top: 10px; }
      #pane-forecast-action .space-x-2 > * + * { margin-left: 8px; }
      #pane-forecast-action .mt-0\\.5 { margin-top: 2px; }
      #pane-forecast-action .mt-1 { margin-top: 4px; }
      #pane-forecast-action .mt-2 { margin-top: 8px; }
      #pane-forecast-action .mt-3 { margin-top: 12px; }
      #pane-forecast-action .mb-0\\.5 { margin-bottom: 2px; }
      #pane-forecast-action .mb-1 { margin-bottom: 4px; }
      #pane-forecast-action .mb-2 { margin-bottom: 8px; }
      #pane-forecast-action .mb-3 { margin-bottom: 12px; }
      #pane-forecast-action .mb-4 { margin-bottom: 16px; }
      #pane-forecast-action .pt-2 { padding-top: 10px; }
      #pane-forecast-action .p-0\\.5 { padding: 3px; }
      #pane-forecast-action .p-3 { padding: 12px; }
      #pane-forecast-action .p-3\\.5 { padding: 14px; }
      #pane-forecast-action .p-4 { padding: 16px; }
      #pane-forecast-action .p-5 { padding: 20px; }
      #pane-forecast-action .px-2 { padding-left: 8px; padding-right: 8px; }
      #pane-forecast-action .px-2\\.5 { padding-left: 10px; padding-right: 10px; }
      #pane-forecast-action .px-3 { padding-left: 12px; padding-right: 12px; }
      #pane-forecast-action .px-3\\.5 { padding-left: 14px; padding-right: 14px; }
      #pane-forecast-action .py-0\\.5 { padding-top: 2px; padding-bottom: 2px; }
      #pane-forecast-action .py-1 { padding-top: 5px; padding-bottom: 5px; }
      #pane-forecast-action .py-1\\.5 { padding-top: 7px; padding-bottom: 7px; }
      #pane-forecast-action .py-2 { padding-top: 8px; padding-bottom: 8px; }
      #pane-forecast-action .py-2\\.5 { padding-top: 10px; padding-bottom: 10px; }
      #pane-forecast-action .py-6 { padding-top: 24px; padding-bottom: 24px; }
      #pane-forecast-action .block { display: block; }
      #pane-forecast-action .flex { display: flex; }
      #pane-forecast-action .inline-flex { display: inline-flex; }
      #pane-forecast-action .flex-col { flex-direction: column; }
      #pane-forecast-action .flex-wrap { flex-wrap: wrap; }
      #pane-forecast-action .items-center { align-items: center; }
      #pane-forecast-action .justify-between { justify-content: space-between; }
      #pane-forecast-action .justify-end { justify-content: flex-end; }
      #pane-forecast-action .gap-1\\.5 { gap: 6px; }
      #pane-forecast-action .gap-2 { gap: 8px; }
      #pane-forecast-action .gap-3 { gap: 12px; }
      #pane-forecast-action .gap-4 { gap: 16px; }
      #pane-forecast-action .grid { display: grid; gap: 14px; }
      #pane-forecast-action .grid-cols-1 { grid-template-columns: repeat(1, minmax(0, 1fr)); }
      #pane-forecast-action .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      @media (min-width: 640px) {
        #pane-forecast-action .sm\\:flex-row { flex-direction: row; }
        #pane-forecast-action .sm\\:items-center { align-items: center; }
        #pane-forecast-action .sm\\:justify-between { justify-content: space-between; }
        #pane-forecast-action .sm\\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (min-width: 768px) {
        #pane-forecast-action .md\\:flex-row { flex-direction: row; }
        #pane-forecast-action .md\\:items-center { align-items: center; }
        #pane-forecast-action .md\\:justify-between { justify-content: space-between; }
        #pane-forecast-action .md\\:grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        #pane-forecast-action .md\\:col-span-2 { grid-column: span 2 / span 2; }
      }
      @media (min-width: 1024px) {
        #pane-forecast-action .lg\\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        #pane-forecast-action .lg\\:grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        #pane-forecast-action .lg\\:grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
        #pane-forecast-action .lg\\:grid-cols-5 { grid-template-columns: repeat(5, minmax(0, 1fr)); }
        #pane-forecast-action .lg\\:col-span-2 { grid-column: span 2 / span 2; }
      }
      #pane-forecast-action .w-full { width: 100%; }
      #pane-forecast-action .h-52 { height: 220px; position: relative; }
      #pane-forecast-action .h-64 { height: 260px; position: relative; }
      #pane-forecast-action .overflow-x-auto { overflow-x: auto; }
      #pane-forecast-action .border { border: 1px solid #e2e8f0; }
      #pane-forecast-action .border-t { border-top: 1px solid #e2e8f0; }
      #pane-forecast-action .border-slate-200 { border-color: #e2e8f0; }
      #pane-forecast-action .border-slate-300 { border-color: #cbd5e1; }
      #pane-forecast-action .border-indigo-200 { border-color: #c7d2fe; }
      #pane-forecast-action .border-blue-200 { border-color: #bfdbfe; }
      #pane-forecast-action .border-emerald-200 { border-color: #a7f3d0; }
      #pane-forecast-action .border-amber-200 { border-color: #fde68a; }
      #pane-forecast-action .border-rose-200 { border-color: #fecdd3; }
      #pane-forecast-action .rounded { border-radius: 6px; }
      #pane-forecast-action .rounded-md { border-radius: 6px; }
      #pane-forecast-action .rounded-lg { border-radius: 8px; }
      #pane-forecast-action .rounded-xl { border-radius: 12px; }
      #pane-forecast-action .rounded-full { border-radius: 9999px; }
      #pane-forecast-action .rounded-tl-lg { border-top-left-radius: 8px; }
      #pane-forecast-action .rounded-tr-lg { border-top-right-radius: 8px; }
      #pane-forecast-action .shadow-sm { box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05); }
      #pane-forecast-action .bg-white { background-color: #ffffff; }
      #pane-forecast-action .bg-slate-50 { background-color: #f8fafc; }
      #pane-forecast-action .bg-slate-100 { background-color: #f1f5f9; }
      #pane-forecast-action .bg-slate-800 { background-color: #1e293b; }
      #pane-forecast-action .bg-slate-900 { background-color: #0f172a; }
      #pane-forecast-action .bg-indigo-50 { background-color: #eef2ff; }
      #pane-forecast-action .bg-indigo-600 { background-color: #4f46e5; }
      #pane-forecast-action .bg-blue-50 { background-color: #eff6ff; }
      #pane-forecast-action .bg-blue-100 { background-color: #dbeafe; }
      #pane-forecast-action .bg-emerald-50 { background-color: #ecfdf5; }
      #pane-forecast-action .bg-emerald-100 { background-color: #d1fae5; }
      #pane-forecast-action .bg-emerald-600 { background-color: #059669; }
      #pane-forecast-action .bg-amber-50 { background-color: #fffbeb; }
      #pane-forecast-action .bg-amber-100 { background-color: #fef3c7; }
      #pane-forecast-action .bg-rose-100 { background-color: #ffe4e6; }
      #pane-forecast-action .text-white { color: #ffffff; }
      #pane-forecast-action .text-slate-400 { color: #94a3b8; }
      #pane-forecast-action .text-slate-500 { color: #64748b; }
      #pane-forecast-action .text-slate-600 { color: #475569; }
      #pane-forecast-action .text-slate-700 { color: #334155; }
      #pane-forecast-action .text-slate-800 { color: #1e293b; }
      #pane-forecast-action .text-slate-900 { color: #0f172a; }
      #pane-forecast-action .text-indigo-600 { color: #4f46e5; }
      #pane-forecast-action .text-indigo-700 { color: #4338ca; }
      #pane-forecast-action .text-indigo-900 { color: #312e81; }
      #pane-forecast-action .text-blue-700 { color: #1d4ed8; }
      #pane-forecast-action .text-blue-800 { color: #1e40af; }
      #pane-forecast-action .text-blue-900 { color: #1e3a8a; }
      #pane-forecast-action .text-emerald-700 { color: #047857; }
      #pane-forecast-action .text-emerald-800 { color: #065f46; }
      #pane-forecast-action .text-emerald-900 { color: #064e3b; }
      #pane-forecast-action .text-amber-700 { color: #b45309; }
      #pane-forecast-action .text-amber-800 { color: #92400e; }
      #pane-forecast-action .text-amber-900 { color: #78350f; }
      #pane-forecast-action .text-rose-600 { color: #e11d48; }
      #pane-forecast-action .text-rose-800 { color: #9f1239; }
      #pane-forecast-action .text-\\[10px\\] { font-size: 10px; }
      #pane-forecast-action .text-\\[11px\\] { font-size: 11px; }
      #pane-forecast-action .text-xs { font-size: 12px; }
      #pane-forecast-action .text-sm { font-size: 13.5px; }
      #pane-forecast-action .text-base { font-size: 15px; }
      #pane-forecast-action .text-lg { font-size: 18px; }
      #pane-forecast-action .text-xl { font-size: 20px; }
      #pane-forecast-action .text-2xl { font-size: 24px; }
      #pane-forecast-action .font-medium { font-weight: 500; }
      #pane-forecast-action .font-semibold { font-weight: 600; }
      #pane-forecast-action .font-bold { font-weight: 700; }
      #pane-forecast-action .font-extrabold { font-weight: 800; }
      #pane-forecast-action .uppercase { text-transform: uppercase; }
      #pane-forecast-action .tracking-wider { letter-spacing: 0.04em; }
      #pane-forecast-action .leading-relaxed { line-height: 1.55; }
      #pane-forecast-action .tabular-nums { font-variant-numeric: tabular-nums; }
      #pane-forecast-action .text-left { text-align: left; }
      #pane-forecast-action .text-right { text-align: right; }
      #pane-forecast-action .text-center { text-align: center; }
      #pane-forecast-action .whitespace-nowrap { white-space: nowrap; }
      #pane-forecast-action button, #pane-forecast-action a { text-decoration: none; cursor: pointer; transition: all 0.15s ease; }
      #pane-forecast-action button { border-style: solid; border-width: 1px; border-color: transparent; }
      #pane-forecast-action button.border, #pane-forecast-action a.border { border: 1px solid #cbd5e1; }
      #pane-forecast-action button.bg-emerald-600:hover { background-color: #047857; }
      #pane-forecast-action button.bg-indigo-600:hover { background-color: #4338ca; }
      #pane-forecast-action button.bg-white:hover, #pane-forecast-action a.bg-white:hover { background-color: #f8fafc; }
      #pane-forecast-action button[data-edit-takeover], #pane-forecast-action button[data-edit-plan], #pane-forecast-action button[data-del-plan] { background: transparent; border: none; padding: 2px 4px; }
      #pane-forecast-action button[data-edit-takeover]:hover, #pane-forecast-action button[data-edit-plan]:hover, #pane-forecast-action button[data-del-plan]:hover { text-decoration: underline; }
      #pane-forecast-action input, #pane-forecast-action select { outline: none; box-sizing: border-box; }
      #pane-forecast-action input:focus, #pane-forecast-action select:focus { border-color: #4f46e5; box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.15); }
      #pane-forecast-action table { width: 100%; border-collapse: collapse; }
      #pane-forecast-action tbody tr { border-bottom: 1px solid #e2e8f0; }
      #pane-forecast-action tbody tr:hover { background-color: #f8fafc; }
      #pane-forecast-action h2, #pane-forecast-action h3, #pane-forecast-action h4, #pane-forecast-action p { margin: 0; }
    `;
    document.head.appendChild(style);
  }

  function initForecastAction() {
    const container = document.getElementById('pane-forecast-action');
    if (!container || initialized) return;
    initialized = true;

    injectStyles();
    loadLocalActionState();
    container.innerHTML = buildShellHtml();
    bindEvents();
    renderCrossTakeoverKpis();
    renderTakeoverAndPillars();
    renderActionPlanTable();
    renderPdcaTable();
    loadForecastData(false);
    fetchServerActionState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initForecastAction);
  } else {
    initForecastAction();
  }
})();
