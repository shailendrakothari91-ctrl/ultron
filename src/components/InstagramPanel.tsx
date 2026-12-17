import React, { useState } from "react";
import {
  ExternalLink,
  Heart,
  Instagram,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { InstagramOverview } from "../types";

interface InstagramPanelProps {
  overview: InstagramOverview;
  onRefresh: () => Promise<void>;
  onCreateDraft: (payload: {
    caption: string;
    hashtags?: string;
    imageUrl?: string;
  }) => Promise<void>;
  onPublishPost: (payload: {
    caption: string;
    hashtags?: string;
    imageUrl: string;
  }) => Promise<void>;
  onDeleteDraft: (id: number) => Promise<void>;
  onReplyComment: (mediaId: string, message: string) => Promise<void>;
}

export const InstagramPanel: React.FC<InstagramPanelProps> = ({
  overview,
  onRefresh,
  onCreateDraft,
  onPublishPost,
  onDeleteDraft,
  onReplyComment,
}) => {
  const [tab, setTab] = useState<"feed" | "compose">("feed");
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("#ultron #ai #futurism");
  const [imageUrl, setImageUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const handleRefresh = async () => {
    setBusy(true);
    try {
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) return;
    setBusy(true);
    setStatusMsg("");
    try {
      await onCreateDraft({
        caption: caption.trim(),
        hashtags: hashtags.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
      });
      setCaption("");
      setImageUrl("");
      setStatusMsg("Draft saved to neural queue.");
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    if (!caption.trim() || !imageUrl.trim()) {
      setStatusMsg("Caption and a public Image URL are required to publish.");
      return;
    }
    setBusy(true);
    setStatusMsg("");
    try {
      await onPublishPost({
        caption: caption.trim(),
        hashtags: hashtags.trim() || undefined,
        imageUrl: imageUrl.trim(),
      });
      setCaption("");
      setImageUrl("");
      setStatusMsg("Published live to Instagram.");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Publish failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Profile / Connection Header */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-pink-500/25 bg-slate-950/70 px-3 py-2.5">
        {overview.connected && overview.profile ? (
          <div className="flex items-center gap-2.5 min-w-0">
            {overview.profile.profile_picture_url ? (
              <img
                src={overview.profile.profile_picture_url}
                alt={overview.profile.username}
                className="h-8 w-8 rounded-full object-cover ring-1 ring-pink-400/50"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-pink-500/20 text-pink-300">
                <Instagram className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">
                @{overview.profile.username}
              </p>
              <p className="font-mono-tech text-[10px] text-pink-300">
                {overview.profile.followers_count ?? 0} followers •{" "}
                {overview.profile.media_count ?? overview.media.length} posts
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <Instagram className="h-4 w-4 shrink-0 text-pink-400" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-200">
                Instagram Studio & Queue
              </p>
              <p className="truncate text-[10px] text-slate-400">
                {overview.error
                  ? overview.error
                  : "Draft posts locally or add IG Graph Token in Keys & Voice."}
              </p>
            </div>
          </div>
        )}

        <button
          onClick={handleRefresh}
          disabled={busy}
          className="shrink-0 rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10"
          title="Refresh Instagram feed"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950/60 p-1">
        <button
          onClick={() => setTab("feed")}
          className={`rounded-lg py-1.5 text-[11px] font-mono-tech uppercase transition ${
            tab === "feed"
              ? "bg-pink-500/20 text-pink-200 ring-1 ring-pink-500/40"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Feed & Drafts ({overview.media.length + overview.drafts.length})
        </button>
        <button
          onClick={() => setTab("compose")}
          className={`rounded-lg py-1.5 text-[11px] font-mono-tech uppercase transition ${
            tab === "compose"
              ? "bg-pink-500/20 text-pink-200 ring-1 ring-pink-500/40"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Compose Post
        </button>
      </div>

      {tab === "compose" ? (
        <form onSubmit={handleSaveDraft} className="flex flex-1 flex-col gap-2.5 overflow-y-auto pr-1">
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={4}
            placeholder="Write caption or say 'Ultron, draft an Instagram post about...'"
            className="w-full rounded-xl border border-white/10 bg-slate-950/75 p-3 text-xs text-white placeholder:text-slate-500 focus:border-pink-500/60 focus:outline-none"
          />
          <input
            type="text"
            value={hashtags}
            onChange={(e) => setHashtags(e.target.value)}
            placeholder="#hashtags"
            className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3 py-2 text-xs text-pink-200 placeholder:text-slate-500 focus:border-pink-500/60 focus:outline-none"
          />
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Public Image URL (required for live publish)"
            className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-pink-500/60 focus:outline-none"
          />

          {statusMsg && (
            <p className="rounded-lg bg-pink-500/15 px-3 py-1.5 text-[11px] text-pink-200">
              {statusMsg}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || !caption.trim()}
              className="flex-1 rounded-xl bg-white/10 py-2 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-40"
            >
              Save Draft
            </button>
            <button
              type="button"
              onClick={handlePublish}
              disabled={busy || !overview.connected || !caption.trim() || !imageUrl.trim()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-pink-500/25 py-2 text-xs font-semibold text-pink-200 ring-1 ring-pink-500/45 hover:bg-pink-500/35 disabled:opacity-40"
              title={
                overview.connected
                  ? "Publish directly via Instagram Graph API"
                  : "Connect Instagram Token in Keys & Voice to publish live"
              }
            >
              <Send className="h-3.5 w-3.5" /> Publish Live
            </button>
          </div>
        </form>
      ) : (
        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
          {overview.media.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] font-mono-tech uppercase tracking-widest text-slate-500">
                Live Posts ({overview.media.length})
              </p>
              {overview.media.map((post) => (
                <div
                  key={post.id}
                  className="rounded-xl border border-white/8 bg-slate-900/60 p-2.5"
                >
                  <div className="flex gap-2.5">
                    {(post.thumbnail_url || post.media_url) && (
                      <img
                        src={post.thumbnail_url || post.media_url}
                        alt="Instagram post"
                        className="h-14 w-14 shrink-0 rounded-lg object-cover bg-slate-950"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs text-slate-200">
                        {post.caption || "(No caption)"}
                      </p>
                      <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1 text-pink-300">
                          <Heart className="h-3 w-3" /> {post.like_count ?? 0}
                        </span>
                        <button
                          onClick={() =>
                            setReplyTargetId(replyTargetId === post.id ? null : post.id)
                          }
                          className="inline-flex items-center gap-1 hover:text-white"
                        >
                          <MessageCircle className="h-3 w-3" /> {post.comments_count ?? 0} Reply
                        </button>
                        {post.permalink && /^https?:\/\//i.test(post.permalink) && (
                          <a
                            href={post.permalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-auto text-slate-400 hover:text-white"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                  {replyTargetId === post.id && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!replyText.trim()) return;
                        await onReplyComment(post.id, replyText.trim());
                        setReplyText("");
                        setReplyTargetId(null);
                      }}
                      className="mt-2 flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write comment reply..."
                        className="flex-1 rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1 text-xs text-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-pink-500/25 px-2.5 py-1 text-[11px] font-semibold text-pink-200"
                      >
                        Send
                      </button>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <p className="text-[10px] font-mono-tech uppercase tracking-widest text-slate-500">
              Saved Drafts & Queue ({overview.drafts.length})
            </p>
            {overview.drafts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 py-7 text-center">
                <Sparkles className="mb-2 h-6 w-6 text-pink-400/60" />
                <p className="text-xs text-slate-400">
                  No drafts yet. Ask Ultron to draft an Instagram post or switch to Compose.
                </p>
              </div>
            ) : (
              overview.drafts.map((d) => (
                <div
                  key={d.id}
                  className="group rounded-xl border border-white/8 bg-slate-900/55 p-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-mono-tech uppercase ${
                        d.status === "published"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-pink-500/20 text-pink-300"
                      }`}
                    >
                      {d.status}
                    </span>
                    <button
                      onClick={() => onDeleteDraft(d.id)}
                      className="rounded p-1 text-slate-500 opacity-0 hover:text-rose-400 group-hover:opacity-100"
                      title="Delete draft"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-200">{d.caption}</p>
                  {d.hashtags && (
                    <p className="mt-1 text-[11px] text-pink-300/80">{d.hashtags}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
