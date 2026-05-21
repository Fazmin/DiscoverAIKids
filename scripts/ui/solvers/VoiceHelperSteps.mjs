// Plays VoiceHelperSteps to completion: taps the four stations in order for every
// request, asking again when a request is misheard on purpose (`heard`).
const ORDER = ['wake', 'words', 'answer', 'voice'];

export default async function (page, props) {
  const requests = props.requests ?? [];
  for (let r = 0; r < requests.length; r++) {
    for (const stage of ORDER) {
      await page.locator(`.vh .station[data-stage="${stage}"]`).click();
      await page.waitForTimeout(140);
      if (stage === 'words' && requests[r].heard) {
        await page.locator('.vh .say-again').click();
        await page.waitForTimeout(140);
      }
    }
    if (r < requests.length - 1) {
      await page.locator('.vh .go-on').click();
      await page.waitForTimeout(160);
    }
  }
}
