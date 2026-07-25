// Formatting and DOM utilities

export function formatCO2(value: number): string {
  return `${value.toFixed(1)} kg CO₂e`;
}

export function formatPercentage(value: number): string {
  return `${Math.round(value)}%`;
}

export function formatDate(dateString: string): string {
  const date = new Date(dateString + 'T00:00:00');
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function titleCase(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}


export function truncate(str: string, length: number = 100): string {
  return str.length > length ? str.slice(0, length) + '...' : str;
}

export function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options?: {
    className?: string;
    id?: string;
    text?: string;
    html?: string;
    attrs?: Record<string, string>;
  }
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);

  if (options?.className) {
    element.className = options.className;
  }
  if (options?.id) {
    element.id = options.id;
  }
  if (options?.text) {
    element.textContent = options.text;
  }
  if (options?.html) {
    element.innerHTML = options.html;
  }
  if (options?.attrs) {
    Object.entries(options.attrs).forEach(([key, value]) => {
      element.setAttribute(key, value);
    });
  }

  return element;
}

export function showToast(
  message: string,
  type: 'success' | 'error' | 'warning' | 'info' = 'success'
): void {
  const toast = createElement('div', {
    className: `toast toast-${type}`,
    text: message,
  });

  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.add('visible');
  });

  setTimeout(() => {
    toast.classList.remove('visible');
    toast.addEventListener(
      'transitionend',
      () => toast.remove(),
      { once: true }
    );
  }, 2400);
}

export function getTheme(): 'light' | 'dark' {
  const stored = localStorage.getItem('carbonwise-theme-v1');
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }

  // Use system preference
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function setTheme(theme: 'light' | 'dark'): void {
  localStorage.setItem('carbonwise-theme-v1', theme);

  if (theme === 'dark') {
    document.documentElement.style.colorScheme = 'dark';
  } else {
    document.documentElement.style.colorScheme = 'light';
  }
}

export function toggleTheme(): 'light' | 'dark' {
  const current = getTheme();
  const next = current === 'light' ? 'dark' : 'light';
  setTheme(next);
  return next;
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): T {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  return ((...args: unknown[]) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  }) as T;
}

export function throttle<T extends (...args: unknown[]) => unknown>(
  func: T,
  limit: number
): T {
  let inThrottle: boolean;

  return ((...args: unknown[]) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  }) as T;
}
