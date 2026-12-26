import type { SkillCard } from '../schema';

export const linuxCard: SkillCard = {
  id: 'linux',
  why: 'Servers run Linux, so support, backend and DevOps interviews all touch it.',
  proof: 'What you set up, fixed or automated on a Linux machine.',
  learnFirst: [],
  steps: [
    { learn: 'Files, permissions and processes', read: { title: 'MIT Missing Semester (free)', url: 'https://missing.csail.mit.edu/' } },
    { learn: 'Services, logs and disk space', read: { title: 'MIT Missing Semester (free)', url: 'https://missing.csail.mit.edu/' } },
    { learn: 'Networking commands', read: { title: 'MIT Missing Semester (free)', url: 'https://missing.csail.mit.edu/' } },
    { learn: 'Shell scripts', read: { title: 'MIT Missing Semester (free)', url: 'https://missing.csail.mit.edu/' } },
  ],
  easy: {
    title: 'A server you look after',
    make: 'Set up a small Linux server with a firewall, key-only login and a site that starts again after a reboot.',
    done: 'You reboot it and the site returns by itself.',
  },
  harder: {
    title: 'Break it and fix it',
    make: 'Fill the disk, stop a service, block a port, and write how you found each one.',
    done: 'Each note has the symptom, the commands and the cause.',
  },
  certificate: { id: 'linux-foundation-lfcs', name: 'Linux Foundation Certified System Administrator (LFCS)', url: 'https://training.linuxfoundation.org/certification/linux-foundation-certified-sysadmin-lfcs/', when: 'Only for system or DevOps roles; it is costly for a fresher.', roles: 'devops|system|sre|site reliab|cloud|platform|infrastructure|linux|support' },
  openSource: {
    name: 'tldr-pages/tldr',
    url: 'https://github.com/tldr-pages/tldr',
    start: 'Add or fix one short command page; it is a friendly first contribution.',
  },
  line: 'Set up and looked after [what] on Linux for [who], [result, only if measured]',
  evidence: ['The setup steps or script.', 'A troubleshooting note.'],
};
