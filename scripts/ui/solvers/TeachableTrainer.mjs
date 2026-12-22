// Plays TeachableTrainer to completion: tests the starting model once, then adds every
// drawing in the drawers to the training set and tests again.
export default async function (page) {
  await page.locator('.tt .run-test').click();
  await page.waitForTimeout(150);
  const off = page.locator('.tt .thumb[aria-pressed="false"]');
  for (let n = await off.count(); n > 0; n = await off.count()) {
    await off.first().click();
    await page.waitForTimeout(30);
  }
  await page.locator('.tt .run-test').click();
  await page.waitForTimeout(200);
}
