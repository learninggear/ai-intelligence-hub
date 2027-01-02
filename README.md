# AI Intelligence Hub

A static React SPA for browsing two independent intelligence publications, with monthly bundles and categorized weekly briefings:

- **GenAI Intelligence — Architecture & Engineering**
- **AI Horizon — Strategic & Industry Intelligence**

## JSON publishing

The app is deliberately static and GitHub Pages friendly. Monthly bundles are listed in each publication's monthly index and stored in its `monthly/` directory:

```text
public/data/genai-intelligence/monthly/index.json
public/data/genai-intelligence/monthly/YYYY-MM.json
public/data/ai-horizon/monthly/index.json
public/data/ai-horizon/monthly/YYYY-MM.json
```

Each monthly bundle contains the monthly intelligence and its categorized weekly briefings. Keep the monthly index current (newest first). Individual weekly editions remain supported under `public/data/<publication>/weekly/`, listed in that directory's `index.json`. The SPA loads both indexes and lets readers switch between monthly bundles and weekly editions. Monthly topics can be scanned as cards or read together in a responsive, maximum-three-column layout; each record card opens the full available fields and citations. Weekly briefings can be browsed one week at a time or as a complete sequence. Citation IDs map to a tabular source register and can be shown on demand.

### Browser upload

The **Upload editions** action accepts monthly bundles or individual weekly `.json` files. It validates the publication shape and stores uploaded editions in the current browser's IndexedDB. This is a convenience for local review; it does **not** publish files to GitHub or make uploads visible to other users. For shared deployment, commit the JSON files and matching index updates to the repository.

### Local development

```bash
npm install
npm run dev
```

### Deploy to GitHub Pages

1. Push this project to the `main` branch.
2. In repository **Settings → Pages**, select **GitHub Actions** as the build and deployment source.
3. The workflow builds the Vite app and deploys the generated `dist/` directory on every push to `main`. JSON files under `public/data/` are included in that build.
4. The Vite base path is configured for the repository name `ai-intelligence-hub`. If you use a different repository name, update `base` in `vite.config.js`.

## Data contract

Monthly bundles contain `weekly_briefings`, `monthly_intelligence`, a `source_registry`, and coverage metadata. Their fields are rendered recursively so new categories and registers remain readable; source IDs link to the bundle's register when available. Individual weekly editions in the older AI Horizon and GenAI Intelligence schemas are also supported. Keep the publication-specific source data separate rather than merging it into one schema.

## Phase 1 limitations

- Static GitHub Pages; no backend, accounts or shared upload API.
- Browser uploads are local to that browser.
- Shared monthly or weekly publication is done by committing JSON + index to GitHub.
- Keep sensitive/internal banking material out of a public repository. Use a private repo or remove confidential content before publishing.
