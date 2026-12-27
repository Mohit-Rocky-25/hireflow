// A job post can ask for a certificate itself ("ISTQB certification", "SC-200 or Security+"). A certificate is passed or not:
// it needs no work line to prove it, so a resume that says it was passed gets full credit (owner decision, 27 Dec 2026).
import { SKILL_BY_ID } from '../knowledge/taxonomy';
import { askedName } from './askedNames';
import type { DirectMention } from './levels';
import { stanceOf } from './named';
import type { RequirementRow } from './types';

/** The names Microsoft, AWS and others give their exams. */
const EXAM_CODE = /\b(?:AZ|SC|DP|PL|AI|MS|MB|MD|SY0|N10|CS0|PT0|SAA|SAP|CLF|DVA|SOA|DOP|MLS|GH|1Z0|H12|JN0|CKA|CKAD|CKS)-?\d{0,4}\b/;
const CERTIFICATE = /\bcertif(?:ied|icat\w*)\b/i;
/** Which certificate of a family: "AWS Certified Developer" is not "AWS Certified Cloud Practitioner". */
const WHICH = /\b(?:practitioner|associate|professional|specialty|expert|fundamentals|foundation|architect|developer|administrator|admin|engineer|analyst|security|network(?:ing)?|data|machine\s+learning|devops|sysops|advanced|intermediate)\b/gi;
const PASSED = /\b(?:certified|certificat\w*|passed|cleared|scored?|holder)\b/i;
/** A course about it, or an exam still to come. */
const NOT_THE_EXAM = /\b(?:courses?|training|workshop|bootcamp|preparing|preparation|pursuing|planned|planning|expected|ongoing|in\s+progress|not\s+(?:yet\s+)?(?:taken|passed)|scheduled|registered|booked|appearing|awaiting|upcoming|target(?:ing)?)\b/i;

const isCertificateName = (id: string) => askedName(id)?.field === 'certificates' || id === 'security_certifications';
const near = (text: string, name: string): boolean => {
  const n = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![A-Za-z0-9])${n}(?![A-Za-z0-9])[^,;.|]{0,40}\\bcertif|\\bcertif(?:ied|icat\\w*)\\s+(?:in|for|on|as)?[^,;.|]{0,25}(?<![A-Za-z0-9])${n}(?![A-Za-z0-9])`, 'i').test(text);
};
const words = (t: string) => new Set((t.match(WHICH) ?? []).map((w) => w.toLowerCase().replace(/^admin$/, 'administrator')));

/** Whether the row asks for a certificate rather than for the skill. */
function asksCertificate(row: RequirementRow, id: string): boolean {
  const name = row.optionNames?.[id] ?? row.label;
  return isCertificateName(id) || EXAM_CODE.test(name) || (CERTIFICATE.test(row.jdQuote) && [name, SKILL_BY_ID.get(id)?.canonical ?? name].some((n) => near(row.jdQuote, n)));
}

function heldLine(row: RequirementRow, id: string, mentions: readonly DirectMention[]): DirectMention | undefined {
  // A certificate with a name of its own needs no more; "AWS certification" must be the one the post names.
  const which = isCertificateName(id) ? [] : [...words(row.jdQuote)];
  return mentions.find((m) => {
    if (m.learning || NOT_THE_EXAM.test(m.line) || !(m.section === 'certifications' || PASSED.test(m.line)) || stanceOf(new Set([id]), m) !== 'claims') return false;
    if (!isCertificateName(id) && !CERTIFICATE.test(m.line) && !EXAM_CODE.test(m.line)) return false;
    const has = words(m.line);
    return which.every((w) => has.has(w));
  });
}

export function holdCertificates(rows: RequirementRow[], index: ReadonlyMap<string, DirectMention[]>): void {
  for (const row of rows) {
    for (const id of row.skillIds) {
      if (!asksCertificate(row, id)) continue;
      const m = heldLine(row, id, index.get(id) ?? []);
      if (!m) {
        // "Platform Developer I: exam booked for February": on the way, so not a skill that is only listed.
        const ahead = isCertificateName(id) && row.skillIds.length === 1 ? (index.get(id) ?? []) : [];
        if (row.level !== 'contradicted' && ahead.length > 0 && ahead.every((x) => NOT_THE_EXAM.test(x.line))) Object.assign(row, { level: 'learning', resumeQuote: ahead[0].line, unsure: false, advice: [], fix: `Your resume says ${row.label} is still ahead of you, so it earns a small part of the points. It counts in full once you have passed.` });
        continue;
      }
      const name = row.optionNames?.[id] ?? row.label;
      Object.assign(row, { level: 'work', held: true, label: name, shownId: id, resumeQuote: m.line, unsure: false, fix: null, advice: [], through: undefined, projectDepth: undefined });
      break;
    }
  }
}
