// Plays PerspectivesWall to completion: reads every view, picks a stance, ranks one
// reason from each of the first two views (moving the second to the top), and posts.
export default async function (page) {
  for (let i = 0; i < 6 && (await page.locator('.pw .reveal').count()); i++) {
    await page.locator('.pw .reveal').first().click();
    await page.waitForTimeout(100);
  }
  await page.locator('.pw .to-mine').click();
  await page.waitForTimeout(150);
  await page.locator('.pw .stance-btn').first().click();
  await page.locator('.pw .col').nth(0).locator('.reason').first().click();
  await page.locator('.pw .col').nth(1).locator('.reason').first().click();
  await page.locator('.pw .ranked .up').nth(1).click();
  await page.waitForTimeout(100);
  await page.locator('.pw .post').click();
  await page.waitForTimeout(200);
}
