import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { image_alt_text } from '../lib/imagealt';
import type { CarImage } from '../lib/types';

interface Props { modelName: string; years: Array<{ year: number; images: CarImage[] }>; base: string }

export default function Gallery({ modelName, years, base }: Props) {
  const withImages = years.filter((y) => y.images.length);
  const [year, setYear] = useState(withImages.at(-1)?.year ?? years.at(-1)?.year ?? 0);
  const [color, setColor] = useState<string>('');
  const [open, setOpen] = useState<number | null>(null);
  const touchX = useRef<number | null>(null);

  const all = years.find((y) => y.year === year)?.images ?? [];
  const colors = useMemo(() => [...new Set(all.map((i) => i.color_name).filter((c): c is string => !!c))], [all]);
  const shown = color ? all.filter((i) => i.color_name === color) : all;
  const src = (i: CarImage) => i.url_local ? `${base}${i.url_local}` : i.url_original ?? '';
  const thumb = (i: CarImage) => (i.url_local ? `${base}${i.url_local.replace(/-1200\.webp$/, '-400.webp')}` : i.url_original ?? '');

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight') setOpen((o) => (o === null ? o : (o + 1) % shown.length));
      if (e.key === 'ArrowLeft') setOpen((o) => (o === null ? o : (o - 1 + shown.length) % shown.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, shown.length]);

  if (!all.length && !withImages.length) {
    return <div class="panel text-sm text-slate-600" role="status">Chưa có ảnh cho dòng xe này. Ảnh sẽ được bổ sung sau khi crawler lấy được ảnh chính thức kèm nguồn.</div>;
  }
  const alt = (i: CarImage) => image_alt_text(modelName, i.year ?? year, i.type, i.color_name);
  const go = (d: number) => setOpen((o) => (o === null ? o : (o + d + shown.length) % shown.length));
  return (
    <section aria-label="Thư viện ảnh">
      <div class="mb-3 flex flex-wrap gap-2">
        {years.filter((y) => y.images.length).map((y) => <button key={y.year} type="button" class={`chip ${y.year === year ? 'chip-on' : ''}`} onClick={() => { setYear(y.year); setColor(''); }}>{y.year}</button>)}
        {colors.map((c) => <button key={c} type="button" class={`chip ${c === color ? 'chip-on' : ''}`} onClick={() => setColor(color === c ? '' : c)}>{c}</button>)}
      </div>
      <div class="gallery-grid">
        {shown.map((img, i) => (
          <figure key={src(img)}>
            <button type="button" class="block w-full overflow-hidden rounded-lg" onClick={() => setOpen(i)} aria-label={`Phóng to: ${alt(img)}`}>
              <img src={thumb(img)} alt={alt(img)} loading="lazy" width={400} height={Math.round(400 * ((img.height ?? 3) / (img.width ?? 4)))} class="aspect-[4/3] w-full object-cover transition-transform hover:scale-105" />
            </button>
            {img.credit && <figcaption class="data-note mt-1">{img.credit}{img.source_page ? <> · <a class="underline" href={img.source_page} rel="noopener noreferrer">nguồn</a></> : null}</figcaption>}
          </figure>
        ))}
      </div>
      {open !== null && shown[open] && (
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label="Xem ảnh lớn"
          onClick={() => setOpen(null)} onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => { if (touchX.current !== null) { const dx = e.changedTouches[0].clientX - touchX.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); touchX.current = null; } }}>
          <img src={src(shown[open])} alt={alt(shown[open])} class="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
          <button type="button" class="btn absolute right-4 top-4" onClick={() => setOpen(null)}>Đóng ✕</button>
          <button type="button" class="btn absolute left-3 top-1/2" aria-label="Ảnh trước" onClick={(e) => { e.stopPropagation(); go(-1); }}>‹</button>
          <button type="button" class="btn absolute right-3 top-1/2" aria-label="Ảnh sau" onClick={(e) => { e.stopPropagation(); go(1); }}>›</button>
        </div>
      )}
    </section>
  );
}
