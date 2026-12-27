// ============================================================
// ATS Resume Roaster — market-standard PDF report
// One document with everything the Resume Roaster screen shows, in reading order:
// summary -> requirement match -> fixes -> rewrites -> formatting -> learning plan -> score details.
// Numbers come straight from the engine result the user saw; nothing is recomputed or invented.
// ============================================================

import { clip } from '@/lib/clip';
import { versionLabel } from '@/config/release';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import type { AtsEngineResult, SkillResult } from '@/features/ats/engine/types';
import { fixGapLabel } from '@/features/ats/reportLabels';
import type { DossierModel } from './dossierModel';
import { safePdfText } from './exportPdf';
import { afterText, v6DocSections } from './v6Content';
import { NEXT_STEPS_INTRO, NEXT_STEPS_TITLE, nextStepsBullets } from '@/features/suggest/doc';
import {
  ELIGIBILITY_LABEL,
  ELIGIBILITY_STATUS_LABEL,
  LEVEL_LABEL, levelText,
  TAG_LABEL,
  fitMethodLines,
  gradeLabel,
  provisionalText,
  rangeText,
  fitWithheld,
  NOT_SCORED,
} from '@/features/ats/v6/labels';
import type { EvidenceLevel } from '@/features/ats/v6/types';

function levelColor(l: EvidenceLevel): RGB {
  return l === 'work' || l === 'project' ? GOOD : l === 'listed' ? WARN : BAD;
}

const A4: [number, number] = [595.28, 841.89];
const M = 48; // page margin
const INK = rgb(0.1, 0.1, 0.12);
const MUTED = rgb(0.38, 0.4, 0.44);
const RULE = rgb(0.85, 0.86, 0.88);
const ACCENT = rgb(0.05, 0.4, 0.36);
const GOOD = rgb(0.1, 0.5, 0.25);
const WARN = rgb(0.72, 0.45, 0.02);
const BAD = rgb(0.75, 0.15, 0.15);
const SOFT = rgb(0.95, 0.97, 0.96);

export const SKILL_STATUS_LABEL: Record<SkillResult['status'], string> = {
  verified: 'Shown in your work',
  inferred: 'Implied by a related skill',
  weak: 'Listed only, no proof',
  missing: 'Not found',
};

function statusColor(s: SkillResult['status']): RGB {
  return s === 'verified' ? GOOD : s === 'missing' ? BAD : WARN;
}

interface Ctx {
  doc: PDFDocument;
  page: PDFPage;
  y: number;
  reg: PDFFont;
  bold: PDFFont;
  ital: PDFFont;
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const clean = safePdfText(text).trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let line = '';
  for (let w of words) {
    // Hard-break words wider than the column (long URLs).
    while (font.widthOfTextAtSize(w, size) > width) {
      let cut = w.length - 1;
      while (cut > 1 && font.widthOfTextAtSize(w.slice(0, cut), size) > width) cut--;
      if (line) { lines.push(line); line = ''; }
      lines.push(w.slice(0, cut));
      w = w.slice(cut);
    }
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) > width && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function newPage(c: Ctx): void {
  c.page = c.doc.addPage(A4);
  c.y = A4[1] - M;
}

function ensure(c: Ctx, h: number): void {
  if (c.y - h < M + 24) newPage(c);
}

interface TextOpts { size?: number; font?: PDFFont; color?: RGB; x?: number; width?: number; gap?: number }

function text(c: Ctx, str: string, o: TextOpts = {}): void {
  const size = o.size ?? 9.5;
  const font = o.font ?? c.reg;
  const x = o.x ?? M;
  const width = o.width ?? A4[0] - M - x;
  const lh = size * 1.35;
  for (const line of wrap(str, font, size, width)) {
    ensure(c, lh);
    c.page.drawText(line, { x, y: c.y - size, size, font, color: o.color ?? INK });
    c.y -= lh;
  }
  c.y -= o.gap ?? 0;
}

function section(c: Ctx, n: number, title: string, intro?: string): void {
  ensure(c, 70);
  c.y -= 10;
  c.page.drawText(safePdfText(`${n}. ${title}`), { x: M, y: c.y - 14, size: 14, font: c.bold, color: ACCENT });
  c.y -= 20;
  c.page.drawLine({ start: { x: M, y: c.y }, end: { x: A4[0] - M, y: c.y }, thickness: 0.8, color: ACCENT });
  c.y -= 8;
  if (intro) text(c, intro, { size: 9, color: MUTED, gap: 4 });
}

function sub(c: Ctx, title: string): void {
  ensure(c, 30);
  c.y -= 4;
  text(c, title, { size: 10.5, font: c.bold, gap: 2 });
}

function bullets(c: Ctx, items: string[], o: TextOpts = {}): void {
  const size = o.size ?? 9.5;
  for (const it of items.filter(Boolean)) {
    ensure(c, size * 1.4);
    c.page.drawText('-', { x: (o.x ?? M) + 2, y: c.y - size, size, font: c.reg, color: o.color ?? INK });
    text(c, it, { ...o, x: (o.x ?? M) + 12 });
  }
}

interface Col { header: string; width: number }

function table(c: Ctx, cols: Col[], rows: Array<Array<{ t: string; color?: RGB; bold?: boolean }>>, size = 8.5): void {
  const pad = 4;
  const lh = size * 1.3;
  const drawHeader = () => {
    const h = lh + pad * 2;
    ensure(c, h + lh * 2);
    c.page.drawRectangle({ x: M, y: c.y - h, width: A4[0] - 2 * M, height: h, color: SOFT });
    let x = M;
    for (const col of cols) {
      c.page.drawText(safePdfText(col.header), { x: x + pad, y: c.y - pad - size, size, font: c.bold, color: INK });
      x += col.width;
    }
    c.y -= h;
  };
  drawHeader();
  for (const row of rows) {
    const cellLines = row.map((cell, i) => wrap(cell.t, cell.bold ? c.bold : c.reg, size, cols[i].width - pad * 2));
    const h = Math.max(1, ...cellLines.map((l) => l.length)) * lh + pad * 2;
    if (c.y - h < M + 24) { newPage(c); drawHeader(); }
    let x = M;
    cellLines.forEach((lines, i) => {
      lines.forEach((ln, j) => {
        c.page.drawText(ln, { x: x + pad, y: c.y - pad - size - j * lh, size, font: row[i].bold ? c.bold : c.reg, color: row[i].color ?? INK });
      });
      x += cols[i].width;
    });
    c.y -= h;
    c.page.drawLine({ start: { x: M, y: c.y }, end: { x: A4[0] - M, y: c.y }, thickness: 0.4, color: RULE });
  }
  c.y -= 6;
}

function statBox(c: Ctx, x: number, w: number, label: string, value: string, color: RGB = INK): void {
  c.page.drawRectangle({ x, y: c.y - 46, width: w, height: 46, borderColor: RULE, borderWidth: 0.8 });
  c.page.drawText(safePdfText(value), { x: x + 8, y: c.y - 24, size: 15, font: c.bold, color });
  c.page.drawText(safePdfText(label), { x: x + 8, y: c.y - 38, size: 7.5, font: c.reg, color: MUTED });
}

function bandColor(score: number): RGB {
  return score >= 75 ? GOOD : score >= 55 ? WARN : BAD;
}

export async function generateAtsRoasterReport(model: DossierModel, r: AtsEngineResult | null): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(safePdfText(`ATS Resume Report - ${model.target.roleTitle || 'Target role'}`));
  doc.setProducer('HireFlow');
  const c: Ctx = {
    doc,
    page: doc.addPage(A4),
    y: A4[1] - M,
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    ital: await doc.embedFont(StandardFonts.HelveticaOblique),
  };

  const v6 = model.v6 ?? r?.v6;
  const score = v6 ? v6.fit.value : r?.score ?? model.headline.score;
  const role = model.target.roleTitle || r?.targetRoleTitle || 'Target role';
  const company = model.target.company || r?.employerName || '';
  const candidate = model.candidate.name || r?.candidateName || 'Candidate';
  const skills = r?.skillResults ?? [];
  const must = skills.filter((s) => s.required === 'must');
  const rewrites = r?.learningPath?.rewrites ?? [];
  const lp = r?.learningPath;

  // ---------- Page 1: summary ----------
  c.page.drawText('ATS RESUME REPORT', { x: M, y: c.y - 10, size: 9, font: c.bold, color: ACCENT });
  c.y -= 18;
  text(c, `${candidate}`, { size: 20, font: c.bold });
  text(c, `Target: ${role}${company ? ` at ${company}` : ''}`, { size: 11, color: MUTED });
  text(c, `Generated ${model.meta.generatedAt.slice(0, 10)} - ${versionLabel(Boolean(v6 ?? model.v6))}`, { size: 8.5, color: MUTED, gap: 10 });

  const boxW = (A4[0] - 2 * M - 30) / 4;
  ensure(c, 60);
  if (v6) {
    const req = v6.requirements.filter((x) => x.tag === 'required');
    const shown = req.filter((x) => x.level === 'work' || x.level === 'project' || x.level === 'listed').length;
    if (fitWithheld(v6)) {
      statBox(c, M, boxW, 'Fit score', NOT_SCORED);
      statBox(c, M + (boxW + 10), boxW, 'Score range', '-');
    } else {
      statBox(c, M, boxW, `Fit score - Grade ${v6.fit.grade}`, `${v6.fit.value}/100`, bandColor(v6.fit.value));
      statBox(c, M + (boxW + 10), boxW, 'Score range', rangeText(v6.fit));
    }
    statBox(c, M + 2 * (boxW + 10), boxW, 'Required items shown', req.length ? `${shown}/${req.length}` : '-');
    statBox(c, M + 3 * (boxW + 10), boxW, 'Resume quality score', `${v6.quality.value}/100`);
  } else {
  statBox(c, M, boxW, `Match score${r?.band ? ` - ${r.band}` : ''}`, `${score}/100`, bandColor(score));
  const mustInferred = must.filter((s) => s.status === 'inferred').length;
  statBox(
    c,
    M + (boxW + 10),
    boxW,
    mustInferred > 0 ? `Must-haves shown by name (+${mustInferred} through related work)` : 'Must-haves shown in your work',
    r?.mustHavesMet ?? `${must.filter((s) => s.status === 'verified').length}/${must.length}`
  );
  statBox(c, M + 2 * (boxW + 10), boxW, 'Job keywords not found', String(r?.missingKeywordsCount ?? skills.filter((s) => s.status === 'missing').length));
  statBox(c, M + 3 * (boxW + 10), boxW, 'Bullets with a number', r ? `${Math.round((r.audit.metricsRatio || 0) * 100)}%` : '-');
  }
  c.y -= 58;

  if (v6) {
    text(c, `${gradeLabel(v6)}. ${v6.summary}`, { size: 11.5, font: c.bold, gap: 4 });
    text(c, `Next step: ${v6.guidance}`, { size: 10, color: ACCENT, font: c.bold, gap: 4 });
    const prov = provisionalText(v6);
    if (prov) text(c, `${prov}: the score's values have not yet been checked against human screeners.`, { size: 9, color: MUTED, gap: 4 });
    if (v6.eligibility.length) {
      sub(c, 'Eligibility the post states');
      table(c, [
        { header: 'Condition', width: 85 },
        { header: 'The post says', width: 170 },
        { header: 'Your resume says', width: A4[0] - 2 * M - 345 },
        { header: 'Result', width: 90 },
      ], v6.eligibility.map((e) => [
        { t: ELIGIBILITY_LABEL[e.kind], bold: true },
        { t: e.jdQuote },
        { t: e.resumeQuote ?? (e.kind === 'years' ? e.note : 'Not stated'), color: MUTED },
        { t: ELIGIBILITY_STATUS_LABEL[e.status], color: e.status === 'pass' ? GOOD : e.status === 'check' ? WARN : BAD },
      ]));
    }
    if (v6.fixFirst.length) {
      sub(c, 'Fix first');
      v6.fixFirst.forEach((f, i) => text(c, `${i + 1}. ${f.text}`, { size: 9.5, gap: 2 }));
    }
  } else {
  const verdict = r?.quickRoast?.oneLineVerdict || r?.headline || model.headline.readinessStatus;
  if (verdict) text(c, verdict, { size: 11.5, font: c.bold, gap: 4 });
  if (r?.applicationGuidance) text(c, `Recommendation: ${r.applicationGuidance}`, { size: 10, color: ACCENT, font: c.bold, gap: 4 });
  if (r?.bandDetails) text(c, `Likely score range given parsing uncertainty: ${r.bandDetails.low}-${r.bandDetails.high}. Confidence: ${r.confidence}.`, { size: 9, color: MUTED, gap: 4 });
  if (r?.oneParagraphSummary) text(c, r.oneParagraphSummary, { size: 9.5, gap: 8 });

  if (r?.fixFirst?.length) {
    sub(c, 'Do these first');
    r.fixFirst.slice(0, 3).forEach((f, i) => text(c, `${i + 1}. [${fixGapLabel(f.type)}] ${f.title}: ${f.reason}`, { size: 9.5, gap: 2 }));
  }

  }

  const strengths = r?.quickRoast?.strengths ?? [];
  if (strengths.length) {
    sub(c, 'What already works');
    bullets(c, strengths.slice(0, 5).map((s) => `${s.title}${s.evidenceQuote ? ` - "${s.evidenceQuote}"` : ''}`), { size: 9 });
  }

  // ---------- 1. Requirement match ----------
  if (v6) {
    section(c, 1, 'Job requirement match', 'Every skill the job post asks for, grouped as the post groups it, with the resume line behind each level. Only listed means named in your skills or summary with no bullet using it.');
    if (v6.requirements.length === 0) text(c, 'No skills were found in this job post.', { color: MUTED });
    else
      table(c, [
        { header: 'Group', width: 60 },
        { header: 'Skill', width: 105 },
        { header: 'Evidence', width: 85 },
        { header: 'Your resume line', width: A4[0] - 2 * M - 250 },
      ], v6.requirements.map((row) => [
        { t: TAG_LABEL[row.tag] },
        { t: row.label + (row.skillIds.length > 1 ? ` (any one of ${row.skillIds.length})` : ''), bold: true },
        { t: levelText(row) + (row.ask ? ' (please confirm)' : row.confirmed ? ' (confirmed by you)' : ''), color: levelColor(row.level) },
        { t: row.resumeQuote ? `"${clip(row.resumeQuote, 180)}"` : (row.advice[0]?.text ?? '-'), color: MUTED },
      ]));
  } else if (skills.length) {
    section(c, 1, 'Job requirement match', 'Every skill the job description asks for, and whether your resume proves it. "Shown in your work" needs a bullet or project that uses the skill; a skills-list mention alone is "Listed only".');
    const order = { missing: 0, weak: 1, inferred: 2, verified: 3 } as const;
    const sorted = [...skills].sort((a, b) =>
      (a.required === b.required ? 0 : a.required === 'must' ? -1 : 1) || order[a.status] - order[b.status] || b.weight - a.weight);
    table(c, [
      { header: 'Skill', width: 110 },
      { header: 'Needed', width: 55 },
      { header: 'Status', width: 105 },
      { header: 'Evidence from your resume', width: A4[0] - 2 * M - 270 },
    ], sorted.map((s) => [
      { t: s.canonical + (s.orAlternatives?.length ? ` (or ${s.orAlternatives.join(', ')})` : ''), bold: true },
      { t: s.required === 'must' ? 'Must-have' : 'Preferred' },
      {
        t:
          s.status === 'inferred' && s.evidence?.[0]?.sourceType === 'AI_READ'
            ? 'Shown through your wording (AI-read, partial credit)'
            : s.status === 'inferred' && s.satisfiedByCanonical && s.satisfiedByCanonical !== s.canonical
              ? `${SKILL_STATUS_LABEL.inferred} (${s.satisfiedByCanonical})`
              : SKILL_STATUS_LABEL[s.status],
        color: statusColor(s.status),
      },
      { t: s.evidence?.[0]?.quote ? `"${clip(s.evidence[0].quote, 180)}"` : '-', color: MUTED },
    ]));
    const ja = r?.jobAnalysis;
    const unresolved = ja?.unresolvedRequirements ?? [];
    const unmapped = ja?.unmappedRequirements ?? [];
    if (unresolved.length || unmapped.length) {
      sub(c, 'In the job description but not scored');
      text(c, 'HireFlow could not match these lines to a skill it can check, so they do not change your score. Read them yourself and show them in your resume if they apply to you.', { size: 8.5, color: MUTED, gap: 2 });
      const groups: Array<[string, string[]]> = [
        ['Soft skills and ways of working', unmapped.filter((u) => u.kind === 'soft').map((u) => u.text)],
        ['Certifications', unmapped.filter((u) => u.kind === 'certification').map((u) => u.text)],
        ['Other requirements', [...unmapped.filter((u) => !u.kind || u.kind === 'other').map((u) => u.text), ...unresolved.map((u) => u.rawText)]],
      ];
      for (const [label, items] of groups) {
        if (!items.length) continue;
        text(c, label, { size: 9, font: c.bold, gap: 1 });
        bullets(c, items.slice(0, 12), { size: 8.5 });
      }
    }
    // AI reading of requirements outside the skill list (often soft skills): shown with the checked quote.
    const softList = r?.evidencePipeline?.mode === 'ai+rules' ? r.evidencePipeline.softSkills || [] : [];
    if (softList.length) {
      const pts = r?.evidencePipeline?.softSkillPoints ?? 0;
      sub(c, r?.v6 ? 'Soft skills this JD asks for (shown, not part of the Fit score)' : `Soft skills this JD asks for (${pts > 0 ? `+${pts}` : 'no change'} to the score, capped at +2)`);
      bullets(
        c,
        softList.map((o) => {
          const st = o.status === 'demonstrated' ? 'Shown in your work' : o.status === 'mentioned' ? 'Listed only' : 'Not found';
          return `${o.requirement} (${o.required === 'must' ? 'must-have' : 'preferred'}): ${st}${o.resumeQuote ? ` - "${o.resumeQuote}"` : ''}`;
        }),
        { size: 8.5 }
      );
    }
    const softNames = new Set(softList.map((x) => x.requirement));
    const scoredByAi = new Set((r?.v6?.requirements ?? []).filter((x) => x.aiRequirement).map((x) => x.label.toLowerCase()));
    const aiOther = (r?.evidencePipeline?.mode === 'ai+rules' ? r.evidencePipeline.otherRequirements : []).filter((o) => o.priority !== 'context' && !softNames.has(o.requirement) && !scoredByAi.has(o.requirement.toLowerCase()));
    if (aiOther.length) {
      sub(c, 'Other requirements read by AI (not scored)');
      bullets(
        c,
        aiOther.slice(0, 12).map((o) => {
          const st = o.status === 'demonstrated' ? 'Shown in your work' : o.status === 'mentioned' ? 'Listed only' : 'Not found';
          return `${o.requirement} (${o.priority === 'must' ? 'must-have' : 'preferred'}): ${st}${o.resumeQuote ? ` - "${o.resumeQuote}"` : ''}`;
        }),
        { size: 8.5 }
      );
    }
    const excluded = ja?.excludedRequirements ?? [];
    if (excluded.length) {
      sub(c, 'Mentioned in the job description but not required');
      text(c, `The posting names these but says they are not part of this role (for example "handled by other teams" or "not required"), so they were left out: ${excluded.map((e) => e.canonical).join(', ')}.`, { size: 8.5, color: MUTED, gap: 4 });
    }
  }

  // ---------- 2. Experience fit ----------
  if (r?.seniorityFit) {
    section(c, 2, 'Experience fit');
    text(c, r.seniorityFit.fitExplanation || `${r.seniorityFit.candidateYears} years shown vs ${r.seniorityFit.requiredYears} asked.`, { gap: 4 });
    const sm = r.seniorityMatchResult as { explanation?: string } | undefined;
    if (sm?.explanation && sm.explanation !== r.seniorityFit.fitExplanation) text(c, sm.explanation, { size: 9, color: MUTED });
  }

  // ---------- 3. Fix list ----------
  if (v6) {
    const qs = v6DocSections(v6).find((x) => x.id === 'quality');
    section(c, 3, `Resume quality score: ${v6.quality.value}/100`, 'Average of the checks below. It is scored separately and never changes the Fit score.');
    if (qs) {
      table(c, [{ header: 'Check', width: 160 }, { header: 'Result', width: 55 }, { header: 'Detail', width: A4[0] - 2 * M - 215 }],
        qs.tables[0].rows.map((row) => [{ t: row[0], bold: true }, { t: row[1], color: row[1] === 'Pass' || row[1] === '100%' ? GOOD : row[1] === 'Fix' ? BAD : WARN }, { t: row[2] }]));
    }
  } else if (r?.fixFirst?.length) {
    section(c, 3, 'Prioritised fixes', 'Ordered by how much each one moves your match. Point estimates are the engine\'s simulation, not a promise.');
    table(c, [
      { header: '#', width: 22 },
      { header: 'Type', width: 85 },
      { header: 'Fix', width: 150 },
      { header: 'Why', width: A4[0] - 2 * M - 257 },
    ], r.fixFirst.map((f, i) => [
      { t: String(i + 1) },
      { t: fixGapLabel(f.type), color: ACCENT },
      { t: f.title, bold: true },
      { t: f.reason },
    ]));
  }

  // ---------- 4. Bullet rewrites ----------
  const asks = rewrites.length > 0 && rewrites.every((rw) => rw.question);
  section(c, 4, asks ? `Lines to make clearer (${rewrites.length})` : `Bullet rewrites (${rewrites.length})`, asks ? 'Answer the question in your own words and add it to the line. A percentage is never needed; write only what is true.' : 'Your own facts, restructured as action + what + how + result. Nothing is added that you did not write: [brackets] mark what only you can fill in. Delete any bracket you cannot fill truthfully.');
  if (!rewrites.length) text(c, 'Every line already says enough.', { color: MUTED });
  rewrites.forEach((rw, i) => {
    ensure(c, 90);
    text(c, rw.question ? `Line ${i + 1}` : `Bullet ${i + 1} - quality ${rw.score}/100`, { size: 9, font: c.bold, color: MUTED, gap: 1 });
    text(c, `${rw.question ? 'Now' : 'Before'}: ${rw.originalBullet}`, { size: 9.5, color: MUTED, gap: 2 });
    text(c, rw.question ? afterText(rw) : `After: ${rw.structuredRewrite || rw.templateRewrite}`, { size: 9.5, font: c.bold, gap: 2 });
    if (rw.rewriteIfTrue) text(c, `Stronger, only if you did this yourself: ${rw.rewriteIfTrue}`, { size: 9, gap: 2 });
    const issues = rw.issues?.length ? rw.issues : [rw.weakness];
    bullets(c, issues, { size: 8.5, color: INK });
    if (rw.keywordSwaps?.length) text(c, `Use the job's wording: ${rw.keywordSwaps.map((k) => `${k.from} -> ${k.to}`).join(', ')}`, { size: 8.5, color: ACCENT });
    c.y -= 4;
    c.page.drawLine({ start: { x: M, y: c.y }, end: { x: A4[0] - M, y: c.y }, thickness: 0.4, color: RULE });
    c.y -= 6;
  });

  // ---------- 5. Formatting and parsing ----------
  if (r?.audit) {
    const a = r.audit;
    section(c, 5, 'Formatting and ATS parsing checks');
    const ci = a.contactInfo || ({} as Record<string, unknown>);
    const yes = (v: unknown) => (v ? 'Found' : 'Missing');
    table(c, [{ header: 'Check', width: 190 }, { header: 'Result', width: A4[0] - 2 * M - 190 }], [
      [{ t: 'Parse quality' }, { t: r.parseQuality, color: r.parseQuality === 'High' ? GOOD : r.parseQuality === 'Medium' ? WARN : BAD }],
      [{ t: 'Word count' }, { t: String(a.wordCount) }],
      [{ t: 'Sections found' }, { t: a.sectionsFound.join(', ') || '-' }],
      [{ t: 'Standard sections missing' }, { t: a.missingStandardSections.join(', ') || 'None', color: a.missingStandardSections.length ? BAD : GOOD }],
      [{ t: 'Experience entries / projects' }, { t: `${a.experienceEntriesCount} / ${a.projectsCount}` }],
      [{ t: 'Bullets / weak bullets' }, { t: `${a.bulletsCount} / ${a.weakBulletsCount}` }],
      [{ t: 'Bullets with a measured result' }, { t: `${Math.round((a.metricsRatio || 0) * 100)}%` }],
      [{ t: 'Email / phone / LinkedIn / GitHub' }, { t: `${yes((ci as any).email)} / ${yes((ci as any).phone)} / ${yes((ci as any).linkedin)} / ${yes((ci as any).github)}` }],
      [{ t: 'Skills listed but never used' }, { t: a.stuffedSkills.join(', ') || 'None', color: a.stuffedSkills.length ? WARN : GOOD }],
    ]);
    const claims = r.claimIntegrity?.findings ?? [];
    if (claims.length) {
      sub(c, 'Claims an interviewer may question');
      bullets(c, claims.map((f) => `[${f.severity}] "${f.quote}" - ${f.message}`), { size: 8.5 });
    }
  }

  // ---------- 6. Learning plan ----------
  if (lp?.items?.length) {
    section(c, 6, `Learning plan (${lp.items.length} skills)`, v6
      ? `Prerequisites first, then Required gaps, then Preferred, then Duties: ${lp.mustHaveCount} Required and ${lp.niceToHaveCount} other. Only add a skill to your resume after you have done the proof work.`
      : `Ordered so prerequisites come first: ${lp.mustHaveCount} must-have and ${lp.niceToHaveCount} preferred. Only add a skill to your resume after you have done the proof work.`);
    lp.items.forEach((it) => {
      ensure(c, 110);
      text(c, `${it.stageOrder}. ${it.canonical}`, { size: 11, font: c.bold, gap: 0 });
      text(c, `${it.stage} - ${v6 ? it.orderRationale.split(':')[0].replace(/\.$/, '') : it.required === 'must' ? 'Must-have' : 'Preferred'} - ${it.status === 'missing' ? 'Not found' : v6 ? 'Only listed' : 'Weak evidence'}${it.effort ? ` - Effort: ${it.effort}` : ''}`, { size: 8.5, color: ACCENT, gap: 2 });
      text(c, it.whyItMatters, { size: 9, gap: 1 });
      text(c, it.orderRationale, { size: 8.5, color: MUTED, gap: 2 });
      if (it.topics?.length) { text(c, 'Learn, in order:', { size: 9, font: c.bold }); bullets(c, it.topics, { size: 8.8 }); }
      it.steps.filter((st) => st.stepNumber < 3).forEach((st) => text(c, `${st.title}: ${st.action}`, { size: 9, gap: 1 }));
      text(c, `Resume line once true: ${it.exampleBullet}`, { size: 8.8, font: c.ital, gap: 1 });
      if (it.evidenceOfDone.length) text(c, `Done when you can show: ${it.evidenceOfDone.join(' ')}`, { size: 8.5, color: MUTED, gap: 1 });
      if (it.resources?.length) text(c, `Free resources: ${it.resources.map((rs) => `${rs.title} (${rs.url})`).join('; ')}`, { size: 8.5, color: ACCENT, gap: 6 });
    });
  }

  const nextSteps = model.suggestions ? nextStepsBullets(model.suggestions) : [];
  if (nextSteps.length) {
    ensure(c, 90);
    sub(c, NEXT_STEPS_TITLE);
    text(c, NEXT_STEPS_INTRO, { size: 8.8, color: MUTED, gap: 2 });
    bullets(c, nextSteps, { size: 8.8 });
  }

  // ---------- 7. Score details ----------
  const dims = v6 ? [] : model.atsDiagnostics.dimensions ?? [];
  if (v6) {
    section(c, 7, 'How the Fit score works', `The same rules apply to every candidate.`);
    bullets(c, fitMethodLines(), { size: 8.8 });
    if (v6.limits.length) {
      sub(c, 'Limits of this report');
      bullets(c, v6.limits, { size: 8.5, color: MUTED });
    }
  } else if (dims.length || r?.penalties?.length) {
    section(c, 7, 'How the score was calculated', 'Five weighted pillars, then deductions. Weights are fixed by the scoring specification and are the same for every candidate.');
    if (dims.length) {
      table(c, [
        { header: 'Pillar', width: 190 },
        { header: 'Pillar score', width: 80 },
        { header: 'Weight', width: 70 },
        { header: 'Points added', width: A4[0] - 2 * M - 340 },
      ], dims.map((d) => [
        { t: d.label, bold: true },
        { t: d.applicable === false ? 'n/a' : `${Math.round(d.rawScore)}/100` },
        { t: `${Math.round((d.effectiveWeight ?? d.nominalWeight) * 100)}%` },
        { t: d.applicable === false ? (d.notApplicableReason || 'Not applicable') : d.contribution.toFixed(1) },
      ]));
    }
    if (r?.penalties?.length) {
      sub(c, 'Deductions');
      bullets(c, r.penalties.map((p: any) => `${p.label || p.id}: -${Math.abs(p.points ?? p.value ?? 0)} - ${p.reason || ''}`), { size: 8.8 });
    }
    const softPts = r?.evidencePipeline?.softSkillPoints ?? 0;
    if (softPts > 0) {
      sub(c, 'Additions');
      bullets(c, [`Soft skills the JD asks for: +${softPts} - shown in your own lines (AI-read, capped at +2, never a deduction).`], { size: 8.8 });
    }
  }

  section(c, 8, 'About this report');
  const aiUsed = r?.evidencePipeline?.mode === 'ai+rules';
  text(c, aiUsed
    ? `Evidence source: AI reading (${r?.evidencePipeline?.model}) plus HireFlow's rule engine. The AI read your resume against every JD line; each quote it gave was checked word for word against your resume before it counted, skills it found only through your wording earn partial credit, and it can never remove evidence the rules found. The score itself is computed by HireFlow's fixed scoring rules, not written by the AI.`
    : 'Evidence source: HireFlow\'s rule engine only (no AI reading for this scan). The same inputs always give the same result.', { size: 8.8, color: MUTED });
  if (v6) text(c, 'The Fit score is computed by HireFlow\'s fixed rules from the resume and job post you provided; the AI never writes a number. Rewrites and resume lines are templates built from your own words: check every fact before you use them. Real hiring is done by people and ATS systems differ; treat this as a structured self-review, not a hiring prediction.', { size: 8.8, color: MUTED });
  else text(c, 'The score is computed by HireFlow\'s scoring rules from the resume and job description you provided. Rewrites and resume lines are templates built from your own words: check every fact before you use them. Real employer ATS systems differ; treat this as a structured self-review, not a hiring prediction.', { size: 8.8, color: MUTED });

  // Footer on every page.
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: M - 6 }, end: { x: A4[0] - M, y: M - 6 }, thickness: 0.4, color: RULE });
    p.drawText(safePdfText(`HireFlow ATS Resume Report - ${candidate} - ${role}`), { x: M, y: M - 18, size: 7.5, font: c.reg, color: MUTED });
    const pn = `Page ${i + 1} of ${pages.length}`;
    p.drawText(pn, { x: A4[0] - M - c.reg.widthOfTextAtSize(pn, 7.5), y: M - 18, size: 7.5, font: c.reg, color: MUTED });
  });

  return doc.save();
}
