// ============================================================
// ATS Resume Roaster — Learning catalog: category playbooks + free resources
// Used when a skill has no hand-written playbook. Free resources only.
// Strict rule: no day/week/month/hour/deadline wording (time estimates are not given).
// ============================================================

import type { SkillPlaybook } from './learningData';
import { SKILL_PLAN_RESOURCES, SKILL_PLANS } from './learningSkillPlans';

export type LearningEffort = 'Small' | 'Medium' | 'Large';

export interface LearningResource {
  title: string;
  url: string;
}

export interface CatalogEntry extends SkillPlaybook {
  topics: string[];
  effort: LearningEffort;
}

/** Official or well-known free resources, by skill id. */
export const SKILL_RESOURCES: Record<string, LearningResource[]> = {
  react: [{ title: 'React docs: Learn React', url: 'https://react.dev/learn' }],
  next_js: [{ title: 'Next.js Learn course', url: 'https://nextjs.org/learn' }],
  typescript: [{ title: 'TypeScript Handbook', url: 'https://www.typescriptlang.org/docs/handbook/intro.html' }],
  javascript: [{ title: 'The Modern JavaScript Tutorial', url: 'https://javascript.info/' }],
  html: [{ title: 'MDN: Learn web development', url: 'https://developer.mozilla.org/en-US/docs/Learn' }],
  css: [{ title: 'MDN: Learn CSS', url: 'https://developer.mozilla.org/en-US/docs/Learn/CSS' }],
  tailwind_css: [{ title: 'Tailwind CSS docs', url: 'https://tailwindcss.com/docs' }],
  redux: [{ title: 'Redux Essentials tutorial', url: 'https://redux.js.org/tutorials/essentials/part-1-overview-concepts' }],
  accessibility: [{ title: 'web.dev: Learn Accessibility', url: 'https://web.dev/learn/accessibility' }],
  node_js: [{ title: 'Node.js: Learn', url: 'https://nodejs.org/en/learn' }],
  express: [{ title: 'Express: Getting started', url: 'https://expressjs.com/en/starter/installing.html' }],
  django: [{ title: 'Django tutorial', url: 'https://docs.djangoproject.com/en/stable/intro/tutorial01/' }],
  flask: [{ title: 'Flask tutorial', url: 'https://flask.palletsprojects.com/en/stable/tutorial/' }],
  fastapi: [{ title: 'FastAPI tutorial', url: 'https://fastapi.tiangolo.com/tutorial/' }],
  spring_boot: [{ title: 'Spring guides', url: 'https://spring.io/guides' }],
  graphql: [{ title: 'Learn GraphQL', url: 'https://graphql.org/learn/' }],
  redis: [{ title: 'Redis docs', url: 'https://redis.io/docs/latest/' }],
  kafka: [{ title: 'Apache Kafka quickstart', url: 'https://kafka.apache.org/quickstart' }],
  python: [{ title: 'Official Python tutorial', url: 'https://docs.python.org/3/tutorial/' }],
  java: [{ title: 'dev.java: Learn Java', url: 'https://dev.java/learn/' }],
  go: [{ title: 'A Tour of Go', url: 'https://go.dev/tour/' }],
  rust: [{ title: 'The Rust Book', url: 'https://doc.rust-lang.org/book/' }],
  kotlin: [{ title: 'Kotlin docs: Getting started', url: 'https://kotlinlang.org/docs/getting-started.html' }],
  swift: [{ title: 'The Swift Programming Language', url: 'https://docs.swift.org/swift-book/' }],
  sql: [{ title: 'SQLBolt interactive lessons', url: 'https://sqlbolt.com/' }],
  postgresql: [{ title: 'PostgreSQL tutorial (official)', url: 'https://www.postgresql.org/docs/current/tutorial.html' }],
  mysql: [{ title: 'MySQL tutorial (official)', url: 'https://dev.mysql.com/doc/refman/8.0/en/tutorial.html' }],
  mongodb: [{ title: 'MongoDB University (free)', url: 'https://learn.mongodb.com/' }],
  docker: [{ title: 'Docker: Get started', url: 'https://docs.docker.com/get-started/' }],
  kubernetes: [{ title: 'Kubernetes basics tutorial', url: 'https://kubernetes.io/docs/tutorials/kubernetes-basics/' }],
  terraform: [{ title: 'Terraform tutorials', url: 'https://developer.hashicorp.com/terraform/tutorials' }],
  github_actions: [{ title: 'GitHub Actions docs', url: 'https://docs.github.com/en/actions' }],
  ci_cd: [{ title: 'GitHub Actions docs', url: 'https://docs.github.com/en/actions' }],
  linux: [{ title: 'MIT Missing Semester (free)', url: 'https://missing.csail.mit.edu/' }],
  linux_cli: [{ title: 'MIT Missing Semester (free)', url: 'https://missing.csail.mit.edu/' }],
  git: [{ title: 'Pro Git book', url: 'https://git-scm.com/book/en/v2' }],
  aws: [{ title: 'AWS Skill Builder (free courses)', url: 'https://skillbuilder.aws/' }],
  gcp: [{ title: 'Google Cloud Skills Boost', url: 'https://www.cloudskillsboost.google/' }],
  azure: [{ title: 'Microsoft Learn: Azure', url: 'https://learn.microsoft.com/en-us/training/azure/' }],
  pandas: [{ title: 'Kaggle Learn: Pandas', url: 'https://www.kaggle.com/learn/pandas' }],
  numpy: [{ title: 'NumPy: Absolute beginners guide', url: 'https://numpy.org/doc/stable/user/absolute_beginners.html' }],
  scikit_learn: [{ title: 'Kaggle Learn: Intro to Machine Learning', url: 'https://www.kaggle.com/learn/intro-to-machine-learning' }],
  pytorch: [{ title: 'PyTorch tutorials', url: 'https://pytorch.org/tutorials/' }],
  tensorflow: [{ title: 'TensorFlow tutorials', url: 'https://www.tensorflow.org/tutorials' }],
  hugging_face: [{ title: 'Hugging Face course', url: 'https://huggingface.co/learn' }],
  nlp: [{ title: 'Hugging Face NLP course', url: 'https://huggingface.co/learn/nlp-course' }],
  llms: [{ title: 'Hugging Face LLM course', url: 'https://huggingface.co/learn' }],
  jest: [{ title: 'Jest: Getting started', url: 'https://jestjs.io/docs/getting-started' }],
  pytest: [{ title: 'pytest: Get started', url: 'https://docs.pytest.org/en/stable/getting-started.html' }],
  playwright: [{ title: 'Playwright: Intro', url: 'https://playwright.dev/docs/intro' }],
  selenium: [{ title: 'Selenium documentation', url: 'https://www.selenium.dev/documentation/' }],
  cypress: [{ title: 'Cypress docs', url: 'https://docs.cypress.io/' }],
  android_sdk: [{ title: 'Android Basics with Compose', url: 'https://developer.android.com/courses' }],
  jetpack_compose: [{ title: 'Android Basics with Compose', url: 'https://developer.android.com/courses' }],
  flutter: [{ title: 'Flutter: Get started', url: 'https://docs.flutter.dev/get-started' }],
  react_native: [{ title: 'React Native docs', url: 'https://reactnative.dev/docs/getting-started' }],
  system_design: [{ title: 'System Design Primer', url: 'https://github.com/donnemartin/system-design-primer' }],
  dsa: [{ title: 'CSES Problem Set', url: 'https://cses.fi/problemset/' }],
  siem_soc: [
    { title: 'Microsoft Learn: Security Operations Analyst career path (free)', url: 'https://learn.microsoft.com/en-us/training/career-paths/security-operations-analyst' },
    { title: 'Splunk free courses', url: 'https://www.splunk.com/en_us/training/free-courses/overview.html' },
  ],
  splunk: [{ title: 'Splunk free courses', url: 'https://www.splunk.com/en_us/training/free-courses/overview.html' }],
  splunk_spl: [{ title: 'Splunk free courses', url: 'https://www.splunk.com/en_us/training/free-courses/overview.html' }],
  kql: [
    { title: 'Microsoft Learn: KQL fundamentals module', url: 'https://learn.microsoft.com/training/modules/explore-fundamentals-kql/' },
    { title: 'Common tasks with KQL for Microsoft Sentinel', url: 'https://learn.microsoft.com/kusto/query/tutorials/common-tasks-microsoft-sentinel' },
  ],
  edr: [{ title: 'Microsoft Learn SC-200: Mitigate threats using Microsoft Defender XDR', url: 'https://learn.microsoft.com/training/paths/sc-200-mitigate-threats-using-microsoft-365-defender/' }],
  mitre_attack: [{ title: 'MITRE ATT&CK knowledge base', url: 'https://attack.mitre.org/' }],
  owasp_appsec: [{ title: 'OWASP Top 10', url: 'https://owasp.org/www-project-top-ten/' }],
  application_security: [{ title: 'OWASP Top 10', url: 'https://owasp.org/www-project-top-ten/' }],
};

/** Free fallback resources by category. */
const CATEGORY_RESOURCES: Record<string, LearningResource[]> = {
  frontend: [{ title: 'MDN: Learn web development', url: 'https://developer.mozilla.org/en-US/docs/Learn' }],
  backend: [{ title: 'roadmap.sh: Backend', url: 'https://roadmap.sh/backend' }],
  databases: [{ title: 'SQLBolt interactive lessons', url: 'https://sqlbolt.com/' }],
  devops: [{ title: 'roadmap.sh: DevOps', url: 'https://roadmap.sh/devops' }],
  cloud: [{ title: 'roadmap.sh: DevOps (cloud section)', url: 'https://roadmap.sh/devops' }],
  data_ml: [{ title: 'Kaggle Learn (free micro-courses)', url: 'https://www.kaggle.com/learn' }],
  languages: [{ title: 'Exercism (free practice tracks)', url: 'https://exercism.org/tracks' }],
  testing: [{ title: 'roadmap.sh: QA', url: 'https://roadmap.sh/qa' }],
  mobile: [{ title: 'roadmap.sh: Android', url: 'https://roadmap.sh/android' }],
  architecture: [{ title: 'System Design Primer', url: 'https://github.com/donnemartin/system-design-primer' }],
  tools: [{ title: 'Pro Git book', url: 'https://git-scm.com/book/en/v2' }],
  security: [
    { title: 'roadmap.sh: Cyber Security', url: 'https://roadmap.sh/cyber-security' },
    { title: 'Microsoft Learn: Security Operations Analyst career path (free)', url: 'https://learn.microsoft.com/en-us/training/career-paths/security-operations-analyst' },
  ],
};

/** Taxonomy categories mapped onto the catalog's template families. */
const CATEGORY_FAMILY: Record<string, string> = {
  cloud_devops: 'devops',
  data_ml: 'data_ml',
  databases: 'databases',
  languages: 'languages',
  frontend: 'frontend',
  backend: 'backend',
  mobile: 'mobile',
  testing: 'testing',
  architecture: 'architecture',
  tools: 'tools',
  devops: 'devops',
  cloud: 'cloud',
  security: 'security',
  embedded: 'embedded',
  core_engineering: 'core_engineering',
  product_analytics: 'product_analytics',
  design_ux: 'design',
  business_ops: 'business',
};

export function catalogFamily(category: string): string {
  return CATEGORY_FAMILY[category] || category;
}

type Template = (s: string, role: string) => CatalogEntry;

const T: Record<string, Template> = {
  security: (s, role) => ({
    whyItMatters: `${role} screening checks that you can investigate real alerts with ${s}, not that the term is on your resume.`,
    topics: [`What ${s} covers and where it sits in a SOC workflow`, 'Triage: validate the alert, gather context, assess impact', 'Writing and explaining the query or check behind a decision', 'Documenting findings so another analyst can continue', 'Common attacker techniques (MITRE ATT&CK) behind the alerts'],
    concepts: `Learn ${s}: where it fits in detection and response, how to triage with it, and how to document an investigation.`,
    proofProject: `Work a free blue-team lab that uses ${s} (Microsoft Learn SC-200 labs, Splunk's free courses, or a public dataset), and write up two investigations: the alert, the queries you ran, what you found, and whether you would close or escalate.`,
    resumeAction: `Investigated [N] [alert type] using ${s} [how: queries or checks you ran], [result: e.g. closed or escalated [N] cases, or cut triage time by [X%], only if measured]`,
    evidence: ['Two written investigation reports with the queries you ran.', 'Lab completion records you can show.'],
    effort: 'Medium',
  }),
  embedded: (s) => ({
    whyItMatters: `Embedded roles check that you have made ${s} work on real hardware, not only in simulation.`,
    topics: [`Core concepts of ${s}`, 'Reading datasheets and register maps', 'Interrupts, timers and peripherals', 'Debugging with a logic analyser or debugger', 'Power and memory constraints'],
    concepts: `Learn ${s} on a real board: datasheets, peripherals, interrupts and on-target debugging.`,
    proofProject: `Build a small device with ${s} on a low-cost board (Arduino, ESP32 or STM32): read a sensor, drive an output, and document the wiring, code and a scope or logic-analyser capture.`,
    resumeAction: `Built [device] using ${s} on [board] [how: peripherals and protocol], [result: e.g. [N] ms response or [X%] lower power, only if measured]`,
    evidence: ['Repository with firmware, wiring diagram and a demo video.', 'A debugger or logic-analyser capture in the README.'],
    effort: 'Large',
  }),
  core_engineering: (s) => ({
    whyItMatters: `The posting names ${s}; interviewers check you can apply it to a real problem and explain your reasoning.`,
    topics: [`Fundamentals of ${s}`, 'Standard tools and software used for it', 'Worked examples from your discipline', 'Common mistakes and how they are checked'],
    concepts: `Learn ${s}: the fundamentals, the standard tools, and worked examples from your discipline.`,
    proofProject: `Complete a small project or lab report that uses ${s} end to end, with your calculations, drawings or simulation files.`,
    resumeAction: `Applied ${s} to [problem] [how: method or tool], [result: e.g. [X%] improvement or [N] parts, only if measured]`,
    evidence: ['Project report or design files you can share.', 'A short explanation of your design decisions.'],
    effort: 'Medium',
  }),
  product_analytics: (s, role) => ({
    whyItMatters: `${role} roles check that you can use ${s} to answer a product question and defend the decision it led to.`,
    topics: [`What ${s} measures and when to use it`, 'Defining a metric and its guardrails', 'Querying the data (SQL or the tool itself)', 'Turning findings into a recommendation'],
    concepts: `Learn ${s}: what it measures, how to set up and query it, and how to turn results into a decision.`,
    proofProject: `Take a public product dataset, frame one product question, answer it with ${s}, and write a one-page recommendation with the numbers behind it.`,
    resumeAction: `Used ${s} to [answer what question] [how], [result: e.g. [X%] change in [metric] or [N] decisions informed, only if measured]`,
    evidence: ['One-page analysis with the queries or dashboard behind it.'],
    effort: 'Medium',
  }),
  design: (s) => ({
    whyItMatters: `Design roles judge ${s} by your portfolio: the problem, your process and the result.`,
    topics: [`Core practice of ${s}`, 'Research and problem framing', 'Iterating from low to high fidelity', 'Testing with users and presenting decisions'],
    concepts: `Learn ${s} through a full case study: problem, research, iterations, testing and outcome.`,
    proofProject: `Redesign one real flow using ${s}, test it with at least three users, and publish it as a portfolio case study.`,
    resumeAction: `Redesigned [flow] using ${s} [how: research or testing], [result: e.g. [X%] faster task completion with [N] users, only if measured]`,
    evidence: ['Portfolio case study with before/after and test notes.'],
    effort: 'Medium',
  }),
  business: (s, role) => ({
    whyItMatters: `${role} hiring managers look for a concrete example of ${s} with a result attached.`,
    topics: [`What good ${s} looks like in this role`, 'A repeatable process or framework for it', 'How results are measured', 'Examples you can tell in an interview'],
    concepts: `Learn ${s}: the process good teams use, how it is measured, and examples you can explain.`,
    proofProject: `Use ${s} in a real setting (internship, college club, freelance or volunteer work) and keep a short record of what you did and what changed.`,
    resumeAction: `Used ${s} to [what] [how], [result: e.g. [N] clients or [X%] growth, only if true]`,
    evidence: ['A short write-up or artefact (plan, report, deck) you can share.'],
    effort: 'Medium',
  }),
  frontend: (s, role) => ({
    whyItMatters: `${role} screens look for a working interface you built with ${s}, not the name in a skills list.`,
    topics: [`Core ideas and syntax of ${s}`, 'State and data flow between components', 'Fetching API data with loading and error states', 'Responsive layout and basic accessibility', 'Testing one component'],
    concepts: `Learn ${s}: core ideas, state and data flow, API calls with loading and error states, responsive layout and accessibility.`,
    proofProject: `Build a small app with ${s} that uses real data from a public API, handles loading and error states, works on mobile, and is deployed on a free host (Vercel, Netlify or GitHub Pages).`,
    resumeAction: `Built [what] with ${s} [how: key feature], [result: e.g. [N] users or [X%] faster load, only if measured]`,
    evidence: ['Live link and public repository with a README and screenshots.', 'A Lighthouse or accessibility report you can show.'],
    effort: 'Medium',
  }),
  backend: (s, role) => ({
    whyItMatters: `${role} interviews check that you can build and explain a working service with ${s}.`,
    topics: ['Routing and request handling', 'Input validation and error responses', 'Database access and migrations', 'Authentication (sessions or JWT)', 'Testing endpoints'],
    concepts: `Learn ${s}: routing, validation and error handling, database access, authentication, and endpoint tests.`,
    proofProject: `Build a REST API with ${s}: create/read/update/delete on one real resource, input validation, login, a real database, tests, and a README with example requests. Deploy it on a free tier (Render or Railway).`,
    resumeAction: `Built a [what] API with ${s} [how: auth, database, tests], [result: e.g. [N] endpoints or [X%] faster responses, only if measured]`,
    evidence: ['Public repository with tests passing in CI.', 'API collection (Postman or OpenAPI) and a deployed endpoint.'],
    effort: 'Medium',
  }),
  databases: (s) => ({
    whyItMatters: `Almost every role touches data; interviewers ask you to design a schema and write queries in ${s}.`,
    topics: ['Schema design, keys and relationships', 'Joins, grouping and aggregations', 'Indexes and reading a query plan', 'Transactions and constraints'],
    concepts: `Learn ${s}: schema design, joins and aggregations, indexes and query plans, transactions.`,
    proofProject: `Model a real dataset (a public dataset or your college timetable) in ${s}, write ten non-trivial queries, then add an index and show the query plan before and after.`,
    resumeAction: `Designed a [what] schema in ${s} [how: tables, indexes], [result: e.g. [X%] faster queries on [N] rows, only if measured]`,
    evidence: ['Repository with schema, migrations and the query file.', 'Before/after query plan saved in the README.'],
    effort: 'Medium',
  }),
  devops: (s) => ({
    whyItMatters: `Teams expect you to ship, not just code: ${s} shows you can build, run and deploy software reliably.`,
    topics: [`Core concepts of ${s}`, 'Configuration as code', `Where ${s} fits in a build and deploy pipeline`, 'Reading logs and fixing a failed run'],
    concepts: `Learn ${s}: core concepts, configuration as code, its place in CI/CD, and troubleshooting from logs.`,
    proofProject: `Add ${s} to one of your existing projects so it builds, tests or deploys automatically, and document the setup in the README.`,
    resumeAction: `Set up ${s} for [project] [how: what it automates], [result: e.g. [X%] faster deploys or [N] failed releases caught, only if measured]`,
    evidence: ['Config files committed in a public repository.', 'A green pipeline run or deployment you can show.'],
    effort: 'Medium',
  }),
  cloud: (s) => ({
    whyItMatters: `Cloud experience shows you can run software beyond your laptop; ${s} is named in the posting.`,
    topics: ['Compute, storage and networking basics', 'Identity and access (least privilege)', 'Free-tier limits and billing alerts', 'Deploying and monitoring one app'],
    concepts: `Learn ${s}: compute, storage, networking, access control, cost controls, and monitoring.`,
    proofProject: `Deploy one of your projects on the ${s} free tier with a billing alert set, and draw the architecture in the README.`,
    resumeAction: `Deployed [what] on ${s} [how: services used], [result: e.g. [N] users served or [X%] lower cost, only if measured]`,
    evidence: ['Live deployment and an architecture diagram.', 'Infrastructure config (console screenshots or Terraform) in the repository.'],
    effort: 'Large',
  }),
  data_ml: (s, role) => ({
    whyItMatters: `${role} roles check that you can take data to a measured result with ${s}, and explain the metric.`,
    topics: ['Loading and cleaning data', 'Exploratory analysis and plots', 'Train/validation/test split and the right metric', 'Comparing against a simple baseline', 'Error analysis and reproducibility'],
    concepts: `Learn ${s}: data cleaning, exploratory analysis, proper splits and metrics, baselines, and error analysis.`,
    proofProject: `Take a public dataset (Kaggle or UCI), answer one clear question with ${s}, compare against a simple baseline, and report the metric on held-out data in a notebook and README.`,
    resumeAction: `Built a [what] with ${s} [how: method and data size], [result: e.g. [X%] on held-out data vs a baseline, over [N] samples, only if measured]`,
    evidence: ['Notebook or repository with the held-out metric and a baseline.', 'README explaining the data, method and limitations.'],
    effort: 'Large',
  }),
  languages: (s) => ({
    whyItMatters: `Coding rounds and the job itself happen in ${s}; it is listed as a requirement.`,
    topics: ['Syntax, types and control flow', 'Standard library and collections', 'Error handling', 'Writing and running tests', 'Idiomatic style and tooling'],
    concepts: `Learn ${s}: syntax and types, standard library and collections, error handling, tests and idiomatic style.`,
    proofProject: `Solve 30 to 40 practice problems in ${s}, then build one small tool or project in it with tests.`,
    resumeAction: `Built [what] in ${s} [how], [result: e.g. [N] users or [X%] faster, only if measured]`,
    evidence: ['Practice profile or repository of solutions.', 'One project written in the language, with tests.'],
    effort: 'Large',
  }),
  testing: (s) => ({
    whyItMatters: `Tested code is a hiring signal; the posting names ${s}.`,
    topics: ['Test structure and assertions', 'Mocks and test data', 'Coverage and what to test first', 'Running tests in CI'],
    concepts: `Learn ${s}: test structure, mocks, coverage, and running tests in CI.`,
    proofProject: `Add ${s} tests to an existing project for its main flows, run them in GitHub Actions, and show the coverage.`,
    resumeAction: `Wrote [N] ${s} tests for [project], [result: e.g. [X%] coverage or [N] bugs caught, only if measured]`,
    evidence: ['Green CI run with the tests.', 'Coverage report or badge.'],
    effort: 'Small',
  }),
  mobile: (s) => ({
    whyItMatters: `Mobile roles look for an app you built and shipped with ${s}.`,
    topics: ['UI and navigation', 'State management', 'Calling APIs and offline caching', 'Builds, signing and release'],
    concepts: `Learn ${s}: UI and navigation, state, API calls with offline caching, and release builds.`,
    proofProject: `Build an app with ${s}: three or more screens, API calls, offline cache. Publish an APK or store build, or record a demo video.`,
    resumeAction: `Built [what] app with ${s} [how: key features], [result: e.g. [N] installs or [X%] fewer crashes, only if measured]`,
    evidence: ['Store link, APK or demo video.', 'Public repository with README and screenshots.'],
    effort: 'Large',
  }),
  architecture: (s) => ({
    whyItMatters: `Interviews for this role include ${s} questions; you need to explain trade-offs, not definitions.`,
    topics: ['Requirements and rough capacity estimates', 'Components and data flow', 'Caching, queues and replication', 'Trade-offs and failure cases'],
    concepts: `Learn ${s}: requirements, capacity estimates, components and data flow, scaling techniques and trade-offs.`,
    proofProject: `Write a short design doc for a system you know (a URL shortener or chat app) with a diagram, then implement one part of it in a project.`,
    resumeAction: `Designed [what] [how: key decision and trade-off], [result: e.g. handles [N] requests or [X%] lower cost, only if measured]`,
    evidence: ['Design doc with a diagram in your repository.', 'The implemented part, with a README explaining the trade-off.'],
    effort: 'Large',
  }),
  tools: (s) => ({
    whyItMatters: `Teams rely on ${s} constantly; showing it in real work removes onboarding doubt.`,
    topics: ['Everyday workflow', 'Team features', 'Troubleshooting common problems'],
    concepts: `Learn the everyday and team workflow of ${s}.`,
    proofProject: `Use ${s} in a team or open-source project and keep the history visible.`,
    resumeAction: `Used ${s} to [what], [result: e.g. [N] contributions or [X%] less manual work, only if measured]`,
    evidence: [`Visible history of using ${s} in a shared project.`],
    effort: 'Small',
  }),
};

/** Skills whose category template would be wrong (fundamentals tested in interviews). */
const CS_FUNDAMENTALS: Template = (s) => ({
  whyItMatters: `Campus interviews and online tests ask ${s} questions directly; you need to explain them with examples.`,
  topics: [`Core ideas of ${s}`, 'The questions interviewers ask most often', 'Worked examples you can explain in your own words', 'Where it shows up in a project you built'],
  concepts: `Learn ${s}: the core ideas, the common interview questions, and one example from your own project.`,
  proofProject: `Write short notes with worked examples for each ${s} topic, then point to one place in a project you built where it matters, and explain it in the README.`,
  resumeAction: `Applied ${s} in [project] [how: the concept you used], [result: e.g. [X%] faster or [N] bugs avoided, only if measured]`,
  evidence: ['Your notes or a short write-up with worked examples.', 'A project README that explains where the concept is used.'],
  effort: 'Medium',
});

const SKILL_TEMPLATES: Record<string, Template> = {
  operating_systems: CS_FUNDAMENTALS,
  dbms_fundamentals: CS_FUNDAMENTALS,
  dsa: (s) => ({
    whyItMatters: 'Online assessments and first technical rounds at most product companies are DSA problems.',
    topics: ['Arrays, strings and hashing', 'Two pointers and sliding window', 'Stacks, queues and linked lists', 'Trees, graphs, BFS and DFS', 'Recursion, backtracking and dynamic programming', 'Complexity analysis'],
    concepts: 'Learn the core patterns topic by topic, and state the time and space complexity of every solution.',
    proofProject: 'Solve problems pattern by pattern on a public judge (start with the CSES set or a curated list), and keep a repository of solutions with short notes on the pattern used.',
    resumeAction: 'Solved [N] DSA problems on [platform] [rating or rank if any; only true numbers, e.g. top [X%]]',
    evidence: ['Public judge profile with your solved count.', 'Repository of solutions with pattern notes.'],
    effort: 'Large',
  }),
  oop: (s) => ({
    whyItMatters: `${s} questions are standard in interviews and show up in how your project code is organised.`,
    topics: ['Classes, objects and encapsulation', 'Inheritance vs composition', 'Polymorphism and interfaces', 'SOLID principles with examples'],
    concepts: 'Learn the four pillars with small code examples, then the SOLID principles.',
    proofProject: 'Refactor one of your projects to use clear classes and interfaces, and explain one design decision in the README.',
    resumeAction: 'Refactored [project] into [N] classes/modules using [pattern], [result: e.g. [X%] less duplicated code, only if measured]',
    evidence: ['Before/after code in a public repository.', 'README section explaining the design.'],
    effort: 'Medium',
  }),
};

/** A category-aware playbook for skills without a hand-written one; undefined for unknown categories. */
export function getCategoryPlaybook(category: string, canonical: string, roleTitle: string): CatalogEntry | undefined {
  const tpl = T[catalogFamily(category)];
  return tpl ? tpl(canonical, roleTitle) : undefined;
}

/**
 * Skills whose taxonomy category would pick the wrong plan family. The "core_engineering" plan is for
 * mechanical, civil and electrical work (drawings, calculations), so software tools filed there need their own.
 */
const SKILL_FAMILY: Record<string, string> = {
  manual_testing: 'testing', bdd_cucumber: 'testing', appium: 'testing',
  confluence: 'tools', error_tracking: 'tools', code_quality_tools: 'tools', rpa: 'tools', java_app_servers: 'tools',
  game_engines: 'tools', windows_server_ad: 'tools', cisco_networking: 'tools', infra_monitoring: 'tools',
  salesforce_development: 'languages', sap_abap: 'languages', mainframe: 'languages',
};

/** Skill-specific template first, then the category template. */
export function getCatalogPlaybook(skillId: string, category: string, canonical: string, roleTitle: string): CatalogEntry | undefined {
  const own = SKILL_PLANS[skillId];
  if (own) return own(canonical, roleTitle);
  const special = SKILL_TEMPLATES[skillId];
  if (special) return special(canonical, roleTitle);
  const family = SKILL_FAMILY[skillId];
  if (family && T[family]) return T[family](canonical, roleTitle);
  return getCategoryPlaybook(category, canonical, roleTitle);
}

export function getResources(skillId: string, category: string): LearningResource[] {
  return SKILL_RESOURCES[skillId] || SKILL_PLAN_RESOURCES[skillId] || CATEGORY_RESOURCES[SKILL_FAMILY[skillId] || catalogFamily(category)] || [];
}

const EFFORT_BY_CATEGORY: Record<string, LearningEffort> = {
  languages: 'Large', architecture: 'Large', data_ml: 'Large', cloud: 'Large', mobile: 'Large',
  frontend: 'Medium', backend: 'Medium', devops: 'Medium', databases: 'Medium',
  testing: 'Small', tools: 'Small',
};

export function getEffort(category: string): LearningEffort {
  return EFFORT_BY_CATEGORY[catalogFamily(category)] || 'Medium';
}
