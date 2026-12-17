import nodemailer from "nodemailer";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { db } from "../db.js";
import { getConfig } from "../config.js";

export type EmailFolder = "inbox" | "sent" | "draft";

export interface EmailMessage {
  id: number;
  folder: EmailFolder;
  external_uid: string;
  from_addr: string;
  to_addr: string;
  subject: string;
  body: string;
  is_read: number;
  delivery_mode: string;
  created_at: string;
}

export function listEmails(folder?: EmailFolder, query?: string): EmailMessage[] {
  let sql = "SELECT * FROM emails WHERE 1=1";
  const params: string[] = [];

  if (folder) {
    sql += " AND folder = ?";
    params.push(folder);
  }
  if (query && query.trim()) {
    const q = `%${query.trim()}%`;
    sql += " AND (from_addr LIKE ? OR to_addr LIKE ? OR subject LIKE ? OR body LIKE ?)";
    params.push(q, q, q, q);
  }

  sql += " ORDER BY created_at DESC, id DESC LIMIT 100";
  return db.prepare(sql).all(...params) as unknown as EmailMessage[];
}

export function saveDraftEmail(input: {
  to: string;
  subject: string;
  body: string;
}): EmailMessage {
  const cfg = getConfig();
  const now = new Date().toISOString();
  const uid = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const res = db
    .prepare(
      `INSERT INTO emails
        (folder, external_uid, from_addr, to_addr, subject, body, is_read, delivery_mode, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      "draft",
      uid,
      cfg.emailUser || "operator@ultron.local",
      input.to.trim(),
      input.subject.trim() || "(No subject)",
      input.body.trim(),
      1,
      "draft",
      now
    );

  return db
    .prepare("SELECT * FROM emails WHERE id = ?")
    .get(Number(res.lastInsertRowid)) as unknown as EmailMessage;
}

export async function sendEmail(input: {
  to: string;
  subject: string;
  body: string;
}): Promise<{
  email: EmailMessage;
  mode: "smtp" | "local-outbox";
  message: string;
}> {
  const cfg = getConfig();
  const now = new Date().toISOString();
  const uid = `sent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const to = input.to.trim();
  const subject = input.subject.trim() || "(No subject)";
  const body = input.body.trim();

  if (cfg.emailUser && cfg.emailPass && cfg.emailSmtpHost) {
    const transporter = nodemailer.createTransport({
      host: cfg.emailSmtpHost,
      port: cfg.emailSmtpPort || 465,
      secure: (cfg.emailSmtpPort || 465) === 465,
      auth: {
        user: cfg.emailUser,
        pass: cfg.emailPass,
      },
    });

    const info = await transporter.sendMail({
      from: cfg.emailFromName
        ? `"${cfg.emailFromName}" <${cfg.emailUser}>`
        : cfg.emailUser,
      to,
      subject,
      text: body,
    });

    const res = db
      .prepare(
        `INSERT INTO emails
          (folder, external_uid, from_addr, to_addr, subject, body, is_read, delivery_mode, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        "sent",
        info.messageId || uid,
        cfg.emailUser,
        to,
        subject,
        body,
        1,
        "smtp",
        now
      );

    const saved = db
      .prepare("SELECT * FROM emails WHERE id = ?")
      .get(Number(res.lastInsertRowid)) as unknown as EmailMessage;

    return {
      email: saved,
      mode: "smtp",
      message: `Email sent via SMTP to ${to}.`,
    };
  }

  // Fallback: store in local sent/outbox when SMTP credentials aren't configured yet
  const res = db
    .prepare(
      `INSERT INTO emails
        (folder, external_uid, from_addr, to_addr, subject, body, is_read, delivery_mode, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      "sent",
      uid,
      cfg.emailUser || "operator@ultron.local",
      to,
      subject,
      body,
      1,
      "local-outbox",
      now
    );

  const saved = db
    .prepare("SELECT * FROM emails WHERE id = ?")
    .get(Number(res.lastInsertRowid)) as unknown as EmailMessage;

  return {
    email: saved,
    mode: "local-outbox",
    message: `Saved email to local Outbox for ${to}. Add Email SMTP credentials in Keys & Voice to send live emails.`,
  };
}

export async function syncEmailInbox(limit = 15): Promise<{
  syncedCount: number;
  connected: boolean;
  emails: EmailMessage[];
  message: string;
}> {
  const cfg = getConfig();
  if (!cfg.emailUser || !cfg.emailPass || !cfg.emailImapHost) {
    return {
      syncedCount: 0,
      connected: false,
      emails: listEmails("inbox"),
      message:
        "Email IMAP credentials are not configured. Add EMAIL_USER, EMAIL_PASS (App Password), and IMAP host in Keys & Voice.",
    };
  }

  const client = new ImapFlow({
    host: cfg.emailImapHost,
    port: cfg.emailImapPort || 993,
    secure: (cfg.emailImapPort || 993) === 993,
    auth: {
      user: cfg.emailUser,
      pass: cfg.emailPass,
    },
    logger: false,
  });

  let syncedCount = 0;
  try {
    await client.connect();
    const lock = await client.getMailboxLock("INBOX");
    try {
      const total = client.mailbox ? client.mailbox.exists : 0;
      if (total > 0) {
        const startSeq = Math.max(1, total - limit + 1);
        const upsert = db.prepare(
          `INSERT INTO emails
            (folder, external_uid, from_addr, to_addr, subject, body, is_read, delivery_mode, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(folder, external_uid) DO UPDATE SET
            is_read = excluded.is_read`
        );

        for await (const msg of client.fetch(`${startSeq}:${total}`, {
          uid: true,
          flags: true,
          source: true,
        })) {
          if (!msg.source) continue;
          const parsed = await simpleParser(msg.source);
          const fromText = parsed.from?.text || "Unknown Sender";
          const toText = Array.isArray(parsed.to)
            ? parsed.to.map((t) => t.text).join(", ")
            : parsed.to?.text || cfg.emailUser;
          const subject = parsed.subject || "(No subject)";
          const textBody = (
            parsed.text ||
            (parsed.html ? parsed.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ") : "")
          )
            .trim()
            .slice(0, 4000);
          const createdAt = (parsed.date || new Date()).toISOString();
          const isRead = msg.flags?.has("\\Seen") ? 1 : 0;

          upsert.run(
            "inbox",
            `imap-${msg.uid}`,
            fromText,
            toText,
            subject,
            textBody,
            isRead,
            "imap",
            createdAt
          );
          syncedCount += 1;
        }
      }
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }

  return {
    syncedCount,
    connected: true,
    emails: listEmails("inbox"),
    message: `Synced ${syncedCount} message(s) from ${cfg.emailImapHost}.`,
  };
}

export function markEmailRead(id: number): boolean {
  return db.prepare("UPDATE emails SET is_read = 1 WHERE id = ?").run(id).changes > 0;
}

export function deleteEmail(id: number): boolean {
  return db.prepare("DELETE FROM emails WHERE id = ?").run(id).changes > 0;
}
