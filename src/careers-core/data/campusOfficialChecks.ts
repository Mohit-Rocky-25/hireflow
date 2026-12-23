// What each employer's own page said about its campus program when HireFlow read it. A program with no
// entry here has not been confirmed against an official notice, and its card says so.

export interface CampusOfficialCheck {
  url: string;
  /** Day the page was read. */
  checkedOn: string;
  /** What the page itself states, in HireFlow's words. */
  confirms: string;
  /** What a student would look for that the page does not state. */
  notStated?: string;
  /** The last intake on the page has closed, or covers earlier batches. */
  closed?: string;
  /** The figures the page states. Anything not listed here is not shown anywhere. */
  states?: {
    pay?: boolean;
    rules?: { graduationYears?: number[]; minCgpa?: number; minPercentage?: number; backlogPolicy?: string; gapYearPolicy?: string };
  };
}

const TCS = {
  url: 'https://www.tcs.com/careers/india/tcs-all-india-nqt-hiring',
  checkedOn: '2026-12-22',
  closed: 'The latest intake on the page is for the 2024, 2025 and 2026 batches; registration closed on 20 March 2026. No 2027 intake is listed.',
  states: {
    pay: true,
    rules: { graduationYears: [2024, 2025, 2026], minCgpa: 6, minPercentage: 60, backlogPolicy: 'Zero pending backlogs', gapYearPolicy: 'Academic gap of 24 months or less' },
  },
};
const TCS_RULES = '60% or equivalent CGPA throughout, no pending backlogs, academic gap of 24 months or less';

const COGNIZANT: CampusOfficialCheck = {
  url: 'https://careers.cognizant.com/india-en/pathways-and-programs/genc-program-revamp/',
  checkedOn: '2026-12-22',
  confirms: 'GenC is the hiring program for new graduates; drives are set by degree and batch; steps are screening, assessments and interviews',
  notStated: 'pay, cut-offs or backlog rules',
};

export const CAMPUS_OFFICIAL_CHECKS: Readonly<Record<string, CampusOfficialCheck>> = {
  'tcs-ninja': { ...TCS, confirms: `${TCS_RULES}; Ninja pay from ₹3.4 LPA (undergraduate) and ₹3.6 LPA (postgraduate)` },
  'tcs-digital': { ...TCS, confirms: `${TCS_RULES}; Digital pay of ₹7.09 to ₹7.30 LPA (undergraduate) and ₹7.39 to ₹7.60 LPA (postgraduate) for new graduates` },
  'tcs-prime': { ...TCS, confirms: `${TCS_RULES}; Prime pay of ₹9.09 to ₹9.30 LPA (undergraduate) and ₹11.59 to ₹11.80 LPA (postgraduate) for new graduates` },
  'infosys-sp': {
    url: 'https://www.infosys.com/careers/hackwithinfy/2026/hwi-terms-conditions.pdf',
    checkedOn: '2026-12-22',
    confirms: 'for engineering, MCA and integrated MSc students graduating in 2027; two three-hour coding rounds, then a four-day finale for the top 100',
    notStated: 'pay or the role offered',
    states: { rules: { graduationYears: [2027] } },
  },
  'cognizant-genc': COGNIZANT,
  'cognizant-genc-elevate': COGNIZANT,
  'capgemini-analyst': {
    url: 'https://www.capgemini.com/in-en/careers/career-paths/students-and-graduates/technical-graduates/',
    checkedOn: '2026-12-22',
    confirms: 'Exceller is the program for technical graduates; students apply through their college placement team',
    notStated: 'pay, cut-offs, backlog rules or rounds',
  },
  'hcltech-get': {
    url: 'https://freshers.hcltech.com/',
    checkedOn: '2026-12-22',
    confirms: 'Graduate Engineer Trainee is one of its campus roles; students register on this site',
    notStated: 'pay, cut-offs, backlog rules or rounds',
  },
};
