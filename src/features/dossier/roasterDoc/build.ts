// ============================================================
// ATS Resume Roaster: the whole report as a document, in the order the screen shows it.
// Every number, label and sentence comes from the engine result and the same helpers the screen uses;
// nothing is scored or invented here. Buttons, toggles and the Yes / No quick check stay on the screen.
// ============================================================

import type { AtsEngineResult, WeakBulletRewrite } from '@/features/ats/engine/types';
import { fillDraft } from '@/features/ats/v6/joinAnswer';
import type { AuditEntry, PlanItem } from '@/domain/types';
import type { RoasterReportV6 } from '@/features/ats/v6/types';
import type { Suggestions } from '@/features/suggest/suggest';
import {
  ELIGIBILITY_LABEL,
  ELIGIBILITY_STATUS_LABEL,
  FIT_SCORE_NAME,
  FIX_RULE_LABEL,
  LEVEL_HINT,
  LEVEL_LABEL,
  LEVEL_ORDER,
  NOT_SCORED,
  QUALITY_FIX,
  QUALITY_SCORE_NAME,
  TAG_HINT,
  TAG_LABEL,
  TAG_ORDER,
  fitMethodLines,
  fitWithheld,
  gradeLabel,
  levelText,
  provisionalText,
  rangeText,
  requiredShown,
} from '@/features/ats/v6/labels';
import { skillLine } from '@/features/ats/v6/skillLine';
import { roasterNotices } from '@/features/ats/components/v6/notices';
import { AI_PRIORITY_LABEL, AI_STATUS_LABEL, aiPrivacyLine, aiReadIntro, aiRowsOf } from '@/features/ats/components/aiEvidenceText';
import { claimSupportLabel, findMatchingCitation, formatMetaToken, noEvidenceText, skillStatusKey, SKILL_STATUS_TEXT } from '@/features/ats/components/skillStatus';
import { EXAMPLE_LINE_NOTE, LEARNING_TITLE, importanceText, learnStatusText, learningIntro, learningStages } from '@/features/ats/components/learningStages';
import { channelGuidance, currentRealityFactors, FACTOR_TEXT, GUIDANCE_SHOWN, REALITY_INTRO, REALITY_TITLE, type RealityFactorsState } from '@/components/common/realityFactors';
import { auditFresherText } from '@/lib/ats/fresherAuditor';
import { generateActionabilityPlan } from '@/data/curriculum/actionabilityEngine';
import { getCurriculumDomainById } from '@/data/curriculum/curriculumData';
import { getBriefHoursRange } from '@/features/suite/briefs/briefCore';
import { buildQuickRoastProjection, deriveApplicationGuidance, quickSummaryFromV6 } from '@/pages/tools/resumeReportModel';
import type { Block, Cell, DocSection, RoasterDocument, Tone } from './types';

export interface RoasterDocInput {
  result: AtsEngineResult & { v6: RoasterReportV6 };
  resumeText: string;
  jobText: string;
  candidate: string;
  roleTitle: string;
  company?: string;
  resumeLabel?: string;
  generatedAt: string;
  suggestions?: Suggestions | null;
  audit?: AuditEntry | null;
  planItems?: PlanItem[];
  /** What the person ticked in "Things that often matter"; the screen's own choice by default. */
  factors?: RealityFactorsState;
  /** Where links to HireFlow pages point. */
  site?: string;
}

const SITE = 'https://hireflowco.vercel.app';
const LEVEL_NAME: Record<string, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const levelTone = (l: string): Tone => (l === 'work' || l === 'project' ? 'good' : l === 'listed' ? 'warn' : 'bad');
const needsProof = (level: string) => level === 'missing' || level === 'listed' || level === 'contradicted';

const p = (text: string, o: Omit<Extract<Block, { k: 'p' }>, 'k' | 'text'> = {}): Block => ({ k: 'p', text, ...o });
const h = (text: string): Block => ({ k: 'h', text });
const label = (text: string): Block => ({ k: 'label', text });
const list = (items: string[], ordered = false): Block[] => (items.length ? [{ k: 'list', items, ordered }] : []);
const quote = (text: string): Block => ({ k: 'quote', text });
const card = (...blocks: Block[]): Block => ({ k: 'card', blocks: blocks.filter((b) => b.k !== 'rule') });
const cell = (t: string, tone?: Tone, bold?: boolean): Cell => ({ t, tone, bold });
/** A quoted post or resume line without the list mark it had in the text. */
const q = (t: string) => `"${t.trim().replace(/^[-•*]\s+/, '')}"`;

/** One line to improve, as the card on the screen shows it, with the example the input box shows. */
export function rewriteBlocks(rw: WeakBulletRewrite): Block[] {
  const base = rw.structuredRewrite || rw.templateRewrite;
  const issues = (rw.issues?.length ? rw.issues : [rw.weakness]).filter(Boolean).slice(0, 2);
  const out: Block[] = [label('Your line'), quote(rw.originalBullet), ...list(issues)];
  if (rw.draft && rw.draft.slots.length) {
    // The same draft and boxes the screen shows, written out for paper.
    out.push(label('The shape it can take'), p(fillDraft(rw.draft, [], 'show'), { bold: true }));
    out.push(...list(rw.draft.slots.map((x) => `${x.ask} For example: ${x.hint}.`)));
    out.push(p('Fill each blank with what you did; leave out any you did not do.', { tone: 'muted' }));
  } else {
    if (rw.question) {
      out.push(p(rw.question, { bold: true }));
      if (rw.questionHint) out.push(p(`For example: ${rw.questionHint}`, { tone: 'muted' }));
    }
    if (base !== rw.originalBullet) out.push(label('New line, your words only'), p(base, { bold: true }));
    if (!rw.question && rw.rewriteIfTrue) out.push(p(`Stronger, only if you did this yourself: ${rw.rewriteIfTrue}`));
  }
  if (rw.keywordSwaps?.length) out.push(p(`The post says ${rw.keywordSwaps.map((k) => `${k.to} (you wrote ${k.from})`).join(', ')}.`, { tone: 'muted' }));
  return [card(...out)];
}

function fitSection(r: RoasterDocInput['result'], role: string): DocSection {
  const v6 = r.v6;
  const req = requiredShown(v6);
  const pref = v6.counts.preferred;
  const prefTotal = LEVEL_ORDER.reduce((n, l) => n + pref[l], 0);
  const prov = provisionalText(v6);
  const withheld = fitWithheld(v6);
  const blocks: Block[] = [];
  for (const n of roasterNotices(r)) blocks.push(p(`${n.title}${n.text}${n.extra.length ? ` ${n.extra.join(' ')}` : ''}`, { tone: 'warn' }));
  blocks.push({
    k: 'stats',
    items: [
      withheld
        ? { label: FIT_SCORE_NAME, value: NOT_SCORED, sub: 'No number is shown, because it would not be fair.' }
        : { label: FIT_SCORE_NAME, value: `${v6.fit.value} / 100`, sub: `Range ${rangeText(v6.fit)} · Grade ${v6.fit.grade}${prov ? ` · ${prov}` : ''}`, tone: v6.fit.value >= 55 ? 'good' : v6.fit.value >= 35 ? 'warn' : 'bad' },
      { label: 'Required shown', value: req.total ? `${req.shown} / ${req.total}` : '—', sub: `${v6.counts.required.work + v6.counts.required.project} in work or projects` },
      { label: 'Preferred shown', value: prefTotal ? `${pref.work + pref.project + pref.listed} / ${prefTotal}` : '—', sub: prefTotal ? 'Nice-to-have items' : 'None in this post' },
      { label: QUALITY_SCORE_NAME, value: `${v6.quality.value} / 100`, sub: 'Format and bullets, scored separately' },
    ],
  });
  blocks.push(label('How well this resume shows what the post asks for'));
  if (role) blocks.push(p(`Target role: ${role}`, { tone: 'muted' }));
  blocks.push(p(gradeLabel(v6), { bold: true, big: true }), p(v6.summary));
  if (v6.eligibility.length) {
    blocks.push(h('Eligibility the post states'));
    blocks.push(...list(v6.eligibility.map((e) => e.headline ?? `${ELIGIBILITY_LABEL[e.kind]}: ${ELIGIBILITY_STATUS_LABEL[e.status]}`)));
    for (const e of v6.eligibility.filter((x) => x.kind === 'years' && x.status !== 'pass')) if (e.note) blocks.push(p(e.note));
    blocks.push({
      k: 'table',
      head: ['Condition', 'The post says', 'Your resume says', 'Result'],
      widths: [0.16, 0.34, 0.34, 0.16],
      rows: v6.eligibility.map((e) => [
        cell(ELIGIBILITY_LABEL[e.kind], undefined, true),
        cell(q(e.jdQuote)),
        cell(e.resumeQuote ? q(e.resumeQuote) : e.kind === 'years' ? 'See the note above' : 'Not stated', 'muted'),
        cell(ELIGIBILITY_STATUS_LABEL[e.status], e.status === 'pass' ? 'good' : e.status === 'check' ? 'warn' : 'bad'),
      ]),
    });
  }
  if (v6.fit.notEligible) blocks.push(p('Your resume does not meet a condition the post states, so the grade is D. If the resume is wrong about this, fix it there first.', { tone: 'bad' }));
  blocks.push(h('How the Fit score works'), ...list(fitMethodLines()));
  if (v6.limits.length) blocks.push(label('Limits of this report'), ...list(v6.limits));
  return { id: 'fit', title: FIT_SCORE_NAME, blocks };
}

function summarySection(r: RoasterDocInput['result'], audit?: AuditEntry | null): DocSection {
  const v6 = r.v6;
  const qs = quickSummaryFromV6(v6, { status: 'unknown', failedRules: [] } as never);
  const blocks: Block[] = [
    p(`${qs.verdict} · ${FIT_SCORE_NAME} ${fitWithheld(v6) ? NOT_SCORED : `${v6.fit.value} / 100 · Grade ${v6.fit.grade}`}`, { bold: true }),
    p(qs.verdictReason),
    p(`Skills to work on: ${qs.effortSplit.wording} only listed, ${qs.effortSplit.learn} not on your resume`),
    p(`Next recommendation: ${qs.nextStep}`),
    p(`Target: ${r.bestFitTier} (${r.seniorityFit.level} Level) · ${deriveApplicationGuidance(r)}`, { tone: 'accent', bold: true }),
  ];
  if (audit?.delta) blocks.push(p(`${audit.delta.overallDeltaPts >= 0 ? '+' : ''}${audit.delta.overallDeltaPts} since your earlier scan: ${audit.delta.resolvedGapIds.length} gaps resolved, ${audit.delta.newGapIds.length} new.`, { tone: 'muted' }));
  else if (audit?.gaps?.length) blocks.push(p(`Baseline scan: ${plural(audit.gaps.length, 'thing')} to improve.`, { tone: 'muted' }));
  if (qs.topFixes.length) {
    blocks.push(h('Top High-Impact Fixes'), p('Ranked by priority', { tone: 'muted' }));
    blocks.push({
      k: 'table',
      head: ['Skill', 'What to do', 'Where it stands', 'Group'],
      widths: [0.3, 0.2, 0.3, 0.2],
      rows: qs.topFixes.map((f) => [
        cell(f.skillName, undefined, true),
        cell(f.gapClass === 'wording' ? 'Show it' : 'Add or learn', 'accent'),
        cell(f.gapClass === 'wording' ? 'Needs a work or project line' : 'Not on your resume'),
        cell(f.required === 'must' ? 'Required' : 'Nice to have', 'muted'),
      ]),
    });
  }
  return { id: 'summary', title: 'Summary', blocks };
}

function realitySection(factors: RealityFactorsState): DocSection {
  const ticked = (Object.keys(FACTOR_TEXT) as Array<keyof RealityFactorsState>).filter((k) => factors[k]);
  return {
    id: 'reality',
    title: REALITY_TITLE,
    intro: `${REALITY_INTRO} Unscored: none of this changes your score.`,
    blocks: [
      label('Channel-Aware Guidance'),
      ...list(channelGuidance(factors).slice(0, GUIDANCE_SHOWN)),
      p(ticked.length ? `Based on what you ticked: ${ticked.map((k) => FACTOR_TEXT[k].label).join(', ')}.` : 'Nothing ticked yet. On the screen, Customize lets you tick the channels open to you for advice that fits you.', { tone: 'muted' }),
    ],
  };
}

function fresherSection(resumeText: string): DocSection | null {
  if (!resumeText.trim()) return null;
  const a = auditFresherText(resumeText);
  const blocks: Block[] = [
    h('Parser-Friendliness Heuristics (Text-Extracted)'),
    p('Layout Honesty Note: Text-only scanning can inspect word density and heading markers, but cannot physically confirm multi-column layout or text-box coordinates. Manual Check: Open your PDF file directly and ensure single-column layout, zero floating text boxes, and that text can be highlighted and copied cleanly with your cursor.'),
  ];
  if (a.omittableItemsFound.length) {
    blocks.push(h(`Space-Saving Opportunities: Traditional Details Detected (${a.omittableItemsFound.length})`));
    blocks.push(p('The following traditional conventions consume vertical space without providing engineering evaluation points:', { tone: 'muted' }));
    blocks.push(...list(a.checks.filter((c) => c.category === 'indian_specific').map((c) => `${c.title.replace('Optional to Remove: ', '')}: ${c.suggestedAction}`)));
  } else {
    blocks.push(p('Clean layout: No outdated campus declaration blocks or extraneous personal details detected.', { tone: 'good' }));
  }
  blocks.push(h('Project Artifacts & Live Links'));
  if (a.liveLinksDetected.length) {
    blocks.push(p('Detected live links in document text (advisory verification):', { tone: 'muted' }));
    blocks.push(...list(a.liveLinksDetected.map((l) => `${l.url} (${l.note})`)));
  } else {
    blocks.push(p('No GitHub profile or live project link detected. For students and freshers, linking to an active GitHub profile is the single strongest signal of genuine coding initiative.'));
  }
  if (a.distinctiveSuggestions.length) {
    blocks.push(h('Elevating Starter Projects into Standout Portfolio Items'));
    blocks.push(p('Common starter projects were identified. You are not penalized, but adding these production signals will elevate them above standard tutorial clones:', { tone: 'muted' }));
    blocks.push(...list(a.distinctiveSuggestions));
  }
  return { id: 'fresher', title: 'Fresher & Student Quality Checks', intro: 'Indian campus conventions, space-saving recommendations, and project elevation tips.', blocks };
}

function fixFirstSection(v6: RoasterReportV6, site: string): DocSection | null {
  if (!v6.fixFirst.length) return null;
  return {
    id: 'fix_first',
    title: 'Fix first',
    intro: 'In order of what helps most; no points promised',
    blocks: v6.fixFirst.flatMap((f, i) => {
      const row = f.rowId ? v6.requirements.find((r) => r.id === f.rowId) : undefined;
      const out: Block[] = [label(`${i + 1} · ${FIX_RULE_LABEL[f.rule]}`), p(f.text)];
      if (row && needsProof(row.level) && !row.notScored) out.push(p(`Project Brief for ${row.label}: ${site}/tools/build-briefs?skill=${encodeURIComponent(row.label)}`, { tone: 'muted' }));
      return [card(...out)];
    }),
  };
}

function nextSection(s: Suggestions | null | undefined, hasNeeds: boolean, site: string): DocSection | null {
  if (!s) return null;
  const intro = 'Picked from this post and your resume, so another post or another person gets different ones. None of them changes your score.';
  const blocks: Block[] = [];
  if (s.projects.length || s.ownProject) {
    blocks.push(h('Build one project'));
    for (const pr of s.projects) {
      const hrs = getBriefHoursRange(pr.brief);
      const one: Block[] = [label(pr.reason), p(pr.brief.title, { bold: true, big: true })];
      const push = (...b: Block[]) => one.push(...b);
      push(p(`${LEVEL_NAME[pr.brief.difficulty] ?? pr.brief.difficulty}, about ${hrs.min} to ${hrs.max} hours`, { tone: 'muted' }));
      const about = pr.brief.summary || pr.brief.problemStatement;
      if (about) push(p(about));
      if (pr.proves.length) push(p(`Lets you show: ${pr.proves.join(', ')}`));
      if (pr.builds.length) push(p(`Uses what your resume already shows: ${pr.builds.join(', ')}`));
      if (pr.answers.length || pr.shape.length) {
        push(label('How to shape it for this job'));
        if (pr.answers.length) push(p('It answers these lines of the post', { tone: 'muted' }), ...pr.answers.map((a) => quote(a.quote)));
        push(...list(pr.shape));
      }
      push(p(`Full plan: ${site}/tools/build-briefs?skill=${encodeURIComponent(pr.proves[0] ?? pr.brief.title)}`, { tone: 'muted' }));
      blocks.push(card(...one));
    }
    if (s.ownProject) {
      blocks.push(card(label(s.projects.length ? 'Or make your own from this post' : 'Our project library does not cover this kind of work, so make your own from this post'), p(s.ownProject.title, { bold: true, big: true }), ...list(s.ownProject.steps, true)));
    }
    if (s.moreProjects.length) {
      blocks.push(label('Other projects you can pick instead'));
      blocks.push(...list(s.moreProjects.map((m) => {
        const hrs = getBriefHoursRange(m.brief);
        return `${m.brief.title} (about ${hrs.min} to ${hrs.max} hours). ${m.reason}.${m.proves.length ? ` Lets you show: ${m.proves.join(', ')}.` : ''}`;
      })));
    }
  }
  if (s.certificates.length) {
    blocks.push(h('Certificates worth taking'));
    for (const { record: c, reason } of s.certificates) {
      blocks.push(card(
        label(reason),
        p(c.name, { bold: true }),
        p(`${c.organizer}${c.costInr || c.cost ? `, ${c.costInr || c.cost}` : ''}${c.verificationStatus === 'verified' ? '' : '. Check the current fee and dates on the official page'}`, { tone: 'muted' }),
        p(`Official page: ${c.officialUrl}`, { tone: 'muted' })
      ));
    }
  }
  if (s.openSource.length || s.program) {
    blocks.push(h('Contribute to open source'));
    for (const { project: o, reason } of s.openSource) {
      blocks.push(card(
        label(reason),
        p(o.repo, { bold: true }),
        p(`${o.what}.`),
        p(`Last change ${day(o.lastCommit)}. Checked ${day(o.checkedOn)}.`, { tone: 'muted' }),
        p(`How to contribute: ${o.guideUrl}`, { tone: 'muted' }),
        p(`See the code: ${o.url}`, { tone: 'muted' })
      ));
    }
    if (s.program) {
      blocks.push(card(
        label(s.program.reason),
        p(s.program.record.name, { bold: true }),
        ...(s.program.record.typicalWindow ? [p(s.program.record.typicalWindow, { tone: 'muted' })] : []),
        p(`Official page: ${s.program.record.officialUrl}`, { tone: 'muted' })
      ));
    }
  }
  if (!blocks.length) {
    if (hasNeeds) return null;
    blocks.push(p('This post does not name any skills HireFlow can match, so there is nothing honest to suggest. Paste the full post, with its requirements, to get suggestions.'));
  }
  void site;
  return { id: 'next', title: 'What to do next for this job', intro, blocks };
}

function readingSection(r: RoasterDocInput['result']): DocSection {
  const rep = r.evidencePipeline;
  const blocks: Block[] = [p(aiReadIntro(rep)), p(aiPrivacyLine(rep), { tone: 'muted' })];
  if (rep?.mode === 'ai+rules') {
    const { reworded, readByAi, other } = aiRowsOf(rep, r.v6.requirements);
    const added = readByAi.length + rep.addedRequirements.length;
    blocks.push(p(`${plural(reworded.length, 'skill')} counted from your wording · ${plural(added, 'requirement')} the rules missed · ${plural(rep.rejectedClaims, 'AI claim')} thrown out (quote not in your resume)`, { tone: 'muted' }));
    if (reworded.length) blocks.push(label('Counted from your wording (part credit until you name the skill)'), ...list(reworded.map((x) => `${x.label}: ${levelText(x)}. "${x.resumeQuote}"`)));
    if (readByAi.length) blocks.push(label('Requirements only the AI could read (now scored)'), ...list(readByAi.map((x) => `${x.label}: ${levelText(x)}${x.resumeQuote ? `. "${x.resumeQuote}"` : ''}`)));
    if (rep.addedRequirements.length) blocks.push(label('JD requirements the rules missed (now scored)'), ...list(rep.addedRequirements.map((x) => `${x.canonical} (${x.required === 'must' ? 'must-have' : 'preferred'}) "${x.jdQuote}"`)));
    if ((rep.softSkills || []).length) blocks.push(label('Soft skills this JD asks for (shown, not part of the Fit score)'), ...list(rep.softSkills.map((o) => `${AI_STATUS_LABEL[o.status]} · ${o.requirement} (${AI_PRIORITY_LABEL[o.required]})${o.resumeQuote ? `. "${o.resumeQuote}"` : ''}`)));
    if (other.length) blocks.push(label('Other requirements (shown, not scored)'), ...list(other.map((o) => `${AI_STATUS_LABEL[o.status]} · ${o.requirement} (${AI_PRIORITY_LABEL[o.priority]})${o.resumeQuote ? `. "${o.resumeQuote}"` : ''}`)));
    if (rep.disagreements.length) blocks.push(label('Where the rules overruled the AI'), ...list(rep.disagreements.map((d) => `${d.canonical}: rules say ${d.rules}; AI said ${AI_STATUS_LABEL[d.ai].toLowerCase()}. ${d.note}`)));
  }
  return { id: 'reading', title: 'How we read your resume', blocks };
}

function overviewSection(v6: RoasterReportV6): DocSection {
  const rewrites = [...(v6.learning.rewrites ?? [])].sort((a, b) => a.score - b.score);
  const exampleFor = new Map(v6.learning.items.map((i) => [i.skillId, i.exampleBullet] as const));
  const tagRank = { required: 0, preferred: 1, duties: 2 } as const;
  const levelRank = { contradicted: 0, missing: 1, listed: 2, project: 3, work: 4 } as const;
  const skillChanges = v6.requirements
    .filter((r) => r.level === 'missing' || r.level === 'listed' || r.level === 'contradicted' || r.advice.length > 0)
    .sort((a, b) => tagRank[a.tag] - tagRank[b.tag] || levelRank[a.level] - levelRank[b.level]);
  const formatFixes = v6.qualityChecks.filter((c) => c.score < 1).sort((a, b) => a.score - b.score);
  const toState = v6.eligibility.filter((e) => e.status !== 'pass');
  const blocks: Block[] = [
    h('What to change in your resume'),
    p(`${plural(rewrites.length, 'line')} to improve · ${plural(skillChanges.length, 'skill')} to show · ${formatFixes.length} format fix${formatFixes.length === 1 ? '' : 'es'}`, { tone: 'muted' }),
  ];
  if (!rewrites.length && !skillChanges.length && !formatFixes.length && !toState.length) blocks.push(p('Nothing to change for this post: every item it asks for is shown in a work or project bullet.'));
  if (rewrites.length) {
    blocks.push(label(`Make these lines clearer (${rewrites.length})`));
    blocks.push(p('Answer one question about each line. Only your own words are used, and lines that already say enough are left alone. A percentage is never needed; write only what is true.', { tone: 'muted' }));
    for (const rw of rewrites) blocks.push(...rewriteBlocks(rw));
  }
  if (skillChanges.length) {
    blocks.push(label(`Show what the post asks for (${skillChanges.length})`));
    for (const r of skillChanges) {
      const one: Block[] = [];
      const example = r.skillIds.map((id) => exampleFor.get(id)).find(Boolean) ?? skillLine(r.label);
      one.push(p(`${r.label} · ${TAG_LABEL[r.tag]} · ${levelText(r)}`, { bold: true }));
      if (r.level === 'listed' && r.resumeQuote) one.push(p(`Your resume only says: "${r.resumeQuote}"`, { tone: 'muted', italic: true }));
      one.push(p(
        r.level === 'listed'
          ? `Add one bullet under a job or project where you used ${r.label}: what you did, where, and what came of it.`
          : r.level === 'contradicted'
            ? `Your resume says you have not used ${r.label} yet. Do not claim it until you have built something with it.`
            : r.advice[0]
              ? r.advice[0].text
              : `${r.label} was not found in your resume. If you have used it, add a bullet; if not, build proof first.`
      ));
      if (example && r.level === 'listed') one.push(p(`Line to adapt: ${example}`, { tone: 'muted' }));
      if (example && (r.level === 'missing' || r.level === 'contradicted')) one.push(p(`Resume line once it is true: ${example}`, { tone: 'muted' }));
      blocks.push(card(...one));
    }
  }
  if (formatFixes.length) {
    blocks.push(label('Fix the format'));
    for (const c of formatFixes) {
      const one: Block[] = [];
      one.push(p(`${c.label}: ${c.detail}`, { bold: true }), p(QUALITY_FIX[c.id].action));
      if (c.examples.length) one.push(p(c.id === 'skills_used' ? `${QUALITY_FIX[c.id].examplesLabel}: ${c.examples.join(', ')}` : c.examples.map((e) => `${QUALITY_FIX[c.id].examplesLabel}: "${e}"`).join(' '), { tone: 'muted' }));
      blocks.push(card(...one));
    }
  }
  if (toState.length) {
    blocks.push(label('State these clearly'));
    for (const e of toState) {
      const one: Block[] = [];
      one.push(p(e.headline ?? `${ELIGIBILITY_LABEL[e.kind]}: ${ELIGIBILITY_STATUS_LABEL[e.status]}`, { bold: true }), p(`The post says: ${q(e.jdQuote)}`, { tone: 'muted' }));
      if (e.note) one.push(p(e.note));
      blocks.push(card(...one));
    }
  }
  const tags = TAG_ORDER.filter((t) => LEVEL_ORDER.some((l) => v6.counts[t][l] > 0));
  blocks.push(h('What the post asks for, and what your resume shows'));
  if (!tags.length) blocks.push(p('No skills were found in this job post, so there is nothing to score against.'));
  else {
    blocks.push({
      k: 'table',
      head: ['Group', ...LEVEL_ORDER.map((l) => LEVEL_LABEL[l])],
      widths: [0.3, ...LEVEL_ORDER.map(() => 0.14)],
      rows: tags.map((t) => [cell(`${TAG_LABEL[t]}: ${TAG_HINT[t]}`, undefined, true), ...LEVEL_ORDER.map((l) => cell(String(v6.counts[t][l])))]),
    });
    blocks.push(p(LEVEL_ORDER.map((l) => `${LEVEL_LABEL[l]}: ${LEVEL_HINT[l]}`).join(' '), { tone: 'muted' }));
  }
  blocks.push(p(`Read the job post as ${v6.readMode === 'rules_plus_ai' ? 'rules plus AI reading (every AI quote checked against your resume)' : 'rules only'}.${v6.jdUnsectioned ? ' The post had no section headings, so every skill was treated as Required.' : ''}`, { tone: 'muted' }));
  return { id: 'overview', title: 'Overview', blocks };
}

function skillsSection(r: RoasterDocInput['result'], site: string): DocSection {
  const v6 = r.v6;
  const blocks: Block[] = [h(`Requirements from the job post (${v6.requirements.length})`)];
  if (!v6.requirements.length) blocks.push(p('No skills were found in this part of the post.'));
  else {
    blocks.push({
      k: 'table',
      head: ['Skill', 'Evidence', 'The post says', 'Your resume', 'What to do'],
      widths: [0.17, 0.13, 0.24, 0.24, 0.22],
      rows: v6.requirements.map((row) => {
        const notes = [
          row.notScored ? 'Not counted in Fit.' : '',
          row.source === 'ai_verified' && (row.aiRequirement || row.resumeQuote) ? 'Read by AI.' : '',
          row.confirmed ? 'Confirmed by you.' : '',
          ...row.advice.map((a) => `${a.kind === 'implied' ? 'Implied: ' : 'Transferable: '}${a.text}`),
          row.fix ?? '',
        ].filter(Boolean);
        const any = row.skillIds.length > 1 ? ` (any one of ${row.options ? row.options.filter((o) => !/^or_/.test(o)).join(', ') : row.skillIds.length})` : '';
        return [
          cell(`${row.label}${any} · ${TAG_LABEL[row.tag]}`, undefined, true),
          cell(levelText(row), levelTone(row.level)),
          cell(q(row.jdQuote), 'muted'),
          cell(row.resumeQuote ? q(row.resumeQuote) : '—'),
          cell(notes.join(' ') || '—'),
        ];
      }),
    });
    if (v6.requirements.some((x) => needsProof(x.level) && !x.notScored)) blocks.push(p(`A Project Brief shows how to build proof for any skill not yet shown: ${site}/tools/build-briefs?skill=<skill name>`, { tone: 'muted' }));
  }

  const skills = r.skillResults;
  const tagOf = new Map(v6.requirements.flatMap((x) => x.skillIds.map((id) => [id, x.tag] as const)));
  blocks.push(h('Every skill the engine checked'));
  blocks.push({
    k: 'stats',
    items: [
      { label: 'Requirements', value: String(skills.length), sub: 'Total job skills' },
      { label: 'Evidence in Bullets', value: String(skills.filter((s) => s.status === 'verified').length), sub: 'Verified in experience text', tone: 'good' },
      { label: 'Skills List Only', value: String(skills.filter((s) => s.status === 'weak').length), sub: 'Mentioned without context', tone: 'warn' },
      { label: 'Missing Skills', value: String(skills.filter((s) => s.status === 'missing').length), sub: 'Not detected in resume', tone: 'bad' },
    ],
  });
  if (skills.length) {
    blocks.push({
      k: 'table',
      head: ['Skill', 'Importance', 'Status', 'Proficiency', 'Verbatim resume evidence'],
      widths: [0.22, 0.12, 0.13, 0.12, 0.41],
      rows: skills.map((s) => {
        const ev = s.evidence[0];
        let evidence: string;
        if (!ev) {
          const cs = s.claimSupport ? claimSupportLabel(s.claimSupport).label : '';
          evidence = [cs, s.substituteSkillName ? `Closest: ${s.substituteSkillName}` : '', noEvidenceText(s)].filter(Boolean).join(' · ');
        } else {
          const cit = findMatchingCitation(ev, s.validatedCitations);
          const claim = cit?.claimSupport ?? s.claimSupport;
          const meta = [
            formatMetaToken(cit?.sourceType ?? ev.sourceType ?? s.provenance) && `Source: ${formatMetaToken(cit?.sourceType ?? ev.sourceType ?? s.provenance)}`,
            formatMetaToken(cit?.environmentMaturity ?? ev.environmentMaturity) && `Env: ${formatMetaToken(cit?.environmentMaturity ?? ev.environmentMaturity)}`,
            formatMetaToken(cit?.candidateContribution ?? ev.candidateContribution ?? s.attribution) && `Role: ${formatMetaToken(cit?.candidateContribution ?? ev.candidateContribution ?? s.attribution)}`,
          ].filter(Boolean);
          evidence = [
            `[${ev.section}]: "${ev.quote}"`,
            cit ? cit.validationStatus.replace(/_/g, ' ') : '',
            claim ? claimSupportLabel(claim).label : '',
            meta.join(' · '),
            cit?.limitations?.length ? `Limitation: ${cit.limitations.join(' ')}` : '',
            s.matchResult?.branchResults?.length ? `Compound branches: ${s.matchResult.branchResults.map((b) => `${b.expression} ${b.satisfied ? 'satisfied' : 'incomplete'}`).join('; ')}` : '',
            s.evidence.length > 1 ? `+${s.evidence.length - 1} additional citation(s) in resume` : '',
          ].filter(Boolean).join(' · ');
        }
        const t = tagOf.get(s.skillId);
        const key = skillStatusKey(s);
        return [
          cell(`${s.canonical}${s.isSubstituteMatch && s.satisfiedByCanonical ? ` (satisfied via ${s.satisfiedByCanonical})` : ''}`, undefined, true),
          cell(t ? TAG_LABEL[t] : 'Not scored', t === 'required' ? 'accent' : 'muted'),
          cell(SKILL_STATUS_TEXT[key].replace('↔ ', ''), key === 'missing' || key === 'not_demonstrated' || key === 'contradicted' ? 'bad' : key === 'satisfied' || key === 'proven' || key === 'strongly_supported' ? 'good' : 'warn'),
          cell(`${s.proficiency}/5`),
          cell([s.category.replace('_', ' '), s.matchResult?.explanation ?? '', evidence].filter(Boolean).join(' · '), 'muted'),
        ];
      }),
    });
  }
  const recs = r.jobAnalysis?.inferredRecommendations ?? [];
  if (recs.length) blocks.push(label(`Role-typical, not stated in this JD (${recs.length}) · Not counted in the Fit score`), ...list(recs.map((x) => `${x.canonical} (${x.sourceRole}): ${x.reason}`)));
  return { id: 'skills', title: 'Skills', blocks };
}

function auditSection(r: RoasterDocInput['result']): DocSection {
  const v6 = r.v6;
  const a = r.audit;
  const blocks: Block[] = [
    h(`${QUALITY_SCORE_NAME}: ${v6.quality.value} / 100`),
    p(`${v6.qualityChecks.length} checks; what your lines say counts most. It does not change the Fit score.`, { tone: 'muted' }),
    {
      k: 'table',
      head: ['Check', 'Result', 'Detail and what to do'],
      widths: [0.25, 0.1, 0.65],
      rows: v6.qualityChecks.map((c) => {
        const res = c.kind === 'pass_fail' ? (c.score >= 1 ? 'Pass' : 'Fix') : `${Math.round(c.score * 100)}%`;
        const fix = QUALITY_FIX[c.id];
        const examples = c.score < 1 ? (c.id === 'skills_used' ? (c.examples.length ? [`${fix.examplesLabel}: ${c.examples.join(', ')}`] : []) : c.examples.slice(0, 2).map((e) => `${fix.examplesLabel}: "${e}"`)) : [];
        return [cell(c.label, undefined, true), cell(res, c.score >= 1 ? 'good' : c.score >= 0.6 ? 'warn' : 'bad'), cell([c.detail, c.score < 1 ? fix.action : '', ...examples].filter(Boolean).join(' '))];
      }),
    },
    h('What the ATS Parsed From Your Document'),
    p('Exact structural counts extracted by the deterministic document reader.', { tone: 'muted' }),
    {
      k: 'stats',
      items: [
        { label: 'Total Word Count', value: String(a.wordCount), sub: 'Recommended: 250 - 1,200' },
        { label: 'Experience Roles', value: String(a.experienceEntriesCount), sub: 'Parsed job tenures' },
        { label: 'Projects Detected', value: String(a.projectsCount), sub: 'Independent systems' },
        { label: 'Achievement Bullets', value: String(a.bulletsCount), sub: `${(a.metricsRatio * 100).toFixed(0)}% with credited impact metrics` },
      ],
    },
  ];
  const sm = r.seniorityMatchResult;
  if (sm) {
    blocks.push(h(`Seniority & Tenure Analysis: ${sm.status.replace(/_/g, ' ')}`));
    blocks.push(p(`Required: ${sm.formattedRequired} | Demonstrated: ${sm.formattedDemonstrated}`, { tone: 'muted' }), p(sm.explanation));
    blocks.push({
      k: 'table',
      head: ['Full-Time Prof.', 'Internships', 'Contract / Free.', 'Shortfall / Surplus'],
      widths: [0.25, 0.25, 0.25, 0.25],
      rows: [[
        cell(`${sm.tenureBreakdown.totalProfessionalMonths} months`),
        cell(`${sm.tenureBreakdown.internshipMonths} months`),
        cell(`${sm.tenureBreakdown.contractMonths} months`),
        sm.shortfallMonths > 0 ? cell(`-${sm.formattedShortfall}`, 'bad') : cell(`+${sm.formattedSurplus}`, 'good'),
      ]],
    });
  }
  const ci = a.contactInfo;
  blocks.push(h('Recruiter Contact Channels'), {
    k: 'table',
    head: ['Channel', 'Found in your resume'],
    widths: [0.35, 0.65],
    rows: ([['Candidate Name', ci.name], ['Email Address', ci.email], ['Phone Number', ci.phone], ['LinkedIn Profile', ci.linkedin], ['GitHub Profile', ci.github], ['Portfolio Link', ci.portfolio]] as Array<[string, string | null | undefined]>).map(([k, v]) => [cell(k), v ? cell(v) : cell('Missing', 'bad')]),
  });
  const standard: Array<[string, string]> = [['experience', 'Work Experience'], ['projects', 'Projects & Engineering Artifacts'], ['education', 'Education & Academics'], ['skills', 'Technical Skills'], ['summary', 'Summary / Profile']];
  blocks.push(h('Standard Section Check (heuristic)'), {
    k: 'table',
    head: ['Section', 'Result'],
    widths: [0.6, 0.4],
    rows: standard.map(([id, name]) => [cell(name), a.sectionsFound.includes(id) ? cell('Header Detected', 'good') : cell('Missing Header', 'warn')]),
  });
  const claims = r.claimIntegrity?.findings ?? [];
  if (claims.length) blocks.push(h('Claims an interviewer may question'), ...list(claims.map((f) => `[${f.severity}] "${f.quote}" - ${f.message}`)));
  return { id: 'audit', title: 'Resume Audit', blocks };
}

function learningSection(r: RoasterDocInput['result'], planItems: PlanItem[]): DocSection {
  const lp = r.learningPath;
  const plan = generateActionabilityPlan({
    baseScore: r.score,
    skillResults: r.skillResults,
    penalties: r.penalties,
    fixFirst: r.fixFirst,
    candidateYears: r.seniorityFit?.candidateYears ?? 1,
    requiredYears: r.seniorityFit?.requiredYears ?? 2,
    targetTier: r.bestFitTier,
  });
  const blocks: Block[] = [
    h('Actionability & Evidence-Building Plans'),
    p('Grounded roadmaps ranked by impact-per-effort. Never claims a gap is "closed"; shows what builds verifiable proof.', { tone: 'muted' }),
  ];
  const windows: Array<[string, typeof plan.sevenDayPlan]> = [
    ['7-Day Quick Wins', plan.sevenDayPlan],
    ['30-Day Proof Projects', plan.thirtyDayPlan],
    ['12-Week Roadmap', plan.twelveWeekRoadmap],
    ['Alternative Pathways', plan.notClosableGaps],
  ];
  for (const [name, gaps] of windows) {
    blocks.push(h(`${name} (${gaps.length})`));
    if (!gaps.length) blocks.push(p('No outstanding gaps identified for this time window.', { tone: 'muted' }));
    for (const g of gaps) {
      const one: Block[] = [];
      one.push(p(`${g.title} · ${g.closability}`, { bold: true }), p(g.evidenceHeadline, { tone: 'muted' }), p(`Recommended Action: ${g.suggestedAction}`));
      const d = g.curriculumDomainId ? getCurriculumDomainById(g.curriculumDomainId) : undefined;
      if (d) {
        one.push(p(`Estimated timeline: ${d.effortHours.at5HoursPerWeek} at 5 h a week, ${d.effortHours.at10HoursPerWeek} at 10 h, ${d.effortHours.at20HoursPerWeek} at 20 h.`, { tone: 'muted' }));
        one.push(p('Deliverable Checkpoints:', { bold: true }), ...list(d.checkpoints.map((c) => `${c.milestone.split(':')[0]}: ${c.description}`)));
        if (d.resources.length) one.push(p(`Official Guides: ${d.resources.map((x) => `${x.title}${x.url ? ` (${x.url})` : ''}`).join('; ')}`, { tone: 'muted' }));
      }
      if (g.alternativesForNonClosable?.length) one.push(p('Realistic Strategy (Bypassing Pure Resume Screening):', { bold: true, tone: 'warn' }), ...list(g.alternativesForNonClosable));
      if (g.bulletTemplate) one.push(p(`Resume Template: ${g.bulletTemplate}`, { tone: 'muted', italic: true }));
      blocks.push(card(...one));
    }
  }

  const done = (id: string) => planItems.some((x) => x.kind === 'credential' && x.refId === `learn:${id}` && x.status === 'done');
  const doneCount = lp.items.filter((i) => done(i.skillId)).length;
  blocks.push(h(LEARNING_TITLE), p(learningIntro(true), { tone: 'muted' }));
  blocks.push(p(`Acquisition Progress: ${doneCount} of ${lp.totalSkillsToAcquire} Mastered (${lp.items.length ? Math.round((doneCount / lp.items.length) * 100) : 100}%)`, { bold: true }));
  for (const st of learningStages(lp)) {
    if (!st.items.length) continue;
    blocks.push(h(`${st.title} · ${plural(st.items.length, 'skill')}`), p(st.desc, { tone: 'muted' }));
    for (const it of st.items) {
      const one: Block[] = [];
      one.push(p(`${it.stageOrder}. ${it.canonical}${done(it.skillId) ? ' (learned)' : ''} · ${importanceText(it.required)} · ${learnStatusText(it.status)}`, { bold: true, big: true }));
      one.push(p(it.whyItMatters));
      one.push(p(`Why this order: ${it.orderRationale}${it.effort ? ` Effort: ${it.effort}.` : ''}`, { tone: 'muted' }));
      if (it.topics?.length) one.push(p('What to learn, in order', { bold: true }), ...list(it.topics, true));
      if (it.resources?.length) one.push(p('Free resources', { bold: true }), ...list(it.resources.map((x) => `${x.title}: ${x.url}`)));
      if (it.steps.length) one.push(p('Plan', { bold: true }), ...list(it.steps.map((x) => `Step ${x.stepNumber}: ${x.title}. ${x.action}`)));
      one.push(p('Resume line once it is true', { bold: true }), p(it.exampleBullet, { italic: true }), p(EXAMPLE_LINE_NOTE, { tone: 'muted' }));
      if (it.evidenceOfDone.length) one.push(p('Done when you can show', { bold: true }), ...list(it.evidenceOfDone));
      blocks.push(card(...one));
    }
  }
  if (lp.rewrites.length) blocks.push(p(`The ${plural(lp.rewrites.length, 'line')} to make clearer are under Overview, "Make these lines clearer".`, { tone: 'muted' }));
  return { id: 'learning', title: 'Learning', blocks };
}

function quickRoastSection(r: RoasterDocInput['result']): DocSection {
  const qr = buildQuickRoastProjection(r);
  return {
    id: 'quick',
    title: 'Quick Roast view',
    intro: 'The short version of this report, as the Quick Roast view shows it.',
    blocks: [
      p(qr.oneLineVerdict, { bold: true }),
      p(fitWithheld(r.v6)
        ? `No number is shown, because it would not be fair.${provisionalText(r.v6) ? ` · ${provisionalText(r.v6)}` : ''}`
        : `Fit score range ${rangeText(r.v6.fit)} · Grade: ${r.v6.fit.grade}${provisionalText(r.v6) ? ` · ${provisionalText(r.v6)}` : ''} · Guidance: ${deriveApplicationGuidance(r)}`, { tone: 'muted' }),
      h('Key Verified Strengths (Up to 3)'),
      ...(qr.strengths.length ? list(qr.strengths.map((s) => `${s.title}${s.evidenceQuote ? `: "${s.evidenceQuote}"` : ''}`)) : [p('No strong verified strengths detected.', { tone: 'muted' })]),
      h('Top Priority Gaps (Up to 3)'),
      ...(qr.gaps.length ? list(qr.gaps.map((g) => `${g.title} (gap type: ${g.gapType.replace(/_/g, ' ')})`)) : [p('No critical skill gaps found.', { tone: 'muted' })]),
      h('Top Prioritized Action Items'),
      ...list(qr.prioritizedActions.map((a) => `${a.title}: ${a.action}`), true),
    ],
  };
}

function aboutSection(i: RoasterDocInput): DocSection {
  const r = i.result;
  const ai = r.evidencePipeline?.mode === 'ai+rules';
  return {
    id: 'about',
    title: 'About this report',
    blocks: [
      p(`Resume: ${i.resumeLabel || 'Scanned resume'}, ${words(i.resumeText)} words. Job post: ${words(i.jobText)} words.`),
      p(ai
        ? `Evidence source: AI reading (${r.evidencePipeline?.model}) plus HireFlow's rule engine. Each quote the AI gave was checked word for word against your resume before it counted. The score itself is computed by HireFlow's fixed rules, not written by the AI.`
        : "Evidence source: HireFlow's rule engine only (no AI reading for this scan). The same inputs always give the same result."),
      p('Deterministic Matching & Fair Use: Scoring executes purely on lexical & token boundaries with zero generative hallucinations. All company benchmarks and role titles are processed under Nominative Fair Use and Section 52(1)(a) of the Indian Copyright Act (Educational research & private study).', { tone: 'muted' }),
      p("The Fit score is computed by HireFlow's V6 rules from the resume and job post you provided; the AI never writes a number. Rewrites and resume lines are templates built from your own words: check every fact before you use them. Real hiring is done by people and ATS systems differ; treat this as a structured self-review, not a hiring prediction.", { tone: 'muted' }),
    ],
  };
}

export function buildRoasterDocument(i: RoasterDocInput): RoasterDocument {
  const r = i.result;
  const site = i.site ?? (typeof location !== 'undefined' && /^https?:/.test(location.origin) ? location.origin : SITE);
  const role = i.roleTitle || r.targetRoleTitle || r.jobAnalysis?.roleTitle || 'Target role';
  const sections = [
    fitSection(r, role),
    summarySection(r, i.audit),
    realitySection(i.factors ?? currentRealityFactors()),
    fresherSection(i.resumeText),
    fixFirstSection(r.v6, site),
    nextSection(i.suggestions, r.v6.requirements.some((x) => !x.notScored), site),
    readingSection(r),
    overviewSection(r.v6),
    skillsSection(r, site),
    auditSection(r),
    learningSection(r, i.planItems ?? []),
    quickRoastSection(r),
    aboutSection(i),
  ].filter((s): s is DocSection => Boolean(s));
  return {
    title: 'ATS Resume Report',
    candidate: i.candidate,
    target: `${role}${i.company ? ` at ${i.company}` : ''}`,
    generated: i.generatedAt.slice(0, 10),
    engine: r.engineVersion ? `${r.engineVersion}${r.v6 ? `+v${r.v6.modelVersion}` : ''}` : `v${r.v6.modelVersion}`,
    cover: {
      score: fitWithheld(r.v6) ? NOT_SCORED : String(r.v6.fit.value),
      outOf: fitWithheld(r.v6) ? '' : '/ 100',
      tone: fitWithheld(r.v6) ? 'muted' : r.v6.fit.value >= 55 ? 'good' : r.v6.fit.value >= 35 ? 'warn' : 'bad',
      facts: [
        ...(fitWithheld(r.v6) ? [] : [`Grade ${r.v6.fit.grade}`, `Range ${rangeText(r.v6.fit)}`]),
        `${QUALITY_SCORE_NAME} ${r.v6.quality.value} / 100`,
        ...(provisionalText(r.v6) ? [provisionalText(r.v6)!] : []),
      ],
      verdict: gradeLabel(r.v6),
      summary: r.v6.summary,
      next: deriveApplicationGuidance(r),
    },
    sections,
  };
}
