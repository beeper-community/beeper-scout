/**
 * Beeper MCP Source Adapter
 *
 * Uses the Matrix API directly to fetch messages from Beeper-hosted rooms.
 * This is a reliable approach because:
 * - Matrix API is a stable, documented standard
 * - Works with direct authentication via access token
 * - Supports pagination via tokens
 * - Room IDs are consistent (e.g., !VRvJRVNZDbRuKAsKvK:beeper.com)
 *
 * Note: Beeper Desktop's MCP tools work through Claude's protocol, not HTTP,
 * so we use Matrix API for programmatic access from TypeScript.
 */

import type {
  SourceAdapter,
  SourceType,
  Finding,
  FindingType,
  FindingCategory,
  CollectOptions,
  CollectProgress,
  SourceMetadata,
  RoomConfig,
} from "../adapters/types.js";
import { analyzeWithRules, isInteresting, extractTags } from "../analyzers/rules.js";
import { analyzeWithAI } from "../analyzers/ai.js";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

// Matrix API homeserver
const MATRIX_HOMESERVER = "https://matrix.beeper.com";

/**
 * Matrix API Response Types
 */
interface MatrixMessage {
  event_id: string;
  type: string;
  sender: string;
  origin_server_ts: number;
  content: {
    msgtype?: string;
    body?: string;
    formatted_body?: string;
    "m.relates_to"?: {
      "m.in_reply_to"?: {
        event_id: string;
      };
    };
  };
}

interface MatrixMessagesResponse {
  chunk: MatrixMessage[];
  start: string;
  end?: string;
}

interface MatrixRoomState {
  name?: string;
  canonical_alias?: string;
}

/**
 * Configuration for the Beeper MCP source
 */
export interface BeeperMCPConfig {
  homeserverUrl: string;
  accessToken: string;
  timeout: number;
}

const DEFAULT_CONFIG: BeeperMCPConfig = {
  homeserverUrl: MATRIX_HOMESERVER,
  accessToken: process.env.MATRIX_ACCESS_TOKEN || "",
  timeout: 30000,
};

/**
 * Load room configuration from config/rooms.json
 */
function loadRoomConfig(): RoomConfig[] {
  const configPath = join(process.cwd(), "config", "rooms.json");
  if (existsSync(configPath)) {
    const data = JSON.parse(readFileSync(configPath, "utf-8"));
    return data.rooms || [];
  }
  return [];
}

/**
 * Extract username from Matrix user ID (e.g., @user:beeper.com -> user)
 */
function extractUsername(sender: string): string {
  const match = sender.match(/^@([^:]+)/);
  return match ? match[1] : sender;
}

/**
 * Check if Matrix API is available with the configured token
 */
async function isMatrixAvailable(config: BeeperMCPConfig): Promise<boolean> {
  if (!config.accessToken) {
    return false;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(`${config.homeserverUrl}/_matrix/client/v3/account/whoami`, {
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Fetch messages from a Matrix room using pagination
 */
async function fetchMatrixMessages(
  config: BeeperMCPConfig,
  roomId: string,
  from?: string,
  limit = 100
): Promise<MatrixMessagesResponse> {
  const url = new URL(
    `${config.homeserverUrl}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/messages`
  );
  url.searchParams.set("dir", "b"); // backwards (newest first)
  url.searchParams.set("limit", String(limit));
  if (from) {
    url.searchParams.set("from", from);
  }

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Matrix API error: ${response.status} - ${error}`);
  }

  return response.json() as Promise<MatrixMessagesResponse>;
}

/**
 * Get room name/state from Matrix API
 */
async function getMatrixRoomState(
  config: BeeperMCPConfig,
  roomId: string
): Promise<MatrixRoomState> {
  try {
    const url = new URL(
      `${config.homeserverUrl}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/state/m.room.name`
    );

    const response = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        Accept: "application/json",
      },
    });

    if (response.ok) {
      const data = await response.json() as { name?: string };
      return { name: data.name };
    }
  } catch {
    // Ignore errors, room name is optional
  }
  return {};
}

/**
 * Extract URLs from message content
 */
function extractUrls(content: string): string[] {
  const urlRegex = /https?:\/\/[^\s<>"{}|\\^`\[\]]+/gi;
  const matches = content.match(urlRegex) || [];
  return matches.map((url) => url.replace(/[.,;:!?)]+$/, "")).filter(Boolean);
}

/**
 * Determine finding type based on content analysis
 */
function determineFindingType(content: string, urls: string[]): FindingType {
  const lowerContent = content.toLowerCase();

  // Check for questions
  if (content.includes("?") && (lowerContent.includes("how") || lowerContent.includes("what") || lowerContent.includes("why"))) {
    return "question";
  }

  // Check for announcements
  if (lowerContent.includes("announcing") || lowerContent.includes("released") || lowerContent.includes("shipped")) {
    return "announcement";
  }

  // Check for feature requests
  if (lowerContent.includes("would be nice") || lowerContent.includes("feature request") || lowerContent.includes("please add")) {
    return "feature-request";
  }

  // Check for bug reports
  if (lowerContent.includes("bug") || lowerContent.includes("broken") || lowerContent.includes("doesn't work")) {
    return "bug-report";
  }

  // Check for tips/workarounds
  if (lowerContent.includes("workaround") || lowerContent.includes("tip:") || lowerContent.includes("trick")) {
    return "tip";
  }

  // Check for tutorials
  if (lowerContent.includes("tutorial") || lowerContent.includes("how to") || lowerContent.includes("guide")) {
    return "tutorial";
  }

  // Check for projects (GitHub links)
  if (urls.some((url) => url.includes("github.com"))) {
    return "project";
  }

  // Default to discussion
  return "discussion";
}

/**
 * Determine finding category based on content analysis
 */
function determineFindingCategory(content: string, urls: string[]): FindingCategory {
  const lowerContent = content.toLowerCase();

  // API/MCP related
  if (lowerContent.includes("mcp") || lowerContent.includes("api") || lowerContent.includes("endpoint")) {
    return lowerContent.includes("mcp") ? "mcp" : "api";
  }

  // Bridges
  if (lowerContent.includes("bridge") || lowerContent.includes("mautrix") || urls.some((u) => u.includes("mautrix"))) {
    return "bridges";
  }

  // Webhooks
  if (lowerContent.includes("webhook") || lowerContent.includes("notification")) {
    return "webhooks";
  }

  // Automation
  if (lowerContent.includes("automat") || lowerContent.includes("n8n") || lowerContent.includes("bot")) {
    return "automation";
  }

  // Headless
  if (lowerContent.includes("headless") || lowerContent.includes("server") || lowerContent.includes("docker")) {
    return "headless";
  }

  // Export
  if (lowerContent.includes("export") || lowerContent.includes("backup") || lowerContent.includes("beepex")) {
    return "export";
  }

  // Official content (from Beeper team)
  if (lowerContent.includes("@beeper.com") || lowerContent.includes("batuhan") || lowerContent.includes("official")) {
    return "official";
  }

  // Integration
  if (lowerContent.includes("integrat") || lowerContent.includes("connect")) {
    return "integration";
  }

  return "community";
}

/**
 * Calculate relevance score (0-100)
 */
function calculateRelevance(content: string, urls: string[], sender?: string): number {
  let score = 50; // Base score

  // Boost for URLs (especially GitHub)
  if (urls.length > 0) score += 15;
  if (urls.some((u) => u.includes("github.com"))) score += 10;

  // Boost for longer, substantial content
  if (content.length > 200) score += 10;
  if (content.length > 500) score += 5;

  // Boost for key people
  const keyPeople = ["batuhan", "tulir", "eric", "cam", "devalias"];
  if (sender && keyPeople.some((p) => sender.toLowerCase().includes(p))) {
    score += 15;
  }

  // Boost for technical content
  const technicalTerms = ["api", "mcp", "bridge", "webhook", "endpoint", "sdk", "code"];
  const matches = technicalTerms.filter((term) => content.toLowerCase().includes(term));
  score += matches.length * 3;

  return Math.min(100, Math.max(0, score));
}

/**
 * Convert a Matrix message to a Finding
 */
function messageToFinding(
  msg: MatrixMessage,
  roomName: string,
  roomId: string
): Finding | null {
  // Only process text messages
  if (msg.content?.msgtype !== "m.text") return null;

  const content = msg.content.body || "";

  // Skip empty or very short messages
  if (content.length < 20) return null;

  // Skip if not interesting
  if (!isInteresting(content)) return null;

  const urls = extractUrls(content);
  const senderName = extractUsername(msg.sender);

  // Get reply info if present
  const replyTo = msg.content["m.relates_to"]?.["m.in_reply_to"]?.event_id;

  const finding: Finding = {
    id: `beeper-${roomId.replace(/[^a-zA-Z0-9]/g, "-")}-${msg.event_id.replace(/[^a-zA-Z0-9]/g, "-")}`,
    source: "beeper-mcp",
    type: determineFindingType(content, urls),
    category: determineFindingCategory(content, urls),
    title: content.length > 80 ? content.slice(0, 77) + "..." : content,
    content: content,
    summary: content.length > 200 ? content.slice(0, 197) + "..." : undefined,
    author: senderName,
    timestamp: new Date(msg.origin_server_ts),
    url: urls[0],
    room: roomName,
    thread: replyTo,
    replyTo: replyTo,
    relevance: calculateRelevance(content, urls, senderName),
    tags: extractTags(content),
    urls: urls,
    mentions: [],
    raw: msg,
  };

  return finding;
}

/**
 * Beeper MCP Source Adapter Implementation
 * Uses Matrix API for reliable programmatic access
 */
export class BeeperMCPAdapter implements SourceAdapter {
  readonly name: SourceType = "beeper-mcp";
  readonly priority = 1;

  private config: BeeperMCPConfig;
  private rooms: RoomConfig[];
  private _isAvailable: boolean | null = null;

  constructor(config: Partial<BeeperMCPConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.rooms = loadRoomConfig();
  }

  async isAvailable(): Promise<boolean> {
    if (this._isAvailable === null) {
      this._isAvailable = await isMatrixAvailable(this.config);
    }
    return this._isAvailable;
  }

  async getMetadata(): Promise<SourceMetadata> {
    const available = await this.isAvailable();

    return {
      name: "Beeper MCP (Matrix)",
      type: "beeper-mcp",
      priority: this.priority,
      enabled: true,
      status: available ? "available" : "unavailable",
      statusMessage: available
        ? `Connected to Matrix at ${this.config.homeserverUrl}`
        : "Matrix API unavailable - check MATRIX_ACCESS_TOKEN environment variable",
    };
  }

  async *collect(options: CollectOptions): AsyncGenerator<Finding> {
    const available = await this.isAvailable();

    if (!available) {
      console.log("[Beeper MCP] Matrix API not available. Set MATRIX_ACCESS_TOKEN environment variable.");
      return;
    }

    // Determine which rooms to scout
    const targetRooms = options.roomId
      ? this.rooms.filter((r) => r.id === options.roomId)
      : this.rooms.filter((r) => r.enabled);

    if (targetRooms.length === 0) {
      console.log("[Beeper MCP] No rooms configured for scouting");
      return;
    }

    let totalFindings = 0;

    for (const room of targetRooms) {
      console.log(`[Beeper MCP] Scouting room: ${room.name} (${room.id})`);

      options.onProgress?.({
        source: "beeper-mcp",
        phase: "collecting",
        current: totalFindings,
        message: `Collecting from ${room.name}...`,
      });

      try {
        // Get room name from API or use config
        const roomState = await getMatrixRoomState(this.config, room.id);
        const roomName = roomState.name || room.name;

        let paginationToken: string | undefined;
        let pageCount = 0;
        const maxPages = options.deep ? 100 : 10;
        const batchSize = room.scoutConfig?.batchSize || 100;

        // Paginate through messages
        while (pageCount < maxPages) {
          const response = await fetchMatrixMessages(
            this.config,
            room.id,
            paginationToken,
            batchSize
          );

          if (!response.chunk?.length) break;

          for (const msg of response.chunk) {
            // Check time bounds
            const msgTime = new Date(msg.origin_server_ts);
            if (options.since && msgTime < options.since) continue;
            if (options.until && msgTime > options.until) continue;

            // Convert to finding
            const finding = messageToFinding(msg, roomName, room.id);
            if (finding) {
              // Apply filters
              if (options.types?.length && !options.types.includes(finding.type)) continue;
              if (options.categories?.length && !options.categories.includes(finding.category)) continue;
              if (options.keywords?.length) {
                const contentLower = finding.content.toLowerCase();
                if (!options.keywords.some((kw) => contentLower.includes(kw.toLowerCase()))) {
                  continue;
                }
              }

              totalFindings++;
              yield finding;

              options.onProgress?.({
                source: "beeper-mcp",
                phase: "collecting",
                current: totalFindings,
                message: `Found: ${finding.title?.slice(0, 40)}...`,
              });

              // Check limit
              if (options.limit && totalFindings >= options.limit) {
                return;
              }
            }
          }

          // Check if we have more pages
          paginationToken = response.end;
          if (!paginationToken) break;
          pageCount++;
        }

        console.log(`[Beeper MCP] Collected ${totalFindings} findings from ${room.name}`);
      } catch (error) {
        console.error(
          `[Beeper MCP] Error scouting ${room.name}:`,
          error instanceof Error ? error.message : String(error)
        );
      }
    }

    options.onProgress?.({
      source: "beeper-mcp",
      phase: "complete",
      current: totalFindings,
      total: totalFindings,
      message: `Completed: ${totalFindings} findings`,
    });
  }

  async dispose(): Promise<void> {
    // No cleanup needed
  }
}

/**
 * Create a configured Beeper MCP adapter
 */
export function createBeeperMCPAdapter(config?: Partial<BeeperMCPConfig>): BeeperMCPAdapter {
  return new BeeperMCPAdapter(config);
}

/**
 * Quick search across Matrix messages in configured rooms
 * Useful for finding specific topics or keywords
 */
export async function quickSearch(
  query: string,
  roomIds?: string[],
  config: BeeperMCPConfig = DEFAULT_CONFIG
): Promise<Finding[]> {
  const available = await isMatrixAvailable(config);
  if (!available) {
    console.log("[Beeper MCP] Matrix API not available");
    return [];
  }

  const findings: Finding[] = [];
  const rooms = loadRoomConfig();
  const targetRooms = roomIds
    ? rooms.filter((r) => roomIds.includes(r.id))
    : rooms.filter((r) => r.enabled);

  try {
    for (const room of targetRooms) {
      const response = await fetchMatrixMessages(config, room.id, undefined, 100);

      for (const msg of response.chunk || []) {
        const content = msg.content?.body || "";
        if (!content.toLowerCase().includes(query.toLowerCase())) continue;

        const finding = messageToFinding(msg, room.name, room.id);
        if (finding) {
          findings.push(finding);
        }
      }
    }
  } catch (error) {
    console.error(
      "[Beeper MCP] Search error:",
      error instanceof Error ? error.message : String(error)
    );
  }

  return findings;
}

export default BeeperMCPAdapter;
