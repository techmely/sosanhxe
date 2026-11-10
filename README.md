# XeScope (sosanhxe)

Website phân tích và so sánh xe ô tô tại Việt Nam, ưu tiên mobile-first, chạy tĩnh trên GitHub Pages (Astro 5 + Preact + Tailwind 4). Mọi xử lý động (lọc, so sánh, lăn bánh, trả góp, TCO, quiz) chạy ở trình duyệt.

> **Quy tắc dữ liệu:** không bịa số liệu. Trường không lấy được = `null` và hiển thị “Chưa có dữ liệu”. Biểu phí lăn bánh và các giả định (giá xăng, lãi suất…) đều là **mẫu chưa xác minh** (`verified: false`) và luôn có cảnh báo trên giao diện.

## Chạy local

```bash
npm ci
npm run dev        # http://localhost:4321/sosanhxe/
npm run build      # astro build + pagefind (+ prebuild: public/search-index.json)
npm run preview
```

GitHub Pages project site phục vụ tại `https://techmely.github.io/sosanhxe/`. Muốn dùng domain riêng, thêm file `public/CNAME` và đổi `site`/`base` trong `astro.config.mjs`; chỉ đổi `base` là chưa đủ nếu muốn đổi tên đường dẫn project.

URL ngắn: `/{hang}/`, `/{dong-xe}/`; route cũ `/hang/{id}/` và `/xe/{id}/` chuyển hướng về URL ngắn. Trang phiên bản: `/xe/{model}/{year}/{variant}/`.

## Test và kiểm tra

```bash
npm test               # Vitest: fees, compare, filters, finance, tco, scoring, rankings...
npm run test:e2e       # Playwright (cần `npx playwright install chromium` và `npm run build`)
python -m venv .venv && source .venv/bin/activate && pip install -r crawler/requirements.txt
pytest -q              # parser fixture, HTTP client, diff, wayback, pipeline
ruff check crawler scripts tests
npm run validate:data  # schema + tham chiếu chéo toàn bộ data/ (CI chạy bước này)
npm run check:images   # fail nếu public/img > 400 MB
```

CI (`.github/workflows/ci.yml`) chạy ruff, pytest, validate, image budget, Vitest, build, Playwright và Lighthouse CI (mobile ≥ 90 cho Performance/Accessibility/SEO).

## Cấu trúc

- `config/`: `brands.yaml`, `sources.yaml` (allow-list domain), `segments.yaml` (luật suy phân khúc), `field_aliases.yaml` (nhãn VI/EN → field chuẩn), `adapters.yaml` (selector HTML).
- `data/`: `brands.json`, `segments.json`, `models/{brand}/{model}.json` (+ `catalog.json` cho các mẫu chưa có file riêng), `fees/vn-registration.json`, `config/assumptions.json`, `prices/history/`, `sales/`, `recalls/`, `overrides/`, `schema/` (JSON Schema sinh từ Pydantic).
- `crawler/`: `core/` (http, normalizer, units, aliases, ranges, diff, wayback, images, overrides, report), `adapters/` (18 hãng), `pipeline.py`, `history.py`, `image_job.py`, `run.py`.
- `src/`: `lib/` (data, schema Zod, fees, compare, filters, scoring, tco, finance, history, specs…), `components/` (Preact islands), `pages/`.
- `scripts/`: `validate.py`, `export_schema.py`, `build_search_index.py`, `image_budget.py`.

Schema dùng chung: sửa `crawler/core/schema.py` → `python -m scripts.export_schema` → cập nhật `src/lib/schema.ts` (Zod) cho khớp.

## Crawler

```bash
python -m crawler.run --brand all --mode current      # giá + thông số
python -m crawler.run --brand toyota --mode history   # Wayback ~3 năm, 1 bản chụp/tháng
python -m crawler.run --brand all --mode images       # IMAGE_MODE=local|hotlink
```

Quy tắc: tôn trọng robots.txt, tối đa 1 yêu cầu/2 giây/domain, cache `.cache/`, retry 3 lần, chỉ domain có `allowed: true` trong `config/sources.yaml`, không vượt đăng nhập/captcha/paywall. Một hãng lỗi không làm dừng hãng khác; mỗi lần chạy ghi `crawl-report.md` (trường thiếu, mẫu chưa có trong `data/`, mục `needs_review`). Khi giá đổi > 15% hoặc mất > 30% số trường, workflow `crawl.yml` mở Pull Request thay vì commit thẳng.

Crawler chỉ **cập nhật** các mẫu đã có trong `data/` (thông tin phân khúc/kiểu dáng do người duyệt nhập); mẫu lạ chỉ được liệt kê trong report.

### Viết adapter / thêm hãng mới

1. Thêm hãng vào `config/brands.yaml` và `data/brands.json` (`adapter: <id>`), thêm domain vào `config/sources.yaml`, đặt màu trong `BrandLogo.astro` nếu muốn.
2. Tạo `crawler/adapters/<id>.py` kế thừa `HtmlAdapter` (xem các file hiện có); chỉnh selector trong `config/adapters.yaml` mục `brands.<id>` (`model_link_pattern`, `variant_item`, `spec_table`…) — không cần sửa code lõi. Nếu layout đặc thù, ghi đè các hàm `parse_*`.
3. Thêm HTML mẫu vào `tests/fixtures/<id>/` và test parser trong `tests/pytests/`.
4. Thêm mẫu xe vào `data/models/<id>/<model>.json` (hoặc `catalog.json`) với `body_type`, `segment` hợp lệ.

> Các adapter hiện dùng selector mặc định và **chưa được kiểm chứng với website thật**; cần chạy `crawl` thử từng hãng và chỉnh selector trước khi tin dữ liệu.

## Override dữ liệu

Sửa tay tại `data/overrides/{brand}/{model}.yaml` (ví dụ `variants: [{id: ..., price_listed_vnd: ...}]`); giá trị override luôn thắng và được áp sau cùng.

## Cập nhật biểu phí

Sửa `data/fees/vn-registration.json`: với từng mục cập nhật `amount`, `source_url`, `effective_date`, rồi đổi `verified` thành `true`; khi mọi mục đã xác minh, đặt `metadata.verified` = `true` để ẩn cảnh báo. Danh sách tỉnh/thành (34 đơn vị sau sáp nhập 2025) nằm cùng file; tỉnh chưa khai báo riêng dùng mức `default`. Giả định TCO/trả góp ở `data/config/assumptions.json`.

## Ảnh

Pipeline resize 1200/400 px WebP q75, bỏ EXIF, tên theo hash nội dung: `public/img/{brand}/{model}/{year}/{hash}-{w}.webp`. Mỗi ảnh có `credit`, `source_page`; trang `/nguon-anh/` liệt kê và hướng dẫn gỡ ảnh. `scripts/image_budget.py` fail CI khi vượt 400 MB; khi đó đặt `IMAGE_MODE=hotlink`.
