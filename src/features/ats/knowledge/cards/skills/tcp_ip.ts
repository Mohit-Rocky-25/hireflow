import type { SkillCard } from '../schema';

export const tcpIpCard: SkillCard = {
  id: 'tcp_ip',
  why: 'What happens when you open a site is still the most asked networking question.',
  proof: 'Something you built or traced over the network.',
  notThis: 'Cisco setup work is a separate, deeper skill.',
  learnFirst: [],
  steps: [
    { learn: 'Layers, addresses and routing', read: { title: 'Computer Networking: online lectures', url: 'https://gaia.cs.umass.edu/kurose_ross/online_lectures.htm' } },
    { learn: 'TCP, UDP, DNS and HTTP', read: { title: 'Computer Networking: online lectures', url: 'https://gaia.cs.umass.edu/kurose_ross/online_lectures.htm' } },
    { learn: 'TLS and what a browser checks', read: { title: 'MDN: Transport Layer Security', url: 'https://developer.mozilla.org/en-US/docs/Web/Security/Transport_Layer_Security' } },
    { learn: 'Writing to a socket', read: { title: 'Beej\'s Guides (free)', url: 'https://beej.us/guide/' } },
  ],
  easy: {
    title: 'Trace one page load',
    make: 'Follow one page from name lookup to the last byte with a packet tool, and explain each step.',
    done: 'Someone from another branch can follow your write-up.',
  },
  harder: {
    title: 'Chat over raw sockets',
    make: 'A server and two clients with your own simple message rules.',
    done: 'It handles a client that vanishes and a message that arrives in pieces.',
  },
  certificate: { id: 'cert-ccna', name: 'Cisco Certified Network Associate (CCNA 200-301)', url: 'https://www.cisco.com/site/us/en/learn/training-certifications/exams/ccna.html', when: 'Only for networking roles; developers do not need it.', roles: 'network|system|support|infrastructure|soc' },
  openSource: {
    name: 'wireshark/wireshark',
    url: 'https://github.com/wireshark/wireshark',
    start: 'Large and in C. Documentation or a sample is a realistic start.',
    later: true,
  },
  line: 'Built [what] over TCP sockets or traced [problem] with [tool], finding [cause]',
  evidence: ['The trace with your notes.', 'The socket program with its message rules.'],
};
