# Agent guide — Code Contribution Insights

Private Azure DevOps extension (`cozminv.code-contribution-insights`). Reference:
[vsts-contributions](https://github.com/ostreifel/vsts-contributions), [git-metrics](https://github.com/cozminv/git-metrics).

## Architecture invariants

- Never enumerate `projects → repos → branches → commits`.
- Query at **repository** scope with `searchCriteria.author` on every commit request.
- **Global stats default to all-time** — do not apply `fromDate`/`toDate` unless the user sets a period filter (`TimeScope.mode === "custom"`).
- Paginate all-time history in reverse chronological chunks; stop when a chunk is empty.
- Request queue: max 3 concurrent; honor `Retry-After` on 429/403 with exponential backoff.
- Refresh `SDK.getAccessToken()` if a collection cycle exceeds 4 minutes.
- Heatmap: canvas-based (not one DOM node per day). Display window defaults to last 52 weeks of loaded data; does not cap global metrics.
- Cache reads must validate `CacheEnvelope` (`cacheSchemaVersion`, `extensionVersion`, `filterFingerprint`).

## Time scope

| Surface | Default |
|---------|---------|
| KPIs, summary table, contributor cards, monthly/weekday charts | **All-time** |
| Churn enrichment | All commits in loaded set |
| Heatmap | Last 52 weeks of loaded data (visual) |
| Optional period filter | Narrows all surfaces when user enables it |

`filterFingerprint` must include `timeScope` so all-time and filtered caches do not collide.

## Key paths

- `vss-extension.json` — manifest, scopes, hub URI
- `src/hub/` — React entry
- `src/services/` — RequestQueue, TokenManager, CacheService, AdoClient
- `src/data/` — providers, collector, enricher, contracts (`TimeScope`, `ContributionFilter`)
- `src/components/heatmap/` — canvas heatmap
- `src/components/metrics/` — git-metrics-style dashboard
- `src/components/progress/` — collection + enrichment progress UI

## Build and publish

```bash
npm run build
npm run package
tfx extension install --manifest-globs vss-extension.json --share-with <org>
```

## Commits

Conventional Commits; subject ≤ 52 characters. See `.cursor/rules/commit-messages.mdc`.

**One logical change per commit** — split schema, implementation, and tests when they land separately.

## Git workflow

- **`main`** — stable; no feature work.
- **`feat/contribution-insights`** — long-lived integration branch (do **not** merge to `main` unless explicitly asked).
- **Phase sub-branches** — e.g. `feat/contribution-insights/phase-0-vite-infra`; branch from the feature branch.
- **Merge sub-branch → feature** — always `git merge --no-ff` with a `merge: phase N …` message.
- Add finer sub-branches for large tasks within a phase when useful.

```bash
git checkout feat/contribution-insights
git merge --no-ff feat/contribution-insights/phase-0-vite-infra \
  -m "merge: phase 0 vite and infrastructure"
```

## Do not

- Commit feature work directly to `main`.
- Merge `feat/contribution-insights` into `main` unless the user explicitly requests it.
- Use fast-forward merges when integrating phase sub-branches (always `--no-ff`).
- Cap global stats at 365 days by default.
- Call unfiltered commit APIs (author is always required).
- Store secrets or PATs in the repo.
- Skip cache envelope validation on read.
- Use legacy Gulp / Webpack 3 patterns for new code.
