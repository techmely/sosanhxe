from .base import HtmlAdapter


class VolkswagenAdapter(HtmlAdapter):
    """Volkswagen: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.volkswagen)."""

    brand_id = "volkswagen"
