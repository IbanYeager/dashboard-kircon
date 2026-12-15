// Vercel Serverless Function: /api/ar-data
// Fetches live data from Google Spreadsheet Master (AR Showroom & AR Bengkel)
const https = require('https');
const { hasDatabase, getSnapshot } = require('../lib/db');

const FINANCE_SHEET_ID = '1t9wzKG6-Fia6I61FiV_dAtkUw2_vTc_rMPzCWe7yZ7g';
const FALLBACK_SHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';

function fetchUrlText(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        return https.get(res.headers.location, (res2) => {
          let data = '';
          res2.on('data', chunk => data += chunk);
          res2.on('end', () => resolve(data));
        }).on('error', reject);
      }
      if (res.statusCode >= 400) return reject(new Error('HTTP ' + res.statusCode));
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

async function fetchCsv(gid, fallbackGid) {
  const primaryUrl = `https://docs.google.com/spreadsheets/d/${FINANCE_SHEET_ID}/export?format=csv&gid=${gid}`;
  try {
    const text = await fetchUrlText(primaryUrl);
    if (text && !/^\s*<!doctype|^\s*<html/i.test(text)) return text;
  } catch (_) {}
  const fbUrl = `https://docs.google.com/spreadsheets/d/${FALLBACK_SHEET_ID}/export?format=csv&gid=${fallbackGid || gid}`;
  return fetchUrlText(fbUrl);
}

function parseCsv(text) {
  const lines = text.split('\r\n').join('\n').split('\n');
  const result = [];
  for (let line of lines) {
    if (!line.trim()) continue;
    const row = [];
    let insideQuote = false;
    let entry = '';
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (insideQuote && line[i+1] === '"') {
          entry += '"';
          i++;
        } else {
          insideQuote = !insideQuote;
        }
      } else if (c === ',' && !insideQuote) {
        row.push(entry.trim());
        entry = '';
      } else {
        entry += c;
      }
    }
    row.push(entry.trim());
    result.push(row);
  }
  return result;
}

function cleanNum(val) {
  if (!val || val === '-' || val === '') return 0;
  const cleaned = val.replace(/\./g, '').replace(/,/g, '.').replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

function fetchRawUrl(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    if (maxRedirects <= 0) return reject(new Error('Too many redirects'));
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        return resolve(fetchRawUrl(res.headers.location, maxRedirects - 1));
      }
      if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
      res.on('error', reject);
    }).on('error', reject);
  });
}

function parseMultilineCsv(text) {
  const rows = [];
  let row = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const n = text[i + 1];
    if (c === '"') {
      if (inQ && n === '"') {
        cur += '"';
        i++;
      } else {
        inQ = !inQ;
      }
    } else if (c === ',' && !inQ) {
      row.push(cur.trim());
      cur = '';
    } else if ((c === '\r' || c === '\n') && !inQ) {
      if (c === '\r' && n === '\n') i++;
      row.push(cur.trim());
      if (row.some(x => x.length > 0)) rows.push(row);
      row = [];
      cur = '';
    } else {
      cur += c;
    }
  }
  if (cur.length > 0 || row.length > 0) {
    row.push(cur.trim());
    if (row.some(x => x.length > 0)) rows.push(row);
  }
  return rows;
}

const MONTH_NAME_TO_NUM = {
  jan: 1, january: 1, januari: 1,
  feb: 2, february: 2, februari: 2,
  mar: 3, march: 3, maret: 3,
  apr: 4, april: 4,
  may: 5, mei: 5,
  jun: 6, june: 6, juni: 6,
  jul: 7, july: 7, juli: 7,
  aug: 8, august: 8, agustus: 8, agt: 8, agu: 8,
  sep: 9, september: 9,
  oct: 10, october: 10, oktober: 10, okt: 10,
  nov: 11, november: 11,
  dec: 12, december: 12, desember: 12, des: 12
};

function parseBookingDate(rawStr, tglHint, blnHint, thnHint) {
  const s = (rawStr || '').trim();
  if (!s) return null;
  const slashM = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (slashM) {
    const p1 = parseInt(slashM[1], 10);
    const p2 = parseInt(slashM[2], 10);
    let yr = parseInt(slashM[3], 10);
    if (yr < 100) yr += 2000;
    let month, day;
    if (p1 > 12) {
      day = p1;
      month = p2;
    } else if (p2 > 12) {
      month = p1;
      day = p2;
    } else {
      const tHintNum = parseInt(tglHint, 10);
      const bHintNum = MONTH_NAME_TO_NUM[(blnHint || '').toLowerCase().trim()] || parseInt(blnHint, 10);
      if (bHintNum && tHintNum && p1 === tHintNum && p2 === bHintNum && p1 !== p2) {
        day = p1;
        month = p2;
      } else {
        // Sheet uses US MM/DD/YYYY locale by default
        month = p1;
        day = p2;
      }
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && yr >= 2020) {
      return `${yr}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  const isoM = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (isoM) {
    return `${isoM[1]}-${String(isoM[2]).padStart(2, '0')}-${String(isoM[3]).padStart(2, '0')}`;
  }
  return null;
}

let bookingCalCache = null;
let bookingCalCacheTime = 0;

async function handleBookingCalendar(req, res) {
  const forceRefresh = req.query && (req.query.refresh === '1' || req.query.sync === 'true');
  const now = Date.now();
  if (!forceRefresh && bookingCalCache && (now - bookingCalCacheTime < 60 * 1000)) {
    return res.status(200).json(bookingCalCache);
  }
  const url = 'https://docs.google.com/spreadsheets/d/1b60d-JO50LU4KyywuULokmDIU7z3Ts_1/export?format=csv&gid=1751906512';
  const csv = await fetchRawUrl(url);
  const rows = parseMultilineCsv(csv);
  let headerIdx = rows.findIndex(r => r.some(c => c.toLowerCase().includes('no polisi')) && r.some(c => c.toLowerCase().includes('tanggal booking')));
  if (headerIdx < 0) headerIdx = 1;
  const headers = rows[headerIdx].map(h => h.replace(/\s+/g, ' ').trim().toLowerCase());
  const col = (kw) => headers.findIndex(h => h.includes(kw));

  const iPic = col('pic booking');
  const iTipe = col('tipe booking');
  const iNopol = col('no polisi');
  const iFrom = col('booking from');
  const iNama = col('nama pelanggan');
  const iModel = col('tipe kendaraan');
  const iPerbaikan = col('tipe perbaikan');
  const iKeluhan = col('keluhan');
  const iTglBook = col('tanggal booking');
  const iJam = col('jam booking');
  const iResched = col('tanggal reschedule');
  const iCancel = col('cancel/ reschedule');
  const iStatus = col('status kedatangan');
  const iWa = col('nomer wa');
  const iTgl = headers.lastIndexOf('tgl');
  const iBln = headers.lastIndexOf('bulan');
  const iThn = headers.lastIndexOf('tahun');

  const records = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    const nopol = (r[iNopol] || '').trim();
    const nama = (r[iNama] || '').trim();
    if (!nopol && !nama) continue;

    const rawResched = iResched >= 0 ? (r[iResched] || '').trim() : '';
    const rawTglBook = iTglBook >= 0 ? (r[iTglBook] || '').trim() : '';
    const dateStr = parseBookingDate(rawResched, r[iTgl], r[iBln], r[iThn]) || parseBookingDate(rawTglBook, r[iTgl], r[iBln], r[iThn]);
    if (!dateStr) continue;
    const yr = parseInt(dateStr.slice(0, 4), 10);
    if (yr < 2026) continue;

    records.push({
      date: dateStr,
      jam: (r[iJam] || '').trim(),
      nopol: nopol || '-',
      nama: nama || '-',
      model: (r[iModel] || '').trim(),
      tipe: (r[iTipe] || '').trim(),
      from: (r[iFrom] || '').trim(),
      pic: (r[iPic] || '').trim(),
      perbaikan: (r[iPerbaikan] || '').trim(),
      keluhan: (r[iKeluhan] || '').trim(),
      cancel: iCancel >= 0 ? (r[iCancel] || '').trim() : '',
      status: iStatus >= 0 ? (r[iStatus] || '').trim() : '',
      wa: iWa >= 0 ? (r[iWa] || '').trim() : ''
    });
  }

  const payload = {
    success: true,
    source: 'Google Sheet Booking Service (GID: 1751906512)',
    last_updated: new Date().toISOString(),
    total_records: records.length,
    records
  };
  bookingCalCache = payload;
  bookingCalCacheTime = now;
  return res.status(200).json(payload);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'POST' || (req.url && req.url.includes('monitoring=1')) || (req.query && req.query.monitoring === '1')) {
    return require('../lib/ar_monitoring_handler')(req, res);
  }

  if (req.query && req.query.type === 'booking-calendar') {
    try {
      return await handleBookingCalendar(req, res);
    } catch (errBook) {
      console.error('Booking Calendar API error:', errBook);
      return res.status(500).json({ success: false, error: errBook.message });
    }
  }

  try {
    const [showroomRaw, bengkelRaw] = await Promise.all([
      fetchCsv('266801233', '1304926310'),
      fetchCsv('1356142208', '812990235')
    ]);

    // 1. Process Showroom (matches gid=1304926310: NO, Inv/CN No, Transaction Date, Due Date, DO No, Customer, Sales Person, Financing Company, Keterangan, Monitoring Kacab)
    const SALES_TO_SPV = {
      'RAHMAWATI': 'FERYANTO', 'REGYAWAN KURNIA': 'FERYANTO', 'JAJANG NURJAMAN': 'FERYANTO',
      'DENI ALFIAN': 'FERYANTO', 'ERICK JANUAR LISAPALY': 'FERYANTO', 'GALIH HARISTIANTO': 'FERYANTO',
      'ISNA NURHAYATI': 'FERYANTO', 'KHARISMA GALIH PUTRA': 'FERYANTO', 'YANI ANDRIYANI': 'FERYANTO',
      'WENDI KANDAYAN': 'FERYANTO', 'RIZAL SAEPUL ROHMAN': 'FERYANTO', 'REZA PAHLEVI PUTRA PRIBADI': 'FERYANTO',
      'NOFIA NURIFAH': 'FERYANTO', 'FREDERICK NEO KAIAMAN': 'FERYANTO', 'FANI PERMANI': 'FERYANTO',
      'JUARNA KARMAN PUTRA': 'FERYANTO', 'DADAN DARMADI': 'FERYANTO', 'SENOAJI': 'FERYANTO',
      'INDAH PITALOKA': 'ALVIN', 'RIZKI RISMAWAN': 'ALVIN', 'MUHAMMAD FADIL FAHMI RUSTANDI': 'ALVIN',
      'ANDRI JAYA LAKSANA': 'ALVIN', 'ARDIAN PURNAMA': 'ALVIN', 'DADI SOBARI': 'ALVIN',
      'DENO': 'ALVIN', 'DERI NURSANDI': 'ALVIN', 'YENI': 'ALVIN',
      'NOVA KHAIRUNNISA SUMARNA': 'ALVIN', 'TOPIK HIDAYAT': 'ALVIN', 'ERI SISWANTO': 'ALVIN',
      'REVALDO PANJAITAN': 'ALVIN', 'FADHIL MUHAMMAD': 'ALVIN', 'LUVITA DAMAYANTI': 'ALVIN',
      'SHOVIA SYAFANY': 'RIVA', 'GIYONO': 'RIVA', 'RIDWAN MUSTOFA': 'RIVA', 'RIDWAN EFENDI': 'RIVA',
      'RIDWAN DWI AZHARI': 'RIVA', 'AGUS SUPARMAN': 'RIVA', 'BADII ADITIA': 'RIVA'
    };

    const showroomRows = parseCsv(showroomRaw);
    let showroomHeaderIdx = -1;
    let detectedAsOfDate = '25 November 2026';
    for (let i = 0; i < showroomRows.length; i++) {
      const rowText = (showroomRows[i] || []).join(' ').trim();
      const dateMatch = rowText.match(/TGL\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4})/i);
      if (dateMatch) {
        detectedAsOfDate = dateMatch[1].replace(/\s+/g, ' ').trim();
      }
      if (showroomRows[i][0] === 'NO' || (showroomRows[i][1] && showroomRows[i][1].includes('Inv'))) {
        showroomHeaderIdx = i;
        break;
      }
    }

    const srHdrs = (showroomRows[showroomHeaderIdx] || []).map(h => String(h || '').toLowerCase().trim());
    const findCol = (exact, partial) => {
      const i = srHdrs.findIndex(h => h === exact);
      return i >= 0 ? i : srHdrs.findIndex(h => h.includes(partial));
    };
    const iFin = findCol('financing company', 'financing company');
    const iInvAmt = findCol('invoice amount', 'invoice amount');
    const iFinBal = findCol('financing company balance', 'financing company balance');
    const iBal = findCol('balance', 'balance');
    const iKet = findCol('keterangan', 'keterangan');
    const iMon = findCol('monitoring kacab', 'monitoring');

    const showroomData = [];
    for (let i = showroomHeaderIdx + 1; i < showroomRows.length; i++) {
      const r = showroomRows[i];
      if (!r[1] || r[1] === '') continue;

      const salesName = (r[6] || '-').trim();
      const salesUpper = salesName.toUpperCase();
      let spv = SALES_TO_SPV[salesUpper] || '';
      if (!spv) {
        for (const [k, v] of Object.entries(SALES_TO_SPV)) {
          if (salesUpper.includes(k) || k.includes(salesUpper)) { spv = v; break; }
        }
      }
      if (!spv) spv = 'CABANG';

      const financing = (iFin >= 0 ? r[iFin] : r[7]) || 'TUNAI / DIRECT';
      const ket = (iKet >= 0 ? r[iKet] : r[14]) || '-';
      const monKacab = (iMon >= 0 ? r[iMon] : '') || '-';

      showroomData.push({
        no: parseInt(r[0], 10) || (showroomData.length + 1),
        inv_no: r[1],
        trans_date: r[2],
        due_date: r[3],
        tgl_transaksi: r[2],
        jatuh_tempo: r[3],
        do_no: r[4] || '-',
        customer: r[5] || '-',
        sales_person: salesName,
        spv: spv,
        spv_display: spv === 'FERYANTO' ? 'Tim Feryanto' : spv === 'ALVIN' ? 'Tim Alvin' : spv === 'RIVA' ? 'Tim Riva' : 'Cabang',
        leasing: financing || 'TUNAI / DIRECT',
        inv_amount: iInvAmt >= 0 ? cleanNum(r[iInvAmt]) : 0,
        leasing_balance: iFinBal >= 0 ? cleanNum(r[iFinBal]) : 0,
        balance: iBal >= 0 ? cleanNum(r[iBal]) : 0,
        keterangan: ket || '-',
        monitoring_kacab: monKacab || '-'
      });
    }

    const showroomBySpv = {
      FERYANTO: { count: 0, inv_amount: 0, leasing_balance: 0, balance: 0 },
      ALVIN: { count: 0, inv_amount: 0, leasing_balance: 0, balance: 0 },
      RIVA: { count: 0, inv_amount: 0, leasing_balance: 0, balance: 0 },
      CABANG: { count: 0, inv_amount: 0, leasing_balance: 0, balance: 0 }
    };

    showroomData.forEach(r => {
      if (showroomBySpv[r.spv]) {
        showroomBySpv[r.spv].count++;
        showroomBySpv[r.spv].inv_amount += r.inv_amount;
        showroomBySpv[r.spv].leasing_balance += r.leasing_balance;
        showroomBySpv[r.spv].balance += r.balance;
      }
      showroomBySpv.CABANG.count++;
      showroomBySpv.CABANG.inv_amount += r.inv_amount;
      showroomBySpv.CABANG.leasing_balance += r.leasing_balance;
      showroomBySpv.CABANG.balance += r.balance;
    });

    // 2. Process Bengkel
    const bengkelRows = parseCsv(bengkelRaw);
    let bengkelHeaderIdx = -1;
    for (let i = 0; i < bengkelRows.length; i++) {
      if (bengkelRows[i][2]?.includes('Inv') || bengkelRows[i][0] === 'BU') {
        bengkelHeaderIdx = i;
        break;
      }
    }

    const bkHdrs = (bengkelHeaderIdx >= 0 && bengkelRows[bengkelHeaderIdx])
      ? bengkelRows[bengkelHeaderIdx].map(h => String(h || '').toLowerCase().trim())
      : [];
    const iBkMon = bkHdrs.findIndex(h => h.includes('monitoring kacab') || h.includes('monitoring'));

    const bengkelData = [];
    for (let i = bengkelHeaderIdx + 1; i < bengkelRows.length; i++) {
      const r = bengkelRows[i];
      if (!r[2] || r[2] === '' || String(r[2]).toLowerCase().includes('inv') || String(r[13] || '').toUpperCase().includes('KATAGORI')) continue;

      const agingCat = (r[13] || 'Not Overdue').trim();
      const bkMonKacab = (iBkMon >= 0 ? r[iBkMon] : '') || '-';
      bengkelData.push({
        bu: r[0],
        reversing: r[1],
        inv_no: r[2],
        trans_date: r[3],
        due_date: r[4],
        tgl_transaksi: r[3],
        jatuh_tempo: r[4],
        plate_no: r[5] || '-',
        no_polisi: r[5] || '-',
        cust_no: r[6] || '-',
        customer: r[7] || '-',
        inv_amount: cleanNum(r[8]),
        total_receipt: cleanNum(r[9]),
        balance: cleanNum(r[10]),
        remark: r[11] || '-',
        aging_overdue: parseInt(r[12], 10) || 0,
        kategori_aging: agingCat,
        aging_category: agingCat,
        monitoring_kacab: bkMonKacab || '-'
      });
    }

    if (hasDatabase()) {
      try {
        const snap = await getSnapshot('ar_monitoring_kacab_v1');
        const ov = snap && snap.payload ? snap.payload : null;
        if (ov && typeof ov === 'object') {
          if (ov.showroom) {
            showroomData.forEach(item => {
              if (item.inv_no && ov.showroom[item.inv_no]) {
                item.monitoring_kacab = ov.showroom[item.inv_no];
              }
            });
          }
          if (ov.bengkel) {
            bengkelData.forEach(item => {
              if (item.inv_no && ov.bengkel[item.inv_no]) {
                item.monitoring_kacab = ov.bengkel[item.inv_no];
              }
            });
          }
        }
      } catch (_) {}
    }

    const bengkelByAging = {};
    let totalBengkelInv = 0;
    let totalBengkelBal = 0;
    bengkelData.forEach(r => {
      totalBengkelInv += r.inv_amount;
      totalBengkelBal += r.balance;
      const cat = r.kategori_aging;
      if (!bengkelByAging[cat]) bengkelByAging[cat] = { count: 0, balance: 0 };
      bengkelByAging[cat].count++;
      bengkelByAging[cat].balance += r.balance;
    });

    return res.status(200).json({
      meta: {
        last_updated: new Date().toISOString(),
        source_showroom: "Google Spreadsheet Master (Sheet: AR  shoowroom, GID: 1304926310)",
        source_bengkel: "Google Spreadsheet Master (Sheet: AR Bengkel , GID: 812990235)",
        as_of_date: detectedAsOfDate
      },
      showroom: {
        summary: showroomBySpv.CABANG,
        by_spv: {
          FERYANTO: showroomBySpv.FERYANTO,
          ALVIN: showroomBySpv.ALVIN,
          RIVA: showroomBySpv.RIVA
        },
        records: showroomData
      },
      bengkel: {
        summary: {
          count: bengkelData.length,
          inv_amount: totalBengkelInv,
          balance: totalBengkelBal
        },
        by_aging: bengkelByAging,
        records: bengkelData
      }
    });
  } catch (err) {
    console.error('AR API error:', err);
    // Fallback to static
    try {
      const fs = require('fs');
      const fallback = JSON.parse(fs.readFileSync('data/ar_data.json', 'utf8'));
      return res.status(200).json(fallback);
    } catch (e2) {
      return res.status(500).json({ error: err.message });
    }
  }
};
