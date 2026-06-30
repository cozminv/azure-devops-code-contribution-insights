import {
  Chart,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from "chart.js";
import { useEffect, useRef } from "react";
import { MetricsSnapshot } from "../../models/metrics";
import { WEEKDAY_LABELS } from "../../data/dateUtils";

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
);

export function MetricsDashboard({
  metrics,
  partial,
}: {
  metrics: MetricsSnapshot;
  partial: boolean;
}): JSX.Element {
  const authorKeys = Object.keys(metrics.authors);
  const primary = authorKeys[0];
  const author = primary ? metrics.authors[primary] : null;

  return (
    <section className="metrics-dashboard">
      {partial && <span className="badge partial">Partial metrics</span>}

      <div className="kpis">
        <Kpi label="Total commits" value={author?.commits ?? 0} />
        <Kpi label="Lines added" value={author?.linesAdded ?? 0} />
        <Kpi label="Lines deleted" value={author?.linesDeleted ?? 0} />
        <Kpi label="File touches" value={author?.fileTouches ?? 0} />
        <Kpi
          label="Active period"
          value={
            author?.firstCommit && author?.lastCommit
              ? `${author.firstCommit} → ${author.lastCommit}`
              : "—"
          }
          isText
        />
      </div>

      <div className="scope-tabs">
        <button type="button" className="scope-tab active">
          All paths
        </button>
        <button type="button" className="scope-tab">
          Code scope
        </button>
      </div>

      <div className="grid-2">
        <ChartPanel
          title="Monthly commits"
          labels={Object.keys(author?.monthly ?? {})}
          data={Object.values(author?.monthly ?? {})}
        />
        <ChartPanel
          title="Weekday activity"
          labels={[...WEEKDAY_LABELS]}
          data={WEEKDAY_LABELS.map((d) => author?.weekday[d] ?? 0)}
        />
      </div>

      <div className="panel">
        <h2>Summary</h2>
        <table>
          <thead>
            <tr>
              <th>Contributor</th>
              <th className="num">Commits</th>
              <th className="num">Added</th>
              <th className="num">Deleted</th>
              <th className="num">Net</th>
            </tr>
          </thead>
          <tbody>
            {authorKeys.map((key) => {
              const a = metrics.authors[key];
              return (
                <tr key={key}>
                  <td>{[...a.names].join(", ") || key}</td>
                  <td className="num">{a.commits}</td>
                  <td className="num">{a.linesAdded}</td>
                  <td className="num">{a.linesDeleted}</td>
                  <td className="num">{a.linesAdded - a.linesDeleted}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="blame-notice">
        Current ownership (git blame) is not available in cloud mode. Historical
        churn is computed from commit diffs.
      </p>
    </section>
  );
}

function Kpi({
  label,
  value,
  isText,
}: {
  label: string;
  value: number | string;
  isText?: boolean;
}): JSX.Element {
  return (
    <div className="kpi">
      <div className="label">{label}</div>
      <div className={`value ${isText ? "text" : ""}`}>
        {typeof value === "number" ? value.toLocaleString() : value}
      </div>
    </div>
  );
}

function ChartPanel({
  title,
  labels,
  data,
}: {
  title: string;
  labels: string[];
  data: number[];
}): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    chartRef.current?.destroy();
    chartRef.current = new Chart(ref.current, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: title,
            data,
            backgroundColor: "#2563eb",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
      },
    });
    return () => chartRef.current?.destroy();
  }, [title, labels, data]);

  return (
    <div className="panel chart-panel">
      <h2>{title}</h2>
      <div className="chart-box">
        <canvas ref={ref} />
      </div>
    </div>
  );
}
