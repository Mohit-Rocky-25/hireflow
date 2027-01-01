import React from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../components/common/PublicNavbar';
import { usePageTitle } from '../lib/usePageTitle';

const LINK = 'inline-flex min-h-11 items-center rounded-xl border border-white/25 bg-black px-5 text-[15px] font-semibold !text-white hover:border-white/50';

export function NotFoundPage() {
  usePageTitle('Page not found');
  return (
    <div className="min-h-screen bg-black text-white">
      <PublicNavbar />
      <main id="main-content" className="mx-auto max-w-[920px] px-4 pb-24 pt-32 max-md:pt-10 sm:px-6">
        <h1 className="text-[34px] leading-tight sm:text-[44px]">Page not found</h1>
        <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-silver">This page does not exist, or it has moved. Check the address for a typing mistake.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link to="/" className={LINK}>Go to the home page</Link>
          <Link to="/tools" className={LINK}>See all tools</Link>
        </div>
      </main>
    </div>
  );
}
