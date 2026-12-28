// Home page employer marquee: two rows gliding in opposite directions, paused on hover or focus,
// still (as a wrapped grid) for visitors who prefer reduced motion. Each row is drawn twice so it
// loops seamlessly; the copy is hidden from screen readers and the keyboard.
import React, { Suspense } from 'react';
import { TOOLS_HELD } from '../../config/heldTools';
import { Link } from 'react-router-dom';
import type { LandingCompany } from '../../data/landingCompanies';
import './marquee.css';

// The logo drawings are ~67 KB (gzip), so they load after the first screen.
const CompanyLogo = React.lazy(() => import('../../components/common/CompanyLogo').then((m) => ({ default: m.CompanyLogo })));

/** One employer: a link to its roles, or plain while TalentLens is held back. */
function Item({ id, copy, children }: { id: string; copy: boolean; children: React.ReactNode }) {
  if (TOOLS_HELD) return <span className="hf-marquee__item">{children}</span>;
  return <Link to={`/demo/company/${id}`} className="hf-marquee__item" tabIndex={copy ? -1 : undefined}>{children}</Link>;
}

function Row({ companies, reverse, duration }: { companies: readonly LandingCompany[]; reverse?: boolean; duration: number }) {
  const set = (copy: boolean) => (
    <div className="hf-marquee__set" aria-hidden={copy || undefined}>
      {companies.map((c) => (
        <Item key={c.id} id={c.id} copy={copy}>
          <span className="hf-marquee__logo">
            <Suspense fallback={<span aria-hidden className="w-7 h-7 rounded-md bg-hover-gray" />}>
              <CompanyLogo company={c} size="sm" showBorder={false} interactive={false} />
            </Suspense>
          </span>
          <span>{c.name}</span>
        </Item>
      ))}
    </div>
  );
  return (
    <div className={`hf-marquee${reverse ? ' hf-marquee--reverse' : ''}`} style={{ ['--hf-marquee-duration' as string]: `${duration}s` }}>
      <div className="hf-marquee__track">
        {set(false)}
        {set(true)}
      </div>
    </div>
  );
}

export function LogoMarquee({ companies }: { companies: readonly LandingCompany[] }) {
  const half = Math.ceil(companies.length / 2);
  return (
    <nav aria-label="Company profiles" className="space-y-3">
      <Row companies={companies.slice(0, half)} duration={58} />
      <Row companies={companies.slice(half)} reverse duration={66} />
    </nav>
  );
}
