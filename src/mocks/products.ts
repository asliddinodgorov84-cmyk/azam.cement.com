import type { Product } from '../types/product';

/** Realistic Tajikistan / Central Asia bagged cement catalog. */
export const mockProducts: Product[] = [
  {
    id: 'prod-m500-50',
    name: 'Portland Cement M500 (50 kg)',
    piecesPerTon: 20,
    stockTons: 420,
    stockPcs: 8400,
    pricePerTon: 780,
    pricePerPcs: 39,
  },
  {
    id: 'prod-m400-50',
    name: 'Portland Cement M400 (50 kg)',
    piecesPerTon: 20,
    stockTons: 310.5,
    stockPcs: 6210,
    pricePerTon: 720,
    pricePerPcs: 36,
  },
  {
    id: 'prod-slag-40',
    name: 'Slag Cement (40 kg)',
    piecesPerTon: 25,
    stockTons: 95,
    stockPcs: 2375,
    pricePerTon: 640,
    pricePerPcs: 26,
  },
  {
    id: 'prod-white-25',
    name: 'White Cement (25 kg)',
    piecesPerTon: 40,
    stockTons: 48,
    stockPcs: 1920,
    pricePerTon: 1450,
    pricePerPcs: 37,
  },
];
