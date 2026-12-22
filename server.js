
const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const crypto = require("crypto");
const { Pool } = require("pg");
const path = require("path");

const app = express();

app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: false
}));
app.use(express.json({ limit: "12mb" }));
app.use(cookieParser());

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;
const DATABASE_URL = process.env.DATABASE_URL;

if (!ADMIN_PASSWORD || !SESSION_SECRET || !DATABASE_URL) {
  console.error("Missing ADMIN_PASSWORD, SESSION_SECRET or DATABASE_URL");
  process.exit(1);
}

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "false"
    ? false
    : { rejectUnauthorized: false }
});

function sign(value) {
  return crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(value)
    .digest("hex");
}

function createToken() {
  const expires = Date.now() + 1000 * 60 * 60 * 12;
  const value = String(expires);
  return value + "." + sign(value);
}

function validToken(token) {
  if (!token || typeof token !== "string") return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [expires, signature] = parts;
  if (!/^\d+$/.test(expires)) return false;
  if (Number(expires) < Date.now()) return false;

  const expected = sign(expires);

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}

function requireAdmin(req, res, next) {
  if (!validToken(req.cookies.admin_session)) {
    return res.status(401).json({
      success: false,
      message: "Please login again"
    });
  }

  next();
}

async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS site_data (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL
    )
  `);

  const defaults = {
    settings: {
      websiteName: "Kerala Lottery Information",
      logo: "",
      qrCode: "",
      whatsapp: "",
      notice: "Independent information portal. Not an official Government website."
    },
    members: [],
    numbers: [],
    results: []
  };

  for (const [key, value] of Object.entries(defaults)) {
    await pool.query(
      `INSERT INTO site_data (key, value)
       VALUES ($1, $2::jsonb)
       ON CONFLICT (key) DO NOTHING`,
      [key, JSON.stringify(value)]
    );
  }
}

async function getData(key) {
  const result = await pool.query(
    "SELECT value FROM site_data WHERE key = $1",
    [key]
  );

  return result.rows[0]?.value;
}

async function saveData(key, value) {
  await pool.query(
    `INSERT INTO site_data (key, value)
     VALUES ($1, $2::jsonb)
     ON CONFLICT (key)
     DO UPDATE SET value = EXCLUDED.value`,
    [key, JSON.stringify(value)]
  );
}

function cleanText(value, max = 500) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function validImage(value) {
  if (typeof value !== "string") return false;
  if (value.length > 8 * 1024 * 1024) return false;

  return /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value);
}

// Health check
app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    res.status(500).json({ status: "error" });
  }
});

// Public website data
app.get("/api/public", async (req, res) => {
  try {
    const [settings, members, numbers, results] = await Promise.all([
      getData("settings"),
      getData("members"),
      getData("numbers"),
      getData("results")
    ]);

    res.json({
      settings,
      members: members.filter(m => m.verified === true),
      numbers,
      results
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load website data" });
  }
});

// Admin login
app.post("/api/login", (req, res) => {
  const password = req.body?.password;

  if (
    typeof password !== "string" ||
    password.length > 200 ||
    password !== ADMIN_PASSWORD
  ) {
    return res.status(401).json({
      success: false,
      message: "Incorrect password"
    });
  }

  res.cookie("admin_session", createToken(), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 12 * 60 * 60 * 1000,
    path: "/"
  });

  res.json({ success: true });
});

app.post("/api/logout", (req, res) => {
  res.clearCookie("admin_session", { path: "/" });
  res.json({ success: true });
});

app.get("/api/admin", requireAdmin, async (req, res) => {
  try {
    const [settings, members, numbers, results] = await Promise.all([
      getData("settings"),
      getData("members"),
      getData("numbers"),
      getData("results")
    ]);

    res.json({ settings, members, numbers, results });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load admin data" });
  }
});

// Save general settings
app.put("/api/settings", requireAdmin, async (req, res) => {
  try {
    const old = await getData("settings");
    const body = req.body || {};

    const settings = {
      websiteName: cleanText(body.websiteName, 100) || old.websiteName,
      logo: old.logo,
      qrCode: old.qrCode,
      whatsapp: cleanText(body.whatsapp, 30),
      notice: cleanText(body.notice, 500)
    };

    await saveData("settings", settings);
    res.json({ success: true, settings });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Settings could not be saved" });
  }
});

// Upload or change logo / QR image
app.put("/api/image/:type", requireAdmin, async (req, res) => {
  try {
    const type = req.params.type;

    if (!["logo", "qrCode"].includes(type)) {
      return res.status(400).json({ message: "Invalid image type" });
    }

    const image = req.body?.image;

    if (!validImage(image)) {
      return res.status(400).json({
        message: "Upload a valid PNG, JPG, WEBP or GIF image under 6 MB"
      });
    }

    const settings = await getData("settings");
    settings[type] = image;

    await saveData("settings", settings);
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Image could not be saved" });
  }
});

app.delete("/api/image/:type", requireAdmin, async (req, res) => {
  try {
    const type = req.params.type;

    if (!["logo", "qrCode"].includes(type)) {
      return res.status(400).json({ message: "Invalid image type" });
    }

    const settings = await getData("settings");
    settings[type] = "";

    await saveData("settings", settings);
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Image could not be deleted" });
  }
});

// Add member
app.post("/api/members", requireAdmin, async (req, res) => {
  try {
    const members = await getData("members");

    const name = cleanText(req.body?.name, 100);
    const details = cleanText(req.body?.details, 1000);
    const date = cleanText(req.body?.date, 20);

    if (!name || !details || !date) {
      return res.status(400).json({
        message: "Name, details and date are required"
      });
    }

    const member = {
      id: crypto.randomUUID(),
      name,
      details,
      date,
      verified: false
    };

    members.push(member);
    await saveData("members", members);

    res.json({ success: true, member });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Member could not be added" });
  }
});

// Verify / unverify member
app.patch("/api/members/:id", requireAdmin, async (req, res) => {
  try {
    const members = await getData("members");
    const member = members.find(m => m.id === req.params.id);

    if (!member) {
      return res.status(404).json({ message: "Member not found" });
    }

    member.verified = req.body?.verified === true;

    await saveData("members", members);
    res.json({ success: true, member });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Member could not be updated" });
  }
});

app.delete("/api/members/:id", requireAdmin, async (req, res) => {
  try {
    const members = await getData("members");
    const updated = members.filter(m => m.id !== req.params.id);

    await saveData("members", updated);
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Member could not be deleted" });
  }
});

// Add lottery number
app.post("/api/numbers", requireAdmin, async (req, res) => {
  try {
    const numbers = await getData("numbers");
    const number = cleanText(req.body?.number, 30);
    const title = cleanText(req.body?.title, 100);
    const date = cleanText(req.body?.date, 20);

    if (!number || !title || !date) {
      return res.status(400).json({
        message: "Number, title and date are required"
      });
    }

    const item = {
      id: crypto.randomUUID(),
      number,
      title,
      date
    };

    numbers.unshift(item);
    await saveData("numbers", numbers);

    res.json({ success: true, item });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Number could not be added" });
  }
});

app.delete("/api/numbers/:id", requireAdmin, async (req, res) => {
  try {
    const numbers = await getData("numbers");
    await saveData(
      "numbers",
      numbers.filter(n => n.id !== req.params.id)
    );
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Number could not be deleted" });
  }
});

// Add confirmed winning result
app.post("/api/results", requireAdmin, async (req, res) => {
  try {
    const results = await getData("results");

    const title = cleanText(req.body?.title, 100);
    const number = cleanText(req.body?.number, 30);
    const date = cleanText(req.body?.date, 20);
    const source = cleanText(req.body?.source, 500);

    if (!title || !number || !date || !source) {
      return res.status(400).json({
        message: "Title, number, date and source are required"
      });
    }

    const item = {
      id: crypto.randomUUID(),
      title,
      number,
      date,
      source
    };

    results.unshift(item);
    await saveData("results", results);

    res.json({ success: true, item });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Result could not be added" });
  }
});

app.delete("/api/results/:id", requireAdmin, async (req, res) => {
  try {
    const results = await getData("results");
    await saveData(
      "results",
      results.filter(r => r.id !== req.params.id)
    );
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Result could not be deleted" });
  }
});

// Ticket check against published result numbers only
app.get("/api/ticket-check", async (req, res) => {
  const ticket = cleanText(req.query.number, 30);

  if (!ticket) {
    return res.status(400).json({ message: "Enter a ticket number" });
  }

  try {
    const results = await getData("results");
    const match = results.find(r => r.number === ticket);

    if (match) {
      return res.json({
        found: true,
        message: "This number matches a published result. Verify with the official result.",
        result: match
      });
    }

    res.json({
      found: false,
      message: "No matching published result found. Please check the official result."
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Ticket check is unavailable" });
  }
});

// Admin page
app.get("/admin.html", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

// Public files
app.use(express.static(path.join(__dirname, "public")));

app.use((req, res) => {
  res.status(404).send("Page not found");
});

initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log("Kerala Lottery Information running on port " + PORT);
    });
  })
  .catch(error => {
    console.error("Database initialization failed:", error);
    process.exit(1);
  });
