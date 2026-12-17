import { db } from "../db.js";

export interface CalendarEvent {
  id: number;
  title: string;
  start_time: string;
  end_time: string;
  location: string;
  description: string;
  attendees: string[];
  color: string;
  created_at: string;
}

interface RawEventRow {
  id: number;
  title: string;
  start_time: string;
  end_time: string;
  location: string;
  description: string;
  attendees: string;
  color: string;
  created_at: string;
}

function mapEvent(row: RawEventRow): CalendarEvent {
  let attendees: string[] = [];
  try {
    attendees = JSON.parse(row.attendees || "[]");
  } catch {
    attendees = [];
  }
  return { ...row, attendees };
}

export function listEvents(opts?: { from?: string; to?: string; limit?: number }): CalendarEvent[] {
  const limit = opts?.limit ?? 50;
  let sql = "SELECT * FROM calendar_events WHERE 1=1";
  const params: Array<string | number> = [];

  if (opts?.from) {
    sql += " AND end_time >= ?";
    params.push(opts.from);
  }
  if (opts?.to) {
    sql += " AND start_time <= ?";
    params.push(opts.to);
  }

  sql += " ORDER BY start_time ASC LIMIT ?";
  params.push(limit);

  const rows = db.prepare(sql).all(...params) as unknown as RawEventRow[];
  return rows.map(mapEvent);
}

export function createEvent(input: {
  title: string;
  startTime: string;
  endTime?: string;
  location?: string;
  description?: string;
  attendees?: string[];
  color?: string;
}): CalendarEvent {
  const start = new Date(input.startTime);
  if (Number.isNaN(start.getTime())) {
    throw new Error(`Invalid startTime: ${input.startTime}`);
  }
  const end = input.endTime
    ? new Date(input.endTime)
    : new Date(start.getTime() + 60 * 60 * 1000);
  if (Number.isNaN(end.getTime())) {
    throw new Error(`Invalid endTime: ${input.endTime}`);
  }

  const now = new Date().toISOString();
  const res = db
    .prepare(
      "INSERT INTO calendar_events (title, start_time, end_time, location, description, attendees, color, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .run(
      input.title.trim(),
      start.toISOString(),
      end.toISOString(),
      input.location?.trim() || "",
      input.description?.trim() || "",
      JSON.stringify(input.attendees ?? []),
      input.color || "#f43f5e",
      now
    );

  const row = db
    .prepare("SELECT * FROM calendar_events WHERE id = ?")
    .get(Number(res.lastInsertRowid)) as unknown as RawEventRow;
  return mapEvent(row);
}

export function deleteEvent(id: number): boolean {
  const res = db.prepare("DELETE FROM calendar_events WHERE id = ?").run(id);
  return res.changes > 0;
}

export function findEventsByQuery(query: string): CalendarEvent[] {
  const q = `%${query.trim()}%`;
  const rows = db
    .prepare(
      "SELECT * FROM calendar_events WHERE title LIKE ? OR description LIKE ? OR location LIKE ? ORDER BY start_time ASC LIMIT 20"
    )
    .all(q, q, q) as unknown as RawEventRow[];
  return rows.map(mapEvent);
}

function toIcsDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function exportEventsIcs(): string {
  const events = listEvents({ limit: 200 });
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ULTRON AI//Calendar//EN",
  ];
  for (const ev of events) {
    const cleanLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();
    lines.push(
      "BEGIN:VEVENT",
      `UID:ultron-event-${ev.id}@ultron.local`,
      `DTSTAMP:${toIcsDate(ev.created_at)}`,
      `DTSTART:${toIcsDate(ev.start_time)}`,
      `DTEND:${toIcsDate(ev.end_time)}`,
      `SUMMARY:${cleanLine(ev.title)}`,
      ...(ev.location ? [`LOCATION:${cleanLine(ev.location)}`] : []),
      ...(ev.description
        ? [`DESCRIPTION:${ev.description.replace(/\r/g, "").replace(/\n/g, "\\n")}`]
        : []),
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
