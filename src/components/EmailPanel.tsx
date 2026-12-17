import React, { useState } from "react";
import { Inbox, Mail, RefreshCw, Reply, Send, Trash2 } from "lucide-react";
import type { EmailFolder, EmailMessage } from "../types";

interface EmailPanelProps {
  emails: EmailMessage[];
  configured: boolean;
  emailUser?: string;
  onSyncInbox: () => Promise<{ message?: string }>;
  onSendEmail: (payload: {
    to: string;
    subject: string;
    body: string;
  }) => Promise<{ message?: string }>;
  onSaveDraft: (payload: { to: string; subject: string; body: string }) => Promise<void>;
  onMarkRead: (id: number) => Promise<void>;
  onDeleteEmail: (id: number) => Promise<void>;
}

export const EmailPanel: React.FC<EmailPanelProps> = ({
  emails,
  configured,
  emailUser,
  onSyncInbox,
  onSendEmail,
  onSaveDraft,
  onMarkRead,
  onDeleteEmail,
}) => {
  const [folder, setFolder] = useState<EmailFolder | "compose">("inbox");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const handleSync = async () => {
    setBusy(true);
    setNotice("");
    try {
      const res = await onSyncInbox();
      if (res?.message) setNotice(res.message);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Sync failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!to.trim() || (!subject.trim() && !body.trim())) return;
    setBusy(true);
    setNotice("");
    try {
      const res = await onSendEmail({
        to: to.trim(),
        subject: subject.trim() || "(No subject)",
        body: body.trim(),
      });
      setTo("");
      setSubject("");
      setBody("");
      setFolder("sent");
      if (res?.message) setNotice(res.message);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Send failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleDraft = async () => {
    if (!subject.trim() && !body.trim()) return;
    setBusy(true);
    try {
      await onSaveDraft({
        to: to.trim(),
        subject: subject.trim() || "(No subject)",
        body: body.trim(),
      });
      setTo("");
      setSubject("");
      setBody("");
      setFolder("draft");
      setNotice("Saved to Drafts.");
    } finally {
      setBusy(false);
    }
  };

  const startReply = (msg: EmailMessage) => {
    const addrMatch = msg.from_addr.match(/<([^>]+)>/);
    setTo(addrMatch ? addrMatch[1] : msg.from_addr);
    setSubject(msg.subject.startsWith("Re:") ? msg.subject : `Re: ${msg.subject}`);
    setBody(`\n\n--- Original Message ---\n${msg.body}`);
    setFolder("compose");
  };

  const folderItems = emails.filter((e) => e.folder === folder);
  const selected = folderItems.find((e) => e.id === selectedId) || null;

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-500/25 bg-slate-950/70 px-3 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 text-indigo-400" />
            <span className="font-display text-xs font-bold tracking-wider text-indigo-200">
              EMAIL MATRIX
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[9px] font-mono-tech ${
                configured
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-slate-800 text-slate-400"
              }`}
            >
              {configured ? emailUser || "SMTP/IMAP" : "LOCAL OUTBOX"}
            </span>
          </div>
          {notice && (
            <p className="mt-0.5 truncate text-[10px] text-indigo-200">{notice}</p>
          )}
        </div>

        <button
          onClick={handleSync}
          disabled={busy}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/25"
          title="Sync Inbox via IMAP"
        >
          <RefreshCw className={`h-3 w-3 ${busy ? "animate-spin" : ""}`} /> Sync
        </button>
      </div>

      {/* Folder Tabs */}
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-950/60 p-1">
        {(["inbox", "sent", "draft", "compose"] as const).map((f) => {
          const count = f === "compose" ? null : emails.filter((e) => e.folder === f).length;
          return (
            <button
              key={f}
              onClick={() => {
                setFolder(f);
                setSelectedId(null);
              }}
              className={`rounded-lg py-1.5 text-[10px] font-mono-tech uppercase transition ${
                folder === f
                  ? "bg-indigo-500/25 text-indigo-100 ring-1 ring-indigo-400/50"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {f}
              {count !== null ? ` (${count})` : ""}
            </button>
          );
        })}
      </div>

      {folder === "compose" ? (
        <form onSubmit={handleSend} className="flex flex-1 flex-col gap-2.5 overflow-y-auto pr-1">
          <input
            type="email"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="To (recipient@example.com)..."
            required
            className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject..."
            required
            className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={7}
            placeholder="Message body (or say 'Ultron, send an email to...')..."
            required
            className="flex-1 rounded-xl border border-white/10 bg-slate-950/75 p-3 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleDraft}
              disabled={busy}
              className="flex-1 rounded-xl bg-white/10 py-2 text-xs font-semibold text-white hover:bg-white/15"
            >
              Save Draft
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-500/30 py-2 text-xs font-semibold text-indigo-100 ring-1 ring-indigo-400/50 hover:bg-indigo-500/40"
            >
              <Send className="h-3.5 w-3.5" /> {configured ? "Send SMTP" : "Send / Queue"}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex-1 space-y-2 overflow-y-auto pr-1">
          {selected ? (
            <div className="space-y-2.5 rounded-xl border border-indigo-500/30 bg-slate-900/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => setSelectedId(null)}
                  className="text-[11px] font-mono-tech text-indigo-300 hover:underline"
                >
                  ← Back to {folder}
                </button>
                <div className="flex items-center gap-1.5">
                  {folder === "inbox" && (
                    <button
                      onClick={() => startReply(selected)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/20 px-2 py-1 text-[11px] text-indigo-200 hover:bg-indigo-500/30"
                    >
                      <Reply className="h-3 w-3" /> Reply
                    </button>
                  )}
                  <button
                    onClick={() => {
                      onDeleteEmail(selected.id);
                      setSelectedId(null);
                    }}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <h4 className="text-sm font-semibold text-white">{selected.subject}</h4>
              <p className="text-[11px] text-slate-400">
                From: <span className="text-slate-200">{selected.from_addr}</span> • To:{" "}
                <span className="text-slate-200">{selected.to_addr}</span>
              </p>
              <pre className="whitespace-pre-wrap rounded-lg bg-slate-950/70 p-2.5 font-sans text-xs leading-relaxed text-slate-200">
                {selected.body}
              </pre>
            </div>
          ) : folderItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 py-10 text-center">
              <Inbox className="mb-2 h-6 w-6 text-indigo-400/60" />
              <p className="text-xs text-slate-400">
                No messages in {folder}. Click Sync (with IMAP) or Compose.
              </p>
            </div>
          ) : (
            folderItems.map((m) => (
              <div
                key={m.id}
                onClick={() => {
                  setSelectedId(m.id);
                  if (!m.is_read) onMarkRead(m.id);
                }}
                className={`group cursor-pointer rounded-xl border p-2.5 transition ${
                  m.is_read
                    ? "border-white/6 bg-slate-900/50 hover:border-white/20"
                    : "border-indigo-500/35 bg-indigo-500/10 hover:border-indigo-400/60"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">{m.subject}</p>
                    <p className="truncate text-[11px] text-slate-400">
                      {folder === "inbox" ? m.from_addr : `To: ${m.to_addr}`}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteEmail(m.id);
                    }}
                    className="rounded p-1 text-slate-500 opacity-0 hover:text-rose-400 group-hover:opacity-100"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1 line-clamp-1 text-[11px] text-slate-400">{m.body}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
