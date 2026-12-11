// ============================================================
// V6 report content for the downloads (PDF, Word, Markdown)
// One builder, so every format shows the same sections and the same numbers as the screen.
// ============================================================

import type { RoasterReportV6 } from '@/features/ats/v6/types';
import {
  ELIGIBILITY_LABEL,
  ELIGIBILITY_STATUS_LABEL,
  FIT_SCORE_NAME,
  LEVEL_LABEL,
  LEVEL_ORDER,
  QUALITY_SCORE_NAME,
  TAG_LABEL,
  TAG_ORDER,
  fitMethodLines,
  gradeLabel,
  provisionalText,
  rangeText,
} from '@/features/ats/v6/labels';

export interface V6DocTable {
  head: string[];
  rows: string[][];
  /** Relative column widths, summing to 1. */
  widths: number[];
}

export interface V6DocSection {
  id: 'fit' | 'fix_first' | 'requirements' | 'quality' | 'method';
  title: string;
  subtitle?: string;
  paragraphs: string[];
  tables: V6DocTable[];
  bullets: string[];
}

export function v6HeadlineText(v6: RoasterReportV6): string {
  const prov = provisionalText(v6);
  return `${FIT_SCORE_NAME}: ${v6.fit.value} / 100 (range ${rangeText(v6.fit)}) · Grade ${v6.fit.grade}${prov ? ` · ${prov}` : ''}`;
}

export function v6DocSections(v6: RoasterReportV6): V6DocSection[] {
  const out: V6DocSection[] = [];

  const countsRows = TAG_ORDER.filter((t) => LEVEL_ORDER.some((l) => v6.counts[t][l] > 0)).map((t) => [
    TAG_LABEL[t],
    ...LEVEL_ORDER.map((l) => String(v6.counts[t][l])),
  ]);
  const tables: V6DocTable[] = [];
  if (countsRows.length > 0) {
    tables.push({ head: ['Group', ...LEVEL_ORDER.map((l) => LEVEL_LABEL[l])], rows: countsRows, widths: [0.2, 0.16, 0.16, 0.16, 0.16, 0.16] });
  }
  if (v6.eligibility.length > 0) {
    tables.push({
      head: ['Condition', 'The post says', 'Your resume says', 'Result'],
      rows: v6.eligibility.map((e) => [
        ELIGIBILITY_LABEL[e.kind],
        e.jdQuote,
        e.resumeQuote ?? 'Not stated',
        ELIGIBILITY_STATUS_LABEL[e.status] + (e.note ? ` (${e.note})` : ''),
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
                LEVEL_LABEL[r.level] + (r.unsure ? ' (unsure)' : ''),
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
    subtitle: `Model ${v6.modelVersion}`,
    paragraphs: [],
    tables: [],
    bullets: [...fitMethodLines(), ...v6.limits.map((l) => `Limit: ${l}`)],
  });

  return out;
}

/** Markdown for the V6 sections (used by the Markdown download and tests). */
export function v6Markdown(v6: RoasterReportV6): string[] {
  const esc = (v: string) => v.replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');
  const lines: string[] = [];
  for (const sec of v6DocSections(v6)) {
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
