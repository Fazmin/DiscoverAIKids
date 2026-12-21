// Plays BiasAudit to completion: answers the two audit questions (Riverside is missed
// more; the robotics kit is the proxy), then tries all three fixes.
export default async function (page) {
  const root = page.locator('.audit');
  await root.locator('.audit-group[data-group="1"]').click();
  await page.waitForTimeout(120);
  await root.locator('.audit-proxy[data-feature="kit"]').click();
  await page.waitForTimeout(120);
  await root.locator('[data-fix="rebalance"]').click();
  await page.waitForTimeout(100);
  await root.locator('[data-fix="dropKit"]').click();
  await page.waitForTimeout(100);
  // Nudge the threshold with the keyboard, as a child might.
  const slider = root.locator('input.t-both');
  await slider.focus();
  await slider.press('ArrowRight');
  await page.waitForTimeout(150);
}
