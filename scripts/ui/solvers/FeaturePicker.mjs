// Plays FeaturePicker to completion: try a few feature pairs, ending with two
// strong ones (weight and snout length), as a student comparing experiments would.
export default async function (page) {
  const root = page.locator('.fp');
  const picks = [
    ['x', 'weight'],
    ['y', 'snout'],
    ['x', 'ears'],
    ['x', 'weight'],
  ];
  for (const [axis, id] of picks) {
    await root.locator(`.feat.f-${axis}[data-feature="${id}"]`).click();
    await page.waitForTimeout(120);
  }
}
