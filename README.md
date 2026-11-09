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

Các URL hãng và mẫu xe dùng dạng ngắn, ví dụ:

```text
/sosanhxe/hyundai/
/sosanhxe/toyota-corolla-cross/
```

Route hãng đầy đủ `/sosanhxe/hang/hyundai/` và route mẫu xe cũ `/sosanhxe/xe/toyota-corolla-cross/` vẫn được sinh để tương thích các liên kết đã tồn tại.

GitHub Pages project site hiện được phục vụ tại `https://techmely.github.io/sosanhxe/`. Muốn dùng `/sosanhxehang/` phải đổi tên repository thành `sosanhxehang` hoặc cấu hình custom domain; chỉ đổi `base` trong Astro là không đủ.

## SEO và nhận diện

- Logo XeScope, favicon và ảnh chia sẻ mạng xã hội nằm trong `public/`.
- Mỗi trang có title, description, canonical URL, Open Graph, Twitter Card và dữ liệu có cấu trúc JSON-LD.
- `sitemap.xml` và `robots.txt` được sinh tự động khi build, luôn dùng đúng base path của GitHub Pages.
- Logo hãng được hiển thị bằng các brand mark SVG nội bộ, không phụ thuộc ảnh hotlink từ website bên thứ ba.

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
- `data/`: dữ liệu xe, biểu phí, lịch sử và nguồn crawl. Danh mục mẫu xe seed bổ sung nằm tại `data/models/catalog.json`.
- `crawler/`: khung crawler Python
- `src/`: giao diện Astro + logic tính toán
- `scripts/`: validate, image budget, build search-index

## Thêm hãng mới

1. Thêm hãng vào `config/brands.yaml` và `data/brands.json`
2. Tạo adapter mới trong `crawler/adapters/`
3. Bổ sung dữ liệu model trong `data/models/{brand}` hoặc `data/models/catalog.json`, hoặc crawl

## Override dữ liệu

Sửa tay tại `data/overrides/{brand}/{model}.yaml` để ghi đè giá trị khi crawler chưa đúng.

## Cập nhật biểu phí

Sửa `data/fees/vn-registration.json`, cập nhật `verified`, `source_url`, `effective_date` cho từng mục.
