import { AdoClient } from "../../services/AdoClient";
import {
  Contribution,
  ContributionFilter,
  dayKey,
  IdentityRef,
} from "../contracts";

interface PullRequest {
  pullRequestId: number;
  title: string;
  creationDate: string;
  closedDate?: string;
  createdBy: { uniqueName: string };
  repository: { id: string; name: string };
  url: string;
}

interface PrSearchResponse {
  value: PullRequest[];
}

async function searchPullRequests(
  client: AdoClient,
  project: string,
  creator: string,
): Promise<PullRequest[]> {
  const params = new URLSearchParams();
  params.set("searchCriteria.creatorId", creator);
  params.set("api-version", "7.1");
  const data = await client.fetchJson<PrSearchResponse>(
    `${project}/_apis/git/pullrequests?${params}`,
  );
  return data.value ?? [];
}

export async function fetchPullRequestContributions(
  client: AdoClient,
  project: string,
  identity: IdentityRef,
  filter: ContributionFilter,
): Promise<Contribution[]> {
  const creator = identity.uniqueName || identity.displayName;
  const prs = await searchPullRequests(client, project, creator);
  const repoIds = new Set(filter.repositories.map((r) => r.id));
  const results: Contribution[] = [];

  for (const pr of prs) {
    if (repoIds.size > 0 && !repoIds.has(pr.repository.id)) continue;

    if (filter.enabledProviders.CreatePullRequest) {
      results.push({
        id: `pr-create-${pr.pullRequestId}`,
        kind: "pr-create",
        date: pr.creationDate,
        dayKey: dayKey(new Date(pr.creationDate)),
        title: pr.title,
        subtitle: pr.repository.name,
        url: pr.url,
        repoId: pr.repository.id,
        repoName: pr.repository.name,
      });
    }

    if (pr.closedDate) {
      if (filter.enabledProviders.ClosePullRequest) {
        results.push({
          id: `pr-close-${pr.pullRequestId}`,
          kind: "pr-close",
          date: pr.closedDate,
          dayKey: dayKey(new Date(pr.closedDate)),
          title: `Closed: ${pr.title}`,
          subtitle: pr.repository.name,
          url: pr.url,
          repoId: pr.repository.id,
          repoName: pr.repository.name,
        });
      }
      if (filter.enabledProviders.ReviewPullRequest) {
        results.push({
          id: `pr-review-${pr.pullRequestId}`,
          kind: "pr-review",
          date: pr.closedDate,
          dayKey: dayKey(new Date(pr.closedDate)),
          title: `Reviewed: ${pr.title}`,
          subtitle: pr.repository.name,
          url: pr.url,
          repoId: pr.repository.id,
          repoName: pr.repository.name,
        });
      }
    }
  }

  return results;
}
