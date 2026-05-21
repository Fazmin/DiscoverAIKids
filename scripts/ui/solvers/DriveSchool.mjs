// Plays DriveSchool to completion, as a careful student would.
// school: slows the car to 40 km/h (which passes every scenario, even with only the
//         camera), then runs each scenario and waits for it to pass.
// suite:  30 km/h passes every test drive, so it runs them all once at that speed.

async function setSlider(input, value) {
  await input.fill(String(value));
  await input.dispatchEvent('input');
}

export default async function (page, props) {
  const root = page.locator('.drive');
  if (props.mode === 'suite') {
    await setSlider(root.locator('input.speed'), 30);
    await root.locator('.run-tests').click();
    await page.locator('.drive[data-suite="passed"]').waitFor({ timeout: 90000 });
    return;
  }
  await setSlider(root.locator('input.speed'), 40);
  for (const id of props.scenarios ?? ['clear', 'fog', 'night', 'surprise']) {
    await root.locator(`.scn[data-id="${id}"]`).click();
    await root.locator('.run-btn').click();
    await page.waitForTimeout(200);
    await page.locator('.drive[data-status="idle"]').waitFor({ timeout: 90000 });
    await page.locator(`.drive .scn[data-id="${id}"][data-result="pass"]`).waitFor({ timeout: 5000 });
  }
}
