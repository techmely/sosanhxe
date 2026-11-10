import type { APIRoute } from 'astro';
import { getAllVariants, getPriceHistory } from '../../lib/data';
import { formatVnd } from '../../lib/format';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = ({ site }) => {
  const base = new URL(import.meta.env.BASE_URL, site ?? new URL('https://techmely.github.io'));
  const items: Array<{ date: string; title: string; link: string; desc: string }> = [];
  for (const f of getAllVariants()) {
    const pts = getPriceHistory([f.variant.id]).filter((p) => p.price_listed_vnd !== null);
    const series = [...pts];
    if (f.variant.price_listed_vnd !== null && f.variant.price_updated_at && !series.some((p) => p.date === f.variant.price_updated_at)) {
      series.push({ variant_id: f.variant.id, date: f.variant.price_updated_at, price_listed_vnd: f.variant.price_listed_vnd, source_url: f.variant.price_source_url ?? '' });
    }
    series.sort((a, b) => a.date.localeCompare(b.date));
    for (let i = 1; i < series.length; i++) {
      const prev = series[i - 1].price_listed_vnd as number, cur = series[i].price_listed_vnd as number;
      if (prev === cur) continue;
      items.push({
        date: series[i].date,
        title: `${f.model.name} ${f.variant.name}: giá ${cur > prev ? 'tăng' : 'giảm'} ${formatVnd(Math.abs(cur - prev))}`,
        link: new URL(`${f.model.id}/`, base).href,
        desc: `${formatVnd(prev)} → ${formatVnd(cur)} (nguồn: ${series[i].source_url || 'chưa rõ'}). Giá niêm yết tham khảo.`,
      });
    }
  }
  items.sort((a, b) => b.date.localeCompare(a.date));
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>SoSanhXe – biến động giá xe</title><link>${base.href}</link><description>Thay đổi giá niêm yết tham khảo của các dòng xe tại Việt Nam</description><language>vi-VN</language>${items.map((i) => `<item><title>${esc(i.title)}</title><link>${i.link}</link><guid isPermaLink="false">${esc(i.link)}#${i.date}-${esc(i.title)}</guid><pubDate>${new Date(i.date).toUTCString()}</pubDate><description>${esc(i.desc)}</description></item>`).join('')}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
