/**
 * Lab 9 "Deepfake Detective": judging media cards by their clues and their provenance
 * (who posted it, content credentials, other reports). Pure helpers for the activity and
 * a validator that keeps the YAML cards consistent.
 */

export type Evidence = 'looks' | 'source' | 'credentials' | 'reports';
export type Verdict = 'real' | 'fake' | 'unsure';
export type MediaKind = 'photo' | 'voice' | 'clip' | 'art';
export const ARTS = ['hail', 'leopard', 'voice', 'astro-cat', 'mayor', 'flood'] as const;
export type ArtId = (typeof ARTS)[number];

export const EVIDENCE: Evidence[] = ['looks', 'source', 'credentials', 'reports'];
export const VERDICTS: Verdict[] = ['real', 'fake', 'unsure'];
/** The evidence that is about where something came from, not how it looks. */
export const PROVENANCE: Evidence[] = ['source', 'credentials', 'reports'];

export type MediaCard = {
  id: string;
  kind: MediaKind;
  art: ArtId;
  /** What the post claims, as the student sees it. */
  claim: string;
  looks: string;
  source: string;
  credentials: string;
  reports: string;
  answer: Verdict;
  /** The evidence that settles it. */
  key: Evidence[];
  /** Shown after a wrong verdict: points at the idea, not the answer. */
  hint: string;
  /** Shown after the right verdict: why. */
  explain: string;
};

export type Judgement =
  | { ok: false; reason: 'no-evidence' | 'no-verdict' }
  | { ok: false; reason: 'wrong'; unchecked: Evidence[] }
  | { ok: true; strongEvidence: boolean };

/**
 * Checks a verdict. `picked` is the evidence the student says convinced them; `revealed`
 * is what they have looked at. A right verdict is always accepted; `strongEvidence` says
 * whether they also named a piece of key evidence.
 */
export function judge(card: MediaCard, verdict: Verdict | null, picked: Evidence[], revealed: Evidence[]): Judgement {
  if (!verdict) return { ok: false, reason: 'no-verdict' };
  if (picked.length === 0) return { ok: false, reason: 'no-evidence' };
  if (verdict !== card.answer) return { ok: false, reason: 'wrong', unchecked: card.key.filter((k) => !revealed.includes(k)) };
  return { ok: true, strongEvidence: picked.some((p) => card.key.includes(p)) };
}

/** Problems with a list of cards (empty when every card is usable). */
export function cardProblems(cards: unknown): string[] {
  if (!Array.isArray(cards) || cards.length === 0) return ['needs at least one card'];
  const out: string[] = [];
  const ids = new Set<string>();
  cards.forEach((c: Partial<MediaCard>, i) => {
    const at = `card ${c?.id ?? i + 1}`;
    for (const f of ['id', 'claim', 'looks', 'source', 'credentials', 'reports', 'hint', 'explain'] as const) {
      if (typeof c?.[f] !== 'string' || !c[f]!.trim()) out.push(`${at}: missing ${f}`);
    }
    if (c?.id) {
      if (ids.has(c.id)) out.push(`${at}: duplicate id`);
      ids.add(c.id);
    }
    if (!['photo', 'voice', 'clip', 'art'].includes(c?.kind as string)) out.push(`${at}: kind must be photo, voice, clip or art`);
    if (!ARTS.includes(c?.art as ArtId)) out.push(`${at}: art must be one of ${ARTS.join(', ')}`);
    if (!VERDICTS.includes(c?.answer as Verdict)) out.push(`${at}: answer must be real, fake or unsure`);
    if (!Array.isArray(c?.key) || c.key.length === 0 || c.key.some((k) => !EVIDENCE.includes(k))) out.push(`${at}: key must list evidence (looks, source, credentials, reports)`);
  });
  return out;
}
