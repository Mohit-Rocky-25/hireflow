// ============================================================
// AI evidence pipeline settings (the AI reading feeds the real V5 score).
// V5 weights, penalties and bands are untouched: the AI only supplies evidence, and every piece of it
// is re-checked against the original resume and JD text before the engine uses it.
// ============================================================

export const AI_PIPELINE = {
  /** Weight for a must-have the AI found in the JD that the rule parser missed (V5 role weights run 3 to 5). */
  addedMustWeight: 3,
  /** Weight for an AI-found nice-to-have the rule parser missed. */
  addedNiceWeight: 2,
  /** At most this many AI-found requirements are added to one JD, so the AI can never reshape a JD. */
  maxAddedRequirements: 6,
  /** Client timeout for the AI call; after it the scan runs on rules alone. */
  requestTimeoutMs: 30_000,
  /** Successful AI readings kept per browser session, keyed by resume + JD. */
  cacheEntries: 20,
} as const;
