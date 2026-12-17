import React, { useState } from "react";
import { ExternalLink, Play, Search, Youtube } from "lucide-react";
import type { YouTubeVideo } from "../types";

interface YouTubePanelProps {
  videos: YouTubeVideo[];
  activeVideo: YouTubeVideo | null;
  onSearch: (query: string) => Promise<void>;
  onPlayVideo: (video: YouTubeVideo) => void;
}

export const YouTubePanel: React.FC<YouTubePanelProps> = ({
  videos,
  activeVideo,
  onSearch,
  onPlayVideo,
}) => {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    try {
      await onSearch(query.trim());
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search YouTube streams or music..."
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-500/60 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-rose-500/20 px-3.5 py-2 text-xs font-semibold tracking-wider text-rose-300 ring-1 ring-rose-500/40 transition hover:bg-rose-500/30 disabled:opacity-50"
        >
          {loading ? "..." : "SEARCH"}
        </button>
      </form>

      {activeVideo && /^[a-zA-Z0-9_-]{6,20}$/.test(activeVideo.videoId) ? (
        <div className="overflow-hidden rounded-xl border border-rose-500/30 bg-black">
          <div className="aspect-video w-full">
            <iframe
              key={activeVideo.videoId}
              className="h-full w-full"
              src={`https://www.youtube.com/embed/${encodeURIComponent(activeVideo.videoId)}?autoplay=1&rel=0`}
              title={activeVideo.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          <div className="flex items-center justify-between gap-2 bg-slate-950/90 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{activeVideo.title}</p>
              <p className="truncate text-[11px] text-slate-400">{activeVideo.channel}</p>
            </div>
            {/^https?:\/\//i.test(activeVideo.url) && (
              <a
                href={activeVideo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                title="Open in YouTube"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-slate-950/40 py-6 text-center">
          <Youtube className="mb-2 h-7 w-7 text-rose-400/70" />
          <p className="text-xs text-slate-400">
            Say <span className="text-rose-300">"Ultron, play synthwave on YouTube"</span> or search above.
          </p>
        </div>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {videos.map((v) => {
          const isPlaying = activeVideo?.videoId === v.videoId;
          return (
            <button
              key={v.videoId}
              onClick={() => onPlayVideo(v)}
              className={`group flex w-full items-center gap-3 rounded-xl border p-2 text-left transition ${
                isPlaying
                  ? "border-rose-500/50 bg-rose-500/10"
                  : "border-white/5 bg-slate-900/50 hover:border-white/15 hover:bg-slate-900/80"
              }`}
            >
              <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-950">
                <img
                  src={v.thumbnail}
                  alt={v.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
                  <Play className="h-5 w-5 fill-white text-white" />
                </div>
                {v.duration && (
                  <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 py-0.5 text-[10px] font-mono-tech text-slate-200">
                    {v.duration}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xs font-medium text-slate-100">{v.title}</p>
                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                  {v.channel} {v.views ? `• ${v.views}` : ""}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
