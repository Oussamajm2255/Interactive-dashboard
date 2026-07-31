'use strict';
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const { WebSocketServer } = require('ws');
const store = require('./store');
const excel = require('./excel');

const PORT = process.env.PORT || 3000;
const APP_PIN = process.env.APP_PIN || '1234';
const SECRET = process.env.SESSION_SECRET || 'dev-secret-change-me';
if (APP_PIN === '1234') console.warn('⚠  Using default APP_PIN=1234 — set APP_PIN in production.');

const app = express();
app.use(express.json({ limit: '2mb' }));

const PUBLIC = path.join(__dirname, '..', 'web', 'public');
const PAGES = path.join(__dirname, '..', 'web', 'pages');
app.use('/static', express.static(PUBLIC));

// ---------- auth ----------
const token = () => crypto.createHmac('sha256', SECRET).update('authorized').digest('base64url');
function parseCookies(req) {
  const out = {}; (req.headers.cookie || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) out[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); });
  return out;
}
const isAuthed = (req) => parseCookies(req).sid === token();
function requireAuth(req, res, next) { if (isAuthed(req)) return next(); res.redirect('/login'); }

app.post('/api/login', (req, res) => {
  if (String(req.body.pin || '') === String(APP_PIN)) {
    res.setHeader('Set-Cookie', `sid=${token()}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 30}`);
    return res.json({ ok: true });
  }
  res.status(401).json({ ok: false, error: 'PIN incorrect' });
});
app.post('/api/logout', (req, res) => { res.setHeader('Set-Cookie', 'sid=; Path=/; Max-Age=0'); res.json({ ok: true }); });

// ---------- pages ----------
app.get('/', (req, res) => res.redirect(isAuthed(req) ? '/panel' : '/login'));
app.get('/login', (req, res) => res.sendFile(path.join(PAGES, 'login.html')));
app.get('/panel', requireAuth, (req, res) => res.sendFile(path.join(PAGES, 'panel.html')));
app.get('/display', requireAuth, (req, res) => res.sendFile(path.join(PAGES, 'display.html')));

// ---------- api ----------
app.get('/api/state', (req, res) => { if (!isAuthed(req)) return res.status(401).end(); res.json(store.get()); });

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });
app.post('/api/excel', upload.single('file'), (req, res) => {
  if (!isAuthed(req)) return res.status(401).end();
  if (!req.file) return res.status(400).json({ error: 'Aucun fichier' });
  try {
    const { data, report } = excel.parseWorkbook(req.file.buffer, store.get().planData);
    store.patch({ planData: data });
    broadcast({ type: 'planData', data });
    res.json({ ok: true, report });
  } catch (e) { res.status(400).json({ error: 'Excel illisible : ' + e.message }); }
});

// ---------- websocket live-sync ----------
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
function broadcast(msg, except) {
  const raw = JSON.stringify(msg);
  wss.clients.forEach((c) => { if (c.readyState === 1 && c !== except) c.send(raw); });
}
wss.on('connection', (ws, req) => {
  if (parseCookies(req).sid !== token()) { ws.close(4001, 'unauthorized'); return; }
  ws.send(JSON.stringify({ type: 'state', data: store.get() }));
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.type === 'plan') { store.patch({ plan: m.data }); broadcast({ type: 'plan', data: m.data }, ws); }
    else if (m.type === 'board') { store.patch({ board: m.data }); broadcast({ type: 'board', data: m.data }); }
  });
});

server.listen(PORT, () => console.log(`Interactive Dashboard on http://localhost:${PORT}  (data: ${store.DATA_DIR})`));
