from .base import HtmlAdapter


class SubaruAdapter(HtmlAdapter):
    """Subaru: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.subaru)."""

    brand_id = "subaru"
