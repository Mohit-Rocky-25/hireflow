// Legal page settings. The owner fills in the contact email before public launch.
export const LEGAL = {
  /** Email for privacy, deletion and grievance requests. null until the owner provides one. */
  contactEmail: null as string | null,
  /** Date the current privacy policy and terms took effect (YYYY-MM-DD). */
  effectiveDate: '2026-12-11',
  operator: 'HireFlow',
  country: 'India',
} as const;
