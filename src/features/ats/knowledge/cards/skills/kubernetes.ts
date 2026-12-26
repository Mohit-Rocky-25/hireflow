import type { SkillCard } from '../schema';

export const kubernetesCard: SkillCard = {
  id: 'kubernetes',
  why: 'For most backend freshers Kubernetes is a plus, not the first thing to learn. Platform roles expect it.',
  proof: 'Something you ran on a cluster, even a small local one, and what you did when it failed.',
  notThis: 'Docker builds and runs one container; it does not cover Kubernetes.',
  learnFirst: ['docker', 'linux'],
  steps: [
    { learn: 'Pods, deployments and services', read: { title: 'Kubernetes basics tutorial', url: 'https://kubernetes.io/docs/tutorials/kubernetes-basics/' } },
    { learn: 'Configuration, health checks and limits', read: { title: 'Kubernetes basics tutorial', url: 'https://kubernetes.io/docs/tutorials/kubernetes-basics/' } },
    { learn: 'Rolling updates and going back' },
    { learn: 'Reading events and logs when it breaks' },
  ],
  easy: {
    title: 'Your app on a local cluster',
    make: 'Run your own container on a local cluster with health checks and two copies.',
    done: 'Delete one copy while sending requests, and none of them fail.',
  },
  harder: {
    title: 'A bad release, undone',
    make: 'Ship a version that fails its health check, watch it stop, and go back.',
    done: 'You wrote down each command and what users saw.',
  },
  certificate: { id: 'cert-ckad', name: 'Certified Kubernetes Application Developer (CKAD)', url: 'https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/', when: 'Useful for platform roles once you have run real things; not a first certificate.', roles: 'devops|platform|sre|site reliab|cloud|kubernetes|infrastructure' },
  openSource: {
    name: 'kubernetes/website',
    url: 'https://github.com/kubernetes/website',
    start: 'The docs welcome small fixes and translations.',
  },
  line: 'Ran [app] on Kubernetes with [N] copies, health checks and safe rollbacks for [who]',
  evidence: ['The manifests in a repository.', 'Notes from a failure you caused and fixed.'],
};
