// Plays FeedLoop to completion.
// watch: steps one day, then plays the rest and waits for the last day.
// control: follows science, music and art (the pretend viewer's other interests),
//          which keeps all of them in the feed on the last day.

export default async function (page, props) {
  const root = page.locator('.feed-loop');
  if (props.mode === 'control') {
    for (const t of [1, 2, 3]) {
      await root.locator(`.follow[data-topic="${t}"]`).click();
      await page.waitForTimeout(80);
    }
    return;
  }
  const days = await root.getAttribute('data-days');
  await root.locator('.next-day').click();
  await root.locator('.play-all').click();
  await page.locator(`.feed-loop[data-day="${days}"]`).waitFor({ timeout: 30000 });
}
