// ============================================================
// HireFlow — Target Job Description Resolver
// Resolves full job description text and metadata from
// company, role title, and campus program query parameters
// ============================================================

import { careers } from '@/careers-core';
import type { FresherProgram } from '@/careers-core';
import { useTalentLensStore } from '@/pages/demo/useTalentLensStore';

let _externalCompaniesSource: any[] | null = null;
export function setResolveTargetJobCompaniesSource(companies: any[]) {
  _externalCompaniesSource = companies;
}

export function buildJobDescriptionFromFresherProgram(
  prog: FresherProgram,
  companyName?: string
): string {
  const cName = companyName || prog.companyId.toUpperCase();
  const locStr =
    prog.locations && prog.locations.length > 0
      ? prog.locations.join(', ')
      : 'India (Multiple Tech Hubs)';

  // Only what the employer's own page states (see careers-core/derive/shownPrograms).
  const pay = prog.compensation.fixedMinLPA
    ? `\nCompensation: ₹${prog.compensation.fixedMinLPA} - ₹${prog.compensation.fixedMaxLPA ?? prog.compensation.fixedMinLPA} LPA`
    : '';

  const competenciesList = Object.entries(prog.competencyProfile || {})
    .map(
      ([skill, lvl]) =>
        `• ${skill.toUpperCase()} (${lvl}): Core competency evaluation in technical rounds and coding assessments`
    )
    .join('\n');

  const degreesStr =
    prog.eligibility.degrees && prog.eligibility.degrees.length > 0
      ? prog.eligibility.degrees.join(', ')
      : 'B.Tech / B.E. / M.Tech';

  const rules = [
    prog.eligibility.minCgpa ? `minimum ${prog.eligibility.minCgpa} CGPA` : '',
    prog.eligibility.backlogPolicy ?? '',
    prog.eligibility.gapYearPolicy ?? '',
  ].filter(Boolean);
  const batch = prog.eligibility.graduationYears.length ? ` (${prog.eligibility.graduationYears.join('-')} Batch)` : '';

  return `Job Title: ${prog.programName} — ${prog.roleTitle}
Company: ${cName}
Location: ${locStr}
Employment Type: Full-time (${prog.campusCategory.toUpperCase()} Campus Engineering Intake)
Experience Level: Fresher / University Graduate${batch}${pay}

About the Role:
${cName} is hiring university graduates for the ${prog.roleTitle} position through the ${prog.programName} program. In this role, you will be part of high-impact engineering teams building resilient, scalable systems, cloud platforms, and developer services. We are looking for talented problem-solvers with strong algorithmic foundations, curiosity, and a drive to build scalable software solutions.

Key Responsibilities:
• Design, implement, test, and maintain robust, high-performance software applications and microservices.
• Apply fundamental data structures, algorithms, and object-oriented principles to solve challenging computational problems.
• Write clean, modular, and maintainable code with comprehensive test coverage and documentation.
• Collaborate with cross-functional engineering teams, product managers, and code reviewers to deliver reliable features.
• Participate in architectural discussions, technical reviews, and production performance tuning.
• Analyze, troubleshoot, and resolve system anomalies, edge-case bottlenecks, and reliability concerns.

Eligibility Criteria & Qualifications:
• Degree: ${degreesStr}.${rules.length ? `\n• Academic rules: ${rules.join('; ')}.` : ''}
• Strong foundational understanding of Computer Science concepts: Data Structures & Algorithms, Object-Oriented Programming (OOP), Operating Systems, Database Management Systems (DBMS), and Computer Networks.
• Proficiency in modern programming languages such as Java, C++, C#, Python, or TypeScript.
• Excellent analytical, debugging, and collaborative problem-solving skills.

Technical Competencies Evaluated:
${competenciesList || '• Data Structures & Algorithms (expert)\n• Object-Oriented Design & Clean Code (strong)\n• System Design & Operating Systems (working)\n• Databases & Query Optimization (strong)'}

Note: HireFlow wrote this text from the skills it records for the program. It is not ${cName}'s own post, so check their careers page before you apply.`;
}

export function resolveTargetJob(
  companyId?: string | null,
  roleTitle?: string | null,
  programId?: string | null
): { text: string; fileName: string | null } {
  if (!companyId && !roleTitle && !programId) {
    return { text: '', fileName: null };
  }

  const cleanRole = (roleTitle || '').trim();
  const cleanComp = (companyId || '').trim();
  const cleanProg = (programId || '').trim();

  // 1. Try finding company from store, registered source, or careers-core
  const sessionComp = useTalentLensStore.getState().getSelectedCompany();
  const talentComp =
    (sessionComp && (sessionComp.id.toLowerCase() === cleanComp.toLowerCase() || sessionComp.name.toLowerCase() === cleanComp.toLowerCase()) ? sessionComp : null) ||
    (_externalCompaniesSource?.find(
      (c) =>
        c.id.toLowerCase() === cleanComp.toLowerCase() ||
        c.name.toLowerCase() === cleanComp.toLowerCase()
    ) || null);

  const careersComp = careers.companies.get(cleanComp);
  const companyName = talentComp?.name || careersComp?.name || cleanComp || 'Technology Company';

  // 2. Try matching FresherProgram from careers.programs
  if (cleanProg) {
    const directProgram = careers.programs.get(cleanProg);
    if (directProgram) {
      return {
        text: buildJobDescriptionFromFresherProgram(directProgram, companyName),
        fileName: `${companyName}_${directProgram.roleTitle.replace(/\s+/g, '_')}_JD.txt`,
      };
    }
  }

  const companyPrograms = careers.programs.forCompany(cleanComp);
  if (companyPrograms.length > 0 && cleanRole) {
    const lowRole = cleanRole.toLowerCase();
    const matchedProg = companyPrograms.find(
      (p) =>
        p.id.toLowerCase() === lowRole ||
        p.roleTitle.toLowerCase() === lowRole ||
        p.programName.toLowerCase() === lowRole ||
        p.aliases?.some((a) => a.toLowerCase() === lowRole) ||
        lowRole.includes(p.roleTitle.toLowerCase()) ||
        p.programName.toLowerCase().includes(lowRole) ||
        p.roleTitle.toLowerCase().includes(lowRole)
    );

    if (matchedProg) {
      return {
        text: buildJobDescriptionFromFresherProgram(matchedProg, companyName),
        fileName: `${companyName}_${matchedProg.roleTitle.replace(/\s+/g, '_')}_JD.txt`,
      };
    }
  }

  // 3. Try matching Experienced Role from talentComp.roles
  if (talentComp && talentComp.roles && talentComp.roles.length > 0 && cleanRole) {
    const lowRole = cleanRole.toLowerCase();
    const baseRole = lowRole.replace(/\s*\(.*?\)\s*/g, '').trim();

    let matchedRole = talentComp.roles.find((r: any) => r.title.toLowerCase() === lowRole);
    if (!matchedRole && baseRole) {
      matchedRole = talentComp.roles.find((r: any) => r.title.toLowerCase() === baseRole);
    }
    if (!matchedRole) {
      matchedRole = talentComp.roles.find(
        (r: any) =>
          r.title.toLowerCase().includes(lowRole) ||
          lowRole.includes(r.title.toLowerCase()) ||
          (baseRole &&
            (r.title.toLowerCase().includes(baseRole) ||
              baseRole.includes(r.title.toLowerCase())))
      );
    }

    if (matchedRole) {
      let roleText = matchedRole.fullText || '';
      if (!roleText || roleText.trim().split(/\s+/).length < 20) {
        roleText = `Job Title: ${matchedRole.title}
Company: ${talentComp.name}
Location: ${matchedRole.location || talentComp.hq}
Employment Type: ${matchedRole.employmentType || 'Full-time'}
Experience Level: ${matchedRole.experienceLevel || matchedRole.level}

About the Role:
${matchedRole.aboutRole || matchedRole.desc || `${talentComp.name} is seeking an accomplished ${matchedRole.title} to drive mission-critical engineering initiatives and scale platform systems.`}

Key Responsibilities:
${(
  matchedRole.responsibilities || [
    'Design, implement, test, and maintain high-throughput production software components.',
    'Collaborate closely with product, infrastructure, and engineering teammates on technical architecture.',
    'Apply advanced algorithmic principles and patterns to optimize latency and fault-tolerance.',
    'Participate in rigorous code reviews, mentoring, and continuous deployment workflows.',
  ]
)
  .map((r: string) => `• ${r}`)
  .join('\n')}

Required Qualifications:
${(
  matchedRole.requiredQualifications || [
    "Bachelor's or Master's degree in Computer Science, Software Engineering, or related technical field.",
    'Demonstrated expertise in core data structures, algorithms, and modular object-oriented architecture.',
    'Proven track record writing maintainable, resilient, clean production code.',
  ]
)
  .map((q: string) => `• ${q}`)
  .join('\n')}

Required Skills & Technologies:
${(
  matchedRole.requiredSkills ||
  matchedRole.toolsAndTech ||
  matchedRole.competencies || ['DSA', 'System Design', 'Java', 'Python']
)
  .map((s: any) => `• ${typeof s === 'string' ? s : s.skill}`)
  .join('\n')}

Hiring Process:
${(
  matchedRole.hiringProcess || [
    '1. Initial recruiter screening and background review',
    '2. Technical coding and data structures assessment',
    '3. Architecture, systems, and deep problem solving round',
    '4. Leadership principles and behavioral interview',
  ]
).join('\n')}`;
      }

      return {
        text: roleText,
        fileName: `${talentComp.name}_${matchedRole.title.replace(/\s+/g, '_')}_JD.txt`,
      };
    }
  }

  // 3b. Try matching Experienced Role from canonical careers.roles
  if (cleanComp && cleanRole) {
    const lowRole = cleanRole.toLowerCase();
    const baseRole = lowRole.replace(/\s*\(.*?\)\s*/g, '').trim();
    const platformRoles = careers.roles.forCompany(cleanComp);
    const matchedPlatformRole = platformRoles.find(
      (r) =>
        r.title.toLowerCase() === lowRole ||
        (baseRole && r.title.toLowerCase() === baseRole) ||
        r.id.toLowerCase() === lowRole ||
        r.title.toLowerCase().includes(lowRole) ||
        lowRole.includes(r.title.toLowerCase())
    );

    if (matchedPlatformRole) {
      const competenciesLines = Object.entries(matchedPlatformRole.competencies || {})
        .map(([k, v]) => `• ${k.toUpperCase()}: Demonstrated competency level ${v}`)
        .join('\n');

      const keywordsLine = (matchedPlatformRole.derivedKeywords || []).slice(0, 15).join(', ');

      const platformJDText = `Job Title: ${matchedPlatformRole.title}
Company: ${companyName}
Location: India / Global Engineering Centers
Employment Type: Full-time
Experience Level: ${matchedPlatformRole.level}

About the Role:
${companyName} is seeking an accomplished ${matchedPlatformRole.title} to drive mission-critical engineering initiatives and scale platform systems. You will collaborate across product and infrastructure disciplines to design robust architectures, optimize system performance, and deliver high-impact software capabilities.

Key Responsibilities:
• Architect, implement, test, and maintain high-throughput production software components.
• Collaborate closely with product, infrastructure, and engineering teammates on technical architecture.
• Apply advanced algorithmic principles and patterns to optimize latency, fault-tolerance, and scale.
• Participate in rigorous code reviews, mentoring, and continuous deployment workflows.
• Ensure adherence to industry benchmarks in software security, reliability, and code quality.

Required Qualifications & Competencies:
• Bachelor's or Master's degree in Computer Science, Software Engineering, or related technical discipline.
• Demonstrated expertise in core data structures, algorithms, and modular object-oriented architecture.
• Proven track record writing maintainable, resilient, clean production code.
${competenciesLines}

Key Technologies & Signals:
${keywordsLine}

Hiring & Screening Process:
1. Initial technical recruiter screening and profile evaluation
2. Deep algorithmic problem solving and data structures assessment
3. Systems architecture and distributed system design evaluation
4. Engineering leadership principles, bar raiser, and culture fit interview`;

      return {
        text: platformJDText,
        fileName: `${companyName}_${matchedPlatformRole.title.replace(/\s+/g, '_')}_JD.txt`,
      };
    }
  }

  // 4. No JD on file for this company/role: return nothing. A synthesized boilerplate JD would be
  //    scored as if the employer wrote it (audit C-01). The UI asks the user to paste the real JD.
  return { text: '', fileName: null };
}
