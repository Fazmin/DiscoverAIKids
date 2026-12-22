// Plays SandwichBot to completion: runs any preset (buggy) list first to see the oops,
// clears it, then taps the step cards in the authored (correct) order and runs them.
export default async function (page, props) {
  const root = page.locator('.sandwich');
  if (props.start?.length) {
    await root.locator('.run-btn').click();
    await page.locator('.sandwich:not([data-status="running"])').waitFor({ timeout: 20000 });
    await root.locator('.clear-btn').click();
  }
  for (const step of props.steps ?? []) {
    await root.locator(`.pool .step-card[data-step="${step.id}"]`).click();
    await page.waitForTimeout(80);
  }
  await root.locator('.run-btn').click();
  await page.locator('.sandwich[data-status="done"]').waitFor({ timeout: 30000 });
}
