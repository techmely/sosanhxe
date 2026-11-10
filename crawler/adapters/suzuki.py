from .base import HtmlAdapter


class SuzukiAdapter(HtmlAdapter):
    """Suzuki: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.suzuki)."""

    brand_id = "suzuki"
