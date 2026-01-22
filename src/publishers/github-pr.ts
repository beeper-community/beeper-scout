/**
 * GitHub PR Publisher for beeper-scout
 * Creates PRs to awesome-beeper with discovered content
 */

import type { Discovery, DiscoveryCategory } from "../types.js";

/**
 * GitHub PR configuration
 */
export interface GitHubPRConfig {
  token: string;
  owner: string;
  repo: string;
}

/**
 * PR creation result
 */
export interface PRResult {
  prNumber: number;
  url: string;
}

/**
 * GitHub API response types
 */
interface GitHubRepoResponse {
  default_branch: string;
}

interface GitHubRefResponse {
  object: {
    sha: string;
  };
}

interface GitHubCreateRefResponse {
  ref: string;
}

interface GitHubCreateFileResponse {
  commit: {
    sha: string;
  };
}

interface GitHubCreatePRResponse {
  number: number;
  html_url: string;
}

/**
 * Get GitHub configuration from environment variables
 */
export function getGitHubConfigFromEnv(): GitHubPRConfig {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error("GITHUB_TOKEN environment variable is required");
  }

  return {
    token,
    owner: process.env.AWESOME_BEEPER_OWNER || "beeper-community",
    repo: process.env.AWESOME_BEEPER_REPO || "awesome-beeper",
  };
}

/**
 * Make an authenticated request to the GitHub API
 */
async function githubRequest<T>(
  method: string,
  url: string,
  token: string,
  body?: object
): Promise<T> {
  const headers: HeadersInit = {
    Accept: "application/vnd.github.v3+json",
    Authorization: `Bearer ${token}`,
    "User-Agent": "beeper-scout/1.0",
  };

  if (body) {
    (headers as Record<string, string>)["Content-Type"] = "application/json";
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`GitHub API error: ${response.status} - ${error}`);
  }

  return response.json() as Promise<T>;
}

/**
 * Get the default branch of a repository
 */
async function getDefaultBranch(config: GitHubPRConfig): Promise<string> {
  const url = `https://api.github.com/repos/${config.owner}/${config.repo}`;
  const repo = await githubRequest<GitHubRepoResponse>("GET", url, config.token);
  return repo.default_branch;
}

/**
 * Get the latest commit SHA of a branch
 */
async function getLatestCommitSHA(
  config: GitHubPRConfig,
  branch: string
): Promise<string> {
  const url = `https://api.github.com/repos/${config.owner}/${config.repo}/git/refs/heads/${branch}`;
  const ref = await githubRequest<GitHubRefResponse>("GET", url, config.token);
  return ref.object.sha;
}

/**
 * Create a new branch
 */
async function createBranch(
  config: GitHubPRConfig,
  branchName: string,
  fromSHA: string
): Promise<void> {
  const url = `https://api.github.com/repos/${config.owner}/${config.repo}/git/refs`;
  await githubRequest<GitHubCreateRefResponse>("POST", url, config.token, {
    ref: `refs/heads/${branchName}`,
    sha: fromSHA,
  });
}

/**
 * Create or update a file in the repository
 */
async function createFile(
  config: GitHubPRConfig,
  path: string,
  content: string,
  message: string,
  branch: string
): Promise<void> {
  const url = `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${path}`;

  // Content must be base64 encoded
  const encodedContent = Buffer.from(content).toString("base64");

  await githubRequest<GitHubCreateFileResponse>("PUT", url, config.token, {
    message,
    content: encodedContent,
    branch,
  });
}

/**
 * Create a pull request
 */
async function createPR(
  config: GitHubPRConfig,
  title: string,
  body: string,
  head: string,
  base: string
): Promise<PRResult> {
  const url = `https://api.github.com/repos/${config.owner}/${config.repo}/pulls`;
  const pr = await githubRequest<GitHubCreatePRResponse>("POST", url, config.token, {
    title,
    body,
    head,
    base,
  });

  return {
    prNumber: pr.number,
    url: pr.html_url,
  };
}

/**
 * Format discoveries as markdown content
 * Groups by category with proper formatting for awesome-beeper
 */
export function formatDiscoveriesMarkdown(discoveries: Discovery[]): string {
  const timestamp = new Date().toISOString();
  const lines: string[] = [
    "# Beeper Scout Discoveries",
    "",
    `> Discovered on ${timestamp}`,
    "",
  ];

  // Group discoveries by category
  const byCategory = new Map<DiscoveryCategory, Discovery[]>();
  for (const discovery of discoveries) {
    const existing = byCategory.get(discovery.category) || [];
    existing.push(discovery);
    byCategory.set(discovery.category, existing);
  }

  // Category display names
  const categoryNames: Record<DiscoveryCategory, string> = {
    bridges: "Bridges",
    clients: "Clients",
    tools: "Tools",
    guides: "Guides & Tutorials",
    community: "Community",
    official: "Official Resources",
  };

  // Output each category
  const categoryOrder: DiscoveryCategory[] = [
    "official",
    "bridges",
    "clients",
    "tools",
    "guides",
    "community",
  ];

  for (const category of categoryOrder) {
    const items = byCategory.get(category);
    if (!items || items.length === 0) {
      continue;
    }

    lines.push(`## ${categoryNames[category]}`);
    lines.push("");

    for (const item of items) {
      // Format: - [title](url) - tags
      const tags = item.analysis.suggestedTags.slice(0, 3).join(", ");
      const tagSuffix = tags ? ` \`${tags}\`` : "";

      if (item.url) {
        lines.push(`- [${item.title}](${item.url})${tagSuffix}`);
      } else {
        lines.push(`- ${item.title}${tagSuffix}`);
      }

      // Add description as blockquote if it's different from title
      if (item.description && item.description !== item.title) {
        lines.push(`  > ${item.description}`);
      }

      lines.push("");
    }
  }

  return lines.join("\n");
}

/**
 * Format PR body with summary and details
 */
export function formatPRBody(discoveries: Discovery[]): string {
  // Count by type
  const byType = new Map<string, number>();
  for (const d of discoveries) {
    byType.set(d.type, (byType.get(d.type) || 0) + 1);
  }

  // Count by category
  const byCategory = new Map<string, number>();
  for (const d of discoveries) {
    byCategory.set(d.category, (byCategory.get(d.category) || 0) + 1);
  }

  // Count by source
  const bySource = new Map<string, number>();
  for (const d of discoveries) {
    bySource.set(d.source.type, (bySource.get(d.source.type) || 0) + 1);
  }

  const lines: string[] = [
    "## Summary",
    "",
    `This PR adds **${discoveries.length}** new discoveries to awesome-beeper.`,
    "",
    "### By Type",
    "",
  ];

  for (const [type, count] of byType.entries()) {
    lines.push(`- ${type}: ${count}`);
  }

  lines.push("");
  lines.push("### By Category");
  lines.push("");

  for (const [category, count] of byCategory.entries()) {
    lines.push(`- ${category}: ${count}`);
  }

  lines.push("");
  lines.push("### By Source");
  lines.push("");

  for (const [source, count] of bySource.entries()) {
    lines.push(`- ${source}: ${count}`);
  }

  lines.push("");
  lines.push("## Discoveries");
  lines.push("");

  for (const discovery of discoveries) {
    const confidence = Math.round(discovery.analysis.confidence * 100);
    if (discovery.url) {
      lines.push(
        `- [${discovery.title}](${discovery.url}) (${discovery.category}, ${confidence}% confidence)`
      );
    } else {
      lines.push(
        `- ${discovery.title} (${discovery.category}, ${confidence}% confidence)`
      );
    }
  }

  lines.push("");
  lines.push("---");
  lines.push("");
  lines.push(
    "_This PR was automatically generated by [beeper-scout](https://github.com/beeper-community/beeper-scout)._"
  );

  return lines.join("\n");
}

/**
 * Main function to create a PR with discoveries
 */
export async function createPRWithDiscoveries(
  discoveries: Discovery[],
  config: GitHubPRConfig
): Promise<PRResult> {
  if (discoveries.length === 0) {
    throw new Error("No discoveries to publish");
  }

  console.log(`[GitHub PR] Creating PR with ${discoveries.length} discoveries...`);

  // Get the default branch
  const defaultBranch = await getDefaultBranch(config);
  console.log(`[GitHub PR] Default branch: ${defaultBranch}`);

  // Get the latest commit SHA
  const latestSHA = await getLatestCommitSHA(config, defaultBranch);
  console.log(`[GitHub PR] Latest commit: ${latestSHA.substring(0, 7)}`);

  // Create a new branch
  const timestamp = Date.now();
  const branchName = `scout/discoveries-${timestamp}`;
  await createBranch(config, branchName, latestSHA);
  console.log(`[GitHub PR] Created branch: ${branchName}`);

  // Format the discoveries as markdown
  const markdownContent = formatDiscoveriesMarkdown(discoveries);

  // Create the discoveries file
  const filePath = `discoveries/scout-${timestamp}.md`;
  await createFile(
    config,
    filePath,
    markdownContent,
    `Add discoveries from beeper-scout (${discoveries.length} items)`,
    branchName
  );
  console.log(`[GitHub PR] Created file: ${filePath}`);

  // Create the PR
  const prTitle = `[beeper-scout] Add ${discoveries.length} new discoveries`;
  const prBody = formatPRBody(discoveries);
  const result = await createPR(config, prTitle, prBody, branchName, defaultBranch);

  console.log(`[GitHub PR] Created PR #${result.prNumber}: ${result.url}`);

  return result;
}
