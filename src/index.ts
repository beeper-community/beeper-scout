/**
 * Main CLI entrypoint for beeper-scout
 * Ties together sources, analyzers, and publishers
 */

import { join } from "node:path";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import type { Discovery, ScoutState, SourceType } from "./types.js";
import { fetchFromGitHub } from "./sources/github.js";
import { fetchFromMatrix } from "./sources/matrix.js";
import { createPRWithDiscoveries, getGitHubConfigFromEnv } from "./publishers/github-pr.js";

/**
 * File/directory constants
 */
const DATA_DIR = "data";
const STATE_FILE = join(DATA_DIR, "scout-state.json");
const DISCOVERIES_FILE = join(DATA_DIR, "discoveries.json");

/**
 * Default empty state
 */
function createEmptyState(): ScoutState {
  return {
    lastRun: new Date().toISOString(),
    sources: {},
    stats: {
      totalDiscovered: 0,
      totalPublished: 0,
      bySource: {},
      byType: {},
    },
  };
}

/**
 * Ensure the data directory exists
 */
async function ensureDataDir(): Promise<void> {
  try {
    await mkdir(DATA_DIR, { recursive: true });
  } catch {
    // Directory already exists
  }
}

/**
 * Load ScoutState from data/scout-state.json
 */
async function loadState(): Promise<ScoutState> {
  try {
    const content = await readFile(STATE_FILE, "utf-8");
    return JSON.parse(content) as ScoutState;
  } catch {
    // Return empty state if file doesn't exist
    return createEmptyState();
  }
}

/**
 * Save ScoutState to data/scout-state.json
 */
async function saveState(state: ScoutState): Promise<void> {
  await ensureDataDir();
  await writeFile(STATE_FILE, JSON.stringify(state, null, 2), "utf-8");
}

/**
 * Load Discovery[] from data/discoveries.json
 */
async function loadDiscoveries(): Promise<Discovery[]> {
  try {
    const content = await readFile(DISCOVERIES_FILE, "utf-8");
    return JSON.parse(content) as Discovery[];
  } catch {
    // Return empty array if file doesn't exist
    return [];
  }
}

/**
 * Save discoveries to data/discoveries.json
 */
async function saveDiscoveries(discoveries: Discovery[]): Promise<void> {
  await ensureDataDir();
  await writeFile(DISCOVERIES_FILE, JSON.stringify(discoveries, null, 2), "utf-8");
}

/**
 * Scout all sources or a specific source
 */
async function scout(source?: SourceType): Promise<void> {
  console.log("=== Beeper Scout ===");
  console.log(`Mode: ${source ? `Single source (${source})` : "All sources"}`);
  console.log("");

  // Load existing state and discoveries
  const state = await loadState();
  const existingDiscoveries = await loadDiscoveries();

  // Track existing discovery IDs for deduplication
  const existingIds = new Set(existingDiscoveries.map((d) => d.id));

  // Collect new discoveries
  const newDiscoveries: Discovery[] = [];

  // Fetch from sources
  if (!source || source === "github") {
    console.log("[Scout] Fetching from GitHub...");
    try {
      const githubDiscoveries = await fetchFromGitHub(
        undefined,
        state.sources.github?.lastProcessed
      );
      for (const discovery of githubDiscoveries) {
        if (!existingIds.has(discovery.id)) {
          newDiscoveries.push(discovery);
          existingIds.add(discovery.id);
        }
      }
      // Update source state
      state.sources.github = {
        lastProcessed: new Date().toISOString(),
      };
    } catch (error) {
      console.error(
        "[Scout] GitHub fetch failed:",
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  if (!source || source === "matrix") {
    console.log("[Scout] Fetching from Matrix...");
    try {
      const matrixDiscoveries = await fetchFromMatrix(
        undefined,
        state.sources.matrix?.lastProcessed
      );
      for (const discovery of matrixDiscoveries) {
        if (!existingIds.has(discovery.id)) {
          newDiscoveries.push(discovery);
          existingIds.add(discovery.id);
        }
      }
      // Update source state
      state.sources.matrix = {
        lastProcessed: new Date().toISOString(),
      };
    } catch (error) {
      console.error(
        "[Scout] Matrix fetch failed:",
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  if (source === "reddit") {
    console.log("[Scout] Reddit source not yet implemented");
  }

  // Merge new discoveries with existing
  const allDiscoveries = [...existingDiscoveries, ...newDiscoveries];

  // Update stats
  state.lastRun = new Date().toISOString();
  state.stats.totalDiscovered = allDiscoveries.length;

  // Update bySource stats
  state.stats.bySource = {};
  for (const d of allDiscoveries) {
    state.stats.bySource[d.source.type] =
      (state.stats.bySource[d.source.type] || 0) + 1;
  }

  // Update byType stats
  state.stats.byType = {};
  for (const d of allDiscoveries) {
    state.stats.byType[d.type] = (state.stats.byType[d.type] || 0) + 1;
  }

  // Save state and discoveries
  await saveState(state);
  await saveDiscoveries(allDiscoveries);

  // Log summary
  console.log("");
  console.log("=== Scout Summary ===");
  console.log(`New discoveries: ${newDiscoveries.length}`);
  console.log(`Total discoveries: ${allDiscoveries.length}`);
  console.log(`Pending: ${allDiscoveries.filter((d) => d.status === "pending").length}`);
  console.log("");
}

/**
 * Publish pending discoveries
 */
async function publish(): Promise<void> {
  console.log("=== Beeper Scout: Publish ===");
  console.log("");

  // Load discoveries
  const discoveries = await loadDiscoveries();
  const state = await loadState();

  // Filter to pending discoveries
  const pending = discoveries.filter((d) => d.status === "pending");

  if (pending.length === 0) {
    console.log("No pending discoveries to publish.");
    return;
  }

  console.log(`Found ${pending.length} pending discoveries.`);

  try {
    // Get GitHub config
    const config = getGitHubConfigFromEnv();

    // Create PR
    const result = await createPRWithDiscoveries(pending, config);

    // Update discovery status
    const now = new Date().toISOString();
    for (const discovery of pending) {
      discovery.status = "published";
      discovery.publishedAt = now;
      discovery.prUrl = result.url;
    }

    // Update stats
    state.stats.totalPublished += pending.length;

    // Save state and discoveries
    await saveState(state);
    await saveDiscoveries(discoveries);

    // Log success
    console.log("");
    console.log("=== Publish Summary ===");
    console.log(`Published: ${pending.length} discoveries`);
    console.log(`PR URL: ${result.url}`);
    console.log("");
  } catch (error) {
    console.error(
      "Publish failed:",
      error instanceof Error ? error.message : String(error)
    );
    process.exit(1);
  }
}

/**
 * Show statistics
 */
async function stats(): Promise<void> {
  console.log("=== Beeper Scout: Stats ===");
  console.log("");

  const state = await loadState();
  const discoveries = await loadDiscoveries();

  // Basic stats
  console.log(`Last run: ${state.lastRun}`);
  console.log(`Total discovered: ${state.stats.totalDiscovered}`);
  console.log(`Total published: ${state.stats.totalPublished}`);
  console.log("");

  // By source
  console.log("By Source:");
  for (const [source, count] of Object.entries(state.stats.bySource)) {
    console.log(`  ${source}: ${count}`);
  }
  console.log("");

  // By type
  console.log("By Type:");
  for (const [type, count] of Object.entries(state.stats.byType)) {
    console.log(`  ${type}: ${count}`);
  }
  console.log("");

  // Pending count
  const pending = discoveries.filter((d) => d.status === "pending").length;
  console.log(`Pending: ${pending}`);
  console.log("");
}

/**
 * CLI Router
 */
async function main(): Promise<void> {
  const command = process.argv[2];

  switch (command) {
    case "github":
    case "matrix":
    case "reddit":
      await scout(command as SourceType);
      break;
    case "publish":
      await publish();
      break;
    case "stats":
      await stats();
      break;
    default:
      await scout(); // Scout all
  }
}

// Run main
main().catch((error) => {
  console.error("Fatal error:", error instanceof Error ? error.message : String(error));
  process.exit(1);
});
