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
  state_management: ['redux', 'zustand', 'mobx', 'tanstack_query'],
  // A pipeline tool is CI/CD, Informatica is ETL, and running Linux servers is Linux administration.
  ci_cd: ['github_actions', 'gitlab_ci', 'jenkins', 'argocd'],
  etl: ['etl_pipelines', 'etl_tools', 'airflow', 'apache_airflow', 'dbt'],
  etl_pipelines: ['etl', 'etl_tools', 'airflow', 'apache_airflow'],
  linux_sysadmin: ['linux', 'linux_cli'],
  linux: ['linux_sysadmin', 'linux_cli'],
  linux_cli: ['linux', 'linux_sysadmin', 'bash'],
  nosql: ['mongodb', 'cassandra', 'dynamodb', 'redis'],
  scrum_agile: ['jira'],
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
