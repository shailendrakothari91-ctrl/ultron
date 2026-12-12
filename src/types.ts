export type OrbState = "idle" | "listening" | "thinking" | "speaking" | "calling";

export type ModuleId =
  | "youtube"
  | "calendar"
  | "calls"
  | "stocks"
  | "memory"
  | "instagram"
  | "indiamart"
  | "tradeindia";

export interface ToolExecutionTrace {
  id: string;
  name: string;
  args: Record<string, unknown>;
  resultSummary: string;
  module?: ModuleId;
  status: "success" | "error";
}

export interface ChatMessage {
  id: string | number;
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolExecutionTrace[];
  createdAt: string;
}

export interface PublicConfig {
  geminiConfigured: boolean;
  geminiModel: string;
  elevenLabsConfigured: boolean;
  elevenLabsVoiceId: string;
  elevenLabsModelId: string;
  youtubeApiConfigured: boolean;
  twilioConfigured: boolean;
  twilioPhoneNumber: string;
  instagramConfigured?: boolean;
  instagramAccountId?: string;
  indiamartConfigured?: boolean;
  tradeindiaConfigured?: boolean;
}

export interface YouTubeVideo {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
  url: string;
}

export interface CalendarEvent {
  id: number;
  title: string;
  start_time: string;
  end_time: string;
  location: string;
  description: string;
  attendees: string[];
  color: string;
  created_at: string;
}

export interface Contact {
  id: number;
  name: string;
  phone: string;
  role: string;
  notes: string;
}

export interface CallLog {
  id: number;
  contact_name: string;
  phone: string;
  direction: string;
  status: string;
  mode: string;
  duration_sec: number;
  notes: string;
  twilio_sid: string;
  created_at: string;
}

export interface StockQuote {
  symbol: string;
  name: string;
  price: number | null;
  previousClose: number | null;
  change: number | null;
  changePercent: number | null;
  currency: string;
  exchange: string;
  sparkline: number[];
  marketState?: string;
  error?: string;
  fetchedAt: string;
}

export interface MemoryItem {
  id: number;
  category: string;
  content: string;
  importance: number;
  tags: string[];
  created_at: string;
  last_accessed_at: string;
}

export interface VoiceOption {
  voice_id: string;
  name: string;
  category: string;
  description: string;
}

export interface ActiveCallSession {
  id: number;
  contactName: string;
  phone: string;
  mode: "twilio" | "simulated";
  status: string;
  startedAt: number;
  brief: string;
}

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

export interface InstagramOverview {
  connected: boolean;
  profile: InstagramProfile | null;
  media: InstagramMedia[];
  drafts: InstagramDraft[];
  error?: string;
}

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
