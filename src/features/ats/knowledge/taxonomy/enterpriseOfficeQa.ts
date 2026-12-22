// ============================================================
// Enterprise platforms, office tools, manual QA, big data,
// Java EE, CS fundamentals and creative tools.
//
// These are common in Indian campus and enterprise job posts
// but were missing from the list, so the checker used to call
// them "unknown". Every alias is a whole tool name. Words that
// are also plain English (Excel, Hive, Chef, Puppet, Unity,
// Maven, Sentry, Illustrator) are marked ambiguous and need
// exact casing plus nearby context before they count.
// ============================================================

import type { TaxonomySkill } from './types';

export const ENTERPRISE_OFFICE_QA: TaxonomySkill[] = [
  // ---------- Office and spreadsheet tools ----------
  {
    id: 'ms_excel',
    canonical: 'Microsoft Excel',
    category: 'business_ops',
    aliases: [
      'Microsoft Excel', 'MS Excel', 'MS-Excel', 'Advanced Excel', 'Excel', 'Excel Formulas', 'Excel Dashboards',
      'Pivot Tables', 'Pivot Table', 'PivotTables', 'VLOOKUP', 'XLOOKUP', 'HLOOKUP', 'Excel Macros', 'Excel VBA', 'Power Query',
    ],
    ambiguous: true,
    contextHints: [
      'microsoft', 'ms excel', 'spreadsheet', 'spreadsheets', 'pivot', 'vlookup', 'xlookup', 'formula', 'formulas',
      'macro', 'macros', 'workbook', 'workbooks', 'google sheets', 'power query', 'power bi', 'mis reports', 'mis reporting',
      'excel skills', 'excel knowledge', 'excel proficiency', 'excel reports', 'excel sheets', 'excel models', 'in excel', 'using excel',
      'with excel', 'knowledge of excel', 'tableau',
    ],
    substitutes: [{ id: 'google_sheets', similarity: 0.8 }],
    weight: 3,
  },
  {
    id: 'google_sheets',
    canonical: 'Google Sheets',
    category: 'business_ops',
    aliases: ['Google Sheets', 'Google Spreadsheets', 'Google Apps Script'],
    substitutes: [{ id: 'ms_excel', similarity: 0.8 }],
    weight: 3,
  },
  {
    id: 'ms_office',
    canonical: 'Microsoft Office',
    category: 'business_ops',
    aliases: [
      'Microsoft Office', 'MS Office', 'MS-Office', 'Office 365', 'Microsoft 365', 'Microsoft Office Suite',
      'PowerPoint', 'MS PowerPoint', 'Microsoft PowerPoint', 'MS Word', 'Microsoft Word', 'Google Workspace', 'G Suite',
    ],
    weight: 2,
  },
  {
    id: 'tally_accounting',
    canonical: 'Tally / Accounting Software',
    category: 'business_ops',
    aliases: ['Tally', 'Tally ERP', 'Tally ERP 9', 'Tally Prime', 'TallyPrime', 'QuickBooks', 'Zoho Books', 'Xero'],
    weight: 3,
  },

  {
    id: 'odata',
    canonical: 'OData',
    category: 'backend',
    aliases: ['OData', 'OData Services'],
    weight: 3,
  },
  {
    id: 'gst_tds_compliance',
    canonical: 'GST & TDS Compliance',
    category: 'business_ops',
    aliases: ['GST', 'TDS', 'GST Returns', 'TDS Returns', 'GST Filing', 'TDS Filing', 'GSTR-1', 'GSTR-3B', 'Income Tax Returns', 'ITR Filing'],
    weight: 3,
  },

  // ---------- CRM, ERP and ITSM platforms ----------
  {
    id: 'salesforce',
    canonical: 'Salesforce',
    category: 'business_ops',
    aliases: [
      'Salesforce', 'Salesforce CRM', 'Salesforce Admin', 'Salesforce Administration', 'Salesforce Administrator',
      'SFDC', 'Sales Cloud', 'Service Cloud', 'Marketing Cloud', 'Salesforce Flow', 'Salesforce Lightning',
      'Salesforce Platform',
    ],
    implies: ['crm_platforms'],
    weight: 4,
  },
  {
    id: 'salesforce_development',
    canonical: 'Salesforce Development (Apex, LWC)',
    category: 'backend',
    aliases: [
      'Salesforce Development', 'Salesforce Developer', 'Apex Triggers', 'Apex Classes', 'SOQL', 'SOSL',
      'Lightning Web Components', 'LWC', 'Aura Components', 'Visualforce', 'Salesforce CPQ',
    ],
    implies: ['salesforce', 'apex'],
    weight: 4,
  },
  {
    id: 'sap_erp',
    canonical: 'SAP ERP',
    category: 'business_ops',
    aliases: [
      'SAP ERP', 'SAP ECC', 'SAP S/4HANA', 'S/4HANA', 'S4HANA', 'S/4 HANA', 'SAP HANA', 'HANA', 'Fiori', 'SAP FICO', 'SAP FI/CO', 'SAP MM',
      'SAP SD', 'SAP PP', 'SAP HCM', 'SAP BW', 'SAP Basis', 'SAP Fiori', 'SAPUI5', 'SuccessFactors', 'SAP SuccessFactors',
    ],
    weight: 4,
  },
  {
    id: 'sap_abap',
    canonical: 'SAP ABAP Objects (BAPI, BADI, Forms)',
    category: 'backend',
    aliases: ['ABAP on HANA', 'BAPI', 'BAPIs', 'BADI', 'BADIs', 'SmartForms', 'Smart Forms', 'Adobe Forms', 'ALV Reports', 'CDS Views'],
    ambiguous: true,
    contextHints: ['sap', 'abap', 'hana', 's/4', 'bapi', 'badi', 'smartforms', 'alv', 'cds', 'fiori', 'odata', 'erp'],
    implies: ['sap_erp', 'abap'],
    weight: 4,
  },
  {
    id: 'microsoft_dynamics',
    canonical: 'Microsoft Dynamics 365',
    category: 'business_ops',
    aliases: ['Microsoft Dynamics', 'Microsoft Dynamics 365', 'Dynamics 365', 'Dynamics CRM', 'Dynamics AX', 'Dynamics NAV', 'Business Central'],
    weight: 3,
  },
  {
    id: 'servicenow',
    canonical: 'ServiceNow',
    category: 'business_ops',
    aliases: ['ServiceNow', 'Service Now', 'ServiceNow ITSM', 'ServiceNow Developer', 'ServiceNow Administration'],
    weight: 4,
  },
  {
    id: 'itil_itsm',
    canonical: 'ITIL / IT Service Management',
    category: 'business_ops',
    aliases: ['ITIL', 'ITIL v4', 'ITIL 4', 'ITSM', 'IT Service Management'],
    weight: 3,
  },

  // ---------- Low-code and automation ----------
  {
    id: 'rpa',
    canonical: 'RPA (UiPath, Automation Anywhere)',
    category: 'core_engineering',
    aliases: ['RPA', 'Robotic Process Automation', 'UiPath', 'UI Path', 'Automation Anywhere', 'Blue Prism'],
    weight: 4,
  },
  {
    id: 'power_platform',
    canonical: 'Microsoft Power Platform',
    category: 'business_ops',
    aliases: ['Power Platform', 'Microsoft Power Platform', 'Power Automate', 'Microsoft Flow', 'Power Apps', 'PowerApps', 'Dataverse'],
    weight: 3,
  },

  // ---------- Manual QA and test tools ----------
  {
    id: 'manual_testing',
    canonical: 'Manual Testing',
    category: 'core_engineering',
    aliases: [
      'Manual Testing', 'Manual QA', 'Functional Testing', 'Regression Testing', 'Smoke Testing', 'Sanity Testing',
      'Test Case Design', 'Test Case Writing', 'Test Cases', 'Test Scenarios', 'Test Plans', 'Test Planning',
      'STLC', 'Software Testing Life Cycle', 'Defect Tracking', 'Defect Management', 'Bug Tracking', 'Bug Reporting',
      'Black Box Testing', 'User Acceptance Testing', 'UAT',
    ],
    weight: 3,
  },
  {
    id: 'appium',
    canonical: 'Appium',
    category: 'mobile',
    aliases: ['Appium', 'Appium Inspector'],
    weight: 4,
  },
  {
    id: 'testng',
    canonical: 'TestNG',
    category: 'core_engineering',
    aliases: ['TestNG'],
    implies: ['java'],
    weight: 3,
  },
  {
    id: 'bdd_cucumber',
    canonical: 'BDD (Cucumber)',
    category: 'core_engineering',
    aliases: ['Cucumber', 'BDD', 'Behaviour Driven Development', 'Behavior Driven Development', 'Behavior-Driven Development', 'Gherkin', 'SpecFlow'],
    ambiguous: true,
    contextHints: ['bdd', 'gherkin', 'feature file', 'feature files', 'step definitions', 'selenium', 'test', 'tests', 'testing', 'automation', 'scenario', 'scenarios'],
    weight: 3,
  },

  // ---------- Big data and ETL tools ----------
  {
    id: 'hadoop',
    canonical: 'Hadoop Ecosystem',
    category: 'data_ml',
    aliases: ['Hadoop', 'Apache Hadoop', 'HDFS', 'MapReduce', 'Map Reduce', 'HBase', 'Sqoop', 'Hive', 'Apache Hive', 'HiveQL', 'Oozie', 'Impala', 'Cloudera'],
    ambiguous: true,
    contextHints: ['hadoop', 'hdfs', 'big data', 'spark', 'hiveql', 'sqoop', 'mapreduce', 'cluster', 'data lake', 'etl', 'sql', 'cloudera', 'data engineering'],
    weight: 4,
  },
  {
    id: 'etl_tools',
    canonical: 'ETL Tools (Informatica, SSIS, Talend)',
    category: 'data_ml',
    aliases: ['Informatica', 'Informatica PowerCenter', 'Informatica IICS', 'SSIS', 'SQL Server Integration Services', 'Talend', 'IBM DataStage', 'DataStage', 'Pentaho', 'Azure Data Factory', 'ADF Pipelines', 'AWS Glue', 'Matillion'],
    implies: ['etl'],
    weight: 4,
  },

  // ---------- CS fundamentals often listed on campus posts ----------
  {
    id: 'operating_systems',
    canonical: 'Operating Systems Concepts',
    category: 'core_engineering',
    aliases: ['Operating Systems', 'Operating System Concepts', 'OS Concepts', 'OS Fundamentals'],
    weight: 3,
  },
  {
    id: 'dbms_fundamentals',
    canonical: 'DBMS Concepts',
    category: 'core_engineering',
    aliases: ['DBMS', 'Database Management Systems', 'Database Management System', 'DBMS Concepts', 'Database Normalization', 'ACID Properties', 'ER Diagrams', 'ER Modeling'],
    weight: 3,
  },

  // ---------- Windows and network administration ----------
  {
    id: 'windows_server_ad',
    canonical: 'Windows Server & Active Directory',
    category: 'cloud_devops',
    aliases: ['Active Directory', 'Windows Server', 'Windows Server 2019', 'Windows Server 2022', 'Group Policy', 'GPO', 'Azure AD', 'Entra ID', 'Microsoft Entra ID', 'LDAP', 'DHCP', 'Exchange Server', 'Intune', 'SCCM'],
    weight: 3,
  },
  {
    id: 'cisco_networking',
    canonical: 'Cisco Networking (CCNA)',
    category: 'cloud_devops',
    aliases: ['CCNA', 'CCNP', 'CCIE', 'Cisco IOS', 'Cisco Routers', 'Cisco Switches', 'Routing and Switching', 'Routing & Switching', 'OSPF', 'VLAN', 'VLANs'],
    implies: ['tcp_ip'],
    weight: 3,
  },

  // ---------- Java EE and build tools ----------
  {
    id: 'java_ee',
    canonical: 'Java EE (JSP, Servlets, JDBC)',
    category: 'backend',
    aliases: ['JSP', 'Servlets', 'Java Servlets', 'JDBC', 'Java EE', 'Jakarta EE', 'EJB', 'Struts', 'JSF'],
    implies: ['java'],
    weight: 3,
  },
  {
    id: 'java_app_servers',
    canonical: 'Java Application Servers',
    category: 'backend',
    aliases: ['Tomcat', 'Apache Tomcat', 'JBoss', 'WildFly', 'WebLogic', 'Oracle WebLogic', 'WebSphere', 'IBM WebSphere', 'GlassFish'],
    weight: 3,
  },
  {
    id: 'java_build_tools',
    canonical: 'Maven / Gradle',
    category: 'core_engineering',
    aliases: ['Maven', 'Apache Maven', 'Gradle', 'Apache Ant', 'Ant Build'],
    ambiguous: true,
    contextHints: ['java', 'spring', 'build tool', 'build tools', 'gradle', 'pom.xml', 'pom', 'dependency', 'dependencies', 'jenkins', 'ci', 'kotlin', 'android', 'junit'],
    weight: 3,
  },

  // ---------- DevOps, CI and observability gaps ----------
  {
    id: 'openshift',
    canonical: 'OpenShift',
    category: 'cloud_devops',
    aliases: ['OpenShift', 'Red Hat OpenShift'],
    implies: ['kubernetes'],
    weight: 4,
  },
  {
    id: 'config_management',
    canonical: 'Chef / Puppet / SaltStack',
    category: 'cloud_devops',
    aliases: ['Chef', 'Chef Infra', 'Puppet', 'SaltStack', 'Salt Stack'],
    ambiguous: true,
    contextHints: ['configuration management', 'config management', 'ansible', 'devops', 'infrastructure', 'servers', 'provisioning', 'recipes', 'cookbooks', 'manifests', 'terraform', 'automation'],
    weight: 3,
  },
  {
    id: 'ci_servers',
    canonical: 'CI Servers (CircleCI, TeamCity, Travis)',
    category: 'cloud_devops',
    aliases: ['CircleCI', 'Circle CI', 'Travis CI', 'TravisCI', 'TeamCity', 'Atlassian Bamboo', 'Buildkite', 'Azure Pipelines', 'Bitbucket Pipelines'],
    implies: ['ci_cd'],
    weight: 3,
  },
  {
    id: 'elk_stack',
    canonical: 'ELK Stack (Elasticsearch, Logstash, Kibana)',
    category: 'cloud_devops',
    aliases: ['ELK Stack', 'Elastic Stack', 'Kibana', 'Logstash', 'Filebeat'],
    ambiguous: true,
    contextHints: ['elk', 'elasticsearch', 'kibana', 'logstash', 'logging', 'logs', 'observability', 'monitoring', 'dashboards'],
    weight: 3,
  },
  {
    id: 'infra_monitoring',
    canonical: 'Infrastructure Monitoring (Nagios, Zabbix)',
    category: 'cloud_devops',
    aliases: ['Nagios', 'Zabbix', 'SolarWinds', 'PRTG', 'AppDynamics'],
    weight: 3,
  },
  {
    id: 'error_tracking',
    canonical: 'Error Tracking (Sentry)',
    category: 'core_engineering',
    aliases: ['Sentry', 'Rollbar', 'Bugsnag', 'Raygun'],
    ambiguous: true,
    contextHints: ['error', 'errors', 'crash', 'crashes', 'exception', 'exceptions', 'monitoring', 'observability', 'logging', 'alerts', 'tracking', 'production'],
    weight: 2,
  },
  {
    id: 'code_quality_tools',
    canonical: 'Code Quality (SonarQube)',
    category: 'core_engineering',
    aliases: ['Code Review & Quality Standards', 'ESLint', 'SonarQube', 'SonarCloud', 'SonarLint', 'Static Code Analysis', 'Checkstyle', 'SpotBugs'],
    weight: 3,
  },
  {
    id: 'confluence',
    canonical: 'Confluence',
    category: 'core_engineering',
    aliases: ['Confluence', 'Atlassian Confluence'],
    ambiguous: true,
    contextHints: ['jira', 'atlassian', 'documentation', 'docs', 'wiki', 'pages', 'knowledge base', 'agile', 'scrum'],
    weight: 2,
  },
  {
    id: 'api_documentation',
    canonical: 'OpenAPI / Swagger',
    category: 'backend',
    aliases: ['Swagger', 'OpenAPI', 'OpenAPI Spec', 'Swagger UI', 'API Documentation'],
    weight: 3,
  },

  // ---------- Mainframe ----------
  {
    id: 'mainframe',
    canonical: 'Mainframe (JCL, DB2, CICS)',
    category: 'backend',
    aliases: ['Mainframe', 'Mainframes', 'IBM Mainframe', 'JCL', 'DB2', 'IBM DB2', 'CICS', 'z/OS', 'VSAM', 'IMS DB'],
    weight: 3,
  },

  // ---------- AI usage ----------
  {
    id: 'prompt_engineering',
    canonical: 'Prompt Engineering',
    category: 'data_ml',
    aliases: ['Prompt Engineering', 'Prompt Design', 'Prompt Engineer', 'Prompt Tuning'],
    implies: ['llms'],
    weight: 3,
  },

  // ---------- Creative and design tools ----------
  {
    id: 'adobe_creative',
    canonical: 'Adobe Creative Suite',
    category: 'design_ux',
    aliases: [
      'Adobe Creative Suite', 'Adobe Creative Cloud', 'Adobe Photoshop', 'Photoshop', 'Adobe Illustrator', 'Illustrator',
      'Adobe InDesign', 'InDesign', 'Adobe XD', 'Adobe Lightroom', 'Lightroom', 'CorelDRAW',
    ],
    ambiguous: true,
    contextHints: ['adobe', 'photoshop', 'design', 'designs', 'designed', 'graphic', 'graphics', 'creative', 'figma', 'canva', 'visual', 'branding', 'illustrations', 'mockups'],
    weight: 3,
  },
  {
    id: 'video_editing',
    canonical: 'Video Editing',
    category: 'design_ux',
    aliases: ['Video Editing', 'Adobe Premiere Pro', 'Premiere Pro', 'After Effects', 'Adobe After Effects', 'Final Cut Pro', 'DaVinci Resolve', 'Motion Graphics'],
    weight: 3,
  },
  {
    id: 'canva',
    canonical: 'Canva',
    category: 'design_ux',
    aliases: ['Canva'],
    weight: 2,
  },
  {
    id: 'game_engines',
    canonical: 'Game Engines (Unity, Unreal)',
    category: 'core_engineering',
    aliases: ['Unity', 'Unity3D', 'Unity 3D', 'Unity Engine', 'Unreal Engine', 'Unreal Engine 5', 'UE5', 'UE4', 'Godot', 'Godot Engine'],
    ambiguous: true,
    contextHints: ['game', 'games', 'gaming', 'c#', 'csharp', 'c++', 'unity3d', 'game engine', '3d', '2d', 'ar', 'vr', 'xr', 'blueprints', 'gameplay', 'shaders'],
    weight: 4,
  },

  // ---------- Marketing tools ----------
  {
    id: 'paid_ads',
    canonical: 'Paid Ads (Google Ads, Meta Ads)',
    category: 'business_ops',
    aliases: ['Google Ads', 'Google AdWords', 'AdWords', 'Meta Ads', 'Facebook Ads', 'Instagram Ads', 'LinkedIn Ads', 'PPC', 'Pay Per Click', 'SEM', 'Search Engine Marketing', 'Performance Marketing'],
    weight: 3,
  },
  {
    id: 'social_media_marketing',
    canonical: 'Social Media Marketing',
    category: 'business_ops',
    aliases: ['Social Media Marketing', 'Social Media Management', 'Social Media Channels', 'Social Media Accounts', 'Social Media Campaigns', 'SMM', 'Content Marketing', 'Community Management', 'Hootsuite'],
    weight: 2,
  },
  {
    id: 'web_analytics',
    canonical: 'Web Analytics Tools (Tag Manager, Looker Studio)',
    category: 'product_analytics',
    aliases: ['Google Tag Manager', 'Looker Studio', 'Google Data Studio', 'Search Console', 'Google Search Console'],
    weight: 3,
  },
];
