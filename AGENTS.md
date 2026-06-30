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
- `docs/lessons/` — extension development notes

## Build and publish

```bash
npm install
npm run build
npm test
npm run package
tfx extension install --manifest-globs vss-extension.json --share-with <org>
```

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/); subject ≤ 52 characters. See `.cursor/rules/commit-messages.mdc`.

One logical change per commit. Bump `CACHE_SCHEMA_VERSION` in `src/models/cache.ts` when cache payload shape or aggregation rules change.

## Do not

- Cap global stats at 365 days by default.
- Call unfiltered commit APIs (author is always required).
- Store secrets or PATs in the repo.
- Skip cache envelope validation on read.
- Use legacy Gulp / Webpack 3 patterns for new code.
