// ============================================================
// V6 report content for the downloads (PDF, Word, Markdown)
// One builder, so every format shows the same sections and the same numbers as the screen.
// ============================================================

import { HIREFLOW_VERSION } from '@/config/release';
import { fillDraft, type LineDraft } from '@/features/ats/v6/joinAnswer';
import type { WeakBulletRewrite } from '@/features/ats/engine/types';
import type { RoasterReportV6 } from '@/features/ats/v6/types';
import type { Suggestions } from '@/features/suggest/suggest';
import { NEXT_STEPS_INTRO, NEXT_STEPS_TITLE, nextStepsBullets } from '@/features/suggest/doc';
import {
  ELIGIBILITY_LABEL,
  ELIGIBILITY_STATUS_LABEL,
  FIT_SCORE_NAME,
  LEVEL_LABEL, levelText,
  LEVEL_ORDER,
  QUALITY_FIX,
  QUALITY_SCORE_NAME,
  TAG_LABEL,
  TAG_ORDER,
  fitMethodLines,
  fitWithheld,
  gradeLabel,
  provisionalText,
  rangeText,
} from '@/features/ats/v6/labels';

/** A line to improve, in one sentence: the question for reports since 24 Dec 2026, the old rewrite before that. */
export function afterText(rw: { structuredRewrite?: string; templateRewrite: string; weakness: string; question?: string; questionHint?: string; originalBullet: string; draft?: LineDraft; ai?: WeakBulletRewrite['ai'] }): string {
  if (rw.ai?.versions.length) return rw.ai.versions.map((v, i) => `${rw.ai!.versions.length > 1 ? `Way ${i + 1}` : 'New line'}: ${v.text}.${v.checks.length ? ` (${v.checks.join(' ')})` : ''}`).join(' ');
  if (rw.draft?.slots.length) return `Shape: ${fillDraft(rw.draft, [], 'show')}. ${rw.draft.slots.map((x) => `${x.ask} (for example: ${x.hint})`).join(' ')}`;
  const text = rw.structuredRewrite || rw.templateRewrite;
  if (!rw.question) return `After (${rw.weakness}): ${text}`;
  return `${text !== rw.originalBullet ? `Start with: ${text}. ` : ''}${rw.question} For example: ${rw.questionHint}.`;
}

export interface V6DocTable {
  head: string[];
  rows: string[][];
  /** Relative column widths, summing to 1. */
  widths: number[];
}

export interface V6DocSection {
  id: 'fit' | 'fix_first' | 'changes' | 'next_steps' | 'requirements' | 'quality' | 'method';
  title: string;
  subtitle?: string;
  paragraphs: string[];
  tables: V6DocTable[];
  bullets: string[];
}

export function v6HeadlineText(v6: RoasterReportV6): string {
  const prov = provisionalText(v6);
  if (fitWithheld(v6)) return `${FIT_SCORE_NAME}: not scored${prov ? ` · ${prov}` : ''}`;
  return `${FIT_SCORE_NAME}: ${v6.fit.value} / 100 (range ${rangeText(v6.fit)}) · Grade ${v6.fit.grade}${prov ? ` · ${prov}` : ''}`;
}

export function v6DocSections(v6: RoasterReportV6, suggestions?: Suggestions | null): V6DocSection[] {
  const out: V6DocSection[] = [];

  const countsRows = TAG_ORDER.filter((t) => LEVEL_ORDER.some((l) => v6.counts[t][l] > 0)).map((t) => [
    TAG_LABEL[t],
    ...LEVEL_ORDER.map((l) => String(v6.counts[t][l])),
  ]);
  const tables: V6DocTable[] = [];
  if (countsRows.length > 0) {
    tables.push({ head: ['Group', ...LEVEL_ORDER.map((l) => LEVEL_LABEL[l])], rows: countsRows, widths: [0.16, ...LEVEL_ORDER.map(() => 0.84 / LEVEL_ORDER.length)] });
  }
  if (v6.eligibility.length > 0) {
    tables.push({
      head: ['Condition', 'The post says', 'Your resume says', 'Result'],
      rows: v6.eligibility.map((e) => [
        ELIGIBILITY_LABEL[e.kind],
        e.jdQuote,
        e.resumeQuote ?? (e.kind === 'years' ? e.note : 'Not stated'),
        ELIGIBILITY_STATUS_LABEL[e.status] + (e.note && e.kind !== 'years' ? ` (${e.note})` : ''),
      ]),
      widths: [0.16, 0.34, 0.3, 0.2],
    });
  }
  out.push({
    id: 'fit',
    title: 'Overview: Fit score and grade',
    subtitle: 'How much of this job post your resume shows, with proof',
    paragraphs: [
      v6HeadlineText(v6),
      `${gradeLabel(v6)}. ${v6.summary}`,
      `Next step: ${v6.guidance}.`,
      `${QUALITY_SCORE_NAME}: ${v6.quality.value} / 100 (scored separately; it does not change the Fit score).`,
    ],
    tables,
    bullets: [],
  });

  out.push({
    id: 'fix_first',
    title: 'Fix first',
    subtitle: 'In order of what helps most; no points promised',
    paragraphs: v6.fixFirst.length === 0 ? ['Nothing urgent to fix for this post.'] : [],
    tables: [],
    bullets: v6.fixFirst.map((f, i) => `${i + 1}. ${f.text}`),
  });

  // What to change in the resume: the same list the Overview tab shows.
  const rewrites = [...(v6.learning.rewrites ?? [])].sort((a, b) => a.score - b.score).slice(0, 3);
  const exampleFor = new Map(v6.learning.items.map((i) => [i.skillId, i.exampleBullet] as const));
  const toShow = v6.requirements.filter((r) => r.level !== 'work' && r.level !== 'project');
  const changeBullets: string[] = [];
  for (const rw of rewrites) {
    changeBullets.push(`Make clearer: "${rw.originalBullet}". ${afterText(rw)}`);
  }
  for (const r of toShow.slice(0, 6)) {
    const ex = r.skillIds.map((id) => exampleFor.get(id)).find(Boolean);
    changeBullets.push(
      r.level === 'listed'
        ? `Show ${r.label} (${TAG_LABEL[r.tag]}) in a work or project bullet${ex ? `, e.g. ${ex}` : ''}.`
        : r.level === 'learning'
        ? `${r.label} (${TAG_LABEL[r.tag]}): your resume says you are learning it, which earns a small part of the points. Finish one small project with it and add that line.`
        : r.level === 'contradicted'
        ? `${r.label} (${TAG_LABEL[r.tag]}): your resume says you have not used it yet; build proof before claiming it.`
        : `${r.label} (${TAG_LABEL[r.tag]}) was not found: add a bullet if you have used it, or plan a small project that uses it.`
    );
  }
  for (const c of v6.qualityChecks.filter((q) => q.score < 1)) {
    changeBullets.push(`${c.label} (${c.detail}): ${QUALITY_FIX[c.id].action}`);
  }
  out.push({
    id: 'changes',
    title: 'What to change in your resume',
    subtitle: 'Use only what is true; a percentage is never needed',
    paragraphs: changeBullets.length === 0 ? ['Nothing to change for this post.'] : [],
    tables: [],
    bullets: changeBullets,
  });

  const nextSteps = suggestions ? nextStepsBullets(suggestions) : [];
  if (nextSteps.length) out.push({ id: 'next_steps', title: NEXT_STEPS_TITLE, subtitle: NEXT_STEPS_INTRO, paragraphs: [], tables: [], bullets: nextSteps });

  out.push({
    id: 'requirements',
    title: 'Skills: requirements from the job post',
    subtitle: 'Each row quotes the post and the resume line behind its level',
    paragraphs: v6.requirements.length === 0 ? ['No skills were found in this job post.'] : [],
    tables:
      v6.requirements.length === 0
        ? []
        : [
            {
              head: ['Group', 'Skill', 'Evidence', 'Your resume line', 'Next step'],
              rows: v6.requirements.map((r) => [
                TAG_LABEL[r.tag],
                r.label + (r.skillIds.length > 1 ? ` (any one of ${r.skillIds.length})` : ''),
                levelText(r) + (r.ask ? ' (please confirm)' : r.confirmed ? ' (confirmed by you)' : ''),
                r.resumeQuote ?? '—',
                [r.fix, ...r.advice.map((a) => a.text)].filter(Boolean).join(' ') || '—',
              ]),
              widths: [0.1, 0.17, 0.13, 0.32, 0.28],
            },
          ],
    bullets: [],
  });

  out.push({
    id: 'quality',
    title: `Resume audit: ${QUALITY_SCORE_NAME} ${v6.quality.value} / 100`,
    subtitle: `Average of ${v6.qualityChecks.length} checks`,
    paragraphs: [],
    tables: [
      {
        head: ['Check', 'Result', 'Detail'],
        rows: v6.qualityChecks.map((c) => [
          c.label,
          c.kind === 'pass_fail' ? (c.score >= 1 ? 'Pass' : 'Fix') : `${Math.round(c.score * 100)}%`,
          [c.detail, ...c.examples.slice(0, 2).map((e) => `"${e}"`)].join(' '),
        ]),
        widths: [0.3, 0.12, 0.58],
      },
    ],
    bullets: [],
  });

  out.push({
    id: 'method',
    title: 'How the Fit score works',
    subtitle: HIREFLOW_VERSION,
    paragraphs: [],
    tables: [],
    bullets: [...fitMethodLines(), ...v6.limits.map((l) => `Limit: ${l}`)],
  });

  return out;
}

/** Markdown for the V6 sections (used by the Markdown download and tests). */
export function v6Markdown(v6: RoasterReportV6, suggestions?: Suggestions | null): string[] {
  const esc = (v: string) => v.replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');
  const lines: string[] = [];
  for (const sec of v6DocSections(v6, suggestions)) {
    lines.push(`### ${sec.title}`);
    if (sec.subtitle) lines.push(`_${sec.subtitle}_`);
    lines.push('');
    for (const p of sec.paragraphs) lines.push(p, '');
    for (const t of sec.tables) {
      lines.push(`| ${t.head.map(esc).join(' | ')} |`);
      lines.push(`| ${t.head.map(() => ':---').join(' | ')} |`);
      for (const r of t.rows) lines.push(`| ${r.map(esc).join(' | ')} |`);
      lines.push('');
    }
    for (const b of sec.bullets) lines.push(b.match(/^\d+\./) ? b : `- ${b}`);
    if (sec.bullets.length) lines.push('');
  }
  return lines;
}
