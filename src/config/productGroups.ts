/**
 * Some entries of the skill list hold several products of one kind: Nagios, Zabbix and SolarWinds are all
 * "Infrastructure Monitoring". That is right for a post that asks for the kind of tool. A post that asks for Zabbix
 * asks for Zabbix, and a resume that names only Nagios has not named it (owner decision, 26 Dec 2026: a skill counts
 * only when it is named). In these groups each product is therefore matched by its own name on CS posts.
 */
/** "… for dashboards": what the tools before it are for. */
export const FOR_OUTPUT = /\bfor\s+(?:\w+\s+){0,2}(?:dashboards?|reports?|reporting|charts?)\b/i;

export const PRODUCT_GROUPS: ReadonlySet<string> = new Set([
  // Products of one entry that are not one thing (manual tests of 27 Dec 2026: AWS Glue, Entity Framework, Redshift).
  'ai_coding_assistants', 'argocd', 'distributed_tracing', 'dns', 'kubernetes', 'microsoft_fabric', 'opentelemetry', 'power_platform', 'privacy_data_protection', 'red_teaming',
  'retrofit', 'reverse_engineering', 'rpa', 'sap_abap', 'sass_scss', 'scheme_lisp', 'sdn_wan', 'secrets_management', 'serverless', 'serverless_arch', 'shadcn_ui', 'spring_boot', 'tensorflow', 'unified_endpoint_management', 'vertex_ai',
  'actix_web', 'adobe_creative', 'agentic_ai', 'api_gateway', 'ar_vr_dev', 'artifact_management', 'aws', 'aws_ai_services', 'aws_data_services', 'aws_kinesis',
  'azure', 'azure_ai_services', 'bdd_cucumber', 'bi_visualization', 'big_data', 'bpm_lowcode', 'cassandra', 'cdn', 'chartjs_recharts', 'ci_servers', 'cloud_networking',
  'cisco_networking', 'code_quality_tools', 'computer_vision', 'config_management', 'data_catalog_lineage', 'data_visualization_py',
  'data_warehousing', 'database_migrations', 'databricks', 'datadog', 'devsecops', 'digital_forensics', 'dotnet_desktop', 'edr', 'elk_stack',
  'enterprise_integration', 'enterprise_storage', 'error_tracking', 'etl_tools', 'firewall_platforms', 'fivetran', 'game_engines', 'gcp', 'github',
  'jwt_auth', 'jwt_rbac', 'gpu_computing', 'hadoop', 'identity_access_management', 'incident_management', 'infra_monitoring', 'java_app_servers', 'java_build_tools', 'java_ee',
  'kotlin_multiplatform', 'langchain', 'linux', 'linux_cli', 'linux_sysadmin', 'java', 'plsql', 'visual_basic', 'mainframe', 'message_queues', 'mlops', 'mobile_architecture', 'mobile_cicd', 'model_serving', 'monorepo', 'ms_office', 'network_security',
  'mysql', 'nginx', 'nlp', 'pandas_numpy', 'performance_testing', 'postman', 'product_analytics', 'realtime_analytics', 'salesforce_development', 'sap_erp',
  'security_certifications', 'security_compliance', 'security_grc', 'security_tools', 'service_mesh', 'siem_soc', 'software_supply_chain_security',
  'state_management', 'statistical_software', 'timescaledb', 'transformers_hf', 'unit_testing', 'vector_databases', 'video_editing', 'virtualization',
  'vulnerability_management', 'web_analytics', 'windows_server_ad', 'wireframing_prototyping', 'wordpress_cms', 'xgboost',
]);

/** Groups whose products do the same job, so a post that lists several of them asks for one ("Nagios, Zabbix, PRTG"). Active Directory and DHCP share a group and are two asks. */
export const SAME_JOB: ReadonlySet<string> = new Set([
  'actix_web', 'agentic_ai', 'api_gateway', 'artifact_management', 'bi_visualization', 'bpm_lowcode', 'cdn', 'chartjs_recharts', 'ci_servers', 'config_management',
  'data_catalog_lineage', 'data_visualization_py', 'database_migrations', 'datadog', 'edr', 'error_tracking', 'etl_tools', 'firewall_platforms', 'fivetran', 'game_engines',
  'github', 'infra_monitoring', 'java_app_servers', 'java_build_tools', 'kotlin_multiplatform', 'langchain', 'message_queues', 'model_serving', 'performance_testing',
  'product_analytics', 'security_certifications', 'service_mesh', 'siem_soc', 'software_supply_chain_security', 'state_management', 'statistical_software', 'timescaledb',
  'unit_testing', 'vector_databases', 'virtualization', 'vulnerability_management', 'web_analytics', 'wireframing_prototyping', 'wordpress_cms', 'xgboost',
]);

/** Names inside those groups that say the kind of work, not one product: any tool of the group still shows them. */
export const GROUP_NAMES: ReadonlySet<string> = new Set([
  'ai agents', 'vector databases', 'business intelligence', 'data visualization', 'siem', 'edr', 'virtualization', 'disaster recovery', 'incident response',
  'threat hunting', 'security operations center', 'vulnerability assessment', 'load testing', 'stress testing', 'integration testing', 'unit testing',
  'text mining', 'sentiment analysis', 'named entity recognition', 'model deployment', 'wireframing', 'prototyping', 'motion graphics', 'incident management',
  'problem management', 'production support', 'offline storage', 'identity and access management', 'mfa', 'routing and switching',
  'microsoft office', 'office 365', 'adobe creative suite', 'digital forensics', 'privileged access management', 'data warehousing', 'configuration management',
  'nist', 'devsecops', 'endpoint security', 'grc', 'behavior driven development', 'cucumber', 'gherkin', 'xgboost', 'windows server', 'change data capture', 'ar/vr', 'database migration',
  'data migration', 'metadata management', 'storage area network', 'san', 'nas', 'event driven architecture', 'load balancing', 'ci/cd', 'mvc', 'apache hadoop', 'visual basic', 'encryption', 'monorepo', 'sap', 'performance testing', 'network security',
]);

/** Filed under a product of its own right in the skill list, and still a different thing: T-SQL is neither PL/SQL nor SQL Server, and SOA is not microservices. */
export const OWN_NAMES: ReadonlySet<string> = new Set([
  'T-SQL', 'Service Oriented Architecture', 'Salesforce Lightning', 'Salesforce Flow', 'Salesforce DX', 'Salesforce Marketing Cloud', 'Salesforce Platform Developer I', 'Salesforce Platform Developer II', 'Salesforce Certified Administrator',
]);

/** A name that holds another: a resume with MS Office names Word, one with ESXi names VMware. Keys and values are names of the wide list. */
export const ALSO_NAMES: Readonly<Record<string, readonly string[]>> = {
  VMware: ['VMware vSphere', 'VMware ESXi', 'vCenter', 'vMotion', 'VMware NSX', 'VMware Horizon'],
  Citrix: ['XenApp', 'XenDesktop', 'Citrix NetScaler', 'Xen'],
  LAN: ['LAN/WAN', 'VLAN'],
  WAN: ['LAN/WAN'],
  'LAN/WAN': ['LAN', 'WAN'],
  Windows: ['Windows Server', 'Windows 10', 'Windows 7', 'Windows 11', 'Windows XP'],
  Unix: ['Solaris', 'AIX', 'HP-UX', 'FreeBSD'],
  Routing: ['Routing and Switching', 'BGP', 'OSPF', 'EIGRP'],
  Switching: ['Routing and Switching', 'VLAN'],
  'Network Monitoring': ['Nagios', 'Zabbix', 'SolarWinds', 'PRTG', 'Icinga'],
  'Routing Protocols': ['BGP', 'OSPF', 'EIGRP', 'RIP', 'IS-IS'],
  'Database Administration': ['Oracle RAC', 'RMAN'],
  'Database Backup and Recovery': ['RMAN', 'Veeam', 'Commvault'],
  'Microsoft Word': ['Microsoft Office'],
  'Microsoft Excel': ['Microsoft Office'],
  'Microsoft PowerPoint': ['Microsoft Office'],
  'Microsoft Outlook': ['Microsoft Office'],
  'Microsoft Office': ['Microsoft Word', 'Microsoft PowerPoint'],
  'Adobe Photoshop': ['Adobe Creative Suite'],
  'Adobe Illustrator': ['Adobe Creative Suite'],
  'Adobe InDesign': ['Adobe Creative Suite'],
  MVC: ['Spring MVC'],
  'Web Services': ['SOAP', 'WSDL', 'JAX-WS', 'JAX-RS', 'WCF'],
  J2EE: ['JSP', 'Servlets', 'EJB', 'JMS', 'JSF', 'Struts'],
  SOAP: ['WSDL', 'JAX-WS'],
  XML: ['XSLT', 'XSD', 'JAXB'],
  'Version Control': ['SVN', 'CVS', 'Perforce', 'Mercurial', 'ClearCase', 'Team Foundation Server'],
  Firewalls: ['Cisco ASA', 'Palo Alto', 'Fortinet', 'Check Point', 'pfSense', 'SonicWall'],
  'IDS/IPS': ['Snort', 'Suricata'],
  'SAP FICO': ['SAP FI', 'SAP CO'],
  'SAP FI': ['SAP FICO'],
  'SAP CO': ['SAP FICO'],
  'SAP PI': ['SAP CPI'],
  'SAP WM': ['SAP EWM'],
  'Oracle Financials': ['Oracle General Ledger', 'Oracle Payables', 'Oracle Receivables', 'Oracle Fixed Assets'],
  ERP: ['SAP', 'Oracle ERP', 'Oracle EBS', 'Odoo', 'NetSuite', 'Microsoft Dynamics'],
  SDLC: ['Waterfall'],
  'Data Analysis': ['Exploratory Data Analysis'],
  'UI/UX': ['UI Design', 'UX Design'],
  'UX Design': ['UI/UX'],
  'UI Design': ['UI/UX'],
};

/**
 * The same, for names the wide list leaves to the skill list (Linux, Selenium) or that are only a way of writing it
 * ("SAP: ECC 6.0"). Keys are names of the wide list, values are written as a resume writes them.
 */
export const ALSO_WRITTEN: Readonly<Record<string, readonly string[]>> = {
  // "!": also an ordinary word, so its capital letter counts.
  'Salesforce Flow': ['Flows!', 'Flow!'],
  'UNIX/Linux': ['Unix', 'Linux', 'Ubuntu', 'Red Hat', 'RHEL', 'CentOS', 'Debian', 'Solaris', 'AIX', 'HP-UX'],
  'SAP ECC': ['SAP: ECC', 'ECC 6.0', 'ECC 5.0', 'ECC6', 'ECC6.0'],
  'Test Automation': ['Selenium', 'Selenium WebDriver', 'QTP', 'Appium', 'Katalon', 'Cypress', 'Playwright', 'TestComplete', 'Ranorex', 'Protractor', 'Robot Framework', 'TestNG'],
  // What a kind of tool is, answered by naming one. Never the other way round: "a reverse proxy" does not name Nginx.
  'Infrastructure as Code': ['Terraform', 'CloudFormation', 'Pulumi', 'Bicep', 'AWS CDK', 'OpenTofu'],
  'Event Streaming': ['Kafka', 'Kinesis', 'Pulsar', 'Redpanda', 'Event Hubs'],
  'Workflow Orchestration': ['Airflow', 'Prefect', 'Dagster', 'Luigi', 'Argo Workflows', 'Step Functions'],
  'Reverse Proxy': ['Nginx', 'HAProxy', 'Traefik', 'Envoy'],
  'Graph Database': ['Neo4j', 'Neptune', 'JanusGraph', 'ArangoDB', 'TigerGraph'],
  'Time Series Database': ['TimescaleDB', 'InfluxDB', 'QuestDB'],
  'Columnar Database': ['ClickHouse', 'Redshift', 'Vertica', 'BigQuery', 'DuckDB'],
  'In-Memory Cache': ['Redis', 'Memcached', 'Hazelcast'],
  'Key-Value Store': ['Redis', 'DynamoDB', 'RocksDB', 'LevelDB', 'etcd'],
  'Smart Contracts': ['Solidity', 'Vyper'],
  'Experiment Tracking': ['Weights & Biases', 'W&B', 'wandb', 'MLflow', 'TensorBoard', 'Neptune.ai', 'ClearML', 'Comet ML', 'DVC'],
  Firewalls: ['iptables', 'nftables', 'ufw', 'firewalld', 'security groups', 'FortiGate', 'Windows Firewall'],
  'Object-Relational Mapping': ['Hibernate', 'JPA', 'Sequelize', 'Prisma', 'TypeORM', 'SQLAlchemy', 'Django ORM', 'Entity Framework', 'Drizzle', 'MyBatis'],
  'Single Sign-On': ['Keycloak', 'Okta', 'ADFS', 'Auth0', 'Ping Identity'],
  'SSL/TLS': ["Let's Encrypt", 'Certbot'],
  'IDS/IPS': ['Zeek', 'OSSEC'],
  'Distributed Task Queue': ['Celery', 'Sidekiq', 'BullMQ'],
  // Kinds of work, answered by the way people tell them (29 Dec 2026).
  'Technical Support': ['Help Desk', 'helpdesk support', 'Service Desk', 'desktop support', 'end user support', 'IT help desk'],
  'Material Design': ['Angular Material', 'Material UI', 'MUI', 'Vuetify'],
  'System Administration': ['Linux Administration', 'Windows Administration', 'Server Administration', 'Unix Administration', 'Sysadmin', 'server maintenance'],
  'Data Analysis': ['Data Analyst', 'analyzed data', 'analysed data', 'analyzing data', 'analysing data', 'analyze data', 'data analytics'],
  'Hardware Troubleshooting': ['hardware installation', 'hardware repair', 'hardware upgrades', 'hardware support', 'hardware maintenance', 'hardware configuration', 'PC repair', 'computer repair'],
  'UI/UX': ['UI Designer', 'UX Designer', 'Web Designer', 'website designer', 'user interface design', 'wireframes'],
  'UX Design': ['UX Designer', 'user research', 'usability testing', 'wireframes'],
  'Defect Tracking': ['Bugzilla', 'MantisBT', 'bug reports', 'bug reporting', 'defect reports', 'logged defects', 'reported bugs'],
};

/**
 * Short forms that mean the product only beside words of its own field: "Lambda" on a line about AWS, "AD" on a line about
 * Windows. Keys are names of the wide list.
 */
export const SHORT_FORMS: Readonly<Record<string, { form: RegExp; beside: RegExp }>> = {
  'AWS Glue': { form: /(?<![\w-])Glue(?![\w-])/g, beside: /\b(?:AWS|Amazon|S3|Athena|Redshift|EMR|Lambda|PySpark|Spark|ETL|Kinesis)\b/i },
  'AWS Lambda': { form: /(?<![\w-])Lambdas?(?![\w-])/g, beside: /\b(?:AWS|Amazon|EC2|S3|DynamoDB|API\s+Gateway|CloudWatch|SQS|SNS|serverless|Step\s+Functions)\b/i },
  'Active Directory': { form: /(?<![\w/&-])(?:MS\s?)?AD(?![\w/&-])/g, beside: /\b(?:windows|server|GPO|group\s+polic\w+|DNS|DHCP|LDAP|domain|exchange|O365|office\s*365|azure|entra|SCCM|intune|kerberos)\b/i },
  'Microsoft Sentinel': { form: /(?<![\w-])Sentinel(?![\w-])/g, beside: /\b(?:SIEM|KQL|azure|microsoft|defender|splunk|qradar|SOC|alerts?|analytic\s+rules?)\b/i },
  'Burp Suite': { form: /(?<![\w-])Burp(?![\w-])/g, beside: /\b(?:nmap|metasploit|OWASP|ZAP|kali|nessus|pentest\w*|penetration|vulnerab\w+|security|wireshark)\b/i },
};
