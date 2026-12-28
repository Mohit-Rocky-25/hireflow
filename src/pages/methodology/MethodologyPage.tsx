/**
 * How scoring works. The rules and numbers come from the live scoring parameters (RoasterV6Method),
 * so this page cannot drift from the score.
 */

import { TOOLS_HELD } from '../../config/heldTools';
import React from 'react';
import { Info, Scale } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RoasterV6Method } from './RoasterV6Method';
import { SCORE_DESCRIPTOR } from '../../scoring/spec/canonicalSpec';
import { PhoneHead } from '../../features/mobile/PhoneHead';
import { PublicNavbar } from '../../components/common/PublicNavbar';

export function MethodologyPage() {
  return (
    <div className="min-h-screen bg-black text-white pt-24 pb-16 px-4 sm:px-6 lg:px-8 relative">
      <PublicNavbar />
      <div className="max-w-6xl mx-auto space-y-12">
        <PhoneHead title="How scoring works" lead="The same resume and job always give the same score. Every rule is on this page." />
        <div className="max-md:hidden border-b border-charcoal pb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-volt/10 text-volt text-xs font-mono font-semibold uppercase tracking-wider mb-4 border border-volt/20">
            <Scale className="h-3.5 w-3.5" />
            <span>Every rule, in the open</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white uppercase">
            How scoring works
          </h1>
          <p className="mt-3 text-base text-silver max-w-4xl leading-relaxed">
            The resume checker and TalentLens score with the same rules: each skill the job asks for gets a level from the lines of
            your resume, and the levels add up to a Fit score with a grade and a range. A separate Resume quality score looks at the
            resume itself. The score is worked out by these rules and never by AI.
          </p>
          <p className="mt-2 text-xs font-mono text-silver max-w-4xl">{SCORE_DESCRIPTOR}</p>
        </div>

        {TOOLS_HELD && (
          <p className="text-[15px] leading-relaxed text-silver max-w-4xl">
            The ATS Roaster and TalentLens are coming soon. These are the rules they use, kept here for people with saved scans.
          </p>
        )}

        <RoasterV6Method />

        <div className="pt-6 border-t border-charcoal text-xs text-silver flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-volt" />
            <span>Questions about a score? The answers and quotes on your report show where each level comes from.</span>
          </div>
          <Link to="/" className="max-md:hidden text-volt hover:underline font-mono text-xs font-medium">
            &larr; Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default MethodologyPage;
