import { Type, type FunctionDeclaration } from "@google/genai";
import { searchYouTube, type YouTubeVideo } from "./services/youtube.js";
import {
  createEvent,
  deleteEvent,
  findEventsByQuery,
  listEvents,
} from "./services/calendar.js";
import {
  addContact,
  initiateCall,
  listContacts,
} from "./services/calls.js";
import {
  addToWatchlist,
  getStockQuote,
  getWatchlistQuotes,
  removeFromWatchlist,
} from "./services/stocks.js";
import {
  addMemory,
  deleteMemory,
  searchMemories,
} from "./services/memory.js";
import {
  createDraft,
  getInstagramOverview,
  listMediaComments,
  publishInstagramPost,
  replyToMediaComment,
} from "./services/instagram.js";
import {
  addLead,
  buildMarketplaceSearchUrl,
  listLeads,
  syncPlatformLeads,
  updateLeadStatus,
  type B2BPlatform,
} from "./services/b2b.js";

export type HudModule =
  | "youtube"
  | "calendar"
  | "calls"
  | "stocks"
  | "memory"
  | "instagram"
  | "indiamart"
  | "tradeindia";

export interface ToolTrace {
  id: string;
  name: string;
  args: Record<string, unknown>;
  resultSummary: string;
  module?: HudModule;
  status: "success" | "error";
}

export interface ToolDispatchOutcome {
  output: Record<string, unknown>;
  trace: ToolTrace;
  uiEffects: {
    activeModule?: HudModule;
    youtubeVideos?: YouTubeVideo[];
    playVideo?: YouTubeVideo;
    activeCall?: {
      id: number;
      contactName: string;
      phone: string;
      mode: "twilio" | "simulated";
      status: string;
      brief: string;
    };
    stockQuotes?: unknown[];
  };
}

export const ULTRON_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "search_youtube",
    description:
      "Search YouTube videos or music and optionally play the top match inside Ultron's HUD player.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Search query for YouTube." },
        autoplay: {
          type: Type.BOOLEAN,
          description: "True if the user asked to play/watch/listen to a video or song.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "list_calendar_events",
    description:
      "List upcoming calendar events or search events by date range or keyword.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        from: {
          type: Type.STRING,
          description: "Optional ISO-8601 start date/time filter.",
        },
        to: {
          type: Type.STRING,
          description: "Optional ISO-8601 end date/time filter.",
        },
        query: {
          type: Type.STRING,
          description: "Optional keyword to match title, location, or description.",
        },
      },
    },
  },
  {
    name: "create_calendar_event",
    description: "Schedule a new event on the operator's calendar.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: "Event title." },
        startTime: {
          type: Type.STRING,
          description: "ISO-8601 date-time string for the event start.",
        },
        endTime: {
          type: Type.STRING,
          description: "Optional ISO-8601 end time (defaults to 1 hour after start).",
        },
        location: { type: Type.STRING, description: "Optional location or link." },
        description: { type: Type.STRING, description: "Optional notes." },
        attendees: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Optional attendee names.",
        },
      },
      required: ["title", "startTime"],
    },
  },
  {
    name: "delete_calendar_event",
    description: "Delete or cancel a calendar event by ID or title keyword.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        eventId: { type: Type.INTEGER, description: "Exact event ID if known." },
        titleQuery: {
          type: Type.STRING,
          description: "Title keyword to find and remove the matching event.",
        },
      },
    },
  },
  {
    name: "initiate_call",
    description:
      "Place an outbound voice call to a contact name or phone number via Twilio or neural VoIP channel.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        target: {
          type: Type.STRING,
          description: "Contact name (e.g. Alex Mercer) or phone number (e.g. +15551234567).",
        },
        message: {
          type: Type.STRING,
          description: "Optional spoken briefing or reason for the call.",
        },
      },
      required: ["target"],
    },
  },
  {
    name: "manage_contacts",
    description: "List existing contacts or save a new contact to the directory.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["list", "add"],
          description: "Either 'list' or 'add'.",
        },
        name: { type: Type.STRING, description: "Contact name (for add)." },
        phone: { type: Type.STRING, description: "Phone number (for add)." },
        role: { type: Type.STRING, description: "Optional role/label." },
      },
      required: ["action"],
    },
  },
  {
    name: "get_stock_quotes",
    description:
      "Fetch live stock, ETF, index (^GSPC, ^IXIC), or crypto (BTC-USD) prices and daily changes.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        symbols: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Ticker symbols (e.g. ['NVDA', 'AAPL']). Leave empty to fetch full watchlist.",
        },
      },
    },
  },
  {
    name: "manage_watchlist",
    description: "Add or remove a stock ticker symbol in the operator's persistent watchlist.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["add", "remove"],
        },
        symbol: { type: Type.STRING, description: "Ticker symbol like NVDA or TSLA." },
      },
      required: ["action", "symbol"],
    },
  },
  {
    name: "remember_fact",
    description:
      "Save an important fact, preference, reminder, or context into Ultron's long-term persistent memory.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        content: { type: Type.STRING, description: "Clear factual memory statement." },
        category: {
          type: Type.STRING,
          enum: ["fact", "preference", "project", "person", "reminder"],
        },
        importance: {
          type: Type.INTEGER,
          description: "Importance from 1 (low) to 10 (critical).",
        },
        tags: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ["content"],
    },
  },
  {
    name: "recall_memories",
    description: "Search Ultron's persistent long-term memory by topic or keyword.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Search topic or keywords." },
      },
      required: ["query"],
    },
  },
  {
    name: "forget_memory",
    description: "Delete a specific memory entry by its numeric ID.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        memoryId: { type: Type.INTEGER, description: "Numeric ID of the memory." },
      },
      required: ["memoryId"],
    },
  },
  {
    name: "instagram_get_feed",
    description:
      "Retrieve the operator's Instagram profile, recent posts/reels, and saved post drafts.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "instagram_create_post",
    description:
      "Draft an Instagram post (caption, hashtags, optional image URL) or publish immediately if publishNow is true and Instagram Graph API is connected.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        caption: { type: Type.STRING, description: "Instagram post caption text." },
        hashtags: {
          type: Type.STRING,
          description: "Space-separated hashtags (e.g. '#ai #tech').",
        },
        imageUrl: {
          type: Type.STRING,
          description: "Optional public image URL to attach/publish.",
        },
        publishNow: {
          type: Type.BOOLEAN,
          description: "True to publish live via Instagram Graph API instead of saving a draft.",
        },
      },
      required: ["caption"],
    },
  },
  {
    name: "instagram_comments",
    description:
      "List comments on an Instagram media post or reply to comments on that post.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, enum: ["list", "reply"] },
        mediaId: { type: Type.STRING, description: "Instagram media ID." },
        message: { type: Type.STRING, description: "Reply text (for action='reply')." },
      },
      required: ["action", "mediaId"],
    },
  },
  {
    name: "b2b_sync_leads",
    description:
      "Sync or fetch buyer leads and inquiries from IndiaMART or TradeIndia.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        platform: {
          type: Type.STRING,
          enum: ["indiamart", "tradeindia"],
          description: "Target B2B marketplace ('indiamart' or 'tradeindia').",
        },
        syncLive: {
          type: Type.BOOLEAN,
          description: "True to pull fresh leads from the platform API; false to list saved leads.",
        },
      },
      required: ["platform"],
    },
  },
  {
    name: "b2b_manage_lead",
    description:
      "Add a new B2B buyer/supplier lead or update an existing lead status on IndiaMART or TradeIndia, or generate a marketplace supplier search link.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["add", "update_status", "search_url"],
        },
        platform: { type: Type.STRING, enum: ["indiamart", "tradeindia"] },
        leadId: { type: Type.INTEGER, description: "Lead ID (for update_status)." },
        status: {
          type: Type.STRING,
          enum: ["new", "contacted", "quoted", "won", "archived"],
        },
        buyerName: { type: Type.STRING, description: "Buyer or contact name (for add)." },
        company: { type: Type.STRING, description: "Company name (for add)." },
        phone: { type: Type.STRING, description: "Phone number (for add)." },
        city: { type: Type.STRING, description: "City/State (for add)." },
        product: { type: Type.STRING, description: "Requested product or search keyword." },
        message: { type: Type.STRING, description: "Inquiry details or quote notes." },
      },
      required: ["action", "platform"],
    },
  },
];

export async function dispatchTool(
  name: string,
  args: Record<string, unknown>
): Promise<ToolDispatchOutcome> {
  const traceId = `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  try {
    switch (name) {
      case "search_youtube": {
        const query = String(args.query || "");
        const autoplay = Boolean(args.autoplay);
        const res = await searchYouTube(query, 6);
        const top = res.videos[0];
        return {
          output: {
            source: res.source,
            count: res.videos.length,
            videos: res.videos.map((v) => ({
              videoId: v.videoId,
              title: v.title,
              channel: v.channel,
              duration: v.duration,
              views: v.views,
            })),
          },
          trace: {
            id: traceId,
            name,
            args,
            module: "youtube",
            status: "success",
            resultSummary: top
              ? `${autoplay ? "Playing" : "Found"} "${top.title}" (${res.videos.length} results)`
              : "No videos found",
          },
          uiEffects: {
            activeModule: "youtube",
            youtubeVideos: res.videos,
            playVideo: autoplay ? top : undefined,
          },
        };
      }

      case "list_calendar_events": {
        const query = args.query ? String(args.query) : "";
        const events = query
          ? findEventsByQuery(query)
          : listEvents({
              from: args.from ? String(args.from) : undefined,
              to: args.to ? String(args.to) : undefined,
              limit: 25,
            });
        return {
          output: { count: events.length, events },
          trace: {
            id: traceId,
            name,
            args,
            module: "calendar",
            status: "success",
            resultSummary: `Retrieved ${events.length} calendar event(s)`,
          },
          uiEffects: { activeModule: "calendar" },
        };
      }

      case "create_calendar_event": {
        const ev = createEvent({
          title: String(args.title || "Untitled Event"),
          startTime: String(args.startTime),
          endTime: args.endTime ? String(args.endTime) : undefined,
          location: args.location ? String(args.location) : undefined,
          description: args.description ? String(args.description) : undefined,
          attendees: Array.isArray(args.attendees) ? args.attendees.map(String) : undefined,
        });
        return {
          output: { created: ev },
          trace: {
            id: traceId,
            name,
            args,
            module: "calendar",
            status: "success",
            resultSummary: `Scheduled "${ev.title}"`,
          },
          uiEffects: { activeModule: "calendar" },
        };
      }

      case "delete_calendar_event": {
        let deleted = false;
        let label = "";
        if (typeof args.eventId === "number") {
          deleted = deleteEvent(args.eventId);
          label = `#${args.eventId}`;
        } else if (args.titleQuery) {
          const matches = findEventsByQuery(String(args.titleQuery));
          if (matches[0]) {
            deleted = deleteEvent(matches[0].id);
            label = matches[0].title;
          }
        }
        return {
          output: { deleted, target: label },
          trace: {
            id: traceId,
            name,
            args,
            module: "calendar",
            status: "success",
            resultSummary: deleted ? `Cancelled "${label}"` : "No matching event found",
          },
          uiEffects: { activeModule: "calendar" },
        };
      }

      case "initiate_call": {
        const target = String(args.target || "");
        const message = args.message ? String(args.message) : undefined;
        const callRes = await initiateCall({ target, message });
        return {
          output: callRes,
          trace: {
            id: traceId,
            name,
            args,
            module: "calls",
            status: "success",
            resultSummary: `${callRes.mode === "twilio" ? "Twilio" : "VoIP"} call -> ${callRes.callLog.contact_name}`,
          },
          uiEffects: {
            activeModule: "calls",
            activeCall: {
              id: callRes.callLog.id,
              contactName: callRes.callLog.contact_name,
              phone: callRes.callLog.phone,
              mode: callRes.mode,
              status: callRes.callLog.status,
              brief: callRes.callLog.notes,
            },
          },
        };
      }

      case "manage_contacts": {
        const action = String(args.action || "list");
        if (action === "add" && args.name && args.phone) {
          const created = addContact({
            name: String(args.name),
            phone: String(args.phone),
            role: args.role ? String(args.role) : undefined,
          });
          return {
            output: { contact: created },
            trace: {
              id: traceId,
              name,
              args,
              module: "calls",
              status: "success",
              resultSummary: `Saved contact ${created.name}`,
            },
            uiEffects: { activeModule: "calls" },
          };
        }
        const contacts = listContacts();
        return {
          output: { contacts },
          trace: {
            id: traceId,
            name,
            args,
            module: "calls",
            status: "success",
            resultSummary: `Listed ${contacts.length} contacts`,
          },
          uiEffects: { activeModule: "calls" },
        };
      }

      case "get_stock_quotes": {
        const symbols = Array.isArray(args.symbols)
          ? args.symbols.map((s) => String(s).trim()).filter(Boolean)
          : [];
        const quotes =
          symbols.length > 0
            ? await Promise.all(symbols.map((s) => getStockQuote(s)))
            : await getWatchlistQuotes();
        return {
          output: { quotes },
          trace: {
            id: traceId,
            name,
            args,
            module: "stocks",
            status: "success",
            resultSummary: quotes
              .map((q) =>
                q.price !== null ? `${q.symbol} $${q.price.toFixed(2)}` : `${q.symbol} (err)`
              )
              .join(", "),
          },
          uiEffects: { activeModule: "stocks", stockQuotes: quotes },
        };
      }

      case "manage_watchlist": {
        const action = String(args.action || "add");
        const symbol = String(args.symbol || "").toUpperCase();
        if (action === "remove") {
          const removed = removeFromWatchlist(symbol);
          return {
            output: { removed, symbol },
            trace: {
              id: traceId,
              name,
              args,
              module: "stocks",
              status: "success",
              resultSummary: removed ? `Removed ${symbol}` : `${symbol} not in watchlist`,
            },
            uiEffects: { activeModule: "stocks" },
          };
        }
        const added = await addToWatchlist(symbol);
        return {
          output: { added },
          trace: {
            id: traceId,
            name,
            args,
            module: "stocks",
            status: "success",
            resultSummary: `Added ${added.symbol} to watchlist`,
          },
          uiEffects: { activeModule: "stocks" },
        };
      }

      case "remember_fact": {
        const mem = addMemory({
          content: String(args.content || ""),
          category: args.category ? String(args.category) : "fact",
          importance: typeof args.importance === "number" ? args.importance : 7,
          tags: Array.isArray(args.tags) ? args.tags.map(String) : [],
        });
        return {
          output: { saved: mem },
          trace: {
            id: traceId,
            name,
            args,
            module: "memory",
            status: "success",
            resultSummary: `Stored memory #${mem.id} [${mem.category}]`,
          },
          uiEffects: { activeModule: "memory" },
        };
      }

      case "recall_memories": {
        const query = String(args.query || "");
        const memories = searchMemories(query, 8);
        return {
          output: { count: memories.length, memories },
          trace: {
            id: traceId,
            name,
            args,
            module: "memory",
            status: "success",
            resultSummary: `Recalled ${memories.length} relevant memory node(s)`,
          },
          uiEffects: { activeModule: "memory" },
        };
      }

      case "forget_memory": {
        const id = Number(args.memoryId);
        const deleted = deleteMemory(id);
        return {
          output: { deleted, memoryId: id },
          trace: {
            id: traceId,
            name,
            args,
            module: "memory",
            status: "success",
            resultSummary: deleted ? `Purged memory #${id}` : `Memory #${id} not found`,
          },
          uiEffects: { activeModule: "memory" },
        };
      }

      case "instagram_get_feed": {
        const overview = await getInstagramOverview();
        return {
          output: overview,
          trace: {
            id: traceId,
            name,
            args,
            module: "instagram",
            status: "success",
            resultSummary: overview.connected
              ? `Loaded @${overview.profile?.username || "instagram"} (${overview.media.length} posts)`
              : `Loaded ${overview.drafts.length} Instagram draft(s)`,
          },
          uiEffects: { activeModule: "instagram" },
        };
      }

      case "instagram_create_post": {
        const caption = String(args.caption || "");
        const hashtags = args.hashtags ? String(args.hashtags) : "";
        const imageUrl = args.imageUrl ? String(args.imageUrl) : "";
        const publishNow = Boolean(args.publishNow);

        if (publishNow && imageUrl) {
          const pub = await publishInstagramPost({ caption, hashtags, imageUrl });
          return {
            output: { published: true, mediaId: pub.mediaId, draft: pub.draft },
            trace: {
              id: traceId,
              name,
              args,
              module: "instagram",
              status: "success",
              resultSummary: `Published Instagram post #${pub.mediaId}`,
            },
            uiEffects: { activeModule: "instagram" },
          };
        }

        const draft = createDraft({ caption, hashtags, imageUrl });
        return {
          output: { published: false, draft },
          trace: {
            id: traceId,
            name,
            args,
            module: "instagram",
            status: "success",
            resultSummary: `Saved Instagram draft #${draft.id}`,
          },
          uiEffects: { activeModule: "instagram" },
        };
      }

      case "instagram_comments": {
        const action = String(args.action || "list");
        const mediaId = String(args.mediaId || "");
        if (action === "reply") {
          const replyRes = await replyToMediaComment(
            mediaId,
            String(args.message || "")
          );
          return {
            output: { replied: true, commentId: replyRes.id },
            trace: {
              id: traceId,
              name,
              args,
              module: "instagram",
              status: "success",
              resultSummary: `Posted reply on media ${mediaId}`,
            },
            uiEffects: { activeModule: "instagram" },
          };
        }
        const comments = await listMediaComments(mediaId);
        return {
          output: { count: comments.length, comments },
          trace: {
            id: traceId,
            name,
            args,
            module: "instagram",
            status: "success",
            resultSummary: `Fetched ${comments.length} comment(s)`,
          },
          uiEffects: { activeModule: "instagram" },
        };
      }

      case "b2b_sync_leads": {
        const platform = (
          args.platform === "tradeindia" ? "tradeindia" : "indiamart"
        ) as B2BPlatform;
        const syncLive = Boolean(args.syncLive);
        const res = syncLive
          ? await syncPlatformLeads(platform)
          : {
              syncedCount: 0,
              leads: listLeads(platform),
              connected: true,
              message: `Listed ${platform} leads.`,
            };
        return {
          output: res,
          trace: {
            id: traceId,
            name,
            args,
            module: platform,
            status: "success",
            resultSummary: `${platform === "indiamart" ? "IndiaMART" : "TradeIndia"}: ${res.leads.length} lead(s)`,
          },
          uiEffects: { activeModule: platform },
        };
      }

      case "b2b_manage_lead": {
        const platform = (
          args.platform === "tradeindia" ? "tradeindia" : "indiamart"
        ) as B2BPlatform;
        const action = String(args.action || "add");
        if (action === "update_status" && typeof args.leadId === "number") {
          const updated = updateLeadStatus(
            args.leadId,
            String(args.status || "contacted")
          );
          return {
            output: { updated },
            trace: {
              id: traceId,
              name,
              args,
              module: platform,
              status: "success",
              resultSummary: updated
                ? `Updated lead #${updated.id} -> ${updated.status}`
                : "Lead not found",
            },
            uiEffects: { activeModule: platform },
          };
        }
        if (action === "search_url") {
          const product = String(args.product || "");
          const url = buildMarketplaceSearchUrl(platform, product);
          return {
            output: { platform, query: product, searchUrl: url },
            trace: {
              id: traceId,
              name,
              args,
              module: platform,
              status: "success",
              resultSummary: `Prepared ${platform} supplier search for "${product}"`,
            },
            uiEffects: { activeModule: platform },
          };
        }
        const lead = addLead({
          platform,
          buyerName: String(args.buyerName || "New Buyer"),
          company: args.company ? String(args.company) : undefined,
          phone: args.phone ? String(args.phone) : undefined,
          city: args.city ? String(args.city) : undefined,
          product: String(args.product || "B2B Inquiry"),
          message: args.message ? String(args.message) : undefined,
          status: args.status ? String(args.status) : "new",
        });
        return {
          output: { created: lead },
          trace: {
            id: traceId,
            name,
            args,
            module: platform,
            status: "success",
            resultSummary: `Saved ${platform} lead: ${lead.buyer_name}`,
          },
          uiEffects: { activeModule: platform },
        };
      }

      default:
        return {
          output: { error: `Unknown tool: ${name}` },
          trace: {
            id: traceId,
            name,
            args,
            status: "error",
            resultSummary: `Unknown tool ${name}`,
          },
          uiEffects: {},
        };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Tool execution failed";
    return {
      output: { error: msg },
      trace: {
        id: traceId,
        name,
        args,
        status: "error",
        resultSummary: msg,
      },
      uiEffects: {},
    };
  }
}
