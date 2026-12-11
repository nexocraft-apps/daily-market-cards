import { Component, computed, input } from '@angular/core';
import type { MarketBias } from '../../../core/models/market-bias.model';

@Component({
  selector: 'app-bias-badge',
  standalone: true,
  template: `
    <span class="bias-badge" [class]="badgeClass()">
      <span class="bias-dot" aria-hidden="true"></span>
      {{ bias() }}
    </span>
  `,
  styles: `
    .bias-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.2rem 0.6rem;
      border-radius: 9999px;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      line-height: 1.2;
      white-space: nowrap;
    }

    .bias-dot {
      width: 0.42rem;
      height: 0.42rem;
      border-radius: 9999px;
      background-color: currentColor;
    }

    .bias-up {
      color: #065f46;
      background-color: #d1fae5;
      border: 1px solid #a7f3d0;
    }

    .bias-neutral {
      color: #475569;
      background-color: #f1f5f9;
      border: 1px solid #cbd5e1;
    }

    .bias-down {
      color: #991b1b;
      background-color: #fee2e2;
      border: 1px solid #fecaca;
    }
  `,
})
export class BiasBadgeComponent {
  readonly bias = input.required<MarketBias>();

  protected readonly badgeClass = computed(() => {
    switch (this.bias()) {
      case 'UP':
        return 'bias-up';
      case 'DOWN':
        return 'bias-down';
      default:
        return 'bias-neutral';
    }
  });
}
