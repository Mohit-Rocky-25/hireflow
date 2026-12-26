import type { SkillCard } from '../schema';

export const aspnetCoreCard: SkillCard = {
  id: 'aspnet_core',
  why: 'ASP.NET Core is what .NET backend posts expect you to build APIs with.',
  proof: 'An API you built with ASP.NET Core, with its database and login.',
  learnFirst: ['csharp', 'sql'],
  steps: [
    { learn: 'A first web API', read: { title: 'Microsoft Learn: first web API with ASP.NET Core', url: 'https://learn.microsoft.com/en-us/aspnet/core/tutorials/first-web-api' } },
    { learn: 'Entity Framework Core and migrations', read: { title: 'Microsoft Learn: first web API with ASP.NET Core', url: 'https://learn.microsoft.com/en-us/aspnet/core/tutorials/first-web-api' } },
    { learn: 'Authentication and roles' },
    { learn: 'Integration tests' },
  ],
  easy: {
    title: 'Visitor pass API',
    make: 'An ASP.NET Core API for a hostel gate: create a pass, approve it, mark entry and exit.',
    done: 'Only a warden can approve, and an expired pass is refused.',
  },
  harder: {
    title: 'Audit trail',
    make: 'Record who changed what in the API, without each controller having to remember it.',
    done: 'Every change shows the person, the old value and the new one.',
  },
  certificate: { none: 'None is needed for a fresher.' },
  openSource: {
    name: 'dotnet/eShop',
    url: 'https://github.com/dotnet/eShop',
    start: 'Run it and follow one order through the code; report anything unclear.',
  },
  line: 'Built an ASP.NET Core API for [what] with [EF Core, roles, tests], used by [who]',
  evidence: ['The API with sample requests.', 'Tests for a refused role.'],
};
