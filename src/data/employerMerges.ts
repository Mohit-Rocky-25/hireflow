/**
 * Employers that appear more than once in the source data under different
 * names (a global name and an India-entity name, or a short and a legal name).
 * deduplicateCompanies() folds each alias into one employer so the catalogue,
 * its counts and the TalentLens list all show every employer once.
 *
 * Keys and values are names lower-cased with everything except a-z and 0-9
 * removed. The value is the name of the record that stays as the employer.
 * Only add a pair after checking both names are the same employer: e.g.
 * Tech Mahindra and Mahindra are different companies and are not listed.
 */
export const EMPLOYER_NAME_MERGES: Readonly<Record<string, string>> = {
  microsoftindia: 'microsoft',
  amazonindia: 'amazon',
  jpmorganchase: 'jpmorgan',
  oracleindia: 'oracle',
  samsungrdindia: 'samsungrd',
  goldmansachsindia: 'goldmansachs',
  boschglobalsoftwaretechnologiesprivatelimited: 'boschglobalsoftwaretechnologies',
  ibmindia: 'ibm',
  ltechnologyserviceslimited: 'lttech',
  lttechnologyserviceslimited: 'lttech',
  persistentsystemslimited: 'persistent',
  deloitteusi: 'deloitte',
  pwcindiaac: 'pwc',
  eygds: 'ey',
  kpmggs: 'kpmg',
  tataconsultancyservices: 'tcs',
};

/** Normalised name key used for merging (same rule as the keys above). */
export function employerKey(name: string): string {
  const clean = (name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return EMPLOYER_NAME_MERGES[clean] ?? clean;
}
