import { db } from "../db.js";
import { getConfig } from "../config.js";

export interface Contact {
  id: number;
  name: string;
  phone: string;
  role: string;
  notes: string;
}

export interface CallLog {
  id: number;
  contact_name: string;
  phone: string;
  direction: string;
  status: string;
  mode: string;
  duration_sec: number;
  notes: string;
  twilio_sid: string;
  created_at: string;
}

export function listContacts(): Contact[] {
  return db.prepare("SELECT * FROM contacts ORDER BY name ASC").all() as unknown as Contact[];
}

export function addContact(input: {
  name: string;
  phone: string;
  role?: string;
  notes?: string;
}): Contact {
  const res = db
    .prepare("INSERT INTO contacts (name, phone, role, notes) VALUES (?, ?, ?, ?)")
    .run(input.name.trim(), input.phone.trim(), input.role?.trim() || "", input.notes?.trim() || "");
  return db
    .prepare("SELECT * FROM contacts WHERE id = ?")
    .get(Number(res.lastInsertRowid)) as unknown as Contact;
}

export function deleteContact(id: number): boolean {
  return db.prepare("DELETE FROM contacts WHERE id = ?").run(id).changes > 0;
}

export function findContact(query: string): Contact | undefined {
  const clean = query.trim().toLowerCase();
  const contacts = listContacts();
  return contacts.find(
    (c) =>
      c.name.toLowerCase().includes(clean) ||
      c.phone.replace(/\D/g, "").includes(clean.replace(/\D/g, "") || "__none__")
  );
}

export function listCallLogs(limit = 30): CallLog[] {
  return db
    .prepare("SELECT * FROM call_logs ORDER BY id DESC LIMIT ?")
    .all(limit) as unknown as CallLog[];
}

export function updateCallDuration(id: number, durationSec: number, status = "completed") {
  db.prepare("UPDATE call_logs SET duration_sec = ?, status = ? WHERE id = ?").run(
    Math.max(0, Math.round(durationSec)),
    status,
    id
  );
}

export async function initiateCall(input: {
  target: string;
  message?: string;
}): Promise<{
  callLog: CallLog;
  mode: "twilio" | "simulated";
  message: string;
}> {
  const cfg = getConfig();
  const matchedContact = findContact(input.target);
  const contactName = matchedContact?.name || input.target;
  const phone = matchedContact?.phone || input.target;
  const spokenBrief =
    input.message?.trim() ||
    `Greetings. This is Ultron calling on behalf of my operator.`;

  const now = new Date().toISOString();

  if (cfg.twilioAccountSid && cfg.twilioAuthToken && cfg.twilioPhoneNumber) {
    const cleanPhone = phone.startsWith("+") ? phone : `+${phone.replace(/\D/g, "")}`;
    const twiml = `<Response><Say voice="Polly.Matthew">${escapeXml(spokenBrief)}</Say></Response>`;
    const params = new URLSearchParams({
      To: cleanPhone,
      From: cfg.twilioPhoneNumber,
      Twiml: twiml,
    });

    const authHeader = Buffer.from(
      `${cfg.twilioAccountSid}:${cfg.twilioAuthToken}`
    ).toString("base64");

    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${cfg.twilioAccountSid}/Calls.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      }
    );

    const data = (await resp.json()) as { sid?: string; status?: string; message?: string };
    if (!resp.ok) {
      throw new Error(data.message || `Twilio call failed (${resp.status})`);
    }

    const res = db
      .prepare(
        "INSERT INTO call_logs (contact_name, phone, direction, status, mode, duration_sec, notes, twilio_sid, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        contactName,
        cleanPhone,
        "outbound",
        data.status || "queued",
        "twilio",
        0,
        spokenBrief,
        data.sid || "",
        now
      );

    const callLog = db
      .prepare("SELECT * FROM call_logs WHERE id = ?")
      .get(Number(res.lastInsertRowid)) as unknown as CallLog;

    return {
      callLog,
      mode: "twilio",
      message: `Outbound Twilio call initiated to ${contactName} (${cleanPhone}).`,
    };
  }

  // Built-in interactive VoIP call simulation mode when Twilio isn't configured
  const res = db
    .prepare(
      "INSERT INTO call_logs (contact_name, phone, direction, status, mode, duration_sec, notes, twilio_sid, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .run(
      contactName,
      phone,
      "outbound",
      "active",
      "simulated",
      0,
      spokenBrief,
      "",
      now
    );

  const callLog = db
    .prepare("SELECT * FROM call_logs WHERE id = ?")
    .get(Number(res.lastInsertRowid)) as unknown as CallLog;

  return {
    callLog,
    mode: "simulated",
    message: `Simulated neural VoIP channel opened with ${contactName} (${phone}). Configure Twilio in Settings for live PSTN calls.`,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
