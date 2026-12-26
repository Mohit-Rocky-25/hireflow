// "What to do next for this job": projects, certificates and open source picked for one post and one
// resume (see suggest.ts). Used by the Resume Roaster report, the company fit report, Build Briefs,
// Opportunities and My trajectory, on phones and computers. Links open in a new tab, so a report that
// lives only in this page is never lost.
import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Award, Check, ChevronDown, GitPullRequest, Hammer, Plus, RefreshCw } from 'lucide-react';
import { usePlanToggle } from '../my-space/useMySpaceStore';
import { getBriefHoursRange, type ProjectBrief } from '../suite/briefs/briefCore';
import { getDemandForBrief, loadFullBrief } from '../suite/briefs/briefIndex';
import { suggestFor, type SuggestInput, type SuggestedProject } from './suggest';

const BriefDetailModal = React.lazy(() => import('../suite/briefs/components/BriefDetailModal').then((m) => ({ default: m.BriefDetailModal })));

const LEVEL: Record<string, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const card = 'rounded-2xl border border-charcoal bg-black p-5';
const quiet = 'inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/20 px-3 text-[13.5px] font-semibold !text-white transition-colors hover:border-white/50 cursor-pointer';

function PlanButton({ on, onClick, name }: { on: boolean; onClick: () => void; name: string }) {
  return (
    <button type="button" className={quiet} aria-pressed={on} aria-label={on ? `Remove ${name} from my plan` : `Add ${name} to my plan`} onClick={onClick}>
      {on ? <Check className="h-4 w-4 text-volt" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
      {on ? 'In my plan' : 'Add to plan'}
    </button>
  );
}

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={quiet}>
      {children}
      <ArrowUpRight className="h-3.5 w-3.5 text-silver" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

function Skills({ title, items, tone }: { title: string; items: string[]; tone: 'new' | 'known' }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="text-[13px] text-silver">{title}</p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {items.slice(0, 6).map((s) => (
          <li key={s} className={`rounded-md border px-2 py-0.5 text-[13px] ${tone === 'new' ? 'border-volt/40 bg-volt/10 text-volt' : 'border-sky/35 bg-sky/10 text-sky'}`}>{s}</li>
        ))}
        {items.length > 6 && <li className="px-1 py-0.5 text-[13px] text-silver">and {items.length - 6} more</li>}
      </ul>
    </div>
  );
}

function ProjectCard({ s, saved, onSave, onOpen, opening }: { s: SuggestedProject; saved: boolean; onSave: () => void; onOpen: () => void; opening: boolean }) {
  const [open, setOpen] = useState(false);
  const { brief } = s;
  const hours = getBriefHoursRange(brief);
  return (
    <li className={`${card} flex flex-col gap-4`} data-testid="suggested-project">
      <div>
        <p className="text-[13.5px] font-semibold text-sky">{s.reason}</p>
        <h4 className="mt-1.5 text-[18px] leading-snug text-white">{brief.title}</h4>
        <p className="mt-1 text-[13px] text-silver">{LEVEL[brief.difficulty]}, about {hours.min} to {hours.max} hours</p>
        <p className="mt-2.5 text-[14.5px] leading-relaxed text-foreground line-clamp-3">{brief.summary || brief.problemStatement}</p>
      </div>
      <Skills title="Lets you show" items={s.proves} tone="new" />
      <Skills title="Uses what your resume already shows" items={s.builds} tone="known" />
      {(s.shape.length > 0 || s.answers.length > 0) && (
        <div className="border-t border-charcoal pt-3">
          <button type="button" className="flex min-h-10 w-full items-center justify-between gap-2 text-left text-[14px] font-semibold !text-white cursor-pointer" aria-expanded={open} onClick={() => setOpen(!open)}>
            How to shape it for this job
            <ChevronDown className={`h-4 w-4 shrink-0 text-silver transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {open && (
            <div className="mt-2 space-y-3 text-[14px] leading-relaxed">
              {s.answers.length > 0 && (
                <div>
                  <p className="text-[13px] text-silver">It answers these lines of the post</p>
                  <ul className="mt-1.5 space-y-1.5">
                    {s.answers.map((a) => <li key={a.quote} className="border-l-2 border-sky/50 pl-3 text-foreground">“{a.quote}”</li>)}
                  </ul>
                </div>
              )}
              {s.shape.length > 0 && <ul className="list-disc space-y-1.5 pl-5 text-foreground">{s.shape.map((x) => <li key={x}>{x}</li>)}</ul>}
            </div>
          )}
        </div>
      )}
      <div className="mt-auto flex flex-wrap gap-2">
        <button type="button" className={quiet} onClick={onOpen} disabled={opening} aria-label={`See the full plan for ${brief.title}`}>{opening ? 'Opening…' : 'See the full plan'}</button>
        <PlanButton on={saved} onClick={onSave} name={brief.title} />
      </div>
    </li>
  );
}

export interface JobSuggestionsProps {
  input: SuggestInput;
  /** Which kinds to show; all by default. */
  show?: ReadonlyArray<'projects' | 'learning' | 'openSource'>;
  heading?: string;
  className?: string;
}

export function JobSuggestions({ input, show = ['projects', 'learning', 'openSource'], heading = 'What to do next for this job', className = '' }: JobSuggestionsProps) {
  const found = useMemo(() => suggestFor(input), [input]);
  const [page, setPage] = useState({ input, at: 0 });
  const [active, setActive] = useState<ProjectBrief | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const briefPlan = usePlanToggle('build_brief');
  const coursePlan = usePlanToggle('credential');

  const all = [...found.projects, ...found.moreProjects];
  const size = Math.max(1, found.projects.length);
  const pages = Math.ceil(all.length / size);
  // A new post or resume starts again at its best three.
  const at = page.input === input ? page.at % Math.max(1, pages) : 0;
  const shown = all.slice(at * size, at * size + size);

  const openBrief = async (id: string) => {
    setOpening(id);
    try {
      const full = await loadFullBrief(id);
      if (full) setActive(full);
    } finally {
      setOpening(null);
    }
  };

  const projects = show.includes('projects');
  const learning = show.includes('learning') && found.certificates.length > 0;
  const source = show.includes('openSource') && (found.openSource.length > 0 || !!found.program);
  if (!(projects && (all.length > 0 || found.ownProject)) && !learning && !source) {
    return input.needs.length === 0 ? (
      <section className={className} data-testid="job-suggestions">
        <p className="text-[15px] text-silver">This post does not name any skills HireFlow can match, so there is nothing honest to suggest. Paste the full post, with its requirements, to get suggestions.</p>
      </section>
    ) : null;
  }

  // A beginner project from a skill card comes first; one made up from the post is the fallback, so it comes last.
  const ownProject = at === 0 && found.ownProject && (
    <div className={`${card} mt-4`} data-testid="own-project">
      <p className="text-[13.5px] font-semibold text-sky">{found.ownProject.reason ?? (shown.length ? 'Or make your own from this post' : 'Our project library does not cover this kind of work, so make your own from this post')}</p>
      <h4 className="mt-1.5 text-[18px] leading-snug text-white">{found.ownProject.title}</h4>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[14.5px] leading-relaxed text-foreground">
        {found.ownProject.steps.map((x) => <li key={x}>{x}</li>)}
      </ol>
    </div>
  );

  return (
    <section className={`rounded-2xl border border-charcoal bg-near-black p-5 sm:p-7 max-md:border-transparent max-md:bg-transparent max-md:p-0 ${className}`} data-testid="job-suggestions" aria-label={heading}>
      <h2 className="text-[24px] leading-tight text-white sm:text-[28px]">{heading}</h2>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-silver">
        Picked from this post and your resume, so another post or another person gets different ones. None of them changes your score.
      </p>

      {projects && (shown.length > 0 || found.ownProject) && (
        <div className="mt-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-[19px] text-white"><Hammer className="h-5 w-5 text-volt" aria-hidden="true" />Build one project</h3>
            {pages > 1 && (
              <button type="button" className={quiet} onClick={() => setPage({ input, at: at + 1 })}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />{at + 1 < pages ? 'Show others' : 'Back to the best ones'}
              </button>
            )}
          </div>
          {found.ownProject?.reason && ownProject}
          {shown.length > 0 && (
            <ul className={`mt-4 grid grid-cols-1 gap-4 ${shown.length > 2 ? 'lg:grid-cols-3' : shown.length === 2 ? 'md:grid-cols-2' : ''}`}>
              {shown.map((s) => (
                <ProjectCard key={s.brief.id} s={s} opening={opening === s.brief.id} saved={briefPlan.isInPlan(s.brief.id)} onSave={() => briefPlan.toggle(s.brief.id, s.brief.title)} onOpen={() => void openBrief(s.brief.id)} />
              ))}
            </ul>
          )}
          {!found.ownProject?.reason && ownProject}
        </div>
      )}

      {(learning || source) && (
        <div className={`mt-9 grid grid-cols-1 gap-9 ${learning && source ? 'lg:grid-cols-2' : ''}`}>
          {learning && (
            <div>
              <h3 className="flex items-center gap-2 text-[19px] text-white"><Award className="h-5 w-5 text-volt" aria-hidden="true" />Certificates worth taking</h3>
              <ul className="mt-4 space-y-4">
                {found.certificates.map(({ record: c, reason }) => (
                  <li key={c.id} className={card} data-testid="suggested-certificate">
                    <p className="text-[13.5px] font-semibold text-sky">{reason}</p>
                    <h4 className="mt-1.5 text-[16.5px] leading-snug text-white">{c.name}</h4>
                    <p className="mt-1 text-[13.5px] text-silver">
                      {c.organizer}{c.costInr || c.cost ? `, ${c.costInr || c.cost}` : ''}{c.verificationStatus === 'verified' ? '' : '. Check the current fee and dates on the official page'}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Out href={c.officialUrl}>Official page</Out>
                      <PlanButton on={coursePlan.isInPlan(c.id)} onClick={() => coursePlan.toggle(c.id, c.name)} name={c.name} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {source && (
            <div>
              <h3 className="flex items-center gap-2 text-[19px] text-white"><GitPullRequest className="h-5 w-5 text-volt" aria-hidden="true" />Contribute to open source</h3>
              <ul className="mt-4 space-y-4">
                {found.openSource.map(({ project: p, reason }) => (
                  <li key={p.id} className={card} data-testid="suggested-open-source">
                    <p className="text-[13.5px] font-semibold text-sky">{reason}</p>
                    <h4 className="mt-1.5 text-[16.5px] leading-snug text-white">{p.repo}</h4>
                    <p className="mt-1 text-[14px] text-foreground">{p.what}.</p>
                    {p.checkedOn && <p className="mt-1 text-[13px] text-silver">Last change {day(p.lastCommit)}. Checked {day(p.checkedOn)}.</p>}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Out href={p.guideUrl}>How to contribute</Out>
                      <Out href={p.url}>See the code</Out>
                      <PlanButton on={coursePlan.isInPlan(p.id)} onClick={() => coursePlan.toggle(p.id, `Contribute to ${p.repo}`)} name={p.repo} />
                    </div>
                  </li>
                ))}
                {found.program && (
                  <li className={card} data-testid="suggested-program">
                    <p className="text-[13.5px] font-semibold text-sky">{found.program.reason}</p>
                    <h4 className="mt-1.5 text-[16.5px] leading-snug text-white">{found.program.record.name}</h4>
                    {found.program.record.typicalWindow && <p className="mt-1 text-[13.5px] text-silver">{found.program.record.typicalWindow}</p>}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Out href={found.program.record.officialUrl}>Official page</Out>
                      <PlanButton on={coursePlan.isInPlan(found.program.record.id)} onClick={() => coursePlan.toggle(found.program!.record.id, found.program!.record.name)} name={found.program.record.name} />
                    </div>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      )}

      {active && (
        <React.Suspense fallback={null}>
          <BriefDetailModal brief={active} demand={getDemandForBrief(active.id)} onClose={() => setActive(null)} isSaved={briefPlan.isInPlan(active.id)} onToggleSave={(id: string) => briefPlan.toggle(id, active.title)} />
        </React.Suspense>
      )}
    </section>
  );
}
