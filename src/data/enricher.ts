import { AdoClient } from "../services/AdoClient";
import { cacheService } from "../services/CacheService";
import { CommitChurn } from "../models/metrics";
import { Contribution } from "./contracts";

export type EnrichmentStatus =
  | "idle"
  | "running"
  | "paused"
  | "complete"
  | "error";

export interface EnrichmentJob {
  status: EnrichmentStatus;
  totalCommits: number;
  enrichedCount: number;
  skippedCount: number;
  failedCount: number;
  currentCommitId?: string;
  startedAt?: string;
  estimatedSecondsRemaining?: number;
  lastError?: string;
}

const SESSION_KEY = "contribution-insights-enrichment";

interface SessionState {
  pendingIds: string[];
  enrichedCount: number;
}

export class ChurnEnricher {
  private job: EnrichmentJob = {
    status: "idle",
    totalCommits: 0,
    enrichedCount: 0,
    skippedCount: 0,
    failedCount: 0,
  };
  private paused = false;
  private cancelled = false;
  private listeners = new Set<(job: EnrichmentJob) => void>();
  private durations: number[] = [];

  onUpdate(listener: (job: EnrichmentJob) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getJob(): EnrichmentJob {
    return { ...this.job };
  }

  private emit(): void {
    for (const l of this.listeners) l({ ...this.job });
  }

  pause(): void {
    this.paused = true;
    this.job.status = "paused";
    this.emit();
  }

  resume(): void {
    this.paused = false;
    if (this.job.status === "paused") {
      this.job.status = "running";
      this.emit();
    }
  }

  cancel(): void {
    this.cancelled = true;
    this.job.status = "idle";
    this.emit();
  }

  async enrich(
    client: AdoClient,
    project: string,
    repoId: string,
    commits: Contribution[],
    filterFingerprint: string,
  ): Promise<Record<string, CommitChurn>> {
    this.cancelled = false;
    this.paused = false;
    this.durations = [];

    const commitItems = commits.filter((c) => c.kind === "commit" && c.commitId);
    const session = loadSession();
    const pending =
      session?.pendingIds?.length && session.pendingIds.length > 0
        ? session.pendingIds
        : commitItems.map((c) => c.commitId!);

    this.job = {
      status: "running",
      totalCommits: pending.length,
      enrichedCount: session?.enrichedCount ?? 0,
      skippedCount: 0,
      failedCount: 0,
      startedAt: new Date().toISOString(),
    };
    this.emit();

    const churnByCommit: Record<string, CommitChurn> = {};

    for (const commitId of pending) {
      if (this.cancelled) break;
      while (this.paused) {
        await sleep(200);
      }

      this.job.currentCommitId = commitId;
      this.emit();

      const cacheKey = `churn/${commitId}`;
      const cached = await cacheService.get<CommitChurn>(
        cacheKey,
        filterFingerprint,
      );
      if (cached?.payload) {
        churnByCommit[commitId] = cached.payload;
        this.job.enrichedCount++;
        this.job.skippedCount++;
        this.emit();
        continue;
      }

      const started = performance.now();
      try {
        const churn = await this.fetchCommitChurn(
          client,
          project,
          repoId,
          commitId,
        );
        churnByCommit[commitId] = churn;
        await cacheService.set(cacheKey, churn, filterFingerprint);
        this.job.enrichedCount++;
      } catch (error) {
        this.job.failedCount++;
        this.job.lastError = String(error);
      }

      this.durations.push(performance.now() - started);
      if (this.durations.length >= 10) {
        const avg =
          this.durations.slice(-10).reduce((a, b) => a + b, 0) / 10;
        const remaining =
          (pending.length - this.job.enrichedCount) * (avg / 1000);
        this.job.estimatedSecondsRemaining = Math.round(remaining);
      }

      saveSession({
        pendingIds: pending.slice(this.job.enrichedCount),
        enrichedCount: this.job.enrichedCount,
      });
      this.emit();
    }

    this.job.status = this.cancelled ? "idle" : "complete";
    this.job.currentCommitId = undefined;
    clearSession();
    this.emit();
    return churnByCommit;
  }

  private async fetchCommitChurn(
    client: AdoClient,
    project: string,
    repoId: string,
    commitId: string,
  ): Promise<CommitChurn> {
    const changes = await client.fetchJson<{
      changes?: { item?: { path?: string }; changeType?: string }[];
    }>(
      `${project}/_apis/git/repositories/${repoId}/commits/${commitId}/changes?api-version=7.1`,
      { priority: "low" },
    );

    const paths = (changes.changes ?? [])
      .filter((c) => c.item?.path && !c.item.path.endsWith("/"))
      .map((c) => c.item!.path!);

    let linesAdded = 0;
    let linesDeleted = 0;

    try {
      const diff = await client.fetchJson<{
        data?: {
          "ms.vss-code-web.file-diff-data-provider"?: {
            lines?: { changeType?: number }[];
          };
        };
      }>(
        `_apis/Contribution/HierarchyQuery/project/${encodeURIComponent(project)}?api-version=7.1-preview.1`,
        {
          method: "POST",
          priority: "low",
          body: {
            contributionIds: ["ms.vss-code-web.file-diff-data-provider"],
            dataProviderContext: {
              properties: {
                repositoryId: repoId,
                diffParameters: {
                  modifiedPath: paths[0] ?? "/",
                  modifiedVersion: `GC${commitId}`,
                  originalVersion: `GC${commitId}^`,
                  partialDiff: true,
                  includeCharDiffs: true,
                },
              },
            },
          },
        },
      );

      const lines =
        diff.data?.["ms.vss-code-web.file-diff-data-provider"]?.lines ?? [];
      for (const line of lines) {
        if (line.changeType === 1) linesAdded++;
        if (line.changeType === 2) linesDeleted++;
      }
    } catch {
      linesAdded = paths.length;
    }

    return { commitId, linesAdded, linesDeleted, paths };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function loadSession(): SessionState | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SessionState) : null;
  } catch {
    return null;
  }
}

function saveSession(state: SessionState): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
}

function clearSession(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

export const churnEnricher = new ChurnEnricher();
