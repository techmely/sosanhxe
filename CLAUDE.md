# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

XeScope (`sosanhxe`): a Vietnamese-language, mobile-first static site for analysing and comparing cars in Vietnam. Astro 5 + Preact + Tailwind 4, deployed to GitHub Pages. UI copy, route names (`so-sanh`, `bang-gia`, `tim-xe`, `phan-khuc`, ...) and docs are in Vietnamese.

## Commands

```bash
npm ci
npm run dev            # astro dev
npm run build          # astro build && pagefind --site dist (search index)
npm test               # vitest run (tests/vitest/*.test.ts)
npx vitest run tests/vitest/fees.test.ts   # single test file
npm run validate:data  # python -m scripts.validate (needs crawler/requirements.txt in a venv)
npm run crawl          # python -m crawler.run --brand all --mode current
```

CI (`.github/workflows/ci.yml`) runs `npm test`, `validate:data`, then `build`, so run all three before opening a PR.

## Architecture

- **Data is static JSON/YAML in the repo; there is no backend.** `data/` holds brands, segments, models, fee tables (`data/fees/vn-registration.json`), crawl logs. `config/` holds brand/source/segment/field-alias YAML used by the Python side.
- **Models must be registered manually in `src/lib/data.ts`**: it imports specific `data/models/{brand}/{model}.json` files and spreads `data/models/catalog.json` (seed catalog of extra models) into `MODEL_LIST`. Adding a model JSON file alone does not surface it on the site.
- **Overrides**: `data/overrides/{brand}/{model}.yaml` hand-patch values the crawler gets wrong.
- **Fee/on-road price logic** lives in `src/lib/fees.ts` (tested in `tests/vitest/`); formatting helpers in `src/lib/format.ts`; shared types in `src/lib/types.ts`. All fee entries carry `verified`, `source_url`, `effective_date`; currently all `verified: false` and the UI must keep warning about that (see `DECISIONS.md`).
- **Crawler** (`crawler/`): Python skeleton. `core/interfaces.py` + `core/schema.py` define the adapter contract; `adapters/{hyundai,toyota,vinfast}.py` are stubs and `run.py` currently returns `not_implemented`. Don't present unverified scraped numbers as real data.
- **Python validation** (`scripts/validate.py`) checks data files against the schema; `scripts/build_search_index.py` and `scripts/image_budget.py` are auxiliary tooling.
- **Routing** (`src/pages/`): model and brand pages use short root URLs via `[slug].astro` (e.g. `/hyundai/`, `/toyota-corolla-cross/`) while the legacy `hang/[brand].astro` and `xe/[model].astro` routes are still generated for backward compatibility. Variant pages: `xe/[model]/[year]/[variant].astro`. `sitemap.xml.ts` and `robots.txt.ts` are generated endpoints. Keep all three route families consistent when changing URLs.
- **Base path**: `astro.config.mjs` sets `site: https://techmely.github.io` and `base: /sosanhxe/` (GitHub Pages project site). Internal links, canonical URLs, sitemap and JSON-LD must respect `base`. Changing the served path requires renaming the repo or using a custom domain, not just editing `base`.
- **Layout/SEO**: `src/layouts/BaseLayout.astro` emits title, description, canonical, OG/Twitter and JSON-LD for every page. Brand logos are internal SVG marks (`BrandLogo.astro`), not hotlinked images.

## Workflows

`.github/workflows/`: `ci` (PRs), `deploy` (Pages), `crawl` and `history` (scheduled data jobs).
