// ============================================================
// ATS Resume Roaster — what kind of job post this is.
// A mass campus post (Graduate Engineer Trainee, GET, "any branch", percentage or CGPA cut-offs,
// "no active backlogs", "C/C++/Java/Python") screens on eligibility and CS fundamentals, which a
// fresher shows through coursework and the degree itself, not through work bullets.
// ============================================================

export type JdKind = 'mass_campus' | 'standard';

const TITLE_SIGNAL = /\b(?:graduate\s+engineer(?:ing)?\s+trainee|\bGET\b|engineer(?:ing)?\s+trainee|trainee\s+engineer|graduate\s+trainee|campus\s+(?:hire|hiring|recruitment)|fresher\s+hiring|20\d\d\s+batch|batch\s+of\s+20\d\d|off[\s-]?campus\s+drive)\b/i;
const CUTOFF_SIGNAL = /\b(?:\d{2}\s*%|\d(?:\.\d)?\s*CGPA|CGPA\s+of\s+\d)/i;
const BACKLOG_SIGNAL = /\b(?:no|zero|without)\s+(?:active\s+|standing\s+|current\s+)?(?:backlogs?|arrears?)\b/i;
const LANGUAGE_LIST_SIGNAL = /\bC\s*\/\s*C\+\+\s*\/\s*Java(?:\s*\/\s*Python)?\b/i;
const ANY_BRANCH_SIGNAL = /\b(?:any|all)\s+(?:branch|branches|stream|streams|discipline)\b/i;

/** Mass campus when the title says trainee/campus, or at least three of the other signals appear. */
export function detectJdKind(jdText: string): JdKind {
  const head = jdText.split(/\r?\n/).slice(0, 3).join('\n');
  const others = [CUTOFF_SIGNAL, BACKLOG_SIGNAL, LANGUAGE_LIST_SIGNAL, ANY_BRANCH_SIGNAL].filter((re) => re.test(jdText)).length;
  if (TITLE_SIGNAL.test(head) && others >= 1) return 'mass_campus';
  return others >= 3 ? 'mass_campus' : 'standard';
}
