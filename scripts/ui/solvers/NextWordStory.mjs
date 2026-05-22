// Plays NextWordStory to completion.
// guess: picks the first word card in each round, then "Keep going".
// story: adds a few of Bit's word guesses (never the end card), then taps "The end".
export default async function (page, props) {
  if (props.mode === 'guess') {
    const n = props.rounds?.length ?? 0;
    for (let i = 0; i < n; i++) {
      await page.locator('.nws .word-card').first().click();
      await page.waitForTimeout(140);
      if (i < n - 1) {
        await page.locator('.nws .go-on').click();
        await page.waitForTimeout(140);
      }
    }
    return;
  }
  const goal = props.goal ?? 3;
  for (let i = 0; i < goal + 1; i++) {
    const words = page.locator('.nws .word-card[data-end="no"]');
    if (!(await words.count())) break;
    await words.first().click();
    await page.waitForTimeout(140);
  }
  if (await page.locator('.nws .end-story:not([disabled])').count()) await page.locator('.nws .end-story').click();
  else await page.locator('.nws .word-card[data-end="yes"]').first().click();
  await page.waitForTimeout(200);
}
