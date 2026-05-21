// Plays CatchTheHallucination to completion: for each answer, looks one sentence up on
// the reference shelf, flags every made-up sentence, checks, then goes on.
export default async function (page, props) {
  const items = props.items ?? [];
  for (let i = 0; i < items.length; i++) {
    await page.locator('.ch .lens').first().click();
    const parts = items[i].parts ?? [];
    for (let j = 0; j < parts.length; j++) if (parts[j].fake) await page.locator(`.ch .claim[data-part="${j}"]`).click();
    await page.locator('.ch .check-answer').click();
    await page.waitForTimeout(150);
    if (i < items.length - 1) {
      await page.locator('.ch .next-answer').click();
      await page.waitForTimeout(120);
    }
  }
}
