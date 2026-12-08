const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = process.env.PORT || 8088;
const ROOT = path.resolve(__dirname);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xml': 'application/xml',
  '.csv': 'text/csv; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  let pathname = decodeURIComponent(parsedUrl.pathname);

  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  // API Routing (/api/*)
  if (pathname.startsWith('/api/')) {
    const apiName = pathname.replace('/api/', '').split('/')[0].replace('.js', '');
    const apiFile = path.join(ROOT, 'api', `${apiName}.js`);

    if (fs.existsSync(apiFile)) {
      try {
        delete require.cache[require.resolve(apiFile)];
        const handler = require(apiFile);

        // Mock express / vercel res methods
        res.status = (code) => {
          res.statusCode = code;
          return res;
        };
        res.json = (data) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(data));
        };
        res.send = (body) => {
          res.end(body);
        };
        req.query = parsedUrl.query;

        await handler(req, res);
        return;
      } catch (err) {
        console.error(`API Error [${apiName}]:`, err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: err.message }));
      }
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: `API route not found: ${apiName}` }));
    }
  }

  // Static File Routing
  let filePath = path.join(ROOT, pathname);

  // If path is a directory, look for index.html or index.htm
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    if (fs.existsSync(path.join(filePath, 'index.html'))) {
      filePath = path.join(filePath, 'index.html');
    } else if (fs.existsSync(path.join(filePath, 'index.htm'))) {
      filePath = path.join(filePath, 'index.htm');
    }
  }

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    // Try appending .html
    if (fs.existsSync(`${filePath}.html`)) {
      filePath = `${filePath}.html`;
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end(`404 Not Found: ${pathname}`);
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': 'no-cache, no-store, must-revalidate'
  });

  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`=======================================================`);
  console.log(`🚀 Tunas Toyota Dashboard Server running!`);
  console.log(`👉 Main Sales Portal:     http://127.0.0.1:${PORT}/`);
  console.log(`👉 Ryan Unified Portal:   http://127.0.0.1:${PORT}/ryan/`);
  console.log(`👉 Bengkel Portal (SBI):  http://127.0.0.1:${PORT}/bengkel/`);
  console.log(`👉 CR Portal:             http://127.0.0.1:${PORT}/cr/`);
  console.log(`👉 Finance Portal:        http://127.0.0.1:${PORT}/finance/`);
  console.log(`=======================================================`);
});
