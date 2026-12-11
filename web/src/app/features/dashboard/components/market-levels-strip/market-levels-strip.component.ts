import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import type {
  IndexSnapshot,
  MarketLevelsDoc,
} from '../../../../core/models/market-levels.model';

interface IndexStripCard {
  key: 'nifty50' | 'bankNifty' | 'indiaVix';
  label: string;
  snapshot: IndexSnapshot;
}

@Component({
  selector: 'app-market-levels-strip',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './market-levels-strip.component.html',
  styleUrl: './market-levels-strip.component.scss',
})
export class MarketLevelsStripComponent {
  readonly levels = input<MarketLevelsDoc | null>(null);

  protected readonly cards = computed<IndexStripCard[]>(() => {
    const doc = this.levels();
    if (!doc) return [];
    return [
      { key: 'nifty50', label: 'NIFTY 50', snapshot: doc.nifty50 },
      { key: 'bankNifty', label: 'BANK NIFTY', snapshot: doc.bankNifty },
      { key: 'indiaVix', label: 'INDIA VIX', snapshot: doc.indiaVix },
    ];
  });
}
