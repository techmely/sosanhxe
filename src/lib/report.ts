export const REPO_URL = 'https://github.com/techmely/sosanhxe';

/** Pre-filled GitHub issue form link ("Báo sai dữ liệu"). */
export function reportUrl(modelId: string, field = '', detail = ''): string {
  const p = new URLSearchParams({ template: 'bao-sai-du-lieu.yml', title: `[Dữ liệu] ${modelId}`, model: modelId });
  if (field) p.set('field', field);
  if (detail) p.set('detail', detail);
  return `${REPO_URL}/issues/new?${p.toString()}`;
}
