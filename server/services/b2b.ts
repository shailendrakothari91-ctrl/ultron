import { db } from "../db.js";
import { getConfig } from "../config.js";

export type B2BPlatform = "indiamart" | "tradeindia";

export interface B2BLead {
  id: number;
  platform: B2BPlatform;
  external_id: string;
  buyer_name: string;
  company: string;
  phone: string;
  email: string;
  city: string;
  product: string;
  message: string;
  status: string;
  inquiry_time: string;
  created_at: string;
}

export function listLeads(platform?: B2BPlatform, status?: string): B2BLead[] {
  let sql = "SELECT * FROM b2b_leads WHERE 1=1";
  const params: string[] = [];
  if (platform) {
    sql += " AND platform = ?";
    params.push(platform);
  }
  if (status && status !== "all") {
    sql += " AND status = ?";
    params.push(status);
  }
  sql += " ORDER BY inquiry_time DESC, id DESC LIMIT 100";
  return db.prepare(sql).all(...params) as unknown as B2BLead[];
}

export function addLead(input: {
  platform: B2BPlatform;
  externalId?: string;
  buyerName: string;
  company?: string;
  phone?: string;
  email?: string;
  city?: string;
  product: string;
  message?: string;
  status?: string;
  inquiryTime?: string;
}): B2BLead {
  const now = new Date().toISOString();
  const extId =
    input.externalId?.trim() ||
    `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const res = db
    .prepare(
      `INSERT INTO b2b_leads
        (platform, external_id, buyer_name, company, phone, email, city, product, message, status, inquiry_time, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(platform, external_id) DO UPDATE SET
        buyer_name = excluded.buyer_name,
        company = excluded.company,
        phone = excluded.phone,
        email = excluded.email,
        city = excluded.city,
        product = excluded.product,
        message = excluded.message`
    )
    .run(
      input.platform,
      extId,
      input.buyerName.trim(),
      input.company?.trim() || "",
      input.phone?.trim() || "",
      input.email?.trim() || "",
      input.city?.trim() || "",
      input.product.trim(),
      input.message?.trim() || "",
      input.status || "new",
      input.inquiryTime || now,
      now
    );

  if (res.lastInsertRowid) {
    return db
      .prepare("SELECT * FROM b2b_leads WHERE id = ?")
      .get(Number(res.lastInsertRowid)) as unknown as B2BLead;
  }

  return db
    .prepare("SELECT * FROM b2b_leads WHERE platform = ? AND external_id = ?")
    .get(input.platform, extId) as unknown as B2BLead;
}

export function updateLeadStatus(id: number, status: string): B2BLead | null {
  const res = db
    .prepare("UPDATE b2b_leads SET status = ? WHERE id = ?")
    .run(status.trim(), id);
  if (res.changes === 0) return null;
  return db.prepare("SELECT * FROM b2b_leads WHERE id = ?").get(id) as unknown as B2BLead;
}

export function deleteLead(id: number): boolean {
  return db.prepare("DELETE FROM b2b_leads WHERE id = ?").run(id).changes > 0;
}

function formatIndiaMartDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${pad(d.getDate())}-${months[d.getMonth()]}-${d.getFullYear()}${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export async function syncPlatformLeads(platform: B2BPlatform): Promise<{
  syncedCount: number;
  leads: B2BLead[];
  connected: boolean;
  message: string;
}> {
  const cfg = getConfig();

  if (platform === "indiamart") {
    if (!cfg.indiamartCrmKey) {
      return {
        syncedCount: 0,
        leads: listLeads("indiamart"),
        connected: false,
        message:
          "INDIAMART_CRM_KEY is not configured. Add it in Keys & Voice to pull live IndiaMART buyer leads.",
      };
    }

    const end = new Date();
    const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
    const url = `https://mapi.indiamart.com/wservce/crm/crmListing/v2/?glusr_crm_key=${encodeURIComponent(
      cfg.indiamartCrmKey
    )}&start_time=${encodeURIComponent(formatIndiaMartDate(start))}&end_time=${encodeURIComponent(
      formatIndiaMartDate(end)
    )}`;

    let resp: Response;
    try {
      resp = await fetch(url, { signal: AbortSignal.timeout(12000) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "IndiaMART connection error";
      throw new Error(msg.replace(/glusr_crm_key=[^&\s"']+/gi, "glusr_crm_key=[REDACTED]"));
    }
    const json = (await resp.json()) as {
      STATUS?: string;
      MESSAGE?: string;
      RESPONSE?: Array<Record<string, string>>;
    };

    if (!resp.ok || json.STATUS === "FAILURE") {
      throw new Error(json.MESSAGE || `IndiaMART API failed (${resp.status})`);
    }

    const rows = json.RESPONSE || [];
    for (const r of rows) {
      addLead({
        platform: "indiamart",
        externalId: r.UNIQUE_QUERY_ID || "",
        buyerName: r.SENDER_NAME || "IndiaMART Buyer",
        company: r.SENDER_COMPANY || "",
        phone: r.SENDER_MOBILE || r.SENDER_MOBILE_ALT || "",
        email: r.SENDER_EMAIL || "",
        city: [r.SENDER_CITY, r.SENDER_STATE].filter(Boolean).join(", "),
        product: r.QUERY_PRODUCT_NAME || r.SUBJECT || "Product Inquiry",
        message: r.QUERY_MESSAGE || "",
        inquiryTime: r.QUERY_TIME || new Date().toISOString(),
      });
    }

    return {
      syncedCount: rows.length,
      leads: listLeads("indiamart"),
      connected: true,
      message: `Synced ${rows.length} lead(s) from IndiaMART CRM.`,
    };
  }

  // TradeIndia Inquiry Pull API
  if (!cfg.tradeindiaUserId || !cfg.tradeindiaProfileId || !cfg.tradeindiaApiKey) {
    return {
      syncedCount: 0,
      leads: listLeads("tradeindia"),
      connected: false,
      message:
        "TradeIndia credentials (User ID, Profile ID, API Key) are not configured. Add them in Keys & Voice to sync live inquiries.",
    };
  }

  const toDate = new Date().toISOString().slice(0, 10);
  const fromDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const url = `https://www.tradeindia.com/utils/my_inquiry.html?userid=${encodeURIComponent(
    cfg.tradeindiaUserId
  )}&profile_id=${encodeURIComponent(cfg.tradeindiaProfileId)}&key=${encodeURIComponent(
    cfg.tradeindiaApiKey
  )}&from_date=${fromDate}&to_date=${toDate}`;

  let resp: Response;
  try {
    resp = await fetch(url, { signal: AbortSignal.timeout(12000) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "TradeIndia connection error";
    throw new Error(msg.replace(/((?:key|userid|profile_id)=)[^&\s"']+/gi, "$1[REDACTED]"));
  }
  const text = await resp.text();
  let rows: Array<Record<string, string>> = [];
  try {
    const parsed = JSON.parse(text);
    rows = Array.isArray(parsed) ? parsed : parsed?.inquiries || [];
  } catch {
    throw new Error(`TradeIndia API returned non-JSON response: ${text.slice(0, 140)}`);
  }

  for (const r of rows) {
    addLead({
      platform: "tradeindia",
      externalId: String(r.rfi_id || r.inquiry_id || r.generated || ""),
      buyerName: r.sender_name || "TradeIndia Buyer",
      company: r.sender_co || "",
      phone: r.sender_mobile || "",
      email: r.sender_email || "",
      city: [r.sender_city, r.sender_state].filter(Boolean).join(", "),
      product: r.product_name || r.subject || "TradeIndia Inquiry",
      message: r.message || "",
      inquiryTime: r.generated_date || new Date().toISOString(),
    });
  }

  return {
    syncedCount: rows.length,
    leads: listLeads("tradeindia"),
    connected: true,
    message: `Synced ${rows.length} inquiry(s) from TradeIndia.`,
  };
}

export function buildMarketplaceSearchUrl(platform: B2BPlatform, query: string): string {
  const q = encodeURIComponent(query.trim());
  return platform === "indiamart"
    ? `https://dir.indiamart.com/search.mp?ss=${q}`
    : `https://www.tradeindia.com/search.html?keyword=${q}`;
}
