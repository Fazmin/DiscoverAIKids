/**
 * Feed Loop (Lab 12): a toy model of an engagement-optimised feed, day by day.
 *
 * A pretend viewer has real interests: the chance they watch a post on each topic.
 * The app can't see those. It only sees what happened to the posts it chose to show,
 * and estimates each topic's watch rate from that:  (watched + 1) ÷ (shown + 2).
 *
 * Engagement-only, it hands out tomorrow's slots in proportion to exp(estimate ÷ 0.06),
 * strongly favouring whatever did best so far. Topics it stops showing never get a
 * chance to prove themselves, so the feed narrows: a feedback loop. Two controls fight
 * back: "explore" reserves slots for the least-shown topics, and "follow" guarantees a
 * slot to topics the viewer picks for themselves.
 *
 * Deterministic: the viewer watches the expected number of posts (shown × chance), so
 * there is no randomness at all. Clearly a toy, not a measurement of any real app.
 */

export type Topic = { name: string; emoji: string };

export const TOPICS: Topic[] = [
  { name: 'Gaming', emoji: '🎮' },
  { name: 'Science', emoji: '🔬' },
  { name: 'Music', emoji: '🎵' },
  { name: 'Art', emoji: '🎨' },
  { name: 'Football', emoji: '⚽' },
  { name: 'Cooking', emoji: '🍳' },
];

/** The pretend viewer's real chance of watching each topic (same order as TOPICS). */
export const INTERESTS = [0.75, 0.62, 0.55, 0.48, 0.3, 0.25];
/** Topics this viewer genuinely enjoys (chance at least 45%). */
export const likes = (interests = INTERESTS) => interests.map((p, i) => (p >= 0.45 ? i : -1)).filter((i) => i >= 0);

export const SLOTS = 10;
export const MINUTES_PER_POST = 6;
const TEMPERATURE = 0.06;

export type Controls = {
  /** Share of each day's slots kept for the least-shown topics, 0–0.5. */
  explore: number;
  /** Topic indices the viewer follows: each gets at least one slot a day. */
  follow: number[];
};
export const NO_CONTROLS: Controls = { explore: 0, follow: [] };

export type Day = {
  /** Slots per topic today. */
  slots: number[];
  /** Expected posts watched per topic today. */
  watched: number[];
  minutes: number;
  topics: number;
  /** How many of the viewer's real interests appeared today. */
  covered: number;
  /** The app's estimate of each topic's watch rate, after today. */
  estimate: number[];
  /** Posts shown per topic so far, including today: all the evidence the app has. */
  shown: number[];
};

/** Largest-remainder rounding of `total` slots in proportion to `weights`. */
function apportion(weights: number[], total: number): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (total <= 0 || sum <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (w / sum) * total);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((e, i) => ({ i, r: e - Math.floor(e) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

/** Plays `days` days of the feed. Pure: the same inputs always give the same days. */
export function runFeed(days: number, controls: Controls = NO_CONTROLS, interests = INTERESTS): Day[] {
  const n = TOPICS.length;
  const shown = new Array(n).fill(0);
  const watched = new Array(n).fill(0);
  const liked = likes(interests);
  const out: Day[] = [];
  for (let d = 0; d < days; d++) {
    const slots = new Array(n).fill(0);
    // The viewer's own choices come first.
    for (const t of controls.follow) if (t >= 0 && t < n && slots[t] === 0) slots[t] = 1;
    // Exploration: the least-shown topics so far, one slot each.
    let explore = Math.min(SLOTS - slots.reduce((a, b) => a + b, 0), Math.round(Math.max(0, Math.min(0.5, controls.explore)) * SLOTS));
    const leastShown = [...Array(n).keys()].sort((a, b) => shown[a] + slots[a] * 100 - (shown[b] + slots[b] * 100) || a - b);
    for (const t of leastShown) {
      if (explore <= 0) break;
      slots[t] += 1;
      explore -= 1;
    }
    // Everything else: engagement only.
    const estimate = shown.map((s, t) => (watched[t] + 1) / (s + 2));
    const weights = estimate.map((e) => Math.exp(e / TEMPERATURE));
    const rest = apportion(weights, SLOTS - slots.reduce((a, b) => a + b, 0));
    rest.forEach((r, t) => (slots[t] += r));

    const today = slots.map((s, t) => s * interests[t]);
    slots.forEach((s, t) => {
      shown[t] += s;
      watched[t] += today[t];
    });
    out.push({
      slots,
      watched: today,
      minutes: today.reduce((a, b) => a + b, 0) * MINUTES_PER_POST,
      topics: slots.filter((s) => s > 0).length,
      covered: liked.filter((t) => slots[t] > 0).length,
      estimate: shown.map((s, t) => (watched[t] + 1) / (s + 2)),
      shown: [...shown],
    });
  }
  return out;
}
