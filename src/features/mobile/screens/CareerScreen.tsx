// The Career tab: one clear first step, then the other ways to look ahead.
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, ArrowRight, Award, Calculator, ChartNoAxesColumnIncreasing, Columns3, GraduationCap, Hammer, Milestone, Target, TrendingUp } from 'lucide-react';
import { PLATFORM_DATA_META } from '../../../data/meta';
import { PATHWAYS_MANIFEST } from '../../../pathways/facts/manifest.generated';
import { Row } from '../ui';

/** The logo's crossbar as a road: volt is where you are, sky is where you are going. */
function RoadArt() {
  return (
    <svg viewBox="0 0 320 120" className="hm-road" aria-hidden="true">
      <defs>
        <linearGradient id="hm-road-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#faff69" />
          <stop offset="1" stopColor="#7cc8ff" />
        </linearGradient>
      </defs>
      <path className="hm-road__line" pathLength={1} d="M26 96 C 96 96, 92 58, 152 58 S 226 24, 294 24" fill="none" stroke="url(#hm-road-line)" strokeWidth="8" strokeLinecap="round" />
      <circle cx="26" cy="96" r="11" fill="#191915" stroke="#faff69" strokeWidth="5" />
      <circle cx="152" cy="58" r="6" fill="#f4f4ee" />
      <circle cx="294" cy="24" r="11" fill="#191915" stroke="#7cc8ff" strokeWidth="5" />
    </svg>
  );
}

export function CareerScreen({ position }: { position: { tier: string; next: string; ready: number } | null }) {
  return (
    <main id="main-content" className="hm-screen hm-in">
      <div style={{ paddingTop: 8 }}>
        <h1 className="hm-h1">From campus to the company you want</h1>
        <p className="hm-lead">Real eligibility rules, pay in INR, and the steps in between.</p>
      </div>

      <Link to="/tools/career-path/dream-job-roadmap" className="hm-card hm-feature">
        <RoadArt />
        <span className="hm-feature__text">
          <span className="hm-h2" style={{ fontFamily: 'var(--font-display)', fontWeight: 600 }}>Build my roadmap</span>
          <span className="hm-row__sub">Pick a dream company. See how to get in, what it pays and how long it takes.</span>
        </span>
        <span className="hm-feature__go" aria-hidden="true"><ArrowRight strokeWidth={2} /></span>
      </Link>

      <section className="hm-section" aria-labelledby="career-ahead">
        <h2 id="career-ahead" style={{ marginBottom: 12 }}>See where a career goes</h2>
        <div className="hm-list">
          {position ? (
            <Row to="/tools/career-path/my-trajectory" icon={Target} title={`You are at ${position.tier}`} sub={`${position.ready}% ready for ${position.next} (estimate from your resume)`} />
          ) : (
            <Row to="/tools/career-path/my-trajectory" icon={Target} title="My trajectory" sub="Your next step, from your latest scan" />
          )}
          <Row to="/tools/career-path/company-levels" icon={ChartNoAxesColumnIncreasing} title="Levels and pay" sub="What each level earns, company by company" />
          <Row to="/tools/career-path/role-ladders" icon={TrendingUp} title="Role ladders" sub="Fresher to senior in each kind of role" />
          <Row to="/tools/career-path/company-ladders" icon={Columns3} title="Compare companies" sub="Level names and pay side by side" />
          <Row to="/tools/career-path/switch-paths" icon={ArrowLeftRight} title="Switch roles" sub="What carries over and what to add" />
        </div>
      </section>

      <section className="hm-section" aria-labelledby="career-ready">
        <h2 id="career-ready" style={{ marginBottom: 12 }}>Get ready</h2>
        <div className="hm-list">
          <Row to="/tools/pathways" icon={GraduationCap} title="Campus programs" sub={`${PATHWAYS_MANIFEST.totalPrograms} hiring programs and their rules`} />
          <Row to="/tools/build-briefs" icon={Hammer} title="Projects to build" sub={`${PLATFORM_DATA_META.catalogCounts.buildBriefs} projects that prove a skill`} />
          <Row to="/tools/credential-engine" icon={Award} title="Courses and programs" sub={`${PLATFORM_DATA_META.catalogCounts.opportunities} certifications, contests and fellowships`} />
          <Row to="/tools/pathways/plan" icon={Milestone} title="Action plan" sub="Week by week for one campus program" />
          <Row to="/tools/pathways/offers" icon={Calculator} title="Offer calculator" sub="Take-home pay from any CTC" />
        </div>
      </section>
    </main>
  );
}
