import type { SkillCard } from '../schema';

export const awsCard: SkillCard = {
  id: 'aws',
  why: 'Posts name AWS because that is where the product runs; freshers are expected to know a few core services well.',
  proof: 'What you ran on AWS, with the service names.',
  notThis: 'Azure and Google Cloud are other clouds; say which one you used.',
  learnFirst: ['linux'],
  steps: [
    { learn: 'Accounts, users and least access', read: { title: 'AWS: IAM best practices', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html' } },
    { learn: 'Compute, storage and networking basics', read: { title: 'AWS Skill Builder (free courses)', url: 'https://skillbuilder.aws/' } },
    { learn: 'Files in S3', read: { title: 'AWS: What is Amazon S3', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html' } },
    { learn: 'Cost alarms and cleaning up', read: { title: 'AWS Skill Builder (free courses)', url: 'https://skillbuilder.aws/' } },
  ],
  easy: {
    title: 'Host your project with a budget alarm',
    make: 'Put one project on AWS with files in S3, a user that can do only what it needs, and a cost alarm.',
    done: 'The alarm works, no key is in the code, and you can delete everything with one list.',
  },
  harder: {
    title: 'Resize images on upload',
    make: 'A function that runs when a file lands in S3 and writes a small copy.',
    done: 'A wrong file type is refused, and a repeat upload does no harm.',
  },
  certificate: { id: 'opp-aws-ccp', name: 'AWS Certified Cloud Practitioner', url: 'https://aws.amazon.com/certification/certified-cloud-practitioner/', when: 'Good first certificate if posts you want name AWS. Take the associate one only after you have built something.' },
  openSource: {
    name: 'aws-samples/serverless-patterns',
    url: 'https://github.com/aws-samples/serverless-patterns',
    start: 'Run one pattern, then improve its instructions.',
  },
  line: 'Ran [what] on AWS using [services] for [who], [cost or result, only if measured]',
  evidence: ['An architecture sketch with service names.', 'The setup steps or template in a repository.'],
};
