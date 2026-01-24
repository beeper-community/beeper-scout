/**
 * AI-powered content analyzer using Claude API
 * Called as fallback when rules-based analyzer returns null (ambiguous cases)
 */

import Anthropic from "@anthropic-ai/sdk";
import type {
  AIAnalysisRequest,
  AIAnalysisResponse,
  DiscoveryCategory,
  DiscoveryType,
} from "../types.js";

// Lazy-initialize the Anthropic client
let anthropicClient: Anthropic | null = null;

function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) {
    return null;
  }
  if (!anthropicClient) {
    anthropicClient = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }
  return anthropicClient;
}

// Model to use for classification
const MODEL = "claude-sonnet-4-20250514";

// Valid values for parsing
const VALID_CATEGORIES: DiscoveryCategory[] = [
  "bridges",
  "clients",
  "tools",
  "guides",
  "community",
  "official",
];

const VALID_TYPES: DiscoveryType[] = [
  "project",
  "guide",
  "tip",
  "workaround",
  "news",
  "discussion",
  "resource",
];

/**
 * Check if AI analysis is available (API token is set)
 */
export function isAIAvailable(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

/**
 * Build a structured prompt for content classification
 */
function buildPrompt(request: AIAnalysisRequest): string {
  const categories = request.possibleCategories.join(", ");
  const types = request.possibleTypes.join(", ");

  return `You are a content classifier for the Beeper messaging ecosystem. Analyze the following content and classify it.

Context: ${request.context}

Content to analyze:
"""
${request.content}
"""

Respond with EXACTLY this format (no extra text):
CATEGORY: [one of: ${categories}]
TYPE: [one of: ${types}]
CONFIDENCE: [0-100]
REASONING: [one sentence explanation]
TAGS: [comma-separated relevant tags]

Rules:
- CATEGORY describes what area of Beeper ecosystem this relates to
- TYPE describes what kind of content this is
- CONFIDENCE is how certain you are (0-100)
- REASONING should be a single sentence
- TAGS should be lowercase, comma-separated keywords`;
}

/**
 * Parse AI response text into structured format
 */
function parseResponse(
  text: string,
  request: AIAnalysisRequest
): AIAnalysisResponse {
  const lines = text.trim().split("\n");

  let category: DiscoveryCategory = "community";
  let type: DiscoveryType = "resource";
  let confidence = 0.5;
  let reasoning = "AI classification";
  let tags: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith("CATEGORY:")) {
      const value = trimmed.replace("CATEGORY:", "").trim().toLowerCase();
      if (VALID_CATEGORIES.includes(value as DiscoveryCategory)) {
        category = value as DiscoveryCategory;
      }
    } else if (trimmed.startsWith("TYPE:")) {
      const value = trimmed.replace("TYPE:", "").trim().toLowerCase();
      if (VALID_TYPES.includes(value as DiscoveryType)) {
        type = value as DiscoveryType;
      }
    } else if (trimmed.startsWith("CONFIDENCE:")) {
      const value = parseInt(trimmed.replace("CONFIDENCE:", "").trim(), 10);
      if (!isNaN(value) && value >= 0 && value <= 100) {
        confidence = value / 100;
      }
    } else if (trimmed.startsWith("REASONING:")) {
      reasoning = trimmed.replace("REASONING:", "").trim();
    } else if (trimmed.startsWith("TAGS:")) {
      const tagString = trimmed.replace("TAGS:", "").trim();
      tags = tagString
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0);
    }
  }

  // Ensure category and type are from the allowed values in request
  if (!request.possibleCategories.includes(category)) {
    category = request.possibleCategories[0] || "community";
  }
  if (!request.possibleTypes.includes(type)) {
    type = request.possibleTypes[0] || "resource";
  }

  return {
    category,
    type,
    confidence,
    reasoning,
    suggestedTags: tags,
  };
}

/**
 * Analyze content using Claude AI model
 * Falls back gracefully on error
 */
export async function analyzeWithAI(
  request: AIAnalysisRequest
): Promise<AIAnalysisResponse> {
  // Default fallback response
  const fallbackResponse: AIAnalysisResponse = {
    category: "community",
    type: "resource",
    confidence: 0.3,
    reasoning: "AI analysis unavailable, using default classification",
    suggestedTags: [],
  };

  // Check if API is available
  const client = getClient();
  if (!client) {
    return fallbackResponse;
  }

  try {
    const prompt = buildPrompt(request);

    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 200,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    // Extract text from response
    const textBlock = response.content.find((block) => block.type === "text");
    const generatedText = textBlock?.type === "text" ? textBlock.text : "";

    if (!generatedText || generatedText.trim().length === 0) {
      return fallbackResponse;
    }

    return parseResponse(generatedText, request);
  } catch (error) {
    // Log error for debugging but don't crash
    console.error(
      "[AI Analyzer] Error calling Claude API:",
      error instanceof Error ? error.message : String(error)
    );
    return fallbackResponse;
  }
}
