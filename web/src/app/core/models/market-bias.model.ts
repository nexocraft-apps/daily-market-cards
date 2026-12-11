export type MarketBias = 'UP' | 'NEUTRAL' | 'DOWN';
export type BriefingSlot = '07_30' | '11_00' | '14_00' | '16_00';
export type TriggerIndexSymbol = 'NIFTY_50' | 'BANK_NIFTY' | 'INDIA_VIX';
export type QuoteStatus = 'ok' | 'stale' | 'error';

export const BRIEFING_SLOT_ORDER: readonly BriefingSlot[] = [
  '07_30',
  '11_00',
  '14_00',
  '16_00',
];
