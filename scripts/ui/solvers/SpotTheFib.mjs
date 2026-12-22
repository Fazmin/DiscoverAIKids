// Plays SpotTheFib to completion: taps the made-up answer in every round.
export default async function (page, props) {
  const n = props.rounds?.length ?? 0;
  for (let i = 0; i < n; i++) {
    await page.locator('.fib .answer[data-fib="yes"]').click();
    await page.waitForTimeout(140);
    if (i < n - 1) {
      await page.locator('.fib .go-on').click();
      await page.waitForTimeout(160);
    }
  }
}
