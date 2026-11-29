/** Cement product catalog entry with dual-unit stock and pricing. */
export interface Product {
  id: string;
  name: string;
  /** Whole bags (or bricks) that make one metric ton. */
  piecesPerTon: number;
  stockTons: number;
  stockPcs: number;
  pricePerTon: number;
  pricePerPcs: number;
}
