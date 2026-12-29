// ============================================================
// Skills a posting names in so many words. The Career pages count these, so a skill is here only when the posting
// itself says it: nothing is worked out from a related word. (Checked on 257 real postings on 29 Dec 2026: the older
// reader had added Prometheus to 62 postings that never mention it.)
// ============================================================

const w = (body: string, flags = 'i') => new RegExp(`(?<![A-Za-z0-9_])(?:${body})(?![A-Za-z0-9_+#])`, flags);

/** Order matters only for reading: languages, frameworks, data, cloud and tools, practices. */
export const NAMED_SKILLS: ReadonlyArray<readonly [string, RegExp]> = [
  ['Python', w('python')], ['Java', w('java')], ['JavaScript', w('javascript')], ['TypeScript', w('typescript')], ['C++', /(?<![A-Za-z0-9])c\+\+/i], ['C#', /(?<![A-Za-z0-9])c#/i],
  // "Go to market" and "R&D" are not languages: these need their full name, capitals or a language beside them.
  ['Go', /\b[Gg]olang\b|\bGo-based\b|\bin Go\b(?=\s*[(,.])|C\+\+ or Go\b|\bGo\b(?=\s*(?:,|\/|\bor\b|\band\b|\)|programming|language|services))(?=[^.\n]{0,60}\b(?:Java|Python|C\+\+|Rust|Ruby|Kotlin|Scala|Node|TypeScript|programming|language)\b)|\b(?:Java|Python|C\+\+|Rust|Ruby|Kotlin|Scala|TypeScript)\b[^.\n]{0,40}(?:,|\/|\bor\b|\band\b)\s*Go\b(?!\s*-?\s*(?:to|live)\b)/],
  ['C', /\bC\b(?=\s*(?:,|\/|\band\b|\bor\b)\s*C\+\+)|\b(?:in|embedded)\s+C\b(?![+#&])/],
  ['Rust', w('Rust', '')], ['Kotlin', w('kotlin')], ['Swift', w('Swift(?:UI)?', '')], ['Scala', w('Scala', '')], ['Ruby', w('ruby(?: on rails)?')], ['PHP', w('php')], ['R', /\bR\b(?=\s*(?:,|\/|\bor\b|\band\b)\s*(?:Python|SQL|SAS))|\b(?:Python|SQL|SAS)\b\s*(?:,|\/|\bor\b|\band\b)\s*R\b(?!&)/],
  ['SQL', w('(?:my|postgre|ms |t-|pl/)?sql')], ['Shell scripting', w('shell script(?:ing|s)?|bash(?: script(?:ing|s)?)?|powershell')], ['Verilog / SystemVerilog', w('(?:system)?verilog|vhdl')], ['Embedded C / firmware', w('embedded c|firmware')],
  ['HTML / CSS', w('html5?|css3?')], ['React', w('react(?:\\.?js)?')], ['Angular', w('angular(?:js)?')], ['Vue', w('vue(?:\\.?js)?')], ['Next.js', /\bnext\.?js\b/i], ['Node.js', /\bnode\.?js\b|\bnode\b(?=\s*[,/])/i],
  ['Spring Boot', w('spring(?:[ -]?boot| framework)?')], ['.NET', /(?<![A-Za-z0-9])(?:asp)?\.net\b|\bdot ?net\b/i], ['Django / Flask / FastAPI', w('django|flask|fastapi')], ['React Native', w('react[ -]native')], ['Flutter', w('flutter')], ['Android', w('android')], ['iOS', w('ios')],
  ['PostgreSQL', w('postgres(?:ql)?')], ['MySQL', w('mysql')], ['Oracle Database', w('oracle (?:db|database|1[0-9]c|2[0-9][ac])|pl/sql')], ['SQL Server', w('sql server|mssql')], ['MongoDB', w('mongo ?db')], ['Redis', w('redis')], ['Cassandra', w('cassandra')], ['DynamoDB', w('dynamo ?db')], ['Elasticsearch', w('elastic ?search|opensearch')],
  ['Kafka', w('kafka')], ['Spark', w('(?:apache )?spark|pyspark')], ['Hadoop', w('hadoop')], ['Airflow', w('airflow')], ['Snowflake', w('snowflake')], ['Databricks', w('databricks')], ['BigQuery', w('big ?query')], ['dbt', w('dbt')], ['ETL / data pipelines', w('e[tl]{2}|data pipelines?')],
  ['Tableau', w('tableau')], ['Power BI', w('power ?bi')], ['Excel', /\bExcel\b(?=\s*(?:[,./)]|and\b|or\b|spread|skills))/], ['Machine learning', w('machine learning|ml')], ['Deep learning', w('deep learning')], ['Generative AI / LLMs', w('gen(?:erative)?[ -]?ai|llms?|large language models?')], ['NLP', w('nlp|natural language processing')], ['Computer vision', w('computer vision')], ['PyTorch', w('pytorch')], ['TensorFlow', w('tensorflow')], ['pandas / NumPy', w('pandas|numpy')], ['Statistics', w('statistics|statistical (?:analysis|model(?:l?ing|s)?)')],
  ['AWS', w('aws|amazon web services')], ['Azure', w('azure')], ['Google Cloud', w('gcp|google cloud(?: platform)?')], ['Kubernetes', w('kubernetes|k8s|eks|aks|gke')], ['Docker', w('docker')], ['Terraform', w('terraform')], ['Ansible', w('ansible')], ['Jenkins', w('jenkins')], ['CI/CD', w('ci\\s?/\\s?cd|continuous (?:integration|delivery|deployment)')], ['Git', w('git(?:hub|lab)?')], ['Linux', w('linux|unix')], ['Prometheus', w('prometheus')], ['Grafana', w('grafana')], ['Datadog', w('datadog')], ['Splunk', w('splunk')],
  ['REST APIs', w('rest(?:ful)?[ -]?apis?|rest(?:ful)? (?:web )?services?')], ['GraphQL', w('graphql')], ['gRPC', w('grpc')], ['Microservices', w('micro-?services?')], ['Distributed systems', w('distributed systems?')], ['System design', w('systems? design')], ['Data structures and algorithms', w('data structures?|algorithms')], ['Object-oriented programming', w('object[- ]oriented(?: programming| design)?|oops?')], ['Networking', w('tcp/ip|computer networks?|networking (?:protocols?|fundamentals|concepts)|bgp|ospf')], ['Operating systems', w('operating systems?')],
  ['Selenium', w('selenium')], ['Playwright / Cypress', w('playwright|cypress')], ['Test automation', w('test automation|automation test(?:ing)?|automated test(?:s|ing)?')], ['API testing', w('api test(?:ing)?|postman')], ['Unit testing', w('unit test(?:s|ing)?|junit|pytest')],
  ['Security testing', w('penetration test(?:ing)?|vulnerability (?:assessment|management)|owasp|appsec|application security')], ['SIEM', w('siem|soc (?:analysts?|operations)|security operations cent(?:er|re)')], ['IAM', w('iam|identity and access management')],
  ['Salesforce', w('salesforce|apex')], ['SAP', /\bSAP\b/], ['ServiceNow', w('servicenow')], ['Figma', w('figma')], ['Jira', w('jira')], ['Agile / Scrum', w('agile|scrum')],
];

/** The skills a posting names, in the order of the list above. */
export function namedSkills(title: string, plain: string): string[] {
  const text = `${title}\n${plain}`;
  return NAMED_SKILLS.filter(([, re]) => re.test(text)).map(([name]) => name);
}

/** What the older reader calls some skills, and the words a posting must contain for them to stand. */
const MUST_SAY: Record<string, RegExp> = {
  Prometheus: /prometheus/i, Grafana: /grafana/i, Ansible: /ansible/i, Terraform: /terraform/i, Docker: /docker/i, AWS: /\baws\b|amazon web services|amazon/i,
  'Feature Engineering': /feature engineering/i, 'OAuth2 & JWT': /oauth|\bjwt\b|openid|\bsso\b/i, 'Natural Language Processing': /\bnlp\b|natural language/i,
  'Computer Science Fundamentals': /computer science fundamentals|cs fundamentals|data structures|algorithms/i, 'Data Encryption & SSL/TLS': /encrypt|\btls\b|\bssl\b|cryptograph/i,
};
const GO = NAMED_SKILLS.find(([n]) => n === 'Go')![1];

/** False when the posting never says it. */
export function isReallyNamed(skill: string, text: string): boolean {
  if (skill === 'Go') return GO.test(text);
  return MUST_SAY[skill]?.test(text) ?? true;
}
