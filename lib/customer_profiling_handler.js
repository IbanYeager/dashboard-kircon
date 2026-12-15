const SPREADSHEET_ID = '1OZfxVhWvgGo2HVI8RQ8PwTiNXKcAnHp3SKCoSdCdeCQ';
const CSV_URL = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv`;

function parseCsvRows(text) {
  const rows = [];
  let curRow = [];
  let curField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        curField += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      curRow.push(curField);
      curField = '';
    } else if ((ch === '\r' || ch === '\n') && !inQuotes) {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      curRow.push(curField);
      if (curRow.some(c => c.trim() !== '')) rows.push(curRow);
      curRow = [];
      curField = '';
    } else {
      curField += ch;
    }
  }
  curRow.push(curField);
  if (curRow.some(c => c.trim() !== '')) rows.push(curRow);
  return rows;
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), 12000);
  try {
    const resp = await fetch(CSV_URL, { cache: 'no-store', signal: ctrl.signal });
    clearTimeout(tid);
    if (!resp.ok) {
      res.statusCode = 502;
      return res.end(JSON.stringify({ ok: false, error: 'Gagal mengambil sheet Customer Profiling' }));
    }
    const text = await resp.text();
    const rows = parseCsvRows(text);
    if (rows.length < 2) {
      return res.end(JSON.stringify({ ok: true, records: [], total: 0 }));
    }

    const records = [];
    for (let i = 1; i < rows.length; i++) {
      const c = rows[i];
      const customer = String(c[2] || '').trim();
      const sales = String(c[1] || '').trim();
      if (!customer && !sales) continue;
      records.push({
        no: records.length + 1,
        timestamp: String(c[0] || '').trim(),
        sales,
        customer,
        age: String(c[3] || '').trim(),
        job: String(c[4] || '').trim(),
        income: String(c[5] || '').trim(),
        expense: String(c[6] || '').trim(),
        gender: String(c[7] || '').trim(),
        phone: String(c[8] || '').trim(),
        distance: String(c[9] || '').trim(),
        address: String(c[10] || '').trim(),
        district: String(c[11] || '').trim(),
        hasNonToyota: String(c[12] || '').trim(),
        carCount: String(c[13] || '').trim(),
        car1Brand: String(c[14] || '').trim(),
        car1UserGen: String(c[15] || '').trim(),
        interestedModel: String(c[16] || '').trim(),
        payment: String(c[17] || '').trim(),
        motive: String(c[18] || '').trim(),
        spkStatus: String(c[19] || '').trim(),
        spkNo: String(c[20] || '').trim(),
        car1User: String(c[21] || '').trim(),
        car2UserGen: String(c[22] || '').trim(),
        car2Brand: String(c[23] || '').trim(),
        car2User: String(c[24] || '').trim()
      });
    }

    return res.end(JSON.stringify({
      ok: true,
      spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/edit?usp=sharing`,
      syncedAt: new Date().toISOString(),
      total: records.length,
      records
    }));
  } catch (err) {
    clearTimeout(tid);
    res.statusCode = 500;
    return res.end(JSON.stringify({ ok: false, error: err.message }));
  }
};
