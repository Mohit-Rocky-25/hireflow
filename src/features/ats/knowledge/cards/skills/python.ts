import type { SkillCard } from '../schema';

export const pythonCard: SkillCard = {
  id: 'python',
  why: 'Python is asked for in backend, data and automation roles, so it opens the widest set of posts for a fresher.',
  proof: 'A script, service or model you wrote in Python, and what it saved or produced.',
  learnFirst: [],
  steps: [
    { learn: 'Language basics, functions and modules', read: { title: 'Official Python tutorial', url: 'https://docs.python.org/3/tutorial/' } },
    { learn: 'Files, JSON, CSV and errors' },
    { learn: 'Virtual environments and packages' },
    { learn: 'Tests with pytest', read: { title: 'pytest: Get started', url: 'https://docs.pytest.org/en/stable/getting-started.html' } },
  ],
  easy: {
    title: 'Attendance shortage finder',
    make: 'A Python script that reads the class attendance sheet, finds who falls below the limit and writes a clean report.',
    done: 'It handles missing rows and wrong names, and tests cover both.',
  },
  harder: {
    title: 'Price watcher with history',
    make: 'A Python program that collects one public price list on a schedule, stores history, and reports what changed and by how much.',
    done: 'It runs twice without duplicating rows, and a failure in one source does not stop the rest.',
  },
  certificate: { id: 'cert-pcep', name: 'Python Institute PCEP (Certified Entry-Level Python Programmer)', url: 'https://pythoninstitute.org/pcep', when: 'Optional. It shows basics only; a public script people use says more.' },
  openSource: {
    name: 'TheAlgorithms/Python',
    url: 'https://github.com/TheAlgorithms/Python',
    start: 'Pick an algorithm you know, improve its docstring or add a test.',
  },
  line: 'Wrote [script or service] in Python that [what it does] for [who], [result, only if measured]',
  evidence: ['A repository someone else can run from the README.', 'A line saying what the script replaced or saved.'],
};
