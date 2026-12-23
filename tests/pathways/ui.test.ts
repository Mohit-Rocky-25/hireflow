// The offer calculator and its rules page: legal wording, honest labels and no arithmetic in the UI.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { checkUiMath } from '../../scripts/pathways/check-ui-math.mjs';

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('Offer calculator pages', () => {
  it('both pages show the footer', () => {
    for (const page of ['OfferEvaluatorPage', 'AboutDataPage']) expect(read(`src/pathways/pages/${page}.tsx`)).toContain('<NonAffiliationFooter');
  });

  it('keeps every sum in the engine, none in the pages', () => {
    const check = checkUiMath();
    expect(check.ok, JSON.stringify(check.violations)).toBe(true);
    expect(check.violations.length).toBe(0);
  });

  it('the footer says it is independent, an estimate, and that nothing is uploaded', () => {
    const footer = read('src/pathways/components/NonAffiliationFooter.tsx');
    expect(footer).toContain('not affiliated with any employer or government body');
    expect(footer).toContain('not financial or legal advice');
    expect(footer).toContain('never uploaded');
  });

  it('states the service bond disclaimer word for word', () => {
    expect(read('src/pathways/pages/OfferEvaluatorPage.tsx')).toContain(
      'Courts in India have treated reasonable service bonds as enforceable. Whether yours is reasonable is a legal question. This tool shows the money at stake, not legal advice.'
    );
  });

  it('shows the not-verified banner while the statutory rules are not verified', () => {
    for (const page of ['OfferEvaluatorPage', 'AboutDataPage']) expect(read(`src/pathways/pages/${page}.tsx`)).toContain('{!STATUTORY_RULES_VERIFIED && <UnverifiedBanner note={STATUTORY_RULES_NOTE} />}');
  });
});
