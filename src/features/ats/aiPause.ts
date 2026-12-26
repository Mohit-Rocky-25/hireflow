// When the AI reading cannot answer, a scan stops and the person chooses what to do (owner decision,
// 24 Dec 2026): try the AI again, or run this one scan on the rule engine alone.

export interface AiPause {
  reason: string;
  message: string;
}

/** The AI is set up but could not answer this time: daily limit, busy, an outage, a slow or unreadable reply. */
const PAUSING = new Set(['rate_limited', 'daily_limit', 'upstream_error', 'invalid_model_output', 'timeout', 'network']);

/** A deployment with no AI at all (local development, no keys set) scans on rules without stopping. */
export const pausesScan = (reason: string): boolean => PAUSING.has(reason);

/** The server's reason without its "so this used the rule engine" ending, which is not true yet. */
export const pauseMessage = (message: string): string =>
  message.replace(/,?\s*so this (?:scan )?used the rule engine alone\.?/i, '.').replace(/\.\./g, '.').trim();

export const RULES_ONLY_NOTE = 'AI reading was not available, so you chose the rule engine alone for this scan. It can miss experience written in your own words; scan again with AI when it is back.';

export const PAUSE_TITLE = 'AI reading is not available right now';
export const PAUSE_BODY = 'Every scan is read by AI, so this one has stopped before scoring. You can try again, or run it on the rule engine alone, which can miss experience written in your own words.';
/** The day's scans being used up is not a fault, and trying again today will not help. */
export const pauseTitle = (p: AiPause): string => (p.reason === 'daily_limit' ? 'Your AI scans for today are used' : PAUSE_TITLE);
export const pauseBody = (p: AiPause): string => (p.reason === 'daily_limit' ? 'The rule engine alone can still score this job. It can miss experience written in your own words.' : PAUSE_BODY);
export const RULES_ONLY_BUTTON = 'Scan with the rule engine only';
export const RETRY_BUTTON = 'Try AI again';
export const AI_NOTICE = 'AI reads every line of your resume against the job. Your name, email, phone and links are removed first, then the text goes to a free AI service (Google Gemini by default). Every quote it returns is checked against your resume. AI never decides your score on a computer science post.';
