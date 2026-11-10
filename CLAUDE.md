# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SoSanhXe (`sosanhxe`): a Vietnamese-language, mobile-first static site for analysing and comparing cars in Vietnam. Astro 5 + Preact islands + Tailwind 4, deployed to GitHub Pages under `/sosanhxe/`. UI copy, route names (`so-sanh`, `bang-gia`, `tim-xe`, `goi-y`, ...) and docs are Vietnamese; code/comments are English. See README.md for the full command and workflow guide.

**Hard rule: never invent data.** Unknown value = `null` → UI shows "Chưa có dữ liệu". Fee table and assumptions are samples with `verified: false` and the UI must keep warning about it (see `DECISIONS.md`).

## Commands

```bash
npm ci && npm run dev          # http://localhost:4321/sosanhxe/
npm run build                  # prebuild (search-index.json) + astro build + pagefind
npm test                       # Vitest (tests/vitest); single file: npx vitest run tests/vitest/fees.test.ts
npm run test:e2e               # Playwright against `astro preview` (needs prior build + `npx playwright install chromium`)
.venv/bin/pytest -q            # crawler tests (tests/pytests, fixtures in tests/fixtures); one test: pytest -k name
.venv/bin/ruff check crawler scripts tests
python -m scripts.validate     # validates ALL of data/ against Pydantic schema + cross-references
python -m scripts.export_schema   # regenerates data/schema/*.json after editing crawler/core/schema.py
python -m crawler.run --brand all --mode current|history|images
```

CI (`.github/workflows/ci.yml`) runs ruff, pytest, validate, image budget, Vitest, build, Playwright and Lighthouse CI. Run these locally before a PR.

## Architecture

- **Data is static JSON/YAML in the repo; there is no backend.** `data/models/{brand}/{model}.json` (+ `catalog.json`, an array of stub models) are loaded by `import.meta.glob` in `src/lib/data.ts` and parsed with Zod (`src/lib/schema.ts`). Dropping a new model file is enough; no manual registration.
- **One schema, two languages:** `crawler/core/schema.py` (Pydantic, source of truth) → `data/schema/*.json` (JSON Schema) and a hand-maintained Zod mirror in `src/lib/schema.ts`. Change both together.
- **Client islands** (`src/components/*.tsx`, `client:load/visible`) get plain `CatalogRow[]` built by `src/lib/catalog.ts`. All logic lives in pure, tested functions in `src/lib/` (`fees`, `compare`, `filters`, `scoring`, `tco`, `finance`, `history`, `specs`, `rankings`, `yeardiff`). Islands read `?v=`/filter query on mount and must not rewrite the URL before that (see the `ready` flag in `CompareApp`/`FilterApp`).
- **Selected province** is global state in `src/lib/province-store.ts` (localStorage + `xescope:province-change` event); every price island subscribes to it.
- **Fees**: `data/fees/vn-registration.json` (34 post-2025 provinces; only `ha-noi`/`tp-ho-chi-minh` have specific rates, others use `default`); TCO/loan assumptions in `data/config/assumptions.json`.
- **Routing**: canonical brand/model pages are `src/pages/[slug].astro` (`/toyota/`, `/toyota-vios/`); `hang/[brand]` and `xe/[model]` only redirect. Variant pages: `xe/[model]/[year]/[variant]`. Segment id = `${body_type}-hang-${segment.toLowerCase()}`. Generated endpoints: `sitemap.xml`, `robots.txt`, `rss/gia-xe.xml`, `og/[id].png` (satori + resvg).
- **Base path**: `astro.config.mjs` sets `site` + `base: '/sosanhxe/'`; always build links with `import.meta.env.BASE_URL`. `public/sw.js`/`manifest.webmanifest` hardcode the `/sosanhxe/` scope.
- **Crawler** (`crawler/`): `core/` (HttpClient with allow-list from `config/sources.yaml`, robots, rate limit, cache; normalizer, units, aliases, ranges, diff, wayback, images, overrides), config-driven `adapters/` (18 brands, selectors in `config/adapters.yaml`), `pipeline.py` merges results **only into models that already exist in `data/`**, `history.py` (Wayback) and `image_job.py`. Large diffs set `needs_pr` so `crawl.yml` opens a PR. Adapters are validated only against synthetic fixtures, not live sites.
- Per-page extras with no data yet render empty states: price history (`data/prices/history/{brand}/{model}.json`), sales (`data/sales/*.json`), recalls (`data/recalls/*.json`), NCAP (`specs.safety.ncap`). All require a `source_url`.
