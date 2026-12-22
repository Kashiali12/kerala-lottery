
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!ADMIN_PASSWORD || !SESSION_SECRET) {
  console.error('Admin settings are missing');
  process.exit(1);
}

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'site.json');

fs.mkdirSync(DATA_DIR, { recursive: true });

const initialData = {
  siteTitle: 'Kerala Lottery Information',
  whatsapp: '',
  logoText: 'KL',
  notice: 'Independent information portal. Not affiliated with the Government of Kerala.',
  results: [],
  members: []
};

function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function clean(value, max) {
  return String(value || '').replace(/[<>]/g, '').trim().slice(0, max);
}

function requireAdmin(req, res, next) {
  if (req.session && req.session.admin) return next();
  res.status(401).json({ error: 'Please login again.' });
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '100kb' }));

app.use(session({
  name: 'kl_admin',
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 2 * 60 * 60 * 1000
  }
}));

app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/api/site', (req, res) => {
  const d = readData();
  res.json(d);
});

app.get('/api/admin/status', (req, res) => {
  res.json({ loggedIn: !!(req.session && req.session.admin) });
});

app.post('/api/login', (req, res) => {
  if (String(req.body.password || '') !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Wrong password' });
  }
  req.session.admin = true;
  res.json({ ok: true });
});

app.post('/api/logout', requireAdmin, (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.put('/api/admin/site', requireAdmin, (req, res) => {
  const d = readData();
  d.siteTitle = clean(req.body.siteTitle, 80) || d.siteTitle;
  d.whatsapp = clean(req.body.whatsapp, 30);
  d.logoText = clean(req.body.logoText, 8) || 'KL';
  d.notice = clean(req.body.notice, 300);
  saveData(d);
  res.json({ ok: true });
});

app.put('/api/admin/results', requireAdmin, (req, res) => {
  if (!Array.isArray(req.body.results)) {
    return res.status(400).json({ error: 'Invalid results' });
  }

  const d = readData();
  d.results = req.body.results.slice(0, 100).map(x => ({
    draw: clean(x.draw, 80),
    date: clean(x.date, 30),
    details: clean(x.details, 300),
    source: clean(x.source, 200)
  })).filter(x => x.draw);

  saveData(d);
  res.json({ ok: true });
});

app.put('/api/admin/members', requireAdmin, (req, res) => {
  if (!Array.isArray(req.body.members)) {
    return res.status(400).json({ error: 'Invalid members' });
  }

  const d = readData();
  d.members = req.body.members.slice(0, 100).map(x => ({
    name: clean(x.name, 80),
    status: x.status === 'verified' ? 'verified' : 'pending'
  })).filter(x => x.name);

  saveData(d);
  res.json({ ok: true });
});

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log('Server running on port ' + PORT);
});
