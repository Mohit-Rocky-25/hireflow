// TalentLens plans, once per kind of action; shared by the screen and every download.
// ------------------------------------------------------------
// One plan per kind of action (owner request, 24 Dec 2026). "Deepen Java Evidence", "Deepen AWS Evidence" and
// "Deepen Kubernetes Evidence" say the same thing three times, so they become one plan that names all three.
// Line templates never ask for a number the person did not measure.
// ------------------------------------------------------------
const DEEPEN = /^Deepen (.+?) Evidence: Skills List -> Active Project Bullets$/i;
const NUMBER_BLANKS = /,?\s*(?:achieving|improving)\s+\[fill-in:[^\]]*\](?:\s+by\s+\[fill-in:[^\]]*\])?(?:\s+across\s+\[fill-in:[^\]]*\]\s*(?:requests\/users|users|requests)?)?/gi;
const andList = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');
const titleCase = (t: string) => (t === t.toUpperCase() && t.length > 3 ? t.charAt(0) + t.slice(1).toLowerCase() : t);
export interface PlanLike {
  title: string;
  detail?: string;
  suggestedAction?: string;
  hypotheticalScoreGain?: string;
  bulletTemplate?: string;
  resources?: string[];
}
export function tidyPlans<T extends PlanLike>(plans: readonly T[]): T[] {
  const deepen = plans.filter((x) => DEEPEN.test(x.title));
  const out: T[] = [];
  let merged = false;
  for (const x of plans) {
    const clean = { ...x, bulletTemplate: x.bulletTemplate ? x.bulletTemplate.replace(NUMBER_BLANKS, '; checked by [how you tested it]').replace(/;\s*checked by \[how you tested it\]\.?\s*$/, '; checked by [how you tested it].') : x.bulletTemplate };
    if (!DEEPEN.test(x.title) || deepen.length < 2) {
      out.push(clean);
      continue;
    }
    if (merged) continue;
    merged = true;
    const skills = deepen.map((d) => titleCase(DEEPEN.exec(d.title)![1]));
    out.push({
      ...clean,
      title: `Show ${andList(skills)} in project bullets`,
      detail: `Your resume lists ${andList(skills)}, but no work or project line shows them in use. For each one you have used, add a line that says what you built with it, how you checked it, and what came of it.`,
      suggestedAction: 'Rewrite one project or work line per skill. Name the tool and what you did with it; leave out any number you did not measure.',
      hypotheticalScoreGain: deepen[0].hypotheticalScoreGain && !/not scored/i.test(deepen[0].hypotheticalScoreGain) ? `${deepen[0].hypotheticalScoreGain}, for the first skill; each counts on its own` : deepen[0].hypotheticalScoreGain,
      bulletTemplate: `[What you built] with ${skills[0]}, for [who used it]; checked by [how you tested it].`,
      resources: [...new Set(deepen.flatMap((d) => d.resources ?? []))],
    });
  }
  return out;
}

