import type { SkillCard } from '../schema';

export const javaBuildToolsCard: SkillCard = {
  id: 'java_build_tools',
  why: 'Maven and Gradle build nearly every Java project, and broken builds cost teams a lot.',
  proof: 'A build you set up or fixed.',
  learnFirst: ['java'],
  steps: [
    { learn: 'Project layout and life cycle', read: { title: 'Maven getting started guide', url: 'https://maven.apache.org/guides/getting-started/' } },
    { learn: 'Dependencies and version clashes', read: { title: 'Maven getting started guide', url: 'https://maven.apache.org/guides/getting-started/' } },
    { learn: 'Several modules in one build', read: { title: 'Maven getting started guide', url: 'https://maven.apache.org/guides/getting-started/' } },
  ],
  easy: {
    title: 'Clean build from nothing',
    make: 'Give a Java project a Maven build that compiles, tests and packages with one command.',
    done: 'It works on a machine with an empty cache.',
  },
  harder: {
    title: 'Solve a clash',
    make: 'Create two libraries that need different versions of a third, find the clash and fix it.',
    done: 'You show the dependency tree before and after.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'spring-projects/spring-petclinic',
    url: 'https://github.com/spring-projects/spring-petclinic',
    start: 'Run it, read how one request travels from controller to database, then fix a small issue or a line of the docs.',
  },
  line: 'Set up a [Maven or Gradle] build for [project] that [tests, packages, checks] in one command',
  evidence: ['The build file.', 'The dependency tree before and after a fix.'],
};
