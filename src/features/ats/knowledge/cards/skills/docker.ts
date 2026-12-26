import type { SkillCard } from '../schema';

export const dockerCard: SkillCard = {
  id: 'docker',
  why: 'Docker is how teams run the same thing on every machine, so it appears in nearly every backend post.',
  proof: 'An app you put in a container, and what became easier because of it.',
  notThis: 'Kubernetes runs containers at scale; it is a separate skill.',
  learnFirst: ['linux'],
  steps: [
    { learn: 'Images, containers and volumes', read: { title: 'Docker: Get started', url: 'https://docs.docker.com/get-started/' } },
    { learn: 'Writing a good Dockerfile', read: { title: 'Docker: building best practices', url: 'https://docs.docker.com/build/building/best-practices/' } },
    { learn: 'Several services with Compose', read: { title: 'Docker: Get started', url: 'https://docs.docker.com/get-started/' } },
    { learn: 'Small images and no root user', read: { title: 'Docker: building best practices', url: 'https://docs.docker.com/build/building/best-practices/' } },
  ],
  easy: {
    title: 'One command to run your project',
    make: 'Put a project with its database in Compose so a friend can start it with one command.',
    done: 'It starts on a clean machine and keeps data after a restart.',
  },
  harder: {
    title: 'Shrink and harden an image',
    make: 'Take that image, cut its size with a multi-stage build, and stop running as root.',
    done: 'The README lists size before and after and what you removed.',
  },
  certificate: { none: 'The exam is optional and rarely asked of freshers.' },
  openSource: {
    name: 'docker/awesome-compose',
    url: 'https://github.com/docker/awesome-compose',
    start: 'Run a sample, then fix its README or an old image version.',
  },
  line: 'Containerised [app] with Docker so [who] can run it with one command, image [size] to [size], [only if measured]',
  evidence: ['The Dockerfile and Compose file.', 'A clean-machine run you recorded.'],
};
