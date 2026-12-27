/**
 * Tools that do the same job (owner request, 27 Dec 2026). A post that writes "Jenkins, TeamCity or similar" or
 * "frameworks such as React and Angular" asks for one of them, and another tool of the same line answers "or similar".
 * Names are written as a post writes them; capitals, dots and spaces do not matter. A name stands in a list only when
 * people really choose between its members: Docker and Kubernetes are used together, so they share no list.
 */
/** The first lists hold languages: "scripting languages such as Python or Ruby" does not accept Java, only "or similar" does. */
export const LANGUAGE_LISTS = 5;
export const SAME_JOB_TOOLS: ReadonlyArray<readonly string[]> = [
  // languages
  ['Java', 'Python', 'Node.js', 'node_js', 'C++', 'cpp', 'C#', 'csharp', 'Go', 'Ruby', 'PHP', 'Kotlin', 'Scala', 'Rust', 'Perl', 'Swift', 'C', 'Elixir', 'Groovy', 'Dart', 'VB.NET', 'Visual Basic', 'VBScript', '.NET', 'ASP.NET'],
  ['Bash', 'Bash / Shell', 'PowerShell', 'Perl', 'Python', 'Korn Shell', 'AWK', 'VBScript', 'Batch Files'],
  ['R', 'Python', 'Julia', 'SAS', 'MATLAB', 'SPSS', 'Stata', 'statistical_software'],
  ['Objective-C', 'Swift'],
  ['JavaScript', 'TypeScript', 'CoffeeScript'],
  // web
  ['React', 'Angular', 'Vue', 'Vue.js', 'Svelte', 'Ember.js', 'Backbone.js', 'Knockout.js', 'SolidJS', 'Preact', 'ExtJS', 'Dojo', 'Aurelia', 'Polymer', 'Durandal'],
  ['Next.js', 'next_js', 'Nuxt.js', 'nuxtjs', 'Remix', 'Gatsby', 'SvelteKit', 'Astro'],
  ['Redux', 'Zustand', 'MobX', 'Recoil', 'Jotai', 'NgRx', 'Pinia', 'Context API', 'XState', 'state_management'],
  ['Tailwind CSS', 'Bootstrap', 'Material UI', 'Chakra UI', 'Ant Design', 'Bulma', 'Foundation CSS', 'Semantic UI', 'shadcn/ui', 'Radix UI'],
  ['Sass', 'sass_scss', 'Sass / SCSS', 'Less CSS', 'Stylus', 'PostCSS'],
  ['Webpack', 'Vite', 'Rollup', 'Parcel', 'esbuild', 'Turbopack', 'Gulp', 'Grunt', 'Browserify'],
  ['npm', 'Yarn', 'pnpm', 'Bower'],
  ['Chart.js', 'Recharts', 'Highcharts', 'D3.js', 'd3js', 'ECharts', 'Plotly', 'chartjs_recharts'],
  ['WordPress', 'Drupal', 'Joomla', 'Typo3', 'Umbraco', 'Sitecore', 'Kentico', 'AEM', 'Contentful', 'Strapi', 'Sanity', 'Ghost CMS', 'wordpress_cms'],
  ['Shopify', 'Magento', 'WooCommerce', 'PrestaShop', 'OpenCart', 'BigCommerce'],
  ['jQuery Mobile', 'Sencha', 'ExtJS', 'Dojo', 'Ionic'],
  // backend
  ['Django', 'Flask', 'FastAPI', 'Tornado', 'Pyramid', 'Bottle', 'Sanic'],
  ['Express', 'Express.js', 'NestJS', 'Fastify', 'Koa', 'Hapi', 'Sails.js'],
  ['Laravel', 'Symfony', 'CodeIgniter', 'Zend', 'CakePHP', 'Yii', 'Slim Framework', 'Slim'],
  ['Spring Boot', 'Quarkus', 'Micronaut', 'Dropwizard', 'Play Framework', 'Vert.x', 'Struts', 'Spring MVC', 'JSF', 'Helidon'],
  ['Hibernate', 'JPA', 'MyBatis', 'JOOQ', 'Spring Data'],
  ['Prisma', 'TypeORM', 'Sequelize', 'Drizzle ORM', 'Knex'],
  ['Entity Framework', 'Dapper', 'NHibernate'],
  ['Django', 'Ruby on Rails', 'Laravel', 'Spring Boot', 'Express'],
  ['Gin', 'Echo', 'Echo Framework', 'Fiber'],
  ['Tomcat', 'WebLogic', 'WebSphere', 'JBoss', 'WildFly', 'GlassFish', 'Jetty', 'java_app_servers'],
  ['Nginx', 'Apache HTTP Server', 'IIS', 'Caddy', 'HAProxy', 'Traefik', 'Envoy'],
  ['Kafka', 'RabbitMQ', 'ActiveMQ', 'Amazon SQS', 'Google Pub/Sub', 'Apache Pulsar', 'NATS', 'ZeroMQ', 'Azure Service Bus', 'IBM MQ', 'Amazon Kinesis', 'aws_kinesis', 'message_queues'],
  ['Celery', 'Sidekiq', 'BullMQ', 'Hangfire'],
  ['Kong', 'API Gateway', 'Zuul', 'KrakenD', 'Ocelot', 'Apigee', 'api_gateway'],
  ['MuleSoft', 'TIBCO', 'WebMethods', 'Dell Boomi', 'IBM Integration Bus', 'WSO2', 'BizTalk', 'Oracle SOA', 'Apache Camel', 'enterprise_integration'],
  ['Maven', 'Gradle', 'Apache Ant', 'Ant', 'java_build_tools'],
  ['MVC', 'MVVM', 'MVP', 'MVVM Architecture'],
  // data
  ['MySQL', 'PostgreSQL', 'Oracle', 'Oracle Database', 'oracle_db', 'SQL Server', 'Microsoft SQL Server', 'sql_server', 'MariaDB', 'SQLite', 'DB2', 'Sybase', 'CockroachDB'],
  ['MongoDB', 'Cassandra', 'Apache Cassandra', 'DynamoDB', 'CouchDB', 'Couchbase', 'Redis', 'HBase', 'Cosmos DB', 'azure_cosmos_db', 'Neo4j', 'Riak', 'ScyllaDB', 'RethinkDB', 'Firebase'],
  ['Redis', 'Memcached', 'Hazelcast'],
  ['Elasticsearch', 'OpenSearch', 'Solr', 'Apache Solr', 'Lucene', 'Algolia'],
  ['Snowflake', 'BigQuery', 'Google BigQuery', 'Redshift', 'Amazon Redshift', 'Azure Synapse', 'Databricks', 'Teradata', 'Vertica', 'Greenplum', 'Netezza', 'ClickHouse'],
  ['Informatica', 'Talend', 'SSIS', 'IBM DataStage', 'Pentaho', 'Ab Initio', 'Azure Data Factory', 'AWS Glue', 'Matillion', 'Alteryx', 'NiFi', 'Fivetran', 'Airbyte', 'etl_tools'],
  ['Airflow', 'Apache Airflow', 'Prefect', 'Dagster', 'Luigi', 'Oozie', 'AWS Step Functions'],
  ['Power BI', 'Tableau', 'Looker', 'Looker Studio', 'QlikView', 'Qlik Sense', 'Metabase', 'Apache Superset', 'Amazon QuickSight', 'MicroStrategy', 'Cognos', 'BusinessObjects', 'Spotfire', 'OBIEE', 'Sisense', 'SSRS', 'Crystal Reports', 'bi_visualization'],
  ['Matplotlib', 'Seaborn', 'Plotly', 'Bokeh', 'ggplot2', 'data_visualization_py'],
  ['Apache Spark', 'Apache Flink', 'Apache Storm', 'Apache Beam', 'Spark Streaming', 'Google Dataflow'],
  ['Apache Kafka', 'Kafka', 'Amazon Kinesis', 'Apache Pulsar'],
  ['Hive', 'Impala', 'Presto', 'Trino', 'Pig', 'Spark SQL'],
  ['Cloudera', 'Hortonworks', 'MapR'],
  // AI
  ['PyTorch', 'TensorFlow', 'Keras', 'JAX', 'MXNet', 'Caffe', 'Theano'],
  ['XGBoost', 'LightGBM', 'CatBoost', 'Random Forest'],
  ['Pinecone', 'Weaviate', 'Chroma', 'Qdrant', 'Milvus', 'FAISS', 'pgvector', 'vector_databases'],
  ['LangChain', 'LlamaIndex', 'Haystack', 'LangGraph', 'Semantic Kernel', 'CrewAI', 'AutoGen'],
  ['MLflow', 'Weights & Biases', 'Kubeflow', 'DVC', 'TensorBoard', 'Neptune', 'Comet', 'ClearML'],
  ['spaCy', 'NLTK', 'Gensim', 'Hugging Face'],
  ['Amazon SageMaker', 'Vertex AI', 'Azure Machine Learning'],
  ['OpenAI API', 'Gemini API', 'Azure OpenAI', 'Amazon Bedrock', 'Llama', 'Ollama'],
  // cloud and DevOps
  ['AWS', 'Azure', 'Microsoft Azure', 'GCP', 'Google Cloud Platform', 'Oracle Cloud', 'IBM Cloud', 'Alibaba Cloud', 'DigitalOcean', 'OpenStack', 'Linode'],
  ['Heroku', 'Vercel', 'Netlify', 'Render', 'Pivotal Cloud Foundry', 'Cloud Foundry', 'Google App Engine', 'Azure App Service', 'Elastic Beanstalk'],
  ['Jenkins', 'GitLab CI', 'GitLab CI/CD', 'GitHub Actions', 'CircleCI', 'Travis CI', 'TeamCity', 'Bamboo', 'Azure DevOps', 'Azure Pipelines', 'Bitbucket Pipelines', 'GoCD', 'Drone CI', 'Buildkite', 'Concourse', 'AWS CodePipeline', 'Harness', 'Tekton', 'Spinnaker', 'ci_servers'],
  ['Argo CD', 'argocd', 'Flux CD', 'Spinnaker'],
  ['Terraform', 'CloudFormation', 'AWS CloudFormation', 'Pulumi', 'Bicep', 'ARM Templates', 'AWS CDK', 'OpenTofu', 'Crossplane'],
  ['Ansible', 'Chef', 'Puppet', 'SaltStack', 'config_management'],
  ['Kubernetes', 'Docker Swarm', 'OpenShift', 'Amazon ECS', 'aws_ecs', 'Nomad', 'Rancher'],
  ['Docker', 'Podman', 'containerd'],
  ['Prometheus', 'Grafana', 'Datadog', 'New Relic', 'Dynatrace', 'AppDynamics', 'Nagios', 'Zabbix', 'Icinga', 'PRTG', 'SolarWinds', 'CloudWatch', 'Amazon CloudWatch', 'Azure Monitor', 'ELK Stack', 'elk_stack', 'Splunk', 'infra_monitoring'],
  ['ELK Stack', 'Splunk', 'Loki', 'Fluentd', 'Sumo Logic', 'Graylog'],
  ['Istio', 'Linkerd', 'Consul', 'service_mesh'],
  ['PagerDuty', 'Opsgenie'],
  ['Git', 'SVN', 'Subversion', 'CVS', 'Perforce', 'Mercurial', 'ClearCase', 'Team Foundation Server', 'Visual SourceSafe', 'PVCS'],
  ['GitHub', 'GitLab', 'Bitbucket', 'Gerrit'],
  ['Artifactory', 'Nexus Repository', 'Harbor', 'artifact_management'],
  ['HashiCorp Vault', 'AWS Secrets Manager', 'Azure Key Vault', 'CyberArk'],
  // systems and networks
  ['VMware', 'VMware vSphere', 'VMware ESXi', 'Hyper-V', 'KVM', 'Xen', 'Proxmox', 'Citrix', 'Nutanix', 'VirtualBox', 'virtualization'],
  ['Linux', 'Unix', 'UNIX/Linux', 'Red Hat', 'CentOS', 'Ubuntu', 'Debian', 'SUSE', 'Solaris', 'AIX', 'HP-UX', 'Fedora', 'Rocky Linux'],
  ['Cisco', 'Juniper', 'Arista', 'Aruba', 'Extreme Networks', 'Brocade', 'MikroTik', 'cisco_networking'],
  ['Cisco ASA', 'Palo Alto', 'Fortinet', 'Check Point', 'SonicWall', 'pfSense', 'Sophos', 'WatchGuard', 'Barracuda', 'firewall_platforms'],
  ['F5', 'HAProxy', 'Citrix NetScaler', 'Elastic Load Balancing'],
  ['GNS3', 'Cisco Packet Tracer', 'packet_tracer', 'EVE-NG'],
  ['Veeam', 'Veritas', 'Commvault', 'Backup Exec', 'Avamar', 'Acronis', 'Arcserve'],
  ['ServiceNow', 'Remedy', 'Zendesk', 'Freshdesk', 'Freshservice', 'Jira Service Management', 'ManageEngine'],
  ['Control-M', 'Autosys'],
  // security
  ['Splunk', 'QRadar', 'Microsoft Sentinel', 'ArcSight', 'LogRhythm', 'AlienVault', 'Wazuh', 'Splunk Enterprise Security', 'Sumo Logic', 'Elastic Security', 'Security Onion', 'siem_soc'],
  ['CrowdStrike', 'SentinelOne', 'Microsoft Defender', 'Carbon Black', 'Cylance', 'Cortex XDR', 'Symantec', 'McAfee', 'Trend Micro', 'Sophos', 'edr'],
  ['Snort', 'Suricata', 'Zeek', 'OSSEC'],
  ['Nessus', 'Tenable', 'Qualys', 'Rapid7', 'Nexpose', 'OpenVAS', 'vulnerability_management'],
  ['Burp Suite', 'OWASP ZAP', 'Acunetix', 'AppScan'],
  ['Veracode', 'Checkmarx', 'Fortify', 'Snyk', 'SonarQube', 'code_quality_tools', 'Trivy'],
  ['Wireshark', 'tcpdump'],
  ['Okta', 'Ping Identity', 'SailPoint', 'Auth0', 'Keycloak', 'JumpCloud', 'CyberArk'],
  ['EnCase', 'FTK', 'Autopsy', 'Volatility', 'digital_forensics'],
  ['Ghidra', 'IDA Pro'],
  ['ISO 27001', 'NIST', 'SOC 2', 'PCI DSS', 'HIPAA', 'GDPR', 'SOX', 'COBIT', 'security_compliance'],
  ['CISSP', 'CISM', 'CISA', 'CEH', 'OSCP', 'CompTIA Security+', 'SC-200', 'CySA+', 'GCIH', 'GSEC', 'GPEN', 'CCSP', 'BTL1', 'security_certifications'],
  ['CCNA', 'CCNP', 'CCIE', 'CompTIA Network+', 'JNCIA'],
  ['MCSE', 'MCSA', 'RHCSA', 'RHCE', 'CompTIA A+'],
  // testing
  ['Selenium', 'Cypress', 'Playwright', 'Puppeteer', 'WebdriverIO', 'Protractor', 'TestCafe', 'Katalon', 'Appium', 'QTP', 'Ranorex', 'TestComplete', 'Robot Framework', 'Tosca', 'Nightwatch'],
  ['Appium', 'Espresso', 'XCUITest', 'Detox', 'Selendroid'],
  ['JUnit', 'TestNG', 'Mockito', 'Spock'],
  ['Jest', 'Mocha', 'Jasmine', 'Karma', 'Vitest', 'React Testing Library', 'Enzyme', 'Chai', 'QUnit'],
  ['PyTest', 'unittest', 'Robot Framework', 'Behave'],
  ['NUnit', 'xUnit', 'MSTest'],
  ['JMeter', 'LoadRunner', 'Gatling', 'Locust', 'k6', 'BlazeMeter', 'performance_testing'],
  ['Postman', 'SoapUI', 'Rest Assured', 'Insomnia', 'Karate', 'Newman'],
  ['Jira', 'Bugzilla', 'MantisBT', 'Quality Center', 'ClearQuest', 'Trello', 'Asana', 'Azure DevOps', 'Rally', 'ClickUp', 'Monday.com'],
  ['TestRail', 'TestLink', 'Zephyr', 'Xray', 'qTest', 'Quality Center'],
  ['Cucumber', 'SpecFlow', 'Behave', 'bdd_cucumber'],
  // mobile
  ['React Native', 'Flutter', 'Ionic', 'Xamarin', '.NET MAUI', 'Apache Cordova', 'Kotlin Multiplatform', 'NativeScript'],
  ['Unity', 'Unreal Engine', 'Godot', 'Cocos2d-x', 'game_engines'],
  ['Dagger', 'Hilt', 'Koin'],
  // packages, design and office
  ['UiPath', 'Automation Anywhere', 'Blue Prism', 'Power Automate', 'rpa'],
  ['Salesforce', 'HubSpot', 'Zoho', 'Microsoft Dynamics', 'crm_platforms'],
  ['SAP', 'Oracle ERP', 'Odoo', 'NetSuite', 'Microsoft Dynamics', 'Oracle EBS', 'sap_erp'],
  ['Pega', 'Appian', 'OutSystems', 'Mendix', 'PowerApps', 'bpm_lowcode'],
  ['Figma', 'Sketch', 'Adobe XD', 'InVision', 'Axure', 'Balsamiq', 'Zeplin', 'Framer', 'wireframing_prototyping'],
  ['Adobe Photoshop', 'GIMP', 'CorelDRAW', 'Adobe Illustrator', 'Inkscape', 'Canva', 'adobe_creative'],
  ['Google Analytics', 'Mixpanel', 'Amplitude', 'web_analytics', 'product_analytics'],
  ['Visual Studio Code', 'VS Code', 'vscode', 'IntelliJ IDEA', 'Eclipse', 'NetBeans', 'PyCharm', 'Visual Studio', 'WebStorm'],
  ['Scrum', 'Agile', 'Kanban', 'scrum_agile', 'SAFe'],
  ['GitHub Copilot', 'Cursor', 'Claude Code', 'ai_coding_assistants'],
];

/** Two names that do different things and are still one ask when a slash joins them. Written the plain way: small letters, no signs. */
export const EITHER_WITH_SLASH: ReadonlyArray<readonly string[]> = [
  ['restapis', 'restfulapis', 'soap', 'soapwebservices', 'soapservices', 'webservices', 'graphql'],
  ['json', 'xml', 'yaml'],
  ['android', 'androiddevelopment', 'ios', 'iosdevelopment'],
  ['bigdata', 'bigdatatechnologies', 'hadoop', 'hadoopecosystem'],
  ['windows', 'linux', 'unix', 'unixlinux', 'macos'],
];

/**
 * Names for a kind of tool. "CI/CD tools such as Jenkins or GoCD" and "Networking: DNS, VPN" are asks for the tools named
 * after them; the kind in front only introduces them and is not asked for a second time.
 */
export const KIND_NAMES: ReadonlySet<string> = new Set([
  'ci/cd', 'ci/cd pipelines', 'continuous integration', 'continuous delivery', 'continuous deployment', 'ci', 'ci servers', 'build automation', 'devops', 'nosql', 'rdbms', 'relational databases', 'databases',
  'orm', 'object-relational mapping', 'message queues', 'event streaming', 'messaging', 'monitoring', 'monitoring & observability', 'observability', 'infrastructure monitoring', 'network monitoring', 'log management', 'logging',
  'configuration management', 'infrastructure as code', 'version control', 'source control', 'mvc', 'mvc framework', 'mvc frameworks', 'state management', 'unit testing', 'unit test', 'unit tests', 'integration testing', 'test automation',
  'automation testing', 'automated tests', 'api testing', 'performance testing', 'load testing', 'browser e2e testing', 'end-to-end testing', 'e2e testing', 'data visualization', 'business intelligence', 'business intelligence & visualization', 'bi', 'dashboards',
  'etl', 'etl pipelines', 'etl tools', 'data integration', 'data warehousing', 'workflow orchestration', 'vector databases', 'containerization', 'container orchestration', 'siem', 'soar', 'edr', 'xdr', 'edr, xdr', 'ids/ips', 'firewalls', 'firewall', 'waf',
  'virtualization', 'virtualisation', 'load balancing', 'load balancers', 'reverse proxy', 'caching', 'caching strategies', 'web services', 'cloud', 'cloud computing', 'networking', 'networking basics', 'networking concepts', 'networking fundamentals', 'networking protocols', 'computer networks',
  'network protocols', 'network security', 'tcp/ip & networking fundamentals', 'routing', 'routing protocols', 'operating systems', 'operating systems concepts', 'design patterns', 'deep learning', 'big data', 'big data technologies', 'relational database',
  'defect tracking', 'bug tracking', 'incident management', 'project management tools', 'identity and access management', 'iam', 'web analytics', 'cms', 'crm', 'crm platforms', 'erp', 'rpa', 'penetration testing', 'vulnerability management',
  'vulnerability assessment', 'security compliance', 'compliance', 'agile methodologies', 'smart contracts', 'graph database', 'time series database', 'experiment tracking', 'model serving', 'mlops', 'agentic ai', 'ai agents', 'secrets management', 'error tracking',
  'data modeling', 'data modelling', 'offline storage', 'data persistence', 'local storage', 'cross-platform development', 'static analysis', 'code quality', 'documentation', 'backup', 'disaster recovery', 'mobile testing', 'wireframing', 'prototyping', 'api documentation',
]);
