export interface CorpusResume {
  id: string;
  label: string;
  level: 'fresher' | '1-3y' | 'mid' | 'senior' | 'lead' | 'career_changer' | 'gap';
  domain: string;
  text: string;
}

export const CORPUS_RESUMES: CorpusResume[] = [
  {
    id: 'r01_fresher_backend_trainee',
    label: 'Fresher backend with trainee + personal/academic projects (singular headings)',
    level: 'fresher',
    domain: 'backend',
    text: `KAVYA RAO
kavya.rao@example.test | +91 90000 11101 | github.com/kavyarao-dev

Summary
Computer science graduate with structured backend training and independent project work.

Experience
Graduate Engineer Trainee — Apex Learning Labs
January 2026 – June 2026
- Completed a six-month structured training programme in Java and Spring Boot.
- Practised debugging, unit testing and API validation using Postman under mentor supervision.
- Designed basic relational database tables and performed CRUD operations using SQL.
- Explicitly no independent production deployment.

Personal Project
TaskPulse — Personal Backend Project
April 2026 – September 2026
- Independently built a task tracker with Java 17, Spring Boot, PostgreSQL, and Git.
- Used PostgreSQL for relational data storage, including users, tasks, and audit logs.
- Implemented database indexing on high-traffic query columns.
- Reduced p95 API response time from 420 ms to 280 ms in controlled testing under 100 concurrent requests.
- Deployed a publicly accessible demonstration version using Render and tested by 35 volunteer student users.

Additional Exposure
GradeBook — Academic Project (August 2025 – November 2025)
- Built with Python and SQLite for coursework.

Education
B.Tech in Computer Science, Example Institute of Technology (2021 – 2025)

Skills
Java, Spring Boot, PostgreSQL, SQL, Python, Git, REST APIs, Unit Testing`,
  },
  {
    id: 'r02_junior_fullstack_present',
    label: '1-3y fullstack present-tense role (pipe-separated)',
    level: '1-3y',
    domain: 'fullstack',
    text: `Alex Chen
alex.chen@example.test | 555-0101 | San Francisco, CA

PROFESSIONAL SUMMARY
Fullstack software developer building React and Node.js applications.

EXPERIENCE
Junior Web Developer | Startify Inc | 2023 - Present
- Build customer dashboard using React, TypeScript, and Tailwind CSS.
- Implement REST APIs in Node.js and Express with PostgreSQL database.
- Write automated unit tests in Jest achieving 85% code test coverage.

EDUCATION
B.S. in Computer Science | State University | 2019 - 2023

SKILLS
React, TypeScript, Node.js, Express, PostgreSQL, Jest, Git`,
  },
  {
    id: 'r03_mid_backend_messaging',
    label: 'Mid backend with distributed messaging, retries, idempotency, async',
    level: 'mid',
    domain: 'backend',
    text: `ROHAN VERMA
rohan.verma@example.test | +91 90000 11103

Work History
Backend Engineer — FinStream Systems
March 2022 – Present
- Built asynchronous event consumers using Kafka and RabbitMQ with dead-letter queues.
- Implemented exponential backoff retry policies and idempotency keys for payment webhooks.
- Managed PostgreSQL and Redis caching layers handling 12,000 requests/min.
- Deployed containerized services to AWS ECS using Docker and GitHub Actions.

Selected Work
OrderRelay (2021 – 2022)
- Engineered non-blocking background workers processing async invoice jobs.

Skills
Java, Go, Kafka, RabbitMQ, PostgreSQL, Redis, Docker, AWS, Git`,
  },
  {
    id: 'r04_senior_backend_title_first',
    label: 'Senior backend title-then-company with ### sub-headings',
    level: 'senior',
    domain: 'backend',
    text: `# Nisha Kapoor
nisha.kapoor@example.test | linkedin.com/in/nishakapoor-test

## Summary
Senior backend engineer with 7 years of production architecture experience.

## Experience
### Senior Software Engineer — CloudScale Corp (2020 – Present)
Tech: Go, Kubernetes, PostgreSQL, gRPC, Terraform
- Architected multi-region gRPC services with 99.99% uptime across 40M daily requests.
- Reduced p99 query latency from 180 ms to 45 ms via partitioning and read replicas.
- No downtime during migration of 12TB PostgreSQL cluster.

### Software Engineer — DataBridge Ltd (2018 – 2020)
Tech: Python, Django, MySQL, Redis, Docker
- Built internal billing APIs and automated CI/CD pipelines.

## Education
B.E. Computer Science, 2014 – 2018`,
  },
  {
    id: 'r05_lead_platform_sre',
    label: 'Lead DevOps/SRE with markdown headings and company-then-title',
    level: 'lead',
    domain: 'devops',
    text: `# Vikram Joshi
vikram.joshi@example.test

## Work History
**InfraCore Technologies** | Principal SRE Lead | 2019 - Present
- Led a 9-engineer reliability team owning Kubernetes clusters across AWS and GCP.
- Implemented Prometheus, Grafana, and OpenTelemetry alerting reducing MTTR by 45%.
- Automated infrastructure provisioning with Terraform and ArgoCD GitOps workflows.

**NetPulse Systems** | Senior DevOps Engineer | 2016 - 2019
- Built Jenkins CI/CD pipelines and containerized 35 microservices with Docker.

## Skills
Kubernetes, Docker, AWS, GCP, Terraform, Prometheus, Grafana, CI/CD, Linux, Python`,
  },
  {
    id: 'r06_frontend_react_perf',
    label: 'Mid frontend with composite web performance evidence',
    level: 'mid',
    domain: 'frontend',
    text: `MEERA SHARMA
meera.sharma@example.test

Summary
Frontend engineer focused on React, TypeScript, and web performance optimization.

Experience
Frontend Engineer | PixelCraft | 2022 - Present
- Implemented route-level code splitting, lazy loading, and bundle tree-shaking in React and Vite.
- Reduced Largest Contentful Paint (LCP) from 3.4s to 1.6s and cut JS bundle size by 38%.
- Built accessible design-system components in TypeScript and Tailwind CSS with WCAG AA compliance.
- Wrote Playwright end-to-end tests and React Testing Library unit specs.

Skills
React, TypeScript, JavaScript, HTML, CSS, Tailwind CSS, Playwright, Vite, Git`,
  },
  {
    id: 'r07_data_engineer_pipelines',
    label: 'Mid data engineer with ETL, Spark, Airflow, data quality',
    level: 'mid',
    domain: 'data',
    text: `ARJUN NAIR
arjun.nair@example.test

EXPERIENCE
Data Engineer | BigQuery Labs | 2022 - Present
- Designed batch and streaming ETL pipelines using Apache Spark and Kafka processing 4TB daily.
- Orchestrated 30+ Airflow DAGs with schema validation, deduplication, and automated data quality checks.
- Optimized SQL warehouse models in Snowflake cutting query costs by 28%.

SKILLS
Python, SQL, Apache Spark, Airflow, Kafka, Snowflake, dbt, Git`,
  },
  {
    id: 'r08_ml_engineer_deployment',
    label: 'Mid ML engineer with model serving, monitoring, drift',
    level: 'mid',
    domain: 'ml',
    text: `DIVYA MENON
divya.menon@example.test

Work History
ML Engineer — VisionMetric AI (2022 – Present)
- Trained gradient-boosted and PyTorch ranking models improving NDCG by 11%.
- Containerized inference endpoints using FastAPI and Docker with p95 latency under 40ms.
- Implemented feature-drift monitoring and automated model evaluation gates before rollout.

Skills
Python, PyTorch, scikit-learn, FastAPI, Docker, SQL, MLflow, Git`,
  },
  {
    id: 'r09_mobile_ios_swift',
    label: '1-3y mobile iOS engineer (reused from golden pairs)',
    level: '1-3y',
    domain: 'mobile',
    text: `Priya Sharma | priya@example.test | iOS Engineer
SUMMARY: iOS software engineer with experience developing consumer mobile apps in Swift and SwiftUI.
EXPERIENCE:
Mobile Developer | Appify Studios | 2023 - Present
- Architected native iOS features using Swift and SwiftUI, serving 120k daily active users.
- Integrated Apple Core Data and URLSession for background networking.
SKILLS:
Swift, SwiftUI, Objective-C, Xcode, Git, iOS SDK`,
  },
  {
    id: 'r10_qa_automation_engineer',
    label: 'Mid QA automation engineer',
    level: 'mid',
    domain: 'qa',
    text: `SANJAY KULKARNI
sanjay.kulkarni@example.test

Experience
QA Automation Engineer — TestGrid Solutions
May 2021 – Present
- Built automated UI and API regression suites using Playwright, Cypress, and Postman.
- Integrated test execution into GitHub Actions CI/CD blocking merges on flaky or failing assertions.
- Managed bug triage and test coverage reporting across 14 microservices.

Skills
Playwright, Cypress, Selenium, JavaScript, TypeScript, Postman, CI/CD, Git`,
  },
  {
    id: 'r11_security_appsec_engineer',
    label: 'Senior security / AppSec engineer',
    level: 'senior',
    domain: 'security',
    text: `ANANYA DESAI
ananya.desai@example.test

Experience
Senior Application Security Engineer | ShieldVault | 2020 - Present
- Conducted threat modeling, SAST/DAST scanning, and code audits for Go and Node.js services.
- Remediated OWASP Top 10 vulnerabilities and implemented OAuth2/JWT token hardening.
- Built automated secret scanning and dependency vulnerability gates in CI/CD.

Skills
AppSec, OWASP, SAST, DAST, OAuth2, JWT, Threat Modeling, Python, Go, Kubernetes`,
  },
  {
    id: 'r12_career_changer_non_cs',
    label: 'Career changer from mechanical to software',
    level: 'career_changer',
    domain: 'backend',
    text: `RAHUL BHATT
rahul.bhatt@example.test

Summary
Former mechanical design engineer transitioning into Python backend development.

Experience
Mechanical Design Engineer | AutoTech Manufacturing | 2020 - 2024
- Created CAD assemblies and tolerance analyses for automotive brackets.
- Automated Excel BOM reports using basic VBA scripts.

Personal Project
LibraryAPI (2024)
- Built a small REST API using Python, FastAPI, and SQLite.

Education
B.Tech in Mechanical Engineering, 2016 - 2020

Skills
Python, FastAPI, SQLite, SQL, Git`,
  },
  {
    id: 'r13_gap_in_employment',
    label: 'Mid engineer with 14-month employment gap',
    level: 'gap',
    domain: 'backend',
    text: `TARUN GUPTA
tarun.gupta@example.test

Experience
Backend Developer | RetailPulse | Jan 2023 – Present
- Maintained Java Spring Boot order services and MySQL schemas.

Software Engineer | WebCart | Jan 2020 – Oct 2021
- Developed REST endpoints in Java and wrote JUnit integration tests.

Skills
Java, Spring Boot, MySQL, JUnit, Git`,
  },
  {
    id: 'r14_overlapping_dates_parttime',
    label: 'Overlapping employment dates (full-time + concurrent freelance)',
    level: '1-3y',
    domain: 'fullstack',
    text: `NEHA VERMA
neha.verma@example.test

Experience
Full Stack Developer | CoreApps | Jan 2023 – Dec 2024
- Built React frontend modules and Node.js APIs backed by PostgreSQL.

Freelance Web Consultant | Self-Employed | Jun 2023 – Jun 2024
- Delivered marketing sites in Next.js and Tailwind CSS for 3 local clients.

Skills
React, Next.js, Node.js, TypeScript, PostgreSQL, Tailwind CSS`,
  },
  {
    id: 'r15_negation_and_learning_only',
    label: 'Explicit negation, learning, and positive control statements',
    level: '1-3y',
    domain: 'backend',
    text: `AMAN TIWARI
aman.tiwari@example.test

Experience
Junior Java Developer | ByteWorks | 2023 – Present
- Built REST APIs in Java and Spring Boot with PostgreSQL.
- No professional Kubernetes experience; currently learning Docker and Terraform through tutorials.
- Familiar with AWS through online coursework, never used AWS in production.
- Achieved zero downtime during database migration with no more than 2 retries per batch.

Skills
Java, Spring Boot, PostgreSQL, Docker, Kubernetes, AWS, Terraform`,
  },
  {
    id: 'r16_keyword_stuffed_variant',
    label: 'Keyword-stuffed resume with minimal real bullet depth',
    level: 'fresher',
    domain: 'backend',
    text: `ROHIT MALHOTRA
rohit.malhotra@example.test

Summary
Motivated engineer with exposure to Java, Python, Go, Rust, Kubernetes, Docker, AWS, GCP, Azure, Kafka, Redis, PostgreSQL, MongoDB, GraphQL, React, Angular, Terraform, Jenkins.

Skills
Java, Python, Go, Rust, Kubernetes, Docker, AWS, GCP, Azure, Kafka, Redis, PostgreSQL, MongoDB, GraphQL, React, Angular, Terraform, Jenkins, CI/CD, Microservices

Projects
Todo App
- Built a simple todo list app in HTML and CSS.`,
  },
  {
    id: 'r17_missing_headings_plain',
    label: 'Plain text resume with missing standard headings',
    level: '1-3y',
    domain: 'backend',
    text: `Simran Kaur
simran.kaur@example.test | +91 90000 11117

Software Engineer at BrightPay (2023 - Present)
- Developed Python FastAPI services and PostgreSQL queries for settlement reports.
- Wrote pytest unit tests and maintained Dockerfiles for local dev.

B.Tech Computer Science, 2019 - 2023
Python, FastAPI, PostgreSQL, pytest, Docker, Git`,
  },
  {
    id: 'r18_projects_mixed_with_jobs',
    label: 'Projects mixed inside Experience section',
    level: '1-3y',
    domain: 'fullstack',
    text: `KABIR MEHTA
kabir.mehta@example.test

Experience
Software Developer | FinEdge | Feb 2023 – Present
- Built React dashboards and Express APIs with MongoDB.

Personal Project: ChatRelay (Jan 2022 – Dec 2022)
- Built a WebSocket chat app in Node.js and Redis for learning.

Skills
React, Node.js, Express, MongoDB, Redis, WebSockets, Git`,
  },
  {
    id: 'r19_very_short_resume',
    label: 'Very short resume (~38 words)',
    level: 'fresher',
    domain: 'backend',
    text: `Pooja Nair
pooja.nair@example.test
Summary: Recent computer science graduate seeking an entry-level backend software engineering role.
Education: B.Sc. Computer Science (2025).
Projects: Built a Python CLI expense calculator using SQLite and Git.
Skills: Python, SQL, SQLite, Git.`,
  },
  {
    id: 'r20_very_long_senior_resume',
    label: 'Very long senior multi-role resume (500+ words)',
    level: 'senior',
    domain: 'backend',
    text: `SIDDHARTH RAO
siddharth.rao@example.test | +91 90000 11120 | github.com/siddharthrao-test

EXECUTIVE SUMMARY
Staff-level backend and distributed systems engineer with 9+ years of experience designing fault-tolerant financial ledgers, event-driven streaming pipelines, and multi-region cloud infrastructure on AWS and Kubernetes.

WORK HISTORY
Staff Software Engineer | PayMatrix Global | Jan 2022 – Present
- Architected high-throughput settlement engine in Go and Kafka processing 85,000 events per second across 12 partitions.
- Designed idempotent consumer workers with exponential backoff retry and dead-letter queues to guarantee exactly-once ledger posting.
- Reduced p99 API latency from 240 ms to 55 ms by introducing Redis cluster caching and PostgreSQL read replicas.
- Automated canary deployments and rollback gates on Kubernetes (EKS) using ArgoCD, Helm, and Prometheus SLO alerts.
- Mentored 14 backend engineers and led architecture review boards across 4 product squads.

Senior Software Engineer | CommercePulse | Jun 2019 – Dec 2021
- Migrated monolithic Java Spring Boot checkout service into 6 domain microservices with gRPC contracts.
- Implemented distributed tracing using OpenTelemetry and Jaeger across 18 production services.
- Eliminated 99% of transient checkout failures by introducing circuit breakers and connection pooling in PostgreSQL.
- Built Terraform modules for VPC, RDS, ElastiCache, and IAM least-privilege policies on AWS.

Software Engineer | WebScale India | Jul 2016 – May 2019
- Developed Python and Django REST APIs serving 2M monthly active users.
- Optimized SQL analytical queries and composite indexes, cutting nightly batch runtime from 4 hours to 38 minutes.
- Wrote comprehensive unit and integration test suites using pytest and Testcontainers reaching 88% coverage.

PROJECTS
OpenLedger CLI — Open Source (2021 – Present)
- Created an open-source double-entry verification CLI in Go with 450+ GitHub stars.

EDUCATION
B.Tech in Computer Science and Engineering | National Institute of Technology | 2012 – 2016

TECHNICAL SKILLS
Go, Java, Python, Spring Boot, Kafka, RabbitMQ, PostgreSQL, Redis, Docker, Kubernetes, AWS, Terraform, Prometheus, OpenTelemetry, gRPC, Git, CI/CD`,
  },
  {
    id: 'r21_rust_systems_engineer',
    label: 'Mid Rust/C++ systems engineer (reused from golden pairs)',
    level: 'mid',
    domain: 'backend',
    text: `Karan Patel | karan@example.test | Systems Developer
SUMMARY: Systems programmer building memory-safe infrastructure services in Rust and C++.
EXPERIENCE:
Systems Engineer | CoreByte | 2022 - Present
- Engineered high-throughput networking proxy in Rust with zero memory allocations in hot path.
- Developed low-latency IPC queues in C++ achieving sub-millisecond latencies.
SKILLS:
Rust, C++, Linux, Concurrency, Git`,
  },
  {
    id: 'r22_embedded_firmware',
    label: 'Fresher/1y embedded firmware (reused from golden pairs)',
    level: '1-3y',
    domain: 'embedded',
    text: `Siddharth Verma | siddharth@example.test | ECE Engineer
SUMMARY: Electronics and Communication engineer with experience in firmware and microcontrollers.
EDUCATION: B.Tech in Electronics and Communication Engineering | 2020 - 2024
EXPERIENCE:
Firmware Intern | IoTronics | 2023 - 2024
- Programmed ARM Cortex microcontrollers using C and FreeRTOS for sensor telemetry.
- Implemented UART, I2C, and SPI peripheral drivers with DMA support.
SKILLS:
C, Embedded C, FreeRTOS, UART, I2C, SPI, Git`,
  },
  {
    id: 'r23_title_case_tech_per_entry',
    label: 'Title Case headings with per-entry Technologies lines',
    level: 'mid',
    domain: 'fullstack',
    text: `Elena Vance
elena.vance@example.test

Professional Summary
Full-stack engineer experienced in TypeScript, React, and GraphQL.

Work History
Full Stack Engineer, NovaCloud (2021 - Present)
Technologies: TypeScript, React, Node.js, GraphQL, PostgreSQL, Docker
- Built GraphQL federation gateway serving 15M monthly queries.
- Improved frontend bundle load time by 32% via lazy route splitting.

Frontend Developer, BrightApps (2019 - 2021)
Technologies: JavaScript, React, Redux, Jest
- Implemented reusable form validation library and Jest test suite.`,
  },
  {
    id: 'r24_internship_only_candidate',
    label: 'Fresher with 2 internships (6m total) and zero FTE',
    level: 'fresher',
    domain: 'backend',
    text: `ADITYA SHARMA
aditya.sharma@example.test | Bengaluru, India

EDUCATION
B.Tech in Computer Science | 2022 - 2026

EXPERIENCE
Software Engineering Intern | Groww Labs | May 2025 - July 2025
- Engineered real-time transaction ledger processing 15,000 requests/minute using Go and Kafka.
- Reduced PostgreSQL query latency by 38% through composite indexing.

Backend Intern | QuickShip | Dec 2024 - Feb 2025
- Built Node.js webhooks and Redis rate-limiter prototype.

SKILLS
Go, Kafka, PostgreSQL, Node.js, Redis, Docker, Git`,
  },
  {
    id: 'r25_positive_control_negation_phrases',
    label: 'Mid SRE with positive-control "no ..." metrics',
    level: 'mid',
    domain: 'devops',
    text: `DEEPAK IYER
deepak.iyer@example.test

Experience
Site Reliability Engineer | VaultCloud | 2021 – Present
- Executed zero-downtime Kubernetes upgrades with no customer-facing outage across 12 clusters.
- Enforced circuit breakers with no more than 2 retries and sub-50ms p95 failover.
- Deployed monitoring dashboards in Prometheus and Grafana on AWS EKS.

Skills
Kubernetes, Docker, AWS, Prometheus, Grafana, Terraform, Go`,
  },
  {
    id: 'r26_data_analyst_sql_bi',
    label: '1-3y data analyst (SQL, Python, Tableau)',
    level: '1-3y',
    domain: 'data',
    text: `MEERA NAIR
meera.nair@example.test

SUMMARY
Data analyst focused on SQL reporting, Python analytics, and BI dashboards.

EXPERIENCE
Data Analyst | StatCorp | 2023 - Present
- Built automated SQL and Python cohort reporting pipelines reducing manual reporting by 6 hours/week.
- Created executive revenue dashboards in Tableau and Excel.

SKILLS
Python, SQL, Tableau, Excel, Statistics`,
  },
];
