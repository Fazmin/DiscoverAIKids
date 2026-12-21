// Plays HelperTown to completion: visits every place on the map once.
export default async function (page, props) {
  const n = props.places?.length ?? (await page.locator('.town .place').count());
  for (let i = 0; i < n; i++) {
    await page.locator('.town .place').nth(i).click();
    await page.waitForTimeout(120);
  }
}
