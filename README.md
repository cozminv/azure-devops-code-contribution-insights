# Code Contribution Insights

Private Azure DevOps extension for surfacing code contribution insights across your organization.

## Prerequisites

- Node.js 18+
- [Azure DevOps CLI extension (tfx-cli)](https://github.com/microsoft/tfs-cli): `npm install -g tfx-cli`
- A [Marketplace publisher](https://marketplace.visualstudio.com/manage/createpublisher) linked to your organization

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Update `vss-extension.json`:
   - Set `publisher` to your Marketplace publisher ID
   - Adjust `scopes` and hub placement as your features grow

3. Copy `.env.example` to `.env` and set `AZURE_DEVOPS_EXT_PAT` (Marketplace **Publish** scope) for publishing.

## Development

```bash
npm run watch   # rebuild on change
npm run build   # production bundle to dist/
```

Load the extension in your organization for local testing:

```bash
npm run build
tfx extension install --manifest-globs vss-extension.json --share-with <your-org-name>
```

## Package and publish

```bash
npm run package   # creates a .vsix file
npm run publish   # publishes to your private publisher
```

After publishing, install the extension from **Organization Settings → Extensions** and share it only with your organization (`public: false` in the manifest).

## Project structure

```
src/hub/           React hub UI (Contribution Insights)
dist/              Webpack output (generated)
images/            Extension icons
vss-extension.json Extension manifest
overview.md        Marketplace detail page
```

## Hub location

The extension contributes a **Contribution Insights** hub under **Analytics** in project navigation. Change the `targets` value in `vss-extension.json` to place it elsewhere.
