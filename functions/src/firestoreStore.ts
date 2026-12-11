import { FieldValue, Firestore } from 'firebase-admin/firestore';
import {
  BriefingCard,
  BriefingSlot,
  DailyFeedDoc,
  MetaVersionsDoc,
} from './types';

export const SLOT_LABELS: Record<BriefingSlot, string> = {
  '07_30': '7:30 AM Pre-Market',
  '08_30': "8:30 AM Since Yesterday's Close",
  '11_00': '11:00 AM Morning',
  '14_00': '2:00 PM Mid-Session',
  '16_00': '4:00 PM Post-Close',
};

export function getIstDateIso(now = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now); // YYYY-MM-DD
}

export async function ensureMetaVersions(
  db: Firestore,
  dateIso: string
): Promise<MetaVersionsDoc> {
  const ref = db.doc('meta/versions');
  const snap = await ref.get();

  if (!snap.exists) {
    const initial: MetaVersionsDoc = {
      activeDate: dateIso,
      cardsVersion: 0,
      updatedAt: FieldValue.serverTimestamp(),
    };
    await ref.set(initial);
    return initial;
  }

  return snap.data() as MetaVersionsDoc;
}

export async function ensureDailyFeedDoc(
  db: Firestore,
  dateIso: string
): Promise<DailyFeedDoc> {
  const ref = db.doc(`dailyFeed/${dateIso}`);
  const snap = await ref.get();

  if (!snap.exists) {
    const initial: DailyFeedDoc = {
      date: dateIso,
      cardsVersion: 0,
      sessions: {
        '07_30': { label: SLOT_LABELS['07_30'], updatedAt: null, cards: [] },
        '08_30': { label: SLOT_LABELS['08_30'], updatedAt: null, cards: [] },
        '11_00': { label: SLOT_LABELS['11_00'], updatedAt: null, cards: [] },
        '14_00': { label: SLOT_LABELS['14_00'], updatedAt: null, cards: [] },
        '16_00': { label: SLOT_LABELS['16_00'], updatedAt: null, cards: [] },
      },
    };
    await ref.set(initial);
    return initial;
  }

  return snap.data() as DailyFeedDoc;
}

export async function writeSessionCardsAndBumpVersion(
  db: Firestore,
  dateIso: string,
  slot: BriefingSlot,
  cards: BriefingCard[]
): Promise<number> {
  await ensureDailyFeedDoc(db, dateIso);
  const metaRef = db.doc('meta/versions');
  const feedRef = db.doc(`dailyFeed/${dateIso}`);

  return db.runTransaction(async (tx) => {
    const metaSnap = await tx.get(metaRef);
    const currentCardsVer = metaSnap.exists
      ? Number((metaSnap.data() as MetaVersionsDoc).cardsVersion || 0)
      : 0;
    const nextCardsVer = currentCardsVer + 1;

    tx.set(
      feedRef,
      {
        date: dateIso,
        cardsVersion: nextCardsVer,
        sessions: {
          [slot]: {
            label: SLOT_LABELS[slot],
            updatedAt: FieldValue.serverTimestamp(),
            cards,
          },
        },
      },
      { merge: true }
    );

    tx.set(
      metaRef,
      {
        activeDate: dateIso,
        cardsVersion: nextCardsVer,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return nextCardsVer;
  });
}