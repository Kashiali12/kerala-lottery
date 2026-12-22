
"use strict";

const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const crypto = require("crypto");
const path = require("path");
const { Pool } = require("pg");

const app = express();

app.set("trust proxy", 1);

app.use(helmet({ contentSecurityPolicy: false }));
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

// ---------------- DATABASE ----------------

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

// ---------------- HELPERS ----------------

function cleanText(value, max = 500) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function normalizeTicket(value) {
  return cleanText(value, 50)
    .replace(/\s+/g, "")
    .toUpperCase();
}

function normalizeMobile(value) {
  return cleanText(value, 30).replace(/\D/g, "");
}

function validImage(value) {
  return typeof value === "string" &&
    value.length <= 8 * 1024 * 1024 &&
    /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value);
}

function publicMember(member) {
  return {
    id: member.id,
    name: member.name,
    memberId: member.memberId,
    ticketNumber: member.ticketNumber,
    photo: member.photo || "",
    registrationDate: member.registrationDate || "",
    verified: member.verified === true,
    prizeAmount: member.prizeAmount || "",
    prizeDetails: member.prizeDetails || ""
  };
}

// ---------------- ADMIN SESSION ----------------

function sign(value) {
  return crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(value)
    .digest("hex");
}

function createToken() {
  const expires = String(Date.now() + 12 * 60 * 60 * 1000);
  return expires + "." + sign(expires);
}

function validToken(token) {
  if (!token || typeof token !== "string") return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [expires, signature] = parts;

  if (!/^\d+$/.test(expires) || Number(expires) < Date.now()) {
    return false;
  }

  const expected = sign(expires);
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (actualBuffer.length !== expectedBuffer.length) return false;

  return crypto.timingSafeEqual(actualBuffer, expectedBuffer);
}

function requireAdmin(req, res, next) {
  if (!validToken(req.cookies.admin_session)) {
    return res.status(401).json({
      success: false,
      message: "Please login again."
    });
  }

  next();
}

// ---------------- HEALTH CHECK ----------------

app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.json({
      status: "ok",
      database: "connected"
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ status: "error" });
  }
});

// ---------------- PUBLIC WEBSITE ----------------

app.get("/api/public", async (req, res) => {
  try {
    const [settings, members, numbers, results] = await Promise.all([
      getData("settings"),
      getData("members"),
      getData("numbers"),
      getData("results")
    ]);

    res.json({
      settings: settings || {},
      members: (members || [])
        .filter(member => member.verified === true)
        .map(publicMember),
      numbers: numbers || [],
      results: results || []
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not load website data."
    });
  }
});

// ---------------- TICKET CHECK ----------------
// Both ticket number and registered mobile are required.

app.get("/api/ticket-check", async (req, res) => {
  const ticket = normalizeTicket(req.query.number);
  const mobile = normalizeMobile(req.query.mobile);

  if (!ticket || !mobile) {
    return res.status(400).json({
      found: false,
      message: "Enter both ticket number and registered mobile number."
    });
  }

  try {
    const members = await getData("members") || [];

    const member = members.find(item =>
      normalizeTicket(item.ticketNumber) === ticket &&
      normalizeMobile(item.mobile) === mobile &&
      item.verified === true
    );

    if (!member) {
      return res.json({
        found: false,
        message: "No verified member found with these details."
      });
    }

    return res.json({
      found: true,
      message: "Verified member record found.",
      member: publicMember(member)
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      found: false,
      message: "Ticket check is unavailable."
    });
  }
});

// ---------------- ADMIN LOGIN ----------------

app.post("/api/login", (req, res) => {
  const password = req.body?.password;

  if (
    typeof password !== "string" ||
    password.length > 200 ||
    password !== ADMIN_PASSWORD
  ) {
    return res.status(401).json({
      success: false,
      message: "Incorrect password."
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
  res.clearCookie("admin_session", {
    path: "/",
    httpOnly: true,
    secure: true,
    sameSite: "lax"
  });

  res.json({ success: true });
});

// ---------------- ADMIN DATA ----------------

app.get("/api/admin", requireAdmin, async (req, res) => {
  try {
    const [settings, members, numbers, results] = await Promise.all([
      getData("settings"),
      getData("members"),
      getData("numbers"),
      getData("results")
    ]);

    res.json({
      settings: settings || {},
      members: members || [],
      numbers: numbers || [],
      results: results || []
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not load admin data."
    });
  }
});

// ---------------- WEBSITE SETTINGS ----------------

app.put("/api/settings", requireAdmin, async (req, res) => {
  try {
    const old = await getData("settings") || {};
    const body = req.body || {};

    const settings = {
      websiteName:
        cleanText(body.websiteName, 100) || old.websiteName,
      logo: old.logo || "",
      qrCode: old.qrCode || "",
      whatsapp: cleanText(body.whatsapp, 30),
      notice: cleanText(body.notice, 500)
    };

    await saveData("settings", settings);

    res.json({
      success: true,
      settings
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Settings could not be saved."
    });
  }
});

// ---------------- LOGO AND QR UPLOAD ----------------

app.put("/api/image/:type", requireAdmin, async (req, res) => {
  try {
    const type = req.params.type;

    if (!["logo", "qrCode"].includes(type)) {
      return res.status(400).json({
        message: "Invalid image type."
      });
    }

    const image = req.body?.image;

    if (!validImage(image)) {
      return res.status(400).json({
        message: "Upload a valid image under 8 MB."
      });
    }

    const settings = await getData("settings") || {};
    settings[type] = image;

    await saveData("settings", settings);

    res.json({ success: true });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Image could not be saved."
    });
  }
});

app.delete("/api/image/:type", requireAdmin, async (req, res) => {
  try {
    const type = req.params.type;

    if (!["logo", "qrCode"].includes(type)) {
      return res.status(400).json({
        message: "Invalid image type."
      });
    }

    const settings = await getData("settings") || {};
    settings[type] = "";

    await saveData("settings", settings);

    res.json({ success: true });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Image could not be deleted."
    });
  }
});

// ---------------- ADD MEMBER ----------------

app.post("/api/members", requireAdmin, async (req, res) => {
  try {
    const members = await getData("members") || [];
    const body = req.body || {};

    const name = cleanText(body.name, 100);
    const memberId = cleanText(body.memberId, 50);
    const ticketNumber = cleanText(body.ticketNumber, 50);
    const mobile = cleanText(body.mobile, 30);
    const registrationDate = cleanText(
      body.registrationDate || body.date,
      30
    );
    const prizeAmount = cleanText(body.prizeAmount, 50);
    const prizeDetails = cleanText(body.prizeDetails, 500);
    const photo = body.photo || "";

    if (!name || !memberId || !ticketNumber || !mobile) {
      return res.status(400).json({
        message: "Name, Member ID, Ticket Number and Mobile are required."
      });
    }

    if (members.some(item =>
      normalizeTicket(item.ticketNumber) === normalizeTicket(ticketNumber)
    )) {
      return res.status(409).json({
        message: "This ticket number is already registered."
      });
    }

    if (photo && !validImage(photo)) {
      return res.status(400).json({
        message: "Invalid member photo."
      });
    }

    const member = {
      id: crypto.randomUUID(),
      name,
      memberId,
      ticketNumber,
      mobile,
      photo,
      registrationDate,
      prizeAmount,
      prizeDetails,
      verified: body.verified === true
    };

    members.push(member);

    await saveData("members", members);

    res.json({
      success: true,
      member
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Member could not be added."
    });
  }
});

// ---------------- EDIT MEMBER / VERIFY ----------------

app.patch("/api/members/:id", requireAdmin, async (req, res) => {
  try {
    const members = await getData("members") || [];

    const member = members.find(item =>
      item.id === req.params.id
    );

    if (!member) {
      return res.status(404).json({
        message: "Member not found."
      });
    }

    const body = req.body || {};

    if (body.name !== undefined) {
      member.name = cleanText(body.name, 100);
    }

    if (body.memberId !== undefined) {
      member.memberId = cleanText(body.memberId, 50);
    }

    if (body.ticketNumber !== undefined) {
      const newTicket = normalizeTicket(body.ticketNumber);

      const duplicate = members.some(item =>
        item.id !== member.id &&
        normalizeTicket(item.ticketNumber) === newTicket
      );

      if (duplicate) {
        return res.status(409).json({
          message: "This ticket number is already registered."
        });
      }

      member.ticketNumber = cleanText(body.ticketNumber, 50);
    }

    if (body.mobile !== undefined) {
      member.mobile = cleanText(body.mobile, 30);
    }

    if (body.registrationDate !== undefined) {
      member.registrationDate = cleanText(body.registrationDate, 30);
    }

    if (body.prizeAmount !== undefined) {
      member.prizeAmount = cleanText(body.prizeAmount, 50);
    }

    if (body.prizeDetails !== undefined) {
      member.prizeDetails = cleanText(body.prizeDetails, 500);
    }

    if (body.photo !== undefined) {
      if (body.photo && !validImage(body.photo)) {
        return res.status(400).json({
          message: "Invalid member photo."
        });
      }

      member.photo = body.photo;
    }

    if (body.verified !== undefined) {
      member.verified = body.verified === true;
    }

    await saveData("members", members);

    res.json({
      success: true,
      member
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Member could not be updated."
    });
  }
});

// ---------------- DELETE MEMBER ----------------

app.delete("/api/members/:id", requireAdmin, async (req, res) => {
  try {
    const members = await getData("members") || [];

    await saveData(
      "members",
      members.filter(item => item.id !== req.params.id)
    );

    res.json({ success: true });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Member could not be deleted."
    });
  }
});

// ---------------- ADD ARCHIVE NUMBER ----------------

app.post("/api/numbers", requireAdmin, async (req, res) => {
  try {
    const numbers = await getData("numbers") || [];

    const number = cleanText(req.body?.number, 30);
    const title = cleanText(req.body?.title, 100);
    const date = cleanText(req.body?.date, 20);

    if (!number) {
      return res.status(400).json({
        message: "Lottery number is required."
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

    res.json({
      success: true,
      item
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Number could not be added."
    });
  }
});

// ---------------- DELETE ARCHIVE NUMBER ----------------

app.delete("/api/numbers/:id", requireAdmin, async (req, res) => {
  try {
    const numbers = await getData("numbers") || [];

    await saveData(
      "numbers",
      numbers.filter(item => item.id !== req.params.id)
    );

    res.json({ success: true });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Number could not be deleted."
    });
  }
});

// ---------------- ADD LOTTERY RESULT ----------------

app.post("/api/results", requireAdmin, async (req, res) => {
  try {
    const results = await getData("results") || [];

    const title = cleanText(req.body?.title, 100);
    const number = cleanText(req.body?.number, 30);
    const date = cleanText(req.body?.date, 20);
    const source = cleanText(req.body?.source, 500);

    if (!title || !number) {
      return res.status(400).json({
        message: "Result title and number are required."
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

    res.json({
      success: true,
      item
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Result could not be added."
    });
  }
});

// ---------------- DELETE RESULT ----------------

app.delete("/api/results/:id", requireAdmin, async (req, res) => {
  try {
    const results = await getData("results") || [];

    await saveData(
      "results",
      results.filter(item => item.id !== req.params.id)
    );

    res.json({ success: true });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Result could not be deleted."
    });
  }
});

// ---------------- ADMIN PAGE ----------------

app.get("/admin.html", (req, res) => {
  res.sendFile(
    path.join(__dirname, "public", "admin.html")
  );
});

// ---------------- PUBLIC FILES ----------------

app.use(express.static(path.join(__dirname, "public")));

app.use((req, res) => {
  res.status(404).send("Page not found");
});

// ---------------- START SERVER ----------------

initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(
        "Kerala Lottery Information running on port " + PORT
      );
    });
  })
  .catch(error => {
    console.error("Database initialization failed:", error);
    process.exit(1);
  });
