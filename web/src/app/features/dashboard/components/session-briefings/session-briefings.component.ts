import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import type {
  DailyFeedDoc,
  SessionSlotData,
} from '../../../../core/models/daily-feed.model';
import {
  BRIEFING_SLOT_ORDER,
  type BriefingSlot,
} from '../../../../core/models/market-bias.model';
import { BiasBadgeComponent } from '../../../../shared/components/bias-badge/bias-badge.component';

const DEFAULT_SLOT_LABELS: Record<BriefingSlot, string> = {
  '07_30': '7:30 AM Pre-Market',
  '11_00': '11:00 AM Morning',
  '14_00': '2:00 PM Mid-Session',
  '16_00': '4:00 PM Post-Close',
};

interface OrderedSessionView {
  slot: BriefingSlot;
  data: SessionSlotData;
}

@Component({
  selector: 'app-session-briefings',
  standalone: true,
  imports: [DatePipe, BiasBadgeComponent],
  templateUrl: './session-briefings.component.html',
  styleUrl: './session-briefings.component.scss',
})
export class SessionBriefingsComponent {
  readonly dailyFeed = input<DailyFeedDoc | null>(null);

  protected readonly orderedSessions = computed<OrderedSessionView[]>(() => {
    const feed = this.dailyFeed();
    return BRIEFING_SLOT_ORDER.map((slot) => {
      const slotData = feed?.sessions?.[slot];
      return {
        slot,
        data: slotData ?? {
          label: DEFAULT_SLOT_LABELS[slot],
          updatedAt: null,
          cards: [],
        },
      };
    });
  });
}
