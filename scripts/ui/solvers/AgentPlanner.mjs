// Plays AgentPlanner to completion: turns on the plan review and the files gate, runs
// the agent, flags the wrong date in the plan, keeps the file with the allergy notes,
// and approves everything else.
export default async function (page) {
  const root = page.locator('.agent');
  await root.locator('.gate-toggle[data-gate="plan"]').click();
  await root.locator('.gate-toggle[data-gate="files"]').click();
  await root.locator('.run').click();
  for (let i = 0; i < 100; i++) {
    await page.waitForTimeout(150);
    if (await root.locator('.summary').count()) return;
    const approval = root.locator('.approval');
    if (!(await approval.count())) continue;
    const wrong = approval.locator('.detail[data-problem]');
    if (await wrong.count()) await wrong.first().click();
    else await approval.locator('.approve').click();
  }
  throw new Error('AgentPlanner: the run did not finish');
}
