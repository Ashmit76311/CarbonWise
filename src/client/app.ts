import { Calculator } from './components/Calculator';
import { History } from './components/History';
import { Actions } from './components/Actions';
import { apiGetMe, apiLogin, apiRegister, clearToken, getUser, isLoggedIn, setUser } from './utils/api';
import { setTheme, getTheme, toggleTheme, showToast } from './utils/formatting';
import './styles/design-system.css';
import './styles/main.css';
import './styles/components.css';

class CarbonWiseApp {
  private calculator: Calculator | null = null;
  private history: History | null = null;
  private actions: Actions | null = null;
  private authControls: HTMLElement | null = null;
  private authModal: HTMLElement | null = null;
  private authForm: HTMLFormElement | null = null;
  private authMessage: HTMLElement | null = null;
  private authEmailInput: HTMLInputElement | null = null;
  private authPasswordInput: HTMLInputElement | null = null;
  private authMode: 'login' | 'register' = 'login';

  async init(): Promise<void> {
    console.log('Initializing CarbonWise App...');

    // Initialize theme
    this.initializeTheme();

    // Initialize authentication UI
    await this.initializeAuth();

    // Initialize components
    this.calculator = new Calculator('root');
    await this.calculator.initialize();

    this.history = new History('history-list');
    this.history.initialize();

    this.actions = new Actions('actions-grid');
    this.actions.initialize();

    // Attach global listeners
    this.attachGlobalListeners();

    // Set initial goal value from storage
    const monthlyGoalEl = document.getElementById('monthly-goal') as HTMLInputElement | null;
    if (monthlyGoalEl) {
      monthlyGoalEl.value = localStorage.getItem('carbonwise-monthly-goal-v2') || '180';
    }

    // Initial analytics update
    this.updateAnalytics();

    // Listen for history updates to re-calculate analytics
    window.addEventListener('history-updated', () => {
      this.updateAnalytics();
    });

    console.log('CarbonWise App ready!');
  }

  private initializeTheme(): void {
    const theme = getTheme();
    setTheme(theme);

    // Listen for theme toggle button
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', () => {
        const newTheme = toggleTheme();
        console.log('Theme changed to:', newTheme);
      });
    }
  }

  private attachGlobalListeners(): void {
    // Export JSON button
    document.getElementById('export-json')?.addEventListener('click', () => {
      this.exportJSON();
    });

    // Export CSV button
    document.getElementById('export-csv')?.addEventListener('click', () => {
      this.exportCSV();
    });

    // Reset data button
    document.getElementById('reset-data')?.addEventListener('click', () => {
      if (confirm('Are you sure? This will delete all your data.')) {
        this.resetAllData();
      }
    });

    // Demo data button
    document.getElementById('seed-demo-data')?.addEventListener('click', () => {
      this.seedDemoData();
    });

    // Monthly goal input listener
    document.getElementById('monthly-goal')?.addEventListener('input', () => {
      this.updateAnalytics();
    });

    // Export PDF button
    document.getElementById('export-pdf')?.addEventListener('click', () => {
      this.exportPDF();
    });

    window.addEventListener('auth-changed', () => {
      this.renderAuthControls();
      this.setSaveStatus('Signed out. Entries remain local until you log in.');
    });
  }

  private async initializeAuth(): Promise<void> {
    this.authControls = document.getElementById('auth-controls');
    this.authModal = document.getElementById('auth-modal');
    this.authForm = document.getElementById('auth-form') as HTMLFormElement | null;
    this.authMessage = document.getElementById('auth-form-message');
    this.authEmailInput = document.getElementById('auth-email') as HTMLInputElement | null;
    this.authPasswordInput = document.getElementById('auth-password') as HTMLInputElement | null;

    this.attachAuthListeners();
    this.renderAuthControls();

    if (isLoggedIn()) {
      await this.refreshAuthState();
    }
  }

  private attachAuthListeners(): void {
    document.body.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      const openTrigger = target.closest('[data-auth-open]') as HTMLElement | null;
      const closeTrigger = target.closest('[data-auth-modal-close]') as HTMLElement | null;
      const logoutTrigger = target.closest('[data-auth-logout]') as HTMLElement | null;
      const tabTrigger = target.closest('[data-auth-tab]') as HTMLElement | null;

      if (openTrigger) {
        this.toggleAuthModal(true, openTrigger.dataset.authOpen as 'login' | 'register');
        return;
      }
      if (closeTrigger) {
        this.toggleAuthModal(false);
        return;
      }
      if (logoutTrigger) {
        this.logout();
        return;
      }
      if (tabTrigger) {
        this.setAuthMode(tabTrigger.dataset.authTab as 'login' | 'register');
        return;
      }
    });

    this.authForm?.addEventListener('submit', async (event) => {
      event.preventDefault();
      await this.submitAuthForm();
    });
  }

  private renderAuthControls(): void {
    if (!this.authControls) return;

    const user = getUser();

    if (user) {
      this.authControls.innerHTML = `
        <span class="auth-user">Signed in as <strong>${user.email}</strong></span>
        <button class="button secondary compact" type="button" data-auth-logout="true">Logout</button>
      `;
      this.setSaveStatus('Signed in. Your entries can sync once backend sync is enabled.');
    } else {
      this.authControls.innerHTML = `
        <button class="button secondary compact" type="button" data-auth-open="login">Login</button>
      `;
      this.setSaveStatus('Not signed in. Saving still works locally.');
    }
  }

  private setAuthMode(mode: 'login' | 'register'): void {
    this.authMode = mode;

    const title = document.getElementById('auth-title');
    const submitButton = document.getElementById('auth-submit-button') as HTMLButtonElement | null;
    const tabs = document.querySelectorAll('.auth-tab');

    tabs.forEach((tab) => {
      if (tab instanceof HTMLElement) {
        const isActive = tab.dataset.authTab === mode;
        tab.classList.toggle('active', isActive);
        tab.setAttribute('aria-selected', String(isActive));
      }
    });

    if (title) {
      title.textContent = mode === 'login' ? 'Sign in to CarbonWise' : 'Create a CarbonWise account';
    }
    if (submitButton) {
      submitButton.textContent = mode === 'login' ? 'Log in' : 'Register';
    }

    if (this.authMessage) {
      this.authMessage.textContent = '';
    }
    this.authEmailInput?.focus();
  }

  private toggleAuthModal(open: boolean, mode: 'login' | 'register' = 'login'): void {
    if (!this.authModal) return;

    this.authMode = mode;
    this.authModal.classList.toggle('open', open);
    this.authModal.setAttribute('aria-hidden', String(!open));
    this.setAuthMode(mode);

    if (open) {
      this.authEmailInput?.focus();
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      this.authForm?.reset();
    }
  }

  private async submitAuthForm(): Promise<void> {
    if (!this.authEmailInput || !this.authPasswordInput) return;

    const email = this.authEmailInput.value.trim();
    const password = this.authPasswordInput.value.trim();

    if (!email || !password) {
      if (this.authMessage) {
        this.authMessage.textContent = 'Please enter both email and password.';
      }
      return;
    }

    try {
      const action = this.authMode === 'login' ? apiLogin : apiRegister;
      const data = await action(email, password);
      setUser(data.user);
      this.toggleAuthModal(false);
      this.renderAuthControls();
      showToast(`Welcome, ${data.user.email}!`);
    } catch (err) {
      if (this.authMessage) {
        this.authMessage.textContent = err instanceof Error ? err.message : 'Authentication failed.';
      }
    }
  }

  private async refreshAuthState(): Promise<void> {
    try {
      const me = await apiGetMe();
      setUser({ id: me.id, email: me.email });
    } catch {
      clearToken();
    } finally {
      this.renderAuthControls();
    }
  }

  private logout(): void {
    clearToken();
    this.renderAuthControls();
    showToast('Logged out successfully.');
  }

  private setSaveStatus(message: string): void {
    const saveStatus = document.getElementById('save-status');
    if (saveStatus) saveStatus.textContent = message;
  }

  private showToast(message: string): void {
    showToast(message, 'success');
  }

  private exportJSON(): void {
    const data = {
      exportDate: new Date().toISOString(),
      history: this.history?.getHistory() || [],
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    this.downloadFile(blob, 'carbonwise-data.json');
  }

  private exportCSV(): void {
    const history = this.history?.getHistory() || [];

    let csv = 'Date,Total (kg COâ‚‚e),Transport,Food,Energy,Waste\n';
    history.forEach((entry) => {
      csv += `${entry.date},${entry.total},${entry.categories.transport},${entry.categories.food},${entry.categories.energy},${entry.categories.waste}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    this.downloadFile(blob, 'carbonwise-data.csv');
  }

  private exportPDF(): void {
    const history = this.history?.getHistory() || [];
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to export PDF.');
      return;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>CarbonWise | Carbon Footprint Report</title>
        <style>
          body {
            font-family: 'DM Sans', Arial, sans-serif;
            color: #16362d;
            background: #ffffff;
            margin: 40px;
            line-height: 1.6;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #188c61;
            padding-bottom: 20px;
            margin-bottom: 30px;
          }
          .title {
            font-size: 24px;
            font-weight: 800;
          }
          .date {
            font-size: 14px;
            color: #6d7e78;
          }
          .summary-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 20px;
            margin-bottom: 40px;
          }
          .summary-card {
            border: 1px solid #dfe8e1;
            border-radius: 12px;
            padding: 16px;
            background: #f4f6ef;
          }
          .summary-card span {
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 0.1em;
            color: #6d7e78;
            font-weight: 800;
          }
          .summary-card strong {
            display: block;
            font-size: 24px;
            margin-top: 5px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 30px;
          }
          th, td {
            text-align: left;
            padding: 12px;
            border-bottom: 1px solid #dfe8e1;
          }
          th {
            background-color: #e0f3e9;
            color: #16362d;
            font-weight: bold;
          }
          tr:nth-child(even) {
            background-color: #fbfcf9;
          }
          .footer {
            margin-top: 50px;
            font-size: 12px;
            color: #6d7e78;
            text-align: center;
            border-top: 1px solid #dfe8e1;
            padding-top: 20px;
          }
          @media print {
            body { margin: 20px; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">CarbonWise Report</div>
            <div class="date">Generated on ${new Date().toLocaleDateString()}</div>
          </div>
          <div>
            <strong>UN SDG 13: Climate Action</strong>
          </div>
        </div>

        <div class="summary-grid">
          <div class="summary-card">
            <span>Saved Entries</span>
            <strong>${history.length}</strong>
          </div>
          <div class="summary-card">
            <span>30-Day Average</span>
            <strong>${document.getElementById('avg-score')?.textContent || '0.0'} kg</strong>
          </div>
          <div class="summary-card">
            <span>Best Record</span>
            <strong>${document.getElementById('best-day')?.textContent || '0.0'} kg</strong>
          </div>
          <div class="summary-card">
            <span>Action Savings</span>
            <strong>${document.getElementById('saved-impact')?.textContent || '0'} kg/yr</strong>
          </div>
        </div>

        <h3>Carbon Footprint History</h3>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Total COâ‚‚e (kg)</th>
              <th>Transport</th>
              <th>Food</th>
              <th>Energy</th>
              <th>Waste</th>
            </tr>
          </thead>
          <tbody>
            ${history.map(entry => `
              <tr>
                <td>${entry.date}</td>
                <td><strong>${entry.total.toFixed(2)}</strong></td>
                <td>${entry.categories.transport.toFixed(2)} kg</td>
                <td>${entry.categories.food.toFixed(2)} kg</td>
                <td>${entry.categories.energy.toFixed(2)} kg</td>
                <td>${entry.categories.waste.toFixed(2)} kg</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="footer">
          <p>This report was generated locally using CarbonWise. Data remains private to your device.</p>
        </div>

        <script>
          window.onload = function() {
            window.print();
            window.onafterprint = function() {
              window.close();
            };
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  }

  private downloadFile(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  private resetAllData(): void {
    localStorage.clear();
    location.reload();
  }

  private seedDemoData(): void {
    const demoHistory = [
      {
        id: `demo-${Date.now()}`,
        date: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 10),
        total: 7.5,
        categories: {
          transport: 3.5,
          food: 2.0,
          energy: 1.5,
          waste: 0.5,
        },
        inputs: {
          travelKm: 15,
          transportFactor: 0.21,
          transportMode: 'car',
          meals: 2,
          energyHours: 8,
          wasteItems: 4,
        },
        largestCategory: 'transport',
      },
      {
        id: `demo-${Date.now() - 1}`,
        date: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 10),
        total: 6.8,
        categories: {
          transport: 2.8,
          food: 2.2,
          energy: 1.4,
          waste: 0.4,
        },
        inputs: {
          travelKm: 12,
          transportFactor: 0.21,
          transportMode: 'car',
          meals: 2,
          energyHours: 7,
          wasteItems: 3,
        },
        largestCategory: 'transport',
      },
      {
        id: `demo-${Date.now() - 2}`,
        date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 10),
        total: 8.2,
        categories: {
          transport: 4.0,
          food: 2.5,
          energy: 1.3,
          waste: 0.4,
        },
        inputs: {
          travelKm: 18,
          transportFactor: 0.21,
          transportMode: 'car',
          meals: 3,
          energyHours: 6,
          wasteItems: 3,
        },
        largestCategory: 'transport',
      },
    ];

    localStorage.setItem(
      'carbonwise-history-v2',
      JSON.stringify(demoHistory)
    );

    window.dispatchEvent(
      new CustomEvent('history-updated', { detail: demoHistory })
    );
  }

  private updateAnalytics(): void {
    const historyList = this.history?.getHistory() || [];
    const totals = historyList.map((entry) => entry.total);
    const average = totals.length ? totals.reduce((sum, value) => sum + value, 0) / totals.length : 0;
    const best = totals.length ? Math.min(...totals) : 0;

    const monthlyGoalEl = document.getElementById('monthly-goal') as HTMLInputElement | null;
    const monthlyGoal = Number(monthlyGoalEl?.value || 180);
    const projectedMonthly = average * 30;
    const goalPercent = monthlyGoal ? Math.min((projectedMonthly / monthlyGoal) * 100, 100) : 0;

    const avgScoreEl = document.getElementById('avg-score');
    if (avgScoreEl) avgScoreEl.textContent = average.toFixed(1);

    const entryCountEl = document.getElementById('entry-count');
    if (entryCountEl) entryCountEl.textContent = String(historyList.length);

    const bestDayEl = document.getElementById('best-day');
    if (bestDayEl) bestDayEl.textContent = best.toFixed(1);

    const goalTextEl = document.getElementById('goal-text');
    if (goalTextEl) {
      goalTextEl.textContent = historyList.length
        ? `Projected month: ${projectedMonthly.toFixed(0)} kg CO2e of your ${monthlyGoal} kg goal.`
        : 'Save an entry to compare progress against your goal.';
    }

    const goalFillEl = document.getElementById('goal-fill');
    if (goalFillEl) goalFillEl.style.width = `${goalPercent}%`;

    localStorage.setItem('carbonwise-monthly-goal-v2', String(monthlyGoal));
    this.renderTrendChart(historyList);
  }

  private renderTrendChart(data: any[]): void {
    const chart = document.getElementById('trend-chart') as SVGElement | null;
    if (!chart) return;

    const reversedData = [...data].reverse();
    const width = 640;
    const height = 250;
    const padding = 34;
    chart.innerHTML = '';

    chart.insertAdjacentHTML(
      'beforeend',
      `<line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" class="chart-axis" />
       <line x1="${padding}" y1="${padding}" x2="${padding}" y2="${height - padding}" class="chart-axis" />`
    );

    if (!reversedData.length) {
      chart.insertAdjacentHTML(
        'beforeend',
        `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" class="chart-empty">Save today's entry or load demo trend data.</text>`
      );
      return;
    }

    const max = Math.max(10, ...reversedData.map((entry) => entry.total));
    const points = reversedData.map((entry, index) => {
      const x = padding + (index / Math.max(reversedData.length - 1, 1)) * (width - padding * 2);
      const y = height - padding - (entry.total / max) * (height - padding * 2);
      return { x, y, entry };
    });

    const line = points.map((point) => `${point.x},${point.y}`).join(' ');
    chart.insertAdjacentHTML(
      'beforeend',
      `<polyline points="${line}" class="chart-line" />`
    );
    points.forEach((point) => {
      chart.insertAdjacentHTML(
        'beforeend',
        `<circle cx="${point.x}" cy="${point.y}" r="5" class="chart-point">
          <title>${point.entry.date}: ${point.entry.total} kg CO2e</title>
         </circle>`
      );
    });
  }
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new CarbonWiseApp().init();
  });
} else {
  new CarbonWiseApp().init();
}
