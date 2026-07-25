// Storage utilities
export interface StorageData {
  actions: string[];
  history: HistoryEntry[];
  goal: GoalData;
  theme: 'light' | 'dark';
}

export interface HistoryEntry {
  id: string;
  date: string;
  total: number;
  categories: Record<string, number>;
  inputs: {
    travelKm: number;
    transportFactor: number;
    transportMode: string;
    meals: number;
    energyHours: number;
    wasteItems: number;
  };
  largestCategory: string;
}

export interface GoalData {
  target: number;
  month: string;
}

const STORAGE_KEYS = {
  actions: 'carbonwise-actions-v2',
  history: 'carbonwise-history-v2',
  goal: 'carbonwise-monthly-goal-v2',
  theme: 'carbonwise-theme-v1',
};

export function readFromStorage<T>(key: keyof typeof STORAGE_KEYS, fallback: T): T {
  try {
    const value = localStorage.getItem(STORAGE_KEYS[key]);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export function writeToStorage<T>(key: keyof typeof STORAGE_KEYS, value: T): void {
  try {
    localStorage.setItem(STORAGE_KEYS[key], JSON.stringify(value));
  } catch {
    console.warn(`Failed to write to storage: ${key}`);
  }
}

export function clearStorage(key: keyof typeof STORAGE_KEYS): void {
  try {
    localStorage.removeItem(STORAGE_KEYS[key]);
  } catch {
    console.warn(`Failed to clear storage: ${key}`);
  }
}

export function clearAllStorage(): void {
  Object.keys(STORAGE_KEYS).forEach((key) => {
    clearStorage(key as keyof typeof STORAGE_KEYS);
  });
}
