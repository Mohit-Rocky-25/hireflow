import type { SkillCard } from '../schema';

export const csharpCard: SkillCard = {
  id: 'csharp',
  why: 'C# with .NET is steady work in enterprise and product companies.',
  proof: 'A program or service you wrote in C# and what it does.',
  notThis: 'C and C++ are different languages.',
  learnFirst: [],
  steps: [
    { learn: 'Syntax, classes and collections', read: { title: 'Microsoft Learn: first web API with ASP.NET Core', url: 'https://learn.microsoft.com/en-us/aspnet/core/tutorials/first-web-api' } },
    { learn: 'LINQ and async' },
    { learn: 'Interfaces and dependency injection' },
    { learn: 'A web API', read: { title: 'Microsoft Learn: first web API with ASP.NET Core', url: 'https://learn.microsoft.com/en-us/aspnet/core/tutorials/first-web-api' } },
  ],
  easy: {
    title: 'Expense splitter',
    make: 'A C# program that splits shared costs among friends with the fewest payments.',
    done: 'Unit tests cover uneven splits and a person who paid nothing.',
  },
  harder: {
    title: 'Report builder with LINQ',
    make: 'Read a large sales file and let a user group, filter and total it from options they choose.',
    done: 'It gives the same totals as the spreadsheet for a sample you publish.',
  },
  certificate: { none: 'None is needed for a fresher.' },
  openSource: {
    name: 'TheAlgorithms/C-Sharp',
    url: 'https://github.com/TheAlgorithms/C-Sharp',
    start: 'Add a test or a clearer comment to one algorithm.',
  },
  line: 'Wrote [program or service] in C# that [what it does] for [who], [result, only if measured]',
  evidence: ['The code with unit tests.', 'A README with a sample run.'],
};
