/**
 * Types for beeper-scout discovery system
 */

// Source types
export type SourceType = "github" | "matrix" | "reddit" | "twitter" | "website";

// Discovery types
export type DiscoveryType =
  | "project"
  | "guide"
  | "tip"
  | "workaround"
  | "news"
  | "discussion"
  | "resource";

// Categories for awesome-beeper
export type DiscoveryCategory =
  | "bridges"
  | "clients"
  | "tools"
  | "guides"
  | "community"
  | "official";

// Analysis method
export type AnalysisMethod = "rules" | "ai" | "manual";

/**
 * A discovered piece of content
 */
export interface Discovery {
  id: string;
  type: DiscoveryType;
  category: DiscoveryCategory;
  title: string;
  description: string;
  url?: string;

  source: {
    type: SourceType;
    platform: string;
    author: string;
    authorUrl?: string;
    timestamp: string;
    originalId: string;
  };

  analysis: {
    method: AnalysisMethod;
    confidence: number;
    reasoning?: string;
    suggestedTags: string[];
  };

  status: "pending" | "approved" | "rejected" | "published";
  discoveredAt: string;
  publishedAt?: string;
  prUrl?: string;
}

/**
 * Scout state tracking
 */
export interface ScoutState {
  lastRun: string;
  sources: {
    [key in SourceType]?: {
      lastProcessed: string;
      cursor?: string;
    };
  };
  stats: {
    totalDiscovered: number;
    totalPublished: number;
    bySource: Record<string, number>;
    byType: Record<string, number>;
  };
}

/**
 * Source configuration
 */
export interface GitHubSourceConfig {
  officialRepos: string[];
  searchQueries: string[];
  trackNewRepos: boolean;
}

export interface MatrixSourceConfig {
  homeserverUrl: string;
  accessToken: string;
  rooms: string[];
}

export interface RedditSourceConfig {
  subreddits: string[];
  searchTerms: string[];
}

/**
 * AI analysis request/response
 */
export interface AIAnalysisRequest {
  content: string;
  context: string;
  possibleCategories: DiscoveryCategory[];
  possibleTypes: DiscoveryType[];
}

export interface AIAnalysisResponse {
  category: DiscoveryCategory;
  type: DiscoveryType;
  confidence: number;
  reasoning: string;
  suggestedTags: string[];
}
