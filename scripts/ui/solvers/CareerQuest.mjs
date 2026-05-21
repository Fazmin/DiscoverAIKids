// Plays CareerQuest to completion: picks the first choice on every day-in-the-life
// card, opens the matches, then reads every role description.
export default async function (page, props) {
  const cards = props.cards?.length ?? 7;
  for (let i = 0; i < cards + 1 && !(await page.locator('.cq .results').count()); i++) {
    await page.locator('.cq .choice:not([disabled])').first().click();
    await page.waitForTimeout(100);
    const next = page.locator('.cq .next-card, .cq .see-results');
    await next.first().click();
    await page.waitForTimeout(180);
  }
  const tabs = page.locator('.cq .role-tab');
  for (let i = 0; i < (await tabs.count()); i++) {
    await tabs.nth(i).click();
    await page.waitForTimeout(60);
  }
}
