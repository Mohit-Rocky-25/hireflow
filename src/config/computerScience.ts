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
export const CS_POST = { minSkills: 3, minSkillsWithTitle: 2, share: 0.75, shareWithTitle: 0.5 } as const;

export const CS_TITLE =
  /\b(?:software|developer|programmer|sde|sdet|full[\s-]?stack|front[\s-]?end|back[\s-]?end|web|mobile\s+app|android|ios|flutter|react|java|python|\.net|node|devops|sre|site\s+reliability|cloud|platform\s+engineer|data\s+(?:engineer|scientist|analyst)|machine\s+learning|ml\s+engineer|ai\s+engineer|generative\s+ai|cyber|soc\s+analyst|security\s+(?:analyst|engineer)|qa|test(?:er|\s+engineer)|automation\s+engineer|database\s+administrator|it\s+(?:engineer|support))\b/i;

/** "Embedded Software Engineer" and "Hardware Engineer" are electronics jobs, whatever else the title says. */
export const NOT_CS_TITLE = /\b(?:embedded|firmware|hardware|vlsi|rtl|fpga|electrical|electronics|mechanical|civil|automotive|plc|marketing|sales|hr|recruit\w*|accountant|teacher|nurse)\b/i;
