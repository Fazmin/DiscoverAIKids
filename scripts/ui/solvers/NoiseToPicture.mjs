// Plays NoiseToPicture to completion: taps "Clean up" until the picture is clear.
export default async function (page, props) {
  const steps = Math.max(3, Math.round(props.steps ?? 10));
  for (let i = 0; i < steps; i++) {
    await page.locator('.np .clean-step').click();
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(200);
}
