import { AdoClient } from "../../services/AdoClient";
import {
  Contribution,
  ContributionFilter,
  dayKey,
  IdentityRef,
} from "../contracts";

interface WorkItem {
  id: number;
  fields: Record<string, string>;
  url: string;
}

interface WiqlResponse {
  workItems: { id: number }[];
}

interface WorkItemsBatch {
  value: WorkItem[];
}

async function runWiql(
  client: AdoClient,
  project: string,
  wiql: string,
): Promise<number[]> {
  const result = await client.fetchJson<WiqlResponse>(
    `${project}/_apis/wit/wiql?api-version=7.1`,
    { method: "POST", body: { query: wiql } },
  );
  return (result.workItems ?? []).map((w) => w.id);
}

async function getWorkItems(
  client: AdoClient,
  project: string,
  ids: number[],
): Promise<WorkItem[]> {
  if (ids.length === 0) return [];
  const params = new URLSearchParams({
    ids: ids.join(","),
    "api-version": "7.1",
  });
  const data = await client.fetchJson<WorkItemsBatch>(
    `${project}/_apis/wit/workitems?${params}`,
  );
  return data.value ?? [];
}

function wiField(wi: WorkItem, field: string): string | undefined {
  return wi.fields[field];
}

export async function fetchWorkItemContributions(
  client: AdoClient,
  project: string,
  identity: IdentityRef,
): Promise<Contribution[]> {
  const user = identity.uniqueName || identity.displayName;
  const results: Contribution[] = [];

  const createdIds = await runWiql(
    client,
    project,
    `SELECT [System.Id] FROM WorkItems WHERE [System.CreatedBy] = '${user.replace(/'/g, "''")}' ORDER BY [System.CreatedDate] DESC`,
  );
  const created = await getWorkItems(client, project, createdIds.slice(0, 200));
  for (const wi of created) {
    const date = wiField(wi, "System.CreatedDate");
    if (!date) continue;
    results.push({
      id: `wi-create-${wi.id}`,
      kind: "wi-create",
      date,
      dayKey: dayKey(new Date(date)),
      title: wiField(wi, "System.Title") ?? `Work item ${wi.id}`,
      url: wi.url,
    });
  }

  const resolvedIds = await runWiql(
    client,
    project,
    `SELECT [System.Id] FROM WorkItems WHERE [Microsoft.VSTS.Common.ResolvedBy] = '${user.replace(/'/g, "''")}' ORDER BY [Microsoft.VSTS.Common.ResolvedDate] DESC`,
  );
  const resolved = await getWorkItems(client, project, resolvedIds.slice(0, 200));
  for (const wi of resolved) {
    const date = wiField(wi, "Microsoft.VSTS.Common.ResolvedDate");
    if (!date) continue;
    results.push({
      id: `wi-resolve-${wi.id}`,
      kind: "wi-resolve",
      date,
      dayKey: dayKey(new Date(date)),
      title: wiField(wi, "System.Title") ?? `Work item ${wi.id}`,
      url: wi.url,
    });
  }

  const closedIds = await runWiql(
    client,
    project,
    `SELECT [System.Id] FROM WorkItems WHERE [System.ClosedBy] = '${user.replace(/'/g, "''")}' ORDER BY [System.ClosedDate] DESC`,
  );
  const closed = await getWorkItems(client, project, closedIds.slice(0, 200));
  for (const wi of closed) {
    const date = wiField(wi, "System.ClosedDate");
    if (!date) continue;
    results.push({
      id: `wi-close-${wi.id}`,
      kind: "wi-close",
      date,
      dayKey: dayKey(new Date(date)),
      title: wiField(wi, "System.Title") ?? `Work item ${wi.id}`,
      url: wi.url,
    });
  }

  return results;
}
