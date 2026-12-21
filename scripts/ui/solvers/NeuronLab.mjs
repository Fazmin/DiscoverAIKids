// Plays NeuronLab to completion: for each challenge, set the weights and bias that
// make it work (AND, OR, NAND); for XOR, try a few settings, then ask whether it is
// impossible.
const SETTINGS = {
  and: [1, 1, -1.5],
  or: [1, 1, -0.5],
  nand: [-1, -1, 1.5],
};
const XOR_TRIES = [
  [1, 1, -0.5],
  [1, -1, 0.5],
  [-1, 1, 0.5],
  [1, 1, -1.5],
];

async function set(page, [w1, w2, b]) {
  for (const [cls, v] of [['s-w1', w1], ['s-w2', w2], ['s-b', b]]) {
    const input = page.locator(`.nl input.${cls}`);
    await input.fill(String(v));
    await input.dispatchEvent('input');
  }
  await page.waitForTimeout(80);
}

export default async function (page, props) {
  const challenges = props.challenges ?? ['and', 'or'];
  for (const g of challenges) {
    await page.locator(`.nl .gate[data-gate="${g}"]`).click();
    await page.waitForTimeout(80);
    if (g === 'xor') {
      for (const s of XOR_TRIES) await set(page, s);
      await page.getByRole('button', { name: 'Is it impossible?' }).click();
      await page.waitForTimeout(120);
    } else {
      await set(page, SETTINGS[g]);
    }
  }
}
