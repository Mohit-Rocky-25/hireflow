import type { SkillCard } from '../schema';

export const restApisCard: SkillCard = {
  id: 'rest_apis',
  why: 'Backend work is mostly APIs, so posts ask for REST even when the framework is named separately.',
  proof: 'Endpoints you designed or built, with who calls them and how errors come back.',
  learnFirst: [],
  steps: [
    { learn: 'HTTP methods, status codes and headers', read: { title: 'RFC 9112: HTTP/1.1', url: 'https://datatracker.ietf.org/doc/html/rfc9112' } },
    { learn: 'Naming resources, paging and filtering', read: { title: 'OpenAPI: Getting started', url: 'https://learn.openapis.org/' } },
    { learn: 'Validation, errors and versioning' },
    { learn: 'Describing the API', read: { title: 'OpenAPI: Getting started', url: 'https://learn.openapis.org/' } },
  ],
  easy: {
    title: 'Bus timings API',
    make: 'Serve routes, stops and next buses for one town, with paging, filters and clear errors.',
    done: 'A stranger can use it from the README and the description file alone.',
  },
  harder: {
    title: 'Change an API without breaking it',
    make: 'Add a new version of one endpoint while old callers keep working, and say when the old one ends.',
    done: 'Tests run old and new callers against the same server.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'public-apis/public-apis',
    url: 'https://github.com/public-apis/public-apis',
    start: 'Add or fix one entry; the guide explains the format.',
  },
  line: 'Designed and built [N] REST endpoints for [what], used by [who], [result, only if measured]',
  evidence: ['The API description and sample requests.', 'Tests for the error cases.'],
};
