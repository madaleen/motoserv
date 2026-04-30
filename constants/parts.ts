export type PartConfig = {
  name: string;
  intervalKm: number;
  icon: string;
};

// Default intervals (km) — service can override per vehicle
export const DEFAULT_PARTS: PartConfig[] = [
  { name: 'Ulei motor + filtru',   intervalKm: 6000,  icon: '🛢️' },
  { name: 'Filtru aer',            intervalKm: 12000, icon: '🌀' },
  { name: 'Bujii',                 intervalKm: 18000, icon: '⚡' },
  { name: 'Lichid frână',          intervalKm: 15000, icon: '🔴' },
  { name: 'Lanț transmisie',       intervalKm: 20000, icon: '⛓️' },
  { name: 'Anvelope',              intervalKm: 15000, icon: '⭕' },
  { name: 'Filtru combustibil',    intervalKm: 24000, icon: '⛽' },
  { name: 'Lichid răcire',         intervalKm: 30000, icon: '🌡️' },
];

export type PartStatus = 'urgent' | 'warning' | 'soon' | 'ok';

export function getPartStatus(remaining: number, intervalKm: number): PartStatus {
  if (remaining <= 0) return 'urgent';
  const ratio = remaining / intervalKm;
  if (ratio <= 0.10) return 'urgent';
  if (ratio <= 0.20) return 'warning';
  if (ratio <= 0.35) return 'soon';
  return 'ok';
}

export function estimateWeeks(remainingKm: number, avgMonthlyKm = 390): number {
  return Math.round(remainingKm / (avgMonthlyKm / 4.3));
}
