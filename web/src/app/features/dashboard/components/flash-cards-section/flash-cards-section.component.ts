import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import type { FlashCard } from '../../../../core/models/daily-feed.model';
import { BiasBadgeComponent } from '../../../../shared/components/bias-badge/bias-badge.component';

@Component({
  selector: 'app-flash-cards-section',
  standalone: true,
  imports: [DatePipe, BiasBadgeComponent],
  templateUrl: './flash-cards-section.component.html',
  styleUrl: './flash-cards-section.component.scss',
})
export class FlashCardsSectionComponent {
  readonly flashCards = input<FlashCard[]>([]);

  protected formatSymbol(symbol: FlashCard['triggerSymbol']): string {
    return symbol.replace('_', ' ');
  }
}
