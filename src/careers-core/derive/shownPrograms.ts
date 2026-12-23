// The campus programs as HireFlow shows them: a figure appears only when the employer's own page states
// it (data/campusOfficialChecks). For every other program just its name, role and skills are kept, with
// the company's careers page, so nobody prepares for a cut-off or salary that was never confirmed.
import { PLATFORM_FRESHER_PROGRAMS } from '../data/fresherPrograms';
import { CAMPUS_OFFICIAL_CHECKS, type CampusOfficialCheck } from '../data/campusOfficialChecks';
import type { FresherProgram } from '../schema/types';

export const officialCheckFor = (programId: string): CampusOfficialCheck | undefined => CAMPUS_OFFICIAL_CHECKS[programId];
export const isOfficiallyConfirmed = (programId: string): boolean => programId in CAMPUS_OFFICIAL_CHECKS;

export function shownProgram(p: FresherProgram): FresherProgram {
  const check = officialCheckFor(p.id);
  const pay = !!check?.states?.pay;
  const rules = check?.states?.rules;
  return {
    ...p,
    skillTopics: p.selectionProcess.flatMap((r) => r.topics),
    testOrPortal: null,
    selectionProcess: [],
    trajectory: [],
    training: { durationMonths: null, bondMonths: null, bondAmountINR: null, notes: null },
    compensation: {
      currency: 'INR',
      fixedMinLPA: pay ? p.compensation.fixedMinLPA : null,
      fixedMaxLPA: pay ? p.compensation.fixedMaxLPA : null,
      variableLPA: null, joiningBonusINR: null, stipendPerMonthINR: null, esopNote: null,
      asOfYear: pay ? p.compensation.asOfYear : null,
    },
    eligibility: {
      ...p.eligibility,
      graduationYears: rules?.graduationYears ?? [],
      minCgpa: rules?.minCgpa ?? null,
      minPercentage: rules?.minPercentage ?? null,
      backlogPolicy: rules?.backlogPolicy ?? null,
      gapYearPolicy: rules?.gapYearPolicy ?? null,
      notes: null,
    },
    seasons: { typicalMonths: [], notes: null },
  };
}

export const SHOWN_PROGRAMS: FresherProgram[] = PLATFORM_FRESHER_PROGRAMS.map(shownProgram);
