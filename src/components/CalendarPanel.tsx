import React, { useState } from "react";
import { Calendar, Clock, Download, MapPin, Plus, Trash2 } from "lucide-react";
import type { CalendarEvent } from "../types";

interface CalendarPanelProps {
  events: CalendarEvent[];
  onCreateEvent: (payload: {
    title: string;
    startTime: string;
    location?: string;
    description?: string;
  }) => Promise<void>;
  onDeleteEvent: (id: number) => Promise<void>;
}

export const CalendarPanel: React.FC<CalendarPanelProps> = ({
  events,
  onCreateEvent,
  onDeleteEvent,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [dateTime, setDateTime] = useState(() => {
    const d = new Date(Date.now() + 3600_000);
    d.setMinutes(0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const [location, setLocation] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dateTime) return;
    await onCreateEvent({
      title: title.trim(),
      startTime: new Date(dateTime).toISOString(),
      location: location.trim() || undefined,
    });
    setTitle("");
    setLocation("");
    setShowAdd(false);
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono-tech uppercase tracking-wider text-cyan-300">
          {events.length} Scheduled Node{events.length === 1 ? "" : "s"}
        </span>
        <div className="flex items-center gap-2">
          <a
            href="/api/calendar/export.ics"
            download="ultron-calendar.ics"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 transition hover:bg-white/10"
          >
            <Download className="h-3 w-3" /> .ICS
          </a>
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 ring-1 ring-cyan-500/40 transition hover:bg-cyan-500/30"
          >
            <Plus className="h-3.5 w-3.5" /> Event
          </button>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="space-y-2 rounded-xl border border-cyan-500/30 bg-slate-950/80 p-3"
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Event title..."
            required
            className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              required
              className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-200 focus:border-cyan-400 focus:outline-none"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location (optional)"
              className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg px-2.5 py-1 text-[11px] text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-cyan-500/25 px-3 py-1 text-[11px] font-semibold text-cyan-200 ring-1 ring-cyan-400/50 hover:bg-cyan-500/35"
            >
              Save
            </button>
          </div>
        </form>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {events.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 py-10 text-center">
            <Calendar className="mb-2 h-7 w-7 text-cyan-400/60" />
            <p className="text-xs text-slate-400">No events scheduled.</p>
          </div>
        ) : (
          events.map((ev) => {
            const start = new Date(ev.start_time);
            const end = new Date(ev.end_time);
            return (
              <div
                key={ev.id}
                className="group relative rounded-xl border border-white/8 bg-slate-900/55 p-3 transition hover:border-cyan-500/35"
              >
                <div
                  className="absolute bottom-3 left-0 top-3 w-1 rounded-r-full"
                  style={{ backgroundColor: ev.color || "#06b6d4" }}
                />
                <div className="flex items-start justify-between gap-2 pl-2">
                  <div className="min-w-0">
                    <h4 className="truncate text-xs font-semibold text-white">{ev.title}</h4>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-cyan-400" />
                        {start.toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })}{" "}
                        •{" "}
                        {start.toLocaleTimeString(undefined, {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {" – "}
                        {end.toLocaleTimeString(undefined, {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {ev.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-rose-400" />
                          {ev.location}
                        </span>
                      )}
                    </div>
                    {ev.description && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                        {ev.description}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => onDeleteEvent(ev.id)}
                    className="rounded-lg p-1 text-slate-500 opacity-0 transition hover:bg-rose-500/20 hover:text-rose-300 group-hover:opacity-100"
                    title="Delete event"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
