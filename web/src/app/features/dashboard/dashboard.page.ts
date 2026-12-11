import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  PLATFORM_ID,
  afterNextRender,
  inject,
} from '@angular/core';
import { environment } from '../../../environments/environment';
import { MarketSyncService } from '../../core/services/market-sync.service';
import { SyncStatusBarComponent } from '../../shared/components/sync-status-bar/sync-status-bar.component';
import { FlashCardsSectionComponent } from './components/flash-cards-section/flash-cards-section.component';
import { MarketLevelsStripComponent } from './components/market-levels-strip/market-levels-strip.component';
import { SessionBriefingsComponent } from './components/session-briefings/session-briefings.component';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    SyncStatusBarComponent,
    MarketLevelsStripComponent,
    FlashCardsSectionComponent,
    SessionBriefingsComponent,
  ],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage {
  protected readonly sync = inject(MarketSyncService);
  protected readonly isMockMode = environment.useMockData;

  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      void this.sync.syncOnLoadOrRefresh();
      this.sync.evaluatePollingState(false);

      if (!isPlatformBrowser(this.platformId)) {
        return;
      }

      const onVisibilityChange = () => {
        this.sync.evaluatePollingState(document.visibilityState === 'visible');
      };

      const onWindowFocus = () => {
        this.sync.evaluatePollingState(true);
      };

      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('focus', onWindowFocus);

      this.destroyRef.onDestroy(() => {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('focus', onWindowFocus);
      });
    });
  }

  protected onRefresh(): void {
    void this.sync.syncOnLoadOrRefresh();
  }
}
