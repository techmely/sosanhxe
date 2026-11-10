from .base import HtmlAdapter


class IsuzuAdapter(HtmlAdapter):
    """Isuzu: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.isuzu)."""

    brand_id = "isuzu"
