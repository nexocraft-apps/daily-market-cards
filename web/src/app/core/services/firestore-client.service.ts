import { Injectable } from '@angular/core';
import { type FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  type Firestore,
  Timestamp,
  doc,
  getDoc,
  getFirestore,
} from 'firebase/firestore';
import { environment } from '../../../environments/environment';
import {
  MOCK_DAILY_FEED,
  MOCK_MARKET_LEVELS,
  MOCK_META_VERSIONS,
} from '../mocks/market-fixtures';
import type { DailyFeedDoc, FlashCard } from '../models/daily-feed.model';
import type { MarketLevelsDoc } from '../models/market-levels.model';
import type { MetaVersionsDoc } from '../models/meta-versions.model';

function normalizeTimestampValue(
  value: unknown
): string | number | Date | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return value;
  }
  return null;
}

@Injectable({ providedIn: 'root' })
export class FirestoreClientService {
  private db: Firestore | null = null;

  private getFirestoreInstance(): Firestore {
    if (!this.db) {
      const app: FirebaseApp =
        getApps().length > 0
          ? getApp()
          : initializeApp(environment.firebaseConfig);
      this.db = getFirestore(app);
    }
    return this.db;
  }

  async fetchMetaVersions(): Promise<MetaVersionsDoc | null> {
    if (environment.useMockData) {
      return structuredClone(MOCK_META_VERSIONS);
    }

    const snap = await getDoc(
      doc(this.getFirestoreInstance(), 'meta', 'versions')
    );
    if (!snap.exists()) return null;

    const raw = snap.data() as Record<string, unknown>;
    return {
      activeDate: String(raw['activeDate'] ?? ''),
      cardsVersion: Number(raw['cardsVersion'] ?? 0),
      updatedAt: normalizeTimestampValue(raw['updatedAt']),
    };
  }

  async fetchDailyFeed(date: string): Promise<DailyFeedDoc | null> {
    if (environment.useMockData) {
      return structuredClone(MOCK_DAILY_FEED);
    }

    const snap = await getDoc(
      doc(this.getFirestoreInstance(), 'dailyFeed', date)
    );
    if (!snap.exists()) return null;

    const raw = snap.data() as DailyFeedDoc;
    const flashCards: FlashCard[] = Array.isArray(raw.flashCards)
      ? raw.flashCards.map((card) => ({
          ...card,
          triggeredAt: normalizeTimestampValue(card.triggeredAt) ?? '',
        }))
      : [];

    const sessions = { ...raw.sessions };
    for (const key of Object.keys(sessions) as Array<keyof typeof sessions>) {
      const slot = sessions[key];
      if (slot) {
        sessions[key] = {
          ...slot,
          updatedAt: normalizeTimestampValue(slot.updatedAt),
        };
      }
    }

    return {
      date: raw.date,
      cardsVersion: Number(raw.cardsVersion ?? 0),
      sessions,
      flashCards,
    };
  }

  async fetchMarketLevels(): Promise<MarketLevelsDoc | null> {
    if (environment.useMockData) {
      return structuredClone(MOCK_MARKET_LEVELS);
    }

    const snap = await getDoc(
      doc(this.getFirestoreInstance(), 'marketLevels', 'current')
    );
    if (!snap.exists()) return null;

    const raw = snap.data() as MarketLevelsDoc;
    return {
      ...raw,
      updatedAt: normalizeTimestampValue(raw.updatedAt),
    };
  }
}
