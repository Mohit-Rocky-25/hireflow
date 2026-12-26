import type { SkillCard } from '../schema';

export const phpCard: SkillCard = {
  id: 'php',
  why: 'PHP still runs a large share of small business sites and Laravel work in India.',
  proof: 'A site or feature you built in PHP for a real user.',
  learnFirst: ['sql'],
  steps: [
    { learn: 'Language basics and forms', read: { title: 'Laravel installation and first app', url: 'https://laravel.com/php/docs/installation' } },
    { learn: 'Safe database access with prepared statements' },
    { learn: 'Sessions and login' },
    { learn: 'A framework: Laravel', read: { title: 'Laravel installation and first app', url: 'https://laravel.com/php/docs/installation' } },
  ],
  easy: {
    title: 'Tuition fee register',
    make: 'A PHP site for a coaching class: students, fees paid, dues and a printable receipt.',
    done: 'Every query uses prepared statements and wrong logins are limited.',
  },
  harder: {
    title: 'Safe file sharing',
    make: 'Let users upload and share files with expiry, a size limit and a type check that looks at the content.',
    done: 'A renamed script file is refused, and an expired link stops working.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'moodle/moodle',
    url: 'https://github.com/moodle/moodle',
    start: 'Large but welcoming; begin with a documentation or language fix.',
    later: true,
  },
  line: 'Built [site or feature] in PHP for [who], [result, only if measured]',
  evidence: ['The live site or a demo.', 'The code with safe queries.'],
};
