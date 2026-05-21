// Plays SpectrogramViewer to completion.
// explore: views every sound, switches FFT window once, then moves the slice.
// vowels:  names the two mystery vowels ("ee", then "ah").
// build:   sets F1 and F2 to each target vowel's formants.
const FORMANTS = { ah: [730, 1090], ee: [270, 2290], oo: [300, 870] };
const MYSTERY = { mystery1: 'ee', mystery2: 'ah' };

async function slide(page, name, value) {
  const s = page.getByRole('slider', { name });
  await s.fill(String(value));
  await s.dispatchEvent('input');
  await page.waitForTimeout(80);
}

export default async function (page, props) {
  if (props.mode === 'build') {
    const targets = props.targets?.length ? props.targets : ['ee', 'ah'];
    for (let i = 0; i < targets.length; i++) {
      const [f1, f2] = FORMANTS[targets[i]];
      await slide(page, 'First formant F1 in hertz', f1);
      await slide(page, 'Second formant F2 in hertz', f2);
      if (i < targets.length - 1) {
        await page.locator('.build .next-vowel').click();
        await page.waitForTimeout(100);
      }
    }
    return;
  }
  if (props.mode === 'vowels') {
    for (const k of ['ah', 'ee', 'oo']) await page.locator(`.sv .snd[data-sound="${k}"]`).click();
    for (const [m, v] of Object.entries(MYSTERY)) {
      await page.locator(`.sv .snd[data-sound="${m}"]`).click();
      await page.waitForTimeout(100);
      await page.locator(`.sv .ans[data-vowel="${v}"]`).click();
      await page.waitForTimeout(100);
    }
    return;
  }
  const sounds = props.sounds?.length ? props.sounds : ['whistle', 'claps', 'chord', 'ah'];
  for (const k of sounds) {
    await page.locator(`.sv .snd[data-sound="${k}"]`).click();
    await page.waitForTimeout(100);
  }
  await page.locator('.sv .win[data-window="1024"]').click();
  await page.getByRole('button', { name: 'Later slice' }).click();
  await page.waitForTimeout(120);
}
