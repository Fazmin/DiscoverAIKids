// Plays DenoiseStepper to completion: denoises step by step, once for each prompt
// it needs (the first prompt is already chosen), starting from the same noise.
const ALL = ['boat', 'mountains', 'city', 'balloon'];
export default async function (page, props) {
  const root = page.locator('.ds');
  const ids = (props.prompts ?? ALL).filter((p) => ALL.includes(p));
  const steps = Math.max(4, Math.min(20, Math.round(props.steps ?? 10)));
  const goal = Math.max(1, Math.min(ids.length, props.goal ?? (ids.length > 1 ? 2 : 1)));
  for (let i = 0; i < goal; i++) {
    if (i > 0) await root.locator(`.prompt.p-${ids[i]}`).click();
    for (let s = 0; s < steps; s++) {
      await root.locator('.denoise-step').click();
      await page.waitForTimeout(40);
    }
    await page.locator(`.ds[data-step="${steps}"]`).waitFor();
  }
  await page.locator('.ds[data-done="yes"]').waitFor();
}
