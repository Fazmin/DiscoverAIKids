// Picks the Bin Buddy starter project (unless a project is already saved).
export default async function (page) {
  if (await page.locator('.cap-problem .summary').count()) return;
  await page.locator('.tpl[data-template="recycling"]').click();
  await page.locator('input[data-why="0"]').check();
  await page.locator('button.save-project').click();
  await page.locator('.cap-problem .summary').waitFor();
}
