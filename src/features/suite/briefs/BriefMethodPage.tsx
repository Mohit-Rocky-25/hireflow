// ============================================================
// Build Briefs — Public Method Page (/tools/build-briefs/method)
// Explains the HireFlow Brief Method v3, evidence badges, live-role
// demand counting, daily link checks, and what HireFlow does NOT claim.
// ============================================================
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ExternalLink, ShieldAlert } from 'lucide-react';
import { PublicNavbar } from '../../../components/common/PublicNavbar';
import { BRIEF_LIST } from './briefIndex';
import { DEMAND_BACKED_THRESHOLD } from './briefCore';

const GATES = [
  {
    id: 'G1',
    title: 'Real-world anchor',
    question: 'Does anything like this exist in the real world?',
    rule: 'Every brief names the real system, protocol, or open-source project it models, states honestly what is left out, and links 2–4 official live sources (docs, project repo, RFC/spec, paper, or engineering blog).',
  },
  {
    id: 'G2',
    title: 'Job demand',
    question: 'Do companies actually ask for these skills?',
    rule: 'Each brief maps 3–8 core skills to HireFlow’s canonical skills taxonomy. A build-time script counts how many live-verified roles (isLiveVerified) and employers ask for the brief’s specific skills. Programming languages, cloud providers and broad areas such as Python, AWS or SQL are shown but not counted, because almost every role lists them. Demand numbers are never typed by hand.',
  },
  {
    id: 'G3',
    title: 'Concept references',
    question: 'Where do I learn the hard parts?',
    rule: 'Hard parts carry at least one official primary reference (documentation, RFC, specification, paper, or university course). Medium posts, YouTube videos, and SEO blogs are not allowed as primary sources.',
  },
  {
    id: 'G4',
    title: 'Interview value',
    question: 'What concrete concepts will I be able to explain?',
    rule: 'Each brief lists 4–6 technical interview concepts linked directly to the milestone where you encounter them. We never make “asked at Company X” claims.',
  },
  {
    id: 'G5',
    title: 'Buildable by a student',
    question: 'Can I actually finish this on my laptop?',
    rule: 'Free open-source tools only (or local emulators / CPU fallbacks), runnable on a 4 vCPU / 8 GB RAM machine, with realistic milestones, pinned versions, and WSL2/Docker notes where Linux syscalls appear.',
  },
  {
    id: 'G6',
    title: 'Honest proof',
    question: 'What can I truthfully put on my resume?',
    rule: 'Every brief includes an observable self-check rubric you run in your own repo, and a resume bullet template with blanks for your own measured numbers — never pre-filled metrics, “100%”, or “zero downtime”.',
  },
];

export function BriefMethodPage() {
  return (
    <div className="min-h-screen bg-black text-white">
      <PublicNavbar />
      <main id="main-content" className="mx-auto max-w-4xl px-4 pb-16 pt-24 sm:px-6 lg:px-8 space-y-12">
        <header className="border-b border-charcoal pb-8 space-y-4">
          <Link
            to="/tools/build-briefs"
            className="max-md:hidden inline-flex items-center gap-2 text-xs font-bold text-silver hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Build Briefs
          </Link>
          <h1 className="text-[32px] sm:text-[42px] leading-[1.1] text-white">
            How we build and check project briefs
          </h1>
          <p className="text-[16px] leading-relaxed text-silver max-w-2xl">
            Trust should come from evidence you can verify yourself — not from who wrote the draft. Every one of our{' '}
            <span className="text-white font-semibold">{BRIEF_LIST.length} project briefs</span> must pass all 6 gates of the{' '}
            <span className="text-white font-semibold">HireFlow Brief Method v3</span> before it is shown.
          </p>
        </header>

        <section className="space-y-5">
          <h2 className="text-2xl text-white">The 6 publication gates</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {GATES.map((g) => (
              <article key={g.id} className="rounded-xl border border-charcoal bg-near-black p-5 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="rounded border border-charcoal bg-black px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {g.id}
                  </span>
                  <h3 className="text-base font-bold text-white">{g.title}</h3>
                </div>
                <p className="text-xs italic text-silver">“{g.question}”</p>
                <p className="text-sm leading-relaxed text-silver">{g.rule}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl text-white">What the evidence badges mean</h2>
          <div className="divide-y divide-charcoal rounded-xl border border-charcoal bg-near-black">
            <div className="p-5 space-y-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-sky shrink-0" />
                <span className="text-sm font-bold text-white">Anchored · Demand-backed</span>
              </div>
              <p className="text-sm text-silver leading-relaxed">
                Passes G1 (2–4 live official source links) and maps to skills requested in at least{' '}
                <strong className="text-white">{DEMAND_BACKED_THRESHOLD} live-verified roles</strong> in HireFlow’s synced ATS job feed.
              </p>
            </div>
            <div className="p-5 space-y-1">
              <div className="flex items-center gap-2">
                <ExternalLink className="h-4 w-4 text-silver shrink-0" />
                <span className="text-sm font-bold text-white">Anchored</span>
              </div>
              <p className="text-sm text-silver leading-relaxed">
                Passes G1 (real-world anchor with live official sources), but live-role demand is below {DEMAND_BACKED_THRESHOLD} in the current job snapshot. Kept honestly for foundational or specialized learning.
              </p>
            </div>
          </div>
          <p className="text-xs text-silver leading-relaxed">
            Two additional badges — <strong className="text-white">Human-reviewed</strong> and <strong className="text-white">Reference build</strong> — exist in our schema but are hidden until real named humans sign off or working public reference repositories exist. Currently <strong className="text-white">0</strong> briefs carry either badge.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl text-white">How demand and links stay honest</h2>
          <ul className="space-y-3 text-sm leading-relaxed text-silver">
            <li className="flex gap-3">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky" />
              <span>
                <strong className="text-white">Demand counts:</strong> computed automatically from HireFlow’s synced{' '}
                <code className="text-white">isLiveVerified</code> job postings (Greenhouse/Lever feeds). Only live-verified roles count, and only for each brief’s specific skills; the count per skill is shown on every brief.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky" />
              <span>
                <strong className="text-white">Daily link checks:</strong> every external anchor and concept-reference URL is checked every morning by HireFlow’s automated daily data check workflow so dead links surface immediately.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky" />
              <span>
                <strong className="text-white">No global 1–N ranking:</strong> there is no hidden “best project” score. Tracks follow a Foundation → Core → Signature path, and sorting uses checkable facts shown on each card.
              </span>
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-charcoal bg-near-black p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-white shrink-0" />
            <h2 className="text-xl text-white">What we do NOT claim</h2>
          </div>
          <ul className="space-y-2 text-sm text-silver leading-relaxed list-disc pl-5">
            <li>Brief drafts were written with AI assistance and then checked against Method v3 rules — they are <strong className="text-white">not</strong> reviewed or certified by named human engineers yet.</li>
            <li>No company built, uses, or endorses any brief. We say “inspired by how X works (source)” and show no employer logos on briefs.</li>
            <li>The rubric items are a <strong className="text-white">self-check rubric</strong> you run inside your own repository. HireFlow does not execute or grade your code.</li>
            <li>Legacy internal QA notes in the repository are automated heuristic checks, not human or expert reviews.</li>
          </ul>
        </section>

        <div className="pt-2">
          <Link
            to="/tools/build-briefs"
            className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-black px-5 py-3 text-sm font-bold text-white hover:border-white/50 hover:bg-hover-gray transition-colors"
          >
            Browse Build Briefs
          </Link>
        </div>
      </main>
    </div>
  );
}

export default BriefMethodPage;
