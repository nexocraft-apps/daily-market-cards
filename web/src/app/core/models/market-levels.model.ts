export interface IndexLevels {
  pivot: number;
  immediateR1: number;
  immediateS1: number;
  r2: number;
  s2: number;
  longTermSupport: number;
  longTermResistance: number;
}

export interface IndexSnapshot {
  lastPrice: number;
  prev5mPrice: number;
  changePts: number;
  changePct: number;
  levels?: IndexLevels;
}

export interface MarketLevelsDoc {
  date: string; // YYYY-MM-DD
  updatedAt: string | number | Date | null;
  nifty50: IndexSnapshot & { levels: IndexLevels };
  bankNifty: IndexSnapshot & { levels: IndexLevels };
  indiaVix: IndexSnapshot;
}
