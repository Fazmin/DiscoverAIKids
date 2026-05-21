// Plays DeepfakeDetective to completion: on each card it checks the source, the
// credentials and other reports, marks the key evidence as convincing, gives the
// right verdict, checks it, and moves on.
export default async function (page, props) {
  const root = page.locator('.dd');
  const cards = props.cards ?? [];
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    await page.locator(`.dd[data-card="${i}"]`).waitFor();
    for (const k of ['source', 'credentials', 'reports']) {
      const btn = root.locator(`.reveal-${k}`);
      if (await btn.count()) await btn.click();
    }
    for (const k of card.key) await root.locator(`.ev-${k} .convince`).click();
    await root.locator(`.verdict.v-${card.answer}`).click();
    await root.locator('.check-btn').click();
    await page.locator('.dd[data-solved="yes"]').waitFor();
    if (i < cards.length - 1) await root.locator('.next-card').click();
    await page.waitForTimeout(60);
  }
  await page.locator('.dd[data-done="yes"]').waitFor();
}
