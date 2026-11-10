# SoSanhXe (sosanhxe)

A mobile-first website for analysing and comparing cars in Vietnam. It is fully static and runs on GitHub Pages (Astro 5 + Preact + Tailwind 4). All dynamic features (filtering, comparison, on-road price, loan, TCO, quiz) run in the browser. The UI copy is Vietnamese.

> **Data rule:** never invent data. A value that cannot be obtained is `null` and the UI shows "Chưa có dữ liệu" (no data). The registration fee table and the assumptions (fuel price, interest rate, ...) are **unverified samples** (`verified: false`) and the UI always shows a warning.

## Run locally

```bash
npm ci
npm run dev        # http://localhost:4321/sosanhxe/
npm run build      # astro build + pagefind (+ prebuild: public/search-index.json)
npm run preview
```

The GitHub Pages project site is served at `https://techmely.github.io/sosanhxe/`. To use a custom domain, add `public/CNAME` and change `site`/`base` in `astro.config.mjs`. Changing only `base` is not enough if you rename the project path.

Short URLs: `/{brand}/` and `/{model}/`. The legacy routes `/hang/{id}/` and `/xe/{id}/` redirect to the short URLs. Variant pages live at `/xe/{model}/{year}/{variant}/`.

## Tests and checks

```bash
npm test               # Vitest: fees, compare, filters, finance, tco, scoring, rankings...
npm run test:e2e       # Playwright (needs `npx playwright install chromium` and `npm run build`)
python -m venv .venv && source .venv/bin/activate && pip install -r crawler/requirements.txt
pytest -q              # parser fixtures, HTTP client, diff, wayback, pipeline
ruff check crawler scripts tests
npm run validate:data  # schema + cross-references for all of data/ (CI runs this)
npm run check:images   # fails if public/img exceeds 400 MB
```

CI (`.github/workflows/ci.yml`) runs ruff, pytest, validate, image budget, Vitest, build, Playwright and Lighthouse CI (mobile >= 90 for Performance/Accessibility/SEO).

## Layout

- `config/`: `brands.yaml`, `sources.yaml` (domain allow-list), `segments.yaml` (segment inference rules), `field_aliases.yaml` (VI/EN labels to canonical fields), `adapters.yaml` (HTML selectors).
- `data/`: `brands.json`, `segments.json`, `models/{brand}/{model}.json` (+ `catalog.json` for models without their own file), `fees/vn-registration.json`, `config/assumptions.json`, `prices/history/`, `sales/`, `recalls/`, `overrides/`, `schema/` (JSON Schema generated from Pydantic).
- `crawler/`: `core/` (http, normalizer, units, aliases, ranges, diff, wayback, images, overrides, report), `adapters/` (18 brands), `pipeline.py`, `history.py`, `image_job.py`, `run.py`.
- `src/`: `lib/` (data, Zod schema, fees, compare, filters, scoring, tco, finance, history, specs, ...), `components/` (Preact islands), `pages/`.
- `scripts/`: `validate.py`, `export_schema.py`, `build_search_index.py`, `image_budget.py`, plus the data importers.

The schema is shared by both languages: edit `crawler/core/schema.py`, run `python -m scripts.export_schema`, then update `src/lib/schema.ts` (Zod) to match.

## Crawler

```bash
python -m crawler.run --brand all --mode current      # prices + specs
python -m crawler.run --brand toyota --mode history   # Wayback, ~3 years, one snapshot per month
python -m crawler.run --brand all --mode images       # IMAGE_MODE=local|hotlink
```

Rules: respect robots.txt, at most 1 request per 2 seconds per domain, cache in `.cache/`, 3 retries, only domains with `allowed: true` in `config/sources.yaml`, never bypass logins, captchas or paywalls. One failing brand does not stop the others. Each run writes `crawl-report.md` (missing fields, models not yet in `data/`, `needs_review` items). When a price changes by more than 15% or more than 30% of the fields disappear, the `crawl.yml` workflow opens a Pull Request instead of committing directly.

The crawler only **updates** models that already exist in `data/` (segment and body type are entered by a reviewer). Unknown models are only listed in the report.

### Writing an adapter / adding a brand

1. Add the brand to `config/brands.yaml` and `data/brands.json` (`adapter: <id>`), add its domain to `config/sources.yaml`, and optionally set a colour in `BrandLogo.astro`.
2. Create `crawler/adapters/<id>.py` extending `HtmlAdapter` (see the existing files). Tune the selectors under `brands.<id>` in `config/adapters.yaml` (`model_link_pattern`, `variant_item`, `spec_table`, ...) without touching the core code. For an unusual layout, override the `parse_*` methods.
3. Add sample HTML to `tests/fixtures/<id>/` and parser tests in `tests/pytests/`.
4. Add the models to `data/models/<id>/<model>.json` (or `catalog.json`) with a valid `body_type` and `segment`.

> The adapters currently use default selectors and have **not been verified against the real websites**. Run `crawl` for each brand and tune the selectors before trusting the data.

## Data overrides

Edit `data/overrides/{brand}/{model}.yaml` by hand (for example `variants: [{id: ..., price_listed_vnd: ...}]`). Override values always win and are applied last.

## Updating the fee table

Edit `data/fees/vn-registration.json`. For each item update `amount`, `source_url` and `effective_date`, then set `verified` to `true`. When every item is verified, set `metadata.verified` to `true` to hide the warning. The province list (34 units after the 2025 merger) lives in the same file, and a province without its own entry uses the `default` rates. TCO and loan assumptions are in `data/config/assumptions.json`.

## Images

The pipeline resizes to 1200/400 px WebP at quality 75, strips EXIF, and names files by content hash: `public/img/{brand}/{model}/{year}/{hash}-{w}.webp`. Every image has a `credit` and a `source_page`; the `/nguon-anh/` page lists them and explains how to request removal. `scripts/image_budget.py` fails CI above 400 MB, in which case set `IMAGE_MODE=hotlink`.
