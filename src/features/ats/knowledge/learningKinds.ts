// ============================================================
// ATS Resume Roaster — learning plans by skill kind
// A skill's taxonomy category is too coarse for a learning plan (Git sits under
// "core engineering", Kafka under "databases", Mockito under "core engineering").
// Each kind below is a complete plan: topics, the learning step, the proof
// project, the resume line and the evidence all describe the same kind of skill.
// Free resources only. No day/week/month/hour wording (no time estimates).
// ============================================================

import type { CatalogEntry } from './learningCatalog';

export type SkillKind =
  | 'version_control'
  | 'orm'
  | 'auth'
  | 'cache'
  | 'broker'
  | 'containers'
  | 'orchestration'
  | 'cloud_provider'
  | 'observability'
  | 'ci'
  | 'api_style'
  | 'unit_testing'
  | 'iac'
  | 'nosql'
  | 'build_tool';

/** Skill id -> kind. Skills not listed fall back to hand-written or category plans. */
export const SKILL_KIND: Record<string, SkillKind> = {
  git: 'version_control', github: 'version_control', gitlab: 'version_control', bitbucket: 'version_control',
  hibernate: 'orm', jpa: 'orm', spring_data_jpa: 'orm', sqlalchemy: 'orm', prisma: 'orm', sequelize: 'orm', typeorm: 'orm',
  jwt: 'auth', jwt_auth: 'auth', oauth: 'auth', oauth2: 'auth', authentication: 'auth', keycloak: 'auth',
  redis: 'cache', memcached: 'cache', caching: 'cache', caching_strategies: 'cache',
  kafka: 'broker', rabbitmq: 'broker', message_queues: 'broker', sqs: 'broker', pubsub: 'broker',
  docker: 'containers',
  kubernetes: 'orchestration', helm: 'orchestration', openshift: 'orchestration',
  aws: 'cloud_provider', gcp: 'cloud_provider', azure: 'cloud_provider',
  monitoring_observability: 'observability', prometheus: 'observability', grafana: 'observability',
  observability: 'observability', opentelemetry: 'observability', datadog: 'observability', elk: 'observability',
  ci_cd: 'ci', github_actions: 'ci', jenkins: 'ci', gitlab_ci: 'ci', circleci: 'ci',
  rest_apis: 'api_style', graphql: 'api_style', grpc: 'api_style',
  junit: 'unit_testing', mockito: 'unit_testing', pytest: 'unit_testing', jest: 'unit_testing',
  vitest: 'unit_testing', testcontainers: 'unit_testing', react_testing_library: 'unit_testing', unit_testing: 'unit_testing',
  terraform: 'iac', ansible: 'iac', pulumi: 'iac', cloudformation: 'iac',
  mongodb: 'nosql', dynamodb: 'nosql', cassandra: 'nosql', elasticsearch: 'nosql', firebase: 'nosql',
  maven: 'build_tool', gradle: 'build_tool', java_build_tools: 'build_tool',
  ci_servers: 'ci', elk_stack: 'observability', infra_monitoring: 'observability', config_management: 'iac', testng: 'unit_testing',
};

type KindTemplate = (s: string, role: string) => CatalogEntry;

const KIND_TEMPLATES: Record<SkillKind, KindTemplate> = {
  version_control: (s) => ({
    whyItMatters: `Every team ships through ${s}; interviewers check that you can branch, review and recover from a mistake without help.`,
    topics: ['Commits that explain why, not just what', 'Branches, pull requests and code review', 'Merge vs rebase and resolving conflicts', 'Undoing safely: revert, reset and reflog', 'Tags and releases'],
    concepts: `Learn the team workflow in ${s}: small commits, feature branches, pull requests, resolving conflicts and undoing mistakes safely.`,
    proofProject: `Run one of your projects through ${s} the way a team does: an issue per change, a branch and pull request for each, at least one resolved merge conflict, and a tagged release.`,
    resumeAction: `Shipped [N] changes to [project] through ${s} pull requests [how: reviews, branching], [result: e.g. [N] releases tagged, only if true]`,
    evidence: ['A public repository with a readable history of pull requests and reviews.', 'At least one resolved conflict and one tagged release.'],
    effort: 'Small',
  }),
  orm: (s, role) => ({
    whyItMatters: `${role} interviews check that you can map tables to objects with ${s} and avoid the classic slow-query traps it creates.`,
    topics: ['Entity mapping, keys and relationships', 'Lazy vs eager loading and the N+1 query problem', 'Transactions and dirty checking', 'Writing a custom query when the default is slow', 'Schema migrations alongside the mapping'],
    concepts: `Learn ${s}: mapping entities and relationships, fetch strategies and the N+1 problem, transactions, and when to drop to a custom query.`,
    proofProject: `Build a small service with three related entities in ${s}, write one query that triggers the N+1 problem, fix it (fetch join or batch loading), and log the SQL before and after.`,
    resumeAction: `Modelled [N] entities with ${s} [how: relationships, fetch strategy], [result: e.g. cut queries per request from [N] to [N], only if measured]`,
    evidence: ['Repository with the entity model and migrations.', 'SQL logs showing the N+1 query before and after the fix.'],
    effort: 'Medium',
  }),
  auth: (s, role) => ({
    whyItMatters: `${role} roles check that you can secure an endpoint with ${s} and explain what an attacker could still do.`,
    topics: [`How ${s} works: what is signed, what is sent, what is trusted`, 'Issuing, validating and expiring tokens', 'Refresh tokens and logout', 'Storing secrets and keys safely', 'Common mistakes (no expiry, weak signing, tokens in URLs)'],
    concepts: `Learn ${s}: the token or grant flow, validation and expiry, refresh and revocation, and how keys are stored.`,
    proofProject: `Add ${s} to one of your APIs: login, a protected route, token expiry and refresh, and tests for an expired and a tampered token.`,
    resumeAction: `Secured [N] endpoints with ${s} [how: expiry, refresh, role checks], [result: e.g. tests for [N] attack cases, only if true]`,
    evidence: ['Repository with the auth flow and tests for expired and tampered tokens.', 'A short README section on how keys are stored.'],
    effort: 'Medium',
  }),
  cache: (s, role) => ({
    whyItMatters: `${role} teams use ${s} to keep databases fast under load; interviews ask when caching helps and when it serves stale data.`,
    topics: [`${s} data structures and expiry (TTL)`, 'Cache-aside vs write-through', 'Invalidation and stale reads', 'Cache stampede and how to prevent it', 'Measuring hit rate and latency'],
    concepts: `Learn ${s}: data structures, expiry, cache-aside and write-through patterns, invalidation, and how to measure the gain.`,
    proofProject: `Put ${s} in front of a slow database query in one of your projects using cache-aside, handle invalidation on update, and measure response time before and after.`,
    resumeAction: `Added ${s} caching to [what] [how: pattern and expiry], [result: e.g. cut response time from [X] ms to [Y] ms or [X%] hit rate, only if measured]`,
    evidence: ['Before/after latency numbers from your own benchmark.', 'Code showing expiry and invalidation on update.'],
    effort: 'Medium',
  }),
  broker: (s, role) => ({
    whyItMatters: `${role} roles use ${s} for event-driven work; interviewers ask what happens when a message is lost, duplicated or out of order.`,
    topics: [`${s} basics: topics or queues, producers, consumers`, 'Delivery guarantees and idempotent consumers', 'Retries, dead-letter queues and poison messages', 'Ordering and partitioning', 'Monitoring consumer lag'],
    concepts: `Learn ${s}: producers and consumers, delivery guarantees, idempotency, retries with a dead-letter queue, and ordering.`,
    proofProject: `Build a producer and an idempotent consumer with ${s} (local Docker setup), add retries and a dead-letter queue, and show that a duplicate message does not double-apply.`,
    resumeAction: `Built [what] on ${s} [how: idempotency, retries], [result: e.g. [N] events a day or [X%] fewer duplicates, only if measured]`,
    evidence: ['Repository with a docker-compose setup and the consumer tests.', 'A test that replays a duplicate message.'],
    effort: 'Medium',
  }),
  containers: (s) => ({
    whyItMatters: `Teams expect a service to run the same everywhere; ${s} is how most of them do it.`,
    topics: ['Images, layers and a small Dockerfile', 'Multi-stage builds', 'Environment variables and secrets', 'docker compose for a service and its database', 'Health checks and logs'],
    concepts: `Learn ${s}: writing a small multi-stage image, configuration through environment variables, compose files and health checks.`,
    proofProject: `Containerise one of your projects with a multi-stage ${s} build and a compose file for its database, so anyone can run it with one command.`,
    resumeAction: `Containerised [N] services with ${s} [how: multi-stage build, compose], [result: e.g. image size cut by [X%], only if measured]`,
    evidence: ['Dockerfile and compose file in a public repository.', 'README with the one-command start.'],
    effort: 'Small',
  }),
  orchestration: (s) => ({
    whyItMatters: `Larger teams run services on ${s}; interviews check that you can deploy, scale and debug a workload on it.`,
    topics: ['Pods, deployments and services', 'Config maps, secrets and probes', 'Rolling updates and rollbacks', 'Resource requests and autoscaling', 'Reading events and logs when a pod fails'],
    concepts: `Learn ${s}: deployments and services, configuration and secrets, health probes, rolling updates and debugging failed pods.`,
    proofProject: `Deploy one of your containerised projects to a local ${s} cluster (kind or minikube) with probes, a rolling update and a rollback, and document the commands.`,
    resumeAction: `Deployed [service] on ${s} [how: probes, rolling updates], [result: e.g. zero-downtime rollout across [N] replicas, only if true]`,
    evidence: ['Manifests (or Helm chart) in a public repository.', 'Notes or a recording of a rolling update and a rollback.'],
    effort: 'Large',
  }),
  cloud_provider: (s) => ({
    whyItMatters: `The posting names ${s}; showing one real deployment on it removes the "laptop only" doubt.`,
    topics: [`Core ${s} services: compute, storage, managed database`, 'Identity and least-privilege access', 'Networking basics and public vs private access', 'Free-tier limits and a billing alert', 'Logs and basic monitoring'],
    concepts: `Learn ${s}: compute, storage, a managed database, access control with least privilege, cost controls and logging.`,
    proofProject: `Deploy one of your projects on the ${s} free tier with a billing alert, least-privilege access and logs you can show, and draw the architecture in the README.`,
    resumeAction: `Deployed [what] on ${s} [how: services used], [result: e.g. [N] users served or monthly cost under [amount], only if measured]`,
    evidence: ['Live endpoint and an architecture diagram.', 'A screenshot of the access policy and billing alert.'],
    effort: 'Large',
  }),
  observability: (s) => ({
    whyItMatters: `Teams that run production need to know when it breaks; ${s} is how you show you can.`,
    topics: ['Logs, metrics and traces: what each answers', 'Choosing the few metrics that matter (latency, errors, traffic)', 'Dashboards that someone else can read', 'Alerts that fire on symptoms, not noise', 'Using the data to find a real bug'],
    concepts: `Learn ${s}: structured logs, the key service metrics, a readable dashboard, and alerts tied to user-facing symptoms.`,
    proofProject: `Instrument one of your services with ${s}: latency and error-rate metrics, a dashboard, one alert, and a short write-up of a problem the data helped you find.`,
    resumeAction: `Added ${s} to [service] [how: metrics, dashboard, alert], [result: e.g. caught [N] incidents or cut time to diagnose by [X%], only if measured]`,
    evidence: ['Dashboard screenshot and alert rule in the repository.', 'A short incident or debugging note that used the data.'],
    effort: 'Medium',
  }),
  ci: (s) => ({
    whyItMatters: `Automated checks are how teams keep main green; ${s} shows you can set them up.`,
    topics: ['Workflow triggers on push and pull request', 'Build, test and lint stages', 'Caching dependencies', 'Secrets in CI', 'Reading a failed run and fixing it'],
    concepts: `Learn ${s}: triggers, build and test stages, caching, secrets and debugging a failed run.`,
    proofProject: `Add a ${s} pipeline to one of your projects that builds, runs the tests and blocks a pull request when they fail.`,
    resumeAction: `Set up ${s} for [project] [how: build, test, checks on pull requests], [result: e.g. [N] failing changes caught before merge, only if measured]`,
    evidence: ['Pipeline config in the repository.', 'A pull request that the pipeline blocked and then passed.'],
    effort: 'Small',
  }),
  api_style: (s, role) => ({
    whyItMatters: `${role} interviews ask you to design ${s} endpoints and defend the choices: naming, errors, versioning and pagination.`,
    topics: [`${s} design: resources, naming and methods`, 'Status codes and error bodies', 'Validation, pagination and filtering', 'Versioning without breaking clients', 'Documenting the contract (OpenAPI or schema)'],
    concepts: `Learn ${s} design: resources and naming, errors and status codes, validation, pagination, versioning and documentation.`,
    proofProject: `Design and build a small ${s} API for one real resource with validation, consistent errors, pagination and a documented contract, plus tests for the error cases.`,
    resumeAction: `Designed [N] ${s} endpoints for [what] [how: validation, versioning, docs], [result: e.g. used by [N] clients, only if true]`,
    evidence: ['Published API contract (OpenAPI or schema) in the repository.', 'Tests covering error responses.'],
    effort: 'Medium',
  }),
  unit_testing: (s) => ({
    whyItMatters: `Tested code is a hiring signal, and the posting names ${s}.`,
    topics: ['Arrange, act, assert', 'Mocks and fakes: when to use each', 'Testing edge cases and failures', 'Test data and fixtures', 'Running tests in CI and reading coverage'],
    concepts: `Learn ${s}: test structure, mocking dependencies, edge and failure cases, fixtures, and running the suite in CI.`,
    proofProject: `Add ${s} tests to the main flows of one of your projects, including one failure case per flow, and run them in CI with coverage shown.`,
    resumeAction: `Wrote [N] ${s} tests for [project], [result: e.g. coverage from [X%] to [Y%] or [N] bugs caught, only if measured]`,
    evidence: ['Green CI run with the tests.', 'Coverage report or badge.'],
    effort: 'Small',
  }),
  iac: (s) => ({
    whyItMatters: `Teams keep infrastructure in code so it can be reviewed and rebuilt; ${s} is the tool named.`,
    topics: [`${s} basics: providers, resources and state`, 'Variables, outputs and modules', 'Plan before apply, and reviewing a plan', 'Remote state and locking', 'Destroying and recreating safely'],
    concepts: `Learn ${s}: resources and state, variables and modules, reviewing a plan, and remote state.`,
    proofProject: `Describe a small free-tier setup in ${s} (a bucket and a compute instance, or a container service), apply it, destroy it, and apply it again from scratch.`,
    resumeAction: `Provisioned [N] resources with ${s} [how: modules, remote state], [result: e.g. rebuilt the whole setup from scratch in one command, only if true]`,
    evidence: ['Configuration and a saved plan in the repository.', 'README with the apply and destroy steps.'],
    effort: 'Medium',
  }),
  nosql: (s) => ({
    whyItMatters: `The posting names ${s}; interviewers check that you design data around how it is read, not like a relational schema.`,
    topics: [`${s} data model and when it fits`, 'Designing documents or keys around queries', 'Indexes and their cost', 'Consistency and transactions in this store', 'Backups and limits'],
    concepts: `Learn ${s}: its data model, designing around access patterns, indexes, and its consistency rules.`,
    proofProject: `Model one feature of a project in ${s} around its three main queries, add the indexes they need, and explain the trade-off against a relational design.`,
    resumeAction: `Modelled [feature] in ${s} [how: access patterns, indexes], [result: e.g. queries under [X] ms on [N] records, only if measured]`,
    evidence: ['Repository with the data model and the queries.', 'README comparing it with a relational design.'],
    effort: 'Medium',
  }),
  build_tool: (s) => ({
    whyItMatters: `Teams expect you to build, test and package a project with ${s} without hand-holding.`,
    topics: [`${s} project structure and lifecycle`, 'Dependencies, scopes and version conflicts', 'Running tests and plugins', 'Multi-module builds', 'Reproducible builds in CI'],
    concepts: `Learn ${s}: the build lifecycle, dependency management, plugins, and multi-module projects.`,
    proofProject: `Split one of your projects into two ${s} modules with shared dependencies, run the tests through ${s}, and build it in CI.`,
    resumeAction: `Restructured [project] into [N] ${s} modules [how], [result: e.g. build time cut by [X%], only if measured]`,
    evidence: ['Build files in the repository.', 'A green CI build.'],
    effort: 'Small',
  }),
};

export function getSkillKind(skillId: string): SkillKind | undefined {
  return SKILL_KIND[skillId];
}

/** A complete plan for the skill's kind, or undefined when the skill has no kind. */
export function getKindPlaybook(skillId: string, canonical: string, roleTitle: string): CatalogEntry | undefined {
  const kind = SKILL_KIND[skillId];
  return kind ? KIND_TEMPLATES[kind](canonical, roleTitle) : undefined;
}
