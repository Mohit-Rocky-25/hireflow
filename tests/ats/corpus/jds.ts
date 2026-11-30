export interface CorpusJd {
  id: string;
  label: string;
  domain: string;
  expectedTitleContains?: string;
  expectedLevel?: string;
  text: string;
}

export const CORPUS_JDS: CorpusJd[] = [
  {
    id: 'jd01_generic_heading_job_description',
    label: 'Generic "Job Description" heading + explicit Level + years range',
    domain: 'backend',
    expectedTitleContains: 'Backend Software Engineer',
    expectedLevel: 'mid',
    text: `Job Description
Seniority / Level: Mid-Level
Position: Backend Software Engineer — Core Platform
Experience: 2-4 years

Mandatory Requirements:
- Java AND Spring Boot
- PostgreSQL OR MySQL
- REST APIs and Git

Preferred Qualifications:
- Kafka
- Docker OR Kubernetes`,
  },
  {
    id: 'jd02_generic_heading_job_posting',
    label: 'Generic "Job Posting" heading + subtitle after dash',
    domain: 'backend',
    expectedTitleContains: 'Senior Backend Engineer',
    expectedLevel: 'senior',
    text: `Job Posting
Senior Backend Engineer — Distributed Payments
Location: Bengaluru, India
Experience: 5+ years

Requirements:
- Go OR Java
- Distributed systems and messaging (Kafka or RabbitMQ)
- PostgreSQL and Redis
- Kubernetes and AWS`,
  },
  {
    id: 'jd03_generic_heading_position',
    label: 'Generic "Position:" label + fresher campus JD',
    domain: 'backend',
    expectedTitleContains: 'Graduate Backend Engineer',
    expectedLevel: 'entry',
    text: `Position: Graduate Backend Engineer — Vertex Digital Systems
Experience: 0-1 years
Fresh graduates and candidates with academic projects, personal projects, internships or structured training are welcome.

Mandatory Requirements:
- Java AND Spring Boot
- PostgreSQL OR MySQL
- REST APIs and HTTP fundamentals
- Git and unit testing

Preferred Qualifications:
- Docker OR Kubernetes
- AWS OR Microsoft Azure
- Application deployment and monitoring`,
  },
  {
    id: 'jd04_seniority_only_in_title',
    label: 'Seniority only in title (no explicit Level or years)',
    domain: 'devops',
    expectedTitleContains: 'Lead Site Reliability Engineer',
    expectedLevel: 'lead',
    text: `Lead Site Reliability Engineer
We are hiring an engineer to scale our multi-cloud platform.

Required:
- Kubernetes and Docker
- Terraform and AWS OR GCP
- Prometheus and Grafana monitoring
- CI/CD automation`,
  },
  {
    id: 'jd05_explicit_job_level_line',
    label: 'Explicit Job Level line overriding vague title',
    domain: 'frontend',
    expectedTitleContains: 'Frontend Engineer',
    expectedLevel: 'senior',
    text: `Frontend Engineer
Job Level: Senior
Experience: 5-7 years

Required Skills:
- React and TypeScript
- Web performance optimization (code splitting, lazy loading, bundle optimization)
- Playwright OR Cypress testing

Nice to have:
- Next.js and GraphQL`,
  },
  {
    id: 'jd06_paragraph_style_no_bullets',
    label: 'Paragraph-style JD with zero bullets',
    domain: 'backend',
    expectedTitleContains: 'Python Backend Developer',
    text: `Python Backend Developer
We are looking for a Python Backend Developer with 2 to 3 years of experience building REST APIs using FastAPI or Flask backed by PostgreSQL and Redis. Familiarity with Docker and Git is expected, and experience with AWS is nice to have.`,
  },
  {
    id: 'jd07_bullet_only_jd',
    label: 'Bullet-only JD after role line',
    domain: 'fullstack',
    expectedTitleContains: 'Full Stack Engineer',
    text: `Full Stack Engineer (1-3 years)
- React and TypeScript
- Node.js and Express
- PostgreSQL
- Jest or Playwright
- Docker (preferred)`,
  },
  {
    id: 'jd08_nice_to_have_only_skills',
    label: 'JD mentioning Kubernetes and GraphQL only as nice-to-have',
    domain: 'fullstack',
    expectedTitleContains: 'Web Application Engineer',
    text: `Web Application Engineer
Experience: 1-3 years

Must Have:
- TypeScript and React
- Node.js and PostgreSQL
- Git

Nice to Have:
- Kubernetes
- GraphQL
- Terraform`,
  },
  {
    id: 'jd09_data_engineer_etl',
    label: 'Mid Data Engineer JD with pipeline & quality skills',
    domain: 'data',
    expectedTitleContains: 'Data Engineer',
    expectedLevel: 'mid',
    text: `Data Engineer — Analytics Platform
Level: Mid
Experience: 2-4 years

Mandatory:
- Python and SQL
- Apache Spark
- Airflow AND data quality validation
- Snowflake OR BigQuery

Preferred:
- Kafka and dbt`,
  },
  {
    id: 'jd10_ml_engineer_serving',
    label: 'Mid ML Engineer JD with model deployment',
    domain: 'ml',
    expectedTitleContains: 'Machine Learning Engineer',
    expectedLevel: 'mid',
    text: `Machine Learning Engineer
Experience: 2-4 years

Requirements:
- Python and PyTorch OR TensorFlow
- Model deployment and serving (FastAPI, Docker)
- SQL and MLflow

Preferred:
- Kubernetes`,
  },
  {
    id: 'jd11_mobile_ios_developer',
    label: 'iOS Mobile Developer JD',
    domain: 'mobile',
    expectedTitleContains: 'iOS Application Developer',
    text: `iOS Application Developer
Experience: 1-3 years

Requirements:
- Strong experience with Swift and SwiftUI
- iOS SDK and Git

Preferred:
- Flutter OR Kotlin`,
  },
  {
    id: 'jd12_qa_automation_engineer',
    label: 'QA Automation Engineer JD',
    domain: 'qa',
    expectedTitleContains: 'QA Automation Engineer',
    text: `QA Automation Engineer
Experience: 2-4 years

Requirements:
- Playwright OR Cypress
- API testing with Postman
- CI/CD integration and Git

Nice to have:
- TypeScript`,
  },
  {
    id: 'jd13_appsec_engineer',
    label: 'Senior Application Security Engineer JD',
    domain: 'security',
    expectedTitleContains: 'Senior Application Security Engineer',
    expectedLevel: 'senior',
    text: `Senior Application Security Engineer
Experience: 4+ years

Requirements:
- OWASP Top 10 and Threat Modeling
- SAST AND DAST
- OAuth2 and JWT security
- Python OR Go

Preferred:
- Kubernetes`,
  },
  {
    id: 'jd14_junior_frontend_fresher',
    label: 'Junior Frontend Engineer JD (0-2 years)',
    domain: 'frontend',
    expectedTitleContains: 'Junior Frontend Developer',
    expectedLevel: 'entry',
    text: `Junior Frontend Developer
Experience: 0-2 years

Requirements:
- React and TypeScript OR JavaScript
- HTML, CSS, Tailwind CSS
- Git

Preferred:
- Jest or Playwright`,
  },
  {
    id: 'jd15_staff_distributed_systems',
    label: 'Staff / Principal Distributed Systems JD',
    domain: 'backend',
    expectedTitleContains: 'Staff Software Engineer',
    expectedLevel: 'lead',
    text: `Staff Software Engineer — Distributed Ledger
Experience: 7-10 years

Requirements:
- Go OR Java
- Distributed systems, Kafka, and PostgreSQL
- Redis, Kubernetes, and AWS
- Prometheus or OpenTelemetry observability`,
  },
  {
    id: 'jd16_async_backend_messaging',
    label: 'Backend JD emphasizing asynchronous processing & messaging',
    domain: 'backend',
    expectedTitleContains: 'Backend Engineer',
    text: `Backend Engineer — Messaging & Async Workflows
Experience: 2-5 years

Mandatory:
- Asynchronous processing
- Kafka OR RabbitMQ
- PostgreSQL and Redis
- Docker`,
  },
  {
    id: 'jd17_embedded_firmware',
    label: 'Embedded Firmware Engineer JD',
    domain: 'embedded',
    expectedTitleContains: 'Embedded Firmware Engineer',
    text: `Embedded Firmware Engineer
Experience: 0-2 years

Requirements:
- C or Embedded C
- FreeRTOS and microcontroller drivers (UART, I2C, SPI)
- Git`,
  },
  {
    id: 'jd18_data_analyst_bi',
    label: 'Data Analyst JD',
    domain: 'data',
    expectedTitleContains: 'Data Analyst',
    text: `Data Analyst
Experience: 1-3 years

Requirements:
- SQL and Python
- Tableau OR Power BI

Preferred:
- Statistics`,
  },
  {
    id: 'jd19_devops_cloud_release',
    label: 'DevOps & Release Engineer JD',
    domain: 'devops',
    expectedTitleContains: 'DevOps Engineer',
    text: `DevOps Engineer
Experience: 2-4 years

Requirements:
- Application deployment and release automation
- Docker and Kubernetes
- AWS OR GCP
- CI/CD pipelines and Terraform`,
  },
  {
    id: 'jd20_or_alternatives_heavy',
    label: 'JD with multiple OR alternatives',
    domain: 'backend',
    expectedTitleContains: 'Software Engineer',
    text: `Software Engineer (Backend)
Experience: 1-3 years

Requirements:
- Python OR Go OR Java
- PostgreSQL OR MySQL
- Redis OR Memcached
- Docker OR Kubernetes
- AWS OR Azure OR GCP`,
  },
  {
    id: 'jd21_generic_about_the_role_header',
    label: 'Generic "About the Role" heading before actual title',
    domain: 'backend',
    expectedTitleContains: 'Backend Engineer',
    text: `About the Role
Role: Backend Engineer
Level: Junior
Experience: 1-2 years

Requirements:
- Java and Spring Boot
- PostgreSQL and Git`,
  },
];
