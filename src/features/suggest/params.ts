// Weights and word lists for job-matched suggestions. These are HireFlow's own choices, checked with
// a run over 139 real job posts and 8 resumes; they never touch the Fit score.

export const SUGGEST_PARAMS = {
  /** How much each part of the match counts for a project. */
  project: { needs: 0.36, jobText: 0.22, role: 0.14, background: 0.18, level: 0.1 },
  /** Importance of a requirement by where the post puts it. */
  tag: { required: 1, preferred: 0.55, duties: 0.7 },
  /** How much a requirement still needs proof, by what the resume shows. */
  level: { missing: 1, contradicted: 1, learning: 1, listed: 0.8, project: 0.22, work: 0.08 },
  /** A project can only cover so much: this many of the post's biggest needs count as full marks. */
  needsForFullMarks: 4,
  /** A tool of the same kind (AWS for a post that asks for Azure) counts partly. */
  sameKindCredit: 0.5,
  /** Projects whose scores are this close are treated as equal. */
  tieWindow: 0.035,
  /** An intermediate project is offered to a student only when their resume already shows this share of its tools. */
  studentKnownShare: 0.25,
  /** Wider for students, who choose from the projects a beginner can finish, so classmates get different ones. */
  tieWindowStudent: 0.1,
  /** Below these a suggestion is not shown at all. */
  minProjectNeeds: 0.12,
  minProjectScore: 0.2,
  /** The same kind of work as the post, used only when fewer than three projects match it directly. */
  minNearbyScore: 0.12,
  /** When the job title is not one the library covers, only a strong match is shown. */
  minProjectScoreOtherFields: 0.4,
  /** Shared wording between the post and the project; lower means a different field altogether. */
  minSharedWords: 0,
  minSharedWordsOtherFields: 0.09,
  minCertificate: 0.14,
  minOpenSource: 0.2,
  /** Two open source projects come from different areas when the second scores at least this share of the best left. */
  otherAreaShare: 0.8,
  projects: 3,
  certificates: 2,
  openSource: 2,
} as const;

/** Job titles and the project tracks and certificate fields that belong to them. The first match counts. */
export const ROLE_FIELDS: ReadonlyArray<{ re: RegExp; tracks: readonly string[]; fields: readonly string[] }> = [
  { re: /\b(?:sdet|qa|quality (?:assurance|engineer|analyst)|test(?:ing|er)?|in test|automation test)\b/i, tracks: ['qa-sdet'], fields: ['Quality Engineering', 'Software Development'] },
  { re: /\b(?:\w*security|cyber\w*|soc|penetration|infosec|iam|identity)\b/i, tracks: ['security-cryptography'], fields: ['Cybersecurity'] },
  { re: /\b(?:sre|site reliab\w*|observability|production engineer)\b/i, tracks: ['sre-observability', 'cloud-devops'], fields: ['Cloud and DevOps'] },
  { re: /\b(?:help ?desk|service desk|(?:it|technical|desktop) support|system(?:s)? admin\w*|network (?:engineer|admin\w*)|linux)\b/i, tracks: ['cloud-devops', 'sre-observability'], fields: ['Cloud and DevOps', 'Cybersecurity'] },
  { re: /\b(?:devops|cloud|platform engineer|infrastructure|infra|kubernetes|release engineer)\b/i, tracks: ['cloud-devops', 'sre-observability'], fields: ['Cloud and DevOps'] },
  { re: /\b(?:mlops|ml platform|ai platform|inference)\b/i, tracks: ['mlops', 'genai-llm', 'machine-learning'], fields: ['AI and Machine Learning', 'Cloud and DevOps'] },
  { re: /\b(?:gen ?ai|llm|generative|applied ai|ai (?:engineer|architect|builder)|prompt)\b/i, tracks: ['genai-llm', 'mlops', 'machine-learning'], fields: ['AI and Machine Learning'] },
  { re: /\b(?:computer vision|image|perception)\b/i, tracks: ['computer-vision', 'machine-learning'], fields: ['AI and Machine Learning'] },
  { re: /\b(?:machine learning|ml|data scien\w*|decision scien\w*|quant\w*|ai science|research scien\w*)\b/i, tracks: ['machine-learning', 'mlops', 'data-engineering'], fields: ['AI and Machine Learning', 'Data and Analytics'] },
  { re: /\b(?:data engineer\w*|big data|etl|data platform|spark|hadoop|analytics engineer|data warehouse)\b/i, tracks: ['data-engineering'], fields: ['Data and Analytics', 'Cloud and DevOps'] },
  { re: /\b(?:data analyst|bi analyst|business intelligence|reporting analyst|product analy\w*|analytics|business analyst)\b/i, tracks: ['data-engineering', 'machine-learning'], fields: ['Data and Analytics', 'Product, Business, and Design'] },
  { re: /\b(?:android|ios|mobile|flutter|react native)\b/i, tracks: ['mobile-development'], fields: ['Mobile Development', 'Software Development'] },
  { re: /\b(?:front[- ]?end|web designer|web developer|ui (?:engineer|developer)|javascript developer)\b/i, tracks: ['fullstack-frontend'], fields: ['Software Development'] },
  { re: /\b(?:full[- ]?stack|mern|mean)\b/i, tracks: ['fullstack-frontend', 'backend-distributed'], fields: ['Software Development'] },
  { re: /\b(?:blockchain|web3|solidity|smart contract)\b/i, tracks: ['blockchain-web3', 'security-cryptography'], fields: ['Software Development'] },
  { re: /\b(?:database|dba|storage engine|query)\b/i, tracks: ['database-internals', 'data-engineering'], fields: ['Data and Analytics', 'Software Development'] },
  { re: /\b(?:payments?|fintech|billing)\b/i, tracks: ['fintech-payments', 'backend-distributed'], fields: ['Software Development', 'Finance and Economics'] },
  { re: /\b(?:embedded|firmware|kernel|compiler|systems? (?:programmer|software)|graphics|driver)\b/i, tracks: ['systems-performance', 'cs-fundamentals'], fields: ['Electronics and Embedded Systems', 'Software Development'] },
  { re: /\b(?:back[- ]?end|java|python|golang|go|node|\.net|dotnet|api|software|sde|developer|programmer|member of technical staff)\b/i, tracks: ['backend-distributed', 'database-internals', 'systems-performance', 'fintech-payments'], fields: ['Software Development', 'Cloud and DevOps'] },
];

/**
 * For a title the list above does not know ("Systems Engineer", "Graduate Engineer Trainee"): the field
 * its skills point to, as a title that is on the list. Other software work counts as "Software Engineer".
 */
export const FIELD_BY_KIND: Readonly<Record<string, string>> = {
  data_ml: 'Data Engineer', cloud_devops: 'Cloud Engineer', security: 'Security Engineer', frontend: 'Frontend Developer', mobile: 'Mobile Developer', embedded: 'Embedded Engineer',
};
export const SOFTWARE_KINDS: ReadonlySet<string> = new Set([...Object.keys(FIELD_BY_KIND), 'languages', 'backend', 'databases']);

/** Skills nearly every post and every project name: they say little about which project fits. */
export const COMMON_SKILLS: ReadonlySet<string> = new Set([
  'git', 'github', 'docker', 'docker_compose', 'linux', 'linux_cli', 'python', 'sql', 'npm', 'vscode', 'jira', 'postman',
  'communication_skills', 'performance_testing', 'code_quality_tools', 'scrum_agile', 'stakeholder_communication', 'dsa', 'oop',
]);

/** The taxonomy keeps some skills twice; one id is used for matching. */
export const SAME_SKILL: Readonly<Record<string, string>> = {
  jwt_auth: 'jwt', jwt_rbac: 'jwt', grpc_protobuf: 'grpc', transformers_hf: 'hugging_face', websockets_backend: 'websockets',
  pandas_numpy: 'pandas', event_driven: 'event_driven_architecture', graphql_lang: 'graphql',
  apache_airflow: 'airflow', etl_pipelines: 'etl', serverless_arch: 'serverless', linux_sysadmin: 'linux', linux_cli: 'linux',
  android_development: 'android_sdk', ios_development: 'ios_dev', database_query_optimization: 'sql_optimization',
};

/**
 * What some certificates cover, where the catalogue lists only their name or uses words that read as
 * another skill. The first id is the main subject.
 */
export const CERTIFICATE_SKILLS: Readonly<Record<string, readonly string[]>> = {
  'cert-cka': ['kubernetes', 'linux', 'cloud_networking'],
  'cert-snowpro-core': ['snowflake', 'data_warehousing', 'sql'],
  'cert-cysa': ['cybersecurity', 'siem_soc', 'vulnerability_management', 'threat_intelligence', 'security_log_analysis'],
  'cert-pentestplus': ['penetration_testing', 'vulnerability_management', 'cybersecurity'],
  'cert-ceh': ['penetration_testing', 'cybersecurity', 'network_security'],
  'cert-sc900': ['security_compliance', 'cybersecurity', 'azure', 'zero_trust'],
  'cert-ckad': ['kubernetes', 'docker', 'helm', 'application_deployment'],
  'cert-kcna': ['kubernetes', 'docker', 'monitoring_observability'],
  'cert-ccna': ['cisco_networking', 'tcp_ip', 'network_security', 'dns'],
  'cert-databricks-de': ['databricks', 'apache_spark', 'etl', 'data_lake', 'sql'],
  'cert-terraform-assoc': ['terraform', 'cloud_architecture'],
  'cert-pnpt': ['penetration_testing', 'windows_server_ad', 'network_security'],
  'istqb-ctfl-v4': ['manual_testing', 'unit_testing', 'api_testing'],
  'comptia-a-plus': ['windows_server_ad', 'tcp_ip', 'operating_systems'],
  'hubspot-inbound-marketing-certification': ['digital_marketing', 'email_marketing', 'content_writing'],
  'bloomberg-market-concepts': ['financial_analysis', 'market_research'],
  'cncf-cks': ['kubernetes', 'devsecops', 'security_compliance', 'vulnerability_management'],
};

/** Tools that do the same job: a project built with one can be built with another. */
export const SAME_KIND: ReadonlyArray<{ kind: string; ids: readonly string[] }> = [
  { kind: 'cloud', ids: ['aws', 'azure', 'gcp'] },
  { kind: 'SQL database', ids: ['postgresql', 'mysql', 'sql_server', 'oracle_db', 'sqlite'] },
  { kind: 'message queue', ids: ['kafka', 'rabbitmq'] },
  { kind: 'build pipeline', ids: ['github_actions', 'gitlab_ci', 'jenkins'] },
  { kind: 'frontend framework', ids: ['react', 'angular', 'vue'] },
  { kind: 'browser test tool', ids: ['playwright', 'cypress', 'selenium'] },
  { kind: 'BI tool', ids: ['power_bi', 'tableau'] },
  { kind: 'data warehouse', ids: ['snowflake', 'bigquery', 'redshift', 'databricks'] },
  { kind: 'deep learning library', ids: ['pytorch', 'tensorflow'] },
  { kind: 'server framework', ids: ['spring_boot', 'fastapi', 'django', 'flask', 'express', 'nestjs', 'aspnet_core', 'ruby_on_rails'] },
];

export const LANGUAGE_IDS: ReadonlySet<string> = new Set([
  'java', 'python', 'javascript', 'typescript', 'cpp', 'csharp', 'go', 'rust', 'kotlin', 'swift', 'c', 'r', 'php', 'ruby', 'scala', 'dart', 'lua',
]);

/** What kind of business the employer is, read from the post: gives the project real-looking data to use. */
export const INDUSTRIES: ReadonlyArray<{ id: string; re: RegExp; theme: string; tracks?: readonly string[] }> = [
  { id: 'payments', re: /\b(?:payments?|upi|wallet|merchant|lending|loans?|credit card|fintech|settlement|remittance)\b/gi, theme: 'payments: orders, refunds and settlements', tracks: ['fintech-payments'] },
  { id: 'banking', re: /\b(?:bank(?:ing)?|trading|securities|equit(?:y|ies)|hedge fund|asset management|capital markets)\b/gi, theme: 'bank accounts, trades or statements', tracks: ['fintech-payments'] },
  { id: 'insurance', re: /\b(?:insurance|insurer|underwriting|claims processing|polic(?:y|ies) holders?)\b/gi, theme: 'insurance policies and claims' },
  { id: 'commerce', re: /\b(?:e-?commerce|retail|marketplace|catalog(?:ue)?|storefront|shoppers?|grocery|quick commerce)\b/gi, theme: 'a shop: products, carts and orders' },
  { id: 'logistics', re: /\b(?:logistics|supply chain|warehouse|fleet|freight|shipments?|last[- ]mile|delivery partners?)\b/gi, theme: 'shipments, routes and delivery times' },
  { id: 'health', re: /\b(?:health(?:care|tech)|hospitals?|patients?|clinical|medical devices?|pharma(?:ceutical)?)\b/gi, theme: 'made-up patient visits and test results' },
  { id: 'education', re: /\b(?:ed-?tech|learners?|courses?|universit(?:y|ies) platform|online learning)\b/gi, theme: 'courses, students and quiz results' },
  { id: 'travel', re: /\b(?:travel|hotels?|flights?|airlines?|hospitality|bookings?)\b/gi, theme: 'trips, bookings and prices' },
  { id: 'media', re: /\b(?:streaming|video|music|games?|gaming|content creators?|advertis(?:ing|ers?)|ad ?tech)\b/gi, theme: 'videos, viewers and watch time' },
  { id: 'telecom', re: /\b(?:telecom|5g|network operators?|broadband|spectrum)\b/gi, theme: 'call records and network usage' },
  { id: 'automotive', re: /\b(?:automotive|vehicles?|electric vehicles?|autonomous driving|adas|oem)\b/gi, theme: 'vehicle sensor readings and trips' },
  { id: 'manufacturing', re: /\b(?:manufacturing|factory|plant operations|industrial|semiconductor|wafer)\b/gi, theme: 'machine readings from a factory line' },
  { id: 'energy', re: /\b(?:energy|solar|power grid|utilities|oil and gas|renewables?)\b/gi, theme: 'electricity use by hour and area' },
  { id: 'security', re: /\b(?:cyber ?security|threat (?:detection|intelligence)|security products?|zero trust)\b/gi, theme: 'login and network logs with a few made-up attacks', tracks: ['security-cryptography'] },
  { id: 'hr', re: /\b(?:recruit(?:ing|ment) platform|payroll|hr ?tech|workforce management)\b/gi, theme: 'job applications and interview stages' },
];

/** For posts outside the project library: what one person can make to show the skill, by kind of skill. */
export const PROOF_BY_KIND: Readonly<Record<string, string>> = {
  product_analytics: 'a short report on a public dataset: the question, the chart that answers it, and what you would do next',
  data_ml: 'a notebook on a public dataset with the steps, the result and one honest limit',
  design_ux: 'a case study of one screen: the problem, two versions, what five people said, and the final design',
  business_ops: 'a filled-in worksheet or process map for a made-up company, with the numbers and your decision',
  core_engineering: 'a drawing or model with the calculation behind it and one change you made because of the result',
  embedded: 'a small working circuit or simulation with the wiring diagram, the code and a short video',
  security: 'a write-up of one attack or alert: what happened, how you found it, and how to stop it',
  architecture: 'a one-page design with the options you compared and why you chose one',
  default: 'one finished sample of this work with a one-page note: what you did, how, and the result',
};
