import { AdoClient } from "../../services/AdoClient";
import {
  Contribution,
  ContributionFilter,
  dayKey,
  IdentityRef,
} from "../contracts";
import { formatAdoDate, getChunkBoundaries, isMergeCommit } from "../dateUtils";

interface GitCommitRef {
  commitId: string;
  comment: string;
  author: { name: string; email: string; date: string };
  remoteUrl?: string;
}

interface CommitsResponse {
  value: GitCommitRef[];
  count?: number;
}

export async function fetchCommitsForAuthor(
  client: AdoClient,
  project: string,
  repoId: string,
  repoName: string,
  identity: IdentityRef,
  filter: ContributionFilter,
  onProgress?: (count: number) => void,
): Promise<Contribution[]> {
  const author = identity.uniqueName || identity.displayName;
  const chunks = getChunkBoundaries(filter.timeScope);
  const results: Contribution[] = [];
  let total = 0;

  for (const chunk of chunks) {
    let skip = 0;
    const top = 1000;
    let page: GitCommitRef[];

    do {
      const params = new URLSearchParams({
        "searchCriteria.$top": String(top),
        "searchCriteria.$skip": String(skip),
        "searchCriteria.author": author,
        "api-version": "7.1",
      });
      if (chunk.fromDate) params.set("searchCriteria.fromDate", chunk.fromDate);
      if (chunk.toDate) params.set("searchCriteria.toDate", chunk.toDate);

      const data = await client.fetchJson<CommitsResponse>(
        `${project}/_apis/git/repositories/${repoId}/commits?${params}`,
      );

      page = data.value ?? [];
      for (const commit of page) {
        if (isMergeCommit(commit.comment)) continue;
        const date = commit.author.date;
        results.push({
          id: `commit-${commit.commitId}`,
          kind: "commit",
          date,
          dayKey: dayKey(new Date(date)),
          title: commit.comment.split("\n")[0].slice(0, 120),
          subtitle: repoName,
          url: commit.remoteUrl,
          repoId,
          repoName,
          commitId: commit.commitId,
        });
      }

      total += page.length;
      onProgress?.(total);
      skip += top;
    } while (page.length === top);
  }

  return results;
}

export interface GitRepository {
  id: string;
  name: string;
  project: { id: string; name: string };
}

export async function listRepositories(
  client: AdoClient,
  project: string,
): Promise<GitRepository[]> {
  const data = await client.fetchJson<{ value: GitRepository[] }>(
    `${project}/_apis/git/repositories?api-version=7.1`,
  );
  return data.value ?? [];
}
