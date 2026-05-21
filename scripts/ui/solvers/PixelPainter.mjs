// Plays PixelPainter to completion: paints the target picture colour by colour, or
// (with no target) paints `goal` squares along the top rows.
export default async function (page, props) {
  const root = page.locator('.painter');
  const cell = (x, y) => root.locator(`.px[data-x="${x}"][data-y="${y}"]`);
  if (Array.isArray(props.target)) {
    const rows = props.target;
    const colours = [...new Set(rows.join('').split('').map(Number))].filter((c) => c > 0);
    for (const c of colours) {
      await root.locator(`.swatch[data-n="${c}"]`).click();
      for (let y = 0; y < rows.length; y++)
        for (let x = 0; x < rows[y].length; x++) if (Number(rows[y][x]) === c) await cell(x, y).click();
    }
  } else {
    const colour = (props.colors ?? [1]).find((c) => c > 0) ?? 1;
    await root.locator(`.swatch[data-n="${colour}"]`).click();
    for (let i = 0; i < (props.goal ?? 10); i++) await cell(i % 8, Math.floor(i / 8)).click();
  }
  await page.locator('.painter[data-done="yes"]').waitFor();
}
