// ============================================================
// The job post, cut once into what is about the job and what is not. Company profiles, job board fields and the
// recruiter's reply form name plenty of tools ("AWS Consulting Partner", "Security/Datawarehousing"), and none is asked for.
// ============================================================

import { classifyJdHeader } from '../engine/jdSpecification';
import { degreeAsked } from './degrees';
import type { PostFacts } from './types';

/** Opens a part about the employer, on a line of its own or inside a run of text. The colon tells it from a sentence. */
const COMPANY = String.raw`(?:Company\s+(?:Profile|Description|Overview|Information|Details)|About\s+(?:Us|the\s+Company|the\s+Organi[sz]ation|(?:Our\s+)?Company|Client|the\s+Client)|Who\s+We\s+Are)`;
const COMPANY_INLINE = new RegExp(String.raw`(?:^|(?<=[\s.]))${COMPANY}\s*[:\-\u2013]`, 'i');
const COMPANY_LINE = new RegExp(String.raw`^[\s#*]*${COMPANY}\s*[:\-\u2013]?[\s*]*$`, 'i');
/** The job comes back after the company's own words. */
const JOB_AGAIN = /\b(?:Job\s+(?:Description|Title|Summary|Purpose|Responsibilities|Requirements)|(?:Key\s+)?Responsibilities|Requirements|(?:Required|Desired|Key|Technical|Mandatory|Essential)\s+(?:Skills?|Qualifications?|Experience)|Skills?\s+(?:Required|Set)|Qualifications?|Role\s+(?:Description|Overview|Summary)|Roles?\s+(?:and|&)\s+Responsibilities|What\s+You(?:['\u2019]ll|\s+Will)\s+(?:Do|Need|Bring)|Position)\s*:/i;
/** Values a board prints around every post. "Role:" holds the board's own job name, not a skill. */
const BOARD_RUN = /\b(?:Industry(?:\s+Type)?|(?:Industry\s+)?Functional\s+Area|Role\s+Category|Department|Employment\s+Type|Role)\s*:\s*[^:\n]*?(?=\s*\b(?:Industry(?:\s+Type)?\s*:|Functional\s+Area\s*:|Role\s+Category\s*:|Role\s*:|Department\s*:|Employment\s+Type\s*:|Key\s?skills?\b|Desired\s+Candidate\s+Profile\b|Education\b|UG\s*:|Company\s+Profile\b|Download\s+PPT\b)|\n|$)/g;
/** The board's fields come together; one "Role: Backend Developer" alone is the recruiter's own line. */
const BOARD_SURE = /\b(?:Functional\s+Area|Role\s+Category)\s*:/i;
const FURNITURE = /\b(?:Download\s+PPT(?:\s+Photo\s*\d*)?|View\s+Contact\s+Details|Send\s+me\s+Jobs\s+like\s+this|Please\s+refer\s+to\s+the\s+Job\s+description\s+above)\b/gi;
const BOARD_INDUSTRY = /\b(?:Recruiter\s+)?Industry\s*:\s*[^:\n]*?(?=\s*\bFunctional\s+Area\s*:)/i;

/**
 * Posts copied from Indian job boards lose their line breaks: "... debugging skills Experience on BGP Knowledge of LDP Desired:
 * Python". A new ask opens with a capital after a word that ended the last one, and each gets its own line again.
 */
const ASK_OPENS = /(?<=[a-z0-9)+#%])(?<!\b(?:[Ee]ducational?|[Ww]ork|[Jj]ob|[Tt]echnical|[Pp]rimary|[Ss]econdary|[Nn]otice|[Tt]otal|[Aa]nd|[Mm]andatory|[Rr]equired|[Dd]esired|[Pp]referred|[Kk]ey|[Vv]ery|[Mm]ust|[Ss]hould|[Ww]ith|[Oo]f|[Ii]n|[Oo]r|[Yy]our|[Oo]ur|[Tt]he|[Aa]n?|[Hh]ave|[Hh]as))[ \t]+(?=(?:(?:Experienced?|Expertise|Proficien(?:t|cy)|Exposure|Knowledge|Understanding|Familiar(?:ity)?|Hands[\s-]on|Working\s+(?:knowledge|experience)|Command)\s+(?:in|on|with|of|to|over|at)\b|(?:Strong|Good|Excellent|Sound|Solid|Thorough|Basic|Deep|Proven|Overall|Extensive)\s+[a-z]+|(?:Must|Should)\s+(?:have|be|know|possess)\b|Ability\s+to\b|Able\s+to\b|Responsible\s+for\b|(?:Desired|Preferred|Mandatory|Required|Experience|Optional|Nice\s+to\s+have|Good\s+to\s+have|Primary\s+Skills?|Secondary\s+Skills?|Key\s?skills?|Technical\s+Skills?|Skills?|Location|Job\s+Location|Work\s+Location|Notice\s+[Pp]eriod|Years\s+of\s+Experience|Total\s+Experience|Educational?\s+Qualifications?|Qualifications?|Roles?\s+(?:and|&)\s+Responsibilities|Responsibilities)\s*(?::|(?=\d)|(?=BE\b|B\.)))|Years\s+of\s+Experience\b|Educational?\s+Qualifications?\b)/g;
/** Shorter lines are sentences a person laid out. */
const RUN_ON = 90;
/** "Years of Experience" on one line and "10+ yrs" on the next are one field. */
const LABEL_CUT_OFF = /((?:^|\n)[ \t]*(?:(?:Years\s+of|Total|Relevant|Work|Overall)\s+)?Experience)[ \t]*:?[ \t]*\n[ \t]*(?=\d)/gi;
export function openRunOn(text: string): string {
  return text.split('\n').map((l) => (l.length < RUN_ON ? l : l.replace(ASK_OPENS, '\n'))).join('\n').replace(LABEL_CUT_OFF, '$1: ');
}

export function cutPost(text: string): { work: string; aside: string } {
  const aside: string[] = [];
  const drop = (t: string) => { aside.push(t.trim()); return '\n'; };
  let t = text.replace(/\r\n?/g, '\n').replace(FURNITURE, drop);
  if (BOARD_SURE.test(t)) t = t.replace(BOARD_INDUSTRY, drop).replace(BOARD_RUN, drop).replace(/\bSalary\s*:\s*Not\s+Disclosed\s+by\s*(?:Recruiter)?/gi, drop);
  const work: string[] = [];
  let company = false;
  for (const line of t.split('\n')) {
    if (COMPANY_LINE.test(line)) { company = true; aside.push(line); continue; }
    const at = company ? null : COMPANY_INLINE.exec(line);
    if (at) {
      const rest = line.slice(at.index);
      const back = JOB_AGAIN.exec(rest.slice(at[0].length));
      if (line.slice(0, at.index).trim()) work.push(line.slice(0, at.index).trimEnd());
      if (back) { aside.push(rest.slice(0, at[0].length + back.index)); work.push(rest.slice(at[0].length + back.index)); }
      else { aside.push(rest); company = true; }
      continue;
    }
    if (company) {
      const header = classifyJdHeader(line.trim());
      if ((header && header.kind !== 'context' && header.kind !== 'skip') || JOB_AGAIN.test(line.slice(0, 60))) company = false;
    }
    (company ? aside : work).push(line);
  }
  // Nothing to set aside: the post stays exactly as written.
  if (aside.length === 0) return { work: openRunOn(text), aside: '' };
  const kept = openRunOn(work.join('\n')).replace(/\n{3,}/g, '\n\n').trim();
  // A post that opens with "About us:" and never says where the job starts is kept whole: losing it is worse.
  const enough = kept.split(/\s+/).length >= Math.min(25, text.split(/\s+/).length * 0.15);
  return enough ? { work: kept, aside: aside.filter(Boolean).join('\n') } : { work: openRunOn(text), aside: '' };
}

const POSTS = new Map<string, PostFacts>();
const KEPT = 60;
export function readPost(text: string): PostFacts {
  let known = POSTS.get(text);
  if (!known) {
    const { work, aside } = cutPost(text);
    known = { work, aside, degree: degreeAsked(text.replace(/\r\n?/g, '\n'), work) };
    if (POSTS.size >= KEPT) POSTS.clear();
    POSTS.set(text, known);
  }
  return known;
}
