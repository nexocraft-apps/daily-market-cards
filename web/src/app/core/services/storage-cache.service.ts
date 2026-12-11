import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import type { DailyFeedDoc } from '../models/daily-feed.model';
import type { MarketLevelsDoc } from '../models/market-levels.model';

const STORAGE_KEYS = {
  activeDate: 'dmc.localActiveDate',
  cardsVersion: 'dmc.localCardsVersion',
  dailyFeed: 'dmc.cachedDailyFeed',
  marketLevels: 'dmc.cachedMarketLevels',
} as const;

export interface CachedMarketState {
  activeDate: string | null;
  cardsVersion: number;
  dailyFeed: DailyFeedDoc | null;
  marketLevels: MarketLevelsDoc | null;
}

@Injectable({ providedIn: 'root' })
export class StorageCacheService {
  private readonly platformId = inject(PLATFORM_ID);

  private get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  getActiveDate(): string | null {
    return this.getRawItem(STORAGE_KEYS.activeDate);
  }

  getCardsVersion(): number {
    const raw = this.getRawItem(STORAGE_KEYS.cardsVersion);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }

  getDailyFeed(): DailyFeedDoc | null {
    return this.getJsonItem<DailyFeedDoc>(STORAGE_KEYS.dailyFeed);
  }

  getMarketLevels(): MarketLevelsDoc | null {
    return this.getJsonItem<MarketLevelsDoc>(STORAGE_KEYS.marketLevels);
  }

  loadCachedState(): CachedMarketState {
    return {
      activeDate: this.getActiveDate(),
      cardsVersion: this.getCardsVersion(),
      dailyFeed: this.getDailyFeed(),
      marketLevels: this.getMarketLevels(),
    };
  }

  saveDailyFeedCache(
    activeDate: string,
    cardsVersion: number,
    feed: DailyFeedDoc
  ): void {
    this.setRawItem(STORAGE_KEYS.activeDate, activeDate);
    this.setRawItem(STORAGE_KEYS.cardsVersion, String(cardsVersion));
    this.setJsonItem(STORAGE_KEYS.dailyFeed, feed);
  }

  saveMarketLevelsCache(levels: MarketLevelsDoc): void {
    this.setJsonItem(STORAGE_KEYS.marketLevels, levels);
  }

  private getRawItem(key: string): string | null {
    if (!this.isBrowser) return null;
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private setRawItem(key: string, value: string): void {
    if (!this.isBrowser) return;
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota / private-browsing errors
    }
  }

  private getJsonItem<T>(key: string): T | null {
    const raw = this.getRawItem(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  private setJsonItem(key: string, value: unknown): void {
    try {
      this.setRawItem(key, JSON.stringify(value));
    } catch {
      // Ignore serialization errors
    }
  }
}
