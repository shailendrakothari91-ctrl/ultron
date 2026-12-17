import { getConfig } from "../config.js";

export interface YouTubeVideo {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
  url: string;
}

export async function searchYouTube(
  query: string,
  maxResults = 6
): Promise<{ videos: YouTubeVideo[]; source: "youtube-api" | "youtube-web" }> {
  const cfg = getConfig();

  if (cfg.youtubeApiKey) {
    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.searchParams.set("part", "snippet");
    url.searchParams.set("type", "video");
    url.searchParams.set("maxResults", String(maxResults));
    url.searchParams.set("q", query);
    url.searchParams.set("key", cfg.youtubeApiKey);

    let resp: Response | null = null;
    try {
      resp = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) });
    } catch {
      resp = null;
    }
    if (resp && resp.ok) {
      const json = (await resp.json()) as {
        items?: Array<{
          id?: { videoId?: string };
          snippet?: {
            title?: string;
            channelTitle?: string;
            thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
          };
        }>;
      };
      const videos: YouTubeVideo[] = (json.items ?? [])
        .filter((it) => it.id?.videoId)
        .map((it) => {
          const id = it.id!.videoId!;
          return {
            videoId: id,
            title: it.snippet?.title || "Untitled",
            channel: it.snippet?.channelTitle || "YouTube",
            duration: "",
            views: "",
            thumbnail:
              it.snippet?.thumbnails?.high?.url ||
              it.snippet?.thumbnails?.medium?.url ||
              `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
            url: `https://www.youtube.com/watch?v=${id}`,
          };
        });
      return { videos, source: "youtube-api" };
    }
  }

  // Fallback: scrape ytInitialData from YouTube public search page (no API key required)
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  const resp = await fetch(searchUrl, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
    },
    signal: AbortSignal.timeout(9000),
  });

  if (!resp.ok) {
    throw new Error(`YouTube search failed with HTTP ${resp.status}`);
  }

  const html = await resp.text();
  const marker = "var ytInitialData = ";
  const startIdx = html.indexOf(marker);
  if (startIdx === -1) {
    throw new Error("Could not locate YouTube initial data");
  }
  const jsonStart = startIdx + marker.length;
  const endIdx = html.indexOf(";</script>", jsonStart);
  if (endIdx === -1) {
    throw new Error("Could not parse YouTube initial data");
  }

  const data = JSON.parse(html.slice(jsonStart, endIdx));
  const videos: YouTubeVideo[] = [];

  const sections =
    data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
      ?.contents ?? [];

  for (const section of sections) {
    const items = section?.itemSectionRenderer?.contents ?? [];
    for (const item of items) {
      const vr = item?.videoRenderer;
      if (!vr?.videoId) continue;
      const videoId = String(vr.videoId);
      const title =
        vr.title?.runs?.map((r: { text?: string }) => r.text).join("") ||
        vr.title?.simpleText ||
        "Untitled";
      const channel =
        vr.ownerText?.runs?.[0]?.text ||
        vr.longBylineText?.runs?.[0]?.text ||
        "YouTube";
      const duration = vr.lengthText?.simpleText || "LIVE";
      const views = vr.shortViewCountText?.simpleText || vr.viewCountText?.simpleText || "";
      const thumb =
        vr.thumbnail?.thumbnails?.slice(-1)?.[0]?.url ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      videos.push({
        videoId,
        title,
        channel,
        duration,
        views,
        thumbnail: thumb,
        url: `https://www.youtube.com/watch?v=${videoId}`,
      });

      if (videos.length >= maxResults) break;
    }
    if (videos.length >= maxResults) break;
  }

  return { videos, source: "youtube-web" };
}
