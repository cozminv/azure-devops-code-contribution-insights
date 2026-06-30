# Lessons — Azure DevOps Extension Development

Short reference chapters for building Code Contribution Insights.

## 01 — Manifest and hub contribution

- [`vss-extension.json`](../vss-extension.json) declares publisher, scopes, and hub URI.
- Hub targets `ms.vss-code-web.code-hub-group` under Azure Repos.
- Bundle `dist/` and `azure-devops-extension-sdk` as addressable `lib/`.

## 02 — SDK lifecycle

```ts
await SDK.init();
await SDK.ready();
const token = await SDK.getAccessToken();
```

Initialize ExtensionDataService after `SDK.ready()`.

## 03 — REST filtering

Always pass `searchCriteria.author`. Default global stats use **all-time** chunked pagination; apply `fromDate`/`toDate` only when the user sets a period filter.

## 04 — Request queue

Cap concurrent calls at 3. On HTTP 429/403, honor `Retry-After` and exponential backoff.

## 05 — Caching

Wrap payloads in `CacheEnvelope` with `cacheSchemaVersion` and `extensionVersion`. Validate on every read.

## 06 — Canvas heatmap

Render 52 weeks in one `<canvas>` instead of 364 DOM nodes. Use hit-testing for hover and keyboard focus.

## 07 — Packaging

```bash
npm run build
npm run package
tfx extension install --manifest-globs vss-extension.json --share-with <org>
```
