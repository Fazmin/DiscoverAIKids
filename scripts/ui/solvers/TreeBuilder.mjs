// Plays TreeBuilder to completion, as a student would.
// build: split the root on feathers, its "no" branch on fur, then on water (12/12),
//        then test the tree on the tricky animals.
// fix:   rebuild the tree with the expert questions: milk → feathers → gills.
export default async function (page, props) {
  const root = page.locator('.tb');
  const plan =
    props.mode === 'fix'
      ? [
          ['', 'milk'],
          ['n', 'feathers'],
          ['nn', 'gills'],
        ]
      : [
          ['', 'feathers'],
          ['n', 'fur'],
          ['nn', 'water'],
        ];
  for (const [path, q] of plan) {
    await root.locator(`.node[data-path="${path}"]`).click();
    await page.waitForTimeout(80);
    await root.locator(`.q-btn[data-q="${q}"]`).click();
    await page.waitForTimeout(120);
  }
  if (props.mode !== 'fix') {
    await root.getByRole('button', { name: 'Test on tricky animals' }).click();
    await page.waitForTimeout(200);
  }
}
