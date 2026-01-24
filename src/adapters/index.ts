/**
 * Source Adapters Index
 *
 * Exports all available source adapters and utility functions
 * for working with the adapter system.
 */

export * from './types.js';

// Adapter implementations
export { BeeperMCPAdapter, createBeeperMCPAdapter, quickSearch } from '../sources/beeper-mcp.js';
// export { GitHubAdapter } from '../sources/github.js';
// export { RedditAdapter } from '../sources/reddit.js';

import type { SourceAdapter, SourceType, ScoutConfig } from './types.js';
import { BeeperMCPAdapter } from '../sources/beeper-mcp.js';

/**
 * Registry of all available adapters
 */
const adapters: Map<SourceType, SourceAdapter> = new Map();

/**
 * Register a source adapter
 */
export function registerAdapter(adapter: SourceAdapter): void {
  adapters.set(adapter.name, adapter);
}

/**
 * Get an adapter by name
 */
export function getAdapter(name: SourceType): SourceAdapter | undefined {
  return adapters.get(name);
}

/**
 * Get all registered adapters, sorted by priority
 */
export function getAllAdapters(): SourceAdapter[] {
  return Array.from(adapters.values()).sort((a, b) => a.priority - b.priority);
}

/**
 * Get all available adapters (those that are configured and reachable)
 */
export async function getAvailableAdapters(): Promise<SourceAdapter[]> {
  const all = getAllAdapters();
  const available: SourceAdapter[] = [];

  for (const adapter of all) {
    if (await adapter.isAvailable()) {
      available.push(adapter);
    }
  }

  return available;
}

/**
 * Initialize adapters based on configuration
 */
export async function initializeAdapters(config: ScoutConfig): Promise<void> {
  console.log('[Adapters] Initializing sources:', Object.keys(config.sources));

  // Initialize Beeper MCP adapter (uses Matrix API)
  if (config.sources['beeper-mcp']?.enabled) {
    const beeperConfig = config.sources['beeper-mcp'];
    const adapter = new BeeperMCPAdapter({
      homeserverUrl: 'https://matrix.beeper.com',
      accessToken: process.env.MATRIX_ACCESS_TOKEN || '',
      timeout: beeperConfig.timeout || 30000,
    });
    registerAdapter(adapter);

    const available = await adapter.isAvailable();
    console.log(`[Adapters] Beeper MCP (Matrix): ${available ? '✓ available' : '○ unavailable'}`);
    if (!available) {
      console.log('   Set MATRIX_ACCESS_TOKEN environment variable to enable');
    }
  }

  // TODO: Initialize GitHub adapter
  // if (config.sources.github?.enabled) {
  //   const adapter = new GitHubAdapter(config.sources.github);
  //   registerAdapter(adapter);
  // }

  // TODO: Initialize Reddit adapter
  // if (config.sources.reddit?.enabled) {
  //   const adapter = new RedditAdapter(config.sources.reddit);
  //   registerAdapter(adapter);
  // }
}
