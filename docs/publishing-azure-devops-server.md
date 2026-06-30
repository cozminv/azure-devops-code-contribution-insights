# Publishing to Azure DevOps Server (on-premises)

Publish reads **`.env`** (gitignored). Copy `.env.example` and set your server URL, PAT, and optional share target. Do not commit `.env`.

## Prerequisites
- [tfx-cli](https://github.com/microsoft/tfs-cli) — `tfx-cli@0.20.0` is more reliable on Server than recent 0.21+ releases
- PAT created on **your server** (User settings → Personal access tokens), not `dev.azure.com`
- Publisher ID in `vss-extension.json` must exist on the server gallery (or you need permission to create it)
- A **Project Collection Administrator** must install the extension after publish

## `.env`

```env
AZURE_DEVOPS_SERVICE_URL=
AZURE_DEVOPS_EXT_PAT=
AZURE_DEVOPS_SHARE_WITH=
```
| Variable | Value |
|----------|--------|
| `AZURE_DEVOPS_SERVICE_URL` | **Server root URL** (e.g. `https://ado.contoso.com`), not a collection path like `/DefaultCollection` |
| `AZURE_DEVOPS_EXT_PAT` | PAT from `{server}/{collection}/_usersSettings/tokens` |
| `AZURE_DEVOPS_SHARE_WITH` | Collection or account name to share with after publish |

If the server uses a self-signed certificate:

```env
AZURE_DEVOPS_SKIP_CERT_VALIDATION=true
```

## Publish

Bump `version` in `vss-extension.json`, then:

```bash
npm run publish
```

On success, `tfx` prints `=== Completed operation: publish extension ===`.

## Verify

```bash
tfx extension show \
  --service-url https://{server} \
  --auth-type pat \
  --token "$AZURE_DEVOPS_EXT_PAT" \
  --publisher cozminv \
  --extension-id code-contribution-insights
```

`null` or “gallery api location” errors usually mean the wrong service URL or the extension is not in the server gallery yet.

## Where the extension appears

Publish uploads to the **server extension gallery**, not **Collection settings → Extensions → Installed**.

| UI location | When |
|-------------|------|
| `https://{server}/_gallery/manage` | Uploaded VSIX (admins) |
| Collection settings → Extensions → **Installed** | After a collection admin installs |

## Install

A **Project Collection Administrator** installs from the gallery or via:

```bash
tfx extension install \
  --service-url https://{server}/{collection} \
  --auth-type pat \
  --token "$AZURE_DEVOPS_EXT_PAT" \
  --publisher cozminv \
  --extension-id code-contribution-insights
```

## Common errors

| Error | Cause |
|-------|--------|
| No `tfx` output after build (Windows) | `tfx` not spawned — fixed in `scripts/publish.mjs` via `shell: true` on Windows |
| `Failed to find api location for area: gallery` | `AZURE_DEVOPS_SERVICE_URL` points at a collection path; use the **server root** |
| `403` / Create a new publisher | Publisher does not exist on the server gallery; ask an admin to create it at `_gallery/manage` |
| Not in Installed / Requested | Expected until an admin installs |
