from __future__ import annotations

import importlib

from .base import HtmlAdapter


def get_adapter_class(name: str) -> type[HtmlAdapter]:
    module = importlib.import_module(f"crawler.adapters.{name}")
    cls_name = "".join(part.capitalize() for part in name.split("_")) + "Adapter"
    return getattr(module, cls_name)
