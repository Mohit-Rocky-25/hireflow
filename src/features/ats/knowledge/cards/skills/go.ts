import type { SkillCard } from '../schema';

export const goCard: SkillCard = {
  id: 'go',
  why: 'Go is asked for in payments, infrastructure and platform teams that need small, fast services.',
  proof: 'A service or tool you wrote in Go and what it handles.',
  learnFirst: [],
  steps: [
    { learn: 'Syntax, slices, maps and structs', read: { title: 'A Tour of Go', url: 'https://go.dev/tour/' } },
    { learn: 'Interfaces and errors', read: { title: 'A Tour of Go', url: 'https://go.dev/tour/' } },
    { learn: 'Goroutines, channels and context' },
    { learn: 'HTTP services and tests' },
  ],
  easy: {
    title: 'Link checker',
    make: 'A Go tool that checks every link on a site in parallel, with a limit on how many run at once.',
    done: 'It stops cleanly when you cancel it and reports broken links with the page they are on.',
  },
  harder: {
    title: 'Rate limiter service',
    make: 'A Go service that allows a fixed number of calls per user, shared by several copies through Redis.',
    done: 'Two copies running together still allow only the set number, and a test proves it.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'TheAlgorithms/Go',
    url: 'https://github.com/TheAlgorithms/Go',
    start: 'Add a test or improve one explanation.',
  },
  line: 'Built [service or tool] in Go that [what it does], handling [load, only if measured]',
  evidence: ['The code with tests and a benchmark.', 'A README that explains your use of goroutines.'],
};
