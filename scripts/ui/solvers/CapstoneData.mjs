// Adds three examples of the student's own, one per label (duplicates are skipped by the app).
const OWN = [
  ['empty juice carton', 'Recycle'],
  ['melon rind', 'Compost'],
  ['broken crayon', 'Landfill'],
];
export default async function (page) {
  const quick = page.locator('button.quick-start');
  if (await quick.count()) await quick.click();
  for (const [text, label] of OWN) {
    await page.locator('.example-input').fill(text);
    await page.locator(`.add .lab[data-label="${label}"]`).click();
    await page.locator('button.add-example').click();
    await page.waitForTimeout(150);
  }
}
