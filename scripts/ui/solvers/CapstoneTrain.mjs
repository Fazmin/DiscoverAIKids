// Trains the model, then asks it about one new sentence.
export default async function (page) {
  const quick = page.locator('button.quick-start');
  if (await quick.count()) await quick.click();
  await page.locator('button.train-btn').click();
  await page.locator('.acc').waitFor();
  await page.locator('.try-input').fill('plastic bottle from lunch');
  await page.locator('button.try-btn').click();
  await page.waitForTimeout(200);
}
