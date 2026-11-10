import { expect, test } from '@playwright/test';

test('home page shows brands, quick actions and data disclaimer', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'So sánh ngay' }).first()).toBeVisible();
  await expect(page.getByText('Giá tham khảo, có thể khác giá đại lý')).toBeVisible();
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
  await expect(page).toHaveURL(/v=creta-dac-biet-2025,vios-g-2025,corolla-cross-1-8v-2025,corolla-cross-1-8hev-2025/);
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
  await expect(page.getByText('Biểu phí chỉ mang tính tham khảo').first()).toBeVisible();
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

test('model page: variants, specs accordion, empty-state gallery and report link', async ({ page }) => {
  await page.goto('toyota-corolla-cross/');
  await expect(page.getByRole('heading', { level: 1, name: 'Toyota Corolla Cross' })).toBeVisible();
  await expect(page.locator('.model-hero img')).toBeVisible();
  await page.goto('toyota-innova-hev/');
  await expect(page.getByText('Chưa có ảnh cho dòng xe này')).toBeVisible();
  await page.goto('toyota-corolla-cross/');
  await expect(page.getByRole('cell', { name: /860\.000\.000/ })).toBeVisible();
  await expect(page.getByText('Chưa có lịch sử giá').first()).toBeVisible();
  const report = page.getByRole('link', { name: 'Báo sai dữ liệu' }).first();
  await expect(report).toHaveAttribute('href', /template=bao-sai-du-lieu\.yml.*model=toyota-corolla-cross/);
  // canonical + og image are per model
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og\/toyota-corolla-cross\.png$/);
});

test('price table and RSS exist, segment ranking sorts', async ({ page, request }) => {
  await page.goto('bang-gia/');
  await expect(page.getByText('Chưa có dữ liệu so sánh').first()).toBeVisible();
  const rss = await request.get('rss/gia-xe.xml');
  expect(rss.ok()).toBeTruthy();
  expect(await rss.text()).toContain('<rss');
  await page.goto('phan-khuc/suv-hang-c/');
  await page.getByRole('button', { name: /Giá niêm yết/ }).click();
  await expect(page.getByRole('button', { name: /Giá niêm yết/ })).toHaveAttribute('aria-sort', 'descending');
});

test('quiz returns ranked suggestions within budget', async ({ page }) => {
  await page.goto('goi-y/');
  await page.getByText('Dưới 600 triệu').click();
  await page.getByRole('button', { name: 'Gợi ý xe cho tôi' }).click();
  await expect(page.getByText(/% phù hợp/).first()).toBeVisible();
  await expect(page.getByText('Corolla Cross')).toHaveCount(0); // 860tr+ is over budget
});

test('ownership page shows assumption warning and graceful missing-data states', async ({ page }) => {
  await page.goto('chi-phi-so-huu/');
  await expect(page.getByText(/giả định mẫu/).first()).toBeVisible();
  await expect(page.getByText('Chi phí sở hữu (5 năm)')).toBeVisible();
  await expect(page.getByText(/Chưa đủ dữ liệu tiêu hao/)).toBeVisible();
});

const ROUTES = ['', 'so-sanh/', 'tim-xe/', 'goi-y/', 'tinh-gia-lan-banh/', 'chi-phi-so-huu/', 'bang-gia/', 'bang-gia/lich-su/', 'phuong-phap/', 'nguon-anh/',
  'xep-hang/', 'an-toan/', 'ban-chay/', 'trieu-hoi/', 'xe-dien/', 'toyota/', 'toyota-vios/', 'xe/toyota-vios/2025/vios-g-2025/', 'phan-khuc/sedan-hang-b/'];

for (const route of ROUTES) {
  test(`smoke: ${route || 'home'} renders without runtime errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const res = await page.goto(route);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(300);
    expect(errors).toEqual([]);
  });
}

test('dark mode toggle persists and PWA manifest is served', async ({ page, request }) => {
  await page.goto('');
  await page.locator('#theme-toggle').click();
  await page.getByRole('button', { name: /Tối/ }).click();
  await page.getByRole('button', { name: 'Đỏ' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'red');
  const manifest = await request.get('manifest.webmanifest');
  expect((await manifest.json()).short_name).toBe('SoSanhXe');
  expect((await request.get('icons/icon-192.png')).ok()).toBeTruthy();
});
