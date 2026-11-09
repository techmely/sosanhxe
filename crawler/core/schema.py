from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class SourceRecord(BaseModel):
    field_group: str
    url: str
    crawled_at: str
    method: Literal["html", "pdf", "wayback", "manual"]


class Transmission(BaseModel):
    type: Literal["MT", "AT", "CVT", "DCT", "eCVT", "single_speed"] | None = None
    gears: int | None = None


class Specs(BaseModel):
    transmission: Transmission = Field(default_factory=Transmission)


class Variant(BaseModel):
    id: str
    name: str
    year: int
    price_listed_vnd: int | None = None
    price_updated_at: str | None = None
    price_source_url: str | None = None
    promotion_note: str | None = None
    specs: Specs = Field(default_factory=Specs)
    sources: list[SourceRecord] = Field(default_factory=list)
