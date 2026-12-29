/**
 * Child skills whose demonstrated use can only mean the parent skill: a FastAPI service is Python,
 * Embedded C drivers are C. Frameworks that run on several languages (Spring Boot: Java or Kotlin;
 * Android: Java or Kotlin) are deliberately absent, so they never "prove" one particular language.
 */
export const SINGLE_PARENT_IMPLICATIONS: ReadonlySet<string> = new Set([
  'fastapi',
  'django',
  'flask',
  'pytorch',
  'scikit_learn',
  'embedded_c',
  'typescript',
  'jetpack_compose',
  'kotlin_coroutines',
]);

/**
 * A skill the candidate lists themselves is "corroborated" (reported as inferred, never verified) when
 * a hands-on bullet shows work that uses it without naming it. Unlike SINGLE_PARENT_IMPLICATIONS this
 * only applies when the skill is already on the resume, so a multi-language framework (Spring Boot)
 * can back up the language the candidate lists (Java) without guessing between Java and Kotlin.
 *
 * - `children`: skills whose demonstrated use backs this one up (in addition to IMPLIES_MAP children).
 * - `withWords`: if set, the bullet must also contain one of these words (for example, REST is only
 *   backed up by framework work on endpoints or APIs, not by any mention of the framework).
 */
export interface CorroborationRule {
  children: readonly string[];
  withWords?: RegExp;
}

const WEB_BACKEND_FRAMEWORKS = ['spring_boot', 'express', 'django', 'flask', 'fastapi', 'node_js', 'nestjs', 'ruby_on_rails'];

export const LISTED_SKILL_CORROBORATION: Readonly<Record<string, CorroborationRule>> = {
  rest_apis: { children: WEB_BACKEND_FRAMEWORKS, withWords: /\b(?:endpoints?|apis?|routes?|controllers?|http|request validation)\b/i },
};

/**
 * A parent skill the resume names through a specific child (D1, owner decision 15 Dec 2026):
 * "MySQL" on a resume names SQL and DBMS. Only this small list counts; every other implied match
 * still never raises a V6 level. Keys and values are taxonomy ids.
 */
export const NAMED_BY_CHILD: Readonly<Record<string, readonly string[]>> = {
  sql: ['mysql', 'postgresql', 'sql_server', 'oracle_db', 'plsql', 'cockroachdb'],
  dbms_fundamentals: ['mysql', 'postgresql', 'sql', 'sql_server', 'oracle_db'],
  // Group names TalentLens gives a live posting ("Big Data Technologies" for a post that names Hadoop):
  // naming a tool of the group is naming the group.
  big_data: ['hadoop', 'apache_spark', 'apache_flink'],
  realtime_analytics: ['clickhouse', 'apache_flink'],
  data_lake: ['databricks'],
  state_management: ['redux', 'zustand', 'mobx', 'pinia', 'tanstack_query'],
  // A pipeline tool is CI/CD, Informatica is ETL, and running Linux servers is Linux administration.
  ci_cd: ['github_actions', 'gitlab_ci', 'jenkins', 'argocd', 'azure_devops', 'ci_servers'],
  // GitHub and GitLab hold nothing but Git repositories.
  git: ['github', 'github_actions', 'gitlab_ci'],
  etl: ['etl_pipelines', 'etl_tools', 'airflow', 'apache_airflow', 'dbt'],
  etl_pipelines: ['etl', 'etl_tools', 'airflow', 'apache_airflow'],
  linux_sysadmin: ['linux', 'linux_cli'],
  linux: ['linux_sysadmin', 'linux_cli'],
  linux_cli: ['linux', 'linux_sysadmin', 'bash'],
  nosql: ['mongodb', 'cassandra', 'dynamodb', 'redis', 'couchdb', 'azure_cosmos_db', 'firebase', 'neo4j'],
  pandas: ['pandas_numpy'],
  numpy: ['pandas_numpy'],
  airflow: ['apache_airflow'],
  apache_airflow: ['airflow'],
  // Engineering tool families: naming SolidWorks names CAD, naming QGIS names GIS.
  cad_modelling: ['solidworks', 'catia', 'creo', 'siemens_nx', 'inventor', 'fusion_360', 'solid_edge'],
  cam_software: ['mastercam', 'powermill', 'solidcam'],
  fea: ['abaqus', 'ansys', 'hypermesh', 'ls_dyna', 'nastran', 'comsol'],
  cfd_fluent: ['ansys_fluent', 'openfoam', 'star_ccm'],
  gis_mapping: ['arcgis', 'qgis'],
  bim: ['revit_bim', 'navisworks'],
  pcb_design: ['kicad', 'altium', 'orcad', 'allegro_pcb'],
  project_scheduling: ['primavera', 'ms_project'],
  spice_simulation: ['ltspice', 'pspice', 'multisim'],
  hdl_simulators: ['siemens_eda', 'synopsys_tools', 'cadence_tools'],
};

/**
 * Language, platform or wider skill -> what cannot be used without it (owner decision, 24 Dec 2026): Django is
 * Python, Next.js is React, a Helm chart is Kubernetes. A tool that works with several languages stays out
 * (Spring Boot runs on Java or Kotlin, Android on both); those are linked only when the resume lists the
 * language too: see SHOWN_WITH.
 */
export const WRITTEN_IN: Readonly<Record<string, readonly string[]>> = {
  // languages
  python: ['fastapi', 'django', 'flask', 'pytorch', 'scikit_learn', 'pandas', 'pandas_numpy', 'numpy', 'pytest', 'celery', 'apache_airflow', 'airflow', 'dagster', 'prefect', 'great_expectations', 'transformers_hf', 'data_visualization_py', 'pybullet'],
  javascript: ['typescript', 'react', 'next_js', 'vue', 'nuxtjs', 'angular', 'svelte', 'solidjs', 'jquery', 'node_js', 'express', 'nestjs', 'fastify', 'redux', 'remix', 'react_native', 'd3js', 'threejs', 'jest', 'vitest', 'zustand', 'mobx', 'rxjs', 'shadcn_ui', 'react_testing_library'],
  typescript: ['angular', 'nestjs', 'typeorm'],
  // Not Maven or Tomcat: a DevOps or support engineer runs both and may never write Java (real resumes, 26 Dec 2026).
  java: ['hibernate', 'java_ee', 'junit', 'mockito', 'testng'],
  kotlin: ['jetpack_compose', 'kotlin_coroutines', 'ktor', 'kotlin_multiplatform'],
  swift: ['swiftui'],
  dart: ['flutter'],
  csharp: ['aspnet_core'],
  php: ['laravel', 'symfony'],
  ruby: ['ruby_on_rails'],
  go: ['gin', 'echo', 'fiber'],
  rust: ['actix_web'],
  elixir: ['phoenix'],
  c: ['embedded_c'],
  css: ['tailwind_css', 'bootstrap', 'sass', 'sass_scss', 'styled_components', 'responsive_design'],
  html: ['bootstrap', 'web_accessibility'],
  sql: ['plsql', 'bigquery', 'redshift', 'snowflake', 'dbt', 'sql_optimization', 'database_query_optimization', 'sqlite', 'timescaledb'],
};

/** Libraries, platforms and wider skills shown by using one part of them. Only use counts here, not a mention in a list. */
export const USED_THROUGH: Readonly<Record<string, readonly string[]>> = {
  react: ['next_js', 'remix', 'react_testing_library', 'shadcn_ui', 'swr'],
  vue: ['nuxtjs'],
  node_js: ['express', 'nestjs', 'fastify'],
  spring_framework: ['spring_boot'],
  android_development: ['jetpack_compose', 'espresso', 'retrofit', 'room_db', 'android_sdk'],
  android_sdk: ['jetpack_compose', 'espresso', 'room_db', 'android_development'],
  ios_development: ['swiftui', 'ios_dev'],
  ios_dev: ['swiftui', 'ios_development'],
  kubernetes: ['helm', 'openshift', 'argocd'],
  git: ['github_actions', 'gitlab_ci'],
  docker: ['docker_compose'],
  aws: ['aws_ecs', 'cloudformation', 'dynamodb', 'redshift', 'aws_ai_services', 'aws_data_services', 'aws_kinesis', 'cloudwatch'],
  azure: ['azure_cosmos_db', 'azure_ai_services'],
  gcp: ['bigquery', 'vertex_ai'],
  monitoring_observability: ['prometheus', 'grafana', 'datadog', 'elk_stack', 'infra_monitoring', 'cloudwatch', 'opentelemetry'],
  infra_monitoring: ['monitoring_observability', 'prometheus', 'grafana', 'datadog', 'cloudwatch'],
  message_queues: ['kafka', 'rabbitmq', 'activemq', 'apache_pulsar'],
  data_warehousing: ['snowflake', 'redshift', 'bigquery'],
  caching_strategies: ['redis', 'memcached'],
  rest_apis: ['fastapi'],
  jwt_rbac: ['jwt', 'jwt_auth'],
  jwt_auth: ['jwt', 'jwt_rbac', 'oauth'],
  // Firmware on a microcontroller, AUTOSAR or embedded Linux is embedded work.
  embedded_systems: ['microcontrollers', 'embedded_linux', 'autosar', 'rtos', 'device_drivers'],
  // testing
  unit_testing: ['junit', 'pytest', 'jest', 'vitest', 'jasmine', 'mockito', 'react_testing_library', 'espresso'],
  browser_e2e_testing: ['selenium', 'cypress', 'playwright'],
  api_testing: ['postman'],
  // data and AI
  machine_learning: ['scikit_learn', 'xgboost', 'deep_learning', 'pytorch', 'tensorflow', 'recommendation_systems', 'feature_engineering'],
  deep_learning: ['pytorch', 'tensorflow'],
  llms: ['rag', 'langchain', 'llm_finetuning', 'llm_evaluation', 'agentic_ai', 'prompt_engineering'],
  bi_visualization: ['power_bi', 'tableau'],
  // frontend: a store is how state management is shown (live re-test of 25 Dec 2026)
  state_management: ['redux', 'zustand', 'mobx', 'pinia'],
  // security
  cybersecurity: ['penetration_testing', 'siem_soc', 'application_security', 'digital_forensics', 'malware_analysis', 'red_teaming', 'security_log_analysis', 'vulnerability_management'],
  siem_soc: ['splunk', 'splunk_spl', 'kql', 'detection_engineering'],
  splunk: ['splunk_spl'],
  application_security: ['owasp_appsec', 'threat_modelling'],
  network_security: ['firewall_platforms', 'zero_trust_network'],
  tcp_ip: ['cisco_networking', 'sdn_wan'],
};

/**
 * The one exception to "a skill counts only when it is named" (owner decision, 27 Dec 2026): nobody builds a REST API
 * without JSON and HTTP, so a work or project line about REST APIs counts them as listed, and no more. Keys are ids of asked names.
 */
export const LISTED_THROUGH: Readonly<Record<string, readonly string[]>> = {
  'name:json': ['rest_apis'],
  'name:http': ['rest_apis'],
};

const PROVEN = new Map<string, readonly string[]>();
/** Every skill whose name on a resume also names this one. */
export function provenBy(id: string): readonly string[] {
  let all = PROVEN.get(id);
  if (!all) {
    all = [...new Set([...(NAMED_BY_CHILD[id] ?? []), ...(WRITTEN_IN[id] ?? [])])];
    PROVEN.set(id, all);
  }
  return all;
}

/**
 * A tool the resume lists under Skills, and the work that is normally done with it. Someone who lists Python and
 * trained a model used Python for it; the row quotes that line and is marked unsure, because the line itself does
 * not say so. `rivals` are tools that do the same job: when the resume lists one of them too, nobody can tell
 * which was used, and the tool stays listed.
 */
export interface ShownWith {
  by?: readonly string[];
  words?: RegExp;
  rivals?: readonly string[];
}
const ML_WORK = ['machine_learning', 'deep_learning', 'computer_vision', 'llm_finetuning', 'time_series', 'speech_audio_ai', 'document_ai_ocr', 'recommendation_systems'];
const LLM_WORK = ['llms', 'rag', 'agentic_ai', 'llm_evaluation', 'langchain', 'model_context_protocol'];
const WEB_PAGES = /\b(?:web\s?(?:site|page|app)s?|front\s?page|landing\s+page|our\s+site|front[\s-]?end)\b/i;
const PHONE_APP = /\b(?:mobile\s+app|app\s+(?:for|used|was|in)|(?:[\w-]+\s+){1,3}app\b)/i;

export const SHOWN_WITH: Readonly<Record<string, ShownWith>> = {
  python: { by: [...ML_WORK, ...LLM_WORK], words: /\b(?:wrote|made|small|my)\s+(?:\w+\s+){0,3}scripts?\b|\bscraped?\b/i, rivals: ['julia'] },
  r: { by: ['statistical_analysis', 'time_series'], rivals: ['python'] },
  sql: { by: ['data_modeling', 'etl_pipelines', 'data_warehousing', 'power_bi', 'a_b_testing'], words: /\b(?:quer(?:y|ies)|tables?\s+(?:with|of|for|in)|database|duplicate\s+(?:rows|records)|month\s+end\s+report)\b/i },
  javascript: { by: ['web_performance', 'html', 'css'], words: WEB_PAGES },
  html: { by: ['react', 'vue', 'angular', 'javascript', 'css', 'wordpress_cms', 'web_performance'], words: WEB_PAGES },
  css: { by: ['react', 'vue', 'angular', 'html', 'web_performance'], words: WEB_PAGES },
  java: { by: ['spring_boot', 'spring_framework', 'microservices'], rivals: ['kotlin'] },
  kotlin: { by: ['android_development', 'android_sdk'], words: /\bandroid\b/i, rivals: ['flutter', 'react_native'] },
  android_development: { words: /\b(?:android|play\s+store)\b/i },
  swift: { by: ['ios_development', 'ios_dev'], words: /\b(?:iphone|ios|ipad)\b/i, rivals: ['flutter', 'react_native', 'kotlin'] },
  flutter: { words: PHONE_APP, rivals: ['react_native', 'kotlin', 'swift', 'java', 'game_engines'] },
  dart: { by: ['flutter'], words: PHONE_APP, rivals: ['react_native', 'swift', 'kotlin', 'java'] },
  react_native: { words: PHONE_APP, rivals: ['flutter', 'kotlin', 'swift', 'java'] },
  csharp: { by: ['game_engines', 'dotnet_desktop', 'ar_vr_dev'], words: /\.NET\b|\bLINQ\b/ },
  c: { by: ['kernel_systems', 'device_drivers', 'rtos', 'microcontrollers', 'compilers'], words: /\bfirmware\b/i, rivals: ['cpp', 'rust'] },
  cpp: { by: ['robotics_ros', 'compilers', 'slam_navigation', 'game_engines'], rivals: ['csharp'] },
  sql_server: { by: ['sql'], words: /\b(?:LINQ|stored\s+procedures?|SQL\s+quer(?:y|ies))\b/i, rivals: ['mysql', 'postgresql', 'oracle_db', 'bigquery', 'snowflake', 'redshift'] },
  mysql: { by: ['sql', 'php'], rivals: ['postgresql', 'sql_server', 'oracle_db', 'sqlite', 'bigquery', 'snowflake', 'redshift'] },
  postgresql: { by: ['sql'], rivals: ['mysql', 'sql_server', 'oracle_db', 'sqlite', 'bigquery', 'snowflake', 'redshift'] },
  power_bi: { by: ['bi_visualization', 'data_modeling'], words: /\b(?:dashboards?|reports?\b(?=[^\n]*\b(?:sales|trucks?|waiting|daily|weekly|monthly|branch|shops?|managers?|stock|pages?|plant)\b))/i, rivals: ['tableau'] },
  tableau: { by: ['bi_visualization'], words: /\bdashboards?\b/i, rivals: ['power_bi'] },
  ms_excel: { words: /\b(?:spreadsheets?|(?:in|on|with|from)\s+(?:a|one|the)\s+sheet|pivot)\b/i },
  pytorch: { by: ['deep_learning', 'computer_vision', 'llm_finetuning', 'speech_audio_ai'], rivals: ['tensorflow'] },
  tensorflow: { by: ['deep_learning', 'computer_vision', 'speech_audio_ai'], rivals: ['pytorch'] },
  scikit_learn: { by: ['machine_learning'], rivals: ['xgboost'] },
  xgboost: { by: ['machine_learning'], rivals: ['scikit_learn'] },
  computer_vision: { words: /\b(?:photos?|images?|camera)\b[^\n]*\b(?:model|right|trained|tested|accuracy|detect\w*|percent|%)/i },
  langchain: { by: ['agentic_ai', 'rag'] },
  vector_databases: { by: ['rag'] },
  transformers_hf: { by: ['nlp', 'llm_finetuning', 'speech_audio_ai'] },
  git: { words: /\b(?:pull\s+requests?|merge\s+(?:requests?|conflicts?)|commits?|repo(?:sitory|s)?|code\s+review)\b/i },
  docker: { by: ['model_serving'], words: /\bcontainers?\b(?![^\n]*\b(?:ship|port|food|water)\b)/i },
  linux: { by: ['docker', 'kubernetes', 'nginx', 'kernel_systems', 'enterprise_storage'], words: /\bservers?\b/i, rivals: ['windows_server_ad'] },
  linux_cli: { by: ['docker', 'kubernetes', 'nginx', 'kernel_systems'], words: /\bservers?\b/i, rivals: ['windows_server_ad'] },
  bash: { by: ['linux', 'linux_sysadmin'], words: /\bscripts?\b/i, rivals: ['python', 'powershell', 'perl'] },
  windows_server_ad: { words: /\b(?:windows\s+domain|domain\s+(?:users|controllers?)|group\s+polic\w+)\b/i },
  firewall_platforms: { by: ['network_security'], words: /\bfirewalls?\b/i },
  virtualization: { words: /\b(?:virtual\s+(?:box|machines?)|VMs?|hosts?)\b/i },
  firebase: { words: /\b(?:cloud|online|live|log\s?in|sync\w*)\b(?=[^\n]*\bapp\b)|\bapp\b(?=[^\n]*\b(?:cloud|online|live|log\s?in|sync\w*)\b)/i },
  room_db: { by: ['mobile_architecture'] },
  kafka: { by: ['message_queues', 'event_driven'], rivals: ['rabbitmq'] },
  rabbitmq: { by: ['message_queues'], rivals: ['kafka'] },
  redis: { by: ['caching_strategies'], rivals: ['memcached'] },
  jenkins: { by: ['ci_cd'], rivals: ['github_actions', 'gitlab_ci'] },
  github_actions: { by: ['ci_cd', 'mobile_cicd'], rivals: ['jenkins', 'gitlab_ci'] },
  gitlab_ci: { by: ['ci_cd'], rivals: ['jenkins', 'github_actions'] },
  terraform: { words: /\binfrastructure\s+as\s+code\b/i },
  postman: { by: ['api_testing', 'rest_apis'] },
  selenium: { by: ['browser_e2e_testing'], rivals: ['cypress', 'playwright'] },
  figma: { by: ['wireframing_prototyping', 'ux_research'], words: /\b(?:app|screen|ui)\s+designs?\b/i },
  jira: { by: ['scrum_agile', 'incident_management'], words: /\b(?:tickets?|sprints?)\b/i },
  splunk: { by: ['siem_soc', 'detection_engineering', 'security_log_analysis'], rivals: ['kql', 'elk_stack'] },
  edr: { by: ['siem_soc', 'incident_management'] },
  security_tools: { by: ['penetration_testing', 'application_security', 'vulnerability_management'] },
  security_grc: { words: /\brisk\s+(?:list|register)\b/i },
  devsecops: { by: ['software_supply_chain_security'] },
  // engineering tools: the drawing, model or simulation the line describes
  autocad: { words: /\b(?:drew|drafted|redrew|drawings?\s+(?:made|prepared|done|drawn)|(?:made|prepared|issued)\s+(?:[\w-]+\s+){0,4}drawings?)\b/i, rivals: ['solidworks', 'revit_bim', 'catia', 'creo', 'archicad', 'siemens_nx'] },
  matlab: { by: ['control_systems', 'digital_signal_processing', 'pid_control', 'model_based_design'], rivals: ['labview'] },
  arduino: { by: ['microcontrollers'] },
};
