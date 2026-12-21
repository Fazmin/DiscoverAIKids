// Runs the fairness check, adds training examples in the weaker group's words, re-runs.
const FIX = [
  ['tin of tomatoes', 'Recycle'],
  ['crisp bag', 'Landfill'],
  ['teabags and veg peelings', 'Compost'],
  ['lolly stick wrapper', 'Landfill'],
  ['rinsed drinks tin', 'Recycle'],
];
export default async function (page) {
  const quick = page.locator('button.quick-start');
  if (await quick.count()) await quick.click();
  await page.locator('button.run-fairness').click();
  await page.waitForTimeout(300);
  for (let round = 0; round < 2; round++) {
    if (!(await page.locator('.fix-input').count())) return;
    for (const [text, label] of FIX) {
      await page.locator('.fix-input').fill(text);
      await page.locator(`.fix .lab[data-label="${label}"]`).click();
      await page.locator('button.add-fix').click();
      await page.waitForTimeout(120);
    }
    await page.locator('button.run-fairness').click();
    await page.waitForTimeout(300);
  }
}
