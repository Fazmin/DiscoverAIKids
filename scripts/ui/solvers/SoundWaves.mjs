// Plays SoundWaves to completion: taps every sound card, starts the matching game,
// then picks the right wave in each round.
const ALL = ['clap', 'whistle', 'drum', 'hum'];

export default async function (page, props) {
  const sounds = props.sounds?.length ? props.sounds : ALL;
  const rounds = props.rounds?.length ? props.rounds : ['whistle', 'clap', 'drum'];
  for (const k of sounds) {
    await page.locator(`.sw .sound-card[data-sound="${k}"]`).click();
    await page.waitForTimeout(120);
  }
  await page.locator('.sw .start-match').click();
  await page.waitForTimeout(150);
  for (let i = 0; i < rounds.length; i++) {
    await page.locator(`.sw .wave-choice[data-sound="${rounds[i]}"]`).click();
    await page.waitForTimeout(150);
    if (i < rounds.length - 1) {
      await page.locator('.sw .go-on').click();
      await page.waitForTimeout(150);
    }
  }
}
