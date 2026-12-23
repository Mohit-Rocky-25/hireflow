// ============================================================
// HireFlow — Campus & Fresher Program Loader and Harmonizer (Stage 2)
// Adds each company's campus program to its roles. Pay, cut-offs and rounds appear only when the
// company's own page states them (careers-core/derive/shownPrograms).
// Zero client-side network egress: consumes typed in-memory static datasets
// ============================================================

import { SHOWN_PROGRAMS, officialCheckFor } from '../../careers-core/derive/shownPrograms';
import { resolveCompanyId } from '../../careers-core/registry/aliasRegistry';
import type { FresherProgram } from '../../careers-core/schema/types';
import type { Company, Role } from '../../pages/demo/talentLensEngine';

/**
 * Converts a FresherProgram record into TalentLens Role format
 */
export function convertFresherProgramToRole(prog: FresherProgram, companyName: string): Role {
  const check = officialCheckFor(prog.id);
  const { fixedMinLPA: low, fixedMaxLPA: high } = prog.compensation;
  // Always a value: with none, other code would fall back to the company's average pay.
  const pay = low ? `₹${low}${high && high !== low ? ` - ₹${high}` : ''} LPA` : 'Not confirmed';
  // The engine scores this text, so it says nothing that reads as a skill ("hiring" is one).
  const desc = check
    ? `A fresher role at ${companyName}, described on its own page.`
    : `A fresher role at ${companyName}. HireFlow has not confirmed its pay, cut-offs or rounds, so check ${companyName}'s own page.`;
  const { minCgpa, backlogPolicy, gapYearPolicy, graduationYears } = prog.eligibility;
  const requiredQualifications = [
    minCgpa ? `Minimum ${minCgpa} CGPA or equivalent` : '',
    backlogPolicy ?? '',
    gapYearPolicy ?? '',
    graduationYears.length ? `Graduating in ${graduationYears.join(', ')}` : '',
  ].filter(Boolean);

  const competencies = Object.keys(prog.competencyProfile || {});

  return {
    title: `${prog.roleTitle} (${prog.programName})`,
    level: 'Fresher / Campus',
    desc,
    location: 'India',
    employmentType: 'Full-time (Campus Intake)',
    experienceLevel: 'Fresher',
    compensation: pay,
    aboutRole: desc,
    responsibilities: prog.skillTopics ?? [],
    requiredQualifications,
    requiredSkills: competencies.map((s) => s.toUpperCase()),
    toolsAndTech: competencies,
    competencies,
    reqLevel: prog.competencyProfile as any,
    source: `${companyName} careers page`,
    sourceUrl: check?.url ?? prog.provenance.sources[0]?.url ?? null,
    lastVerified: check?.checkedOn,
    confidence: check ? 'high' : 'low',
    status: check ? 'verified' : 'unverified',
    isCampusProgram: true,
    dataStatus: 'campus_program',
    programId: prog.id,
  };
}

/**
 * Returns the campus roles for a company
 */
export function getCampusRolesForCompany(companyId: string, companyName: string): Role[] {
  const canonicalId = resolveCompanyId(companyId);
  const matchingPrograms = SHOWN_PROGRAMS.filter((p) => p.companyId === canonicalId);
  return matchingPrograms.map((p) => convertFresherProgramToRole(p, companyName));
}

/**
 * Enriches an existing company with its campus programs
 */
export function enrichCompanyWithCampusPrograms(company: Company): Company {
  const canonicalId = resolveCompanyId(company.id);
  const matchingPrograms = SHOWN_PROGRAMS.filter((p) => p.companyId === canonicalId);

  if (!matchingPrograms || matchingPrograms.length === 0) {
    return company;
  }

  const campusRoles = matchingPrograms.map((p) => convertFresherProgramToRole(p, company.name));

  // Keep existing roles, avoiding duplicate titles
  const existingRoles = (company.roles || []).filter(
    (r) => !campusRoles.some((cr) => cr.title.toLowerCase() === r.title.toLowerCase())
  );

  // Trust is per role: each campus role links its own source. The company keeps its status.
  return {
    ...company,
    campusProgramsCount: matchingPrograms.length,
    isCampusFeedActive: true,
    roles: [...existingRoles, ...campusRoles],
  };
}

/**
 * Summary stats for campus program binding
 */
export function getCampusProgramSummaryStats() {
  const uniqueCompanyIds = new Set(SHOWN_PROGRAMS.map((p) => p.companyId));
  return {
    totalPrograms: SHOWN_PROGRAMS.length,
    totalCompanies: uniqueCompanyIds.size,
  };
}
