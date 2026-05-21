// Plays Pathfinder to completion: for each required search, choose it and press
// "Run to end", then wait until it reaches the goal.
export default async function (page, props) {
  const root = page.locator('.pf');
  const offered = props.algorithms ?? ['bfs', 'dfs'];
  const required = props.require ?? offered;
  for (const a of required) {
    await root.locator(`.algo[data-algo="${a}"]`).click();
    await page.waitForTimeout(80);
    await root.locator('.end-btn').click();
    await page.locator(`.pf[data-algo="${a}"][data-status="found"]`).waitFor({ timeout: 10000 });
    await page.waitForTimeout(150);
  }
}
