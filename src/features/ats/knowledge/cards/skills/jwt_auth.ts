import type { SkillCard } from '../schema';

export const jwtAuthCard: SkillCard = {
  id: 'jwt_auth',
  why: 'Login is the part of a backend that must not be wrong, so interviews dig into it.',
  proof: 'How you built login: tokens, expiry, roles, and what you refuse.',
  notThis: 'Encoding a token does not hide its contents.',
  learnFirst: ['rest_apis'],
  steps: [
    { learn: 'Sessions and tokens compared', read: { title: 'OWASP: JSON Web Token cheat sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html' } },
    { learn: 'Signing, expiry and renewing', read: { title: 'OWASP: JSON Web Token cheat sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html' } },
    { learn: 'Roles and checking the owner', read: { title: 'OWASP: Authorization cheat sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html' } },
    { learn: 'OAuth for sign in with another account', read: { title: 'RFC 6749: OAuth 2.0', url: 'https://datatracker.ietf.org/doc/html/rfc6749' } },
  ],
  easy: {
    title: 'Login with two roles',
    make: 'Add login to an API with a member and an admin role, short-lived tokens and safe password storage.',
    done: 'Tests show a member cannot read another member\'s data.',
  },
  harder: {
    title: 'End every session',
    make: 'Let a person sign out of all devices at once.',
    done: 'An old token stops working, and a test proves it.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'keycloak/keycloak',
    url: 'https://github.com/keycloak/keycloak',
    start: 'Run it and connect one app; report unclear docs.',
    later: true,
  },
  line: 'Built login for [app] with JWT, [N] roles and [renewal, sign-out], tested against [misuse]',
  evidence: ['Tests for refused requests.', 'A short note on where tokens are kept and why.'],
};
