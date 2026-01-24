#!/usr/bin/env npx tsx
/**
 * Comprehensive Matrix Scout for Beeper Dev Community
 * Fetches ALL messages since the beginning and categorizes them
 *
 * This script uses the Beeper Desktop API directly to fetch messages
 * with proper pagination through the entire room history.
 */

import { writeFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";

// Types
interface BeeperMessage {
  id: string;
  chatID: string;
  accountID: string;
  senderID: string;
  senderName?: string;
  timestamp: string;
  sortKey: string;
  text?: string;
  attachments?: Array<{
    type: string;
    srcURL?: string;
    fileName?: string;
  }>;
  reactions?: Array<{
    participantID: string;
    reactionKey: string;
  }>;
  linkedMessageID?: string;
  isSender?: boolean;
}

interface BeeperListResponse {
  items: BeeperMessage[];
  hasMore: boolean;
}

interface CategorizedMessage {
  message: BeeperMessage;
  categories: string[];
  tags: string[];
  hasUrl: boolean;
  urls: string[];
  isAnnouncement: boolean;
  isQuestion: boolean;
  isTip: boolean;
  isProject: boolean;
  reactionCount: number;
}

interface ScoutReport {
  metadata: {
    roomId: string;
    roomName: string;
    scoutedAt: string;
    totalMessages: number;
    dateRange: {
      earliest: string;
      latest: string;
    };
  };
  statistics: {
    totalMessages: number;
    uniqueParticipants: number;
    messagesWithUrls: number;
    messagesWithReactions: number;
    announcements: number;
    questions: number;
    tips: number;
    projects: number;
  };
  topContributors: Array<{
    sender: string;
    senderName: string;
    messageCount: number;
  }>;
  categories: Record<string, CategorizedMessage[]>;
  urlsByDomain: Record<string, string[]>;
  timeline: Array<{
    month: string;
    messageCount: number;
    highlights: string[];
  }>;
}

// Configuration
const BEEPER_API_URL = "http://0.0.0.0:23373/v0";
const ROOM_ID = "!VRvJRVNZDbRuKAsKvK:beeper.com";
const ROOM_NAME = "Beeper Developer Community";
const OUTPUT_DIR = join(process.cwd(), "data", "beeper-dev-community");

// Category patterns
const PATTERNS = {
  announcement: /\b(announcing|released|launched|introducing|new feature|update:|changelog)\b/i,
  question: /\?$|\b(how to|how do|can i|is there|anyone know|does anyone)\b/i,
  tip: /\b(tip:|pro tip|protip|fyi|heads up|note:|hint:)\b/i,
  project: /\b(github\.com|gitlab\.com|npm|pypi|crates\.io|my project|i built|i made|i created)\b/i,
  bridge: /\b(bridge|mautrix|beeper-bridge)\b/i,
  api: /\b(api|sdk|mcp|desktop api|rest|graphql|endpoint)\b/i,
  bug: /\b(bug|issue|broken|not working|crash|error|fix)\b/i,
  feature: /\b(feature request|would be nice|suggestion|idea:)\b/i,
  help: /\b(help|stuck|struggling|confused|lost)\b/i,
  solved: /\b(solved|fixed|working now|figured it out)\b/i,
};

// URL extraction
function extractUrls(text: string): string[] {
  const urlRegex = /https?:\/\/[^\s<>"{}|\\^`\[\]]+/gi;
  const matches = text.match(urlRegex) || [];
  return matches.map(url => url.replace(/[.,;:!?)]+$/, "")).filter(Boolean);
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "unknown";
  }
}

// Message categorization
function categorizeMessage(msg: BeeperMessage): CategorizedMessage {
  const text = msg.text || "";
  const urls = extractUrls(text);
  const categories: string[] = [];
  const tags: string[] = [];

  // Check patterns
  for (const [category, pattern] of Object.entries(PATTERNS)) {
    if (pattern.test(text)) {
      categories.push(category);
    }
  }

  // Extract hashtags
  const hashtagMatches = text.match(/#\w+/g);
  if (hashtagMatches) {
    tags.push(...hashtagMatches.map(t => t.toLowerCase()));
  }

  // Check for mentions
  const mentions = text.match(/@[\w.-]+/g);
  if (mentions && mentions.length > 0) {
    tags.push("has-mentions");
  }

  // URL-based categorization
  for (const url of urls) {
    if (url.includes("github.com")) tags.push("github");
    if (url.includes("matrix.to")) tags.push("matrix-link");
    if (url.includes("beeper.com")) tags.push("beeper-official");
    if (url.includes("npmjs.com")) tags.push("npm");
    if (url.includes("pypi.org")) tags.push("python");
  }

  return {
    message: msg,
    categories,
    tags,
    hasUrl: urls.length > 0,
    urls,
    isAnnouncement: categories.includes("announcement"),
    isQuestion: categories.includes("question"),
    isTip: categories.includes("tip"),
    isProject: categories.includes("project"),
    reactionCount: msg.reactions?.length || 0,
  };
}

// Fetch all messages with pagination
async function fetchAllMessages(
  roomId: string,
  onProgress?: (count: number, oldest: string) => void
): Promise<BeeperMessage[]> {
  const allMessages: BeeperMessage[] = [];
  let cursor: string | undefined;
  let hasMore = true;
  let batchCount = 0;

  console.log(`\n📡 Starting comprehensive fetch from ${ROOM_NAME}...`);
  console.log(`   Room ID: ${roomId}\n`);

  while (hasMore) {
    batchCount++;
    const url = new URL(`${BEEPER_API_URL}/chats/${encodeURIComponent(roomId)}/messages`);
    if (cursor) {
      url.searchParams.set("cursor", cursor);
      url.searchParams.set("direction", "before");
    }

    try {
      const response = await fetch(url.toString(), {
        headers: { Accept: "application/json" },
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status} - ${await response.text()}`);
      }

      const data = (await response.json()) as BeeperListResponse;

      if (data.items && data.items.length > 0) {
        allMessages.push(...data.items);

        // Get cursor for next page (use last item's sortKey)
        const lastItem = data.items[data.items.length - 1];
        cursor = lastItem.sortKey;

        // Progress callback
        if (onProgress && lastItem.timestamp) {
          onProgress(allMessages.length, lastItem.timestamp);
        }

        // Log progress
        const oldestDate = new Date(lastItem.timestamp).toLocaleDateString();
        process.stdout.write(`\r   Batch ${batchCount}: ${allMessages.length} messages (oldest: ${oldestDate})    `);
      }

      hasMore = data.hasMore;

      // Small delay to avoid rate limiting
      await new Promise(r => setTimeout(r, 100));

    } catch (error) {
      console.error(`\n❌ Error fetching batch ${batchCount}:`, error);
      // Continue with what we have
      hasMore = false;
    }
  }

  console.log(`\n\n✅ Fetch complete: ${allMessages.length} total messages`);
  return allMessages;
}

// Generate comprehensive report
function generateReport(messages: BeeperMessage[]): ScoutReport {
  console.log("\n📊 Analyzing messages...");

  // Sort by timestamp
  const sorted = [...messages].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  // Categorize all messages
  const categorized = messages.map(categorizeMessage);

  // Calculate statistics
  const uniqueSenders = new Set(messages.map(m => m.senderID));
  const messagesWithUrls = categorized.filter(c => c.hasUrl);
  const messagesWithReactions = messages.filter(m => m.reactions && m.reactions.length > 0);

  // Top contributors
  const contributorCounts = new Map<string, { name: string; count: number }>();
  for (const msg of messages) {
    const existing = contributorCounts.get(msg.senderID) || { name: msg.senderName || msg.senderID, count: 0 };
    existing.count++;
    contributorCounts.set(msg.senderID, existing);
  }
  const topContributors = Array.from(contributorCounts.entries())
    .map(([sender, data]) => ({ sender, senderName: data.name, messageCount: data.count }))
    .sort((a, b) => b.messageCount - a.messageCount)
    .slice(0, 50);

  // Group by categories
  const byCategory: Record<string, CategorizedMessage[]> = {};
  for (const cat of categorized) {
    for (const category of cat.categories) {
      if (!byCategory[category]) byCategory[category] = [];
      byCategory[category].push(cat);
    }
  }

  // URLs by domain
  const urlsByDomain: Record<string, string[]> = {};
  for (const cat of categorized) {
    for (const url of cat.urls) {
      const domain = getDomain(url);
      if (!urlsByDomain[domain]) urlsByDomain[domain] = [];
      if (!urlsByDomain[domain].includes(url)) {
        urlsByDomain[domain].push(url);
      }
    }
  }

  // Timeline by month
  const byMonth = new Map<string, BeeperMessage[]>();
  for (const msg of sorted) {
    const month = msg.timestamp.slice(0, 7); // YYYY-MM
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month)!.push(msg);
  }
  const timeline = Array.from(byMonth.entries()).map(([month, msgs]) => {
    // Find highlights (messages with most reactions)
    const withReactions = msgs
      .filter(m => m.reactions && m.reactions.length > 0)
      .sort((a, b) => (b.reactions?.length || 0) - (a.reactions?.length || 0))
      .slice(0, 3);

    return {
      month,
      messageCount: msgs.length,
      highlights: withReactions.map(m => m.text?.slice(0, 100) || "").filter(Boolean),
    };
  });

  return {
    metadata: {
      roomId: ROOM_ID,
      roomName: ROOM_NAME,
      scoutedAt: new Date().toISOString(),
      totalMessages: messages.length,
      dateRange: {
        earliest: sorted[0]?.timestamp || "",
        latest: sorted[sorted.length - 1]?.timestamp || "",
      },
    },
    statistics: {
      totalMessages: messages.length,
      uniqueParticipants: uniqueSenders.size,
      messagesWithUrls: messagesWithUrls.length,
      messagesWithReactions: messagesWithReactions.length,
      announcements: byCategory.announcement?.length || 0,
      questions: byCategory.question?.length || 0,
      tips: byCategory.tip?.length || 0,
      projects: byCategory.project?.length || 0,
    },
    topContributors,
    categories: byCategory,
    urlsByDomain,
    timeline,
  };
}

// Main execution
async function main() {
  console.log("═══════════════════════════════════════════════════════════");
  console.log("        🔍 BEEPER SCOUT: Comprehensive Matrix Scout         ");
  console.log("═══════════════════════════════════════════════════════════");
  console.log(`Target: ${ROOM_NAME}`);
  console.log(`Room ID: ${ROOM_ID}`);
  console.log(`Started: ${new Date().toISOString()}`);
  console.log("═══════════════════════════════════════════════════════════");

  // Ensure output directory exists
  await mkdir(OUTPUT_DIR, { recursive: true });

  // Fetch all messages
  const messages = await fetchAllMessages(ROOM_ID);

  // Save raw messages
  const rawPath = join(OUTPUT_DIR, "raw-messages.json");
  await writeFile(rawPath, JSON.stringify(messages, null, 2));
  console.log(`\n💾 Raw messages saved to: ${rawPath}`);

  // Generate and save report
  const report = generateReport(messages);
  const reportPath = join(OUTPUT_DIR, "scout-report.json");
  await writeFile(reportPath, JSON.stringify(report, null, 2));
  console.log(`📊 Scout report saved to: ${reportPath}`);

  // Generate markdown summary
  const summaryMd = generateMarkdownSummary(report);
  const summaryPath = join(OUTPUT_DIR, "SUMMARY.md");
  await writeFile(summaryPath, summaryMd);
  console.log(`📝 Markdown summary saved to: ${summaryPath}`);

  // Print quick stats
  console.log("\n═══════════════════════════════════════════════════════════");
  console.log("                      📈 QUICK STATS                        ");
  console.log("═══════════════════════════════════════════════════════════");
  console.log(`Total Messages:        ${report.statistics.totalMessages}`);
  console.log(`Unique Participants:   ${report.statistics.uniqueParticipants}`);
  console.log(`Messages with URLs:    ${report.statistics.messagesWithUrls}`);
  console.log(`Messages with Reactions: ${report.statistics.messagesWithReactions}`);
  console.log(`Date Range:            ${report.metadata.dateRange.earliest.slice(0, 10)} → ${report.metadata.dateRange.latest.slice(0, 10)}`);
  console.log("───────────────────────────────────────────────────────────");
  console.log(`Announcements:         ${report.statistics.announcements}`);
  console.log(`Questions:             ${report.statistics.questions}`);
  console.log(`Tips:                  ${report.statistics.tips}`);
  console.log(`Projects:              ${report.statistics.projects}`);
  console.log("═══════════════════════════════════════════════════════════\n");

  // Top contributors
  console.log("🏆 TOP 10 CONTRIBUTORS:");
  for (const [i, c] of report.topContributors.slice(0, 10).entries()) {
    console.log(`   ${i + 1}. ${c.senderName} - ${c.messageCount} messages`);
  }

  console.log("\n✅ Scout complete!");
}

// Markdown summary generator
function generateMarkdownSummary(report: ScoutReport): string {
  const lines: string[] = [];

  lines.push("# 🔍 Beeper Developer Community Scout Report");
  lines.push("");
  lines.push(`> Scouted: ${new Date(report.metadata.scoutedAt).toLocaleString()}`);
  lines.push(`> Date Range: ${report.metadata.dateRange.earliest.slice(0, 10)} → ${report.metadata.dateRange.latest.slice(0, 10)}`);
  lines.push("");

  lines.push("## 📊 Statistics");
  lines.push("");
  lines.push("| Metric | Count |");
  lines.push("|--------|-------|");
  lines.push(`| Total Messages | ${report.statistics.totalMessages.toLocaleString()} |`);
  lines.push(`| Unique Participants | ${report.statistics.uniqueParticipants} |`);
  lines.push(`| Messages with URLs | ${report.statistics.messagesWithUrls} |`);
  lines.push(`| Messages with Reactions | ${report.statistics.messagesWithReactions} |`);
  lines.push(`| Announcements | ${report.statistics.announcements} |`);
  lines.push(`| Questions | ${report.statistics.questions} |`);
  lines.push(`| Tips & Tricks | ${report.statistics.tips} |`);
  lines.push(`| Projects Shared | ${report.statistics.projects} |`);
  lines.push("");

  lines.push("## 🏆 Top Contributors");
  lines.push("");
  lines.push("| Rank | Name | Messages |");
  lines.push("|------|------|----------|");
  for (const [i, c] of report.topContributors.slice(0, 20).entries()) {
    lines.push(`| ${i + 1} | ${c.senderName} | ${c.messageCount} |`);
  }
  lines.push("");

  lines.push("## 🔗 URLs by Domain");
  lines.push("");
  const sortedDomains = Object.entries(report.urlsByDomain)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 20);
  lines.push("| Domain | Count |");
  lines.push("|--------|-------|");
  for (const [domain, urls] of sortedDomains) {
    lines.push(`| ${domain} | ${urls.length} |`);
  }
  lines.push("");

  lines.push("## 📅 Timeline");
  lines.push("");
  lines.push("| Month | Messages |");
  lines.push("|-------|----------|");
  for (const t of report.timeline) {
    lines.push(`| ${t.month} | ${t.messageCount} |`);
  }
  lines.push("");

  lines.push("---");
  lines.push("");
  lines.push("*Generated by [beeper-scout](https://github.com/beeper-community/beeper-scout)*");

  return lines.join("\n");
}

// Run
main().catch(console.error);
