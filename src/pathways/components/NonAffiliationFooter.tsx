// Footer of the offer calculator and its rules page.
import React from 'react';
import { Link } from 'react-router-dom';

export const NonAffiliationFooter: React.FC = () => (
  <footer className="w-full mt-16 border-t border-charcoal/80 bg-black/60 py-8 px-4 text-center">
    <div className="max-w-2xl mx-auto space-y-4">
      <nav aria-label="Calculators" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-silver">
        <Link to="/tools/offer-calculator" className="hover:text-white transition-colors">Offer calculator</Link>
        <Link to="/tools/offer-calculator/rules" className="hover:text-white transition-colors">Rules used</Link>
        <Link to="/tools/cgpa-calculator" className="hover:text-white transition-colors">CGPA calculator</Link>
      </nav>
      <p className="text-[13px] text-silver leading-relaxed">
        An independent student tool, not affiliated with any employer or government body. Results are estimates from the numbers you enter, not financial or legal advice. What you type stays in your browser and is never uploaded.
      </p>
    </div>
  </footer>
);
