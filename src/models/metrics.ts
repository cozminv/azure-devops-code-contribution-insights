export interface AuthorHistorical {
  commits: number;
  mergeCommits: number;
  linesAdded: number;
  linesDeleted: number;
  fileTouches: number;
  monthly: Record<string, number>;
  weekday: Record<string, number>;
  names: Set<string>;
  firstCommit?: string;
  lastCommit?: string;
  byDirectory: Record<string, { added: number; deleted: number }>;
}

export interface ScopeMetrics {
  historicalAdded: Record<string, number>;
  historicalDeleted: Record<string, number>;
  historicalTouches: Record<string, number>;
  topDirectories: Record<string, Record<string, number>>;
}

export interface CommitChurn {
  commitId: string;
  linesAdded: number;
  linesDeleted: number;
  paths: string[];
}

export interface MetricsSnapshot {
  authors: Record<string, AuthorHistorical>;
  scopes: Record<string, ScopeMetrics>;
  generatedAt: string;
  enrichmentComplete: boolean;
}

export function emptyAuthor(): AuthorHistorical {
  return {
    commits: 0,
    mergeCommits: 0,
    linesAdded: 0,
    linesDeleted: 0,
    fileTouches: 0,
    monthly: {},
    weekday: {},
    names: new Set(),
    byDirectory: {},
  };
}

export function emptyScope(): ScopeMetrics {
  return {
    historicalAdded: {},
    historicalDeleted: {},
    historicalTouches: {},
    topDirectories: {},
  };
}
