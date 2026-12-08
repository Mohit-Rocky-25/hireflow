import { ProjectBrief, BriefDifficulty, asList } from '../bundleBriefs';

export const DOMAIN_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  'Distributed Systems':          { bg: 'bg-near-black', text: 'text-volt',   border: 'border-charcoal' },
  'Full-Stack Web':                { bg: 'bg-near-black', text: 'text-white',  border: 'border-charcoal' },
  'Data Engineering':              { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
  'AI/ML Applications':            { bg: 'bg-near-black', text: 'text-volt',   border: 'border-charcoal' },
  'GenAI & LLM Engineering':       { bg: 'bg-near-black', text: 'text-white',  border: 'border-charcoal' },
  'ML Engineering':                { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
  'Platform & DevOps':             { bg: 'bg-near-black', text: 'text-volt',   border: 'border-charcoal' },
  'Security & Platform':           { bg: 'bg-near-black', text: 'text-danger', border: 'border-danger/40' },
  'FinTech Engineering':           { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
  'Systems Programming':           { bg: 'bg-near-black', text: 'text-volt',   border: 'border-charcoal' },
  'Mobile Engineering':            { bg: 'bg-near-black', text: 'text-white',  border: 'border-charcoal' },
  'Blockchain & Web3':             { bg: 'bg-near-black', text: 'text-pale-yellow', border: 'border-olive-border' },
  'Computer Science Fundamentals': { bg: 'bg-near-black', text: 'text-silver', border: 'border-charcoal' },
  'Algorithms & Applied Math':     { bg: 'bg-near-black', text: 'text-volt',   border: 'border-charcoal' },
};

export const domainColor = (domain: string) =>
  DOMAIN_COLORS[domain] ?? { bg: 'bg-near-black', text: 'text-white', border: 'border-charcoal' };

export const DIFFICULTY_BADGE: Record<BriefDifficulty, string> = {
  beginner:     'bg-near-black text-volt border-charcoal',
  intermediate: 'bg-near-black text-pale-yellow border-olive-border',
  advanced:     'bg-near-black text-white border-charcoal',
};

export function buildBriefText(brief: ProjectBrief): string {
  const section = (title: string, lines: string[]) =>
    lines.length ? ['', title, '-'.repeat(40), ...lines] : [];
  const bullets = (items: string[]) => items.map((x) => `- ${x}`);
  const arch = brief.architectureDetail;
  return [
    `PROJECT BRIEF: ${brief.title}`,
    '='.repeat(70),
    '',
    `Domain    : ${brief.domain}`,
    `Difficulty: ${brief.difficulty}`,
    `Est. time : ${brief.estimatedHours} hours`,
    `Tech stack: ${brief.techStack.join(', ')}`,
    ...(brief.summary ? ['', brief.summary] : []),
    ...section('THE PROBLEM', [brief.problemStatement]),
    ...section('BEFORE YOU START', bullets(brief.prerequisites ?? [])),
    ...section('WHERE THIS IS USED', bullets(brief.useCaseList ?? asList(brief.useCases))),
    ...section('THE HARD PARTS', bullets(brief.hardParts ?? asList(brief.problemItSolves))),
    ...section('ARCHITECTURE', arch
      ? [arch.overview, '', ...arch.components.map((c) => `* ${c.name}: ${c.responsibility}`), '', ...arch.dataFlow.map((d, i) => `${i + 1}. ${d}`)]
      : [brief.architecture]),
    ...section('MILESTONES', (brief.milestones ?? []).map((m, i) => `${m.stepNumber || i + 1}. ${m.title}\n   ${m.description}\n   Done when: ${m.doneWhen}`)),
    ...section('CHECK YOUR OWN WORK', brief.selfChecks
      ? brief.selfChecks.map((c, i) => `${i + 1}. ${c.check}\n   How: ${c.howToVerify}\n   Pass when: ${c.passWhen}`)
      : brief.verificationRubric.map((r, i) => `${i + 1}. ${r}`)),
    ...section('SUGGESTED TARGETS (adjust to your hardware)', bullets(brief.suggestedTargets ?? asList(brief.scaleTargets))),
    ...section('STRETCH GOALS', bullets(brief.stretchGoals ?? [])),
    ...section('BE READY TO EXPLAIN', bullets(brief.interviewTalkingPoints ?? [])),
    ...section('SUGGESTED FOLDER LAYOUT', brief.starterDirectory ? [brief.starterDirectory] : []),
    ...section('RESUME BULLET', [`"${brief.portfolioBulletFormula}"`]),
    ...(brief.safetyNote ? ['', `SAFETY: ${brief.safetyNote}`] : []),
    '',
    'From HireFlow Project Build Briefs',
  ].join('\n');
}
