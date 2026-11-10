/** Auto-generated alt text, e.g. "Toyota Corolla Cross 2025 – ngoại thất – màu Trắng". */
export function image_alt_text(model: string, year: number, type: string, color: string | null): string {
  const kind = ({ exterior: 'ngoại thất', interior: 'nội thất', detail: 'chi tiết' } as Record<string, string>)[type] ?? type;
  return `${model} ${year} – ${kind}${color ? ` – màu ${color}` : ''}`;
}
