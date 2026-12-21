// Plays FeedbackLoopSimulator to completion: the three missions, one slider at a time.
// 25% per generation with no cap compounds past 50×; a 10× cap shows the bottleneck;
// reviewing every generation catches every flaw.
export default async function (page) {
  const set = async (cls, value) => {
    const input = page.locator(`.fls input.${cls}`);
    await input.fill(String(value));
    await input.dispatchEvent('input');
    await page.waitForTimeout(120);
  };
  await set('s-gain', 25); // make it compound
  await set('s-cap', 2); // CAPS[2] = 10×: find the bottleneck
  await set('s-cap', 6); // back to no cap
  await set('s-review', 4); // every generation: catch every flaw
}
