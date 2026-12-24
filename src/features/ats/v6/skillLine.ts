// The line a person could add for one skill, in their field's own terms. Brackets hold what only they can say.
import { ANY_FIELD, FIELD_PROOF } from '../../../config/fieldProof';

export function skillLine(label: string): string {
  const field = FIELD_PROOF.find((f) => [...label.matchAll(f.cue)].length > 0) ?? ANY_FIELD;
  const { scope, check } = field.parts;
  const blank = (hint: string) => `[${field === ANY_FIELD ? hint : `for example ${hint}`}]`;
  return `[What you did] with ${label} ${scope.lead} ${blank(scope.hint)}, ${check.lead} ${blank(check.hint)}`;
}
