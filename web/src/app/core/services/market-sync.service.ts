import { isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  Injectable,
  PLATFORM_ID,
  inject,
  signal,
} from '@angular/core';
import type { DailyFeedDoc } from '../models/daily-feed.model';
import type { MarketLevelsDoc } from '../models/market-levels.model';
import { FirestoreClientService } from './firestore-client.service';
import { StorageCacheService } from './storage-cache.service';

const POLL_INTERVAL_MS = 300_000; // 5 minutes
const RESUME_DEDUPE_COOLDOWN_MS = 30_000; // 30 seconds

/**
 * Returns true if the current instant is within Indian equity market hours
 * (09:15 AM - 03:30 PM IST, Monday through Friday).
 */
export function isIndianMarketHoursIst(now = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? '';
  if (weekday === 'Sat' || weekday === 'Sun') {
    return false;
  }

  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? -1);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? -1);
  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    return false;
  }

  const minutesSinceMidnight = hour * 60 + minute;
  const openMinutes = 9 * 60 + 15; // 09:15 IST
  const closeMinutes = 15 * 60 + 30; // 15:30 IST
  return (
    minutesSinceMidnight >= openMinutes && minutesSinceMidnight <= closeMinutes
  );
}

@Injectable({ providedIn: 'root' })
export class MarketSyncService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly firestoreClient = inject(FirestoreClientService);
  private readonly storageCache = inject(StorageCacheService);

  readonly dailyFeed = signal<DailyFeedDoc | null>(null);
  readonly marketLevels = signal<MarketLevelsDoc | null>(null);
  readonly isSyncing = signal(false);
  readonly isPollingActive = signal(false);
  readonly lastSyncedAt = signal<Date | null>(null);
  readonly errorMessage = signal<string | null>(null);

  private pollTimerId: ReturnType<typeof setInterval> | null = null;
  private lastMarketLevelsFetchMs = 0;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.stopPolling();
    });
  }

  /**
   * Hydrates signals from browser cache if available, checks `meta/versions`
   * (cardsVersion + activeDate only), fetches `dailyFeed/{activeDate}` only when
   * needed, and reads `marketLevels/current` directly.
   */
  async syncOnLoadOrRefresh(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.hydrateFromCacheIfEmpty();

    if (this.isSyncing()) {
      return;
    }

    this.isSyncing.set(true);
    this.errorMessage.set(null);

    try {
      const cachedState = this.storageCache.loadCachedState();
      const [remoteMeta, remoteLevels] = await Promise.all([
        this.firestoreClient.fetchMetaVersions(),
        this.firestoreClient.fetchMarketLevels(),
      ]);

      if (remoteLevels) {
        this.marketLevels.set(remoteLevels);
        this.storageCache.saveMarketLevelsCache(remoteLevels);
        this.lastMarketLevelsFetchMs = Date.now();
      }

      if (remoteMeta && remoteMeta.activeDate) {
        const needsFeedFetch =
          remoteMeta.activeDate !== cachedState.activeDate ||
          remoteMeta.cardsVersion > cachedState.cardsVersion ||
          !cachedState.dailyFeed ||
          cachedState.dailyFeed.date !== remoteMeta.activeDate;

        if (needsFeedFetch) {
          const remoteFeed = await this.firestoreClient.fetchDailyFeed(
            remoteMeta.activeDate
          );
          if (remoteFeed) {
            this.dailyFeed.set(remoteFeed);
            this.storageCache.saveDailyFeedCache(
              remoteMeta.activeDate,
              remoteMeta.cardsVersion,
              remoteFeed
            );
          }
        }
      }

      this.lastSyncedAt.set(new Date());
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to sync market data.';
      this.errorMessage.set(msg);
    } finally {
      this.isSyncing.set(false);
    }
  }

  /**
   * Evaluates tab visibility and IST market hours to start or pause 5-minute
   * polling for `marketLevels/current`.
   */
  evaluatePollingState(triggerImmediateOnResume = false): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const isVisible = document.visibilityState === 'visible';
    const inMarketHours = isIndianMarketHoursIst();

    if (!isVisible || !inMarketHours) {
      this.stopPolling();
      return;
    }

    if (!this.pollTimerId) {
      this.pollTimerId = setInterval(() => {
        void this.onPollingTick();
      }, POLL_INTERVAL_MS);
    }

    this.isPollingActive.set(true);

    if (triggerImmediateOnResume) {
      const elapsed = Date.now() - this.lastMarketLevelsFetchMs;
      if (elapsed >= RESUME_DEDUPE_COOLDOWN_MS) {
        void this.refreshMarketLevelsOnly();
      }
    }
  }

  stopPolling(): void {
    if (this.pollTimerId !== null) {
      clearInterval(this.pollTimerId);
      this.pollTimerId = null;
    }
    this.isPollingActive.set(false);
  }

  private async onPollingTick(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    if (document.visibilityState !== 'visible' || !isIndianMarketHoursIst()) {
      this.stopPolling();
      return;
    }

    await this.refreshMarketLevelsOnly();
  }

  private async refreshMarketLevelsOnly(): Promise<void> {
    if (this.isSyncing()) {
      return;
    }

    try {
      const remoteLevels = await this.firestoreClient.fetchMarketLevels();
      if (remoteLevels) {
        this.marketLevels.set(remoteLevels);
        this.storageCache.saveMarketLevelsCache(remoteLevels);
        this.lastMarketLevelsFetchMs = Date.now();
        this.lastSyncedAt.set(new Date());
      }
      this.errorMessage.set(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to refresh market levels.';
      this.errorMessage.set(msg);
    }
  }

  private hydrateFromCacheIfEmpty(): void {
    const cached = this.storageCache.loadCachedState();
    if (!this.dailyFeed() && cached.dailyFeed) {
      this.dailyFeed.set(cached.dailyFeed);
    }
    if (!this.marketLevels() && cached.marketLevels) {
      this.marketLevels.set(cached.marketLevels);
    }
  }
}
