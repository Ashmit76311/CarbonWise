import { readFromStorage, writeToStorage } from '../utils/storage';
import { showToast } from '../utils/formatting';

export interface Action {
  id: string;
  category: 'transport' | 'food' | 'energy' | 'waste';
  title: string;
  description: string;
  impact: number;
}

const ACTION_DATA: Action[] = [
  {
    id: 'transit',
    category: 'transport',
    title: 'Choose shared transport',
    description: 'Use a bus, train, or carpool for one regular trip.',
    impact: 2.4,
  },
  {
    id: 'cool',
    category: 'energy',
    title: 'Adjust your thermostat',
    description: 'Use natural airflow or adjust cooling by one degree.',
    impact: 1.7,
  },
  {
    id: 'plant',
    category: 'food',
    title: 'Eat one plant-based meal',
    description: 'Swap one meat-based meal for a vegetable-rich option.',
    impact: 1.5,
  },
  {
    id: 'walk',
    category: 'transport',
    title: 'Walk one short journey',
    description: 'Replace a short car trip with walking or cycling.',
    impact: 1.2,
  },
  {
    id: 'repair',
    category: 'waste',
    title: 'Repair before replacing',
    description: 'Fix, reuse, or donate one item instead of discarding it.',
    impact: 0.8,
  },
  {
    id: 'local',
    category: 'food',
    title: 'Choose local produce',
    description: 'Select seasonal food grown closer to your community.',
    impact: 0.6,
  },
  {
    id: 'sort',
    category: 'waste',
    title: 'Sort your waste',
    description: 'Separate recyclables and compostable food scraps.',
    impact: 0.5,
  },
  {
    id: 'switch',
    category: 'energy',
    title: 'Switch off standby power',
    description: 'Unplug unused devices and switch off power strips.',
    impact: 0.4,
  },
  {
    id: 'bottle',
    category: 'waste',
    title: 'Carry a reusable bottle',
    description: 'Avoid disposable drink containers throughout the day.',
    impact: 0.3,
  },
];

export class Actions {
  private container: HTMLElement;
  private completed: Set<string> = new Set();

  constructor(containerId: string) {
    this.container = document.getElementById(containerId) || document.body;
    this.loadCompleted();
  }

  initialize(): void {
    this.attachEventListeners();
    this.render();
  }

  private loadCompleted(): void {
    const stored = readFromStorage<string[]>('actions', []);
    this.completed = new Set(stored);
  }

  private attachEventListeners(): void {
    this.container.addEventListener('click', (e: Event) => {
      const target = e.target as HTMLElement;

      if (target.dataset.actionId) {
        this.toggleAction(target.dataset.actionId);
      } else if (target.dataset.filter) {
        this.filterByCategory(target.dataset.filter);
        this.updateFilterButtons(target);
      }
    });
  }

  private render(filter: string = 'all'): void {
    const actions = ACTION_DATA.filter(
      (action) => filter === 'all' || action.category === filter
    );

    this.container.innerHTML = `
      <div class="action-filters" role="group" aria-label="Filter actions">
        <button class="${filter === 'all' ? 'active' : ''}" data-filter="all">All actions</button>
        <button class="${filter === 'transport' ? 'active' : ''}" data-filter="transport">Transport</button>
        <button class="${filter === 'food' ? 'active' : ''}" data-filter="food">Food</button>
        <button class="${filter === 'energy' ? 'active' : ''}" data-filter="energy">Energy</button>
        <button class="${filter === 'waste' ? 'active' : ''}" data-filter="waste">Waste</button>
      </div>
      <div class="actions-grid mt-6">
        ${actions.map((action) => this.renderAction(action)).join('')}
      </div>
    `;

    this.updateProgress();
  }

  private renderAction(action: Action): string {
    const isCompleted = this.completed.has(action.id);
    return `
      <article class="action-card ${isCompleted ? 'completed' : ''}">
        <div class="action-top mb-4">
          <span class="action-category">${action.category}</span>
          <span class="action-impact">Save ${action.impact.toFixed(1)} kg CO2e</span>
        </div>
        <h3 class="text-lg mb-2">${action.title}</h3>
        <p class="text-sm mb-4">${action.description}</p>
        <button 
          class="complete-button" 
          data-action-id="${action.id}"
          type="button"
        >
          ${isCompleted ? '✓ Completed' : 'Mark as complete'}
        </button>
      </article>
    `;
  }

  private toggleAction(actionId: string): void {
    if (this.completed.has(actionId)) {
      this.completed.delete(actionId);
    } else {
      this.completed.add(actionId);
    }

    writeToStorage('actions', Array.from(this.completed));
    this.render();
    showToast('Action updated!', 'success');
  }

  private filterByCategory(category: string): void {
    this.render(category);
  }

  private updateFilterButtons(target: HTMLElement): void {
    // Handle filter button styling
    const buttons = this.container.querySelectorAll('[data-filter]');
    buttons.forEach((btn) => {
      btn.classList.remove('active');
    });
    target.classList.add('active');
  }

  private updateProgress(): void {
    const totalActions = ACTION_DATA.length;
    const completed = this.completed.size;
    const percent = Math.round((completed / totalActions) * 100);
    const annualSavings = Array.from(this.completed).reduce((sum, id) => {
      const action = ACTION_DATA.find((a) => a.id === id);
      return sum + (action?.impact || 0);
    }, 0) * 52;

    const progressEl = document.querySelector('#progress-fill');
    const countEl = document.querySelector('#completed-count');
    const percentEl = document.querySelector('#progress-percent');
    const savingsEl = document.querySelector('#saved-impact');

    if (progressEl) (progressEl as HTMLElement).style.width = `${percent}%`;
    if (countEl) countEl.textContent = String(completed);
    if (percentEl) percentEl.textContent = String(percent);
    if (savingsEl) savingsEl.textContent = String(annualSavings);
  }
}
