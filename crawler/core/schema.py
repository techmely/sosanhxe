"""Pydantic schema shared by the crawler, validators and (via JSON Schema) the Astro site.

Every spec value is nullable: `None` means "not published / not crawled" and the UI renders
"Chưa có dữ liệu". Never fill a value with a guess.
"""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

BodyType = Literal["sedan", "hatchback", "suv", "cuv", "mpv", "pickup", "van", "coupe"]
Segment = Literal["A", "B", "C", "D", "E", "F"]
Powertrain = Literal["ice", "hev", "phev", "bev"]
Status = Literal["on_sale", "discontinued", "upcoming"]


class Base(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SourceRecord(Base):
    field_group: str
    url: str
    crawled_at: str
    method: Literal["html", "pdf", "wayback", "manual"]


class Dimensions(Base):
    length_mm: int | None = None
    width_mm: int | None = None
    height_mm: int | None = None
    wheelbase_mm: int | None = None
    ground_clearance_mm: int | None = None
    curb_weight_kg: int | None = None
    gross_weight_kg: int | None = None
    turning_radius_m: float | None = None
    seats: int | None = None
    trunk_l: int | None = None
    fuel_tank_l: float | None = None


class Engine(Base):
    type: str | None = None
    code: str | None = None
    displacement_cc: int | None = None
    cylinders: int | None = None
    aspiration: Literal["na", "turbo"] | None = None
    fuel: Literal["xang", "dau", "dien", "hybrid"] | None = None
    power_hp: float | None = None
    power_hp_original: float | None = None
    power_unit_original: Literal["hp", "ps", "kw"] | None = None
    power_rpm: int | None = None
    torque_nm: float | None = None
    torque_rpm: int | None = None


class Electric(Base):
    motor_power_kw: float | None = None
    motor_torque_nm: float | None = None
    battery_kwh: float | None = None
    range_km: int | None = None
    range_standard: Literal["NEDC", "WLTP", "CLTC"] | None = None
    dc_fast_kw: float | None = None
    ac_kw: float | None = None
    battery_lease_available: bool | None = None


class Transmission(Base):
    type: Literal["MT", "AT", "CVT", "DCT", "eCVT", "single_speed"] | None = None
    gears: int | None = None


class Chassis(Base):
    platform: str | None = None
    construction: Literal["unibody", "body_on_frame"] | None = None
    suspension_front: str | None = None
    suspension_rear: str | None = None
    brakes_front: str | None = None
    brakes_rear: str | None = None
    steering: Literal["EPS", "HPS"] | None = None


class Wheels(Base):
    tire_size: str | None = None
    rim_inch: float | None = None


class FuelConsumption(Base):
    combined: float | None = None
    urban: float | None = None
    extra_urban: float | None = None


class Ncap(Base):
    org: str | None = None
    stars: int | None = Field(default=None, ge=0, le=5)
    year: int | None = None


class Safety(Base):
    airbags: int | None = None
    abs: bool | None = None
    esc: bool | None = None
    hill_assist: bool | None = None
    camera: Literal[0, 1, 360] | None = None
    adas: list[Literal["acc", "lka", "lda", "aeb", "bsm", "rcta", "auto_high_beam"]] | None = None
    ncap: Ncap | None = None


class Comfort(Base):
    screen_inch: float | None = None
    apple_carplay: bool | None = None
    android_auto: bool | None = None
    sound_speakers: int | None = None
    climate: Literal["manual", "auto", "dual_zone"] | None = None
    sunroof: bool | None = None
    seat_material: str | None = None
    power_driver_seat: bool | None = None
    ventilated_seats: bool | None = None
    push_start: bool | None = None


class Warranty(Base):
    years: int | None = None
    km: int | None = None


class Specs(Base):
    dimensions: Dimensions = Field(default_factory=Dimensions)
    engine: Engine = Field(default_factory=Engine)
    electric: Electric = Field(default_factory=Electric)
    hybrid_system_power_hp: float | None = None
    transmission: Transmission = Field(default_factory=Transmission)
    drivetrain: Literal["FWD", "RWD", "AWD", "4WD"] | None = None
    chassis: Chassis = Field(default_factory=Chassis)
    wheels: Wheels = Field(default_factory=Wheels)
    fuel_consumption_l100km: FuelConsumption = Field(default_factory=FuelConsumption)
    safety: Safety = Field(default_factory=Safety)
    comfort: Comfort = Field(default_factory=Comfort)
    warranty: Warranty = Field(default_factory=Warranty)


class Variant(Base):
    id: str
    name: str
    year: int
    price_listed_vnd: int | None = None
    price_updated_at: str | None = None
    price_source_url: str | None = None
    promotion_note: str | None = None
    needs_review: bool = False
    specs: Specs = Field(default_factory=Specs)
    sources: list[SourceRecord] = Field(default_factory=list)


class Image(Base):
    url_local: str | None = None
    url_original: str | None = None
    source_page: str | None = None
    credit: str | None = None
    width: int | None = None
    height: int | None = None
    type: Literal["exterior", "interior", "detail"] = "exterior"
    color_name: str | None = None
    year: int | None = None


class ModelYear(Base):
    year: int
    generation: str | None = None
    facelift: bool = False
    launch_date_vn: str | None = None
    variants: list[Variant] = Field(default_factory=list)
    images: list[Image] = Field(default_factory=list)


class Model(Base):
    id: str
    brand_id: str
    name: str
    body_type: BodyType
    segment: Segment
    segment_label: str
    segment_inferred: bool = False
    origin: Literal["CKD", "CBU"] | None = None
    origin_country: str | None = None
    powertrain_types: list[Powertrain]
    status: Status
    needs_review: bool = False
    model_years: list[ModelYear] = Field(default_factory=list)


class Brand(Base):
    id: str
    name: str
    country: str
    logo: str | None = None
    official_site: str
    distributor_vn: str | None = None


class PriceHistoryPoint(Base):
    variant_id: str
    date: str
    price_listed_vnd: int | None = None
    source_url: str


class PriceHistory(Base):
    model_id: str
    points: list[PriceHistoryPoint] = Field(default_factory=list)


class SegmentDef(Base):
    id: str
    label: str
    segment: Segment
    body_type: BodyType


class SalesEntry(Base):
    model_id: str
    units: int = Field(ge=0)


class SalesMonth(Base):
    """Monthly sales (VAMA or brand-published). Entered by hand or parsed from PDF; the source is mandatory."""

    month: str = Field(pattern=r"^\d{4}-\d{2}$")
    source_url: str
    source_name: str
    entries: list[SalesEntry] = Field(default_factory=list)


class Recall(Base):
    """One recall campaign taken from an official announcement; source_url is mandatory."""

    id: str
    model_id: str
    date: str
    title: str
    description: str | None = None
    affected_units: int | None = None
    source_url: str


# Registry used by scripts/export_schema.py
EXPORTED = {
    "model": Model,
    "brand": Brand,
    "price-history": PriceHistory,
    "segment": SegmentDef,
    "sales-month": SalesMonth,
    "recall": Recall,
}
