// Plays GridWorldRobot to completion. Learn mode: trains at top speed until the best
// route reaches the goal, then trains a little more with a second ε. Rewards mode: trains,
// then makes the coin respawn and worth more than the goal, and retrains until the robot
// finds the loophole (it farms the coin forever).
export default async function (page, props) {
  const root = page.locator('.gw');
  const play = root.locator('.play-btn');
  await root.locator('input.speed').fill('5');
  if (props.mode === 'rewards') {
    await play.click();
    await page.waitForTimeout(300);
    await play.click();
    await root.locator('input.r-respawn').check();
    await root.locator('input.r-coin').fill('12');
    await root.locator('input.r-coin').dispatchEvent('change');
    await play.click();
    await page.locator('.gw[data-done="yes"][data-outcome="farming"]').waitFor({ timeout: 30000 });
  } else {
    await play.click();
    await page.locator('.gw[data-outcome="goal"]').waitFor({ timeout: 30000 });
    await root.locator('input.epsilon').fill('0.1');
    await page.locator('.gw[data-done="yes"]').waitFor({ timeout: 30000 });
  }
  await play.click();
  await page.waitForTimeout(100);
}
