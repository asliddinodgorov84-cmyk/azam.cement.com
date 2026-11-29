/** Yard loader / stevedore paid per ton or per piece handled. */
export interface Loader {
  id: string;
  name: string;
  ratePerTon: number;
  ratePerPcs: number;
}
