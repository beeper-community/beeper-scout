/**
 * Matrix source fetcher for Beeper-related content
 * Discovers tips, workarounds, and links from the Beeper community chat
 */

import type {
  Discovery,
  DiscoveryCategory,
  DiscoveryType,
  MatrixSourceConfig,
} from "../types.js";
import { analyzeWithRules, isInteresting, extractTags } from "../analyzers/rules.js";
import { analyzeWithAI } from "../analyzers/ai.js";

/**
 * Matrix API response types
 */
export interface MatrixMessage {
  event_id: string;
  sender: string;
  origin_server_ts: number;
  content: {
    msgtype?: string;
    body?: string;
    formatted_body?: string;
  };
}

export interface MatrixMessagesResponse {
  chunk: MatrixMessage[];
  start: string;
  end?: string;
}

/**
 * Default configuration for Matrix source
 */
export const DEFAULT_CONFIG: MatrixSourceConfig = {
  homeserverUrl: "https://matrix.beeper.com",
  accessToken: "",
  rooms: [
    "!beeper-community:beeper.com", // Beeper Dev Community
  ],
};

/**
 * Generate a unique ID for a discovery from a Matrix message
 */
function generateDiscoveryId(msg: MatrixMessage, roomId: string): string {
  return `matrix-${roomId.replace(/[^a-zA-Z0-9]/g, "-")}-${msg.event_id.replace(/[^a-zA-Z0-9]/g, "-")}`;
}

/**
 * Extract the username from a Matrix user ID
 * e.g., "@user:matrix.beeper.com" -> "user"
 */
function extractUsername(sender: string): string {
  const match = sender.match(/^@([^:]+)/);
  return match ? match[1] : sender;
}

/**
 * Extract URLs from message content
 */
function extractUrls(content: string): string[] {
  const urlRegex = /https?:\/\/[^\s<>"{}|\\^`\[\]]+/gi;
  const matches = content.match(urlRegex) || [];

  // Clean up trailing punctuation that might have been captured
  return matches.map((url) => url.replace(/[.,;:!?)]+$/, "")).filter(Boolean);
}

/**
 * Fetch messages from a Matrix room
 */
export async function fetchRoomMessages(
  config: MatrixSourceConfig,
  roomId: string,
  sinceTs?: number
): Promise<MatrixMessage[]> {
  const url = new URL(
    `${config.homeserverUrl}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/messages`
  );
  url.searchParams.set("dir", "b"); // backwards (newest first)
  url.searchParams.set("limit", "100");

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

  const data = (await response.json()) as MatrixMessagesResponse;

  // Filter to text messages only
  let messages = data.chunk.filter(
    (event) =>
      event.content?.msgtype === "m.text" && event.content?.body
  );

  // Filter by timestamp if provided
  if (sinceTs) {
    messages = messages.filter((msg) => msg.origin_server_ts > sinceTs);
  }

  return messages;
}

/**
 * Create a Discovery from a Matrix message
 * Tries rules-based analysis first, falls back to AI for ambiguous cases
 */
export async function createDiscovery(
  msg: MatrixMessage,
  roomId: string
): Promise<Discovery | null> {
  const content = msg.content.body || "";

  // Check if the message is interesting enough
  if (!isInteresting(content)) {
    return null;
  }

  // Extract URLs from the message
  const urls = extractUrls(content);
  const primaryUrl = urls[0]; // Use first URL as primary

  // Try rules-based analysis first
  let analysis = analyzeWithRules(content, primaryUrl);

  // Fall back to AI for ambiguous cases
  if (!analysis) {
    const aiResponse = await analyzeWithAI({
      content,
      context: `Matrix chat message from ${extractUsername(msg.sender)} in room ${roomId}`,
      possibleCategories: [
        "bridges",
        "clients",
        "tools",
        "guides",
        "community",
        "official",
      ] as DiscoveryCategory[],
      possibleTypes: [
        "project",
        "guide",
        "tip",
        "workaround",
        "news",
        "discussion",
        "resource",
      ] as DiscoveryType[],
    });
    analysis = aiResponse;
  }

  // Build the discovery object
  const discovery: Discovery = {
    id: generateDiscoveryId(msg, roomId),
    type: analysis.type,
    category: analysis.category,
    title: content.length > 80 ? content.slice(0, 77) + "..." : content,
    description: content,
    url: primaryUrl,
    source: {
      type: "matrix",
      platform: "Matrix",
      author: extractUsername(msg.sender),
      authorUrl: `https://matrix.to/#/${msg.sender}`,
      timestamp: new Date(msg.origin_server_ts).toISOString(),
      originalId: msg.event_id,
    },
    analysis: {
      method: analysis.confidence >= 0.65 ? "rules" : "ai",
      confidence: analysis.confidence,
      reasoning: analysis.reasoning,
      suggestedTags: [
        ...analysis.suggestedTags,
        ...extractTags(content),
      ].filter((tag, index, self) => self.indexOf(tag) === index), // dedupe
    },
    status: "pending",
    discoveredAt: new Date().toISOString(),
  };

  return discovery;
}

/**
 * Get Matrix configuration from environment variables
 */
export function getMatrixConfigFromEnv(): MatrixSourceConfig {
  const homeserverUrl =
    process.env.MATRIX_HOMESERVER_URL || DEFAULT_CONFIG.homeserverUrl;
  const accessToken = process.env.MATRIX_ACCESS_TOKEN || "";
  const roomsEnv = process.env.MATRIX_ROOMS;

  const rooms = roomsEnv
    ? roomsEnv.split(",").map((r) => r.trim()).filter(Boolean)
    : DEFAULT_CONFIG.rooms;

  return {
    homeserverUrl,
    accessToken,
    rooms,
  };
}

/**
 * Main function to fetch from Matrix
 * Fetches messages from configured rooms and analyzes them
 */
export async function fetchFromMatrix(
  config: MatrixSourceConfig = getMatrixConfigFromEnv(),
  since?: string
): Promise<Discovery[]> {
  const discoveries: Discovery[] = [];
  const sinceTs = since ? new Date(since).getTime() : undefined;

  console.log("[Matrix Source] Starting fetch...");

  // Validate configuration
  if (!config.accessToken) {
    console.error(
      "[Matrix Source] No access token provided. Set MATRIX_ACCESS_TOKEN environment variable."
    );
    return discoveries;
  }

  for (const roomId of config.rooms) {
    console.log(`[Matrix Source] Fetching from room: ${roomId}`);

    try {
      const messages = await fetchRoomMessages(config, roomId, sinceTs);
      console.log(
        `[Matrix Source] Found ${messages.length} messages in ${roomId}`
      );

      for (const msg of messages) {
        try {
          const discovery = await createDiscovery(msg, roomId);
          if (discovery) {
            discoveries.push(discovery);
            console.log(
              `[Matrix Source] Discovered: ${discovery.title.slice(0, 50)}...`
            );
          }
        } catch (error) {
          console.error(
            `[Matrix Source] Error analyzing message ${msg.event_id}:`,
            error instanceof Error ? error.message : String(error)
          );
        }
      }
    } catch (error) {
      console.error(
        `[Matrix Source] Error fetching from ${roomId}:`,
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  console.log(
    `[Matrix Source] Completed. Total discoveries: ${discoveries.length}`
  );

  return discoveries;
}
