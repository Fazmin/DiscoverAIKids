// Plays ShapeHunt to completion: flips the edge finder on and off, then taps corners
// until enough are found.
export default async function (page) {
  const root = page.locator('.shape-hunt');
  await root.locator('.edge-toggle').click();
  await page.waitForTimeout(150);
  await root.locator('.edge-toggle').click();
  const n = await root.locator('.corner-spot').count();
  for (let i = 0; i < n; i++) {
    if (await page.locator('.shape-hunt[data-done="yes"]').count()) break;
    await root.locator(`.corner-spot[data-corner="${i}"]`).click();
    await page.waitForTimeout(60);
  }
  await page.locator('.shape-hunt[data-done="yes"]').waitFor();
}
