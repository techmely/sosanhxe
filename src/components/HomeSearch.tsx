import { useEffect, useRef, useState } from 'preact/hooks';

declare global {
  interface Window { PagefindUI?: new (opts: Record<string, unknown>) => unknown }
}

/** Pagefind default UI. The bundle only exists after `npm run build`; in dev we fall back to a link. */
export default function HomeSearch({ base }: { base: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `${base}pagefind/pagefind-ui.css`;
    document.head.appendChild(link);
    const script = document.createElement('script');
    script.src = `${base}pagefind/pagefind-ui.js`;
    script.onload = () => {
      if (window.PagefindUI && host.current) {
        new window.PagefindUI({
          element: host.current, showSubResults: false, showImages: false, resetStyles: false,
          translations: { placeholder: 'Tìm hãng, dòng xe, phiên bản…', zero_results: 'Không tìm thấy "[SEARCH_TERM]"', clear_search: 'Xóa' },
        });
      }
    };
    script.onerror = () => setFailed(true);
    document.body.appendChild(script);
    return () => { link.remove(); script.remove(); };
  }, [base]);
  return (
    <div class="home-search" role="search">
      <div ref={host} />
      {failed && <a class="underline" href={`${base}tim-xe/`}>Mở bộ lọc tìm xe</a>}
    </div>
  );
}
