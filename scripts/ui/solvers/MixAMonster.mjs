// Plays MixAMonster to completion: picks the first head, body, legs, colour and name,
// then taps "Make my monster".
export default async function (page) {
  for (const slot of ['head', 'body', 'legs', 'color', 'name']) {
    await page.locator(`.mm .tab[data-tab="${slot}"]`).click();
    await page.waitForTimeout(80);
    await page.locator(`.mm .part-option[data-part="${slot}"]`).first().click();
    await page.waitForTimeout(100);
  }
  await page.locator('.mm .make-btn').click();
  await page.waitForTimeout(250);
}
