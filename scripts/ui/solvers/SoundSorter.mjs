// Plays SoundSorter to completion: picks each feature pair in turn and tests it,
// listening to one test sound along the way.
export default async function (page, props) {
  const n = props.pairs ?? 3;
  const pairs = page.locator('.ss .pair');
  for (let i = 0; i < n; i++) {
    await pairs.nth(i).click();
    await page.waitForTimeout(80);
    await page.locator('.ss .run-test').click();
    await page.waitForTimeout(120);
  }
  await page.locator('.ss .tchip').first().click();
  await page.waitForTimeout(100);
}
