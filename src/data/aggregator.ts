import {
  AuthorHistorical,
  CommitChurn,
  emptyAuthor,
  emptyScope,
  MetricsSnapshot,
  ScopeMetrics,
} from "../models/metrics";
import { Contribution, UserContributions } from "./contracts";
import { monthKey, weekdayLabel } from "./dateUtils";

const CODE_PREFIXES = ["src/", "lib/", "app/", "packages/"];

function isCodePath(path: string): boolean {
  if (CODE_PREFIXES.some((p) => path.startsWith(p))) return true;
  return /\.(ts|tsx|js|jsx|py|cs|java|go|rs)$/.test(path);
}

function contributorKey(email: string, name?: string): string {
  return (email || name || "unknown").toLowerCase();
}

export function buildMetricsSnapshot(
  userData: UserContributions[],
  churnByCommit: Record<string, CommitChurn>,
  enrichmentComplete: boolean,
): MetricsSnapshot {
  const authors: Record<string, AuthorHistorical> = {};
  const scopes: Record<string, ScopeMetrics> = {
    all: emptyScope(),
    code: emptyScope(),
  };

  for (const { user, contributions } of userData) {
    const key = contributorKey(user.uniqueName, user.displayName);
    const author = authors[key] ?? emptyAuthor();
    author.names.add(user.displayName);

    for (const c of contributions) {
      author.commits++;
      const month = monthKey(c.date);
      author.monthly[month] = (author.monthly[month] ?? 0) + 1;
      const wd = weekdayLabel(c.date);
      author.weekday[wd] = (author.weekday[wd] ?? 0) + 1;

      if (!author.firstCommit || c.date < author.firstCommit) {
        author.firstCommit = c.date.slice(0, 10);
      }
      if (!author.lastCommit || c.date > author.lastCommit) {
        author.lastCommit = c.date.slice(0, 10);
      }

      if (c.commitId && churnByCommit[c.commitId]) {
        const churn = churnByCommit[c.commitId];
        author.linesAdded += churn.linesAdded;
        author.linesDeleted += churn.linesDeleted;
        author.fileTouches += churn.paths.length;

        for (const path of churn.paths) {
          const topDir = path.split("/").filter(Boolean)[0] ?? "(root)";
          author.byDirectory[topDir] ??= { added: 0, deleted: 0 };
          author.byDirectory[topDir].added += churn.linesAdded;
          author.byDirectory[topDir].deleted += churn.linesDeleted;

          const scopeNames = isCodePath(path) ? ["all", "code"] : ["all"];
          for (const scopeName of scopeNames) {
            const scope = scopes[scopeName];
            scope.historicalAdded[key] =
              (scope.historicalAdded[key] ?? 0) + churn.linesAdded;
            scope.historicalDeleted[key] =
              (scope.historicalDeleted[key] ?? 0) + churn.linesDeleted;
            scope.historicalTouches[key] =
              (scope.historicalTouches[key] ?? 0) + 1;
            scope.topDirectories[key] ??= {};
            scope.topDirectories[key][topDir] =
              (scope.topDirectories[key][topDir] ?? 0) + 1;
          }
        }
      }
    }

    authors[key] = author;
  }

  return {
    authors,
    scopes,
    generatedAt: new Date().toISOString(),
    enrichmentComplete,
  };
}

export function getMaxDailyCount(
  userData: UserContributions[],
  sharedScale: boolean,
): number {
  if (sharedScale) {
    let max = 0;
    for (const u of userData) {
      for (const count of Object.values(u.dailyCounts)) {
        max = Math.max(max, count);
      }
    }
    return max || 1;
  }
  return 0;
}

export function contributionsInRange(
  contributions: Contribution[],
  startDayKey?: string,
  endDayKey?: string,
): Contribution[] {
  if (!startDayKey || !endDayKey) return contributions;
  return contributions.filter(
    (c) => c.dayKey >= startDayKey && c.dayKey <= endDayKey,
  );
}
