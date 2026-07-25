import {
  calculateFootprint,
  loadEmissionFactors,
  EmissionFactors,
  FootprintEstimate,
} from '../utils/calculations';
import { showToast } from '../utils/formatting';
import { readFromStorage, writeToStorage } from '../utils/storage';


export class Calculator {
  private factors: EmissionFactors | null = null;
  private currentEstimate: FootprintEstimate | null = null;

  // DOM elements
  private travelInput: HTMLInputElement | null = null;
  private transportSelect: HTMLSelectElement | null = null;
  private mealsInput: HTMLInputElement | null = null;
  private energyInput: HTMLInputElement | null = null;
  private wasteInput: HTMLInputElement | null = null;

  // Output elements
  private totalScoreEl: HTMLElement | null = null;
  private transportScoreEl: HTMLElement | null = null;
  private foodScoreEl: HTMLElement | null = null;
  private energyScoreEl: HTMLElement | null = null;
  private wasteScoreEl: HTMLElement | null = null;
  private comparisonEl: HTMLElement | null = null;
  private scoreRingEl: HTMLElement | null = null;

  // Value display output elements
  private travelOutputEl: HTMLElement | null = null;
  private mealsOutputEl: HTMLElement | null = null;
  private energyOutputEl: HTMLElement | null = null;
  private wasteOutputEl: HTMLElement | null = null;

  constructor(_containerId: string) {
    // containerId is available if needed for future scoping
  }

  async initialize(): Promise<void> {
    // Load factors from API
    this.factors = await loadEmissionFactors();

    // Cache DOM references
    this.cacheElements();

    // Set up event listeners
    this.attachEventListeners();

    // Initial calculation
    this.updateCalculator();
  }

  private cacheElements(): void {
    this.travelInput = document.querySelector('#travel');
    this.transportSelect = document.querySelector('#transport-type');
    this.mealsInput = document.querySelector('#meals');
    this.energyInput = document.querySelector('#energy');
    this.wasteInput = document.querySelector('#waste');

    this.totalScoreEl = document.querySelector('#total-score');
    this.transportScoreEl = document.querySelector('#transport-score');
    this.foodScoreEl = document.querySelector('#food-score');
    this.energyScoreEl = document.querySelector('#energy-score');
    this.wasteScoreEl = document.querySelector('#waste-score');
    this.comparisonEl = document.querySelector('#comparison-title');
    this.scoreRingEl = document.querySelector('#score-ring');

    this.travelOutputEl = document.querySelector('#travel-output');
    this.mealsOutputEl = document.querySelector('#meals-output');
    this.energyOutputEl = document.querySelector('#energy-output');
    this.wasteOutputEl = document.querySelector('#waste-output');
  }

  private attachEventListeners(): void {
    const updateBound = () => this.updateCalculator();

    this.travelInput?.addEventListener('input', updateBound);
    this.transportSelect?.addEventListener('change', updateBound);
    this.mealsInput?.addEventListener('input', updateBound);
    this.energyInput?.addEventListener('input', updateBound);
    this.wasteInput?.addEventListener('input', updateBound);

    document.getElementById('save-day')?.addEventListener('click', () => this.saveToday());
  }

  private updateCalculator(): void {
    if (!this.factors) return;

    const inputs = this.getInputs();
    this.currentEstimate = calculateFootprint(inputs, this.factors);

    this.updateDisplay();
  }

  private getInputs() {
    const transportMode =
      this.transportSelect?.options[this.transportSelect.selectedIndex]?.text || 'car';

    return {
      travelKm: Number(this.travelInput?.value || 0),
      transportFactor: Number(this.transportSelect?.value || 0),
      transportMode,
      meals: Number(this.mealsInput?.value || 0),
      energyHours: Number(this.energyInput?.value || 0),
      wasteItems: Number(this.wasteInput?.value || 0),
    };
  }

  private updateDisplay(): void {
    if (!this.currentEstimate) return;

    const { categories, total, percentAboveReference, largestCategory, inputs } = this.currentEstimate;
    const reference = this.factors?.dailyReference || 8;
    const isBelow = total <= reference;

    if (this.totalScoreEl) this.totalScoreEl.textContent = total.toFixed(1);
    if (this.transportScoreEl) this.transportScoreEl.textContent = `${categories.transport.toFixed(1)} kg`;
    if (this.foodScoreEl) this.foodScoreEl.textContent = `${categories.food.toFixed(1)} kg`;
    if (this.energyScoreEl) this.energyScoreEl.textContent = `${categories.energy.toFixed(1)} kg`;
    if (this.wasteScoreEl) this.wasteScoreEl.textContent = `${categories.waste.toFixed(1)} kg`;

    if (this.comparisonEl) {
      this.comparisonEl.textContent = isBelow
        ? `You are ${percentAboveReference}% under the daily reference`
        : `You are ${percentAboveReference}% over the daily reference`;
    }

    // Update score ring
    if (this.scoreRingEl) {
      const percentage = Math.min((total / 12) * 100, 100);
      this.scoreRingEl.style.background = `conic-gradient(var(--color-primary-light) 0 ${percentage}%, rgba(255,255,255,.1) 0)`;
    }

    // Update hero visual elements
    const heroTotalEl = document.getElementById('hero-total');
    if (heroTotalEl) {
      heroTotalEl.textContent = total.toFixed(1);
    }

    const heroLargestEl = document.getElementById('hero-largest-detail');
    if (heroLargestEl) {
      heroLargestEl.textContent = largestCategory.charAt(0).toUpperCase() + largestCategory.slice(1);
    }

    // Update slider label values
    if (this.travelOutputEl) {
      this.travelOutputEl.textContent = `${inputs.travelKm} km`;
    }
    if (this.mealsOutputEl) {
      this.mealsOutputEl.textContent = `${inputs.meals} ${inputs.meals === 1 ? 'meal' : 'meals'}`;
    }
    if (this.energyOutputEl) {
      this.energyOutputEl.textContent = `${inputs.energyHours} ${inputs.energyHours === 1 ? 'hour' : 'hours'}`;
    }
    if (this.wasteOutputEl) {
      this.wasteOutputEl.textContent = `${inputs.wasteItems} ${inputs.wasteItems === 1 ? 'item' : 'items'}`;
    }
  }

  private saveToday(): void {
    if (!this.currentEstimate) return;

    const history = readFromStorage<any[]>('history', []);
    const entry = {
      id: crypto.randomUUID?.() || `${Date.now()}`,
      date: this.currentEstimate.date,
      total: this.currentEstimate.total,
      categories: this.currentEstimate.categories,
      inputs: this.currentEstimate.inputs,
      largestCategory: this.currentEstimate.largestCategory,
    };

    // Remove duplicate date entry and add new one
    const updated = [entry, ...history.filter((item) => item.date !== entry.date)].slice(0, 30);
    writeToStorage('history', updated);

    showToast('Entry saved to history.', 'success');

    // Dispatch custom event so other components can update
    window.dispatchEvent(new CustomEvent('history-updated', { detail: updated }));
  }

  getCurrentEstimate(): FootprintEstimate | null {
    return this.currentEstimate;
  }

  getFactors(): EmissionFactors | null {
    return this.factors;
  }
}
