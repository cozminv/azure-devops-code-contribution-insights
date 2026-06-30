import { useCallback, useEffect, useMemo, useState } from "react";
import * as SDK from "azure-devops-extension-sdk";
import { FilterBar } from "../components/filters/FilterBar";
import { ContributionCanvas } from "../components/heatmap/ContributionCanvas";
import { ContributionDetailList } from "../components/details/ContributionDetailList";
import { MetricsDashboard } from "../components/metrics/MetricsDashboard";
import {
  CacheStatusBar,
  CollectionProgressBar,
  EnrichmentProgress,
} from "../components/progress/ProgressBars";
import {
  buildMetricsSnapshot,
  contributionsInRange,
  getMaxDailyCount,
} from "../data/aggregator";
import {
  contributionCollector,
  filterFingerprint,
} from "../data/collector";
import {
  CollectionProgress,
  ContributionFilter,
  defaultFilter,
  IdentityRef,
  SelectedRange,
  UserContributions,
} from "../data/contracts";
import { churnEnricher, EnrichmentJob } from "../data/enricher";
import { parseFilterFromHash, setFilterHash } from "../data/filterHash";
import { listRepositories } from "../data/providers/commitProvider";
import { getExtensionVersion } from "../models/cache";
import { MetricsSnapshot } from "../models/metrics";
import { createAdoClient } from "../services/AdoClient";
import { cacheService } from "../services/CacheService";
import { requestQueue } from "../services/RequestQueue";

export function App(): JSX.Element {
  const [projectName, setProjectName] = useState("");
  const [projectId, setProjectId] = useState("");
  const [collectionUri, setCollectionUri] = useState("");
  const [filter, setFilter] = useState<ContributionFilter | null>(null);
  const [repoOptions, setRepoOptions] = useState<{ id: string; name: string }[]>(
    [],
  );
  const [userData, setUserData] = useState<UserContributions[]>([]);
  const [metrics, setMetrics] = useState<MetricsSnapshot | null>(null);
  const [collectionProgress, setCollectionProgress] =
    useState<CollectionProgress | null>(null);
  const [enrichmentJob, setEnrichmentJob] = useState<EnrichmentJob>(
    churnEnricher.getJob(),
  );
  const [backoff, setBackoff] = useState(
    requestQueue.getBackoffState(),
  );
  const [selected, setSelected] = useState<SelectedRange | undefined>();
  const [hoverDay, setHoverDay] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cachedAt, setCachedAt] = useState<string | undefined>();

  useEffect(() => {
    const config = SDK.getConfiguration() as {
      project?: { id?: string; name?: string };
      webContext?: {
        user?: { id?: string; displayName?: string; uniqueName?: string };
        collection?: { uri?: string };
        project?: { id?: string; name?: string };
      };
    };
    const web = config.webContext;
    const proj = config.project ?? web?.project;
    setProjectName(proj?.name ?? "");
    setProjectId(proj?.id ?? "");
    setCollectionUri(web?.collection?.uri ?? "");

    const user: IdentityRef = {
      id: web?.user?.id ?? "",
      displayName: web?.user?.displayName ?? "",
      uniqueName: web?.user?.uniqueName ?? "",
    };
    const initial = parseFilterFromHash(
      window.location.hash.replace(/^#/, ""),
      defaultFilter(user),
    );
    setFilter(initial);
    contributionCollector.init(web?.collection?.uri ?? "");

    const client = createAdoClient(web?.collection?.uri ?? "");
    if (proj?.name) {
      void listRepositories(client, proj.name).then((repos) =>
        setRepoOptions(repos.map((r) => ({ id: r.id, name: r.name }))),
      );
    }

    const unsubJob = churnEnricher.onUpdate(setEnrichmentJob);
    const unsubBackoff = requestQueue.onBackoffChange(setBackoff);
    const onHash = () => {
      setFilter(
        parseFilterFromHash(
          window.location.hash.replace(/^#/, ""),
          defaultFilter(user),
        ),
      );
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      unsubJob();
      unsubBackoff();
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  const loadData = useCallback(async () => {
    if (!filter || !projectName) return;
    setError(null);
    setCollectionProgress({ status: "running", commitsFetched: 0 });

    try {
      const fp = filterFingerprint(filter, projectId);
      const cached = await cacheService.get<UserContributions[]>(
        "user-data",
        fp,
      );
      let data: UserContributions[];
      if (cached?.payload) {
        data = cached.payload;
        setCachedAt(cached.generatedAt);
      } else {
        data = await contributionCollector.collectAll(
          projectName,
          filter,
          setCollectionProgress,
        );
        const watermark = data
          .flatMap((u) => u.contributions)
          .map((c) => c.date)
          .sort()
          .pop();
        await cacheService.set("user-data", data, fp, watermark?.slice(0, 10));
        setCachedAt(new Date().toISOString());
      }

      setUserData(data);

      const partialMetrics = buildMetricsSnapshot(data, {}, false);
      setMetrics(partialMetrics);

      const commits = data.flatMap((u) => u.contributions);
      const firstRepo =
        filter.repositories[0]?.id ?? repoOptions[0]?.id ?? "";
      if (firstRepo && filter.enabledProviders.Commit) {
        void churnEnricher
          .enrich(
            createAdoClient(collectionUri),
            projectName,
            firstRepo,
            commits,
            fp,
          )
          .then((churn) => {
            setMetrics(buildMetricsSnapshot(data, churn, true));
          });
      }
    } catch (e) {
      setError(String(e));
      setCollectionProgress({ status: "error", commitsFetched: 0, message: String(e) });
    }
  }, [filter, projectName, projectId, collectionUri, repoOptions]);

  useEffect(() => {
    if (filter) void loadData();
  }, [filter, loadData]);

  const sharedMax = useMemo(
    () => getMaxDailyCount(userData, filter?.sharedScale ?? false),
    [userData, filter?.sharedScale],
  );

  const detailItems = useMemo(() => {
    const all = userData.flatMap((u) => u.contributions);
    if (selected) {
      return contributionsInRange(
        all,
        selected.startDayKey,
        selected.endDayKey,
      );
    }
    if (hoverDay) {
      return all.filter((c) => c.dayKey === hoverDay);
    }
    return [];
  }, [userData, selected, hoverDay]);

  if (!filter) {
    return <p className="muted">Loading…</p>;
  }

  return (
    <main className="insights-page">
      <header className="insights-header">
        <h1>Code Contribution Insights</h1>
        <p className="insights-subtitle">
          Contribution analytics for {projectName}
        </p>
      </header>

      <CacheStatusBar
        cachedAt={cachedAt}
        extensionVersion={getExtensionVersion()}
        onRefresh={() => void loadData()}
        onClear={async () => {
          await cacheService.delete("user-data");
          setCachedAt(undefined);
          void loadData();
        }}
      />

      <FilterBar
        filter={filter}
        repositories={repoOptions}
        onChange={setFilter}
        onApply={() => {
          setFilterHash(filter);
          void loadData();
        }}
      />

      <CollectionProgressBar progress={collectionProgress} />
      <EnrichmentProgress
        job={enrichmentJob}
        backoff={backoff}
        onPause={() => churnEnricher.pause()}
        onResume={() => churnEnricher.resume()}
        onCancel={() => churnEnricher.cancel()}
      />

      {error && <p className="error">{error}</p>}

      <section className="panel activity-section">
        <h2>Activity</h2>
        {userData.map((u) => (
          <div key={u.user.id || u.user.uniqueName} className="user-graph">
            <h3>{u.user.displayName}</h3>
            <ContributionCanvas
              dailyCounts={u.dailyCounts}
              maxCount={sharedMax || undefined}
              selected={selected}
              onSelectDay={(dayKey, expand) => {
                if (expand && selected) {
                  setSelected({
                    startDayKey:
                      dayKey < selected.startDayKey
                        ? dayKey
                        : selected.startDayKey,
                    endDayKey:
                      dayKey > selected.endDayKey
                        ? dayKey
                        : selected.endDayKey,
                  });
                } else {
                  setSelected({ startDayKey: dayKey, endDayKey: dayKey });
                }
              }}
              onHoverDay={setHoverDay}
            />
          </div>
        ))}
        <ContributionDetailList items={detailItems} />
      </section>

      {metrics && (
        <MetricsDashboard
          metrics={metrics}
          partial={!metrics.enrichmentComplete}
        />
      )}
    </main>
  );
}
