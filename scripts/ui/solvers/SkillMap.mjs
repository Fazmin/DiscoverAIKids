// Plays SkillMap to completion: one interest, the first three skills, the first step
// for each, then "Make my map". It never presses Print (that opens a dialog).
export default async function (page, props) {
  const min = props.minSkills ?? 3;
  await page.locator('.sm .interest').first().click();
  await page.locator('.sm .go-skills').click();
  await page.waitForTimeout(150);
  for (let i = 0; i < min; i++) {
    await page.locator('.sm .skill[aria-pressed="false"]').first().click();
    await page.waitForTimeout(60);
  }
  await page.locator('.sm .go-steps').click();
  await page.waitForTimeout(150);
  const rows = page.locator('.sm .row');
  for (let i = 0; i < (await rows.count()); i++) {
    await rows.nth(i).locator('.opt').first().click();
    await page.waitForTimeout(60);
  }
  await page.locator('.sm .go-map').click();
  await page.waitForTimeout(250);
}
