// Plays TinyTextModel to completion.
// predict:  generates at a low temperature, then at a high one (and picks one token by hand).
// finetune: adds the first style pack, then generates.
async function setTemp(page, v) {
  const s = page.getByRole('slider', { name: 'Temperature' });
  await s.fill(String(v));
  await s.dispatchEvent('input');
}

async function generate(page) {
  await page.locator('.ttm .generate').click();
  await page.locator('.ttm .generate:not([disabled])').waitFor();
  await page.waitForTimeout(80);
}

export default async function (page, props) {
  if (props.mode === 'finetune') {
    await page.locator('.ttm .pack[data-pack]').first().click();
    await page.waitForTimeout(80);
    await generate(page);
    return;
  }
  await page.locator('.ttm .bar').first().click();
  await setTemp(page, 0.3);
  await generate(page);
  await setTemp(page, 1.8);
  await generate(page);
}
