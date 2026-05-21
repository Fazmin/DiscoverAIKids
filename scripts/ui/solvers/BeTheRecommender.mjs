// Plays BeTheRecommender to completion, as a child would.
// recommend: for each friend, suggest a shelf show that shares the tag they liked most.
// bubble: pick a show, tap "More of the same" until the bubble forms, then pop it.

const counts = (liked) => {
  const c = {};
  for (const s of liked) for (const t of new Set(s.tags)) c[t] = (c[t] ?? 0) + 1;
  return c;
};

function best(friend, shelf) {
  const c = counts(friend.liked);
  const top = Math.max(...Object.values(c));
  return shelf.find((s) => s.tags.some((t) => (c[t] ?? 0) >= top));
}

export default async function (page, props) {
  if (props.mode === 'bubble') {
    await page.locator('.rec .shelf .show').first().click();
    await page.waitForTimeout(120);
    for (let i = 0; i < 10 && !(await page.locator('.shelf-wrap.bubble').count()); i++) {
      await page.getByRole('button', { name: /More of the same/ }).click();
      await page.waitForTimeout(120);
    }
    await page.getByRole('button', { name: /Try something new/ }).click();
    await page.waitForTimeout(200);
    return;
  }

  for (let i = 0; i < props.friends.length; i++) {
    const friend = props.friends[i];
    await page.locator('.rec .friend').nth(i).click();
    await page.waitForTimeout(80);
    const show = best(friend, props.shelf);
    const idx = props.shelf.indexOf(show);
    await page.locator('.rec .shelf .show').nth(idx).click();
    await page.waitForTimeout(150);
  }
}
