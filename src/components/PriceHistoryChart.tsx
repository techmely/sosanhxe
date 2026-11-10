import { useEffect, useRef } from 'preact/hooks';

export interface Series { label: string; points: Array<{ date: string; price: number }> }

const COLORS = ['#1769e0', '#e11d48', '#16a34a', '#d97706', '#7c3aed', '#0891b2'];

export default function PriceHistoryChart({ series }: { series: Series[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const usable = series.filter((s) => s.points.length >= 2);
  useEffect(() => {
    if (!ref.current || !usable.length) return;
    let chart: { destroy(): void } | undefined;
    import('chart.js/auto').then(({ default: Chart }) => {
      if (!ref.current) return;
      chart = new Chart(ref.current, {
        type: 'line',
        data: {
          datasets: usable.map((s, i) => ({
            label: s.label, data: s.points.map((p) => ({ x: p.date, y: p.price })), borderColor: COLORS[i % COLORS.length],
            backgroundColor: COLORS[i % COLORS.length], stepped: true, pointRadius: 3,
          })),
        },
        options: {
          parsing: false, scales: { x: { type: 'category' }, y: { ticks: { callback: (v) => `${(Number(v) / 1e6).toFixed(0)} tr` } } },
          plugins: { legend: { position: 'bottom' } },
        },
      });
    });
    return () => chart?.destroy();
  }, [JSON.stringify(usable)]);
  if (!usable.length) {
    return <p class="text-sm text-slate-500">Chưa có lịch sử giá (cần ít nhất 2 mốc giá có nguồn). Dữ liệu sẽ được bổ sung khi chạy crawl lịch sử.</p>;
  }
  return <canvas ref={ref} role="img" aria-label="Biểu đồ lịch sử giá niêm yết" />;
}
