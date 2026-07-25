export type TransportFactors = { walk: number; transit: number; ev: number; car: number };

export interface EmissionFactors {
  transport: TransportFactors;
  foodPerMeatOrDairyMeal: number;
  energyPerHour: number;
  wastePerItem: number;
  dailyReference: number;
}

export interface Inputs {
  travelKm: number;
  transportFactor: number; // numeric factor used (e.g., 0.04)
  transportMode?: string;
  meals: number;
  energyHours: number;
  wasteItems: number;
}

export interface Categories {
  transport: number;
  food: number;
  energy: number;
  waste: number;
}

export interface Estimate {
  date: string;
  inputs: Inputs;
  categories: Categories;
  total: number;
  largestCategory: keyof Categories;
}

export function calculateFootprintFromInputs(inputs: Inputs, factors: EmissionFactors): Estimate {
  const categories: Categories = {
    transport: inputs.travelKm * inputs.transportFactor,
    food: inputs.meals * factors.foodPerMeatOrDairyMeal,
    energy: inputs.energyHours * factors.energyPerHour,
    waste: inputs.wasteItems * factors.wastePerItem
  };

  const total = Object.values(categories).reduce((s, v) => s + v, 0);
  const largest = (Object.keys(categories) as (keyof Categories)[]).sort((a, b) => categories[b] - categories[a])[0];

  return {
    date: new Date().toISOString().slice(0, 10),
    inputs,
    categories,
    total,
    largestCategory: largest
  };
}
