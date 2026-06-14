const http  = require('http');
const https = require('https');
const fs    = require('fs');
const path  = require('path');
const url   = require('url');

const PORT = 5000;
const SHEETS_URL = 'https://script.google.com/macros/s/AKfycbwhnD-pr10ryYwjbwp795upiKD5p2l75KK1VaI6IdmpUWCIgPcXkJ-QYksBPYAzqrDqTQ/exec';

const MIME = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json',
};

function httpsGet(targetUrl, callback) {
  https.get(targetUrl, { headers: { 'User-Agent': 'RSVPProxy/1.0' } }, (r) => {
    // Follow redirects (Google Apps Script returns 302)
    if ((r.statusCode === 301 || r.statusCode === 302) && r.headers.location) {
      console.log('Following redirect to:', r.headers.location);
      httpsGet(r.headers.location, callback);
      return;
    }
    let body = '';
    r.on('data', c => body += c);
    r.on('end', () => callback(null, body, r.statusCode));
  }).on('error', callback);
}

function proxyToSheets(data, res) {
  const params = new URLSearchParams({
    submitted:   data['Submitted']    || '',
    fullname:    data['Full Name']    || '',
    email:       data['Email']        || '',
    attendance:  data['Attendance']   || '',
    firstcourse: data['First Course'] || '',
    entree:      data['Entrée'] || data['Entree'] || ''
  }).toString();

  const fullUrl = SHEETS_URL + '?' + params;
  console.log('Forwarding to Sheets:', fullUrl);

  httpsGet(fullUrl, (err, body, status) => {
    if (err) {
      console.error('Sheets error:', err.message);
      res.writeHead(500); res.end('Error: ' + err.message);
      return;
    }
    console.log('Sheets replied:', body.trim(), 'status:', status);
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
    res.end('OK');
  });
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  // RSVP proxy endpoint
  if (parsed.pathname === '/rsvp') {
    if (req.method === 'POST') {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', () => {
        try {
          const data = JSON.parse(body);
          proxyToSheets(data, res);
        } catch(e) {
          console.error('JSON parse error:', e.message, 'body:', body);
          res.writeHead(400); res.end('Bad Request');
        }
      });
    } else {
      res.writeHead(405); res.end('Method Not Allowed');
    }
    return;
  }

  // Static file serving — ALL other requests
  let filePath = parsed.pathname === '/' ? '/index.html' : parsed.pathname;
  filePath = path.join(__dirname, decodeURIComponent(filePath));

  // Security: don't serve outside project dir
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      // Try index.html fallback
      fs.readFile(path.join(__dirname, 'index.html'), (e2, d2) => {
        if (e2) { res.writeHead(404); res.end('Not found'); return; }
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(d2);
      });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('RSVP server listening on port ' + PORT);
});
