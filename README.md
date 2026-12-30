# AI Intelligence Hub

A static React SPA for browsing two independent weekly intelligence publications in one place:

- **GenAI Intelligence — Architecture & Engineering**
- **AI Horizon — Strategic & Industry Intelligence**

## Phase 1: weekly JSON publishing

The app is deliberately static and GitHub Pages friendly. Each week, upload each publication's JSON edition and commit it under:

```text
public/data/genai-intelligence/weekly/YYYY-MM-DD.json
public/data/ai-horizon/weekly/YYYY-MM-DD.json
```

Update the corresponding `index.json` manifest (newest first). The SPA loads both manifests and lets readers switch publications, editions, sections and items.

### Browser upload

The **Upload editions** action accepts one or more `.json` files. It validates the publication shape and stores uploaded editions in the current browser's IndexedDB. This is a convenience for local review; it does **not** publish files to GitHub or make uploads visible to other users. For shared deployment, commit the JSON files and manifest updates to the repository.

### Local development

```bash
npm install
npm run dev
```

### Deploy to GitHub Pages

1. Create a GitHub repository named `ai-intelligence-hub`.
2. Push this project to the `main` branch.
3. In repository **Settings → Pages**, select **GitHub Actions** as the build and deployment source.
4. The included workflow builds and deploys on every push to `main`.
5. The Vite base path is configured for the repository name `ai-intelligence-hub`. If you use a different repository name, update `base` in `vite.config.js`.

## Data contract

The UI is intentionally tolerant of the two existing JSON shapes. AI Horizon uses the nine-domain SPA schema. GenAI Intelligence uses its own technical report schema. Do not merge or convert the two source files into one schema.

## Phase 1 limitations

- Static GitHub Pages; no backend, accounts or shared upload API.
- Browser uploads are local to that browser.
- Shared weekly publication is done by committing JSON + manifest to GitHub.
- Keep sensitive/internal banking material out of a public repository. Use a private repo or remove confidential content before publishing.
