// Plays FilterStudio to completion.
// explore: tries kernels until enough are ticked, then moves the chosen pixel.
// custom:  types an edge-finding kernel for each challenge (left/right columns for
//          up-and-down edges, top/bottom rows for side-to-side edges).
// detect:  sets the threshold between the socket's score and the faces' scores.
const KERNELS = ['blur', 'sharpen', 'edgeX', 'edgeY', 'outline', 'identity', 'custom'];
const SHAPES = {
  vertical: [-1, 0, 1, -2, 0, 2, -1, 0, 1],
  horizontal: [-1, -2, -1, 0, 0, 0, 1, 2, 1],
};

export default async function (page, props) {
  const root = page.locator('.fs, .det').first();
  await root.waitFor();
  if (props.mode === 'detect') {
    const slider = page.locator('.det input[type=range]');
    await slider.fill('0.75');
    await slider.dispatchEvent('input');
    await page.waitForTimeout(150);
    return;
  }
  if (props.mode === 'custom') {
    const list = props.challenges?.length ? props.challenges : ['vertical', 'horizontal'];
    for (let c = 0; c < list.length; c++) {
      const cells = page.locator('.fs input.kcell');
      const k = SHAPES[list[c]];
      for (let i = 0; i < 9; i++) {
        await cells.nth(i).fill(String(k[i]));
        await cells.nth(i).press('Tab');
      }
      await page.waitForTimeout(120);
      if (c < list.length - 1) {
        await page.locator('.fs .next-challenge').click();
        await page.waitForTimeout(120);
      }
    }
    return;
  }
  const need = props.need ?? 4;
  for (const k of KERNELS.slice(0, Math.max(need, 2))) {
    await page.locator(`.fs .kbtn[data-kernel="${k}"]`).click();
    await page.waitForTimeout(80);
  }
  await page.getByRole('button', { name: 'Pixel right' }).click();
  await page.getByRole('button', { name: 'Pixel down' }).click();
  await page.waitForTimeout(120);
}
