// Plays RealOrFake to completion: in each picture, tap every clue spot, then
// decide "Fake" if there were clues and "Real" if there were none.
export default async function (page, props) {
  const count = props.scenes?.length ?? 5;
  for (let s = 0; s < count; s++) {
    const clues = page.locator('.detective .spot[data-clue]');
    const n = await clues.count();
    for (let i = 0; i < n; i++) {
      await clues.nth(i).click();
      await page.waitForTimeout(80);
    }
    await page.locator(n > 0 ? '.detective .v-fake' : '.detective .v-real').click();
    await page.waitForTimeout(150);
    if (s < count - 1) {
      await page.locator('.detective .next-pic').click();
      await page.waitForTimeout(150);
    }
  }
}
