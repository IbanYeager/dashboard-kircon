const https = require('https');
const fs = require('fs');
const path = require('path');
const db = require('../lib/db');

const SHEET_ID = '1uoGHpuueRZPJ5UJdzHa-w5pe0mYPdroYYZSaXt5rMZw';
const GID_ONE_ACCOUNT = '729429796';

function fetchUrl(url, maxRedirects = 5, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    if (maxRedirects <= 0) return reject(new Error('Too many redirects'));
    const req = https.get(url, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        return resolve(fetchUrl(res.headers.location, maxRedirects - 1, timeoutMs));
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      reject(new Error(`Timeout fetching ${url} after ${timeoutMs}ms`));
    });
  });
}

function parseCSVLine(text) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  result.push(cur.trim());
  return result;
}

const MONTH_NORM = {
  'jan': 'Jan', 'januari': 'Jan',
  'feb': 'Feb', 'februari': 'Feb',
  'mar': 'Mar', 'maret': 'Mar',
  'apr': 'Apr', 'april': 'Apr',
  'mei': 'May', 'may': 'May',
  'jun': 'Jun', 'juni': 'Jun',
  'jul': 'Jul', 'juli': 'Jul',
  'agu': 'Aug', 'ags': 'Aug', 'agustus': 'Aug', 'aug': 'Aug', 'august': 'Aug',
  'sep': 'Sep', 'september': 'Sep',
  'okt': 'Oct', 'oktober': 'Oct', 'oct': 'Oct',
  'nov': 'Nov', 'november': 'Nov',
  'des': 'Dec', 'desember': 'Dec', 'dec': 'Dec', 'december': 'Dec'
};

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const isSync = (req.query && (req.query.sync === 'true' || req.query.refresh === '1'));
  const cachePath = path.join(__dirname, '..', 'data', 'one_account_data.json');

  // 1. If not forced sync, prefer last synced snapshot from Neon Postgres DB (unless local cache is larger/newer)
  if (!isSync) {
    let fileCached = null;
    if (fs.existsSync(cachePath)) {
      try {
        fileCached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      } catch (err) {}
    }
    const dbSnap = await db.getSnapshot('one_account');
    const dbCount = (dbSnap && dbSnap.payload && Array.isArray(dbSnap.payload.records)) ? dbSnap.payload.records.length : 0;
    const fileCount = (fileCached && Array.isArray(fileCached.records)) ? fileCached.records.length : 0;
    if (dbCount > 0 && dbCount >= fileCount) {
      res.setHeader('X-Cache', 'DB-HIT');
      return res.status(200).json(dbSnap.payload);
    }
    if (fileCount > 0) {
      await db.saveSnapshot('one_account', fileCached, 'local_cache_sync');
      res.setHeader('X-Cache', 'FILE-HEAL');
      return res.status(200).json(fileCached);
    }
  }

  try {
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_ONE_ACCOUNT}`;
    const csv = await fetchUrl(url);
    const rawLines = csv.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);

    if (rawLines.length <= 1) {
      throw new Error('Empty One Account CSV returned from Google Sheet');
    }

    const header = parseCSVLine(rawLines[0]).map(h => h.trim().toUpperCase());
    const idxBulan = header.indexOf('BULAN');
    const idxOa = header.indexOf('ONE_ACCOUNT_ID');
    if (idxBulan === -1 || idxOa === -1) {
      throw new Error('Invalid CSV header returned from Google Sheet (sheet may be private)');
    }
    const idxVdo = header.indexOf('NVDO');
    const idxSpk = header.indexOf('NVSO_SPK');
    const idxChassis = header.indexOf('NOKA_CHASSIS');
    const idxDelivery = header.indexOf('TANGGAL_DELIVERY');
    const idxCustomer = header.indexOf('NAMA_KONSUMEN');
    const idxSales = header.indexOf('SALES_PERSON');
    const idxConsent = header.indexOf('STATUS_CONSENT');
    const idxStatus = header.indexOf('STATUS_REGISTRASI') !== -1 ? header.indexOf('STATUS_REGISTRASI') : header.indexOf('STATUS_INQUIRY');

    const records = [];
    const monthlyStats = {};

    let totalReg = 0;
    let totalPend = 0;

    for (let i = 1; i < rawLines.length; i++) {
      const parts = parseCSVLine(rawLines[i]);
      if (parts.length < 5) continue;

      const rawMonth = (parts[idxBulan] || '').trim().toLowerCase();
      const monthCode = MONTH_NORM[rawMonth] || 'Jan';
      const statusReg = (parts[idxStatus] || '').toUpperCase().includes('TERDAFTAR') ? 'TERDAFTAR' : 'BELUM DAFTAR';

      const rec = {
        id: parts[0] || String(i),
        month: monthCode,
        vdo: parts[idxVdo] || '',
        spk: parts[idxSpk] || '',
        chassis: parts[idxChassis] || '',
        delivery_date: parts[idxDelivery] || '',
        customer: parts[idxCustomer] || '',
        sales: parts[idxSales] || '',
        one_account_id: parts[idxOa] || '-',
        consent: parts[idxConsent] || 'DONE',
        status: statusReg
      };

      records.push(rec);

      if (!monthlyStats[monthCode]) {
        monthlyStats[monthCode] = { total_delivery: 0, registered: 0, pending: 0 };
      }
      monthlyStats[monthCode].total_delivery++;
      if (statusReg === 'TERDAFTAR') {
        monthlyStats[monthCode].registered++;
        totalReg++;
      } else {
        monthlyStats[monthCode].pending++;
        totalPend++;
      }
    }

    // Compute rates
    Object.keys(monthlyStats).forEach(m => {
      const s = monthlyStats[m];
      s.rate_percent = s.total_delivery > 0 ? +((s.registered / s.total_delivery) * 100).toFixed(1) : 0;
    });

    const totalDelivery = records.length;
    const ratePercent = totalDelivery > 0 ? +((totalReg / totalDelivery) * 100).toFixed(1) : 0;

    const payload = {
      meta: {
        source: 'Google Spreadsheet Live (9_ONE_ACCOUNT_ID)',
        sheet_id: SHEET_ID,
        gid: GID_ONE_ACCOUNT,
        last_updated: new Date().toISOString(),
        total_records: records.length
      },
      summary: {
        total_delivery: totalDelivery,
        registered: totalReg,
        pending: totalPend,
        rate_percent: ratePercent
      },
      monthly: monthlyStats,
      records: records
    };

    // Persist to Neon Postgres DB & local file cache safely
    const dbSaved = await db.saveSnapshot('one_account', payload, 'google_sheets');
    res.setHeader('X-DB-Saved', dbSaved ? 'true' : 'false');
    try {
      fs.writeFileSync(cachePath, JSON.stringify(payload, null, 2), 'utf8');
    } catch (eCache) {}

    return res.status(200).json(payload);
  } catch (error) {
    console.error('Error fetching One Account data from Google Sheets:', error);
    // Fallback to cache if available (and heal DB if corrupted)
    if (fs.existsSync(cachePath)) {
      try {
        const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
        await db.saveSnapshot('one_account', cached, 'local_cache_fallback');
        res.setHeader('X-Cache', 'FILE-FALLBACK');
        return res.status(200).json(cached);
      } catch (e) {}
    }
    return res.status(500).json({ error: error.message });
  }
};
