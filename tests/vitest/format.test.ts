import { describe, expect, it } from 'vitest';
import { formatVnd, formatVndCompact } from '../../src/lib/format';

describe('format', () => {
  it('formats VND currency', () => {
    expect(formatVnd(1_150_000_000)).toBe('1.150.000.000 ₫');
  });

  it('formats compact tỷ', () => {
    expect(formatVndCompact(1_150_000_000)).toBe('1,15 tỷ');
  });

  it('handles missing values', () => {
    expect(formatVnd(null)).toBe('Chưa có dữ liệu');
  });
});
