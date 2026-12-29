// ============================================================
// ATS Resume Roaster: the whole report as a document. Each finding has one home (owner request, 24 Dec 2026):
// the score once, every line to improve once, every skill once, every format fix once. Other places point to it.
// Every number, label and sentence comes from the engine result and the same helpers the screen uses;
// nothing is scored or invented here. Buttons, toggles and the Yes / No quick check stay on the screen.
// ============================================================

import { HIREFLOW_VERSION } from '@/config/release';
import type { AtsEngineResult, WeakBulletRewrite } from '@/features/ats/engine/types';
import { fillDraft } from '@/features/ats/v6/joinAnswer';
import { NO_VERSION, REWRITES_NOTE, TIP_LABEL } from '@/features/ats/aiRewrites';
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
  TAG_LABEL,
  fitMethodLines,
  fitWithheld,
  gradeLabel,
  levelText,
  provisionalText,
  rangeText,
  requiredShown,
  requiredShownNote,
  firstName,
  throughText,
} from '@/features/ats/v6/labels';
import { skillLine } from '@/features/ats/v6/skillLine';
import { nameOf } from '@/features/ats/v6/experience';
import { sayYears } from '@/features/ats/v6/yearsCheck';
import { LEVEL_RANK } from '@/features/ats/v6/levels';
import { roasterNotices } from '@/features/ats/components/v6/notices';
import { FIRST_LOOK_NOTE, FIRST_LOOK_TITLE, firstLookFixes } from '@/features/ats/v6/firstLook';
import { POST_TERM_LABEL } from '@/features/ats/v6/postTerms';
import { AI_PRIORITY_LABEL, AI_STATUS_LABEL, aiPrivacyLine, aiReadIntro, aiRowsOf } from '@/features/ats/components/aiEvidenceText';
import { EXAMPLE_LINE_NOTE, LEARNING_TITLE, importanceText, learnStatusText, learningIntro, learningStages } from '@/features/ats/components/learningStages';
import { channelGuidance, currentRealityFactors, FACTOR_TEXT, GUIDANCE_SHOWN, REALITY_INTRO, REALITY_TITLE, type RealityFactorsState } from '@/components/common/realityFactors';
import { auditFresherText } from '@/lib/ats/fresherAuditor';
import { getBriefHoursRange } from '@/features/suite/briefs/briefCore';
import { deriveApplicationGuidance } from '@/pages/tools/resumeReportModel';
import type { Block, Cell, DocSection, RoasterDocument, Tone } from './types';

export interface RoasterDocInput {
  result: AtsEngineResult & { v6: RoasterReportV6 };
  /** "ATS Resume Report" unless said otherwise. */
  title?: string;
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
const levelTone = (l: string): Tone => (l === 'work' || l === 'project' ? 'good' : l === 'listed' || l === 'learning' ? 'warn' : 'bad');
const needsProof = (level: string) => level !== 'work' && level !== 'project';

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
export function rewriteBlocks(rw: WeakBulletRewrite, o: { saidIssues?: Set<string>; saidHints?: Set<string> } = {}): Block[] {
  const base = rw.structuredRewrite || rw.templateRewrite;
  // An issue or an example already given above this card is not given again.
  const fresh = (set: Set<string> | undefined, t: string) => !set || (set.has(t) ? false : (set.add(t), true));
  const issues = (rw.issues?.length ? rw.issues : [rw.weakness]).filter(Boolean).slice(0, 2).filter((t) => fresh(o.saidIssues, t));
  const out: Block[] = [label('Your line'), quote(rw.originalBullet), ...list(issues)];
  if (rw.ai) {
    // What AI wrote for this job, already checked against the person's own words.
    rw.ai.versions.forEach((v, i) => {
      out.push(label(rw.ai!.versions.length > 1 ? `Way ${i + 1}` : 'New line'), p(v.text, { bold: true }));
      for (const c of v.checks) if (fresh(o.saidHints, c)) out.push(p(c, { tone: 'muted' }));
    });
    if (rw.ai.versions.length === 0) out.push(p(NO_VERSION, { tone: 'muted' }));
    if (rw.ai.tip && fresh(o.saidHints, rw.ai.tip)) out.push(p(`${TIP_LABEL} ${rw.ai.tip}`));
    return [card(...out)];
  }
  if (rw.draft && rw.draft.slots.length) {
    // The same draft and boxes the screen shows, written out for paper.
    out.push(label('The shape it can take'), p(fillDraft(rw.draft, [], 'show'), { bold: true }));
    out.push(...list(rw.draft.slots.filter((x) => fresh(o.saidHints, x.ask)).map((x) => (fresh(o.saidHints, x.hint) ? `${x.ask} For example: ${x.hint}.` : x.ask))));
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
      { label: 'Required shown', value: req.total ? `${req.shown} / ${req.total}` : '—', sub: requiredShownNote(v6) },
      { label: 'Preferred shown', value: prefTotal ? `${pref.work + pref.project + pref.listed} / ${prefTotal}` : '—', sub: prefTotal ? 'Nice-to-have items' : 'None in this post' },
      { label: QUALITY_SCORE_NAME, value: `${v6.quality.value} / 100`, sub: 'Format and bullets, scored separately' },
    ],
  });
  if (role) blocks.push(p(`Target role: ${role}`, { tone: 'muted' }));
  if (v6.eligibility.length) {
    blocks.push(h('Eligibility the post states'));
    // One line per condition: the headline, and the note where there is one.
    blocks.push(...list(v6.eligibility.map(eligibilityLine)));
    blocks.push({
      k: 'table',
      head: ['Condition', 'The post says', 'Your resume says', 'Result'],
      widths: [0.16, 0.34, 0.34, 0.16],
      rows: v6.eligibility.map((e) => [
        cell(ELIGIBILITY_LABEL[e.kind], undefined, true),
        cell(q(e.jdQuote)),
        cell(e.resumeQuote ? q(e.resumeQuote) : e.kind === 'years' ? 'See above' : 'Not stated', 'muted'),
        cell(ELIGIBILITY_STATUS_LABEL[e.status], e.status === 'pass' ? 'good' : e.status === 'check' ? 'warn' : 'bad'),
      ]),
    });
  }
  if (v6.postTerms?.length) {
    blocks.push(h('Other terms in the post (not scored)'));
    blocks.push({
      k: 'table',
      head: ['Term', 'The post says', 'Your resume', 'What to do'],
      widths: [0.14, 0.34, 0.22, 0.3],
      rows: v6.postTerms.map((t) => [cell(POST_TERM_LABEL[t.kind], undefined, true), cell(q(t.jdQuote), 'muted'), cell(t.resumeQuote ? q(t.resumeQuote) : 'Not stated', t.resumeQuote ? undefined : 'muted'), cell(t.advice)]),
    });
  }
  if (v6.fit.notEligible) blocks.push(p('Your resume does not meet a condition the post states, so the grade is D. If the resume is wrong about this, fix it there first.', { tone: 'bad' }));
  if (v6.limits.length) blocks.push(label('Limits of this report'), ...list(v6.limits));
  return { id: 'fit', title: FIT_SCORE_NAME, blocks };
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

function fixFirstSection(v6: RoasterReportV6, site: string): DocSection | null {
  if (!v6.fixFirst.length) return null;
  return {
    id: 'fix_first',
    title: 'Fix first',
    intro: 'In order of what helps most; no points promised',
    blocks: v6.fixFirst.flatMap((f, i) => {
      const row = f.rowId ? v6.requirements.find((r) => r.id === f.rowId) : undefined;
      const out: Block[] = [label(`${i + 1} · ${FIX_RULE_LABEL[f.rule]}`), p(f.text)];
      if (row && needsProof(row.level) && !row.notScored) out.push(p(`Project Brief for ${row.label}: ${site}/tools/build-briefs?skill=${encodeURIComponent(firstName(row.label))}`, { tone: 'muted' }));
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
    const toldShows = new Map<string, number>();
    const toldUses = new Map<string, number>();
    // A beginner project from a skill card comes first; one made up from the post is the fallback, so it comes last.
    const own = s.ownProject;
    const ownCard = (x: NonNullable<typeof own>) => card(label(x.reason ?? (s.projects.length ? 'Or make your own from this post' : 'Our project library does not cover this kind of work, so make your own from this post')), p(x.title, { bold: true, big: true }), ...list(x.steps, true));
    if (own?.reason) blocks.push(ownCard(own));
    for (const pr of s.projects) {
      const hrs = getBriefHoursRange(pr.brief);
      const one: Block[] = [label(pr.reason), p(pr.brief.title, { bold: true, big: true })];
      const push = (...b: Block[]) => one.push(...b);
      push(p(`${LEVEL_NAME[pr.brief.difficulty] ?? pr.brief.difficulty}, ~${hrs.min} to ${hrs.max} hours`, { tone: 'muted' }));
      const about = pr.brief.summary || pr.brief.problemStatement;
      if (about) push(p(about));
      // Two projects that show or use the same skills: the second says so in fewer words, so no sentence repeats.
      const shows = pr.proves.join(', ');
      const shownBefore = toldShows.get(shows) ?? 0;
      if (shows && shownBefore < 2) push(p(shownBefore ? `Also shows ${shows}` : `Lets you show: ${shows}`));
      toldShows.set(shows, shownBefore + 1);
      const uses = pr.builds.join(', ');
      const usedBefore = toldUses.get(uses) ?? 0;
      if (uses && usedBefore < 2) push(p(usedBefore ? `Also builds on your ${uses}` : `Uses what your resume already shows: ${uses}`));
      toldUses.set(uses, usedBefore + 1);
      if (pr.answers.length || pr.shape.length) {
        push(label('How to shape it for this job'));
        if (pr.answers.length) push(label('It answers these lines of the post'), ...pr.answers.map((a) => quote(a.quote)));
        push(...list(pr.shape));
      }
      push(p(`Full plan: ${site}/tools/build-briefs?brief=${encodeURIComponent(pr.brief.id)}`, { tone: 'muted' }));
      blocks.push(card(...one));
    }
    if (own && !own.reason) blocks.push(ownCard(own));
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
        ...(o.checkedOn ? [p(`Last change ${day(o.lastCommit)}. Checked ${day(o.checkedOn)}.`, { tone: 'muted' })] : []),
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
  const blocks: Block[] = [p(aiReadIntro(rep, r.v6.computerScience)), p(aiPrivacyLine(rep), { tone: 'muted' })];
  if (rep?.mode === 'ai+rules') {
    const { reworded, hinted, readByAi, other } = aiRowsOf(rep, r.v6.requirements, r.v6.uncheckedAsks);
    const added = readByAi.length + rep.addedRequirements.length;
    blocks.push(p(`${r.v6.computerScience ? `${plural(hinted.length, 'line')} that may show a skill you did not name` : `${plural(reworded.length, 'skill')} counted from your wording`} · ${plural(added, 'requirement')} the rules missed · ${plural(rep.rejectedClaims, 'AI claim')} thrown out (quote not in your resume)`, { tone: 'muted' }));
    if (hinted.length) blocks.push(label('Lines that may show a skill you did not name (not counted)'), ...list(hinted.map((x) => x.label)));
    if (reworded.length) blocks.push(label('Counted from your wording (part credit until you name the skill)'), ...list(reworded.map((x) => `${x.label}: ${levelText(x)}. "${x.resumeQuote}"`)));
    if (readByAi.length) blocks.push(label('Requirements only the AI could read (now scored)'), ...list(readByAi.map((x) => `${x.label}: ${levelText(x)}${x.resumeQuote ? `. "${x.resumeQuote}"` : ''}`)));
    if (rep.addedRequirements.length) blocks.push(label('JD requirements the rules missed (now scored)'), ...list(rep.addedRequirements.map((x) => `${x.canonical} (${x.required === 'must' ? 'must-have' : 'preferred'}) "${x.jdQuote}"`)));
    if ((rep.softSkills || []).length) blocks.push(label('Soft skills this JD asks for (shown, not part of the Fit score)'), ...list(rep.softSkills.map((o) => `${AI_STATUS_LABEL[o.status]} · ${o.requirement} (${AI_PRIORITY_LABEL[o.required]})${o.resumeQuote ? `. "${o.resumeQuote}"` : ''}`)));
    if (other.length) blocks.push(label('Other requirements (shown, not scored)'), ...list(other.map((o) => `${AI_STATUS_LABEL[o.status]} · ${o.requirement} (${AI_PRIORITY_LABEL[o.priority]})${o.resumeQuote ? `. "${o.resumeQuote}"` : ''}`)));
    if (rep.disagreements.length) blocks.push(label('Where the rules overruled the AI'), ...list(rep.disagreements.map((d) => `${d.canonical}: rules say ${d.rules}; AI said ${AI_STATUS_LABEL[d.ai].toLowerCase()}. ${d.note}`)));
  }
  return { id: 'reading', title: 'How we read your resume', blocks };
}

function firstLookBlocks(v6: RoasterReportV6): Block[] {
  const fixes = firstLookFixes(v6.firstLook ?? []);
  if (!fixes.length) return [];
  return [
    card(
      label(`${FIRST_LOOK_TITLE} (not scored)`),
      p(FIRST_LOOK_NOTE, { tone: 'muted' }),
      ...list(fixes.map((e) => `${e.title}: ${e.moveUp ? `move "${e.moveUp}" to the top; it says more than "${e.first}".` : ''}${e.tooMany ? `${e.moveUp ? ' ' : ''}${e.lines} lines under one entry; keep the five that say most.` : ''}`))
    ),
  ];
}

function linesSection(v6: RoasterReportV6): DocSection | null {
  const rewrites = [...(v6.learning.rewrites ?? [])].sort((a, b) => a.score - b.score || (a.issues?.[0] ?? '').localeCompare(b.issues?.[0] ?? ''));
  if (!rewrites.length && !firstLookFixes(v6.firstLook ?? []).length) return null;
  return {
    id: 'lines',
    title: rewrites.length ? `Lines to make clearer (${rewrites.length})` : FIRST_LOOK_TITLE,
    intro: rewrites.some((rw) => rw.ai) ? REWRITES_NOTE : 'Weakest first. Each draft keeps your words and leaves a blank for what the line does not say yet. Fill only what is true; a percentage is never needed.',
    blocks: [...firstLookBlocks(v6), ...((said) => rewrites.flatMap((rw) => rewriteBlocks(rw, said)))({ saidIssues: new Set<string>(), saidHints: new Set<string>() })],
  };
}

/** What a requirement needs from the person, in a few words. The longer "how" lives in Learning or in the line examples. */
function todoFor(r: RoasterReportV6['requirements'][number]): string {
  if (r.notScored) return 'Not counted in Fit.';
  if (r.level === 'work' || r.level === 'project') return 'Shown. Nothing to do.';
  if (r.level === 'listed') return 'Add a work or project line where you used it.';
  if (r.level === 'learning') return 'You are learning it: finish one small project with it, then add that line.';
  if (r.level === 'contradicted') return 'Your resume says you have not used it yet. Do not claim it.';
  return r.advice[0]?.text ?? 'Not on your resume. If you have used it, add a line; if not, see Learning.';
}
/** The person's own words where they gave them; the plain fix otherwise. */
function eligibilityLine(e: RoasterReportV6['eligibility'][number]): string {
  return e.note && e.status !== 'pass' ? e.note : e.headline ?? `${ELIGIBILITY_LABEL[e.kind]}: ${ELIGIBILITY_STATUS_LABEL[e.status]}`;
}

function skillsSection(r: RoasterDocInput['result'], site: string): DocSection {
  const v6 = r.v6;
  const tagRank = { required: 0, preferred: 1, duties: 2 } as const;
  const rows = [...v6.requirements].sort((a, b) => tagRank[a.tag] - tagRank[b.tag] || LEVEL_RANK[a.level] - LEVEL_RANK[b.level]);
  const blocks: Block[] = [];
  if (!rows.length) blocks.push(p('No skills were found in this job post, so there is nothing to score against.'));
  else {
    blocks.push({
      k: 'table',
      head: ['Skill', 'Evidence', 'Your resume', 'What to do'],
      widths: [0.2, 0.15, 0.33, 0.32],
      rows: rows.map((row) => {
        const notes = [
          row.source === 'ai_verified' && (row.aiRequirement || row.resumeQuote) ? 'Read by AI.' : '',
          row.confirmed ? 'Confirmed by you.' : '',
          (row.resumeQuote && throughText(row)) || '',
          ...row.advice.slice(row.level === 'missing' ? 1 : 0).map((a) => `${a.kind === 'implied' ? 'Implied: ' : 'Transferable: '}${a.text}`),
          needsProof(row.level) ? '' : row.fix ?? '',
        ].filter(Boolean);
        const any = row.skillIds.length > 1 ? ` (any one of ${row.options ? row.options.filter((o) => !/^or_/.test(o)).join(', ') : row.skillIds.length})` : '';
        return [
          cell(`${row.label}${any} · ${TAG_LABEL[row.tag]}`, undefined, true),
          cell(levelText(row), levelTone(row.level)),
          cell(row.resumeQuote ? q(row.resumeQuote) : '—'),
          cell([todoFor(row), ...notes].join(' ')),
        ];
      }),
    });
    blocks.push(p(LEVEL_ORDER.map((l) => `${LEVEL_LABEL[l]}: ${LEVEL_HINT[l]}`).join(' '), { tone: 'muted' }));
    // Lines to adapt, only for skills the resume lists but never shows. Missing skills get theirs in Learning.
    const exampleFor = new Map(v6.learning.items.map((i) => [i.skillId, i.exampleBullet] as const));
    const listed = rows.filter((x) => x.level === 'listed' && !x.notScored);
    if (listed.length) {
      blocks.push(label('A line to adapt for each skill you list but never show'));
      blocks.push(...list(listed.map((x) => `${x.label}: ${x.skillIds.map((id) => exampleFor.get(id)).find(Boolean) ?? skillLine(x.label, v6.computerScience)}`)));
      blocks.push(p(EXAMPLE_LINE_NOTE, { tone: 'muted' }));
    }
    if (rows.some((x) => needsProof(x.level) && !x.notScored)) blocks.push(p(`A Project Brief shows how to build proof for any skill not yet shown: ${site}/tools/build-briefs?skill=<skill name>`, { tone: 'muted' }));
  }
  const asks = v6.uncheckedAsks ?? [];
  if (asks.length) {
    blocks.push(label(`The post also asks for (${asks.length}) · HireFlow cannot check these, so they are not in the Fit score`));
    blocks.push({
      k: 'table',
      head: ['The post asks', 'Closest line in your resume', 'What to do'],
      widths: [0.36, 0.34, 0.3],
      rows: asks.map((a) => [
        cell(`${a.text} · ${TAG_LABEL[a.tag]}`),
        cell(a.resumeQuote ? q(a.resumeQuote) : a.soft ? '—' : 'Not found', a.resumeQuote ? undefined : 'muted'),
        cell(a.soft ? 'An interview judges this. Have one real example ready.' : a.resumeQuote ? 'Check that this line plainly shows it, in the post’s own words.' : 'If you have done this, add a line that says so. If not, it is a gap.'),
      ]),
    });
  }
  blocks.push(p(`Read the job post as ${v6.readMode === 'rules_plus_ai' ? 'rules plus AI reading (every AI quote checked against your resume)' : 'rules only'}.${v6.jdUnsectioned ? ' The post had no section headings, so every skill was treated as Required.' : ''}`, { tone: 'muted' }));
  const recs = r.jobAnalysis?.inferredRecommendations ?? [];
  if (recs.length) blocks.push(label(`Role-typical, not stated in this JD (${recs.length}) · Not counted in the Fit score`), ...list(recs.map((x) => `${x.canonical} (${x.sourceRole}): ${x.reason}`)));
  return { id: 'skills', title: `Skills the post asks for (${rows.length})`, blocks };
}

/** Format, layout and the document itself: the quality checks once, then only what they do not already say. */
function formatSection(r: RoasterDocInput['result'], resumeText: string): DocSection {
  const v6 = r.v6;
  const rewritten = new Set((v6.learning.rewrites ?? []).map((x) => x.originalBullet.trim()));
  const a = r.audit;
  const blocks: Block[] = [
    p(`${QUALITY_SCORE_NAME} ${v6.quality.value} / 100, from ${v6.qualityChecks.length} checks. What your lines say counts most. It does not change the Fit score.`, { tone: 'muted' }),
    {
      k: 'table',
      head: ['Check', 'Result', 'Detail and what to do'],
      widths: [0.25, 0.1, 0.65],
      rows: [...v6.qualityChecks].sort((x, y) => x.score - y.score).map((c) => {
        const res = c.kind === 'pass_fail' ? (c.score >= 1 ? 'Pass' : 'Fix') : `${Math.round(c.score * 100)}%`;
        const fix = QUALITY_FIX[c.id];
        // Lines shown in full under "Lines to make clearer" are not quoted again here.
        const own = c.examples.filter((e) => !rewritten.has(e.trim()));
        const examples = c.score < 1 ? (c.id === 'skills_used' ? (c.examples.length ? [`${fix.examplesLabel}: ${c.examples.join(', ')}`] : []) : own.slice(0, 2).map((e) => `${fix.examplesLabel}: "${e}"`)) : [];
        return [cell(c.label, undefined, true), cell(res, c.score >= 1 ? 'good' : c.score >= 0.6 ? 'warn' : 'bad'), cell([c.detail, c.score < 1 ? fix.action : '', ...examples].filter(Boolean).join(' '))];
      }),
    },
  ];
  if (resumeText.trim()) {
    const f = auditFresherText(resumeText);
    if (f.omittableItemsFound.length) blocks.push(label('Details that take space and add nothing'), ...list(f.checks.filter((c) => c.category === 'indian_specific').map((c) => `${c.title.replace('Optional to Remove: ', '')}: ${c.suggestedAction}`)));
    blocks.push(label('Project links'), f.liveLinksDetected.length ? list(f.liveLinksDetected.map((l) => `${l.url} (${l.note})`))[0] : p('No GitHub profile or live project link found. For students and freshers, a link to code you wrote is the strongest single signal.'));
    if (f.distinctiveSuggestions.length) blocks.push(label('Starter projects, and how to make them stand out'), ...list(f.distinctiveSuggestions));
  }
  const ci = a.contactInfo;
  const missing = ([['Name', ci.name], ['Email', ci.email], ['Phone', ci.phone], ['LinkedIn', ci.linkedin], ['GitHub', ci.github], ['Portfolio', ci.portfolio]] as Array<[string, string | null | undefined]>).filter(([, v]) => !v).map(([k]) => k);
  const standard: Array<[string, string]> = [['experience', 'Work experience'], ['projects', 'Projects'], ['education', 'Education'], ['skills', 'Skills'], ['summary', 'Summary']];
  const noHeader = standard.filter(([id]) => !a.sectionsFound.includes(id)).map(([, n]) => n);
  blocks.push(label('What the reader found in the file'), p(`${a.wordCount} words · ${plural(a.experienceEntriesCount, 'job')} · ${plural(a.projectsCount, 'project')} · ${plural(a.bulletsCount, 'bullet')}.${missing.length ? ` Contact details not found: ${missing.join(', ')}.` : ' All contact details found.'}${noHeader.length ? ` Section headings not found: ${noHeader.join(', ')}.` : ''}`));
  blocks.push(p('Text alone cannot show columns or text boxes. Open your PDF and check it is one column and that the text can be selected and copied.', { tone: 'muted' }));
  // Years are told once, under the Fit score; the breakdown is only here when the post states no years.
  const ex = v6.experience;
  if (ex && !v6.eligibility.some((e) => e.kind === 'years')) {
    const parts = ex.parts.filter((x) => x.years > 0).map((x) => `${nameOf(x.type)} ${sayYears(x.years)}`);
    const shown = parts.length ? `Your resume shows ${parts.join(', ')}.` : ex.undated.length ? `The dates of "${ex.undated[0]}" could not be read. Write the month and year it started and ended.` : 'Your resume shows no dated work yet.';
    blocks.push(label('Experience'), p(`The post does not say how many years it wants. ${shown}`));
  }
  const claims = r.claimIntegrity?.findings ?? [];
  if (claims.length) blocks.push(label('Claims an interviewer may question'), ...list(claims.map((f) => `[${f.severity}] "${f.quote}" - ${f.message}`)));
  return { id: 'format', title: 'Format and the file', blocks };
}

/** How many skills get their whole learning plan on paper. */
const FULL_PLANS = 5;

/** Several short sentences as one: each keeps its words and loses its own full stop. */
const inOneLine = (xs: readonly string[]) => xs.map((x) => x.replace(/\.\s*$/, '')).join('; ');

function learningSection(r: RoasterDocInput['result'], planItems: PlanItem[], startTitle?: string): DocSection {
  const lp = r.learningPath;
  const blocks: Block[] = [];

  const done = (id: string) => planItems.some((x) => x.kind === 'credential' && x.refId === `learn:${id}` && x.status === 'done');
  const doneCount = lp.items.filter((i) => done(i.skillId)).length;
  blocks.push(p(learningIntro(true), { tone: 'muted' }), p(EXAMPLE_LINE_NOTE, { tone: 'muted' }));
  if (lp.totalSkillsToAcquire > 0) blocks.push(p(`Acquisition Progress: ${doneCount} of ${lp.totalSkillsToAcquire} Mastered (${lp.items.length ? Math.round((doneCount / lp.items.length) * 100) : 100}%)`, { bold: true }));
  // Text every skill shares (a generic plan, the same "done when") is said once above the skills, not in each card.
  const stages = learningStages(lp).filter((st) => st.items.length);
  const items = stages.flatMap((st) => st.items);
  // The project to start with is told in full under "Build one project"; here it is only named.
  const told = startTitle ? new RegExp(`${startTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\. .*?(?= Certificate: |$)`) : null;
  const stepText = (x: (typeof items)[number]['steps'][number]) => `${x.title}: ${told ? x.action.replace(told, `"${startTitle}", described under Build one project.`) : x.action}`;
  const why = (it: (typeof items)[number]) => `Why this order: ${it.orderRationale}`;
  // "Step 3: Add Docker to your resume" and "Step 3: Add Git to your resume" are one step.
  const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const general = (it: (typeof items)[number], t: string) => t.replace(new RegExp(`\\b${esc(it.canonical)}\\b`, 'gi'), 'the skill');
  const count = new Map<string, number>();
  for (const it of items) for (const t of new Set([...(it.topics ?? []), ...it.steps.map(stepText), ...it.evidenceOfDone, why(it)].map((x) => general(it, x)))) count.set(t, (count.get(t) ?? 0) + 1);
  // Only text every skill below shares goes in the box above them; the box says "every skill", so it must be true
  // (evaluation of 25 Dec 2026: a testing plan and a React plan were merged there for skills that used neither).
  const sharedKey = (t: string) => items.length >= 3 && (count.get(t) ?? 0) === items.length;
  const common = (pick: (it: (typeof items)[number]) => string[]) => [...new Set(items.flatMap((it) => pick(it).map((x) => general(it, x))))].filter(sharedKey);
  const commonSteps = common((it) => it.steps.filter((x) => x.title !== 'Add it to your resume' && !(x.title === 'Learn' && (it.topics?.length ?? 0) > 0)).map(stepText));
  const commonTopics = common((it) => it.topics ?? []);
  const commonDone = common((it) => it.evidenceOfDone);
  const commonWhy = common((it) => [why(it)]);
  if (commonSteps.length || commonTopics.length || commonDone.length || commonWhy.length) {
    const one: Block[] = [label('The same for every skill below')];
    if (commonWhy.length) one.push(...commonWhy.map((t) => p(t, { tone: 'muted' })));
    if (commonTopics.length) one.push(p(`Learn, in order: ${commonTopics.join('; ')}.`));
    if (commonSteps.length) one.push(p(`Plan: ${commonSteps.join(' ')}`));
    if (commonDone.length) one.push(p(`Done when you can show: ${inOneLine(commonDone)}.`, { tone: 'muted' }));
    blocks.push(card(...one));
  }
  // Text every listed-only skill shares ("Show what you already did ...") is said once for that group.
  const weak = items.filter((it) => it.status === 'weak');
  const weakCount = new Map<string, number>();
  for (const it of weak) for (const t of new Set(it.steps.map(stepText).map((x) => general(it, x)))) weakCount.set(t, (weakCount.get(t) ?? 0) + 1);
  const sharedByWeak = (t: string) => weak.length >= 2 && (weakCount.get(t) ?? 0) === weak.length && !sharedKey(t);
  const weakSteps = [...new Set(weak.flatMap((it) => it.steps.filter((x) => x.title !== 'Add it to your resume').map(stepText).map((x) => general(it, x))))].filter(sharedByWeak);
  if (weakSteps.length) blocks.push(card(label('For each skill you list but do not show yet'), p(`Plan: ${weakSteps.join(' ')}`)));
  const firstSaid = new Map<string, string>();
  // Nobody learns twelve things at once: the first ones get their whole plan on paper, the rest one row each.
  const inFull = new Set([...items].sort((a, b) => a.stageOrder - b.stageOrder).slice(0, FULL_PLANS));
  for (const st of stages) {
    if (!st.items.some((it) => inFull.has(it))) continue;
    blocks.push(h(`${st.title} · ${plural(st.items.length, 'skill')}`), p(st.desc, { tone: 'muted' }));
    for (const it of st.items.filter((x) => inFull.has(x))) {
      const shared = (t: string) => sharedKey(general(it, t));
      // Text another skill above already gave is pointed to, not repeated.
      const sameAs = (kind: string, t: string): string => {
        const key = `${kind}:${general(it, t)}`;
        const first = firstSaid.get(key);
        if (first) return `same as ${first}`;
        firstSaid.set(key, it.canonical);
        return t;
      };
      const own = (xs: string[]) => xs.filter((t) => !shared(t));
      const topics = own(it.topics ?? []);
      const steps = own(it.steps.filter((x) => !(x.title === 'Learn' && (it.topics?.length ?? 0) > 0) && x.title !== 'Add it to your resume').map(stepText)).filter((t) => !(it.status === 'weak' && sharedByWeak(general(it, t))));
      const doneWhen = own(it.evidenceOfDone);
      const one: Block[] = [];
      // Compact on paper: each list reads as one line, so a skill takes a few lines, not a page.
      one.push(p(`${it.stageOrder}. ${it.canonical}${done(it.skillId) ? ' (learned)' : ''} · ${importanceText(it.required)} · ${learnStatusText(it.status, it.inProgress)}${it.effort ? ` · Effort: ${it.effort}` : ''}`, { bold: true }));
      const whyText = shared(why(it)) ? '' : sameAs('why', why(it));
      one.push(p(`${it.whyItMatters}${whyText && !whyText.startsWith('same as') ? ` ${whyText}` : ''}`));
      if (topics.length) one.push(p(`Learn, in order: ${sameAs('topics', topics.join('; '))}.`));
      if (it.resources?.length) one.push(p(`Free: ${sameAs('free', it.resources.slice(0, 2).map((x) => `${x.title} (${x.url})`).join('; '))}`, { tone: 'muted' }));
      if (steps.length) one.push(p(`Plan: ${sameAs('plan', steps.join(' '))}`));
      one.push(p(`Line once it is true: ${it.exampleBullet}`, { italic: true }));
      if (doneWhen.length) one.push(p(`Done when you can show: ${sameAs('done', inOneLine(doneWhen))}.`, { tone: 'muted' }));
      blocks.push(card(...one));
    }
  }
  const later = items.filter((it) => !inFull.has(it));
  if (later.length) {
    blocks.push(h(`After those · ${plural(later.length, 'skill')}`), p('In short here. The Learning tab on the screen has the whole plan for each.', { tone: 'muted' }));
    blocks.push({
      k: 'table',
      head: ['Skill', 'Where it stands', 'Start with (free)', 'Line once it is true'],
      widths: [0.2, 0.16, 0.3, 0.34],
      rows: later.map((it) => [
        cell(`${it.canonical} · ${importanceText(it.required)}`, undefined, true),
        cell(`${learnStatusText(it.status, it.inProgress)}${it.effort ? `, effort ${it.effort.toLowerCase()}` : ''}`),
        cell(it.resources?.[0] ? `${it.resources[0].title} (${it.resources[0].url})` : it.topics?.[0] ?? '—', 'muted'),
        cell(it.exampleBullet),
      ]),
    });
  }
  return { id: 'learning', title: LEARNING_TITLE, blocks };
}

function aboutSection(i: RoasterDocInput): DocSection {
  const r = i.result;
  const ai = r.evidencePipeline?.mode === 'ai+rules';
  return {
    id: 'about',
    title: 'About this report',
    blocks: [
      p(`Resume: ${i.resumeLabel || 'Scanned resume'}, ${words(i.resumeText)} words. Job post: ${words(i.jobText)} words.`),
      label('How the Fit score works'),
      ...list(fitMethodLines()),
      p(ai
        ? `Evidence source: AI reading (${r.evidencePipeline?.model}) plus HireFlow's rule engine. Each quote the AI gave was checked word for word against your resume before it counted. The score itself is computed by HireFlow's fixed rules, not written by the AI.`
        : "Evidence source: HireFlow's rule engine only (no AI reading for this scan). The same inputs always give the same result."),
      p('Company and product names belong to their owners. HireFlow is not connected to any employer named here.', { tone: 'muted' }),
      p("The Fit score is computed by HireFlow's fixed rules from the resume and job post you provided; the AI never writes a number. Rewrites and resume lines are templates built from your own words: check every fact before you use them. Real hiring is done by people and ATS systems differ; treat this as a structured self-review, not a hiring prediction.", { tone: 'muted' }),
    ],
  };
}

const REPEAT_WORDS = 6;
const sentKey = (t: string) => t.toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
/**
 * The last guard against repeats: a sentence of six words or more is said once in the whole document. Cards keep
 * their own text, since each is about one line or one skill; tables are left whole.
 */
export function dropRepeats(sections: DocSection[], cover: RoasterDocument['cover']): DocSection[] {
  const seen = new Set<string>([cover.summary, cover.verdict, cover.next].map(sentKey));
  const once = (text: string): string =>
    text
      .split(/(?<=[.!?])\s+(?=[A-Z"])/)
      .filter((x) => {
        const k = sentKey(x);
        if (k.split(' ').length < REPEAT_WORDS) return true;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .join(' ');
  return sections.map((sec) => {
    const blocks: Block[] = [];
    for (const b of sec.blocks) {
      if (b.k === 'p') {
        const text = once(b.text);
        if (text.trim()) blocks.push({ ...b, text });
      } else if (b.k === 'list') {
        const items = b.items.map(once).filter((x) => x.trim());
        if (items.length) blocks.push({ ...b, items });
      } else blocks.push(b);
    }
    // A heading or label with nothing under it before the next one says nothing.
    const kept = blocks.filter((b, n) => !((b.k === 'h' || b.k === 'label') && (n === blocks.length - 1 || blocks[n + 1].k === 'h' || (b.k === 'label' && blocks[n + 1].k === 'label'))));
    return { ...sec, blocks: kept };
  }).filter((sec) => sec.blocks.length > 0);
}

export function buildRoasterDocument(i: RoasterDocInput): RoasterDocument {
  const r = i.result;
  const site = i.site ?? (typeof location !== 'undefined' && /^https?:/.test(location.origin) ? location.origin : SITE);
  const role = i.roleTitle || r.targetRoleTitle || r.jobAnalysis?.roleTitle || 'Target role';
  const sections = [
    fitSection(r, role),
    fixFirstSection(r.v6, site),
    linesSection(r.v6),
    skillsSection(r, site),
    r.audit && formatSection(r, i.resumeText),
    r.learningPath && learningSection(r, i.planItems ?? [], i.suggestions?.ownProject?.title),
    nextSection(i.suggestions, r.v6.requirements.some((x) => !x.notScored), site),
    readingSection(r),
    realitySection(i.factors ?? currentRealityFactors()),
    aboutSection(i),
  ].filter((s): s is DocSection => Boolean(s));
  const doc: RoasterDocument = {
    title: i.title ?? 'ATS Resume Report',
    candidate: i.candidate,
    target: `${role}${i.company ? ` at ${i.company}` : ''}`,
    generated: i.generatedAt.slice(0, 10),
    engine: HIREFLOW_VERSION,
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
  return { ...doc, sections: dropRepeats(doc.sections, doc.cover) };
}
