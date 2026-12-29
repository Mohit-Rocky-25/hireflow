// "All tools" on phones: the whole app in one list.
import React from 'react';
import { Award, Building2, Calculator, ChartNoAxesColumnIncreasing, FileCheck2, GraduationCap, Hammer, Route as RouteIcon } from 'lucide-react';
import { PLATFORM_DATA_META, formatCount } from '../../../data/meta';
import { TOOLS_HELD } from '../../../config/heldTools';
import { PhoneHead } from '../PhoneHead';
import { Row } from '../ui';

const C = PLATFORM_DATA_META.companyCounts;
const K = PLATFORM_DATA_META.catalogCounts;

export function ToolsScreen() {
  return (
    <main id="main-content" className="hm-screen hm-in">
      <PhoneHead title="All tools" lead="Everything here is free." />
      <div className="hm-list" style={{ marginTop: 8 }}>
        {!TOOLS_HELD && (
          <>
            <Row to="/tools/resume-checker" icon={FileCheck2} title="Check your resume" sub="Against one real job post" />
            <Row to="/demo" icon={Building2} title="See where you fit" sub={`${formatCount(C.totalRoles)} roles at ${C.totalPlatformListings} employers`} />
          </>
        )}
        <Row to="/tools/career-path/freshers" icon={RouteIcon} title="Fresher jobs" sub="Open now, with campus programmes" />
        <Row to="/tools/career-path/companies" icon={Building2} title="Companies hiring" sub="Open jobs, skills asked and careers pages" />
        <Row to="/tools/career-path/roles" icon={ChartNoAxesColumnIncreasing} title="Roles" sub="What each step asks for, and how to switch" />
        <Row to="/tools/cgpa-calculator" icon={GraduationCap} title="CGPA calculator" sub="What you need to average from here" />
        <Row to="/tools/offer-calculator" icon={Calculator} title="Offer calculator" sub="Take-home pay from any CTC" />
        <Row to="/tools/build-briefs" icon={Hammer} title="Projects to build" sub={`${K.buildBriefs} projects that prove a skill`} />
        <Row to="/tools/credential-engine" icon={Award} title="Courses and programs" sub={`${K.opportunities} certifications, contests and fellowships`} />
        {TOOLS_HELD && (
          <>
            <Row to="/tools/resume-checker" icon={FileCheck2} title="ATS Roaster" sub="Coming soon" />
            <Row to="/demo" icon={Building2} title="TalentLens" sub="Coming soon" />
          </>
        )}
      </div>
    </main>
  );
}
