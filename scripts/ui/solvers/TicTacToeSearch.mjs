// Plays TicTacToeSearch to completion: one game against each of two look-aheads,
// always taking the first free square (the result doesn't matter).
export default async function (page, props) {
  const root = page.locator('.ttt');
  const depths = props.depths ?? [1, 2, 4, 9];
  const games = Math.max(2, props.gamesNeeded ?? 2);
  for (let g = 0; g < games; g++) {
    if (g > 0) await root.locator('.new-game').click();
    const d = g % 2 === 0 ? depths[0] : depths[depths.length - 1];
    await root.locator(`.depth.d${d}`).click();
    for (let turn = 0; turn < 6; turn++) {
      await page.locator('.ttt[data-state="you"], .ttt[data-state="over"]').first().waitFor({ timeout: 10000 });
      if (await page.locator('.ttt[data-state="over"]').count()) break;
      await root.locator('.cell:not([disabled])').first().click();
      await page.waitForTimeout(60);
    }
    await page.locator('.ttt[data-state="over"]').waitFor({ timeout: 10000 });
  }
}
