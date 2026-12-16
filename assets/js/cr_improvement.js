(function () {
  'use strict';

  const STORAGE_KEY = 'cr_nps_improvement_v1';

  const DEFAULT_PLANS = [
    {
      id: 'nps-imp-1',
      date: '2026-12-10',
      source: 'Google Review ★1–3',
      customer: 'Keluhan Ulasan Bintang 1–3 Historis',
      issue: 'Keterlambatan pengembalian booking fee / estimasi waktu tunggu servis & penjelasan kilometer kendaraan.',
      rootCause: 'Kurangnya komunikasi proaktif jadwal pencairan refund & SOP serah terima checklist kendaraan masuk bengkel.',
      plan: 'Terapkan SLA follow-up refund maksimal H+3 oleh Sales Admin & wajib foto odometer/bensin bersama konsumen saat penerimaan PKB.',
      pic: 'CR Coordinator & Service Manager',
      status: 'On Track'
    },
    {
      id: 'nps-imp-2',
      date: '2026-12-12',
      source: 'NPS Showroom & Bengkel',
      customer: 'Pencegahan Detractor (Skor 0–6)',
      issue: 'Mempertahankan 0% Detractor (100% Promotor) di seluruh transaksi Sales dan After Sales.',
      rootCause: 'Potensi ketidakpuasan muncul jika proses DEC (Delivery) atau penjelasan hasil servis kurang detail.',
      plan: 'Panggilan konfirmasi kepuasan H+1 pasca DO/servis oleh CRO sebelum survei NPS resmi dikirim.',
      pic: 'Tim CR & Kepala Bengkel',
      status: 'On Track'
    }
  ];

  let plans = DEFAULT_PLANS.map((x) => ({ ...x }));
  let editingId = null;
  let initialized = false;
  let hasLocalMutation = false;

  function getTodayWibStr() {
    const now = new Date(Date.now() + 7 * 3600 * 1000);
    return now.toISOString().slice(0, 10);
  }

  function addOneMonthStr(dateStr) {
    const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    let y = parseInt(m[1], 10);
    let mo = parseInt(m[2], 10); // 1..12
    const d = parseInt(m[3], 10);
    mo += 1;
    if (mo > 12) { mo = 1; y += 1; }
    const maxDay = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const dd = Math.min(d, maxDay);
    return `${y}-${String(mo).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  }

  function isExpiredOneMonth(dateStr) {
    const expiry = addOneMonthStr(dateStr);
    if (!expiry) return false;
    return getTodayWibStr() >= expiry;
  }

  function pruneExpiredPlans() {
    const before = plans.length;
    plans = plans.filter((p) => !isExpiredOneMonth(p.date));
    return plans.length !== before;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.plans)) {
          plans = parsed.plans;
        }
      }
    } catch (_) {}
  }

  async function fetchServer() {
    try {
      const resp = await fetch('/api/market-issues?t=' + Date.now(), { cache: 'no-store' });
      if (!resp.ok) return;
      const json = await resp.json();
      const srv = json && json.data && json.data.__nps_improvement__;
      if (!hasLocalMutation && srv && Array.isArray(srv.plans)) {
        plans = srv.plans;
        const pruned = pruneExpiredPlans();
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ plans }));
        } catch (_) {}
        if (pruned) persist();
        renderTable();
      }
    } catch (_) {}
  }

  async function persist() {
    hasLocalMutation = true;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ plans }));
    } catch (_) {}
    try {
      const resp = await fetch('/api/market-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'nps_improvement_save',
          npsImprovement: { plans }
        })
      });
      if (resp && resp.ok) hasLocalMutation = false;
    } catch (_) {}
  }

  function statusBadge(status) {
    const s = String(status || '').toLowerCase();
    if (s === 'on track' || s === 'done') return 'background:#dcfce7;color:#15803d;';
    if (s === 'in progress') return 'background:#dbeafe;color:#1d4ed8;';
    if (s === 'at risk') return 'background:#fee2e2;color:#b91c1c;';
    return 'background:#f1f5f9;color:#475569;';
  }

  function buildShell() {
    return `
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:18px 22px;box-shadow:0 1px 3px rgba(15,23,42,0.04);">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h3 style="margin:0;font-size:15px;font-weight:800;color:#0f172a;">NPS Improvement Planning Form (Detractor &amp; Customer Voice)</h3>
              <span style="padding:2px 8px;border-radius:10px;background:#fef2f2;color:#b91c1c;font-size:11px;font-weight:700;border:1px solid #fecaca;">PDCA Customer Relation</span>
            </div>
            <p style="margin:4px 0 0 0;font-size:12px;color:#64748b;">Dokumentasi rencana perbaikan atas Detractor/Passive NPS (&lt; 8), keluhan ISS, dan ulasan Google Review ★1–3. <span style="color:#0f766e;font-weight:700;">(Issue otomatis hilang setelah 1 bulan)</span></p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <button type="button" id="cr-imp-btn-add"
              style="padding:7px 14px;font-size:12px;font-weight:700;border-radius:8px;background:#4f46e5;color:#ffffff;border:none;cursor:pointer;">
              + Tambah Improvement Plan
            </button>
          </div>
        </div>

        <div id="cr-imp-form-wrap" style="display:none;margin-bottom:14px;padding:14px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;">
          <div id="cr-imp-form-title" style="font-size:12px;font-weight:800;color:#334155;margin-bottom:10px;">TAMBAH NPS IMPROVEMENT PLAN</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(180px, 1fr));gap:10px;">
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Tanggal</label>
              <input type="date" id="cr-imp-date" style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;" />
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Sumber Voice</label>
              <select id="cr-imp-source" style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;box-sizing:border-box;">
                <option value="NPS Showroom">NPS Showroom</option>
                <option value="NPS Bengkel">NPS Bengkel</option>
                <option value="Google Review ★1–3">Google Review ★1–3</option>
                <option value="ISS / Keluhan Langsung">ISS / Keluhan Langsung</option>
              </select>
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Pelanggan / Topik</label>
              <input type="text" id="cr-imp-customer" placeholder="Nama / Topik..." style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;" />
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Keluhan / Isu Detractor</label>
              <input type="text" id="cr-imp-issue" placeholder="Deskripsi keluhan..." style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;" />
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Akar Masalah</label>
              <input type="text" id="cr-imp-root" placeholder="Root cause..." style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;" />
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Rencana Perbaikan</label>
              <input type="text" id="cr-imp-plan" placeholder="Improvement plan..." style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;" />
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">PIC</label>
              <input type="text" id="cr-imp-pic" placeholder="PIC" style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;" />
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Status</label>
              <select id="cr-imp-status" style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;box-sizing:border-box;">
                <option value="Planned">Planned</option>
                <option value="In Progress">In Progress</option>
                <option value="On Track">On Track</option>
                <option value="Done">Done</option>
                <option value="At Risk">At Risk</option>
              </select>
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Approve Kacab</label>
              <select id="cr-imp-kacab" style="width:100%;padding:6px 10px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;box-sizing:border-box;">
                <option value="false">Belum Approve</option>
                <option value="true">Approved (Selesai)</option>
              </select>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
            <button type="button" id="cr-imp-btn-cancel" style="padding:6px 12px;font-size:11.5px;font-weight:700;border-radius:6px;border:1px solid #cbd5e1;background:#fff;color:#475569;cursor:pointer;">Batal</button>
            <button type="button" id="cr-imp-btn-save" style="padding:6px 14px;font-size:11.5px;font-weight:700;border-radius:6px;border:none;background:#4f46e5;color:#fff;cursor:pointer;">Simpan</button>
          </div>
        </div>

        <div style="overflow-x:auto;">
          <table class="corporate-data-table" style="width:100%;font-size:12px;border-collapse:collapse;">
            <thead>
              <tr style="background:#0f172a;color:#ffffff;">
                <th style="padding:9px 10px;text-align:left;">Tanggal</th>
                <th style="padding:9px 10px;text-align:left;">Sumber</th>
                <th style="padding:9px 10px;text-align:left;">Topik / Pelanggan</th>
                <th style="padding:9px 10px;text-align:left;">Keluhan / Isu</th>
                <th style="padding:9px 10px;text-align:left;">Akar Masalah</th>
                <th style="padding:9px 10px;text-align:left;">Improvement Plan</th>
                <th style="padding:9px 10px;text-align:left;">PIC</th>
                <th style="padding:9px 10px;text-align:left;">Status</th>
                <th style="padding:9px 10px;text-align:center;">Approve Kacab</th>
                <th style="padding:9px 10px;text-align:right;">Aksi</th>
              </tr>
            </thead>
            <tbody id="cr-imp-tbody"></tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderTable() {
    const tbody = document.getElementById('cr-imp-tbody');
    if (!tbody) return;
    if (!plans.length) {
      tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:18px;color:#94a3b8;">Belum ada NPS Improvement Plan.</td></tr>';
      return;
    }

    tbody.innerHTML = plans.map((p) => {
      const isApproved = !!p.kacabApproved;
      const kacabBtnHtml = isApproved
        ? `<button type="button" data-cr-imp-kacab="${escapeHtml(p.id)}" title="Klik untuk membatalkan approve" style="padding:4px 9px;border-radius:8px;font-size:11px;font-weight:800;background:#dcfce7;color:#15803d;border:1px solid #86efac;cursor:pointer;white-space:nowrap;">✓ Approved Kacab${p.kacabApprovedAt ? ' (' + escapeHtml(p.kacabApprovedAt) + ')' : ''}</button>`
        : `<button type="button" data-cr-imp-kacab="${escapeHtml(p.id)}" title="Klik untuk menandai masalah selesai &amp; di-approve Kacab" style="padding:4px 9px;border-radius:8px;font-size:11px;font-weight:700;background:#fff7ed;color:#c2410c;border:1px solid #fdba74;cursor:pointer;white-space:nowrap;">Approve Kacab</button>`;
      return `
      <tr style="border-bottom:1px solid #e2e8f0;${isApproved ? 'background:#f0fdf4;' : ''}">
        <td style="padding:8px 10px;white-space:nowrap;color:#475569;">${escapeHtml(p.date)}</td>
        <td style="padding:8px 10px;font-weight:700;color:#1e40af;white-space:nowrap;">${escapeHtml(p.source)}</td>
        <td style="padding:8px 10px;font-weight:700;color:#0f172a;">
          ${p.aiGenerated ? '<span style="display:inline-block;padding:1px 6px;margin-right:4px;border-radius:6px;background:#ccfbf1;color:#0f766e;font-size:10px;font-weight:800;">✨ AI</span>' : ''}
          ${escapeHtml(p.customer)}
        </td>
        <td style="padding:8px 10px;color:#334155;">${escapeHtml(p.issue)}</td>
        <td style="padding:8px 10px;color:#475569;">${escapeHtml(p.rootCause)}</td>
        <td style="padding:8px 10px;color:#0f172a;font-weight:600;">${escapeHtml(p.plan)}</td>
        <td style="padding:8px 10px;color:#475569;white-space:nowrap;">${escapeHtml(p.pic)}</td>
        <td style="padding:8px 10px;"><span style="padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;${statusBadge(p.status)}">${escapeHtml(p.status)}</span></td>
        <td style="padding:8px 10px;text-align:center;">${kacabBtnHtml}</td>
        <td style="padding:8px 10px;text-align:right;white-space:nowrap;">
          <button type="button" data-cr-imp-edit="${escapeHtml(p.id)}" style="color:#4f46e5;font-weight:700;font-size:11.5px;background:none;border:none;cursor:pointer;margin-right:8px;">Edit</button>
          <button type="button" data-cr-imp-del="${escapeHtml(p.id)}" style="color:#dc2626;font-weight:700;font-size:11.5px;background:none;border:none;cursor:pointer;">Hapus</button>
        </td>
      </tr>
    `;
    }).join('');

    tbody.querySelectorAll('[data-cr-imp-kacab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cr-imp-kacab');
        const item = plans.find((x) => x.id === id);
        if (!item) return;
        item.kacabApproved = !item.kacabApproved;
        if (item.kacabApproved) {
          item.kacabApprovedAt = new Date().toISOString().slice(0, 10);
          item.status = 'Done';
        } else {
          item.kacabApprovedAt = '';
          if (item.status === 'Done') item.status = 'In Progress';
        }
        persist();
        renderTable();
      });
    });

    tbody.querySelectorAll('[data-cr-imp-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cr-imp-edit');
        const item = plans.find((x) => x.id === id);
        if (!item) return;
        editingId = id;
        document.getElementById('cr-imp-form-title').textContent = 'EDIT NPS IMPROVEMENT PLAN';
        document.getElementById('cr-imp-date').value = item.date || '';
        document.getElementById('cr-imp-source').value = item.source || 'NPS Showroom';
        document.getElementById('cr-imp-customer').value = item.customer || '';
        document.getElementById('cr-imp-issue').value = item.issue || '';
        document.getElementById('cr-imp-root').value = item.rootCause || '';
        document.getElementById('cr-imp-plan').value = item.plan || '';
        document.getElementById('cr-imp-pic').value = item.pic || '';
        document.getElementById('cr-imp-status').value = item.status || 'Planned';
        const kacabEl = document.getElementById('cr-imp-kacab');
        if (kacabEl) kacabEl.value = item.kacabApproved ? 'true' : 'false';
        document.getElementById('cr-imp-form-wrap').style.display = 'block';
      });
    });

    tbody.querySelectorAll('[data-cr-imp-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cr-imp-del');
        plans = plans.filter((x) => x.id !== id);
        persist();
        renderTable();
      });
    });
  }

  const AI_THEMES = [
    {
      key: 'waktu_tunggu',
      label: 'Waktu Tunggu & Antrean Servis',
      keywords: ['lama', 'lambat', 'tunggu', 'antre', 'antri', 'estimasi', 'jam', 'telat', 'terlambat'],
      rootCause: 'Lonjakan unit masuk / ketidaksesuaian estimasi waktu pengerjaan dengan kapasitas stall & teknisi.',
      plan: 'Terapkan slot booking ketat, update progres pekerjaan via WhatsApp tiap 60 menit, dan sediakan Express Maintenance.',
      pic: 'Service Manager & SA'
    },
    {
      key: 'sparepart',
      label: 'Ketersediaan Sparepart & Indent',
      keywords: ['part', 'sparepart', 'spare part', 'stok', 'kosong', 'indent', 'inden', 'order'],
      rootCause: 'Part fast/slow moving tertentu belum tersedia di gudang saat PKB dibuka.',
      plan: 'Pre-order part H-2 untuk unit booking servis berkala & berikan estimasi kedatangan part secara transparan.',
      pic: 'Partsman & Service Advisor'
    },
    {
      key: 'administrasi',
      label: 'Administrasi STNK, BPKB & Refund',
      keywords: ['stnk', 'bpkb', 'refund', 'booking fee', 'faktur', 'berkas', 'admin', 'kasir', 'bayar', 'harga', 'mahal'],
      rootCause: 'Jeda koordinasi administrasi biro jasa/finance serta kurangnya update status berkas ke konsumen.',
      plan: 'Tetapkan SLA follow-up refund maksimal H+3, kirim resi proses STNK/BPKB berkala, dan jelaskan rincian biaya di awal.',
      pic: 'Sales Admin & Finance/ADH'
    },
    {
      key: 'komunikasi',
      label: 'Komunikasi, Sikap & Follow-Up',
      keywords: ['ramah', 'sopan', 'respon', 'balas', 'chat', 'wa', 'whatsapp', 'telepon', 'hubungi', 'jelas', 'info', 'sales', 'karyawan', 'pelayanan'],
      rootCause: 'Respon follow-up tim Sales/SA/CRO kurang konsisten atau penjelasan fitur/hasil kerja belum tuntas.',
      plan: 'Wajibkan SLA balas chat < 15 menit, coaching komunikasi empatik saat briefing pagi, dan follow-up H+1 pasca layanan.',
      pic: 'CR Coordinator & SPV'
    },
    {
      key: 'fasilitas',
      label: 'Fasilitas Ruang Tunggu & Parkir',
      keywords: ['parkir', 'ruang', 'tunggu', 'ac', 'panas', 'kotor', 'toilet', 'mushola', 'kursi', 'wifi', 'snack', 'minum'],
      rootCause: 'Kenyamanan area tunggu dan manajemen parkir belum optimal saat jam sibuk akhir pekan.',
      plan: 'Tambah petugas valet/parkir saat peak hour & lakukan checklist kebersihan/suhu ruang tunggu setiap 2 jam.',
      pic: 'GA & Kepala Bengkel'
    },
    {
      key: 'kualitas',
      label: 'Kualitas Hasil Servis & Delivery Unit',
      keywords: ['bersih', 'cuci', 'rusak', 'bunyi', 'bensin', 'kilometer', 'km', 'lecet', 'cacat', 'hasil', 'servis', 'service', 'pdi'],
      rootCause: 'Final inspection (QC) dan checklist serah terima bersama pelanggan belum sepenuhnya dijalankan.',
      plan: 'Wajibkan foto kondisi & odometer saat penerimaan/penyerahan serta double-check QC sebelum unit diserahkan.',
      pic: 'Foreman / QC & Sales'
    }
  ];

  function classifyVoice(text) {
    const low = String(text || '').toLowerCase();
    for (const t of AI_THEMES) {
      if (t.keywords.some(k => low.includes(k))) return t;
    }
    return {
      key: 'umum',
      label: 'Peningkatan Pengalaman Pelanggan',
      rootCause: 'Terdapat celah ekspektasi layanan pada interaksi showroom/bengkel berdasarkan suara pelanggan.',
      plan: 'Lakukan panggilan klarifikasi H+1 oleh CR Coordinator dan evaluasi bersama PIC terkait di briefing mingguan.',
      pic: 'CR Coordinator & Kacab'
    };
  }

  async function fetchJsonSafe(url) {
    try {
      const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return null;
      return await r.json();
    } catch (_) {
      return null;
    }
  }

  async function runAiAutoSummarize(manualTrigger) {
    const statusEl = document.getElementById('cr-imp-ai-status');
    const btnAi = document.getElementById('cr-imp-btn-ai');
    if (btnAi) {
      btnAi.disabled = true;
      btnAi.textContent = '⏳ Merangkum Data...';
    }
    if (statusEl && manualTrigger) {
      statusEl.style.display = 'block';
      statusEl.textContent = '✨ AI sedang memindai data NPS (< 8), Google Review (★1–3), dan tren bulanan...';
    }

    const [icareJson, grevSnap, grevStatic, npsJson] = await Promise.all([
      fetchJsonSafe('../data/cr_icare_data.json'),
      fetchJsonSafe('/api/market-issues?__snapshot=1&key=cr_google_review'),
      fetchJsonSafe('../data/cr_google_review.json'),
      fetchJsonSafe('../data/cr_nps_data.json')
    ]);

    const existingKeys = new Set(plans.map(p => p.aiKey).filter(Boolean));
    const candidates = [];
    let scannedCount = 0;

    // 1. Scan ICare / NPS reviews where score < 8
    const icareReviews = (icareJson && Array.isArray(icareJson.reviews)) ? icareJson.reviews : [];
    scannedCount += icareReviews.length;
    const lowNpsGroups = {};
    icareReviews.forEach(r => {
      const sc = Number(r.score);
      if (!isNaN(sc) && sc < 8) {
        const isSales = String(r.serviceType || '').toLowerCase().includes('sales');
        const src = isSales ? 'NPS Showroom' : 'NPS Bengkel';
        const voice = [r.reason, r.suggestion].filter(x => x && x !== '-' && x !== '.').join(' — ');
        const theme = classifyVoice(voice);
        const gKey = `ai-nps-${isSales ? 'sr' : 'gr'}-${theme.key}`;
        if (!lowNpsGroups[gKey]) {
          lowNpsGroups[gKey] = { src, theme, scores: [], customers: [], voices: [], date: r.date || new Date().toISOString().slice(0, 10) };
        }
        lowNpsGroups[gKey].scores.push(sc);
        if (r.customerName) lowNpsGroups[gKey].customers.push(`${r.customerName} (Skor ${sc})`);
        if (voice) lowNpsGroups[gKey].voices.push(voice);
      }
    });

    Object.entries(lowNpsGroups).forEach(([gKey, g]) => {
      if (existingKeys.has(gKey)) return;
      const sampleVoices = g.voices.slice(0, 2).join(' | ');
      const sampleCust = g.customers.slice(0, 3).join(', ') + (g.customers.length > 3 ? ` (+${g.customers.length - 3} lainnya)` : '');
      candidates.push({
        id: `nps-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        aiKey: gKey,
        aiGenerated: true,
        date: String(g.date).slice(0, 10) || new Date().toISOString().slice(0, 10),
        source: g.src,
        customer: `${g.theme.label} (${g.scores.length} NPS < 8)`,
        issue: `Rangkuman AI dari ${sampleCust}: ${sampleVoices || 'Skor NPS di bawah 8.'}`,
        rootCause: g.theme.rootCause,
        plan: g.theme.plan,
        pic: g.theme.pic,
        status: 'Planned'
      });
    });

    // 2. Scan Google Reviews (rating <= 3)
    const grevData = (grevSnap && grevSnap.data && Array.isArray(grevSnap.data.reviews)) ? grevSnap.data : grevStatic;
    const grevList = (grevData && Array.isArray(grevData.reviews)) ? grevData.reviews : [];
    scannedCount += grevList.length;
    const lowGrevGroups = {};
    grevList.forEach(r => {
      const rt = Number(r.rating ?? r.Rating ?? 5);
      const txt = String(r.text || r.comment || r.ulasan || '').trim();
      if (!isNaN(rt) && rt <= 3 && txt) {
        const theme = classifyVoice(txt);
        const gKey = `ai-grev-${theme.key}`;
        if (!lowGrevGroups[gKey]) {
          lowGrevGroups[gKey] = { theme, authors: [], texts: [], ratings: [] };
        }
        lowGrevGroups[gKey].ratings.push(rt);
        if (r.author) lowGrevGroups[gKey].authors.push(`${r.author} (★${rt})`);
        lowGrevGroups[gKey].texts.push(txt.slice(0, 110));
      }
    });

    Object.entries(lowGrevGroups).forEach(([gKey, g]) => {
      if (existingKeys.has(gKey)) return;
      const sampleAuth = g.authors.slice(0, 3).join(', ') + (g.authors.length > 3 ? ` (+${g.authors.length - 3} lainnya)` : '');
      const sampleTxt = g.texts.slice(0, 2).join(' | ');
      candidates.push({
        id: `nps-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        aiKey: gKey,
        aiGenerated: true,
        date: new Date().toISOString().slice(0, 10),
        source: 'Google Review ★1–3',
        customer: `${g.theme.label} (${g.ratings.length} Ulasan ★1–3)`,
        issue: `Rangkuman AI Google Review (${sampleAuth}): "${sampleTxt}"`,
        rootCause: g.theme.rootCause,
        plan: g.theme.plan,
        pic: g.theme.pic,
        status: 'Planned'
      });
    });

    // 3. Scan Monthly NPS < 85
    const monthlyNps = (npsJson && Array.isArray(npsJson.monthlyNps)) ? npsJson.monthlyNps : [];
    monthlyNps.forEach(m => {
      const bNps = m.branch && m.branch.nps;
      if (bNps !== null && bNps !== undefined && Number(bNps) < 85) {
        const gKey = `ai-monthly-${m.month}`;
        if (existingKeys.has(gKey)) return;
        candidates.push({
          id: `nps-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          aiKey: gKey,
          aiGenerated: true,
          date: new Date().toISOString().slice(0, 10),
          source: 'NPS Showroom & Bengkel',
          customer: `Branch NPS ${m.month} (${bNps} < Target 85)`,
          issue: `Rangkuman AI: Skor Branch NPS bulan ${m.month} tercatat ${bNps} (di bawah target 85).`,
          rootCause: 'Adanya responden Passive/Detractor pada periode berjalan yang menurunkan indeks promotor.',
          plan: 'Audit daftar responden bulan terkait & lakukan recovery call oleh CR Coordinator dalam 2x24 jam.',
          pic: 'CR Coordinator & Kacab',
          status: 'Planned'
        });
      }
    });

    if (candidates.length > 0) {
      plans = [...candidates, ...plans];
      await persist();
      renderTable();
    }

    if (btnAi) {
      btnAi.disabled = false;
      btnAi.textContent = '✨ Rangkum Otomatis AI';
    }
    if (statusEl && (manualTrigger || candidates.length > 0)) {
      statusEl.style.display = 'block';
      statusEl.textContent = candidates.length > 0
        ? `✨ AI merangkum ${candidates.length} tema perbaikan baru dari ${scannedCount} data NPS (< 8) & Google Review (★1–3).`
        : `✓ AI telah memeriksa ${scannedCount} data NPS (< 8) & Google Review (★1–3): seluruh temuan sudah terangkum di tabel.`;
    }
  }

  function bindEvents() {
    const addBtn = document.getElementById('cr-imp-btn-add');
    const cancelBtn = document.getElementById('cr-imp-btn-cancel');
    const saveBtn = document.getElementById('cr-imp-btn-save');
    const formWrap = document.getElementById('cr-imp-form-wrap');

    if (addBtn) {
      addBtn.addEventListener('click', () => {
        editingId = null;
        document.getElementById('cr-imp-form-title').textContent = 'TAMBAH NPS IMPROVEMENT PLAN';
        document.getElementById('cr-imp-date').value = new Date().toISOString().slice(0, 10);
        document.getElementById('cr-imp-source').value = 'NPS Showroom';
        document.getElementById('cr-imp-customer').value = '';
        document.getElementById('cr-imp-issue').value = '';
        document.getElementById('cr-imp-root').value = '';
        document.getElementById('cr-imp-plan').value = '';
        document.getElementById('cr-imp-pic').value = '';
        document.getElementById('cr-imp-status').value = 'Planned';
        const kacabEl = document.getElementById('cr-imp-kacab');
        if (kacabEl) kacabEl.value = 'false';
        formWrap.style.display = 'block';
      });
    }

    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        editingId = null;
        formWrap.style.display = 'none';
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const date = document.getElementById('cr-imp-date').value || new Date().toISOString().slice(0, 10);
        const source = document.getElementById('cr-imp-source').value;
        const customer = document.getElementById('cr-imp-customer').value.trim();
        const issue = document.getElementById('cr-imp-issue').value.trim();
        const rootCause = document.getElementById('cr-imp-root').value.trim();
        const plan = document.getElementById('cr-imp-plan').value.trim();
        const pic = document.getElementById('cr-imp-pic').value.trim();
        const status = document.getElementById('cr-imp-status').value;
        const kacabEl = document.getElementById('cr-imp-kacab');
        const kacabApproved = kacabEl ? kacabEl.value === 'true' : false;

        if (!issue || !plan) {
          window.alert('Keluhan/Isu dan Rencana Perbaikan wajib diisi.');
          return;
        }

        if (editingId) {
          const item = plans.find((x) => x.id === editingId);
          if (item) {
            item.date = date;
            item.source = source;
            item.customer = customer || '-';
            item.issue = issue;
            item.rootCause = rootCause || '-';
            item.plan = plan;
            item.pic = pic || '-';
            item.status = kacabApproved ? 'Done' : status;
            item.kacabApproved = kacabApproved;
            item.kacabApprovedAt = kacabApproved ? (item.kacabApprovedAt || new Date().toISOString().slice(0, 10)) : '';
          }
        } else {
          plans.unshift({
            id: `nps-imp-${Date.now()}`,
            date,
            source,
            customer: customer || '-',
            issue,
            rootCause: rootCause || '-',
            plan,
            pic: pic || '-',
            status: kacabApproved ? 'Done' : status,
            kacabApproved,
            kacabApprovedAt: kacabApproved ? new Date().toISOString().slice(0, 10) : ''
          });
        }

        editingId = null;
        formWrap.style.display = 'none';
        persist();
        renderTable();
      });
    }
  }

  function init() {
    const container = document.getElementById('cr-nps-improvement-section');
    if (!container || initialized) return;
    initialized = true;

    loadLocal();
    pruneExpiredPlans();
    container.innerHTML = buildShell();
    bindEvents();
    renderTable();
    fetchServer();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
