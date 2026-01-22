/**
 * Rules-based content analyzer for clear-cut cases
 * Handles pattern matching without AI for high-confidence categorization
 */

import type {
  AIAnalysisResponse,
  DiscoveryCategory,
  DiscoveryType,
} from "../types.js";

// Confidence thresholds
const HIGH_CONFIDENCE = 0.85;
const MEDIUM_CONFIDENCE = 0.65;

/**
 * Patterns for detecting discovery types
 */
export const TYPE_PATTERNS: Record<DiscoveryType, RegExp[]> = {
  project: [
    /\bgithub\.com\/[\w-]+\/[\w-]+/i,
    /\brepo(sitory)?\b/i,
    /\bproject\b/i,
    /\bopen[\s-]?source\b/i,
    /\bfork(ed)?\b/i,
    /\brelease[sd]?\b.*v?\d+\.\d+/i,
  ],
  guide: [
    /\b(how[\s-]?to|tutorial|guide|walkthrough)\b/i,
    /\bstep[\s-]?by[\s-]?step\b/i,
    /\bsetup\s+(guide|instructions)\b/i,
    /\bgetting\s+started\b/i,
    /\binstructions?\b/i,
  ],
  tip: [
    /\btip:/i,
    /\bprotip:/i,
    /\byou\s+can\b/i,
    /\bdid\s+you\s+know\b/i,
    /\bpsa:/i,
    /\bfyi:/i,
    /\bquick\s+tip\b/i,
    /\blife\s*hack\b/i,
  ],
  workaround: [
    /\bworkaround:/i,
    /\bfix\s+for\b/i,
    /\bsolution:/i,
    /\btemporary\s+fix\b/i,
    /\buntil\s+.+\s+is\s+fixed\b/i,
    /\bhack(y)?\s+(for|to)\b/i,
    /\bwork[\s-]?around\b/i,
  ],
  news: [
    /\bannounce(ment|d|s)?\b/i,
    /\breleased?\b/i,
    /\bnew\s+(feature|version|update)\b/i,
    /\bjust\s+(launched|released|shipped)\b/i,
    /\bcoming\s+soon\b/i,
    /\bbeta\s+(available|release)\b/i,
  ],
  discussion: [
    /\bquestion(s)?\b/i,
    /\bhelp\b/i,
    /\bwhat\s+(do|does|is|are)\b/i,
    /\banyone\s+(know|have|tried)\b/i,
    /\bhas\s+anyone\b/i,
    /\bthoughts\s+on\b/i,
    /\bopinion(s)?\s+on\b/i,
    /\bdiscuss(ion)?\b/i,
  ],
  resource: [
    /\blist\s+of\b/i,
    /\bawesome[\s-]/i,
    /\bresource(s)?\b/i,
    /\bcollection\b/i,
    /\bcheat[\s-]?sheet\b/i,
    /\breference\b/i,
    /\bdocumentation\b/i,
  ],
};

/**
 * Patterns for detecting categories
 */
export const CATEGORY_PATTERNS: Record<DiscoveryCategory, RegExp[]> = {
  bridges: [
    /\bbridge[sd]?\b/i,
    /\bpuppet(ing|ed)?\b/i,
    /\bmautrix\b/i,
    /\biMessage\b/i,
    /\bwhatsapp\b/i,
    /\btelegram\b/i,
    /\bsignal\b/i,
    /\bslack\b/i,
    /\bdiscord\b/i,
    /\bfacebook\b/i,
    /\binstagram\b/i,
    /\blinkedin\b/i,
    /\bgoogle\s*(chat|messages)\b/i,
    /\bsms\b/i,
    /\brcs\b/i,
  ],
  clients: [
    /\bclient[s]?\b/i,
    /\belement\b/i,
    /\bfluffychat\b/i,
    /\bnheko\b/i,
    /\bfractal\b/i,
    /\bgomuks\b/i,
    /\bneochat\b/i,
    /\bcinny\b/i,
    /\bschildichat\b/i,
  ],
  tools: [
    /\btool[s]?\b/i,
    /\bscript[s]?\b/i,
    /\butility\b/i,
    /\bautomation\b/i,
    /\bbot[s]?\b/i,
    /\bwebhook[s]?\b/i,
    /\bintegration[s]?\b/i,
    /\bplugin[s]?\b/i,
    /\bextension[s]?\b/i,
  ],
  guides: [
    /\bguide[s]?\b/i,
    /\btutorial[s]?\b/i,
    /\bhow[\s-]?to\b/i,
    /\bwalkthrough[s]?\b/i,
    /\bsetup\b/i,
    /\binstall(ation)?\b/i,
    /\bconfigur(e|ation|ing)\b/i,
  ],
  community: [
    /\bcommunity\b/i,
    /\bforum[s]?\b/i,
    /\bsubreddit\b/i,
    /\bmatrix\s+room\b/i,
    /\bchat\s+(room|group)\b/i,
    /\bdiscord\s+server\b/i,
  ],
  official: [
    /\bbeeper\.com\b/i,
    /\bofficial\b/i,
    /\bbeeper\s+(team|staff|support)\b/i,
    /\b@beeper\b/i,
    /github\.com\/beeper\//i,
  ],
};

/**
 * Keywords related to Beeper ecosystem
 */
const BEEPER_KEYWORDS = [
  /\bbeeper\b/i,
  /\bmautrix\b/i,
  /\bmatrix\.org\b/i,
  /\bbridge[sd]?\b/i,
  /\biMessage\b/i,
  /\bimessage\s+on\s+(android|windows|linux)\b/i,
  /\btulir\b/i,
  /\bsynapse\b/i,
  /\bdendrite\b/i,
  /\bconduit\b/i,
  /\bmini\s+app[s]?\b/i,
];

/**
 * Noise patterns to filter out
 */
const NOISE_PATTERNS = [
  /^(hi|hello|hey|thanks|thank you|ok|okay|yes|no|sure|np|lol|lmao)[.!?]*$/i,
  /^(good|great|nice|cool|awesome|perfect)[.!?]*$/i,
  /^\+1$/,
  /^same$/i,
  /^this$/i,
  /^bump$/i,
  /^(welcome|wb)$/i,
  /^(gm|gn|morning|night)$/i,
];

/**
 * Extract tags from text content
 */
export function extractTags(text: string): string[] {
  const tags: Set<string> = new Set();
  const normalizedText = text.toLowerCase();

  // Bridge-related tags
  const bridgeNames = [
    "imessage",
    "whatsapp",
    "telegram",
    "signal",
    "slack",
    "discord",
    "facebook",
    "instagram",
    "linkedin",
    "sms",
    "rcs",
    "google-chat",
  ];
  for (const bridge of bridgeNames) {
    if (normalizedText.includes(bridge.replace("-", " ")) || normalizedText.includes(bridge)) {
      tags.add(bridge);
    }
  }

  // Platform tags
  const platforms = ["android", "ios", "windows", "linux", "macos", "web"];
  for (const platform of platforms) {
    if (normalizedText.includes(platform)) {
      tags.add(platform);
    }
  }

  // Feature tags
  const features = [
    "self-hosted",
    "end-to-end encryption",
    "e2ee",
    "backup",
    "migration",
    "notification",
    "sync",
  ];
  for (const feature of features) {
    if (normalizedText.includes(feature)) {
      tags.add(feature.replace(" ", "-"));
    }
  }

  // Extract hashtags
  const hashtagMatches = text.match(/#[\w-]+/g);
  if (hashtagMatches) {
    for (const tag of hashtagMatches) {
      tags.add(tag.slice(1).toLowerCase());
    }
  }

  return Array.from(tags);
}

/**
 * Count pattern matches for a set of patterns
 */
function countMatches(text: string, patterns: RegExp[]): number {
  let count = 0;
  for (const pattern of patterns) {
    if (pattern.test(text)) {
      count++;
    }
  }
  return count;
}

/**
 * Check if content is interesting enough to analyze
 */
export function isInteresting(content: string, url?: string): boolean {
  const trimmed = content.trim();

  // Filter out noise
  for (const pattern of NOISE_PATTERNS) {
    if (pattern.test(trimmed)) {
      return false;
    }
  }

  // Require minimum substance
  if (trimmed.length < 50 && !url) {
    return false;
  }

  // Check for Beeper-related keywords
  for (const keyword of BEEPER_KEYWORDS) {
    if (keyword.test(content)) {
      return true;
    }
  }

  // Has URL (might be a resource)
  if (url || /https?:\/\/\S+/.test(content)) {
    return true;
  }

  return false;
}

/**
 * Analyze content using rules-based pattern matching
 * Returns null if confidence is too low (triggers AI fallback)
 */
export function analyzeWithRules(
  content: string,
  url?: string
): AIAnalysisResponse | null {
  const combinedContent = url ? `${content} ${url}` : content;

  // Find best matching type
  let bestType: DiscoveryType = "discussion";
  let bestTypeScore = 0;

  for (const [type, patterns] of Object.entries(TYPE_PATTERNS)) {
    const score = countMatches(combinedContent, patterns);
    if (score > bestTypeScore) {
      bestTypeScore = score;
      bestType = type as DiscoveryType;
    }
  }

  // Find best matching category
  let bestCategory: DiscoveryCategory = "community";
  let bestCategoryScore = 0;

  for (const [category, patterns] of Object.entries(CATEGORY_PATTERNS)) {
    const score = countMatches(combinedContent, patterns);
    if (score > bestCategoryScore) {
      bestCategoryScore = score;
      bestCategory = category as DiscoveryCategory;
    }
  }

  // Calculate confidence based on match scores
  const typeConfidence = Math.min(bestTypeScore / 3, 1);
  const categoryConfidence = Math.min(bestCategoryScore / 3, 1);
  const combinedConfidence = (typeConfidence + categoryConfidence) / 2;

  // Boost confidence if content has strong signals
  let finalConfidence = combinedConfidence;

  // URL from official sources gets a boost
  if (url?.includes("beeper.com") || url?.includes("github.com/beeper")) {
    finalConfidence = Math.min(finalConfidence + 0.2, 1);
  }

  // Multiple Beeper keywords boost confidence
  let beeperKeywordCount = 0;
  for (const keyword of BEEPER_KEYWORDS) {
    if (keyword.test(combinedContent)) {
      beeperKeywordCount++;
    }
  }
  if (beeperKeywordCount >= 2) {
    finalConfidence = Math.min(finalConfidence + 0.1, 1);
  }

  // Return null if confidence is below threshold (triggers AI)
  if (finalConfidence < MEDIUM_CONFIDENCE) {
    return null;
  }

  // Build reasoning
  const reasons: string[] = [];
  if (bestTypeScore > 0) {
    reasons.push(`Matched ${bestTypeScore} ${bestType} pattern(s)`);
  }
  if (bestCategoryScore > 0) {
    reasons.push(`Matched ${bestCategoryScore} ${bestCategory} pattern(s)`);
  }
  if (url?.includes("beeper.com")) {
    reasons.push("Official Beeper URL");
  }
  if (beeperKeywordCount > 0) {
    reasons.push(`Found ${beeperKeywordCount} Beeper keyword(s)`);
  }

  return {
    type: bestType,
    category: bestCategory,
    confidence: Math.round(finalConfidence * 100) / 100,
    reasoning: reasons.join(". ") || "Pattern-based analysis",
    suggestedTags: extractTags(combinedContent),
  };
}
