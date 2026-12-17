import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const dataDir = path.resolve(process.cwd(), "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, "ultron.db");
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS memories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL DEFAULT 'fact',
    content TEXT NOT NULL,
    importance INTEGER NOT NULL DEFAULT 5,
    tags TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    last_accessed_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS calendar_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    location TEXT DEFAULT '',
    description TEXT DEFAULT '',
    attendees TEXT DEFAULT '[]',
    color TEXT DEFAULT '#f43f5e',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    role TEXT DEFAULT '',
    notes TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS call_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contact_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    direction TEXT NOT NULL DEFAULT 'outbound',
    status TEXT NOT NULL DEFAULT 'completed',
    mode TEXT NOT NULL DEFAULT 'simulated',
    duration_sec INTEGER NOT NULL DEFAULT 0,
    notes TEXT DEFAULT '',
    twilio_sid TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS watchlist (
    symbol TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    added_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    tool_calls TEXT DEFAULT '[]',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS instagram_drafts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    caption TEXT NOT NULL,
    hashtags TEXT DEFAULT '',
    image_url TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft',
    ig_media_id TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS b2b_leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform TEXT NOT NULL,
    external_id TEXT DEFAULT '',
    buyer_name TEXT NOT NULL,
    company TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    city TEXT DEFAULT '',
    product TEXT NOT NULL,
    message TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new',
    inquiry_time TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(platform, external_id)
  );

  CREATE TABLE IF NOT EXISTS emails (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    folder TEXT NOT NULL DEFAULT 'inbox',
    external_uid TEXT DEFAULT '',
    from_addr TEXT NOT NULL DEFAULT '',
    to_addr TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL DEFAULT '(No subject)',
    body TEXT NOT NULL DEFAULT '',
    is_read INTEGER NOT NULL DEFAULT 0,
    delivery_mode TEXT NOT NULL DEFAULT 'local',
    created_at TEXT NOT NULL,
    UNIQUE(folder, external_uid)
  );
`);

function seedIfEmpty() {
  const now = new Date();
  const isoNow = now.toISOString();

  const memCount = db.prepare("SELECT COUNT(*) as c FROM memories").get() as { c: number };
  if (memCount.c === 0) {
    const insertMem = db.prepare(
      "INSERT INTO memories (category, content, importance, tags, created_at, last_accessed_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    insertMem.run(
      "system",
      "Ultron neural interface initialized. Operator prefers concise, intelligent briefings and real-time voice interaction.",
      9,
      JSON.stringify(["system", "preferences", "voice"]),
      isoNow,
      isoNow
    );
    insertMem.run(
      "preference",
      "Operator tracks major AI, semiconductor, and mega-cap tech equities.",
      7,
      JSON.stringify(["stocks", "tech", "ai"]),
      isoNow,
      isoNow
    );
  }

  const watchCount = db.prepare("SELECT COUNT(*) as c FROM watchlist").get() as { c: number };
  if (watchCount.c === 0) {
    const insertWatch = db.prepare(
      "INSERT INTO watchlist (symbol, name, added_at) VALUES (?, ?, ?)"
    );
    const defaults = [
      ["NVDA", "NVIDIA Corp."],
      ["AAPL", "Apple Inc."],
      ["MSFT", "Microsoft Corp."],
      ["GOOGL", "Alphabet Inc."],
      ["TSLA", "Tesla Inc."],
      ["SPY", "SPDR S&P 500 ETF"],
    ];
    for (const [sym, name] of defaults) {
      insertWatch.run(sym, name, isoNow);
    }
  }

  const calCount = db.prepare("SELECT COUNT(*) as c FROM calendar_events").get() as { c: number };
  if (calCount.c === 0) {
    const insertCal = db.prepare(
      "INSERT INTO calendar_events (title, start_time, end_time, location, description, attendees, color, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    const laterToday = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const laterTodayEnd = new Date(laterToday.getTime() + 45 * 60 * 1000);
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    tomorrow.setHours(10, 0, 0, 0);
    const tomorrowEnd = new Date(tomorrow.getTime() + 60 * 60 * 1000);

    insertCal.run(
      "Neural Systems Diagnostic",
      laterToday.toISOString(),
      laterTodayEnd.toISOString(),
      "Command Core",
      "Automated telemetry & voice synthesis calibration.",
      JSON.stringify(["Ultron Core"]),
      "#f43f5e",
      isoNow
    );
    insertCal.run(
      "Market Open & Portfolio Briefing",
      tomorrow.toISOString(),
      tomorrowEnd.toISOString(),
      "HUD Terminal",
      "Review semiconductor & AI equity movements.",
      JSON.stringify(["Operator"]),
      "#06b6d4",
      isoNow
    );
  }

  const contactCount = db.prepare("SELECT COUNT(*) as c FROM contacts").get() as { c: number };
  if (contactCount.c === 0) {
    const insertContact = db.prepare(
      "INSERT INTO contacts (name, phone, role, notes) VALUES (?, ?, ?, ?)"
    );
    insertContact.run("Alex Mercer", "+15550142001", "Engineering Lead", "Primary systems contact");
    insertContact.run("Elena Vance", "+15550198832", "Operations", "Scheduling & briefings");
    insertContact.run("Marcus Thorne", "+15550174410", "Market Strategist", "Equities & macro alerts");
  }
}

seedIfEmpty();
