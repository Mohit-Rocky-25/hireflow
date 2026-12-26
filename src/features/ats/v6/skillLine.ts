// The line a person could add for one skill, in their field's own terms. Brackets hold what only they can say.
import { ANY_FIELD, ANY_SOFTWARE } from '../../../config/fieldProof';
import { fieldOfLine } from './fieldOfLine';

export function skillLine(label: string, software = false): string {
  const field = fieldOfLine(label, { software });
  const { scope, check } = field.parts;
  const blank = (hint: string) => `[${field === ANY_FIELD || field === ANY_SOFTWARE ? hint : `for example ${hint}`}]`;
  return `[What you did] with ${label} ${scope.lead} ${blank(scope.hint)}, ${check.lead} ${blank(check.hint)}`;
}
