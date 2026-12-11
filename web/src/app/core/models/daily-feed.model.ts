import type {
  BriefingSlot,
  MarketBias,
  TriggerIndexSymbol,
} from './market-bias.model';

export interface BriefingCard {
  id: string;
  header: string;
  body: string;
  bias: MarketBias;
  tags: string[];
}

export interface FlashCard {
  id: string;
  triggeredAt: string | number | Date;
  triggerSymbol: TriggerIndexSymbol;
  header: string;
  body: string;
  bias: MarketBias;
}

export interface SessionSlotData {
  label: string;
  updatedAt: string | number | Date | null;
  cards: BriefingCard[];
}

export interface DailyFeedDoc {
  date: string; // YYYY-MM-DD
  cardsVersion: number;
  sessions: Record<BriefingSlot, SessionSlotData>;
  flashCards: FlashCard[];
}
