const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ALBERT_CHAT_URL = 'https://albert.api.etalab.gouv.fr/v1/chat/completions';
const RESULTS_DIR = path.join(__dirname, 'ocr_results');
const INDEX_FILE = path.join(RESULTS_DIR, 'index.json');

if (!fs.existsSync(RESULTS_DIR)) {
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
}

let index = [];
if (fs.existsSync(INDEX_FILE)) {
  try {
    index = JSON.parse(fs.readFileSync(INDEX_FILE, 'utf8'));
  } catch (e) {
    index = [];
  }
}

function saveIndex() {
  fs.writeFileSync(INDEX_FILE, JSON.stringify(index, null, 2), 'utf8');
}

function callAlbertOCR(base64, mime, model) {
  if (model === undefined) { model = 'lightonocr-3-4b'; }
  const apiKey = process.env.ALBERT_API_KEY;
  if (!apiKey) {
    throw new Error('ALBERT_API_KEY est manquante.');
  }
  const dataUrl = 'data:' + mime + ';base64,' + base64;
  const payload = JSON.stringify({
    model: model,
    messages: [
      { role: 'user', content: [
      { type: 'text', text: 'Extrais tout le texte de cette image en conservant la mise en forme. Réponds uniquement en Markdown.' },
      { type: 'image_url', image_url: { url: dataUrl } },
      ],
      },
    ],
    max_tokens: 4096,
  });
  return new Promise((resolve, reject) => {
    const req = https.request(
      ALBERT_CHAT_URL,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      function(res) {
        let data = '';
        res.on('data', function(chunk) { data += chunk; });
        res.on('end', function() {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error('Erreur HTTP ' + res.statusCode + ': ' + data));
            return;
          }
          try {
            const parsed = JSON.parse(data);
            const content = parsed.choices && parsed.choices[0] && parsed.choices[0].message ? (parsed.choices[0].message.content || '') : '';
            parsed.pages = content ? [{ index: 0, markdown: content }] : [];
            resolve(parsed);
          } catch (err) {
            resolve(data);
          }
        });
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}
const server = http.createServer(function(req, res) {
  var url = req.url;
  var parsedUrl = new URL(url, 'http://localhost:' + PORT);
  var pathname = parsedUrl.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  if (pathname === '/' && req.method === 'GET') {
    fs.readFile(path.join(__dirname, 'interface.html'), 'utf8', function(err, html) {
      if (err) {
        res.writeHead(500);
        res.end('Erreur lecture interface');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    });
    return;
  }

  if (pathname === '/api/results' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(JSON.stringify(index));
    return;
  }

  var resultMatch = pathname.match(/^\/api\/result\/([a-zA-Z0-9_-]+)$/);
  if (resultMatch && req.method === 'GET') {
    var id = resultMatch[1];
    var filePath = path.join(RESULTS_DIR, id + '.json');
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Résultat introuvable' }));
      return;
    }
    var data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(JSON.stringify(data));
    return;
  }

  var downloadMatch = pathname.match(/^\/api\/download\/([a-zA-Z0-9_-]+)$/);
  if (downloadMatch && req.method === 'GET') {
    var id = downloadMatch[1];
    var filePath = path.join(RESULTS_DIR, id + '.md');
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Fichier .md introuvable' }));
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': 'attachment; filename="' + id + '.md"',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(fs.readFileSync(filePath, 'utf8'));
    return;
  }
  var removeMatch = pathname.match(/^\/api\/result\/([a-zA-Z0-9_-]+)$/);
  if (removeMatch && req.method === 'DELETE') {
    var id = removeMatch[1];
    var removed = false;
    index = index.filter(function(e) {
      if (e.id === id) { removed = true; return false; }
      return true;
    });
    if (removed) { saveIndex(); }
    var jsonPath = path.join(RESULTS_DIR, id + '.json');
    var mdPath = path.join(RESULTS_DIR, id + '.md');
    if (fs.existsSync(jsonPath)) { fs.unlinkSync(jsonPath); removed = true; }
    if (fs.existsSync(mdPath)) { fs.unlinkSync(mdPath); removed = true; }
    res.writeHead(removed ? 200 : 404, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ deleted: removed }));
    return;
  }


  if (pathname === '/api/scan' && req.method === 'POST') {
    var body = '';
    req.on('data', function(chunk) { body += chunk; });
    req.on('end', async function() {
      try {
        var parsed = JSON.parse(body);
        var filename = parsed.filename;
        var base64 = parsed.base64;
        var mime = parsed.mime;
        var model = parsed.model || 'lightonocr-3-4b';
        if (!filename || !base64 || !mime) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Paramètres manquants' }));
          return;
        }
        var id = crypto.randomUUID();
        var now = new Date().toISOString();
        var entry = { id: id, filename: filename, model: model, status: 'processing', createdAt: now };
        index.unshift(entry);
        saveIndex();
        try {
          var result = await callAlbertOCR(base64, mime, model);
          var pages = result.pages || [];
          var markdown = pages.map(function(p) { return '# Page ' + p.index + '\n\n' + (p.markdown || ''); }).join('\n\n---\n\n');
          fs.writeFileSync(path.join(RESULTS_DIR, id + '.json'), JSON.stringify(result, null, 2), 'utf8');
          fs.writeFileSync(path.join(RESULTS_DIR, id + '.md'), markdown, 'utf8');
          var idxEntry = index.find(function(e) { return e.id === id; });
          if (idxEntry) {
            idxEntry.status = 'success';
            idxEntry.pages = pages.length;
            idxEntry.markdownPreview = (pages[0] && pages[0].markdown ? pages[0].markdown : '').slice(0, 200);
          }
          saveIndex();
          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ id: id, status: 'success', pages: pages.length }));
        } catch (err) {
          var idxEntry = index.find(function(e) { return e.id === id; });
          if (idxEntry) {
            idxEntry.status = 'error';
            idxEntry.error = err.message;
          }
          saveIndex();
          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ id: id, status: 'error', error: err.message }));
        }
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, function() {
  console.log('Interface OCR Albert demarree sur http://localhost:' + PORT);
  console.log('Resultats stockes dans : ' + RESULTS_DIR);
  if (!process.env.ALBERT_API_KEY) {
    console.warn('ALBERT_API_KEY n est pas definie !');
  }
});

