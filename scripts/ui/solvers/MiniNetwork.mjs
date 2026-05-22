// Plays MiniNetwork to completion: train on enough datasets (and hidden sizes) to
// reach 95% accuracy, as the goal in the props asks.
export default async function (page, props) {
  const root = page.locator('.mn');
  const offered = props.datasets ?? ['blobs', 'xor', 'circle'];
  const sizes = props.hidden ?? [6];
  const solve = Math.min(props.solve ?? 2, offered.length);
  const needSizes = Math.min(props.sizes ?? 1, sizes.length);
  const fast = async () => {
    const speed = root.locator('.speed input');
    await speed.fill('2');
    await speed.dispatchEvent('input');
  };
  await fast();

  // Try the smaller hidden sizes first, briefly, like a student comparing them.
  for (const h of sizes.slice(0, needSizes - 1)) {
    await root.locator(`.hs[data-h="${h}"]`).click();
    await root.locator('.play-btn').click();
    await page.waitForTimeout(700);
    if ((await root.getAttribute('data-playing')) === 'true') await root.locator('.play-btn').click();
  }
  if (sizes.length > 1) await root.locator(`.hs[data-h="${sizes[sizes.length - 1]}"]`).click();

  // Hard shapes first: they show what the hidden layer is for.
  const order = ['xor', 'circle', 'blobs'].filter((d) => offered.includes(d)).slice(0, solve);
  for (const d of order) {
    if (offered.length > 1) await root.locator(`.ds[data-ds="${d}"]`).click();
    await page.waitForTimeout(80);
    await root.locator('.play-btn').click();
    await page.locator(`.mn[data-solved~="${d}"]`).waitFor({ timeout: 20000 });
    if ((await root.getAttribute('data-playing')) === 'true') await root.locator('.play-btn').click();
    await page.waitForTimeout(100);
  }
}
