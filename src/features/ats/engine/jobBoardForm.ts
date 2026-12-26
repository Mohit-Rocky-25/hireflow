// ============================================================
// ATS Resume Roaster — the form around an Indian job post.
// A post copied from Naukri, Foundit or a recruiter's mail carries more than the job: pay, industry codes, degree codes
// ("UG: Any Graduate PG: Any Postgraduate"), and a form to fill in ("Current CTC:", "Notice period:", "PAN:"). None of
// it asks for a skill. Read as requirements, it made HireFlow report that it could not read most of a post whose every
// skill it had read. Only whole form lines go; a line that also names a skill stays.
// ============================================================

import { scanSkillMentions } from './jdSpecification';

/** Fields a job board prints around every post. Run together on one line when copied, so each opens a line here. */
const BOARD_FIELD = String.raw`(?:Salary|Recruiter\s+Industry|Industry(?:\s+Type)?|(?:Industry\s+)?Functional\s+Area|Role\s+Category|Department|Employment\s+Type|Company\s+Profile|Doctorate|UG|PG)`;
const RUN_TOGETHER = new RegExp(String.raw`(?<=\S)[ \t]+(?=${BOARD_FIELD}\s?:)|(?<=\S)[ \t]+(?=Key\s?[Ss]kills\b)|(?<=\S)[ \t]+(?=Download\s+PPT\b|View\s+Contact\s+Details\b)`, 'g');
/**
 * "... jQuery Desired Candidate Profile Education- UG: Any Graduate": the board prints this label in the run of its codes,
 * where it heads nothing. Left as a heading it would push the job's real text, written above it, out of the requirements.
 */
const BOARD_LABEL = /(?<=\S)[ \t]+Desired\s+Candidate\s+Profile\b[ \t]*:?(?:[ \t]*Education[ \t]*[-:][ \t]*(?=$|\n|UG))?/g;
/** Degree codes standing in front of the recruiter's own words. */
const LEADING_CODES = /^[\s\-*\u2022]*(?:(?:any\s+(?:specialization|graduate|postgraduate|doctorate)|(?:post\s?)?graduation\s+not\s+required|doctorate\s+not\s+required|please\s+refer\s+to\s+the\s+job\s+description\s+above|(?:UG|PG|Doctorate)\s?:)[\s,.]*)+/i;
/** The board's own values: an industry, a department, a pay band. Never a skill, even when one hides in the code. */
const BOARD_LINE = new RegExp(String.raw`^(?:Salary|Recruiter\s+Industry|Industry(?:\s+Type)?|(?:Industry\s+)?Functional\s+Area|Role\s+Category|Department|Employment\s+Type)\s?:|^Download\s+PPT\b|^View\s+Contact\s+Details\b|^Send\s+me\s+jobs\s+like\s+this$`, 'i');
/** What is left of a functional area broken at its dash: "- Application Programming , Maintenance". */
const BOARD_VALUE = /^(?:Application\s+Programming\s*,\s*Maintenance|Network\s+Administration\s*,\s*Security|(?:Maintenance\/)?Security\/Datawarehousing|QA\s*&\s*Testing|Telecom\s+Software|System\s+Programming|DBA\s*,\s*Datawarehousing|Internet\s+Technologies)(?:\s+Role\b.*)?$/i;
const PAY_ONLY = /^(?:(?:INR|Rs\.?|\u20b9)\s*)?\d[\d,.]*\s*(?:(?:-|to|\u2013)\s*(?:(?:INR|Rs\.?|\u20b9)\s*)?\d[\d,.]*\s*)?(?:P\.?\s?A\.?|LPA|lacs?|lakhs?|per\s+annum|INR)?\.?(?:\s+(?:INR|as\s+per|best\s+in|depend(?:s|ing)|negotiable|salary|plus|\+)\b.{0,50})?$/i;

/** Degree codes. Gone only when nothing in the line narrows them ("Any Graduate", "Doctorate Not Required"). */
const DEGREE_CODE = /\b(?:any\s+(?:specialization|graduate|postgraduate|post\s?graduate|doctorate)|(?:post\s?)?graduation\s+not\s+required|doctorate\s+not\s+required|education|UG|PG|doctorate|desired\s+candidate\s+profile)\b/gi;

/** The form a recruiter mails out. Dropped when it is blank, numbered or holds nothing but a value. */
const PERSON_FIELD =
  /^(?:(?:your|the|candidate'?s?)\s+)?(?:full\s+name|name|(?:contact|mobile|phone|landline|cell)(?:\s+(?:no|number|person|details?))?(?:\s*\d)?|(?:alternate\s+)?(?:e-?mail|mail)(?:\s+id)?|dob|date\s+of\s+birth|total|relevant|(?:total|relevant|overall|over\s?all)\s+(?:it\s+)?(?:exp|experience|yrs?|years?)(?:\s+in\s+years?)?|(?:current|present|expected|exp\.?|last\s+drawn)\s+(?:ctc|salary|package|company|employer|organi[sz]ation|location|designation|role)|c\.?t\.?c\.?|e\.?c\.?t\.?c\.?|c\s?ctc|e\s?ctc|n\.?p\.?|notice\s+period(?:\s*\(.*\))?|preferred\s+location|native(?:\s+place)?|pan(?:\s+(?:no|number|card))?|passport(?:\s+(?:no|number))?|skype(?:\s+id)?|reasons?\s+for\s+(?:job\s+)?(?:change|leaving|looking)|interview\s+(?:location|venue|date|time|mode)|venue|land\s?mark|(?:highest|educational)\s+qualification|(?:year\s+of\s+)?completion\s+year|year\s+of\s+(?:passing|completion)|university(?:\s+name)?|(?:available|availability)\s+(?:for|to|on)\b.*|any\s+offers?(?:\s+in\s+hand)?|yes\s*\/\s*no)$/i;
const MAX_VALUE_WORDS = 7;
/** "3, Palace Road, Vasanthnagar, Bangalore 560 052", "Ph: 080 3079 5011", "priya@firm.com". */
const CONTACT = /[\w.+-]+@[\w-]+\.\w|\b(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b|\b0\d{2,4}[\s-]\d{6,8}\b|\b(?:landline|land\s?mark|ph(?:one)?\s?(?:no)?\.?\s?:|mob(?:ile)?\s?(?:no)?\.?\s?:)|\b[1-9]\d{2}\s\d{3}\b(?=\s*(?:$|[A-Z,.]))/i;
const MAX_CONTACT_WORDS = 22;

const namesASkill = (t: string) => scanSkillMentions(t).some((m) => !m.uncertain);

/** True for a line that belongs to the form, not to the job. */
export function isFormLine(line: string): boolean {
  const t = line.replace(/^[\s\-*\u2022\u25aa\u25cf\u25e6]+/, '').replace(/^\(?\d{1,2}\s?[.)]\s*/, '').trim();
  if (!t) return false;
  if (BOARD_LINE.test(t) || BOARD_VALUE.test(t) || PAY_ONLY.test(t)) return true;
  if (/\bany\s+(?:specialization|graduate|post\s?graduate|doctorate)\b|\bnot\s+required\b/i.test(t) && t.replace(DEGREE_CODE, ' ').replace(/[\s:,.\-/()]+/g, '') === '') return true;
  const [, label, value] = /^([^:\u2013?_]{2,48}?)\s*(?:[:\u2013?_]+|\s-+(?=\s|$)|$)\s*(.*)$/.exec(t) ?? [];
  if (label && PERSON_FIELD.test(label.trim())) {
    const said = (value ?? '').replace(/^[\s:_.\-0-9)]+$/, '');
    // "Notice period: 30 days" is a condition of the job; a blank one is the form.
    if (/^(?:notice\s+period|n\.?p\.?|(?:total|relevant|overall)\b.*(?:exp|experience).*)$/i.test(label.trim())) return said === '';
    if (said === '' && (/[:\u2013?_-]\s*[\d.)]*\s*$/.test(t) || /\s/.test(label.trim()) || /^(?:total|relevant|venue|ctc|ectc|dob)$/i.test(label.trim()))) return true;
    if (said !== '' && said.split(/\s+/).length <= MAX_VALUE_WORDS && !namesASkill(said)) return true;
  }
  return CONTACT.test(t) && t.split(/\s+/).length <= MAX_CONTACT_WORDS && !namesASkill(t);
}

/** The post without its form. */
export function withoutJobBoardForm(text: string): string {
  return text
    .replace(BOARD_LABEL, '\n')
    .replace(RUN_TOGETHER, '\n')
    .split('\n')
    .map((l) => (LEADING_CODES.test(l) ? l.replace(LEADING_CODES, '') : l))
    .filter((l, i, all) => !isFormLine(l) && (l !== '' || all[i - 1] !== ''))
    .join('\n');
}
