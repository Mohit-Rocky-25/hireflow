import { HIREFLOW_VERSION } from '@/config/release';
import { ProjectBrief, BriefDifficulty } from '../briefCore';

export const DOMAIN_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  'Backend & Distributed Systems':      { bg: 'bg-near-black', text: 'text-white', border: 'border-charcoal' },
  'Distributed Systems':                { bg: 'bg-near-black', text: 'text-white', border: 'border-charcoal' },
  'Cloud, DevOps & Platform':           { bg: 'bg-near-black', text: 'text-white', border: 'border-charcoal' },
  'SRE & Observability':                { bg: 'bg-near-black', text: 'text-white', border: 'border-charcoal' },
  'Full-Stack & Frontend':              { bg: 'bg-near-black', text: 'text-white', border: 'border-charcoal' },
  'Full-Stack Web':                     { bg: 'bg-near-black', text: 'text-white', border: 'border-charcoal' },
  'Data Engineering':                   { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
  'GenAI & LLM Engineering':            { bg: 'bg-near-black', text: 'text-white', border: 'border-charcoal' },
  'Machine Learning':                   { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
  'MLOps':                              { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
  'Computer Vision':                    { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
  'Database Internals':                 { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
  'Security & Cryptography':            { bg: 'bg-near-black', text: 'text-danger', border: 'border-danger/40' },
  'FinTech & Payments':                 { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
  'Systems Programming & Performance':  { bg: 'bg-near-black', text: 'text-white', border: 'border-charcoal' },
  'Mobile Development':                 { bg: 'bg-near-black', text: 'text-white', border: 'border-charcoal' },
  'QA / SDET & Test Automation':        { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
  'Blockchain & Web3':                  { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
  'CS Fundamentals & Algorithms':       { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
};

export const domainColor = (domain: string) =>
  DOMAIN_COLORS[domain] ?? { bg: 'bg-near-black', text: 'text-white', border: 'border-charcoal' };

export const DIFFICULTY_BADGE: Record<BriefDifficulty, string> = {
  beginner:     'bg-near-black text-volt border-charcoal',
  intermediate: 'bg-near-black text-silver border-charcoal',
  advanced:     'bg-near-black text-white border-charcoal',
};

export function buildBriefText(brief: ProjectBrief): string {
  const section = (title: string, lines: string[]) =>
    lines.length ? ['', title, '-'.repeat(40), ...lines] : [];
  const bullets = (items: string[]) => items.map((x) => `- ${x}`);
  const arch = brief.architectureDetail;
  const anchor = brief.realWorldAnchor;
  return [
    `PROJECT BRIEF: ${brief.title}`,
    '='.repeat(70),
    '',
    `Track     : ${brief.domain}`,
    ...(brief.tier ? [`Tier      : ${brief.tier}`] : []),
    `Difficulty: ${brief.difficulty}`,
    `Est. time : ${brief.estimatedHours} hours`,
    `Tech stack: ${brief.techStack.join(', ')}`,
    ...(brief.summary ? ['', brief.summary] : []),
    ...section('IN SIMPLE WORDS', brief.plainIntro ? [brief.plainIntro] : []),
    ...section('REAL-WORLD ANCHOR', anchor
      ? [
          `Real-world version: ${anchor.system}`,
          anchor.howThisMirrorsIt,
          ...anchor.sources.map((s) => `- ${s.title} (${s.publisher}): ${s.url}`),
        ]
      : []),
    ...section('PROJECTS PEOPLE HAVE ALREADY BUILT', (brief.similarProjects ?? []).map((p) => `- ${p.name}: ${p.description} (${p.url})`)),
    ...section('THE PROBLEM', [brief.problemStatement]),
    ...section('BEFORE YOU START', bullets(brief.prerequisites ?? [])),
    ...section('WHERE THIS IS USED', bullets(brief.useCaseList ?? [])),
    ...section('THE HARD PARTS', bullets(brief.hardParts ?? [])),
    ...section('CONCEPT REFERENCES', (brief.conceptReferences ?? []).flatMap((ref) => [
      `* ${ref.concept}`,
      ...ref.sources.map((s) => `  - ${s.title} (${s.publisher}): ${s.url}`),
    ])),
    ...section('ARCHITECTURE', arch
      ? [arch.overview, '', ...arch.components.map((c) => `* ${c.name}: ${c.responsibility}`), '', ...arch.dataFlow.map((d, i) => `${i + 1}. ${d}`)]
      : []),
    ...section('MILESTONES', (brief.milestones ?? []).map((m, i) => {
      const lines = [`${m.stepNumber || i + 1}. ${m.title}${typeof m.hours === 'number' ? ` (about ${m.hours} h)` : ''}`, `   ${m.description}`, `   Done when: ${m.doneWhen}`];
      if (m.guide) {
        lines.push(`   Start here: ${m.guide.startHere}`);
        for (const k of m.guide.keyIdeas) lines.push(`   - ${k.term}: ${k.meaning}`);
        lines.push(`   If you are stuck: ${m.guide.ifStuck}`, `   How to check it works: ${m.guide.howToCheck}`);
      }
      return lines.join('\n');
    })),
    ...section('SELF-CHECK RUBRIC (run in your own repo)', (brief.selfChecks ?? [])
      .map((c, i) => `${i + 1}. ${c.check}\n   How: ${c.howToVerify}\n   Pass when: ${c.passWhen}`)),
    ...section('SUGGESTED TARGETS (adjust to your hardware)', bullets(brief.suggestedTargets ?? [])),
    ...section('STRETCH GOALS', bullets(brief.stretchGoals ?? [])),
    ...section('INTERVIEW CONCEPTS', (brief.interviewConcepts ?? []).map((c) => `- ${c.concept} (milestone ${c.whereYouMeetIt})`)),
    ...section('BE READY TO EXPLAIN', bullets(brief.interviewTalkingPoints ?? [])),
    ...section('SUGGESTED FOLDER LAYOUT', brief.starterDirectory ? [brief.starterDirectory] : []),
    ...section('RESUME BULLET (fill in your own measured numbers)', [`"${brief.portfolioBulletFormula}"`]),
    ...(brief.safetyNote ? ['', `SAFETY: ${brief.safetyNote}`] : []),
    '',
    ...(brief.provenance
      ? [`Drafted with ${brief.provenance.draftedWith === 'ai-assisted' ? 'AI assistance' : 'human authoring'}, checked against the ${HIREFLOW_VERSION} brief rules on ${brief.provenance.lastChecked}.`]
      : []),
    'From HireFlow Build Briefs',
  ].join('\n');
}
