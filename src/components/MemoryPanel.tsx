import React, { useState } from "react";
import { Brain, Plus, Search, Trash2 } from "lucide-react";
import type { MemoryItem } from "../types";

interface MemoryPanelProps {
  memories: MemoryItem[];
  onAddMemory: (payload: {
    content: string;
    category: string;
    importance: number;
  }) => Promise<void>;
  onDeleteMemory: (id: number) => Promise<void>;
}

const CATEGORIES = ["all", "fact", "preference", "project", "person", "reminder", "system"];

export const MemoryPanel: React.FC<MemoryPanelProps> = ({
  memories,
  onAddMemory,
  onDeleteMemory,
}) => {
  const [filterCat, setFilterCat] = useState("all");
  const [search, setSearch] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newCat, setNewCat] = useState("fact");

  const filtered = memories.filter((m) => {
    if (filterCat !== "all" && m.category !== filterCat) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        m.content.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    await onAddMemory({
      content: newContent.trim(),
      category: newCat,
      importance: 7,
    });
    setNewContent("");
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Query neural memory graph..."
          className="w-full rounded-xl border border-white/10 bg-slate-950/70 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500/60 focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap gap-1">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setFilterCat(c)}
            className={`rounded-lg px-2 py-0.5 text-[10px] font-mono-tech uppercase transition ${
              filterCat === c
                ? "bg-blue-500/25 text-blue-200 ring-1 ring-blue-400/50"
                : "bg-white/5 text-slate-400 hover:bg-white/10"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <form onSubmit={handleAdd} className="flex gap-1.5">
        <select
          value={newCat}
          onChange={(e) => setNewCat(e.target.value)}
          className="rounded-xl border border-white/10 bg-slate-950/80 px-2 py-1.5 text-[11px] text-slate-300 focus:outline-none"
        >
          <option value="fact">Fact</option>
          <option value="preference">Pref</option>
          <option value="project">Project</option>
          <option value="person">Person</option>
          <option value="reminder">Reminder</option>
        </select>
        <input
          type="text"
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Store new memory..."
          className="flex-1 rounded-xl border border-white/10 bg-slate-950/70 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-blue-500/60 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-xl bg-blue-500/20 px-2.5 py-1.5 text-blue-300 ring-1 ring-blue-500/40 hover:bg-blue-500/30"
          title="Save memory"
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>

      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 py-8 text-center">
            <Brain className="mb-2 h-6 w-6 text-blue-400/60" />
            <p className="text-xs text-slate-400">No matching memory nodes.</p>
          </div>
        ) : (
          filtered.map((m) => (
            <div
              key={m.id}
              className="group rounded-xl border border-white/8 bg-slate-900/55 p-2.5 transition hover:border-blue-500/30"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-mono-tech uppercase text-blue-300">
                    {m.category}
                  </span>
                  <span className="font-mono-tech text-[10px] text-slate-500">
                    IMP {m.importance}/10
                  </span>
                </div>
                <button
                  onClick={() => onDeleteMemory(m.id)}
                  className="rounded p-1 text-slate-500 opacity-0 transition hover:text-rose-400 group-hover:opacity-100"
                  title="Forget memory"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{m.content}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
