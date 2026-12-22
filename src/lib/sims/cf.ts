/**
 * Build a Recommender (Lab 12): user-based collaborative filtering on a small ratings
 * grid, "people who liked what you liked also liked…".
 *
 *   similarity  cosine similarity between two people's ratings on the shows they have
 *               both rated, after turning stars into like/dislike scores (stars − 3, so
 *               5★ = +2, 3★ = 0, 1★ = −2). +1 = same taste, 0 = unrelated, −1 = opposite.
 *   prediction  a similarity-weighted average of the stars given by the (up to) 3 most
 *               similar people who rated that show. Only people with positive
 *               similarity count; with nobody to ask there is no prediction (cold start).
 *   feed        the top shows for a person, re-ranked by an objective that slides from
 *               "time watched" (expected minutes) to "variety" (new genres in the feed).
 *
 * Every number shown to the student comes from here, so it is all unit-tested.
 */

export type Show = { title: string; emoji: string; genre: string; minutes: number };
/** ratings[user][show]: 1–5 stars, or null for "hasn't watched". */
export type Ratings = (number | null)[][];

export const GENRES = ['Sci-fi', 'Mystery', 'Nature', 'Cooking', 'Comedy'];

export const SHOWS: Show[] = [
  { title: 'Star Trawlers', emoji: '🚀', genre: 'Sci-fi', minutes: 45 },
  { title: 'Orbit High', emoji: '🛰️', genre: 'Sci-fi', minutes: 25 },
  { title: 'Mystery Manor', emoji: '🕵️', genre: 'Mystery', minutes: 45 },
  { title: 'Code Breakers', emoji: '🔐', genre: 'Mystery', minutes: 40 },
  { title: 'Fossil Hunters', emoji: '🦕', genre: 'Nature', minutes: 50 },
  { title: 'Ocean Giants', emoji: '🐋', genre: 'Nature', minutes: 50 },
  { title: 'Kitchen Clash', emoji: '🍳', genre: 'Cooking', minutes: 40 },
  { title: 'Bake Club', emoji: '🧁', genre: 'Cooking', minutes: 30 },
  { title: 'Laugh Lab', emoji: '😂', genre: 'Comedy', minutes: 20 },
  { title: 'Class Clowns', emoji: '🤡', genre: 'Comedy', minutes: 22 },
];

export const USERS = ['Ana', 'Ben', 'Chloe', 'Dev', 'Eli', 'Femi', 'Gus', 'Hana'];

const _ = null;
// Columns follow SHOWS: Star, Orbit, Manor, Code, Fossil, Ocean, Kitchen, Bake, Laugh, Clowns
export const RATINGS: Ratings = [
  [5, _, _, _, _, _, _, 2, 2, _], // Ana: loved a sci-fi show, not into comedy or baking
  [5, 4, 5, 5, 3, _, 2, _, 1, _], // Ben: sci-fi and mysteries
  [1, 2, 2, _, _, _, 4, 4, 5, 5], // Chloe: comedy and cooking, opposite of Ana
  [4, 5, 3, _, 5, 4, _, _, 3, 2], // Dev: sci-fi and nature
  [_, _, 1, _, _, 2, 5, 5, 4, 5], // Eli: cooking and comedy
  [4, _, 5, 4, 4, 5, _, 2, 2, _], // Femi: mysteries and nature
  [_, _, _, _, _, _, _, _, 5, 4], // Gus: new, has only rated two comedies
  [3, 3, 4, 3, 4, 3, 4, _, 3, 3], // Hana: likes a bit of everything
];

export const cloneRatings = (r: Ratings): Ratings => r.map((row) => [...row]);

export type Similarity = { user: number; sim: number; shared: number };

/** Cosine similarity of like/dislike scores (stars − 3) over the shows both people rated. */
export function similarity(a: (number | null)[], b: (number | null)[]): { sim: number; shared: number } {
  let dot = 0;
  let na = 0;
  let nb = 0;
  let shared = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (x === null || y === null) continue;
    shared += 1;
    dot += (x - 3) * (y - 3);
    na += (x - 3) ** 2;
    nb += (y - 3) ** 2;
  }
  const sim = na > 0 && nb > 0 ? dot / Math.sqrt(na * nb) : 0;
  return { sim, shared };
}

/** Everyone else, most similar first. */
export function similarities(r: Ratings, u: number): Similarity[] {
  return r
    .map((row, v) => ({ user: v, ...similarity(r[u], row) }))
    .filter((s) => s.user !== u)
    .sort((a, b) => b.sim - a.sim || a.user - b.user);
}

export type Prediction = {
  value: number;
  /** The people whose ratings were averaged, with their weights. */
  parts: { user: number; sim: number; rating: number }[];
};

/** Predicted stars for a show `u` hasn't rated, or null when no similar person rated it. */
export function predict(r: Ratings, u: number, s: number, k = 3): Prediction | null {
  const parts = similarities(r, u)
    .filter((x) => x.sim > 0.0001 && r[x.user][s] !== null)
    .slice(0, k)
    .map((x) => ({ user: x.user, sim: x.sim, rating: r[x.user][s] as number }));
  if (!parts.length) return null;
  const w = parts.reduce((a, p) => a + p.sim, 0);
  return { value: parts.reduce((a, p) => a + p.sim * p.rating, 0) / w, parts };
}

/** The arithmetic behind a prediction, e.g. "(0.94×5 + 0.82×4) ÷ (0.94 + 0.82) = 4.5". */
export function sum(p: Prediction): string {
  const top = p.parts.map((x) => `${x.sim.toFixed(2)}×${x.rating}`).join(' + ');
  const bottom = p.parts.map((x) => x.sim.toFixed(2)).join(' + ');
  return p.parts.length === 1 ? `${p.parts[0].rating} (only one similar person rated it)` : `(${top}) ÷ (${bottom}) = ${p.value.toFixed(1)}`;
}

/**
 * Expected minutes watched: the chance of watching (0 at 1★, 100% at 5★) times the
 * show's length. A toy engagement model, but the same shape as the real thing.
 */
export const watchChance = (stars: number) => Math.min(1, Math.max(0, (stars - 1) / 4));
export const watchMinutes = (show: Show, stars: number) => watchChance(stars) * show.minutes;

export type FeedItem = { show: number; stars: number; minutes: number; newGenre: boolean };
export type Feed = { items: FeedItem[]; minutes: number; genres: number; avgStars: number };

/**
 * The feed for `u`: unwatched shows with a prediction, picked one slot at a time by
 *   score = (1 − variety) × minutes / most minutes  +  variety × (1 if its genre is new to the feed)
 * so variety = 0 is "maximise time watched" and variety = 1 is "show as many genres as you can".
 */
export function buildFeed(r: Ratings, u: number, variety: number, size = 4): Feed {
  const pool = SHOWS.map((show, s) => ({ s, show, p: r[u][s] === null ? predict(r, u, s) : null }))
    .filter((x) => x.p !== null)
    .map((x) => ({ show: x.s, stars: x.p!.value, minutes: watchMinutes(x.show, x.p!.value) }));
  const most = Math.max(1e-9, ...pool.map((x) => x.minutes));
  const items: FeedItem[] = [];
  const seen = new Set<string>();
  while (items.length < size && pool.length) {
    let bi = 0;
    let best = -Infinity;
    pool.forEach((x, i) => {
      const fresh = seen.has(SHOWS[x.show].genre) ? 0 : 1;
      const score = (1 - variety) * (x.minutes / most) + variety * fresh + 1e-6 * x.minutes;
      if (score > best) {
        best = score;
        bi = i;
      }
    });
    const [pick] = pool.splice(bi, 1);
    const genre = SHOWS[pick.show].genre;
    items.push({ ...pick, newGenre: !seen.has(genre) });
    seen.add(genre);
  }
  return {
    items,
    minutes: items.reduce((a, x) => a + x.minutes, 0),
    genres: seen.size,
    avgStars: items.length ? items.reduce((a, x) => a + x.stars, 0) / items.length : 0,
  };
}
