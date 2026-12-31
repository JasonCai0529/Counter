/** Centralized query keys (docs/05). Prefix invalidation keeps reads truthful. */
export const queryKeys = {
  all: ['counter-app'] as const,
  dashboard: (today: string) => ['counter-app', 'dashboard', today] as const,
  dashboardAll: ['counter-app', 'dashboard'] as const,
  /** Under the Dashboard, so whatever refreshes its tiles refreshes this too. */
  recentActivity: ['counter-app', 'dashboard', 'activity'] as const,
  counter: (id: string, today: string) => ['counter-app', 'counter', id, today] as const,
  counterAll: (id: string) => ['counter-app', 'counter', id] as const,
  history: (id: string, today: string) => ['counter-app', 'history', id, today] as const,
  historyAll: (id: string) => ['counter-app', 'history', id] as const,
  entries: (id: string, windowKey: string) => ['counter-app', 'entries', id, windowKey] as const,
  entriesAll: (id: string) => ['counter-app', 'entries', id] as const,
  statistics: (id: string, today: string) => ['counter-app', 'statistics', id, today] as const,
  statisticsAll: (id: string) => ['counter-app', 'statistics', id] as const,
  past: ['counter-app', 'past'] as const,
  tasks: (date: string) => ['counter-app', 'tasks', date] as const,
  tasksAll: ['counter-app', 'tasks'] as const,
  upcomingTasks: (today: string) => ['counter-app', 'tasks', 'upcoming', today] as const,
  taskHistory: (before: string) => ['counter-app', 'task-history', before] as const,
  taskHistoryAll: ['counter-app', 'task-history'] as const,
};
