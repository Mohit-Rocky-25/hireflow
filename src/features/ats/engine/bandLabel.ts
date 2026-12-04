// Shared, dependency-free score band label helper.
/** Human label for a score band. Band values already include "match" for the weakest band. */
export function bandLabel(band?: string | null): string {
  switch (band) {
    case 'Strong':
      return 'Strong match';
    case 'Competitive':
      return 'Competitive match';
    case 'Needs work':
      return 'Needs work';
    case 'Weak match':
      return 'Weak match';
    default:
      return band ? (/match$/i.test(band) ? band : `${band} match`) : '';
  }
}
