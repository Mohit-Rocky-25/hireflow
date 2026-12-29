// ============================================================
// AI evidence pipeline settings (the AI reading feeds the real V5 score).
// V5 weights, penalties and bands are untouched: the AI only supplies evidence, and every piece of it
// is re-checked against the original resume and JD text before the engine uses it.
// ============================================================

export const AI_PIPELINE = {
  /** The AI also fills the fact sheet (jobs, dates, degrees, what the post does not ask). Off until it is measured on real resumes. */
  factSheet: false as boolean,
  /** Weight for a must-have the AI found in the JD that the rule parser missed (V5 role weights run 3 to 5). */
  addedMustWeight: 3,
  /** Weight for an AI-found nice-to-have the rule parser missed. */
  addedNiceWeight: 2,
  /** At most this many AI-found requirements are added to one JD, so the AI can never reshape a JD. */
  maxAddedRequirements: 6,
  /**
   * Soft skills the JD itself asks for (communication, documentation, ...): a separate bonus line on top
   * of the unchanged V5 pillars. Each soft must-have shown in your own lines adds softMustPoints, each
   * soft nice-to-have softNicePoints, capped at softMaxBonus. Never a deduction. At most
   * maxSoftRequirements per JD are read.
   */
  softMustPoints: 1,
  softNicePoints: 0.5,
  softMaxBonus: 2,
  maxSoftRequirements: 4,
  /**
   * AI evidence lock (owner decision, 16 Dec 2026: no AI guesses in the score). A line the AI quotes
   * counts only when the engine finds the skill named in it and the line is in the resume. Quotes
   * shorter than this cannot be located reliably and never count.
   */
  minQuoteChars: 12,
  minQuoteWords: 2,
  /**
   * AI scoring in V6 (owner decision, 22 Dec 2026: the AI may count, our rules check it; v6/aiRows.ts).
   * maxAiRows: requirements only the AI could read that one report may add. fewRuleRows: below this many
   * rule rows, duty lines the AI read may be added too. maxLineReuse: how many AI-read rows one resume
   * line may back. maxWordFree: AI links with no word in common, each worth "project" at most.
   */
  // Owner decision, 25 Dec 2026: the AI reads the whole post. Every requirement line it reads that the rules
  // did not gets its own row, as many as the post lists, so the cap no longer drops to 6 when the rules read
  // some rows. 15 matches the most post asks the report lists (v6/unrecognized.ts, uncheckedAsks).
  maxAiRows: 15,
  maxAiRowsWhenRulesRead: 15,
  fewRuleRows: 6,
  maxLineReuse: 3,
  maxWordFree: 10,
  /** A resume line this long that repeats this share of the post's word runs is a copy, not evidence. */
  copyMinWords: 8,
  copyRunWords: 5,
  copyShare: 0.7,
  /** Client timeout for the AI call; after it the scan runs on rules alone. */
  requestTimeoutMs: 30_000,
  /** Successful AI readings kept per browser session, keyed by resume + JD. */
  cacheEntries: 20,
  /** Server: successful readings kept per server instance (same resume + JD answered without a new call). */
  serverCacheEntries: 200,
  /** Server: Gemini calls allowed per minute per instance, under the free tier's limit, so a burst of
   *  users gets a clear "busy, rules used" answer instead of a provider error for everyone. */
  serverCallsPerMinute: 12,
  /**
   * Daily AI use, shared across all servers (Upstash Redis). The site may use siteShare of what the free keys that are
   * set can give (src/server/ai/config.ts), so adding a key raises it without a code change; AI_DAILY_LIMIT replaces it.
   * One person gets `scans` AI scans a day across ATS Resume Roaster and TalentLens together (owner decision, 26 Dec
   * 2026; AI_SCANS_PER_PERSON replaces it). A scan's rewrites are not counted against it: they may be asked for once per
   * scan plus `spareRewrites` more tries. `lines` is "Improve with AI" on one line.
   */
  dailyLimits: { siteShare: 0.9, siteMin: 400, scans: 5, spareRewrites: 5, lines: 10 },
  /**
   * Which model writes the rewrites, in this order (provider:model). Flash Lite first: in the trial of 26 Dec 2026 it
   * answered in 1 to 3 seconds, while Gemma 4 answered none of the 4 resumes it was given (Google's server failed each
   * time). Any other model that is set comes after these. AI_WRITER_ORDER replaces the list.
   * Gemma's per-minute limit counts tokens, and a rewrite request is about a quarter of a reading, so it may be called
   * more often for this.
   */
  writers: ['gemini:gemini-3.5-flash-lite', 'gemini:gemini-3.1-flash-lite'],
  gemmaWritesPerMinute: 8,
  /** The writer thinks about each line before it answers (owner decision, 27 Dec 2026: a report may open 5 to 10 seconds later for better rewrites). */
  writeThinking: 'medium',
  /** Lines whose every version failed the fact check get one more try with the reasons, when the first answer came quickly. */
  repairStartMs: 7_000,
  repairBudgetMs: 7_000,
  /** The report opens with its rewrites, or without them after this long; they then arrive on the open report. */
  reportHoldMs: 10_000,
  /** Rewrites may take longer than a reading. */
  writeBudgetMs: 50_000,
  /** Flash Lite 3.5 answered within 5 s for all 45 trial resumes; 3.1 sometimes hangs, so a silent model is left early. */
  writeAttemptMs: 15_000,
  writeClientTimeoutMs: 58_000,
  /** How long saving a scan to My Space waits for its rewrites. */
  saveWaitMs: 15_000,
} as const;
