// Plays DreamHelper to completion: picks the first choice at every step until the
// finished "My AI helper" card appears.
export default async function (page, props) {
  const steps = props.steps?.length ?? 5;
  for (let i = 0; i < steps + 2 && !(await page.locator('.dream .helper-card').count()); i++) {
    await page.locator('.dream .choice').first().click();
    await page.waitForTimeout(140);
  }
}
