// Plays StakeholderCards to completion: weighs every voice, picks a plan that answers
// everyone's main concern (any plan would complete the activity), and checks it.

function answered(props, option, chosen) {
  const opt = props.options[option];
  const helps = new Set(opt.helps ?? []);
  if (opt.conditions !== false) for (const c of chosen) for (const h of props.conditions[c].helps ?? []) helps.add(h);
  return props.stakeholders.filter((v) => helps.has(v.id)).length;
}

function bestPlan(props) {
  const max = props.maxConditions ?? 3;
  let best = { option: 0, conditions: [], n: -1 };
  const sets = [[]];
  for (let i = 0; i < props.conditions.length; i++) for (const s of [...sets]) if (s.length < max) sets.push([...s, i]);
  props.options.forEach((o, i) => {
    for (const s of o.conditions === false ? [[]] : sets) {
      const n = answered(props, i, s);
      if (n > best.n || (n === best.n && s.length < best.conditions.length)) best = { option: i, conditions: s, n };
    }
  });
  return best;
}

export default async function (page, props) {
  const root = page.locator('.stake');
  for (let i = 0; i < props.stakeholders.length; i++) {
    await root.locator('.voice').nth(i).click();
    await page.waitForTimeout(80);
    await root.locator('.weight[data-w="2"]').click();
    await page.waitForTimeout(80);
  }
  await root.locator('.to-decide').click();
  await page.waitForTimeout(150);
  const plan = bestPlan(props);
  await root.locator(`.option[data-i="${plan.option}"]`).click();
  for (const c of plan.conditions) {
    await root.locator(`.cond[data-i="${c}"]`).click();
    await page.waitForTimeout(60);
  }
  await root.locator('.to-check').click();
  await page.waitForTimeout(200);
}
