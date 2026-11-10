from .base import HtmlAdapter


class MitsubishiAdapter(HtmlAdapter):
    """Mitsubishi: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.mitsubishi)."""

    brand_id = "mitsubishi"
