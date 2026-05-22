// Plays WordMap to completion: open words from several groups, colour the groups,
// show the baby → grown-up arrows, and open the three two-meaning words.
export default async function (page) {
  const root = page.locator('.wm');
  const open = async (w) => {
    await root.locator(`.word[data-word="${w}"]`).click();
    await page.waitForTimeout(90);
  };
  for (const w of ['dog', 'pizza', 'happy', 'train']) await open(w);
  await root.locator('.colour-toggle').check();
  await root.getByLabel('Show baby → grown-up arrows').check();
  for (const w of ['tennis', 'bat', 'chicken', 'rocket']) await open(w);
}
