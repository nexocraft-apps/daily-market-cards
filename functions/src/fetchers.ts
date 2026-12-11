import {
  callGeminiGenerateContent,
  parseJsonFromGeminiText,
} from './geminiFormatter';
import {
  BriefingSlot,
  NewsContextBundle,
  NewsHeadline,
} from './types';

const SEARCH_TIMEOUT_MS = 15000;

const GROUNDED_NEWS_SYSTEM_INSTRUCTION = [
  'You are a precise financial news extraction assistant.',
  'Use Google Search to find recent global and Indian market news headlines.',
  'Respond with strictly valid JSON only—no markdown fences, no commentary, no extra text.',
  'Do not fabricate headlines, sources, or timestamps.',
].join(' ');

const SLOT_FOCUS_GUIDANCE: Record<BriefingSlot, string> = {
  '07_30':
    'Prioritize overnight US/global market moves, central bank or inflation updates, geopolitical or energy developments, and early global cues heading into the day.',
  '08_30':
    "Prioritize major global and Indian market developments since yesterday's market close (~3:30–4:00 PM IST) through 8:30 AM IST—covering overnight US trading, after-hours corporate or regulatory announcements, and early-morning catalysts that can affect today's session.",
  '11_00':
    'Prioritize morning session developments, Asian market news, domestic policy/regulatory updates, and major corporate or sector announcements.',
  '14_00':
    'Prioritize midday global and Indian news flow, European market/economic updates, and shifts in rates, commodities, or cross-border flows.',
  '16_00':
    'Prioritize post-close market wrap stories, notable corporate earnings/deals/fundraises, and major macro or policy themes shaping the day.',
};

function buildMockHeadlines(limit = 10): NewsHeadline[] {
  const nowIso = new Date().toISOString();
  const sample: NewsHeadline[] = [
    {
      title: 'Global equity markets weigh central bank signals and macro data',
      source: 'Market Wire',
      publishedAt: nowIso,
    },
    {
      title: 'Cross-border capital flows and geopolitical cues stay in focus',
      source: 'Desk Notes',
      publishedAt: nowIso,
    },
  ];
  return sample.slice(0, limit);
}

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function deduplicateHeadlines(
  headlines: NewsHeadline[],
  limit: number
): NewsHeadline[] {
  const seen = new Set<string>();
  const deduped: NewsHeadline[] = [];

  for (const item of headlines) {
    const key = normalizeTitleKey(item.title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= limit) break;
  }

  return deduped;
}

function parseValidatedHeadlines(raw: unknown, limit: number): NewsHeadline[] {
  const items = Array.isArray(raw)
    ? raw
    : raw &&
      typeof raw === 'object' &&
      Array.isArray((raw as { headlines?: unknown[] }).headlines)
    ? (raw as { headlines: unknown[] }).headlines
    : [];

  const fallbackIso = new Date().toISOString();
  const valid: NewsHeadline[] = [];

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const title = typeof row.title === 'string' ? row.title.trim() : '';
    const source = typeof row.source === 'string' ? row.source.trim() : '';
    const rawPublishedAt =
      typeof row.publishedAt === 'string' ? row.publishedAt.trim() : '';

    if (!title || !source) continue;

    const parsedDate = rawPublishedAt ? Date.parse(rawPublishedAt) : Number.NaN;
    const publishedAt = Number.isNaN(parsedDate)
      ? fallbackIso
      : new Date(parsedDate).toISOString();

    valid.push({ title, source, publishedAt });
  }

  return deduplicateHeadlines(valid, limit);
}

export async function fetchGlobalMarketHeadlines(
  slot: BriefingSlot,
  limit = 10
): Promise<NewsHeadline[]> {
  const fallbackHeadlines = deduplicateHeadlines(buildMockHeadlines(limit), limit);

  if (!process.env.GEMINI_API_KEY?.trim()) {
    console.warn(
      'GEMINI_API_KEY is not set; returning fallback mock news headlines.'
    );
    return fallbackHeadlines;
  }

  try {
    const prompt = [
      `Find up to ${limit} distinct, major global financial, macroeconomic, geopolitical, and Indian market news headlines relevant to the ${slot} IST briefing slot.`,
      SLOT_FOCUS_GUIDANCE[slot],
      'Avoid duplicate or near-identical headlines covering the exact same item.',
      'Return strictly valid JSON matching this structure:',
      '{',
      '  "headlines": [',
      '    { "title": "Headline text", "source": "Publisher", "publishedAt": "2026-12-11T00:00:00Z" }',
      '  ]',
      '}',
    ].join('\n');

    const rawText = await callGeminiGenerateContent({
      label: `newsHeadlines_${slot}`,
      systemInstruction: GROUNDED_NEWS_SYSTEM_INSTRUCTION,
      userPrompt: prompt,
      temperature: 0.1,
      useGoogleSearch: true,
      timeoutMs: SEARCH_TIMEOUT_MS,
    });

    const parsed = parseJsonFromGeminiText(rawText);
    const headlines = parseValidatedHeadlines(parsed, limit);

    if (headlines.length > 0) {
      console.info('Gemini grounded news headlines fetch succeeded', {
        slot,
        count: headlines.length,
      });
      return headlines;
    }

    console.warn(
      'Gemini grounded news headlines response was empty or invalid; returning fallback mock headlines.'
    );
  } catch (err) {
    console.warn(
      'Gemini grounded news headlines fetch failed; returning fallback mock headlines:',
      err
    );
  }

  return fallbackHeadlines;
}

export async function buildNewsBriefingContext(
  dateIso: string,
  slot: BriefingSlot
): Promise<NewsContextBundle> {
  const headlines = await fetchGlobalMarketHeadlines(slot, 10);

  return {
    dateIso,
    slot,
    headlines,
  };
}