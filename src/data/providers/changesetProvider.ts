import { AdoClient } from "../../services/AdoClient";
import {
  Contribution,
  ContributionFilter,
  dayKey,
  IdentityRef,
} from "../contracts";

interface TfvcChangeset {
  changesetId: number;
  comment: string;
  createdDate: string;
  author: { displayName: string; uniqueName: string };
  url: string;
}

interface ChangesetsResponse {
  value: TfvcChangeset[];
}

export async function fetchChangesetContributions(
  client: AdoClient,
  project: string,
  identity: IdentityRef,
): Promise<Contribution[]> {
  const author = identity.uniqueName || identity.displayName;
  const params = new URLSearchParams();
  params.set("searchCriteria.author", author);
  params.set("api-version", "7.1");
  const data = await client.fetchJson<ChangesetsResponse>(
    `${project}/_apis/tfvc/changesets?${params}`,
  );

  return (data.value ?? []).map((cs) => ({
    id: `changeset-${cs.changesetId}`,
    kind: "changeset" as const,
    date: cs.createdDate,
    dayKey: dayKey(new Date(cs.createdDate)),
    title: cs.comment.split("\n")[0].slice(0, 120),
    subtitle: "TFVC",
    url: cs.url,
  }));
}
