import {
  ContributionFilter,
  EnabledProviders,
  IdentityRef,
  RepoRef,
  TimeScope,
} from "../../data/contracts";

export interface FilterBarProps {
  filter: ContributionFilter;
  repositories: RepoRef[];
  onChange: (filter: ContributionFilter) => void;
  onApply: () => void;
}

export function FilterBar({
  filter,
  repositories,
  onChange,
  onApply,
}: FilterBarProps): JSX.Element {
  const update = (patch: Partial<ContributionFilter>) =>
    onChange({ ...filter, ...patch });

  const updateProvider = (key: keyof EnabledProviders, value: boolean) =>
    update({
      enabledProviders: { ...filter.enabledProviders, [key]: value },
    });

  const updateTimeScope = (timeScope: TimeScope) => update({ timeScope });

  const addIdentity = () => {
    const email = window.prompt("Contributor email (uniqueName):");
    if (!email) return;
    const identity: IdentityRef = {
      id: email,
      displayName: email,
      uniqueName: email,
    };
    update({ identities: [...filter.identities, identity] });
  };

  return (
    <section className="filter-bar panel">
      <h2>Filters</h2>

      <div className="filter-row">
        <label>
          <input
            type="checkbox"
            checked={filter.allProjects}
            onChange={(e) => update({ allProjects: e.target.checked })}
          />
          All projects
        </label>
        <label>
          <input
            type="checkbox"
            checked={filter.sharedScale}
            onChange={(e) => update({ sharedScale: e.target.checked })}
          />
          Shared scale
        </label>
        <span className="badge">
          {filter.timeScope.mode === "all-time"
            ? "All time"
            : `${filter.timeScope.startDate ?? ""} – ${filter.timeScope.endDate ?? ""}`}
        </span>
      </div>

      <div className="filter-row">
        <span>Period:</span>
        <button
          type="button"
          className={filter.timeScope.mode === "all-time" ? "active" : ""}
          onClick={() => updateTimeScope({ mode: "all-time" })}
        >
          All time
        </button>
        <button
          type="button"
          onClick={() => {
            const end = new Date();
            const start = new Date();
            start.setDate(start.getDate() - 90);
            updateTimeScope({
              mode: "custom",
              startDate: start.toISOString(),
              endDate: end.toISOString(),
            });
          }}
        >
          Last 90 days
        </button>
        <button
          type="button"
          onClick={() => {
            const end = new Date();
            const start = new Date();
            start.setFullYear(start.getFullYear() - 1);
            updateTimeScope({
              mode: "custom",
              startDate: start.toISOString(),
              endDate: end.toISOString(),
            });
          }}
        >
          Last year
        </button>
      </div>

      <div className="filter-row">
        <span>Contributors:</span>
        {filter.identities.map((id) => (
          <span key={id.id || id.uniqueName} className="chip">
            {id.displayName}
          </span>
        ))}
        <button type="button" onClick={addIdentity}>
          Add user
        </button>
      </div>

      <div className="filter-row">
        <span>Repositories:</span>
        <select
          multiple
          value={filter.repositories.map((r) => r.id)}
          onChange={(e) => {
            const selected = Array.from(e.target.selectedOptions).map((o) => {
              const repo = repositories.find((r) => r.id === o.value);
              return repo ?? { id: o.value, name: o.text };
            });
            update({ repositories: selected });
          }}
        >
          {repositories.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <span className="muted">Empty = all repos in project</span>
      </div>

      <div className="filter-row provider-toggles">
        {(Object.keys(filter.enabledProviders) as (keyof EnabledProviders)[]).map(
          (key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={filter.enabledProviders[key]}
                onChange={(e) => updateProvider(key, e.target.checked)}
              />
              {key}
            </label>
          ),
        )}
      </div>

      <button type="button" className="primary" onClick={onApply}>
        Apply filters
      </button>
    </section>
  );
}
