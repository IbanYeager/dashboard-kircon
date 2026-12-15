const SPREADSHEET_ID = '1fvam5FfR1AIKKmv68RGf0dKy2lNpUv-dWc7sbqAe4k4';
const GID_2025 = '2082103758';
const CSV_URL = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv&gid=${GID_2025}`;

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function toNum(v) {
  const s = String(v == null ? '' : v).replace(/%/g, '').replace(/\s+/g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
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
      return res.end(JSON.stringify({ ok: false, error: 'Failed to fetch gid=' + GID_2025 }));
    }
    const text = await resp.text();
    const rows = text.split(/\r?\n/).map(parseCsvLine);

    const kpis = {
      year: 2025,
      rsTotal: 774,
      rsTarget: 610,
      actualFoaUnits: 411,
      actualFoaPercent: 53,
      targetFoaUnits: 426,
      targetFoaPercent: 55
    };

    const sourcesRS = [];
    const sourcesFOA = [];
    const foa8 = [];

    let section = '';
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const c0 = String(r[0] || '').trim();
      const c1 = String(r[1] || '').trim();
      const c10 = String(r[10] || '').trim();
      const rowJoined = r.join(' ').toUpperCase();

      if (c0 === 'RS Total' && c1) kpis.rsTotal = toNum(c1);
      if (c0 === 'RS Target' && c1) kpis.rsTarget = toNum(c1);
      if (c0.startsWith('Aktual FOA OC (unit)') && c1) kpis.actualFoaUnits = toNum(c1);
      if (c0.startsWith('Aktual FOA OC (%)') && c1) kpis.actualFoaPercent = toNum(c1);
      if (c0.startsWith('Target FOA OC (unit)') && c1) kpis.targetFoaUnits = toNum(c1);
      if (c0.startsWith('Target FOA OC (%)') && c1) kpis.targetFoaPercent = toNum(c1);

      if (rowJoined.includes('RS PERFORMANCE 2025')) { section = 'RS'; continue; }
      if (rowJoined.includes('RS FOA PERFORMANCE 2025')) { section = 'FOA'; continue; }
      if (rowJoined.includes('RS FOA 8 FOKUS KECAMATAN')) { section = 'FOA8'; continue; }
      if (c0.toUpperCase().startsWith('30 KECAMATAN')) { section = 'DIST30'; continue; }

      if ((section === 'RS' || section === 'FOA') && ['RS', 'Digital', 'Referensi', 'R.O', 'Walk In', 'Database', 'Pameran'].includes(c10)) {
        const entry = {
          kpi: c10,
          targetCabang: toNum(r[11]),
          actualRyan: toNum(r[22]),
          actualAlvin: toNum(r[27]),
          actualRiva: toNum(r[32])
        };
        if (section === 'RS') {
          entry.actualRS = toNum(r[19]);
          sourcesRS.push(entry);
        } else {
          entry.targetFoa = toNum(r[11]);
          entry.actualFoa = toNum(r[19]);
          sourcesFOA.push(entry);
        }
      }

      if (section === 'FOA8' && c0 && !c0.toUpperCase().includes('KECAMATAN') && !c0.toUpperCase().includes('TOTAL')) {
        foa8.push({ name: c0.toUpperCase(), rs: toNum(c1) });
      }
    }

    return res.end(JSON.stringify({
      ok: true,
      source: `Google Spreadsheet gid=${GID_2025}`,
      syncedAt: new Date().toISOString(),
      summary2025: {
        kpis,
        sourcesRS,
        sourcesFOA,
        foa8
      }
    }));
  } catch (err) {
    clearTimeout(tid);
    res.statusCode = 500;
    return res.end(JSON.stringify({ ok: false, error: err.message }));
  }
};
