export interface TimeScope {
  mode: "all-time" | "custom";
  startDate?: string;
  endDate?: string;
}

export interface IdentityRef {
  id: string;
  displayName: string;
  uniqueName: string;
  imageUrl?: string;
}

export interface RepoRef {
  id: string;
  name: string;
  projectId?: string;
}

export interface EnabledProviders {
  Commit: boolean;
  CreatePullRequest: boolean;
  ClosePullRequest: boolean;
  ReviewPullRequest: boolean;
  CreateWorkItem: boolean;
  CloseWorkItem: boolean;
  ResolveWorkItem: boolean;
  Changeset: boolean;
}

export interface ContributionFilter {
  identities: IdentityRef[];
  repositories: RepoRef[];
  allProjects: boolean;
  sharedScale: boolean;
  enabledProviders: EnabledProviders;
  timeScope: TimeScope;
}

export type ContributionKind =
  | "commit"
  | "pr-create"
  | "pr-close"
  | "pr-review"
  | "wi-create"
  | "wi-resolve"
  | "wi-close"
  | "changeset";

export interface Contribution {
  id: string;
  kind: ContributionKind;
  date: string;
  dayKey: string;
  title: string;
  subtitle?: string;
  url?: string;
  repoId?: string;
  repoName?: string;
  commitId?: string;
  linesAdded?: number;
  linesDeleted?: number;
}

export interface UserContributions {
  user: IdentityRef;
  contributions: Contribution[];
  dailyCounts: Record<string, number>;
}

export interface CollectionProgress {
  status: "idle" | "running" | "complete" | "error";
  commitsFetched: number;
  message?: string;
}

export interface SelectedRange {
  startDayKey: string;
  endDayKey: string;
}

export const DEFAULT_ENABLED_PROVIDERS: EnabledProviders = {
  Commit: true,
  CreatePullRequest: true,
  ClosePullRequest: true,
  ReviewPullRequest: true,
  CreateWorkItem: true,
  CloseWorkItem: true,
  ResolveWorkItem: true,
  Changeset: false,
};

export function defaultFilter(user: IdentityRef): ContributionFilter {
  return {
    identities: [user],
    repositories: [],
    allProjects: false,
    sharedScale: false,
    enabledProviders: { ...DEFAULT_ENABLED_PROVIDERS },
    timeScope: { mode: "all-time" },
  };
}

export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseDayKey(key: string): Date {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}
