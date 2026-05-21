// Plays UpgradeLoop to completion: put a human check on every build, then build
// every robot. With a check on every build, no mistake gets through.
export default async function (page) {
  const gates = page.locator('.loop .gate[aria-pressed="false"]');
  for (let i = await gates.count(); i > 0; i--) {
    await gates.first().click();
    await page.waitForTimeout(60);
  }
  for (let i = 0; i < 10 && !(await page.locator('.loop .again').count()); i++) {
    await page.locator('.loop .build').click();
    await page.waitForTimeout(150);
  }
}
