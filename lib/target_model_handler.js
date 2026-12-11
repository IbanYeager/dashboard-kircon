const fs = require('fs');
const path = require('path');

const LOCAL_JSON = path.join(__dirname, '..', 'data', 'target_per_model.json');

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  try {
    if (fs.existsSync(LOCAL_JSON)) {
      const data = JSON.parse(fs.readFileSync(LOCAL_JSON, 'utf8'));
      return res.end(JSON.stringify({
        ...data,
        syncedAt: new Date().toISOString()
      }));
    }
    res.statusCode = 404;
    return res.end(JSON.stringify({ ok: false, error: 'target_per_model.json not found' }));
  } catch (err) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ ok: false, error: err.message }));
  }
};
