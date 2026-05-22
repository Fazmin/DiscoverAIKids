// Plays RoverRescue to completion: for each crater field it runs the starting rules
// (which bump or stop), asks for a tip, taps the glowing rule buttons, and runs again.
export default async function (page, props) {
  const root = page.locator('.rover-rescue');
  const levels = props.levels ?? [];
  const settled = () => page.locator('.rover-rescue:not([data-status="running"])').waitFor({ timeout: 40000 });
  for (let i = 0; i < levels.length; i++) {
    await page.locator(`.rover-rescue[data-level="${i}"]`).waitFor();
    await root.locator('.run-btn').click();
    await settled();
    if (!(await page.locator('.rover-rescue[data-status="goal"]').count())) {
      await root.locator('.tip-btn').click();
      const tips = root.locator('.opt.tip');
      const n = await tips.count();
      for (let k = 0; k < n; k++) await tips.nth(k).click();
      await root.locator('.run-btn').click();
      await page.locator('.rover-rescue[data-status="goal"]').waitFor({ timeout: 40000 });
    }
    if (i < levels.length - 1) await root.locator('.next-level').click();
  }
}
