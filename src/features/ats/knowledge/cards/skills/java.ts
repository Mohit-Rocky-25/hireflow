import type { SkillCard } from '../schema';

export const javaCard: SkillCard = {
  id: 'java',
  why: 'Java runs most large backends in Indian product and service companies, and interviews go straight to how you use it.',
  proof: 'A project or job line that says what you wrote in Java and what it does. "Java" under Skills is only a claim.',
  notThis: 'JavaScript is a different language.',
  learnFirst: [],
  steps: [
    { learn: 'Syntax, classes, collections and exceptions', read: { title: 'dev.java: Learn Java', url: 'https://dev.java/learn/' } },
    { learn: 'Streams, generics and records' },
    { learn: 'Threads: ExecutorService and safe shared data' },
    { learn: 'Build and dependencies with Maven', read: { title: 'Maven getting started guide', url: 'https://maven.apache.org/guides/getting-started/' } },
  ],
  easy: {
    title: 'Hostel mess ledger',
    make: 'A command-line Java program that keeps members, meals and payments in a file, prints who owes what, and refuses bad input with a clear message.',
    done: 'It survives a restart, has unit tests for the split logic, and a README shows a sample run.',
  },
  harder: {
    title: 'Ticket counter under load',
    make: 'A Java service that sells limited seats to many threads at once without selling one seat twice, with a test that starts hundreds of buyers.',
    done: 'The test proves no seat is sold twice, and the README explains the lock you chose and why.',
  },
  certificate: { id: 'oracle-java-se-21-developer-professional-1z0-830', name: 'Oracle Certified Professional: Java SE 21 Developer (1Z0-830)', url: 'https://blogs.oracle.com/oracleuniversity/post/announcing-oracle-certified-professional-java-se-21-developer-exam-and-java-se-21-programming-complete-course', when: 'Worth it only once you are comfortable with Java; it is a hard exam and projects count more for a fresher.' },
  openSource: {
    name: 'TheAlgorithms/Java',
    url: 'https://github.com/TheAlgorithms/Java',
    start: 'Add a missing test or a clearer explanation to one algorithm you already know.',
  },
  line: 'Built [what] in Java [how: collections, threads, streams] for [who], [result, only if measured]',
  evidence: ['A public repository with tests that pass.', 'A line naming the Java feature that solved the hard part.'],
};
