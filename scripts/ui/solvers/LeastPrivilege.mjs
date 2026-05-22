// Plays LeastPrivilege to completion: for each task, switches on exactly the needed
// permissions and tests the agent.
export default async function (page, props) {
  const root = page.locator('.lp');
  for (let i = 0; i < props.tasks.length; i++) {
    await root.locator(`.tab[data-i="${i}"]`).click();
    await page.waitForTimeout(80);
    for (const p of props.tasks[i].perms) {
      if (p.role !== 'need') continue;
      await root.locator(`.perm[data-perm="${p.id}"]`).click();
      await page.waitForTimeout(50);
    }
    await root.locator('.test').click();
    await page.waitForTimeout(150);
  }
}
