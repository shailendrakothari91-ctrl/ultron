import { db } from "../db.js";
import { getConfig } from "../config.js";

export interface InstagramProfile {
  id: string;
  username: string;
  name?: string;
  biography?: string;
  followers_count?: number;
  follows_count?: number;
  media_count?: number;
  profile_picture_url?: string;
}

export interface InstagramMedia {
  id: string;
  caption?: string;
  media_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
  like_count?: number;
  comments_count?: number;
}

export interface InstagramDraft {
  id: number;
  caption: string;
  hashtags: string;
  image_url: string;
  status: string;
  ig_media_id: string;
  created_at: string;
}

export interface InstagramComment {
  id: string;
  text: string;
  username?: string;
  timestamp?: string;
}

export function listDrafts(): InstagramDraft[] {
  return db
    .prepare("SELECT * FROM instagram_drafts ORDER BY id DESC LIMIT 50")
    .all() as unknown as InstagramDraft[];
}

export function createDraft(input: {
  caption: string;
  hashtags?: string;
  imageUrl?: string;
  status?: string;
  igMediaId?: string;
}): InstagramDraft {
  const now = new Date().toISOString();
  const res = db
    .prepare(
      "INSERT INTO instagram_drafts (caption, hashtags, image_url, status, ig_media_id, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(
      input.caption.trim(),
      input.hashtags?.trim() || "",
      input.imageUrl?.trim() || "",
      input.status || "draft",
      input.igMediaId || "",
      now
    );

  return db
    .prepare("SELECT * FROM instagram_drafts WHERE id = ?")
    .get(Number(res.lastInsertRowid)) as unknown as InstagramDraft;
}

export function deleteDraft(id: number): boolean {
  return db.prepare("DELETE FROM instagram_drafts WHERE id = ?").run(id).changes > 0;
}

async function igFetch<T>(url: string, init?: RequestInit): Promise<T> {
  try {
    const resp = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(10000),
    });
    const json = (await resp.json()) as T & {
      error?: { message?: string; code?: number };
    };
    if (!resp.ok || (json as { error?: { message?: string } }).error) {
      const errMsg =
        (json as { error?: { message?: string } }).error?.message ||
        `Instagram API error (${resp.status})`;
      throw new Error(errMsg);
    }
    return json;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Instagram request failed";
    throw new Error(msg.replace(/access_token=[^&\s"']+/gi, "access_token=[REDACTED]"));
  }
}

export async function getInstagramOverview(): Promise<{
  connected: boolean;
  profile: InstagramProfile | null;
  media: InstagramMedia[];
  drafts: InstagramDraft[];
  error?: string;
}> {
  const cfg = getConfig();
  const drafts = listDrafts();

  if (!cfg.instagramAccessToken) {
    return {
      connected: false,
      profile: null,
      media: [],
      drafts,
    };
  }

  const token = cfg.instagramAccessToken;
  const baseUrl = cfg.instagramAccountId
    ? `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.instagramAccountId)}`
    : "https://graph.instagram.com/v21.0/me";

  try {
    const profileFields = cfg.instagramAccountId
      ? "id,username,name,biography,followers_count,follows_count,media_count,profile_picture_url"
      : "id,user_id,username,name,account_type,profile_picture_url,followers_count,follows_count,media_count";

    const profile = await igFetch<InstagramProfile>(
      `${baseUrl}?fields=${profileFields}&access_token=${encodeURIComponent(token)}`
    );

    const mediaResp = await igFetch<{ data?: InstagramMedia[] }>(
      `${baseUrl}/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count&limit=12&access_token=${encodeURIComponent(
        token
      )}`
    );

    return {
      connected: true,
      profile,
      media: mediaResp.data || [],
      drafts,
    };
  } catch (err) {
    return {
      connected: false,
      profile: null,
      media: [],
      drafts,
      error: err instanceof Error ? err.message : "Failed to connect to Instagram Graph API",
    };
  }
}

export async function publishInstagramPost(input: {
  caption: string;
  hashtags?: string;
  imageUrl: string;
}): Promise<{ draft: InstagramDraft; mediaId: string }> {
  const cfg = getConfig();
  if (!cfg.instagramAccessToken) {
    throw new Error("INSTAGRAM_ACCESS_TOKEN is not configured");
  }
  if (!input.imageUrl.trim()) {
    throw new Error("A public image URL is required to publish on Instagram");
  }

  const fullCaption = input.hashtags?.trim()
    ? `${input.caption.trim()}\n\n${input.hashtags.trim()}`
    : input.caption.trim();

  const token = cfg.instagramAccessToken;
  const accountNode = cfg.instagramAccountId
    ? `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.instagramAccountId)}`
    : "https://graph.instagram.com/v21.0/me";

  const container = await igFetch<{ id: string }>(`${accountNode}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      image_url: input.imageUrl.trim(),
      caption: fullCaption,
      access_token: token,
    }),
  });

  const published = await igFetch<{ id: string }>(`${accountNode}/media_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      creation_id: container.id,
      access_token: token,
    }),
  });

  const draft = createDraft({
    caption: input.caption,
    hashtags: input.hashtags,
    imageUrl: input.imageUrl,
    status: "published",
    igMediaId: published.id,
  });

  return { draft, mediaId: published.id };
}

export async function listMediaComments(mediaId: string): Promise<InstagramComment[]> {
  const cfg = getConfig();
  if (!cfg.instagramAccessToken) {
    throw new Error("INSTAGRAM_ACCESS_TOKEN is not configured");
  }
  const host = cfg.instagramAccountId
    ? "https://graph.facebook.com/v21.0"
    : "https://graph.instagram.com/v21.0";
  const res = await igFetch<{ data?: InstagramComment[] }>(
    `${host}/${encodeURIComponent(mediaId)}/comments?fields=id,text,username,timestamp&access_token=${encodeURIComponent(
      cfg.instagramAccessToken
    )}`
  );
  return res.data || [];
}

export async function replyToMediaComment(
  mediaId: string,
  message: string
): Promise<{ id: string }> {
  const cfg = getConfig();
  if (!cfg.instagramAccessToken) {
    throw new Error("INSTAGRAM_ACCESS_TOKEN is not configured");
  }
  const host = cfg.instagramAccountId
    ? "https://graph.facebook.com/v21.0"
    : "https://graph.instagram.com/v21.0";

  return igFetch<{ id: string }>(`${host}/${encodeURIComponent(mediaId)}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: message.trim(),
      access_token: cfg.instagramAccessToken,
    }),
  });
}
