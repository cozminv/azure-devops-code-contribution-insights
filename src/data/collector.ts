import { buildFilterFingerprint } from "../models/cache";
import { createAdoClient, AdoClient } from "../services/AdoClient";
import { tokenManager } from "../services/TokenManager";
import {
  CollectionProgress,
  Contribution,
  ContributionFilter,
  IdentityRef,
  UserContributions,
} from "./contracts";
import {
  fetchCommitsForAuthor,
  listRepositories,
} from "./providers/commitProvider";
import { fetchPullRequestContributions } from "./providers/pullRequestProvider";
import { fetchWorkItemContributions } from "./providers/workItemProvider";
import { fetchChangesetContributions } from "./providers/changesetProvider";

function buildDailyCounts(contributions: Contribution[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const c of contributions) {
    counts[c.dayKey] = (counts[c.dayKey] ?? 0) + 1;
  }
  return counts;
}

export function filterFingerprint(filter: ContributionFilter, projectId: string): string {
  return buildFilterFingerprint({
    project: projectId,
    repos: filter.repositories.map((r) => r.id).sort().join(","),
    users: filter.identities.map((i) => i.id || i.uniqueName).sort().join(","),
    providers: Object.entries(filter.enabledProviders)
      .filter(([, v]) => v)
      .map(([k]) => k)
      .sort()
      .join(","),
    timeScope:
      filter.timeScope.mode === "all-time"
        ? "all-time"
        : `${filter.timeScope.startDate ?? ""}-${filter.timeScope.endDate ?? ""}`,
  });
}

export class ContributionCollector {
  private client: AdoClient | null = null;

  init(collectionUri: string): void {
    this.client = createAdoClient(collectionUri);
  }

  private getClient(): AdoClient {
    if (!this.client) throw new Error("Collector not initialized");
    return this.client;
  }

  async resolveRepositories(
    project: string,
    filter: ContributionFilter,
  ): Promise<{ id: string; name: string }[]> {
    if (filter.repositories.length > 0) {
      return filter.repositories;
    }
    const repos = await listRepositories(this.getClient(), project);
    const filtered = filter.allProjects
      ? repos
      : repos.filter((r) => r.project.id === project || r.project.name === project);
    return filtered.map((r) => ({ id: r.id, name: r.name }));
  }

  async collectForUser(
    project: string,
    identity: IdentityRef,
    filter: ContributionFilter,
    onProgress?: (p: CollectionProgress) => void,
  ): Promise<UserContributions> {
    tokenManager.beginCollectionCycle();
    const client = this.getClient();
    const repos = await this.resolveRepositories(project, filter);
    const all: Contribution[] = [];

    onProgress?.({ status: "running", commitsFetched: 0 });

    if (filter.enabledProviders.Commit) {
      for (const repo of repos) {
        const commits = await fetchCommitsForAuthor(
          client,
          project,
          repo.id,
          repo.name,
          identity,
          filter,
          (count) =>
            onProgress?.({ status: "running", commitsFetched: count }),
        );
        all.push(...commits);
      }
    }

    if (
      filter.enabledProviders.CreatePullRequest ||
      filter.enabledProviders.ClosePullRequest ||
      filter.enabledProviders.ReviewPullRequest
    ) {
      const prs = await fetchPullRequestContributions(
        client,
        project,
        identity,
        { ...filter, repositories: repos },
      );
      all.push(...prs);
    }

    if (
      filter.enabledProviders.CreateWorkItem ||
      filter.enabledProviders.CloseWorkItem ||
      filter.enabledProviders.ResolveWorkItem
    ) {
      const wis = (
        await fetchWorkItemContributions(client, project, identity)
      ).filter((w) => {
        if (w.kind === "wi-create") return filter.enabledProviders.CreateWorkItem;
        if (w.kind === "wi-resolve") return filter.enabledProviders.ResolveWorkItem;
        if (w.kind === "wi-close") return filter.enabledProviders.CloseWorkItem;
        return false;
      });
      all.push(...wis);
    }

    if (filter.enabledProviders.Changeset) {
      try {
        const css = await fetchChangesetContributions(client, project, identity);
        all.push(...css);
      } catch {
        // TFVC may not be enabled
      }
    }

    all.sort((a, b) => a.date.localeCompare(b.date));
    onProgress?.({ status: "complete", commitsFetched: all.length });

    return {
      user: identity,
      contributions: all,
      dailyCounts: buildDailyCounts(all),
    };
  }

  async collectAll(
    project: string,
    filter: ContributionFilter,
    onProgress?: (p: CollectionProgress) => void,
  ): Promise<UserContributions[]> {
    const results: UserContributions[] = [];
    for (const identity of filter.identities) {
      results.push(
        await this.collectForUser(project, identity, filter, onProgress),
      );
    }
    return results;
  }
}

export const contributionCollector = new ContributionCollector();
