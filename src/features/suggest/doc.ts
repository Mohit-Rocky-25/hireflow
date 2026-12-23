// The same suggestions the screen shows, as text for the PDF, Word and Markdown downloads.
import { getBriefHoursRange } from '../suite/briefs/briefCore';
import type { Suggestions } from './suggest';

export const NEXT_STEPS_TITLE = 'What to build, learn and join for this job';
export const NEXT_STEPS_INTRO = 'Picked from this post and your resume. None of these changes your score.';

export function nextStepsBullets(s: Suggestions): string[] {
  const out: string[] = [];
  for (const p of s.projects) {
    const h = getBriefHoursRange(p.brief);
    out.push([`Project: ${p.brief.title} (about ${h.min} to ${h.max} hours). ${p.reason}.`, p.proves.length ? `Lets you show: ${p.proves.join(', ')}.` : '', ...p.shape].filter(Boolean).join(' '));
  }
  if (s.ownProject) out.push(`Project: ${s.ownProject.title}. ${s.ownProject.steps.join(' ')}`);
  return [...out, ...coursesAndOpenSource(s)];
}

/** Certificates, open source and programmes only. */
export function coursesAndOpenSource(s: Suggestions): string[] {
  const out: string[] = [];
  for (const c of s.certificates) out.push(`Certificate: ${c.record.name}, ${c.record.organizer}. ${c.reason}. ${c.record.officialUrl}`);
  for (const o of s.openSource) out.push(`Open source: ${o.project.repo}. ${o.project.what}. ${o.reason}. How to contribute: ${o.project.guideUrl}`);
  if (s.program) out.push(`Programme: ${s.program.record.name}. ${s.program.reason}. ${s.program.record.officialUrl}`);
  return out;
}
