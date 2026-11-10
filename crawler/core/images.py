"""Image pipeline: resize to 1200/400 px wide, WebP q75, strip EXIF, content-hash filenames."""
from __future__ import annotations

import hashlib
import io
from pathlib import Path

from PIL import Image

LARGE, THUMB, QUALITY = 1200, 400, 75


def _resize(img: Image.Image, width: int) -> Image.Image:
    if img.width <= width:
        return img.copy()
    return img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)


def _webp(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    # Saving a fresh RGB image without passing exif drops all metadata.
    img.convert("RGB").save(buf, format="WEBP", quality=QUALITY, method=6)
    return buf.getvalue()


def process_image(data: bytes, out_root: Path, brand: str, model: str, year: int) -> dict:
    """Write {hash}-1200.webp and {hash}-400.webp; return paths relative to `public/` plus size."""
    src = Image.open(io.BytesIO(data))
    src.load()
    digest = hashlib.sha256(data).hexdigest()[:16]
    folder = out_root / "img" / brand / model / str(year)
    folder.mkdir(parents=True, exist_ok=True)
    large, thumb = _resize(src, LARGE), _resize(src, THUMB)
    (folder / f"{digest}-{LARGE}.webp").write_bytes(_webp(large))
    (folder / f"{digest}-{THUMB}.webp").write_bytes(_webp(thumb))
    rel = f"img/{brand}/{model}/{year}/{digest}"
    return {"url_local": f"{rel}-{LARGE}.webp", "thumb_local": f"{rel}-{THUMB}.webp", "width": large.width, "height": large.height}


def image_alt(brand_model: str, year: int, kind: str, color: str | None) -> str:
    label = {"exterior": "ngoại thất", "interior": "nội thất", "detail": "chi tiết"}.get(kind, kind)
    return f"{brand_model} {year} – {label}" + (f" – màu {color}" if color else "")


def pick_images(records: list, *, ext_max: int = 3, int_max: int = 2, color_max: int = 6) -> list:
    """Apply per-model-year limits: 3 exterior, 2 interior, 1 per colour (max 6)."""
    ext = [r for r in records if r.type == "exterior" and not r.color_name][:ext_max]
    inter = [r for r in records if r.type == "interior"][:int_max]
    colours, seen = [], set()
    for r in records:
        if r.color_name and r.color_name not in seen and len(colours) < color_max:
            seen.add(r.color_name)
            colours.append(r)
    return ext + inter + colours
