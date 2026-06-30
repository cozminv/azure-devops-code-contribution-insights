import { CollectionProgress } from "../../data/contracts";
import { EnrichmentJob } from "../../data/enricher";
import { QueueBackoffState } from "../../services/RequestQueue";

export function CollectionProgressBar({
  progress,
}: {
  progress: CollectionProgress | null;
}): JSX.Element | null {
  if (!progress || progress.status === "idle") return null;
  if (progress.status === "complete") {
    return (
      <p className="progress-bar complete">
        Loaded {progress.commitsFetched.toLocaleString()} contributions
      </p>
    );
  }
  return (
    <p className="progress-bar running">
      Fetching contributions… {progress.commitsFetched.toLocaleString()} loaded
    </p>
  );
}

export function EnrichmentProgress({
  job,
  backoff,
  onPause,
  onResume,
  onCancel,
}: {
  job: EnrichmentJob;
  backoff: QueueBackoffState | null;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
}): JSX.Element | null {
  if (job.status === "idle" && !backoff) return null;

  const pct =
    job.totalCommits > 0
      ? Math.round((job.enrichedCount / job.totalCommits) * 100)
      : 0;

  if (job.status === "complete") {
    return (
      <p className="progress-bar complete">
        Line churn up to date · {job.enrichedCount} commits enriched
      </p>
    );
  }

  return (
    <div className="progress-panel">
      {backoff ? (
        <p className="progress-bar warn">
          Rate limited — retrying in {Math.ceil(backoff.waitingMs / 1000)}s
        </p>
      ) : (
        <p className="progress-bar running">
          Enriching line churn: {job.enrichedCount} / {job.totalCommits} ({pct}%)
          {job.estimatedSecondsRemaining != null &&
            ` · ~${job.estimatedSecondsRemaining}s remaining`}
        </p>
      )}
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="progress-actions">
        {job.status === "paused" ? (
          <button type="button" onClick={onResume}>
            Resume
          </button>
        ) : (
          <button type="button" onClick={onPause}>
            Pause
          </button>
        )}
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {job.failedCount > 0 && (
        <p className="progress-bar warn">
          {job.failedCount} commits failed enrichment
        </p>
      )}
    </div>
  );
}

export function CacheStatusBar({
  cachedAt,
  extensionVersion,
  onRefresh,
  onClear,
}: {
  cachedAt?: string;
  extensionVersion: string;
  onRefresh: () => void;
  onClear: () => void;
}): JSX.Element {
  return (
    <div className="cache-status">
      <span>
        {cachedAt
          ? `Cached at ${new Date(cachedAt).toLocaleString()}`
          : "No cache"}
        {" · "}v{extensionVersion}
      </span>
      <button type="button" onClick={onRefresh}>
        Refresh
      </button>
      <button type="button" onClick={onClear}>
        Clear cache
      </button>
    </div>
  );
}
