// The one version name people see, on every page, report and download. Internal model numbers stay in saved
// data and code only: they tell two scans made with different rules apart, and mean nothing to a reader.
export const HIREFLOW_VERSION = 'hireflow@2027';

/** Results made before the current rules keep their old score, so they do not carry the current name. */
export const OLDER_RULES = 'older HireFlow rules';

export const versionLabel = (currentRules: boolean): string => (currentRules ? HIREFLOW_VERSION : OLDER_RULES);
