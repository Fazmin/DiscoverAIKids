// Plays BuildARecommender to completion.
// similar: looks at another person, opens three predictions for Ana, then changes Ben's
//          rating of a show and watches Ana's prediction move.
// objective: slides the objective to "time watched", then to "variety".

export default async function (page, props) {
  const root = page.locator('.rec2');
  if (props.mode === 'objective') {
    const slider = root.locator('input.variety');
    await slider.fill('0');
    await page.waitForTimeout(100);
    await slider.fill('1');
    await page.waitForTimeout(100);
    return;
  }
  await root.locator('.who[data-user="1"]').click();
  await root.locator('.who[data-user="0"]').click();
  const preds = root.locator('.cell.pred');
  for (let i = 0; i < 3; i++) {
    await preds.nth(i).click();
    await page.waitForTimeout(80);
  }
  await root.locator('.cell[data-u="1"][data-s="1"]').click();
  await root.locator('.star[data-stars="2"]').click();
  await page.waitForTimeout(100);
}
