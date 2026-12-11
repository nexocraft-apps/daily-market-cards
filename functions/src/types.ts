export type MarketBias = 'UP' | 'NEUTRAL' | 'DOWN';

export type BriefingSlot = '07_30' | '08_30' | '11_00' | '14_00' | '16_00';

export interface BriefingCard {
  id: string;
  header: string;
  body: string;
  bias: MarketBias;
  tags: string[];
}

export interface SessionSlotData {
  label: string;
  updatedAt: unknown | null;
  cards: BriefingCard[];
}

export interface DailyFeedDoc {
  date: string; // YYYY-MM-DD
  cardsVersion: number;
  sessions: Record<BriefingSlot, SessionSlotData>;
}

export interface MetaVersionsDoc {
  activeDate: string;
  cardsVersion: number;
  updatedAt: unknown;
}

export interface NewsHeadline {
  title: string;
  source: string;
  publishedAt: string;
}

export interface NewsContextBundle {
  dateIso: string;
  slot: BriefingSlot;
  headlines: NewsHeadline[];
}

export interface GeminiCardOutput {
  header: string;
  body: string;
  bias: MarketBias;
  tags?: string[];
}