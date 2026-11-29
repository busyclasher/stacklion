// Shared browser helpers for the QA scripts.

/** Start a mixed Explorer dive from the landing screen. Timed by default, to match the old "Practice dive". */
export async function startPractice(page, { timed = true } = {}) {
  await page.getByRole('button', { name: 'Explorer', exact: true }).click();
  const sw = page.getByRole('switch', { name: 'Oxygen timer' });
  if ((await sw.isChecked()) !== timed) await page.locator('label.toggle', { hasText: 'Oxygen timer' }).click();
  await page.getByRole('button', { name: 'Start dive' }).click();
  await page.locator('form.question').waitFor();
}
