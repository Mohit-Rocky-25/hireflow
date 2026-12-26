import type { SkillCard } from '../schema';

export const grpcCard: SkillCard = {
  id: 'grpc',
  why: 'gRPC is used between services that call each other very often, mostly in larger systems.',
  proof: 'A service contract you defined and the two services that use it.',
  learnFirst: ['rest_apis'],
  steps: [
    { learn: 'Contracts in protobuf', read: { title: 'gRPC: Introduction', url: 'https://grpc.io/docs/what-is-grpc/introduction/' } },
    { learn: 'Calls, timeouts and errors', read: { title: 'gRPC: Introduction', url: 'https://grpc.io/docs/what-is-grpc/introduction/' } },
    { learn: 'Streaming' },
    { learn: 'Changing a contract safely' },
  ],
  easy: {
    title: 'Two services, one contract',
    make: 'A price service and an order service that talk over gRPC with a time limit on each call.',
    done: 'When the price service is slow, the order service answers with a clear error, not a hang.',
  },
  harder: {
    title: 'Old caller, new server',
    make: 'Add fields to the contract and show an old caller still works.',
    done: 'A test runs the old caller against the new server.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'grpc/grpc-go',
    url: 'https://github.com/grpc/grpc-go',
    start: 'Read an example, then improve its explanation.',
    later: true,
  },
  line: 'Defined and built gRPC calls between [service] and [service], with time limits and tests',
  evidence: ['The contract file and both services.', 'A test for a slow service.'],
};
