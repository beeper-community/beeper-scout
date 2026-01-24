/**
 * Beeper Scout - Source Adapter Types
 *
 * Defines the common interface for all source adapters (Matrix, GitHub, Reddit)
 * enabling unified collection and analysis across diverse data sources.
 */

export type SourceType = 'beeper-mcp' | 'github' | 'reddit' | 'matrix';

export type FindingType =
  | 'message'
  | 'project'
  | 'announcement'
  | 'feature-request'
  | 'bug-report'
  | 'release'
  | 'discussion'
  | 'tutorial'
  | 'tip'
  | 'question'
  | 'answer';

export type FindingCategory =
  | 'api'
  | 'mcp'
  | 'bridges'
  | 'automation'
  | 'webhooks'
  | 'headless'
  | 'export'
  | 'integration'
  | 'community'
  | 'official'
  | 'uncategorized';

export interface Finding {
  id: string;
  source: SourceType;
  type: FindingType;
  category: FindingCategory;

  // Core content
  title?: string;
  content: string;
  summary?: string;

  // Metadata
  author: string;
  timestamp: Date;
  url?: string;

  // Context
  room?: string;
  thread?: string;
  replyTo?: string;

  // Analysis
  relevance: number;  // 0-100
  sentiment?: 'positive' | 'neutral' | 'negative';
  tags: string[];

  // References
  urls: string[];
  mentions: string[];
  relatedFindings?: string[];

  // Raw data for debugging
  raw?: unknown;
}

export interface CollectOptions {
  // Time range
  since?: Date;
  until?: Date;

  // Scope
  deep?: boolean;  // Full historical scan
  limit?: number;

  // Filtering
  types?: FindingType[];
  categories?: FindingCategory[];
  keywords?: string[];

  // Room-specific (Matrix)
  roomId?: string;

  // Progress
  onProgress?: (progress: CollectProgress) => void;
}

export interface CollectProgress {
  source: SourceType;
  phase: 'connecting' | 'collecting' | 'analyzing' | 'complete' | 'error';
  current: number;
  total?: number;
  message?: string;
}

export interface SourceMetadata {
  name: string;
  type: SourceType;
  priority: number;
  enabled: boolean;
  lastCollected?: Date;
  findingsCount?: number;
  status: 'available' | 'unavailable' | 'error';
  statusMessage?: string;
}

/**
 * Common interface for all source adapters.
 * Each adapter (Matrix, GitHub, Reddit) implements this interface
 * to provide a unified way to collect and process findings.
 */
export interface SourceAdapter {
  /** Unique identifier for this source */
  readonly name: SourceType;

  /** Priority order (1 = highest) */
  readonly priority: number;

  /**
   * Check if this source is available and properly configured.
   * For Beeper MCP, this checks if Desktop is running.
   * For GitHub, this verifies the token is valid.
   */
  isAvailable(): Promise<boolean>;

  /**
   * Collect findings from this source.
   * Uses AsyncGenerator for streaming results as they're found,
   * enabling progress tracking and early termination.
   */
  collect(options: CollectOptions): AsyncGenerator<Finding>;

  /**
   * Get metadata about this source's current state.
   */
  getMetadata(): Promise<SourceMetadata>;

  /**
   * Optional: Clean up any resources (connections, caches, etc.)
   */
  dispose?(): Promise<void>;
}

/**
 * Configuration for a Matrix room to scout
 */
export interface RoomConfig {
  id: string;
  name: string;
  type: 'matrix';
  priority: number;
  enabled: boolean;
  topics: string[];
  scoutConfig: {
    fullHistory?: boolean;
    incrementalAfter?: string;
    lookbackDays?: number;
    batchSize?: number;
  };
  keyPeople?: string[];
  notes?: string;
}

/**
 * Main configuration structure
 */
export interface ScoutConfig {
  sources: {
    'beeper-mcp': {
      enabled: boolean;
      baseUrl: string;
      priority: number;
      timeout?: number;
    };
    github: {
      enabled: boolean;
      priority: number;
      repos: string[];
      watchReleases?: boolean;
      watchIssues?: boolean;
    };
    reddit: {
      enabled: boolean;
      priority: number;
      subreddits: string[];
      minScore?: number;
    };
  };
  analysis: {
    aiEnabled: boolean;
    model: string;
    deduplication: boolean;
    enrichment: boolean;
    maxTokens?: number;
  };
  storage: {
    dataDir: string;
    archiveFormat: 'jsonl' | 'json';
    compression: boolean;
    retentionDays?: number;
  };
  reports: {
    outputDir: string;
    formats: ('markdown' | 'json' | 'rss')[];
    includeTimeline?: boolean;
  };
  daemon?: {
    enabled: boolean;
    schedules: Record<string, string>;
    weeklyReport?: string;
    healthCheck?: {
      enabled: boolean;
      interval: number;
    };
  };
}
