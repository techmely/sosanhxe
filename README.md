# XeScope (sosanhxe)

Website phân tích và so sánh xe ô tô tại Việt Nam, ưu tiên mobile-first, chạy tĩnh trên GitHub Pages.

## Chạy local

```bash
npm ci
npm run dev
```

## Build

```bash
npm run build
```

## Test

```bash
npm test
```

## Validate dữ liệu

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r crawler/requirements.txt
npm run validate:data
```

## Crawler

```bash
python -m crawler.run --brand all --mode current
```

## Cấu trúc chính

- `config/`: brands, sources, segments, field aliases
- `data/`: dữ liệu xe, biểu phí, lịch sử và nguồn crawl
- `crawler/`: khung crawler Python
- `src/`: giao diện Astro + logic tính toán
- `scripts/`: validate, image budget, build search-index

## Thêm hãng mới

1. Thêm hãng vào `config/brands.yaml`
2. Tạo adapter mới trong `crawler/adapters/`
3. Bổ sung dữ liệu model trong `data/models/{brand}` hoặc crawl

## Override dữ liệu

Sửa tay tại `data/overrides/{brand}/{model}.yaml` để ghi đè giá trị khi crawler chưa đúng.

## Cập nhật biểu phí

Sửa `data/fees/vn-registration.json`, cập nhật `verified`, `source_url`, `effective_date` cho từng mục.
