/**
 * GOOGLE REVIEW MODULE FOR CR DASHBOARD
 * Supports JSON / CSV / Excel (.xlsx) import + LocalStorage & Neon DB persistence + Charts
 */
(function () {
  'use strict';

  const LS_KEY = 'cr_google_review_data';
  const SNAPSHOT_URL = '/api/snapshot?key=cr_google_review';
  const MAPS_URL = 'https://www.google.com/maps/place/Tunas+Toyota+Kiara+Condong/@-6.934944,107.6341214,14z/data=!4m8!3m7!1s0x2e68e9001ac5ec15:0x785580f89cd09e50!8m2!3d-6.9445094!4d107.6424038!9m1!1b1!16s%2Fg%2F11y34wxmrl';
  const MONTHS_12 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];

  let reviewStore = { meta: { place_name: 'Tunas Toyota Kiara Condong', maps_url: MAPS_URL }, reviews: [] };
  let starFilter = 'all';
  let yearFilter = 'all';
  let timeFilter = 'all';
  let searchQuery = '';
  const charts = { dist: null, monthly: null };

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseRating(val) {
    if (typeof val === 'number') return Math.min(5, Math.max(1, Math.round(val)));
    const s = String(val || '').toUpperCase();
    const wordMap = { FIVE: 5, FOUR: 4, THREE: 3, TWO: 2, ONE: 1 };
    if (wordMap[s]) return wordMap[s];
    const m = s.match(/([1-5])(?:[.,]\d)?/);
    return m ? Number(m[1]) : 5;
  }

  function normalizeReviewRow(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const author = raw.author || raw.Author || raw.reviewer?.displayName || raw.nama || raw.Nama || raw.name || raw.Name || 'Pelanggan';
    const ratingRaw = raw.rating ?? raw.Rating ?? raw.starRating ?? raw.stars ?? raw.bintang ?? raw.Bintang ?? raw.score ?? 5;
    const date = raw.date || raw.Date || raw.createTime || raw.updateTime || raw.tanggal || raw.Tanggal || raw.time || '-';
    const text = raw.text || raw.Text || raw.comment || raw.Comment || raw.ulasan || raw.Ulasan || raw.review || raw.Review || '';
    const reply = raw.reply || raw.Reply || raw.reviewReply?.comment || raw.balasan || raw.Balasan || '';
    const photosRaw = raw.photos || raw.Photos || raw.foto || raw.Foto || raw.photo_urls || [];
    let photos = [];
    if (Array.isArray(photosRaw)) {
      photos = photosRaw.map(u => String(u || '').trim()).filter(u => /^https?:\/\//i.test(u));
    } else if (typeof photosRaw === 'string' && photosRaw.trim()) {
      photos = photosRaw.split(/[\s,;|\n]+/).map(u => u.trim()).filter(u => /^https?:\/\//i.test(u));
    }
    const rating = parseRating(ratingRaw);
    return {
      author: String(author).trim() || 'Pelanggan',
      rating,
      date: String(date).trim(),
      text: String(text).trim(),
      reply: String(reply).trim(),
      photos
    };
  }

  function extractMonthIdx(dateStr) {
    const s = String(dateStr || '').trim();
    if (!s || s === '-') return -1;
    const iso = s.match(/^(\d{4})-(\d{2})/);
    if (iso) return Number(iso[2]) - 1;
    const dmy = s.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
    if (dmy) return Number(dmy[2]) - 1;
    const lower = s.toLowerCase();
    const names = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
    const alt = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    for (let i = 0; i < 12; i++) {
      if (lower.includes(names[i]) || lower.includes(alt[i])) return i;
    }
    // Parse relative Indonesian/English Google Maps dates ("2 minggu lalu", "sebulan lalu", "2 bulan lalu", "3 days ago")
    const base = reviewStore?.meta?.updated_at ? new Date(reviewStore.meta.updated_at) : new Date();
    if (lower.includes('tahun') || lower.includes('year')) return -1; // > 1 year ago
    if (lower.includes('bulan') || lower.includes('month')) {
      const mNum = lower.includes('sebulan') || lower.startsWith('a ') ? 1 : (parseInt(lower.match(/\d+/)?.[0] || '1', 10));
      const d = new Date(base);
      d.setMonth(d.getMonth() - mNum);
      return d.getFullYear() === base.getFullYear() ? d.getMonth() : -1;
    }
    if (lower.includes('minggu') || lower.includes('week')) {
      const wNum = lower.includes('seminggu') || lower.startsWith('a ') ? 1 : (parseInt(lower.match(/\d+/)?.[0] || '1', 10));
      const d = new Date(base.getTime() - wNum * 7 * 86400000);
      return d.getFullYear() === base.getFullYear() ? d.getMonth() : -1;
    }
    if (lower.includes('hari') || lower.includes('day') || lower.includes('jam') || lower.includes('hour') || lower.includes('menit') || lower.includes('minute') || lower.includes('baru')) {
      return base.getMonth();
    }
    return -1;
  }

  async function loadReviewData() {
    const [dbSnap, staticData] = await Promise.all([
      fetch(SNAPSHOT_URL + '&v=' + Date.now(), { cache: 'no-store' })
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('../data/cr_google_review.json?v=' + Date.now(), { cache: 'no-store' })
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null)
    ]);

    let localData = null;
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) localData = JSON.parse(raw);
    } catch (e) {}

    const getTime = (o) => (o?.meta?.updated_at ? new Date(o.meta.updated_at).getTime() : 0);
    const candidates = [dbSnap, localData, staticData].filter(d => d && Array.isArray(d.reviews));
    candidates.sort((a, b) => getTime(b) - getTime(a));
    if (candidates[0]) reviewStore = candidates[0];
    return reviewStore;
  }

  function saveReviewData(data) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch (e) {}
    try {
      fetch(SNAPSHOT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      }).catch(() => {});
    } catch (e) {}
  }

  function renderKpis(reviews) {
    const total = reviews.length;
    const avg = total > 0 ? (reviews.reduce((s, r) => s + r.rating, 0) / total).toFixed(2) : '0.00';
    const star5 = reviews.filter(r => r.rating === 5).length;
    const low = reviews.filter(r => r.rating <= 3).length;
    const star5Pct = total > 0 ? ((star5 / total) * 100).toFixed(1) : '0.0';

    const elAvg = document.getElementById('gr-kpi-avg');
    const elTotal = document.getElementById('gr-kpi-total');
    const elStar5 = document.getElementById('gr-kpi-star5');
    const elLow = document.getElementById('gr-kpi-low');
    const elMeta = document.getElementById('gr-source-badge');

    if (elAvg) elAvg.textContent = total > 0 ? `${avg} ★` : '-';
    if (elTotal) elTotal.textContent = total.toLocaleString('id-ID');
    if (elStar5) elStar5.textContent = `${star5Pct}% (${star5})`;
    if (elLow) elLow.textContent = low.toLocaleString('id-ID');
    if (elMeta && reviewStore.meta) {
      const dt = reviewStore.meta.updated_at ? new Date(reviewStore.meta.updated_at).toLocaleString('id-ID') : '-';
      elMeta.textContent = `${reviewStore.meta.source || 'Belum ada data'} (${dt})`;
    }
  }

  function renderCharts(reviews) {
    if (typeof Chart === 'undefined') return;

    // 1. Star Distribution 5 -> 1
    const cDist = document.getElementById('chart-gr-distribution');
    if (cDist) {
      if (charts.dist) charts.dist.destroy();
      const counts = [5, 4, 3, 2, 1].map(st => reviews.filter(r => r.rating === st).length);
      charts.dist = new Chart(cDist, {
        type: 'bar',
        data: {
          labels: ['5 Bintang', '4 Bintang', '3 Bintang', '2 Bintang', '1 Bintang'],
          datasets: [{
            label: 'Jumlah Ulasan',
            data: counts,
            backgroundColor: ['#16a34a', '#22c55e', '#f59e0b', '#f97316', '#dc2626'],
            borderRadius: 6
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            datalabels: {
              formatter: v => v > 0 ? `${v} ulasan` : ''
            }
          },
          scales: { x: { beginAtZero: true } }
        }
      });
    }

    // 2. Monthly Count & Avg Rating (12 months Jan-Des)
    const cMonthly = document.getElementById('chart-gr-monthly');
    if (cMonthly) {
      if (charts.monthly) charts.monthly.destroy();
      const buckets = MONTHS_12.map(() => ({ count: 0, sum: 0 }));
      reviews.forEach(r => {
        const mi = extractMonthIdx(r.date);
        if (mi >= 0 && mi < 12) {
          buckets[mi].count++;
          buckets[mi].sum += r.rating;
        }
      });
      const counts = buckets.map(b => b.count);
      const avgs = buckets.map(b => (b.count > 0 ? Number((b.sum / b.count).toFixed(2)) : null));

      charts.monthly = new Chart(cMonthly, {
        type: 'bar',
        data: {
          labels: MONTHS_12,
          datasets: [
            {
              label: 'Jumlah Ulasan',
              data: counts,
              backgroundColor: 'rgba(37, 99, 235, 0.8)',
              borderRadius: 5,
              yAxisID: 'y'
            },
            {
              type: 'line',
              label: 'Rata-rata Rating (★)',
              data: avgs,
              borderColor: '#f59e0b',
              backgroundColor: '#f59e0b',
              borderWidth: 2.5,
              tension: 0.25,
              spanGaps: true,
              pointRadius: 4,
              yAxisID: 'y1'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, position: 'left' },
            y1: { min: 1, max: 5.2, position: 'right', grid: { drawOnChartArea: false } }
          }
        }
      });
    }
  }

  function parseReviewTime(dateStr) {
    const s = String(dateStr || '').trim();
    const base = reviewStore?.meta?.updated_at ? new Date(reviewStore.meta.updated_at) : new Date();
    const baseYear = base.getFullYear();
    if (!s || s === '-') return { year: null, month: -1, daysAgo: null };

    const iso = s.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
    if (iso) {
      const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3] || 1));
      return { year: Number(iso[1]), month: Number(iso[2]) - 1, daysAgo: Math.max(0, Math.round((base - d) / 86400000)) };
    }
    const dmy = s.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
    if (dmy) {
      let yr = Number(dmy[3]);
      if (yr < 100) yr += 2000;
      const d = new Date(yr, Number(dmy[2]) - 1, Number(dmy[1]));
      return { year: yr, month: Number(dmy[2]) - 1, daysAgo: Math.max(0, Math.round((base - d) / 86400000)) };
    }

    const lower = s.toLowerCase();
    const yrMatch = lower.match(/\b(20\d{2})\b/);
    const mIdx = extractMonthIdx(s);
    if (yrMatch) {
      const yr = Number(yrMatch[1]);
      return { year: yr, month: mIdx, daysAgo: null };
    }

    if (lower.includes('tahun') || lower.includes('year')) {
      const yNum = lower.includes('setahun') || lower.startsWith('a ') ? 1 : (parseInt(lower.match(/\d+/)?.[0] || '1', 10));
      return { year: baseYear - yNum, month: -1, daysAgo: yNum * 365 };
    }
    if (lower.includes('bulan') || lower.includes('month')) {
      const mNum = lower.includes('sebulan') || lower.startsWith('a ') ? 1 : (parseInt(lower.match(/\d+/)?.[0] || '1', 10));
      const d = new Date(base);
      d.setMonth(d.getMonth() - mNum);
      return { year: d.getFullYear(), month: d.getMonth(), daysAgo: mNum * 30 };
    }
    if (lower.includes('minggu') || lower.includes('week')) {
      const wNum = lower.includes('seminggu') || lower.startsWith('a ') ? 1 : (parseInt(lower.match(/\d+/)?.[0] || '1', 10));
      const d = new Date(base.getTime() - wNum * 7 * 86400000);
      return { year: d.getFullYear(), month: d.getMonth(), daysAgo: wNum * 7 };
    }
    if (lower.includes('hari') || lower.includes('day') || lower.includes('jam') || lower.includes('hour') || lower.includes('menit') || lower.includes('minute') || lower.includes('baru')) {
      return { year: baseYear, month: base.getMonth(), daysAgo: 1 };
    }
    return { year: null, month: mIdx, daysAgo: null };
  }

  function populateYearFilter(reviews) {
    const sel = document.getElementById('gr-year-filter');
    if (!sel) return;
    const years = new Set();
    reviews.forEach(r => {
      const info = parseReviewTime(r.date);
      if (info.year) years.add(info.year);
    });
    const sorted = [...years].sort((a, b) => b - a);
    const prev = yearFilter;
    sel.innerHTML = '<option value="all">Semua Tahun</option>' + sorted.map(y => `<option value="${y}">${y}</option>`).join('');
    if (prev !== 'all' && sorted.includes(Number(prev))) {
      sel.value = prev;
    } else {
      yearFilter = 'all';
      sel.value = 'all';
    }
  }

  function renderTable(reviews) {
    const tbody = document.getElementById('gr-reviews-tbody');
    if (!tbody) return;

    const filtered = reviews.filter(r => {
      if (starFilter === '5' && r.rating !== 5) return false;
      if (starFilter === '4' && r.rating !== 4) return false;
      if (starFilter === 'low' && r.rating > 3) return false;
      const tInfo = parseReviewTime(r.date);
      if (yearFilter !== 'all' && String(tInfo.year || '') !== yearFilter) return false;
      if (timeFilter !== 'all') {
        if (timeFilter === 'recent_week' && (tInfo.daysAgo === null || tInfo.daysAgo > 30)) {
          if (tInfo.daysAgo === null || tInfo.daysAgo > 28) return false;
        }
        if (timeFilter === 'recent_1m' && (tInfo.daysAgo === null || tInfo.daysAgo > 35)) return false;
        if (timeFilter === 'recent_3m' && (tInfo.daysAgo === null || tInfo.daysAgo > 95)) return false;
        if (timeFilter === 'recent_6m' && (tInfo.daysAgo === null || tInfo.daysAgo > 185)) return false;
        if (timeFilter === 'older_1y' && (tInfo.daysAgo === null || tInfo.daysAgo < 360)) return false;
        if (timeFilter.startsWith('m_')) {
          const targetM = Number(timeFilter.slice(2));
          if (tInfo.month !== targetM) return false;
        }
      }
      if (searchQuery) {
        const hay = `${r.author} ${r.text} ${r.reply} ${r.date}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; padding: 36px 16px; color: #64748b;">
            ${reviews.length === 0
              ? 'Belum ada data ulasan Google Review. Silakan klik <strong>Impor File (.json / .csv / .xlsx)</strong> di atas.'
              : 'Tidak ada ulasan yang cocok dengan filter.'}
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtered.slice(0, 300).map((r, idx) => {
      const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
      const badgeColor = r.rating >= 4 ? '#16a34a' : (r.rating === 3 ? '#d97706' : '#dc2626');
      const badgeBg = r.rating >= 4 ? '#dcfce7' : (r.rating === 3 ? '#fef3c7' : '#fee2e2');
      return `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 9px 10px; text-align: center; color: #64748b; font-size: 11.5px;">${idx + 1}</td>
          <td style="padding: 9px 12px; font-weight: 700; color: #0f172a; font-size: 12px;">${escapeHtml(r.author)}</td>
          <td style="padding: 9px 10px; white-space: nowrap;">
            <span style="display:inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 800; background: ${badgeBg}; color: ${badgeColor};">${stars} (${r.rating})</span>
          </td>
          <td style="padding: 9px 10px; color: #475569; font-size: 11.5px; white-space: nowrap;">${escapeHtml(r.date)}</td>
          <td style="padding: 9px 12px; color: #334155; font-size: 12px; line-height: 1.45;">
            ${r.text ? escapeHtml(r.text) : '<span style="color:#94a3b8;font-style:italic;">(Tanpa komentar teks)</span>'}
            ${Array.isArray(r.photos) && r.photos.length ? `<div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:6px; align-items:center;">${r.photos.map((url, pIdx) => `<button type="button" class="gr-photo-thumb-btn" data-photos="${escapeHtml(JSON.stringify(r.photos))}" data-idx="${pIdx}" data-author="${escapeHtml(r.author)}" data-date="${escapeHtml(r.date)}" title="Lihat Foto ${pIdx + 1}" style="display:inline-flex; align-items:center; gap:5px; padding:3px 7px; border:1px solid #cbd5e1; border-radius:6px; background:#f8fafc; color:#0369a1; font-size:11px; font-weight:600; cursor:pointer;"><img src="${escapeHtml(url)}" alt="Foto ${pIdx + 1}" loading="lazy" style="width:28px; height:28px; object-fit:cover; border-radius:4px;"><span>Foto ${pIdx + 1}</span></button>`).join('')}</div>` : ''}
            ${r.reply ? `<div style="margin-top:6px; padding:6px 10px; background:#f8fafc; border-left:3px solid #2563eb; font-size:11px; color:#475569;"><strong>Balasan Dealer:</strong> ${escapeHtml(r.reply)}</div>` : ''}
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderAll() {
    const reviews = Array.isArray(reviewStore.reviews) ? reviewStore.reviews : [];
    populateYearFilter(reviews);
    renderKpis(reviews);
    renderCharts(reviews);
    renderTable(reviews);
  }

  async function handleFileImport(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    let parsedRows = [];

    if (ext === 'json') {
      const txt = await file.text();
      const json = JSON.parse(txt);
      const list = Array.isArray(json) ? json : (json.reviews || json.data || []);
      parsedRows = list.map(normalizeReviewRow).filter(Boolean);
    } else if (typeof XLSX !== 'undefined') {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
      parsedRows = rows.map(normalizeReviewRow).filter(Boolean);
    } else {
      throw new Error('Library SheetJS belum tersedia.');
    }

    if (parsedRows.length === 0) {
      throw new Error('Tidak ditemukan baris ulasan yang valid di file tersebut.');
    }

    // Deduplicate identical reviews
    const seen = new Set();
    parsedRows = parsedRows.filter(r => {
      const key = `${r.author}|${r.date}|${r.text.slice(0, 40)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    reviewStore = {
      meta: {
        place_name: 'Tunas Toyota Kiara Condong',
        maps_url: MAPS_URL,
        source: `Impor: ${file.name} (${parsedRows.length} ulasan)`,
        updated_at: new Date().toISOString()
      },
      reviews: parsedRows
    };
    saveReviewData(reviewStore);
    renderAll();
  }

  let lbState = { photos: [], idx: 0, author: '', date: '' };

  function toHighResUrl(url) {
    return String(url || '').replace(/=w\d+-h\d+[^"'\s]*/i, '=s1200');
  }

  function ensureLightbox() {
    let lb = document.getElementById('gr-photo-lightbox');
    if (lb) return lb;
    lb = document.createElement('div');
    lb.id = 'gr-photo-lightbox';
    lb.style.cssText = 'display:none; position:fixed; inset:0; z-index:99999; background:rgba(15,23,42,0.88); backdrop-filter:blur(4px); align-items:center; justify-content:center; padding:20px;';
    lb.innerHTML = `
      <div style="position:relative; max-width:920px; width:100%; background:#0f172a; border:1px solid rgba(255,255,255,0.15); border-radius:14px; overflow:hidden; box-shadow:0 24px 60px rgba(0,0,0,0.5);">
        <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 16px; border-bottom:1px solid rgba(255,255,255,0.1); color:#f8fafc;">
          <div>
            <div id="gr-lb-author" style="font-size:13.5px; font-weight:800;"></div>
            <div id="gr-lb-meta" style="font-size:11.5px; color:#94a3b8;"></div>
          </div>
          <button type="button" id="gr-lb-close" style="background:rgba(255,255,255,0.1); border:none; color:#fff; width:32px; height:32px; border-radius:8px; font-size:18px; cursor:pointer;">&times;</button>
        </div>
        <div style="position:relative; display:flex; align-items:center; justify-content:center; background:#020617; min-height:300px; max-height:75vh;">
          <button type="button" id="gr-lb-prev" style="position:absolute; left:12px; background:rgba(15,23,42,0.75); border:1px solid rgba(255,255,255,0.2); color:#fff; width:38px; height:38px; border-radius:999px; font-size:18px; cursor:pointer;">&#8249;</button>
          <img id="gr-lb-img" src="" alt="Foto Ulasan" style="max-width:100%; max-height:75vh; object-fit:contain; display:block;">
          <button type="button" id="gr-lb-next" style="position:absolute; right:12px; background:rgba(15,23,42,0.75); border:1px solid rgba(255,255,255,0.2); color:#fff; width:38px; height:38px; border-radius:999px; font-size:18px; cursor:pointer;">&#8250;</button>
        </div>
      </div>
    `;
    document.body.appendChild(lb);

    const close = () => { lb.style.display = 'none'; };
    lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
    lb.querySelector('#gr-lb-close').addEventListener('click', close);
    lb.querySelector('#gr-lb-prev').addEventListener('click', () => {
      if (!lbState.photos.length) return;
      lbState.idx = (lbState.idx - 1 + lbState.photos.length) % lbState.photos.length;
      renderLightbox();
    });
    lb.querySelector('#gr-lb-next').addEventListener('click', () => {
      if (!lbState.photos.length) return;
      lbState.idx = (lbState.idx + 1) % lbState.photos.length;
      renderLightbox();
    });
    document.addEventListener('keydown', (e) => {
      if (lb.style.display !== 'flex') return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') lb.querySelector('#gr-lb-prev').click();
      if (e.key === 'ArrowRight') lb.querySelector('#gr-lb-next').click();
    });
    return lb;
  }

  function renderLightbox() {
    const lb = ensureLightbox();
    const img = lb.querySelector('#gr-lb-img');
    const rawUrl = lbState.photos[lbState.idx] || '';
    img.onerror = () => { if (img.src !== rawUrl) img.src = rawUrl; };
    img.src = toHighResUrl(rawUrl);
    lb.querySelector('#gr-lb-author').textContent = lbState.author || 'Pelanggan';
    lb.querySelector('#gr-lb-meta').textContent = `${lbState.date || '-'} • Foto ${lbState.idx + 1} dari ${lbState.photos.length}`;
    const showNav = lbState.photos.length > 1 ? 'block' : 'none';
    lb.querySelector('#gr-lb-prev').style.display = showNav;
    lb.querySelector('#gr-lb-next').style.display = showNav;
    lb.style.display = 'flex';
  }

  function bindEvents() {
    const btnImport = document.getElementById('btn-import-gr');
    const fileInput = document.getElementById('gr-file-input');
    const btnCopyScript = document.getElementById('btn-copy-gr-script');
    const starSel = document.getElementById('gr-star-filter');
    const yearSel = document.getElementById('gr-year-filter');
    const timeSel = document.getElementById('gr-time-filter');
    const searchEl = document.getElementById('gr-search-input');

    if (btnImport && fileInput && !btnImport.dataset.bound) {
      btnImport.dataset.bound = '1';
      btnImport.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try {
          await handleFileImport(f);
          alert(`Berhasil mengimpor ${reviewStore.reviews.length} ulasan Google Review!`);
        } catch (err) {
          alert('Gagal mengimpor file Google Review: ' + err.message);
        } finally {
          fileInput.value = '';
        }
      });
    }

    if (btnCopyScript && !btnCopyScript.dataset.bound) {
      btnCopyScript.dataset.bound = '1';
      btnCopyScript.addEventListener('click', async () => {
        const snippet = `(async()=>{const getCards=()=>[...document.querySelectorAll('div[data-review-id]')];const findScroller=()=>{let el=getCards()[0];while(el&&el!==document.body){const st=getComputedStyle(el);if((st.overflowY==='auto'||st.overflowY==='scroll')&&el.scrollHeight>el.clientHeight)return el;el=el.parentElement;}return document.querySelector('div.m6QErb.DxyBCb.kA9KIf.dS8AEf')||document.querySelector('div.m6QErb.DxyBCb');};const pane=findScroller();if(!pane){alert('Buka tab Ulasan di Google Maps dulu!');return;}let prev=0,same=0;console.log('Mulai auto-scroll semua ulasan sampai mentok...');for(let i=0;i<2000;i++){const cards=getCards();if(cards.length)cards[cards.length-1].scrollIntoView({block:'end'});pane.scrollTop=pane.scrollHeight;await new Promise(r=>setTimeout(r,1000));const cur=new Set(getCards().map(e=>e.getAttribute('data-review-id'))).size;if(cur===prev){same++;pane.scrollTop=Math.max(0,pane.scrollHeight-500);await new Promise(r=>setTimeout(r,250));pane.scrollTop=pane.scrollHeight;const hasSpinner=!!pane.querySelector('.lXJj5c, [role="progressbar"]');if(same>=(hasSpinner?40:20))break;}else{same=0;prev=cur;}if(i%5===0)console.log('Loaded:',cur,'reviews...');}document.querySelectorAll('button.w8nwRe').forEach(b=>b.click());await new Promise(r=>setTimeout(r,500));const seen=new Set();const out=[];getCards().forEach(c=>{const id=c.getAttribute('data-review-id');if(!id||seen.has(id))return;seen.add(id);const a=c.querySelector('.d4r55')?.textContent?.trim()||'';if(!a)return;const r=(c.querySelector('span[role="img"]')?.getAttribute('aria-label')||'5').match(/[1-5]/)?.[0]||5;const d=c.querySelector('.rsqaWe')?.textContent?.trim()||'';const t=c.querySelector('.wiI7pd')?.textContent?.trim()||'';const rep=c.querySelector('.CDe7pd .wiI7pd')?.textContent?.trim()||'';const pSet=new Set();c.querySelectorAll('.KtCyie button, button.Tya61d, .KtCyie img').forEach(el=>{const bg=el.tagName==='IMG'?el.src:(el.style.backgroundImage||getComputedStyle(el).backgroundImage||'');const m=String(bg).match(/https?:[^"')\\s]+/);if(m)pSet.add(m[0]);});out.push({author:a,rating:Number(r),date:d,text:t,reply:rep,photos:[...pSet]});});const b=new Blob([JSON.stringify(out,null,2)],{type:'application/json'});const u=URL.createObjectURL(b);const l=document.createElement('a');l.href=u;l.download='google_reviews.json';l.click();console.log('Selesai! Total unik:',out.length);})();`;
        try {
          await navigator.clipboard.writeText(snippet);
          alert('Script Auto-Scroll semua ulasan sudah disalin!\n\nCara pakai:\n1. Di tab Google Maps Ulasan, tekan F12 -> Console -> Paste & Enter.\n2. Tunggu sebentar, script akan otomatis menggulir ke bawah sampai semua ulasan termuat.\n3. File google_reviews.json otomatis terunduh, lalu klik Impor Google Review di sini.');
        } catch (e) {
          prompt('Salin script ini ke Console Chrome (F12):', snippet);
        }
      });
    }

    if (starSel && !starSel.dataset.bound) {
      starSel.dataset.bound = '1';
      starSel.addEventListener('change', () => {
        starFilter = starSel.value;
        renderTable(reviewStore.reviews || []);
      });
    }

    if (yearSel && !yearSel.dataset.bound) {
      yearSel.dataset.bound = '1';
      yearSel.addEventListener('change', () => {
        yearFilter = yearSel.value || 'all';
        renderTable(reviewStore.reviews || []);
      });
    }

    if (timeSel && !timeSel.dataset.bound) {
      timeSel.dataset.bound = '1';
      timeSel.addEventListener('change', () => {
        timeFilter = timeSel.value || 'all';
        renderTable(reviewStore.reviews || []);
      });
    }

    if (searchEl && !searchEl.dataset.bound) {
      searchEl.dataset.bound = '1';
      searchEl.addEventListener('input', () => {
        searchQuery = String(searchEl.value || '').trim().toLowerCase();
        renderTable(reviewStore.reviews || []);
      });
    }

    const tbody = document.getElementById('gr-reviews-tbody');
    if (tbody && !tbody.dataset.lbBound) {
      tbody.dataset.lbBound = '1';
      tbody.addEventListener('click', (e) => {
        const btn = e.target.closest('.gr-photo-thumb-btn');
        if (!btn) return;
        try {
          const photos = JSON.parse(btn.dataset.photos || '[]');
          if (!photos.length) return;
          lbState = {
            photos,
            idx: parseInt(btn.dataset.idx || '0', 10) || 0,
            author: btn.dataset.author || 'Pelanggan',
            date: btn.dataset.date || '-'
          };
          renderLightbox();
        } catch (_) {}
      });
    }
  }

  async function init() {
    bindEvents();
    await loadReviewData();
    renderAll();
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-nav-link');
    if (btn && btn.getAttribute('data-target') === 'pane-cr-google-review') {
      init();
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    if (window.location.hash === '#pane-cr-google-review') {
      init();
    }
  });

  window.CrGoogleReview = { init, render: renderAll };
})();
