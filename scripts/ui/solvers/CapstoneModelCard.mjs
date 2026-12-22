// Fills in the model card and saves it.
export default async function (page) {
  const quick = page.locator('button.quick-start');
  if (await quick.count()) await quick.click();
  await page.locator('input[data-notfor="0"]').check();
  await page.locator('input[data-oversight="0"]').check();
  const suggest = page.locator('button.use-suggestion');
  if (await suggest.count()) await suggest.click();
  else if (!(await page.locator('textarea.limits').inputValue()).trim()) await page.locator('textarea.limits').fill('It only knows words from its examples.');
  await page.locator('button.save-card').click();
  await page.locator('a.open-poster').waitFor();
}
