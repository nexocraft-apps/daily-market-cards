import {
  GeminiCardOutput,
  MarketBias,
  NewsContextBundle,
} from './types';

const DEFAULT_GEMINI_MODEL = 'gemini-3.1-flash-lite';
const DEFAULT_GEMINI_TIMEOUT_MS = 15000;
const MAX_CARDS_PER_SESSION = 5;
const MAX_TAGS_PER_CARD = 4;

const GENERIC_TAGS = new Set([
  'news',
  'briefing',
  'marketupdate',
  'market_update',
  'update',
  'fallback',
  'general',
]);

export interface GeminiGenerateOptions {
  label?: string;
  systemInstruction: string;
  userPrompt: string;
  temperature?: number;
  responseSchema?: Record<string, unknown>;
  useGoogleSearch?: boolean;
  timeoutMs?: number;
}

function sanitizeBias(raw: unknown, fallback: MarketBias = 'NEUTRAL'): MarketBias {
  if (raw === 'UP' || raw === 'NEUTRAL' || raw === 'DOWN') {
    return raw;
  }
  return fallback;
}

function sanitizeTags(raw: unknown, slot?: string): string[] {
  const fallbackTag = slot ? `Slot-${slot}` : 'Global-News';
  if (!Array.isArray(raw)) {
    return [fallbackTag];
  }

  const cleaned: string[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().replace(/\s+/g, '-');
    if (!trimmed) continue;

    const lower = trimmed.toLowerCase();
    if (GENERIC_TAGS.has(lower) || seen.has(lower)) continue;

    seen.add(lower);
    cleaned.push(trimmed);
    if (cleaned.length >= MAX_TAGS_PER_CARD) break;
  }

  return cleaned.length > 0 ? cleaned : [fallbackTag];
}

/**
 * Extracts and parses JSON from Gemini text output, handling optional markdown fences.
 */
export function parseJsonFromGeminiText(rawText: string): unknown {
  const trimmed = rawText.trim();
  const withoutFences = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(withoutFences);
  } catch {
    const firstObj = withoutFences.indexOf('{');
    const lastObj = withoutFences.lastIndexOf('}');
    const firstArr = withoutFences.indexOf('[');
    const lastArr = withoutFences.lastIndexOf(']');

    const useArray =
      firstArr !== -1 && (firstObj === -1 || firstArr < firstObj);
    const start = useArray ? firstArr : firstObj;
    const end = useArray ? lastArr : lastObj;

    if (start !== -1 && end > start) {
      return JSON.parse(withoutFences.slice(start, end + 1));
    }

    throw new Error('Unable to parse valid JSON from Gemini response text');
  }
}

/**
 * Calls Gemini REST API with optional Google Search grounding or JSON schema.
 * Reads GEMINI_API_KEY from process.env (bound via defineSecret in index.ts).
 */
export async function callGeminiGenerateContent(
  options: GeminiGenerateOptions
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY environment secret');
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const generationConfig: Record<string, unknown> = {
    temperature: options.temperature ?? 0.2,
  };

  if (!options.useGoogleSearch && options.responseSchema) {
    generationConfig.responseMimeType = 'application/json';
    generationConfig.responseSchema = options.responseSchema;
  }

  const payload: Record<string, unknown> = {
    systemInstruction: {
      parts: [{ text: options.systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: options.userPrompt }],
      },
    ],
    generationConfig,
  };

  if (options.useGoogleSearch) {
    payload.tools = [{ googleSearch: {} }];
  }

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS
  );

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      groundingMetadata?: {
        webSearchQueries?: string[];
        groundingChunks?: Array<{
          web?: { uri?: string; title?: string };
        }>;
        groundingSupports?: unknown[];
      };
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      toolUsePromptTokenCount?: number;
      totalTokenCount?: number;
    };
  };

  const candidate = data.candidates?.[0];
  const groundingMetadata = candidate?.groundingMetadata;
  const groundingChunks = groundingMetadata?.groundingChunks ?? [];
  const usageMetadata = data.usageMetadata;

  console.info('Gemini generateContent response metadata', {
    label: options.label ?? 'unspecified',
    model,
    googleSearchEnabled: Boolean(options.useGoogleSearch),
    grounding: {
      hasGroundingMetadata: Boolean(groundingMetadata),
      webSearchQueries: groundingMetadata?.webSearchQueries ?? [],
      sourcesCount: groundingChunks.length,
      sources: groundingChunks.slice(0, 5).map((chunk) => ({
        title: chunk.web?.title ?? null,
        uri: chunk.web?.uri ?? null,
      })),
      groundingSupportsCount: groundingMetadata?.groundingSupports?.length ?? 0,
    },
    usage: {
      promptTokenCount: usageMetadata?.promptTokenCount ?? null,
      candidatesTokenCount: usageMetadata?.candidatesTokenCount ?? null,
      toolUsePromptTokenCount: usageMetadata?.toolUsePromptTokenCount ?? null,
      totalTokenCount: usageMetadata?.totalTokenCount ?? null,
    },
  });

  const parts = candidate?.content?.parts ?? [];
  const text = parts
    .map((part) => part.text ?? '')
    .join('')
    .trim();

  if (!text) {
    throw new Error('Gemini returned empty response');
  }

  return text;
}

async function callGeminiJson(
  label: string,
  systemInstruction: string,
  userPrompt: string,
  responseSchema: Record<string, unknown>
): Promise<unknown> {
  const text = await callGeminiGenerateContent({
    label,
    systemInstruction,
    userPrompt,
    temperature: 0.2,
    responseSchema,
  });
  return parseJsonFromGeminiText(text);
}

const NEWS_SYSTEM_RULES = [
  'You are an informational financial news briefing editor for Daily Market Cards.',
  'Base every card strictly on the provided news headlines—never provide financial advice, buy/sell calls, or trading signals.',
  'Do not invent index point levels, pivot prices, or numbers that are not supported by the provided headlines, and accurately distinguish announced/proposed actions from completed settlements or deals.',
  'Create 1 to 5 cards per session based on distinct news events or themes in the headlines; for slot 08_30 ("Since Yesterday\'s Close"), turn each distinct major development since yesterday\'s close into its own separate card.',
  'Header rule: name the specific event, policy action, or company/sector story in under 10 words—never use generic headers like "Market Session Update" or "Global News Summary".',
  'Body rule: write 2 concise sentences—Sentence 1 states what happened; Sentence 2 states what to understand or take away for markets, sectors, rates, commodities, or risk sentiment (no filler phrases like "sentiment remains fragile").',
  'Bias rule: set bias strictly to UP, NEUTRAL, or DOWN based on that specific card\'s news tone; use NEUTRAL when cues within that card conflict or are mixed.',
  'Tags rule: provide 2 to 4 concrete topic, macro, sector, or company tags (e.g., "Fed-Rates", "Crude-Oil", "Reliance", "Aviation", "QIP"); never use generic tags like "News", "Briefing", "MarketUpdate", or "Fallback".',
].join(' ');

export async function generateBriefingCardsWithGemini(
  ctx: NewsContextBundle
): Promise<GeminiCardOutput[]> {
  const schema = {
    type: 'ARRAY',
    items: {
      type: 'OBJECT',
      properties: {
        header: { type: 'STRING' },
        body: { type: 'STRING' },
        bias: { type: 'STRING', enum: ['UP', 'NEUTRAL', 'DOWN'] },
        tags: { type: 'ARRAY', items: { type: 'STRING' } },
      },
      required: ['header', 'body', 'bias', 'tags'],
    },
  };

  const prompt = JSON.stringify(
    {
      date: ctx.dateIso,
      slot: ctx.slot,
      maxCards: MAX_CARDS_PER_SESSION,
      headlines: ctx.headlines.slice(0, 10),
    },
    null,
    2
  );

  try {
    const parsed = await callGeminiJson(
      'briefingCards',
      NEWS_SYSTEM_RULES,
      prompt,
      schema
    );
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('Expected non-empty card array');
    }

    return parsed.slice(0, MAX_CARDS_PER_SESSION).map((item) => {
      const obj = item as Record<string, unknown>;
      const header =
        typeof obj.header === 'string' && obj.header.trim()
          ? obj.header.trim()
          : 'Distinct Market Headline';
      const body =
        typeof obj.body === 'string' && obj.body.trim()
          ? obj.body.trim()
          : ctx.headlines[0]?.title ||
            'Recent headlines highlight shifting macro and sector cues. Track follow-through across global and domestic news.';

      return {
        header,
        body,
        bias: sanitizeBias(obj.bias, 'NEUTRAL'),
        tags: sanitizeTags(obj.tags, ctx.slot),
      };
    });
  } catch (err) {
    console.error('generateBriefingCardsWithGemini failed, using fallback:', err);
    const fallbackHeadline = ctx.headlines[0]?.title;
    return [
      {
        header: 'Headline Flow Awaits Clearer Catalyst',
        body: fallbackHeadline
          ? `${fallbackHeadline}. Monitor follow-up reports for how this theme affects broader risk sentiment and sector cues.`
          : 'Recent headlines point to mixed macro and market cues. Watch upcoming policy and global updates for clearer direction.',
        bias: 'NEUTRAL',
        tags: sanitizeTags(['Global-Cues', 'Market-Sentiment'], ctx.slot),
      },
    ];
  }
}