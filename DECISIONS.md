# Decisions

## 2026-11-09
- Khởi tạo bản MVP theo Phase 1 với dữ liệu seed tay cho 2 hãng và 3 mẫu xe để ưu tiên khả năng build/deploy trước.
- Biểu phí lăn bánh được tạo với cấu trúc đầy đủ và `verified: false` cho toàn bộ mục; UI luôn cảnh báo cần xác minh.
- Các phần crawler adapter mới tạo skeleton interface, chưa crawl thật để tránh đưa số liệu không xác minh vào.

## 2026-11-10 (hoàn thiện theo PLAN)
- **Giữ 18 hãng** trong config (thêm Nissan, Isuzu, Volkswagen, Subaru, Skoda, GAC so với 12 hãng trong plan) theo quyết định của người dùng.
- **Seed cũ bị làm sạch:** 4 giá seed của Toyota/Hyundai trước đây ghi `method: html`/`crawled_at` dù được nhập tay, nay đổi `method: manual`; vẫn là số chưa xác minh. Mẫu stub trong `catalog.json` được đánh `needs_review: true` và bỏ các `price_source_url` đoán. `body_type` chuẩn hóa về danh sách trong schema (`mini-suv`→`suv`, `crossover`→`cuv`); `origin`/`segment` của stub là nhập tay, cần người duyệt.
- **Adapter 18 hãng chưa kiểm chứng với web thật:** dùng parser HTML chung theo selector cấu hình (`config/adapters.yaml`) và test bằng fixture tự dựng. Lần chạy thử `crawl --brand toyota` trả 404 ở URL trong `brands.yaml`, nên URL/selector từng hãng phải được kiểm tra trước khi dùng cho dữ liệu thật. Không có số liệu crawl giả nào được ghi vào `data/`.
- **Crawler chỉ cập nhật mẫu đã có trong `data/`** (phân khúc/kiểu dáng là dữ liệu do người duyệt nhập, không suy đoán). Mẫu lạ chỉ vào `crawl-report.md`.
- **Giả định TCO/trả góp** (`data/config/assumptions.json`: giá xăng, điện, lãi suất, khấu hao) là giá trị mẫu để minh họa, `verified: false`, chỉnh được trên UI. Danh sách 34 tỉnh/thành sau sáp nhập 2025 viết theo hiểu biết hiện có, cần đối chiếu văn bản chính thức.
- **Hàm tính lăn bánh** dùng mức mặc định cho tỉnh chưa khai báo riêng (chỉ Hà Nội, TP.HCM có mức riêng trong dữ liệu mẫu).
- **P2 cần nguồn ngoài** (NCAP, VAMA bán chạy, triệu hồi): dựng cấu trúc dữ liệu + UI + trạng thái rỗng + validate (`data/sales/`, `data/recalls/`, `specs.safety.ncap`); chưa điền dữ liệu vì không có nguồn đã xác minh. “Quãng đường thực tế” của xe điện chỉ hiển thị số công bố và kWh/100km suy ra từ pin/quãng đường, không ước lượng thêm.
- **Chưa làm (P3):** giá xe cũ, bình luận Giscus, song ngữ.
- Hình so sánh kích thước dùng hình chữ nhật đúng tỉ lệ dài/rộng/cao, không vẽ silhouette xe.
- Lighthouse đo cục bộ (mobile, preview): Performance ≥ 98, Accessibility 100, SEO 100 cho trang chủ, dòng xe, so sánh, lăn bánh. Font Be Vietnam Pro tự host qua `@fontsource` để bỏ yêu cầu render-blocking tới Google Fonts.

## Nguồn thứ ba giaxeoto.vn (2026-11-10)
- Official sites are JS-heavy and the adapters could not be verified live, so `scripts/import_giaxeoto.py` (pickup list) and `scripts/import_giaxeoto_all.py` (every model page in the site's own `sitemap-products.xml`) import price tables and spec tables from giaxeoto.vn. robots.txt allows it; 1 request / 2 s; every record keeps its page URL + crawl date, `method: html`.
- Prices are an aggregator's, not the brands': all imported models/variants are `needs_review: true`.
- Segment is inferred (`segment_inferred: true`): from body type + length via `config/segments.yaml`, or, when the page has no dimensions, from coarse price bands (A <450tr, B <700tr, C <1 tỷ, D <1,8 tỷ, E above; pickups = D). Treat as a heuristic.
- Pages without a price table (not yet on sale / news-style pages) are skipped; trim-level pages that repeat a base model are listed in `SKIP_PAGES`.
- Spec values are filled only when a spec table exists and its column matches the variant name; everything else stays null.
- 8 non-Vietnamese-market-first brands (Lexus, Audi, BMW, Mercedes-Benz, Volvo, Land Rover, Porsche, MINI) were added with `enabled: false` (no adapter), official_site = global brand site, so the importer has somewhere to put their models.

## Kaggle "Vietnam Automobile Dataset" (bonbanh.com, MIT) (2026-11-10)
- `scripts/import_kaggle_bonbanh.py data.csv` (CSV is downloaded by hand, not committed). The rows are classified ads, mostly used cars, so **no ad price is ever written to `price_listed_vnd`**.
- Existing models: origin (CKD/CBU), seats and fuel are filled only when it is currently null and >= 80% of >= 5 listings agree; each touched variant gets a `model_meta` source record pointing at the dataset.
- New models: only non-luxury brands, >= 15 listings, with new-car ads from the newest model years; added as price-less stubs (`needs_review`, `segment_inferred` from new-car ad prices). Luxury brands are skipped because a price band cannot separate e.g. a C-Class from an S-Class. `status: on_sale` reflects the dataset snapshot, not today.
- Used-car prices/market data are not modelled (P3, out of scope).


## Logo, ảnh xe và giao diện (2026-11-10)
- Logos: `scripts/fetch_brand_logos.py` copies simple-icons SVGs (CC0 files; the marks stay trademarks of their owners and only identify the brand) and Wikimedia Commons SVGs for brands simple-icons dropped (licence + page in `public/brands/CREDITS.json`). GAC has no logo yet and keeps the initials emblem.
- Photos: `scripts/fetch_model_images.py` takes ONE exterior photo per model from Wikimedia Commons, only CC0 / public domain / CC BY / CC BY-SA, file title must contain the full model name; author + licence + Commons page are stored on the image (`credit`, `source_page`) and shown on the page. A photo can be a different generation/market than the one sold in Vietnam (e.g. an older-generation Vios); replace per model via the image record when a better one is found. Models with no suitable free photo keep the placeholder.
- Brand pages group models by body type; the site UI was redesigned as a dense red/orange "portal" layout (utility bar, search, nav strip, ranking boards, photo cards, mobile tab bar).

## Photo refresh (Wikimedia Commons)
`python -m scripts.fetch_model_images --upgrade` searches Commons (several queries, 30 hits each) and replaces a model's photo only when a free-licence exterior photo taken in 2022 or later, newer than the current one, exists. The shot date comes from Commons EXIF metadata, falling back to a year in the file name. Otherwise the old photo is kept. Unreferenced WebP files were deleted. Photos still match by model name, not by Vietnamese trim/generation.

## Interior photos
`python -m scripts.fetch_model_images --interior` appends one free-licence interior photo (type `interior`, shot 2020 or later, file name must say interior/dashboard/cabin and contain the model name) after the exterior photo, so cards and hero keep showing the exterior. Models with no suitable file stay without one (the gallery shows only what exists). Some matches are another market's trim (e.g. US Camry, Philippine Vios); check before relying on them.
