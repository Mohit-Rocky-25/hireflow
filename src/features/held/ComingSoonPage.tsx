// Stands where the ATS Roaster and TalentLens were, and says plainly why (see config/heldTools.ts).
import React from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import type { HeldTool } from '../../config/heldTools';
import { OPEN_TOOLS } from './openTools';

const COPY: Record<HeldTool, { name: string; aim: string; tested: string }> = {
  roaster: { name: 'ATS Roaster', aim: 'It compares your resume with one job post and shows what the post asks for, what your resume shows and what is missing.', tested: 'We tested it on real resumes and real job posts. It read about 8 out of 10 skills correctly.' },
  talentlens: { name: 'TalentLens', aim: 'It shows how your resume lines up with the roles of real companies.', tested: 'It scores with the same rules as the ATS Roaster. On real resumes and real job posts, those rules read about 8 out of 10 skills correctly.' },
};

export function ComingSoonPage({ tool }: { tool: HeldTool }) {
  const { name, aim, tested } = COPY[tool];
  return (
    <div className="min-h-screen bg-black text-white">
      <PublicNavbar />
      <main id="main-content" className="mx-auto max-w-[920px] px-4 pb-28 pt-[76px] max-md:pt-6 sm:px-6 md:pt-36">
        <p className="text-[15px] font-semibold text-sky">Coming soon</p>
        <h1 className="mt-3 text-[38px] leading-[1.06] text-white sm:text-[56px]">{name}</h1>
        <p className="mt-5 max-w-[640px] text-[17px] leading-relaxed text-silver">{aim}</p>
        <section className="mt-9 rounded-2xl border border-charcoal bg-near-black p-6 sm:p-8" aria-labelledby="why-held">
          <h2 id="why-held" className="text-[22px] text-white">Why it is not open yet</h2>
          <p className="mt-3 max-w-[640px] text-[16px] leading-relaxed text-silver">
            {tested} That is not good enough, because a wrong result can make a student doubt themselves. It will open when it earns your trust.
          </p>
        </section>
        <h2 className="mt-12 text-[24px] text-white">Open now, and free</h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-3">
          {OPEN_TOOLS.map((t) => (
            <li key={t.to}>
              <Link to={t.to} className="block h-full rounded-2xl border border-charcoal bg-near-black p-5 transition-colors hover:border-sky/50">
                <span className="block text-[17px] font-semibold text-white">{t.name}</span>
                <span className="mt-1.5 block text-[14.5px] leading-relaxed text-silver">{t.note}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
