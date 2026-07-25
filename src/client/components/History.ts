import { readFromStorage, writeToStorage, HistoryEntry } from '../utils/storage';
import { formatCO2, formatDate, showToast } from '../utils/formatting';

export class History {
  private container: HTMLElement;
  private history: HistoryEntry[] = [];

  constructor(containerId: string) {
    this.container = document.getElementById(containerId) || document.body;
    this.loadHistory();
  }

  initialize(): void {
    this.attachEventListeners();
    this.render();

    // Listen for history updates from Calculator
    window.addEventListener('history-updated', (e: Event) => {
      const event = e as CustomEvent;
      this.history = event.detail;
      this.render();
    });
  }

  private loadHistory(): void {
    this.history = readFromStorage<HistoryEntry[]>('history', []);
  }

  private attachEventListeners(): void {
    // Event delegation for dynamic elements
    this.container.addEventListener('click', (e: Event) => {
      const target = e.target as HTMLElement;

      if (target.dataset.loadEntry) {
        this.loadEntry(target.dataset.loadEntry);
      } else if (target.dataset.removeEntry) {
        this.removeEntry(target.dataset.removeEntry);
      }
    });
  }

  private render(): void {
    if (this.history.length === 0) {
      this.container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📊</div>
          <h3>No saved entries yet</h3>
          <p>Click "Save today's entry" to start tracking your carbon footprint history.</p>
        </div>
      `;
      return;
    }

    this.container.innerHTML = this.history.map((entry) =>
      this.renderEntry(entry)
    ).join('');
  }

  private renderEntry(entry: HistoryEntry): string {
    return `
      <article class="card card-compact mb-4">
        <div class="flex-between">
          <div>
            <strong>${formatDate(entry.date)}</strong>
            <p class="text-muted text-sm">${formatCO2(entry.total)}</p>
          </div>
          <div class="flex gap-2">
            <button class="button button-secondary button-small" data-load-entry="${entry.id}">Load</button>
            <button class="button button-danger button-small" data-remove-entry="${entry.id}">Remove</button>
          </div>
        </div>
        <div class="text-xs text-muted mt-4">
          <div>Transport: ${formatCO2(entry.categories.transport)}</div>
          <div>Food: ${formatCO2(entry.categories.food)}</div>
          <div>Energy: ${formatCO2(entry.categories.energy)}</div>
          <div>Waste: ${formatCO2(entry.categories.waste)}</div>
        </div>
      </article>
    `;
  }

  private loadEntry(entryId: string): void {
    const entry = this.history.find((item) => item.id === entryId);
    if (!entry) return;

    const travelInput = document.querySelector<HTMLInputElement>('#travel');
    const mealsInput = document.querySelector<HTMLInputElement>('#meals');
    const energyInput = document.querySelector<HTMLInputElement>('#energy');
    const wasteInput = document.querySelector<HTMLInputElement>('#waste');
    const transportSelect = document.querySelector<HTMLSelectElement>('#transport-type');

    if (travelInput) travelInput.value = String(entry.inputs.travelKm);
    if (mealsInput) mealsInput.value = String(entry.inputs.meals);
    if (energyInput) energyInput.value = String(entry.inputs.energyHours);
    if (wasteInput) wasteInput.value = String(entry.inputs.wasteItems);

    if (transportSelect) {
      const option = Array.from(transportSelect.options).find(
        (opt) => opt.text === entry.inputs.transportMode
      );
      if (option) {
        transportSelect.value = option.value;
      }
    }

    // Trigger input event to update calculator
    travelInput?.dispatchEvent(new Event('input', { bubbles: true }));
    showToast(`Loaded entry from ${formatDate(entry.date)}.`, 'info');
  }

  private removeEntry(entryId: string): void {
    this.history = this.history.filter((item) => item.id !== entryId);
    writeToStorage('history', this.history);
    this.render();
    showToast('Entry removed.', 'success');
  }

  getHistory(): HistoryEntry[] {
    return this.history;
  }
}
