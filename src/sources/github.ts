/**
 * GitHub source fetcher for Beeper-related repositories
 * Discovers community projects, bridges, and tools in the Beeper ecosystem
 */

import type {
  Discovery,
  DiscoveryCategory,
  DiscoveryType,
  GitHubSourceConfig,
} from "../types.js";
import { analyzeWithRules, isInteresting, extractTags } from "../analyzers/rules.js";
import { analyzeWithAI } from "../analyzers/ai.js";

/**
 * GitHub API response types
 */
export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  owner: {
    login: string;
    html_url: string;
    avatar_url: string;
  };
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  topics: string[];
  created_at: string;
  updated_at: string;
  pushed_at: string;
  archived: boolean;
  fork: boolean;
  homepage: string | null;
  license: {
    key: string;
    name: string;
  } | null;
}

export interface GitHubSearchResponse {
  total_count: number;
  incomplete_results: boolean;
  items: GitHubRepo[];
}

/**
 * Default configuration for GitHub source
 */
export const DEFAULT_CONFIG: GitHubSourceConfig = {
  officialRepos: [
    "beeper/beeper-android",
    "beeper/beeper-ios",
    "beeper/beeper-desktop",
    "beeper/bridge-manager",
  ],
  searchQueries: [
    "beeper in:name,description",
    "beeper-bridge",
    "mautrix beeper",
  ],
  trackNewRepos: true,
};

/**
 * Generate a unique ID for a discovery
 */
function generateDiscoveryId(repo: GitHubRepo): string {
  return `github-${repo.id}`;
}

/**
 * Fetch from GitHub API with optional authentication
 */
async function fetchGitHub<T>(url: string): Promise<T> {
  const headers: HeadersInit = {
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "beeper-scout/1.0",
  };

  // Add auth token if available (avoids rate limits)
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const response = await fetch(url, { headers });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`GitHub API error: ${response.status} - ${error}`);
  }

  return response.json() as Promise<T>;
}

/**
 * Search GitHub repositories with a query
 */
async function searchRepositories(
  query: string,
  since?: string
): Promise<GitHubRepo[]> {
  let searchQuery = query;

  // Add date filter if provided
  if (since) {
    searchQuery += ` pushed:>=${since}`;
  }

  const encodedQuery = encodeURIComponent(searchQuery);
  const url = `https://api.github.com/search/repositories?q=${encodedQuery}&sort=updated&per_page=30`;

  const response = await fetchGitHub<GitHubSearchResponse>(url);
  return response.items;
}

/**
 * Create a Discovery from a GitHub repo
 * Tries rules-based analysis first, falls back to AI for ambiguous cases
 */
async function createDiscovery(repo: GitHubRepo): Promise<Discovery | null> {
  // Build content string for analysis
  const content = [
    repo.name,
    repo.description,
    repo.topics.join(" "),
    repo.language,
  ]
    .filter(Boolean)
    .join(" ");

  // Check if the repo is interesting enough
  if (!isInteresting(content, repo.html_url)) {
    return null;
  }

  // Try rules-based analysis first
  let analysis = analyzeWithRules(content, repo.html_url);

  // Fall back to AI for ambiguous cases
  if (!analysis) {
    const aiResponse = await analyzeWithAI({
      content,
      context: `GitHub repository: ${repo.full_name}`,
      possibleCategories: [
        "bridges",
        "clients",
        "tools",
        "guides",
        "community",
        "official",
      ],
      possibleTypes: [
        "project",
        "guide",
        "tip",
        "workaround",
        "news",
        "discussion",
        "resource",
      ],
    });
    analysis = aiResponse;
  }

  // Build the discovery object
  const discovery: Discovery = {
    id: generateDiscoveryId(repo),
    type: analysis.type,
    category: analysis.category,
    title: repo.name,
    description: repo.description || `GitHub repository by ${repo.owner.login}`,
    url: repo.html_url,
    source: {
      type: "github",
      platform: "GitHub",
      author: repo.owner.login,
      authorUrl: repo.owner.html_url,
      timestamp: repo.pushed_at,
      originalId: String(repo.id),
    },
    analysis: {
      method: analysis.confidence >= 0.65 ? "rules" : "ai",
      confidence: analysis.confidence,
      reasoning: analysis.reasoning,
      suggestedTags: [
        ...analysis.suggestedTags,
        ...(repo.topics || []),
        ...(repo.language ? [repo.language.toLowerCase()] : []),
      ].filter((tag, index, self) => self.indexOf(tag) === index), // dedupe
    },
    status: "pending",
    discoveredAt: new Date().toISOString(),
  };

  return discovery;
}

/**
 * Check if a repo is an official Beeper repository
 */
function isOfficialRepo(repo: GitHubRepo, config: GitHubSourceConfig): boolean {
  return config.officialRepos.some(
    (official) => official.toLowerCase() === repo.full_name.toLowerCase()
  );
}

/**
 * Main function to fetch from GitHub
 * Searches for Beeper-related repositories and analyzes them
 */
export async function fetchFromGitHub(
  config: GitHubSourceConfig = DEFAULT_CONFIG,
  since?: string
): Promise<Discovery[]> {
  const discoveries: Discovery[] = [];
  const seenIds = new Set<number>();

  console.log("[GitHub Source] Starting fetch...");

  for (const query of config.searchQueries) {
    console.log(`[GitHub Source] Searching: ${query}`);

    try {
      const repos = await searchRepositories(query, since);
      console.log(`[GitHub Source] Found ${repos.length} repos for "${query}"`);

      for (const repo of repos) {
        // Skip duplicates
        if (seenIds.has(repo.id)) {
          continue;
        }
        seenIds.add(repo.id);

        // Skip official repos (tracked separately)
        if (isOfficialRepo(repo, config)) {
          console.log(`[GitHub Source] Skipping official repo: ${repo.full_name}`);
          continue;
        }

        // Skip archived repos
        if (repo.archived) {
          continue;
        }

        // Create discovery
        try {
          const discovery = await createDiscovery(repo);
          if (discovery) {
            discoveries.push(discovery);
            console.log(`[GitHub Source] Discovered: ${repo.full_name}`);
          }
        } catch (error) {
          console.error(
            `[GitHub Source] Error analyzing ${repo.full_name}:`,
            error instanceof Error ? error.message : String(error)
          );
        }
      }
    } catch (error) {
      console.error(
        `[GitHub Source] Error searching "${query}":`,
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  console.log(
    `[GitHub Source] Completed. Total discoveries: ${discoveries.length}`
  );

  return discoveries;
}
