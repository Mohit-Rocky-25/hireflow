// Guesses the target role title from a job description. Plain text rules, no engine.
export function detectTargetRoleTitle(jobText: string, queryCompanyId?: string | null): string {
  if (queryCompanyId) return `${queryCompanyId} Target Role`;
  const match = jobText.match(
    /(?:^|[\r\n])\s*(?:Job\s*Title|Role\s*Title|Role|Title|Position)\s*:[ \t]*([^\r\n,]+)/i
  );
  if (match && match[1]?.trim()) return match[1].trim();
  const firstLine = jobText.trim().split('\n')[0]?.trim();
  if (firstLine && firstLine.length < 80 && !firstLine.includes(':')) return firstLine;
  return 'Target Role';
}
