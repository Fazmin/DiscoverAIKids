// Plays WakeWordGame to completion: for each phrase (shown in authored order), taps
// "Wake up!" or "Stay asleep" correctly, then "Keep going".
export default async function (page, props) {
  const phrases = props.phrases ?? [];
  for (let i = 0; i < phrases.length; i++) {
    await page.locator(phrases[i].wake ? '.ww .choice-wake' : '.ww .choice-sleep').click();
    await page.waitForTimeout(140);
    if (i < phrases.length - 1) {
      await page.locator('.ww .go-on').click();
      await page.waitForTimeout(140);
    }
  }
}
