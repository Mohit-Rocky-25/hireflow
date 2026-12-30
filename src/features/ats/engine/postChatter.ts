// ============================================================
// Words in a job post that are about the company, the recruiter or how to apply, and not about the work.
// "Email us your Word resume" asks for no Microsoft Word, and a recruiter's sign-off asks for no recruiting.
// Each rule takes out only the sentence or phrase it knows. A sentence that also asks for something stays whole.
// ============================================================

/** Any of these and the sentence is talking to the candidate, so it is kept. */
const ASKS =
  /\b(?:you|your|candidates?|applicants?|experience[d]?|knowledge|skills?|must|should|required?|requires?|requirements?|responsib\w+|looking\s+for|seeking|in\s+search\s+of|need(?:s|ed)?|join|hiring\s+(?:an?|for)|openings?|years?|proficien\w+|familiar\w*|expert(?:ise)?\s+in|hands[\s-]on|qualifications?)\b/i;

/** "Acme is a leading provider of ...", "We are one of India's largest ... companies". */
const COMPANY_SAYS_WHAT_IT_IS =
  /^(?:[-*•\s]*)(?:[Aa]bout\s+[^:.]{2,40}[:\-\s]+)?(?:[Ww]e|[A-Z][\w&.,'()/ -]{1,70}?)\s+(?:is|are)\s+(?:an?|the|one\s+of|india['’]?s|among)\b[^.!?]{0,160}?\b(?:company|companies|provider|firm|organi[sz]ation|consultancy|consultants|agency|leader|pioneer|subsidiary|start-?up|conglomerate)\b/;

const FOLLOW_US = /\b(?:connect|follow|like|visit|find|join)\b[^.!?\n]{0,30}\b(?:on|at|via)\b[^.!?\n]{0,30}\b(?:social\s+media|facebook|twitter|linkedin|instagram|youtube)\b/i;

/** "Regards, R. Sample, Talent Acquisition Expert": the name and title up to the end of the line. "With regards to" is not one. */
const SIGN_OFF = /(?:^|[\s.,;!])(?:thanks?\s*(?:(?:&|and|n)\s*)?|(?:with\s+)?(?:best|warm|kind|warmest)\s+)?regards\b(?!\s+(?:to|the|of|for|this|with)\b)[\s,:.\-]*[^\n]{0,260}$/gim;

/** The resume's file type, in the sentence that asks for the resume. */
const RESUME_FILE_TYPE =
  /\b(?:ms|microsoft)?[\s-]*word(?=\s+(?:resume|cv|profile)\b)|((?:resumes?|cvs?|profiles?)\b[^.\n]{0,25}?)\b(?:in|as|\()\s*(?:an?\s+)?(?:ms|microsoft)?[\s-]*(?:word|pdf)(?:\s*(?:\/|or|,)\s*(?:word|pdf))?(?:\s+(?:format|document|doc|file))?/gi;

/** "Notice period: 15 days About Acme:- Acme is a leading ...": the company's part is read on its own, and the line stays one line. */
const BEFORE_ABOUT_NAME = /(?<=\s)(?=About\s+[A-Za-z][\w&. ]{1,30}?\s*:)/;

const SENTENCE = /[^.!?\n]+(?:\.(?=\S)[^.!?\n]*)*[.!?]*[ \t]*/g;

export function withoutChatter(post: string): string {
  return post
    .replace(RESUME_FILE_TYPE, (_all, before?: string) => before ?? '')
    .split('\n')
    .map((line) => {
      const signed = line.replace(SIGN_OFF, (all, at: number) => (ASKS.test(all.replace(/\bneeds?\b/gi, '')) ? all : at === 0 ? '' : ' ')).trimEnd();
      return signed.split(BEFORE_ABOUT_NAME).map((part) => part.replace(SENTENCE, (s) => (!ASKS.test(s) && (COMPANY_SAYS_WHAT_IT_IS.test(s) || FOLLOW_US.test(s)) ? '' : s))).join('');
    })
    .join('\n');
}
