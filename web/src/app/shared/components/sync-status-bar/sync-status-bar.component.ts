import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-sync-status-bar',
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="sync-bar">
      <div class="sync-meta">
        <span
          class="polling-pill"
          [class.polling-live]="isPollingActive()"
          [class.polling-paused]="!isPollingActive()"
        >
          <span class="pulse-dot" aria-hidden="true"></span>
          {{
            isPollingActive()
              ? 'Live 5m Polling (IST Market Hours)'
              : '5m Polling Paused'
          }}
        </span>

        <span class="last-synced">
          @if (lastSyncedAt(); as synced) {
            Last synced: {{ synced | date: 'mediumTime' }}
          } @else {
            Not synced yet
          }
        </span>

        @if (isMockMode()) {
          <span class="mock-pill">Mock Data</span>
        }
      </div>

      <button
        type="button"
        class="refresh-btn"
        [disabled]="isSyncing()"
        (click)="refreshClicked.emit()"
      >
        {{ isSyncing() ? 'Syncing…' : 'Refresh' }}
      </button>
    </div>
  `,
  styles: `
    .sync-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.75rem 1rem;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 0.75rem;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    }

    .sync-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.75rem;
      font-size: 0.85rem;
      color: #475569;
    }

    .polling-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.25rem 0.65rem;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 600;
    }

    .pulse-dot {
      width: 0.45rem;
      height: 0.45rem;
      border-radius: 9999px;
      background-color: currentColor;
    }

    .polling-live {
      color: #065f46;
      background-color: #ecfdf5;
      border: 1px solid #a7f3d0;
    }

    .polling-paused {
      color: #64748b;
      background-color: #f8fafc;
      border: 1px solid #e2e8f0;
    }

    .mock-pill {
      padding: 0.2rem 0.55rem;
      border-radius: 0.375rem;
      font-size: 0.72rem;
      font-weight: 600;
      color: #92400e;
      background-color: #fef3c7;
      border: 1px solid #fde68a;
    }

    .last-synced {
      font-variant-numeric: tabular-nums;
    }

    .refresh-btn {
      padding: 0.45rem 0.95rem;
      border-radius: 0.5rem;
      border: 1px solid #0f172a;
      background-color: #0f172a;
      color: #ffffff;
      font-size: 0.85rem;
      font-weight: 600;
      cursor: pointer;
      transition: background-color 0.15s ease, opacity 0.15s ease;
    }

    .refresh-btn:hover:not(:disabled) {
      background-color: #1e293b;
    }

    .refresh-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
  `,
})
export class SyncStatusBarComponent {
  readonly lastSyncedAt = input<Date | null>(null);
  readonly isPollingActive = input<boolean>(false);
  readonly isSyncing = input<boolean>(false);
  readonly isMockMode = input<boolean>(false);

  readonly refreshClicked = output<void>();
}
