import React, { useEffect, useState } from "react";
import { Phone, PhoneCall, PhoneOff, Plus, Trash2, User } from "lucide-react";
import type { ActiveCallSession, CallLog, Contact } from "../types";

interface CallsPanelProps {
  contacts: Contact[];
  logs: CallLog[];
  activeCall: ActiveCallSession | null;
  twilioConfigured: boolean;
  onDial: (target: string, message?: string) => Promise<void>;
  onEndCall: () => Promise<void>;
  onAddContact: (c: { name: string; phone: string; role?: string }) => Promise<void>;
  onDeleteContact: (id: number) => Promise<void>;
}

export const CallsPanel: React.FC<CallsPanelProps> = ({
  contacts,
  logs,
  activeCall,
  twilioConfigured,
  onDial,
  onEndCall,
  onAddContact,
  onDeleteContact,
}) => {
  const [dialTarget, setDialTarget] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newRole, setNewRole] = useState("");

  useEffect(() => {
    if (!activeCall) {
      setElapsed(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - activeCall.startedAt) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeCall]);

  const fmtTime = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const handleDialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dialTarget.trim()) return;
    await onDial(dialTarget.trim());
    setDialTarget("");
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    await onAddContact({
      name: newName.trim(),
      phone: newPhone.trim(),
      role: newRole.trim() || undefined,
    });
    setNewName("");
    setNewPhone("");
    setNewRole("");
    setShowAdd(false);
  };

  return (
    <div className="flex h-full flex-col gap-3">
      {activeCall && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 shadow-[0_0_24px_rgba(16,185,129,0.15)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                <PhoneCall className="h-4 w-4 animate-pulse" />
              </span>
              <div>
                <p className="text-xs font-semibold text-white">{activeCall.contactName}</p>
                <p className="text-[11px] font-mono-tech text-emerald-300">
                  {activeCall.phone} • {activeCall.mode.toUpperCase()} • {fmtTime(elapsed)}
                </p>
              </div>
            </div>
            <button
              onClick={onEndCall}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-500/25 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 ring-1 ring-rose-500/50 hover:bg-rose-500/40"
            >
              <PhoneOff className="h-3.5 w-3.5" /> End
            </button>
          </div>
          {activeCall.brief && (
            <p className="mt-2 rounded-lg bg-black/30 px-2.5 py-1.5 text-[11px] text-slate-300">
              Brief: "{activeCall.brief}"
            </p>
          )}
        </div>
      )}

      <form onSubmit={handleDialSubmit} className="flex gap-2">
        <input
          type="text"
          value={dialTarget}
          onChange={(e) => setDialTarget(e.target.value)}
          placeholder="Name or +1 phone number..."
          className="flex-1 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30"
        >
          <Phone className="h-3.5 w-3.5" /> Dial
        </button>
      </form>

      <div className="flex items-center justify-between text-[11px]">
        <span className="font-mono-tech text-slate-400">
          MODE:{" "}
          <span className={twilioConfigured ? "text-emerald-300" : "text-amber-300"}>
            {twilioConfigured ? "TWILIO LIVE PSTN" : "NEURAL VOIP SIM"}
          </span>
        </span>
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-slate-300 hover:bg-white/10"
        >
          <Plus className="h-3 w-3" /> Contact
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="space-y-2 rounded-xl border border-emerald-500/30 bg-slate-950/80 p-2.5"
        >
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Name"
              required
              className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
            <input
              type="text"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="+1555..."
              required
              className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              placeholder="Role (optional)"
              className="flex-1 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-500/25 px-3 py-1 text-xs font-semibold text-emerald-200"
            >
              Add
            </button>
          </div>
        </form>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        <div>
          <p className="mb-1.5 text-[10px] font-mono-tech uppercase tracking-widest text-slate-500">
            Directory ({contacts.length})
          </p>
          <div className="space-y-1.5">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="group flex items-center justify-between rounded-xl border border-white/6 bg-slate-900/50 px-3 py-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
                    <User className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-white">{c.name}</p>
                    <p className="truncate text-[11px] font-mono-tech text-slate-400">
                      {c.phone} {c.role ? `• ${c.role}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onDial(c.name)}
                    className="rounded-lg bg-emerald-500/15 p-1.5 text-emerald-300 hover:bg-emerald-500/30"
                    title={`Call ${c.name}`}
                  >
                    <Phone className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => onDeleteContact(c.id)}
                    className="rounded-lg p-1.5 text-slate-500 opacity-0 hover:text-rose-400 group-hover:opacity-100"
                    title="Delete contact"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {logs.length > 0 && (
          <div>
            <p className="mb-1.5 text-[10px] font-mono-tech uppercase tracking-widest text-slate-500">
              Recent Comms ({logs.length})
            </p>
            <div className="space-y-1.5">
              {logs.slice(0, 6).map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-lg border border-white/5 bg-slate-950/50 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-slate-200">{l.contact_name}</span>{" "}
                    <span className="text-slate-500">({l.mode})</span>
                  </div>
                  <span className="font-mono-tech text-slate-400">
                    {l.duration_sec}s • {l.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
