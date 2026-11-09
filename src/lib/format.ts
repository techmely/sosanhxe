export const VND_FORMATTER = new Intl.NumberFormat('vi-VN');

export function formatVnd(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'Chưa có dữ liệu';
  }

  return `${VND_FORMATTER.format(Math.round(value))} ₫`;
}

export function formatVndCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'Chưa có dữ liệu';
  }

  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2).replace('.', ',')} tỷ`;
  }
  if (abs >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(0).replace('.', ',')} triệu`;
  }
  return formatVnd(value);
}
