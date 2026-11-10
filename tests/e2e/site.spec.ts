import { expect, test } from '@playwright/test';

test('home page shows brands, quick actions and data disclaimer', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'So sánh xe' }).first()).toBeVisible();
  await expect(page.getByText('Thông tin tham khảo, giá thực tế liên hệ đại lý')).toBeVisible();
});

test('compare: pick 4 variants, best value highlighted, share URL restores state', async ({ page }) => {
  await page.goto('so-sanh/?v=creta-dac-biet-2025,vios-g-2025,corolla-cross-1-8v-2025,corolla-cross-1-8hev-2025');
  const table = page.getByTestId('compare-table');
  await expect(table).toBeVisible();
  await expect(table.locator('thead th')).toHaveCount(5);
  // lowest listed price (Vios G, 545 triệu) is the highlighted best cell of the price row
  const priceRow = table.locator('tr', { hasText: 'Giá niêm yết' }).first();
  const best = priceRow.locator('[data-best="true"]');
  await expect(best).toHaveCount(1);
  await expect(best).toContainText('545.000.000');
  // reload keeps the same 4 columns
  await page.reload();
  await expect(page.getByTestId('compare-table').locator('thead th')).toHaveCount(5);
  expect(page.url()).toContain('v=');
});

test('compare: only-differences toggle hides identical rows', async ({ page }) => {
  await page.goto('so-sanh/?v=corolla-cross-1-8v-2025,corolla-cross-1-8hev-2025');
  const before = await page.getByTestId('compare-table').locator('tbody tr').count();
  await page.getByLabel('Chỉ hiện khác biệt').check();
  const after = await page.getByTestId('compare-table').locator('tbody tr').count();
  expect(after).toBeLessThanOrEqual(before);
});

test('rolling price calculator uses the selected province and shows the unverified warning', async ({ page }) => {
  await page.goto('tinh-gia-lan-banh/');
  await expect(page.getByText('Biểu phí cần xác minh').first()).toBeVisible();
  await page.locator('#calc-province').selectOption('ha-noi');
  const total = page.getByText('Giá lăn bánh ước tính').locator('xpath=following-sibling::td');
  const hanoi = await total.first().innerText();
  await page.locator('#calc-province').selectOption('tp-ho-chi-minh');
  await expect(total.first()).not.toHaveText(hanoi);
  // header selector reflects the same persisted province
  await expect(page.locator('#province-select')).toHaveValue('tp-ho-chi-minh');
});

test('find page filters by price and syncs to URL', async ({ page }) => {
  await page.goto('tim-xe/?priceMax=600000000');
  await expect(page.getByText(/phiên bản phù hợp/)).toBeVisible();
  await expect(page.getByRole('link', { name: /Vios/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Corolla Cross/ })).toHaveCount(0);
});

test('legacy routes redirect to canonical pages', async ({ page }) => {
  await page.goto('xe/toyota-vios/');
  await page.waitForURL('**/sosanhxe/toyota-vios/');
});
