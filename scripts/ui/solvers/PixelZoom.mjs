// Plays PixelZoom to completion: taps "+" until the picture is zoomed all the way in
// (for each picture offered).
export default async function (page, props) {
  const names = props.pictures ?? [props.picture ?? 'apple'];
  for (const name of names) {
    const pick = page.locator(`.pixel-zoom .pic[data-picture="${name}"]`);
    if (await pick.count()) await pick.click();
    for (let i = 0; i < 10; i++) {
      const plus = page.locator('.pixel-zoom .zoom-in');
      if (await plus.isDisabled()) break;
      await plus.click();
      await page.waitForTimeout(120);
    }
  }
  await page.locator('.pixel-zoom[data-zoom="max"]').waitFor();
}
