// Plays LostRobot to completion: in each round it takes a reading, then follows
// "Suggest a move" and reads again until the robot has found itself.

export default async function (page, props) {
  const root = page.locator('.lost');
  const rounds = Array.isArray(props.rounds) && props.rounds.length ? props.rounds.length : 2;
  for (let r = 0; r < rounds; r++) {
    await page.locator(`.lost[data-round="${r}"]`).waitFor();
    await root.locator('.sense-btn').click();
    for (let i = 0; i < 40 && !(await page.locator('.lost[data-located="true"]').count()); i++) {
      await root.locator('.tip-btn').click();
      await root.locator('.move.tip').click();
      await root.locator('.sense-btn').click();
      await page.waitForTimeout(60);
    }
    if (r < rounds - 1) await root.locator('.next-round').click();
  }
  await page.locator('.lost[data-finished="true"]').waitFor({ timeout: 5000 });
}
