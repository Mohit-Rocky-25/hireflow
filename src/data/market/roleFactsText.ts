// Browser-safe helpers for job-posting facts: HireFlow's own wording, built only from facts.
// Used by the sync scripts (to write summaries) and by the app (to show what a posting asks for).

export interface RoleFacts {
  yearsMin?: number;
  yearsMax?: number;
  degree?: 'Bachelor’s degree' | 'Master’s degree' | 'PhD' | 'Bachelor’s or Master’s degree';
  employment?: string;
}

export function yearsLabel(f: RoleFacts): string | null {
  if (f.yearsMin === undefined) return null;
  if (f.yearsMax !== undefined && f.yearsMax !== f.yearsMin) return `${f.yearsMin}–${f.yearsMax} years`;
  return `${f.yearsMin}+ years`;
}

function listJoin(xs: string[]): string {
  if (xs.length <= 1) return xs.join('');
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

/** HireFlow's own one-paragraph description, written only from facts. */
export function writeSummary(r: {
  companyName: string;
  title: string;
  level: string;
  location: string;
  workplaceType: string;
  team?: string;
  department?: string;
  requiredSkills: string[];
  facts: RoleFacts;
}): string {
  const where = r.workplaceType === 'remote' ? 'remote, open to India' : r.workplaceType === 'hybrid' ? `hybrid, ${r.location}` : r.location;
  const unit = (r.team || r.department || '').replace(/\s+/g, ' ').replace(/[,\s]+$/, '').trim();
  const parts: string[] = [];
  parts.push(`${r.title} at ${r.companyName}${unit ? `, ${unit}` : ''} (${where}).`);
  if (r.requiredSkills.length) {
    const top = r.requiredSkills.slice(0, 4);
    const more = r.requiredSkills.length - top.length;
    parts.push(`The posting centres on ${listJoin(top)}${more > 0 ? `, plus ${more} more skill${more > 1 ? 's' : ''}` : ''}.`);
  }
  const y = yearsLabel(r.facts);
  if (y || r.facts.degree) {
    parts.push(`It asks for ${[y ? `${y} of experience` : null, r.facts.degree ? `a ${r.facts.degree.toLowerCase().replace(/’/g, "'")}` : null].filter(Boolean).join(' and ')}.`);
  }
  return parts.join(' ');
}

/** Short, factual "what the posting asks for" lines in HireFlow's words. */
export function factLines(r: { requiredSkills: string[]; preferredSkills?: string[]; facts: RoleFacts }): string[] {
  const out: string[] = [];
  const y = yearsLabel(r.facts);
  if (y) out.push(`${y} of relevant experience`);
  if (r.facts.degree) out.push(r.facts.degree);
  if (r.requiredSkills.length) out.push(`Hands-on with ${listJoin(r.requiredSkills.slice(0, 6))}`);
  if (r.preferredSkills?.length) out.push(`Nice to have: ${listJoin(r.preferredSkills.slice(0, 5))}`);
  return out;
}
