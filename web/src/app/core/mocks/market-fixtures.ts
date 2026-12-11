import type { DailyFeedDoc } from '../models/daily-feed.model';
import type { MarketLevelsDoc } from '../models/market-levels.model';
import type { MetaVersionsDoc } from '../models/meta-versions.model';

const SAMPLE_DATE = '2026-12-10';

export const MOCK_META_VERSIONS: MetaVersionsDoc = {
  activeDate: SAMPLE_DATE,
  cardsVersion: 3,
  updatedAt: '2026-12-10T05:35:00.000Z',
};

export const MOCK_MARKET_LEVELS: MarketLevelsDoc = {
  date: SAMPLE_DATE,
  updatedAt: '2026-12-10T05:35:00.000Z',
  nifty50: {
    lastPrice: 24368.4,
    prev5mPrice: 24342.1,
    changePts: 148.65,
    changePct: 0.61,
    levels: {
      pivot: 24295.5,
      immediateR1: 24410.0,
      immediateS1: 24215.0,
      r2: 24505.0,
      s2: 24120.0,
      longTermSupport: 23800,
      longTermResistance: 24600,
    },
  },
  bankNifty: {
    lastPrice: 52284.75,
    prev5mPrice: 52240.3,
    changePts: 312.4,
    changePct: 0.6,
    levels: {
      pivot: 52080.0,
      immediateR1: 52420.0,
      immediateS1: 51850.0,
      r2: 52690.0,
      s2: 51590.0,
      longTermSupport: 50800,
      longTermResistance: 53200,
    },
  },
  indiaVix: {
    lastPrice: 13.42,
    prev5mPrice: 13.56,
    changePts: -0.44,
    changePct: -3.17,
  },
};

export const MOCK_DAILY_FEED: DailyFeedDoc = {
  date: SAMPLE_DATE,
  cardsVersion: 3,
  sessions: {
    '07_30': {
      label: '7:30 AM Pre-Market',
      updatedAt: '2026-12-10T02:00:00.000Z',
      cards: [
        {
          id: '07_30_1',
          header: 'GIFT Nifty signals steady positive open',
          body: 'Overnight US equities closed firmer while Asian peers traded mixed, keeping early domestic cues constructive.',
          bias: 'UP',
          tags: ['07_30', 'GIFT_NIFTY', 'GLOBAL_CUES'],
        },
        {
          id: '07_30_2',
          header: 'Watch 24,410 immediate resistance zone',
          body: 'Nifty 50 enters the session above its daily pivot at 24,295.5 with long-term support anchored near 23,800.',
          bias: 'NEUTRAL',
          tags: ['07_30', 'LEVELS'],
        },
      ],
    },
    '11_00': {
      label: '11:00 AM Morning',
      updatedAt: '2026-12-10T05:30:00.000Z',
      cards: [
        {
          id: '11_00_1',
          header: 'Financials lift Bank Nifty above 52,250',
          body: 'Broad buying in private lenders pushed Bank Nifty up 0.60% while India VIX cooled 3.17% toward 13.42.',
          bias: 'UP',
          tags: ['11_00', 'BANK_NIFTY', 'INDIA_VIX'],
        },
      ],
    },
    '14_00': {
      label: '2:00 PM Mid-Session',
      updatedAt: null,
      cards: [],
    },
    '16_00': {
      label: '4:00 PM Post-Close',
      updatedAt: null,
      cards: [],
    },
  },
  flashCards: [
    {
      id: 'flash_1045',
      triggeredAt: '2026-12-10T05:15:00.000Z',
      triggerSymbol: 'BANK_NIFTY',
      header: 'Bank Nifty breaks above 52,200 on volume',
      body: 'A 0.54% 5-minute surge in heavyweights lifted Bank Nifty closer to immediate R1 at 52,420.',
      bias: 'UP',
    },
  ],
};
