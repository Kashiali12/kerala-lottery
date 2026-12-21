const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const helmet = require("helmet");
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
  console.error("Set ADMIN_PASSWORD to a strong password of at least 12 characters.");
  process.exit(1);
}

const DATA_DIR = path.join(__dirname, "data");
const UPLOAD_DIR = path.join(__dirname, "public", "uploads");
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const DB_FILE = path.join(DATA_DIR, "records.json");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fallback; }
}
function writeJson(file, data) { fs.writeFileSync(file, JSON.stringify(data, null, 2)); }
if (!fs.existsSync(DB_FILE)) writeJson(DB_FILE, []);
if (!fs.existsSync(SETTINGS_FILE)) writeJson(SETTINGS_FILE, { whatsapp: "", infoQr: "" });

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.urlencoded({ extended: false, limit: "20kb" }));
app.use(express.json({ limit: "20kb" }));
app.use(session({
  secret: process.env.SESSION_SECRET || "replace-this-session-secret-before-deploying",
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", maxAge: 2 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, "public")));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, "info-qr-" + Date.now() + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, ["image/png", "image/jpeg", "image/webp"].includes(file.mimetype))
});
const adminOnly = (req, res, next) => req.session.admin ? next() : res.status(401).json({ error: "Admin login required." });

app.get("/api/public", (_req, res) => {
  const settings = readJson(SETTINGS_FILE, { whatsapp: "", infoQr: "" });
  const records = readJson(DB_FILE, []);
  res.json({ settings, draws: [...new Set(records.map(r => r.draw).filter(Boolean))] });
});
app.post("/api/verify", (req, res) => {
  const ticket = String(req.body.ticket || "").trim().toUpperCase();
  const phone = String(req.body.phone || "").trim();
  if (!ticket && !phone) return res.status(400).json({ error: "Enter a ticket number or phone number." });
  const records = readJson(DB_FILE, []);
  const match = records.find(r => (ticket && r.ticket.toUpperCase() === ticket) || (phone && r.phone === phone));
  if (!match) return res.json({ found: false, message: "No matching verified record was found. Please check the details or contact the authorized lottery office." });
  res.json({ found: true, result: { ticket: match.ticket, draw: match.draw, status: match.status, prize: match.prize || "", date: match.date || "" } });
});
app.post("/api/admin/login", async (req, res) => {
  const user = String(req.body.username || "");
  const pass = String(req.body.password || "");
  if (user !== ADMIN_USER || !(await bcrypt.compare(pass, await bcrypt.hash(ADMIN_PASSWORD, "$2a$10$abcdefghijklmnopqrstuu")))) {
    // Compare against a stable hash created from the configured password.
    const ok = user === ADMIN_USER && pass === ADMIN_PASSWORD;
    if (!ok) return res.status(401).json({ error: "Incorrect login details." });
  }
  req.session.admin = true;
  res.json({ ok: true });
});
app.post("/api/admin/logout", adminOnly, (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get("/api/admin/records", adminOnly, (_req, res) => res.json(readJson(DB_FILE, [])));
app.post("/api/admin/records", adminOnly, (req, res) => {
  const { ticket, phone = "", draw, status, prize = "", date = "" } = req.body;
  if (!ticket || !draw || !["Winner", "Not a winner"].includes(status)) return res.status(400).json({ error: "Ticket, draw and valid status are required." });
  const records = readJson(DB_FILE, []);
  const clean = { ticket: String(ticket).trim(), phone: String(phone).trim(), draw: String(draw).trim(), status, prize: String(prize).trim(), date: String(date).trim() };
  const idx = records.findIndex(r => r.ticket.toUpperCase() === clean.ticket.toUpperCase());
  if (idx >= 0) records[idx] = clean; else records.unshift(clean);
  writeJson(DB_FILE, records);
  res.json({ ok: true });
});
app.delete("/api/admin/records/:ticket", adminOnly, (req, res) => {
  const records = readJson(DB_FILE, []).filter(r => r.ticket !== req.params.ticket);
  writeJson(DB_FILE, records); res.json({ ok: true });
});
app.post("/api/admin/settings", adminOnly, upload.single("infoQr"), (req, res) => {
  const settings = readJson(SETTINGS_FILE, { whatsapp: "", infoQr: "" });
  settings.whatsapp = String(req.body.whatsapp || "").replace(/[^\d+]/g, "").slice(0, 20);
  if (req.file) settings.infoQr = "/uploads/" + req.file.filename;
  writeJson(SETTINGS_FILE, settings);
  res.json({ ok: true, settings });
});
app.listen(PORT, () => console.log(`Portal running on port ${PORT}`));
