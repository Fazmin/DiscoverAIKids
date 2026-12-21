// Plays AttentionHighlighter to completion: for each sentence, clicks the word the
// highlighted word refers to, explores one more dotted word, then moves on.
const bare = (w) => w.toLowerCase().replace(/[^a-z'0-9-]/g, '');

export default async function (page, props) {
  const list = props.sentences ?? [];
  for (let i = 0; i < list.length; i++) {
    await page.locator(`.ah .word[data-word="${bare(list[i].answer)}"]`).first().click();
    await page.waitForTimeout(120);
    const dotted = page.locator('.ah .word.dotted:not(.focus)');
    if (await dotted.count()) await dotted.first().click();
    await page.waitForTimeout(80);
    if (i < list.length - 1) {
      await page.locator('.ah .next-sentence').click();
      await page.waitForTimeout(120);
    }
  }
}
