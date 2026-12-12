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
      const resp = await fetch('/api/market-issues');
      if (!resp.ok) return;
      const json = await resp.json();
      const srv = json && json.data && json.data.__nps_improvement__;
      if (srv && Array.isArray(srv.plans)) {
        plans = srv.plans;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ plans }));
        } catch (_) {}
        renderTable();
      }
    } catch (_) {}
  }

  async function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ plans }));
    } catch (_) {}
    try {
      await fetch('/api/market-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'nps_improvement_save',
          npsImprovement: { plans }
        })
      });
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
            <p style="margin:4px 0 0 0;font-size:12px;color:#64748b;">Dokumentasi rencana perbaikan atas Detractor NPS, keluhan ISS, dan ulasan Google Review ★1–3.</p>
          </div>
          <button type="button" id="cr-imp-btn-add"
            style="padding:7px 14px;font-size:12px;font-weight:700;border-radius:8px;background:#4f46e5;color:#ffffff;border:none;cursor:pointer;">
            + Tambah Improvement Plan
          </button>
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
      tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;padding:18px;color:#94a3b8;">Belum ada NPS Improvement Plan.</td></tr>';
      return;
    }

    tbody.innerHTML = plans.map((p) => `
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="padding:8px 10px;white-space:nowrap;color:#475569;">${escapeHtml(p.date)}</td>
        <td style="padding:8px 10px;font-weight:700;color:#1e40af;white-space:nowrap;">${escapeHtml(p.source)}</td>
        <td style="padding:8px 10px;font-weight:700;color:#0f172a;">${escapeHtml(p.customer)}</td>
        <td style="padding:8px 10px;color:#334155;">${escapeHtml(p.issue)}</td>
        <td style="padding:8px 10px;color:#475569;">${escapeHtml(p.rootCause)}</td>
        <td style="padding:8px 10px;color:#0f172a;font-weight:600;">${escapeHtml(p.plan)}</td>
        <td style="padding:8px 10px;color:#475569;white-space:nowrap;">${escapeHtml(p.pic)}</td>
        <td style="padding:8px 10px;"><span style="padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;${statusBadge(p.status)}">${escapeHtml(p.status)}</span></td>
        <td style="padding:8px 10px;text-align:right;white-space:nowrap;">
          <button type="button" data-cr-imp-edit="${escapeHtml(p.id)}" style="color:#4f46e5;font-weight:700;font-size:11.5px;background:none;border:none;cursor:pointer;margin-right:8px;">Edit</button>
          <button type="button" data-cr-imp-del="${escapeHtml(p.id)}" style="color:#dc2626;font-weight:700;font-size:11.5px;background:none;border:none;cursor:pointer;">Hapus</button>
        </td>
      </tr>
    `).join('');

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
            item.status = status;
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
            status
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
