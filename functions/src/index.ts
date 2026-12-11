import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { defineSecret } from 'firebase-functions/params';
import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { buildNewsBriefingContext } from './fetchers';
import { getIstDateIso, writeSessionCardsAndBumpVersion } from './firestoreStore';
import { generateBriefingCardsWithGemini } from './geminiFormatter';
import {
  BriefingCard,
  BriefingSlot,
} from './types';

initializeApp();
const db = getFirestore();
const geminiApiKey = defineSecret('GEMINI_API_KEY');
const FUNCTION_SECRETS = [geminiApiKey];

const VALID_SLOTS: BriefingSlot[] = [
  '07_30',
  '08_30',
  '11_00',
  '14_00',
  '16_00',
];

const NSE_HOLIDAYS_IST = new Set<string>([
  // 2026 NSE Trading Holidays (YYYY-MM-DD)
  '2026-01-15', // Municipal Corporation Election - Maharashtra
  '2026-01-26', // Republic Day
  '2026-03-03', // Holi
  '2026-03-26', // Shri Ram Navami
  '2026-03-31', // Shri Mahavir Jayanti
  '2026-04-03', // Good Friday
  '2026-04-14', // Dr. Baba Saheb Ambedkar Jayanti
  '2026-05-01', // Maharashtra Day
  '2026-05-28', // Bakri Id
  '2026-06-26', // Muharram
  '2026-09-14', // Ganesh Chaturthi
  '2026-10-02', // Mahatma Gandhi Jayanti
  '2026-10-20', // Dussehra
  '2026-11-10', // Diwali-Balipratipada
  '2026-11-24', // Prakash Gurpurb Sri Guru Nanak Dev
  '2026-12-25', // Christmas
]);

function isWeekdayIst(now = new Date()): boolean {
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
  }).format(now);
  return weekday !== 'Sat' && weekday !== 'Sun';
}

function isNseTradingDay(dateIso: string, now = new Date()): boolean {
  return isWeekdayIst(now) && !NSE_HOLIDAYS_IST.has(dateIso);
}

async function runBriefingSlot(slot: BriefingSlot): Promise<void> {
  const now = new Date();
  const dateIso = getIstDateIso(now);

  if (!isNseTradingDay(dateIso, now)) {
    console.info('runBriefingSlot skipped: non-trading day in IST', {
      slot,
      dateIso,
    });
    return;
  }

  console.info('runBriefingSlot started (news-only)', { slot, dateIso });
  const ctx = await buildNewsBriefingContext(dateIso, slot);
  const generated = await generateBriefingCardsWithGemini(ctx);

  const cards: BriefingCard[] = generated.map((item, idx) => ({
    id: `${slot}_${idx + 1}`,
    header: item.header,
    body: item.body,
    bias: item.bias,
    tags: item.tags && item.tags.length > 0 ? item.tags : [`Slot-${slot}`],
  }));

  await writeSessionCardsAndBumpVersion(db, dateIso, slot, cards);
  console.info('runBriefingSlot completed (news-only)', {
    slot,
    dateIso,
    cardsCount: cards.length,
    headlinesCount: ctx.headlines.length,
  });
}

// 5 Scheduled Briefings (Asia/Kolkata)
export const briefing0730 = onSchedule(
  {
    schedule: '30 7 * * 1-5',
    timeZone: 'Asia/Kolkata',
    secrets: FUNCTION_SECRETS,
  },
  async () => {
    await runBriefingSlot('07_30');
  }
);

export const briefing0830 = onSchedule(
  {
    schedule: '30 8 * * 1-5',
    timeZone: 'Asia/Kolkata',
    secrets: FUNCTION_SECRETS,
  },
  async () => {
    await runBriefingSlot('08_30');
  }
);

export const briefing1100 = onSchedule(
  {
    schedule: '0 11 * * 1-5',
    timeZone: 'Asia/Kolkata',
    secrets: FUNCTION_SECRETS,
  },
  async () => {
    await runBriefingSlot('11_00');
  }
);

export const briefing1400 = onSchedule(
  {
    schedule: '0 14 * * 1-5',
    timeZone: 'Asia/Kolkata',
    secrets: FUNCTION_SECRETS,
  },
  async () => {
    await runBriefingSlot('14_00');
  }
);

export const briefing1600 = onSchedule(
  {
    schedule: '0 16 * * 1-5',
    timeZone: 'Asia/Kolkata',
    secrets: FUNCTION_SECRETS,
  },
  async () => {
    await runBriefingSlot('16_00');
  }
);

// Manual HTTP test endpoint for dev verification (remove or protect before prod)
export const testRunPipeline = onRequest(
  { secrets: FUNCTION_SECRETS },
  async (req, res) => {
    const slotParam = String(req.query.slot || '07_30') as BriefingSlot;

    try {
      const slot = VALID_SLOTS.includes(slotParam) ? slotParam : '07_30';
      await runBriefingSlot(slot);
      res.status(200).json({ ok: true, mode: 'briefing', slot });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
);