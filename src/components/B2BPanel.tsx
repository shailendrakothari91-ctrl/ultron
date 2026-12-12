import React, { useState } from "react";
import {
  Building2,
  ExternalLink,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import type { B2BLead, B2BPlatform } from "../types";

interface B2BPanelProps {
  platform: B2BPlatform;
  configured: boolean;
  leads: B2BLead[];
  onSync: () => Promise<{ message?: string }>;
  onAddLead: (payload: {
    buyerName: string;
    company?: string;
    phone?: string;
    city?: string;
    product: string;
    message?: string;
  }) => Promise<void>;
  onUpdateStatus: (id: number, status: string) => Promise<void>;
  onDeleteLead: (id: number) => Promise<void>;
  onCallLead: (target: string, brief?: string) => Promise<void>;
}

const STATUS_OPTIONS = ["new", "contacted", "quoted", "won", "archived"];

export const B2BPanel: React.FC<B2BPanelProps> = ({
  platform,
  configured,
  leads,
  onSync,
  onAddLead,
  onUpdateStatus,
  onDeleteLead,
  onCallLead,
}) => {
  const isIndiaMart = platform === "indiamart";
  const label = isIndiaMart ? "IndiaMART" : "TradeIndia";
  const accentText = isIndiaMart ? "text-teal-300" : "text-orange-300";
  const accentRing = isIndiaMart
    ? "border-teal-500/30 bg-teal-500/15 text-teal-200"
    : "border-orange-500/30 bg-orange-500/15 text-orange-200";

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const [buyerName, setBuyerName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [product, setProduct] = useState("");
  const [message, setMessage] = useState("");

  const handleSync = async () => {
    setSyncing(true);
    setNotice("");
    try {
      const res = await onSync();
      if (res?.message) setNotice(res.message);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Sync failed.");
    } finally {
      setSyncing(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerName.trim() || !product.trim()) return;
    await onAddLead({
      buyerName: buyerName.trim(),
      company: company.trim() || undefined,
      phone: phone.trim() || undefined,
      city: city.trim() || undefined,
      product: product.trim(),
      message: message.trim() || undefined,
    });
    setBuyerName("");
    setCompany("");
    setPhone("");
    setCity("");
    setProduct("");
    setMessage("");
    setShowAdd(false);
  };

  const openMarketplaceSearch = () => {
    const q = encodeURIComponent(searchQuery.trim() || "industrial machinery");
    const url = isIndiaMart
      ? `https://dir.indiamart.com/search.mp?ss=${q}`
      : `https://www.tradeindia.com/search.html?keyword=${q}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const filtered = leads.filter((l) => {
    if (statusFilter !== "all" && l.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        l.buyer_name.toLowerCase().includes(q) ||
        l.company.toLowerCase().includes(q) ||
        l.product.toLowerCase().includes(q) ||
        l.city.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Header status & sync */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`font-display text-xs font-bold tracking-wider ${accentText}`}>
              {label.toUpperCase()} B2B
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[9px] font-mono-tech ${
                configured
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-slate-800 text-slate-400"
              }`}
            >
              {configured ? "API LINKED" : "CRM PIPELINE"}
            </span>
          </div>
          <p className="truncate text-[10px] text-slate-400">
            {notice || `${leads.length} lead(s) stored • Pull API or manage inquiries`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1.5 text-[11px] text-slate-200 hover:bg-white/10"
          >
            <Plus className="h-3.5 w-3.5" /> Lead
          </button>
          <button
            onClick={handleSync}
            disabled={syncing}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${accentRing}`}
            title={`Sync leads from ${label} API`}
          >
            <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} /> Sync
          </button>
        </div>
      </div>

      {/* Search leads + Marketplace supplier search */}
      <div className="flex gap-1.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Filter leads or search ${label} catalog...`}
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:outline-none"
          />
        </div>
        <button
          onClick={openMarketplaceSearch}
          className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-white/10"
          title={`Search ${label} directory in browser`}
        >
          <ExternalLink className="h-3.5 w-3.5" /> Dir
        </button>
      </div>

      <div className="flex flex-wrap gap-1">
        {["all", ...STATUS_OPTIONS].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`rounded-lg px-2 py-0.5 text-[10px] font-mono-tech uppercase ${
              statusFilter === st
                ? "bg-white/15 text-white ring-1 ring-white/25"
                : "bg-white/5 text-slate-400 hover:bg-white/10"
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="space-y-2 rounded-xl border border-white/15 bg-slate-950/85 p-3"
        >
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="Buyer name *"
              required
              className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company"
              className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (+91...)"
              className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City / State"
              className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
          </div>
          <input
            type="text"
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            placeholder="Requested product / SKU *"
            required
            className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none"
          />
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Requirement notes / quantity"
            className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-2.5 py-1 text-[11px] text-slate-400"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`rounded-lg border px-3 py-1 text-[11px] font-semibold ${accentRing}`}
            >
              Save Lead
            </button>
          </div>
        </form>
      )}

      {/* Leads List */}
      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 py-8 text-center">
            <Building2 className={`mb-2 h-6 w-6 opacity-60 ${accentText}`} />
            <p className="text-xs text-slate-400">
              No {label} inquiries yet. Click Sync (with API key) or + Lead to add one.
            </p>
          </div>
        ) : (
          filtered.map((lead) => (
            <div
              key={lead.id}
              className="group rounded-xl border border-white/8 bg-slate-900/55 p-3 transition hover:border-white/20"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="truncate text-xs font-semibold text-white">
                    {lead.product}
                  </h4>
                  <p className="truncate text-[11px] text-slate-300">
                    {lead.buyer_name}
                    {lead.company ? ` • ${lead.company}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <select
                    value={lead.status}
                    onChange={(e) => onUpdateStatus(lead.id, e.target.value)}
                    className="rounded-lg border border-white/10 bg-slate-950 px-1.5 py-0.5 text-[10px] font-mono-tech uppercase text-slate-200 focus:outline-none"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => onDeleteLead(lead.id)}
                    className="rounded p-1 text-slate-500 opacity-0 hover:text-rose-400 group-hover:opacity-100"
                    title="Delete lead"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {lead.message && (
                <p className="mt-1.5 line-clamp-2 text-[11px] text-slate-400">
                  {lead.message}
                </p>
              )}

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <div className="flex items-center gap-2.5">
                  {lead.city && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {lead.city}
                    </span>
                  )}
                  {lead.phone && (
                    <span className="font-mono-tech text-slate-300">{lead.phone}</span>
                  )}
                </div>
                {lead.phone && (
                  <button
                    onClick={() =>
                      onCallLead(
                        lead.phone,
                        `Hello ${lead.buyer_name}, following up on your ${label} inquiry for ${lead.product}.`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-500/35 hover:bg-emerald-500/25"
                  >
                    <Phone className="h-3 w-3" /> Call Buyer
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
