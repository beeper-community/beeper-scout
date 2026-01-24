/**
 * Source Adapters Index
 *
 * Exports all available source adapters and utility functions
 * for working with the adapter system.
 */

export * from './types.js';

// Adapter implementations will be added here as they're built:
// export { BeeperMcpAdapter } from './beeper-mcp.js';
// export { GitHubAdapter } from './github.js';
// export { RedditAdapter } from './reddit.js';

import type { SourceAdapter, SourceType, ScoutConfig } from './types.js';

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
  // This will be implemented as we build each adapter
  // For now, just log what would be initialized
  console.log('Initializing adapters with config:', Object.keys(config.sources));
}
