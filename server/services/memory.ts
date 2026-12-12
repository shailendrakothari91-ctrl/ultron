import { db } from "../db.js";

export interface MemoryItem {
  id: number;
  category: string;
  content: string;
  importance: number;
  tags: string[];
  created_at: string;
  last_accessed_at: string;
}

interface RawMemoryRow {
  id: number;
  category: string;
  content: string;
  importance: number;
  tags: string;
  created_at: string;
  last_accessed_at: string;
}

function mapRow(row: RawMemoryRow): MemoryItem {
  let tags: string[] = [];
  try {
    tags = JSON.parse(row.tags || "[]");
  } catch {
    tags = [];
  }
  return { ...row, tags };
}

export function listMemories(category?: string, limit = 50): MemoryItem[] {
  if (category && category !== "all") {
    const rows = db
      .prepare(
        "SELECT * FROM memories WHERE category = ? ORDER BY importance DESC, id DESC LIMIT ?"
      )
      .all(category, limit) as unknown as RawMemoryRow[];
    return rows.map(mapRow);
  }
  const rows = db
    .prepare("SELECT * FROM memories ORDER BY importance DESC, id DESC LIMIT ?")
    .all(limit) as unknown as RawMemoryRow[];
  return rows.map(mapRow);
}

export function addMemory(input: {
  content: string;
  category?: string;
  importance?: number;
  tags?: string[];
}): MemoryItem {
  const now = new Date().toISOString();
  const category = input.category || "fact";
  const importance = Math.max(1, Math.min(10, Math.round(input.importance ?? 6)));
  const tags = Array.isArray(input.tags) ? input.tags : [];

  const result = db
    .prepare(
      "INSERT INTO memories (category, content, importance, tags, created_at, last_accessed_at) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(category, input.content.trim(), importance, JSON.stringify(tags), now, now);

  const row = db
    .prepare("SELECT * FROM memories WHERE id = ?")
    .get(Number(result.lastInsertRowid)) as unknown as RawMemoryRow;
  return mapRow(row);
}

export function deleteMemory(id: number): boolean {
  const res = db.prepare("DELETE FROM memories WHERE id = ?").run(id);
  return res.changes > 0;
}

export function searchMemories(query: string, limit = 8): MemoryItem[] {
  const all = listMemories(undefined, 200);
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) {
    return all.slice(0, limit);
  }

  const scored = all
    .map((m) => {
      const hay = `${m.category} ${m.content} ${m.tags.join(" ")}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 3;
      }
      score += m.importance * 0.25;
      return { m, score };
    })
    .filter((x) => x.score > x.m.importance * 0.25 || tokens.length === 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.m);

  if (scored.length > 0) {
    const now = new Date().toISOString();
    const touch = db.prepare("UPDATE memories SET last_accessed_at = ? WHERE id = ?");
    for (const item of scored) {
      touch.run(now, item.id);
    }
  }

  return scored;
}

export function getContextMemories(userMessage: string): MemoryItem[] {
  const highImportance = listMemories(undefined, 50).filter((m) => m.importance >= 8);
  const relevant = searchMemories(userMessage, 6);
  const seen = new Set<number>();
  const combined: MemoryItem[] = [];
  for (const m of [...highImportance.slice(0, 4), ...relevant]) {
    if (!seen.has(m.id)) {
      seen.add(m.id);
      combined.push(m);
    }
  }
  return combined.slice(0, 10);
}
