// Calculation utilities for emission factors

export interface EmissionFactors {
  transport: {
    walk: number;
    transit: number;
    ev: number;
    car: number;
  };
  foodPerMeatOrDairyMeal: number;
  energyPerHour: number;
  wastePerItem: number;
  dailyReference: number;
}

export interface FootprintEstimate {
  date: string;
  inputs: {
    travelKm: number;
    transportFactor: number;
    transportMode: string;
    meals: number;
    energyHours: number;
    wasteItems: number;
  };
  categories: {
    transport: number;
    food: number;
    energy: number;
    waste: number;
  };
  total: number;
  largestCategory: string;
  percentAboveReference: number;
}

// Default emission factors (used as fallback)
export const DEFAULT_FACTORS: EmissionFactors = {
  transport: {
    walk: 0,
    transit: 0.04,
    ev: 0.12,
    car: 0.21,
  },
  foodPerMeatOrDairyMeal: 0.9,
  energyPerHour: 0.2,
  wastePerItem: 0.13,
  dailyReference: 8,
};

export async function loadEmissionFactors(
  region: string = '',
  apiUrl: string = '/api/factors'
): Promise<EmissionFactors> {
  try {
    const url = region
      ? `${apiUrl}?region=${encodeURIComponent(region)}`
      : apiUrl;
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('Network response not ok');
    const data = await response.json();
    return data.factors || DEFAULT_FACTORS;
  } catch (err) {
    console.warn('Failed to load emission factors, using defaults:', err);
    return DEFAULT_FACTORS;
  }
}

export function calculateFootprint(
  inputs: {
    travelKm: number;
    transportFactor: number;
    transportMode: string;
    meals: number;
    energyHours: number;
    wasteItems: number;
  },
  factors: EmissionFactors
): FootprintEstimate {
  const categories = {
    transport: inputs.travelKm * inputs.transportFactor,
    food: inputs.meals * factors.foodPerMeatOrDairyMeal,
    energy: inputs.energyHours * factors.energyPerHour,
    waste: inputs.wasteItems * factors.wastePerItem,
  };

  const total = Object.values(categories).reduce((sum, val) => sum + val, 0);
  const largestEntry = Object.entries(categories).sort((a, b) => b[1] - a[1])[0];
  const largestCategory = largestEntry?.[0] || 'transport';

  const reference = factors.dailyReference;
  const percentAboveReference = Math.round(
    Math.abs((total - reference) / reference) * 100
  );

  return {
    date: new Date().toISOString().slice(0, 10),
    inputs,
    categories,
    total: Number(total.toFixed(2)),
    largestCategory,
    percentAboveReference,
  };
}

export function formatNumber(value: number, decimals: number = 2): string {
  return value.toFixed(decimals);
}

export function formatDate(dateString: string): string {
  const date = new Date(dateString + 'T00:00:00');
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function calculateMonthlySavings(
  completedActionImpacts: number[],
): number {
  const weeklyTotal = completedActionImpacts.reduce((sum, impact) => sum + impact, 0);
  return Math.round(weeklyTotal * 52);
}

export function getTrendData(
  history: Array<{ date: string; total: number }>
): { dates: string[]; totals: number[] } {
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  return {
    dates: sorted.map((entry) => formatDate(entry.date)),
    totals: sorted.map((entry) => entry.total),
  };
}
