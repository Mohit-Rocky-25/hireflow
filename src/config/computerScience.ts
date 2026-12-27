/**
 * What HireFlow counts as computer science (owner decision, 26 Dec 2026: the product is built for CS first).
 * On a CS job post only these skills are read; the engineering, trade and office skills are switched off, so
 * a stray word can never turn into a row. Other posts keep the wider list, and the report says so.
 */
export const CS_CATEGORIES: ReadonlySet<string> = new Set([
  'backend', 'frontend', 'languages', 'databases', 'cloud_devops', 'data_ml', 'security', 'mobile', 'design_ux', 'product_analytics',
]);

/** Skills filed under other groups that CS posts ask for. Checked against 636 live tech roles on 26 Dec 2026. */
export const CS_EXTRA_SKILLS: ReadonlySet<string> = new Set([
  'operating_systems', 'dbms_fundamentals', 'git', 'github', 'jira', 'confluence', 'postman', 'api_testing', 'performance_testing',
  'manual_testing', 'selenium', 'testng', 'bdd_cucumber', 'mockito', 'tdd', 'code_quality_tools', 'error_tracking', 'java_build_tools',
  'npm', 'vscode', 'docker_compose', 'linux_cli', 'root_cause_analysis', 'requirements_analysis', 'technical_reporting', 'ms_excel',
  'ms_office', 'google_sheets', 'power_platform', 'rpa', 'salesforce', 'servicenow', 'itil_itsm', 'it_service_desk', 'game_engines',
  'image_processing', 'sap_erp', 'project_management', 'statistical_software', 'crm_platforms', 'seo_growth',
]);

/** A post is CS when at least this many of the skills it names are CS skills, and they make up this share of them. A CS job title needs less. */
export const CS_POST = { minSkills: 3, minSkillsWithTitle: 1, minSkillsWithPackage: 1, share: 0.75, shareWithTitle: 0.5 } as const;

export const CS_TITLE =
  /\b(?:software|developer|programmer|sde|sdet|full[\s-]?stack|front[\s-]?end|back[\s-]?end|web|mobile\s+app|android|ios|flutter|react|java|python|\.net|node|devops|sre|site\s+reliability|cloud|platform\s+engineer|data\s+(?:engineer|scientist|analyst)|machine\s+learning|ml\s+engineer|ai\s+engineer|generative\s+ai|cyber|soc\s+analyst|security\s+(?:analyst|engineer)|qa|test(?:er|\s+engineer)|automation\s+engineer|(?:database|systems?|network|linux|unix|windows|vmware|aws|azure)\s+(?:administrator|admin)|dba|it\s+(?:engineer|support)|(?:desktop|application|production)\s+support|technical\s+support|service\s+desk|help\s?desk|network\s+(?:engineer|architect|design)|load\s?runner|jmeter|performance\s+(?:test\w*|center)|data\s+(?:sciences?|warehous\w+)|dot\s?net|php|sql|abap|openstack|sharepoint|informatica|etl|mainframe|hadoop|big\s+data|(?:sap|oracle|salesforce|sfdc|servicenow|peoplesoft|siebel|pega|hyperion|tibco|mulesoft|dynamics|liferay)\b[^\n]{0,40}\b(?:consultant|architect|admin|expert|functional|technical|lead|trainee))\b/i;

/** "Embedded Software Engineer" and "Hardware Engineer" are electronics jobs, whatever else the title says. */
export const NOT_CS_TITLE = /\b(?:embedded|firmware|hardware|vlsi|rtl|fpga|electrical|electronics|mechanical|civil|automotive|plc|marketing|(?<!pre[\s-]?)sales|hr|recruit\w*|accountant|teacher|nurse)\b/i;

/**
 * Words an IT post uses in passing: the recruiter's own trade ("payroll of our client", "recruitment"), and names that
 * mean something else in IT ("log shipping", "power BI for HVAC"). On a CS post they are never an ask (owner rule: CS only).
 */
export const NEVER_ON_CS_POST: ReadonlySet<string> = new Set([
  'recruitment', 'payroll', 'logistics', 'electrical_design', 'hvac', 'event_management', 'mechanical_maintenance', 'hotel_operations', 'civil_site',
  'legal_drafting', 'negotiation', 'administration', 'performance_management', 'sales', 'merchandising', 'warehouse_operations', 'manufacturing_production',
]);

/**
 * Words the skill list files under a skill, which on a CS post only describe the shift, the team or the company: "resolve
 * within the SLA", "on-call rota", "cross-functional teams". Showing it is a plus; not saying it is no gap.
 */
export const NOT_AN_ASK: ReadonlySet<string> = new Set([
  'sla', 'on call', 'oncall', 'severity 1', 'major incident', 'call center', 'call centre', 'cross functional team', 'training session', 'training program', 'training programme',
  'staff training', 'restaurant', 'sse',
]);

/**
 * Skills read from words every post uses ("deployment", "UPI payments"). They say what the company does, so they count
 * when the resume shows them and are never a gap.
 */
export const NEVER_A_GAP: ReadonlySet<string> = new Set(['application_deployment', 'payments_domain']);

/**
 * What a job title may ask for by itself. "Java Developer" and "Cloud OpenStack Architect" name the one thing the job is
 * about, and many Indian posts name it nowhere else. A field of work ("Machine Learning Engineer") is not one skill.
 */
export const TITLE_SKILL_CATEGORIES: ReadonlySet<string> = new Set(['languages', 'frontend', 'backend', 'databases', 'mobile', 'cloud_devops']);
export const NOT_A_TITLE_SKILL: ReadonlySet<string> = new Set([
  'rest_apis', 'microservices', 'system_design', 'distributed_systems', 'ci_cd', 'sql_optimization', 'dbms_fundamentals', 'monitoring_observability', 'infra_monitoring',
  'responsive_design', 'web_accessibility', 'web_performance', 'cloud_networking', 'cloud_architecture', 'cloud_security', 'message_queues', 'mobile_architecture', 'data_modeling',
  'database_design', 'data_warehousing', 'etl', 'etl_pipelines', 'big_data', 'incident_management', 'graphics_programming',
]);
