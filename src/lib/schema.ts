import { z } from 'zod';

// Mirrors data/schema/*.schema.json (exported from crawler/core/schema.py). Every spec is nullable.
const n = <T extends z.ZodTypeAny>(t: T) => t.nullable().default(null);
const num = n(z.number());

export const DimensionsSchema = z.object({
  length_mm: num, width_mm: num, height_mm: num, wheelbase_mm: num, ground_clearance_mm: num,
  curb_weight_kg: num, gross_weight_kg: num, turning_radius_m: num, seats: num, trunk_l: num, fuel_tank_l: num,
}).partial().default({});

export const EngineSchema = z.object({
  type: n(z.string()), code: n(z.string()), displacement_cc: num, cylinders: num,
  aspiration: n(z.enum(['na', 'turbo'])), fuel: n(z.enum(['xang', 'dau', 'dien', 'hybrid'])),
  power_hp: num, power_hp_original: num, power_unit_original: n(z.enum(['hp', 'ps', 'kw'])),
  power_rpm: num, torque_nm: num, torque_rpm: num,
}).partial().default({});

export const ElectricSchema = z.object({
  motor_power_kw: num, motor_torque_nm: num, battery_kwh: num, range_km: num,
  range_standard: n(z.enum(['NEDC', 'WLTP', 'CLTC'])), dc_fast_kw: num, ac_kw: num,
  battery_lease_available: n(z.boolean()),
}).partial().default({});

export const TransmissionSchema = z.object({
  type: n(z.enum(['MT', 'AT', 'CVT', 'DCT', 'eCVT', 'single_speed'])), gears: num,
}).partial().default({});

export const SafetySchema = z.object({
  airbags: num, abs: n(z.boolean()), esc: n(z.boolean()), hill_assist: n(z.boolean()),
  camera: n(z.union([z.literal(0), z.literal(1), z.literal(360)])),
  adas: n(z.array(z.enum(['acc', 'lka', 'lda', 'aeb', 'bsm', 'rcta', 'auto_high_beam']))),
  ncap: n(z.object({ org: n(z.string()), stars: n(z.number().min(0).max(5)), year: num })),
}).partial().default({});

export const ComfortSchema = z.object({
  screen_inch: num, apple_carplay: n(z.boolean()), android_auto: n(z.boolean()), sound_speakers: num,
  climate: n(z.enum(['manual', 'auto', 'dual_zone'])), sunroof: n(z.boolean()), seat_material: n(z.string()),
  power_driver_seat: n(z.boolean()), ventilated_seats: n(z.boolean()), push_start: n(z.boolean()),
}).partial().default({});

export const SpecsSchema = z.object({
  dimensions: DimensionsSchema,
  engine: EngineSchema,
  electric: ElectricSchema,
  hybrid_system_power_hp: num,
  transmission: TransmissionSchema,
  drivetrain: n(z.enum(['FWD', 'RWD', 'AWD', '4WD'])),
  chassis: z.object({
    platform: n(z.string()), construction: n(z.enum(['unibody', 'body_on_frame'])),
    suspension_front: n(z.string()), suspension_rear: n(z.string()),
    brakes_front: n(z.string()), brakes_rear: n(z.string()), steering: n(z.enum(['EPS', 'HPS'])),
  }).partial().default({}),
  wheels: z.object({ tire_size: n(z.string()), rim_inch: num }).partial().default({}),
  fuel_consumption_l100km: z.object({ combined: num, urban: num, extra_urban: num }).partial().default({}),
  safety: SafetySchema,
  comfort: ComfortSchema,
  warranty: z.object({ years: num, km: num }).partial().default({}),
}).partial().default({});

export const SourceSchema = z.object({
  field_group: z.string(), url: z.string(), crawled_at: z.string(),
  method: z.enum(['html', 'pdf', 'wayback', 'manual']),
});

export const VariantSchema = z.object({
  id: z.string(), name: z.string(), year: z.number(),
  price_listed_vnd: num, price_updated_at: n(z.string()), price_source_url: n(z.string()),
  promotion_note: n(z.string()), needs_review: z.boolean().default(false),
  specs: SpecsSchema, sources: z.array(SourceSchema).default([]),
});

export const ImageSchema = z.object({
  url_local: n(z.string()), url_original: n(z.string()), source_page: n(z.string()), credit: n(z.string()),
  width: num, height: num, type: z.enum(['exterior', 'interior', 'detail']).default('exterior'),
  color_name: n(z.string()), year: num,
});

export const ModelYearSchema = z.object({
  year: z.number(), generation: n(z.string()), facelift: z.boolean().default(false),
  launch_date_vn: n(z.string()), variants: z.array(VariantSchema).default([]), images: z.array(ImageSchema).default([]),
});

export const BODY_TYPES = ['sedan', 'hatchback', 'suv', 'cuv', 'mpv', 'pickup', 'van', 'coupe'] as const;

export const ModelSchema = z.object({
  id: z.string(), brand_id: z.string(), name: z.string(),
  body_type: z.enum(BODY_TYPES), segment: z.enum(['A', 'B', 'C', 'D', 'E', 'F']),
  segment_label: z.string(), segment_inferred: z.boolean().default(false),
  origin: n(z.enum(['CKD', 'CBU'])), origin_country: n(z.string()),
  powertrain_types: z.array(z.enum(['ice', 'hev', 'phev', 'bev'])),
  status: z.enum(['on_sale', 'discontinued', 'upcoming']),
  needs_review: z.boolean().default(false),
  model_years: z.array(ModelYearSchema).default([]),
});

export const BrandSchema = z.object({
  id: z.string(), name: z.string(), country: z.string(), logo: n(z.string()),
  official_site: z.string(), distributor_vn: n(z.string()),
});

export const PriceHistorySchema = z.object({
  model_id: z.string(),
  points: z.array(z.object({
    variant_id: z.string(), date: z.string(), price_listed_vnd: num, source_url: z.string(),
  })).default([]),
});

export const SegmentSchema = z.object({
  id: z.string(), label: z.string(), segment: z.enum(['A', 'B', 'C', 'D', 'E', 'F']), body_type: z.enum(BODY_TYPES),
});

export const SalesMonthSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/), source_url: z.string(), source_name: z.string(),
  entries: z.array(z.object({ model_id: z.string(), units: z.number().int().min(0) })).default([]),
});

export const RecallSchema = z.object({
  id: z.string(), model_id: z.string(), date: z.string(), title: z.string(), description: n(z.string()),
  affected_units: num, source_url: z.string(),
});
