// ============================================================
// The wide list: names of tools, platforms, protocols and standards across all of computer science and IT
// (owner decision, 26 Dec 2026: the engine must not be limited to the branches that have skill cards).
// These are names only. They are looked for in a resume only when a CS post asks for one (v6/openNames.ts), so a
// stray word on a resume can never become a skill. A name that is on no list still gets a row from the post itself.
//
// One entry: "Name|other spelling|other spelling". Hyphens, joined words, plurals and versions are handled for every
// name by engine/skillName.ts. A "!" marks a name that is also an ordinary word: it needs its capital letter and a
// place where names stand (a list, or after "in", "with", "using"). A "~" marks an ordinary noun that is the skill itself
// ("encryption"): the post must write it as a name, and the resume may write it any way.
// Whole fields ("Web Development", "Cloud Computing") are left out on purpose: people show them by naming what they used,
// so a report must never call a React developer's web development missing.
// ============================================================

export type NameField =
  | 'languages' | 'web' | 'backend' | 'data' | 'ai' | 'cloud' | 'networks' | 'systems' | 'security' | 'testing' | 'mobile' | 'enterprise' | 'design' | 'practices' | 'certificates';

const FIELDS: Record<NameField, string> = {
  languages: `
MUMPS|InterSystems Cache|Cache ObjectScript
Progress 4GL|Progress OpenEdge|OpenEdge ABL
WML
J2EE|Java EE|Java EE Applications|JEE|Java Enterprise Edition|Jakarta EE
JSP|JavaServer Pages|Java Server Pages
Servlets|Java Servlets|Servlet
EJB|Enterprise JavaBeans
.NET Framework
ASP.NET MVC
ASP.NET Web API
VBA|Visual Basic for Applications
PL/SQL|PLSQL
VBScript|VBS
Visual Basic|VB|VB6|Visual Basic 6.0|Classic VB
VB.NET|Visual Basic .NET
Classic ASP|ASP|Active Server Pages|MS ASP
Delphi|Object Pascal
PowerBuilder
FoxPro|Visual FoxPro
RPG|RPGLE|RPG400|RPG ILE
Ada!
Assembler|HLASM
Korn Shell|KSH
AWK|GAWK
Batch Files|Batch Scripting|Windows Batch
ActionScript
ColdFusion|Cold Fusion|CFML
XML
XSLT|XSL
XSD|XML Schema
XPath
XQuery
JSON
YAML
DTD
Regular Expressions|Regex|RegExp
Zig!
Nim!
Crystal!
Tcl
Scheme!
Racket
OCaml
Prolog
Lisp|Common Lisp
Fortran
Pascal!
Smalltalk
Vala
Hack!
Ballerina
AutoIt
AutoHotkey
AppleScript
Apex Code
CoffeeScript
Elm!
ReasonML
PureScript
CUDA
OpenCL
OpenGL
Vulkan
DirectX
WebGL
GLSL
Qt
GTK
MFC|Microsoft Foundation Classes
Win32|Win32 API
COM|COM+|DCOM
ActiveX
WPF|Windows Presentation Foundation
WinForms|Windows Forms
WCF|Windows Communication Foundation
WinUI
UWP
XAML
Silverlight
ADO.NET|ADO|MS ADO
LINQ
Dapper
Razor|Razor Pages
Swing|Java Swing
AWT
JavaFX
Applets|Java Applets
JavaBeans|Java Beans
JDK
JVM
JDBC
JNDI
JMS|Java Message Service
JAXB
JAXP
JAX-WS|JAXWS
JAX-RS|JAXRS
JAX-RPC
JSTL
JTA
RMI
Java Multithreading|Multithreading|Multi-threading|Multi Threading
Concurrency
Design Patterns|Factory Pattern|Singleton Pattern|DAO Pattern
Object-Relational Mapping|ORM|ORM Frameworks|ORM Tools
`,
  web: `
WordPress|Word Press
Shopify
ESLint
Lerna
Context API
AJAX
MVC|Model View Controller|Model-View-Controller|MVC Architecture
MVVM
DHTML
XHTML
HTML Emails|HTML Email
Backbone.js|Backbone!|BackboneJS
Knockout.js|Knockout!|KnockoutJS
ExtJS|Ext JS|Sencha
Dojo|Dojo Toolkit
YUI
Prototype.js
Mustache!
Handlebars!|Handlebars.js
EJS
Pug
Gulp|Gulp.js|GulpJS
Grunt|Grunt.js|GruntJS
Bower
Yarn!
pnpm
Bun!
Deno
Rollup!
Parcel!
esbuild
Turbopack
Turborepo
Babel!
Browserify
RequireJS|Require.js
Lodash|Underscore.js|Underscore
Moment.js
Axios
Semantic UI
Foundation CSS|Zurb Foundation
Bulma!
Chakra UI
Ant Design|Antd
shadcn/ui|shadcn
Radix UI
PrimeNG
PrimeReact
Vuetify
Quasar!
Styled Components|styled-components
Emotion CSS
CSS Modules
Flexbox|CSS Flexbox
CSS Grid
BEM
PostCSS
Less CSS|LESS
Compass!
Three.js
GSAP
Framer Motion
Lottie
Highcharts
Chart.js
Recharts
ECharts
Leaflet
Mapbox
Google Maps API|Google Maps
SVG
HTML5 Canvas|Canvas API
Web Components
Lit!
Polymer!
Preact
Alpine.js|AlpineJS
HTMX
Astro!
Remix!
Gatsby
SvelteKit
SolidJS|Solid.js
Qwik
Ember.js|Ember|EmberJS
Meteor!|Meteor.js|MeteorJS
Aurelia!
Stimulus!
MobX
Recoil
Jotai
XState
NgRx
Pinia
Formik
React Hook Form
React Router
React Query
Zod
WooCommerce
Magento|Adobe Commerce
PrestaShop
OpenCart
BigCommerce
Squarespace
Wix
Webflow
Elementor
Divi!
Joomla
Drupal
Typo3
Umbraco
Sitecore
Kentico
Contentful
Strapi
Sanity!
Ghost CMS
AEM|Adobe Experience Manager|Adobe AEM
Liferay
Dreamweaver|Adobe Dreamweaver
cPanel
Google Analytics|GA4
Google Tag Manager|GTM
Google Search Console|Google Webmaster Tools
WebRTC
Web Workers
Service Workers
WebAssembly|WASM
Cross-browser Compatibility|Cross Browser Compatibility
DOM Manipulation|DOM
jQuery UI
jQuery Mobile
JSON-LD
`,
  backend: `
IBM DataPower|DataPower|Data Power
Tomcat|Apache Tomcat
Maven|Apache Maven
Gradle
Nginx
Kong
KrakenD
Zuul
Ocelot
RabbitMQ|Rabbit MQ
BullMQ
Dell Boomi|Boomi
ESB|Enterprise Service Bus
Camunda
BPMN
REST APIs|REST|REST API|RESTful APIs|RESTful Services|RESTful Web Services
SOAP|SOAP Web Services|SOAP Services
Web Services|Webservices|Web Service
WSDL
UDDI
OData
OpenAPI|Swagger
Protobuf|Protocol Buffers
Apache Thrift|Thrift
Apache Camel|Camel!
MuleSoft|Mule ESB
TIBCO
WebMethods
IBM MQ|WebSphere MQ|MQ Series
IBM Integration Bus|IIB|WebSphere Message Broker
WSO2
BizTalk|BizTalk Server
Oracle SOA|Oracle SOA Suite
Oracle Fusion Middleware
Oracle ADF|Application Development Framework|ADF Faces|ADF BC
WebSphere|IBM WebSphere|WebSphere Application Server
WebLogic|Oracle WebLogic
JBoss|JBoss EAP
WildFly
GlassFish
Jetty
JRun
IIS|Internet Information Services|Internet Information Server
Spring!|Spring Framework
Apache HTTP Server|Apache!|Apache Web Server|Apache HTTPD|httpd
HAProxy
Traefik
Envoy!
Caddy!
Gunicorn
uWSGI
Celery
Sidekiq
Struts!|Apache Struts
JSF|JavaServer Faces
PrimeFaces
Vaadin
Tapestry!
Wicket!
Play Framework
Akka
Vert.x
Quarkus
Micronaut
Dropwizard
Helidon
Spring MVC
Spring Security
Spring Data
Spring Cloud
Spring Batch
Spring WebFlux|WebFlux
Spring AI
JPA|Java Persistence API
MyBatis|iBATIS
JOOQ
Liquibase
Flyway
Entity Framework|EF Core
NHibernate
SignalR
Blazor
Hangfire
AutoMapper
MediatR
CodeIgniter
Symfony
CakePHP
Yii|Yii2
Zend|Zend Framework|Laminas
Slim Framework
Composer!
Sinatra
Hanami
Bottle!
Tornado!
Pyramid!
Sanic
Starlette
Pydantic
SQLAlchemy
Alembic
NestJS
Koa!
Hapi!
Fastify
Sails.js
Prisma
TypeORM
Sequelize
Drizzle ORM|Drizzle
Knex
Socket.IO
gRPC-Web
tRPC
Gin!
Echo Framework
Fiber!
GORM
Actix
Axum
Tokio
Rocket!
Phoenix Framework|Phoenix!
Erlang OTP
Ktor
NATS
ActiveMQ
ZeroMQ
Amazon SQS|SQS
Amazon SNS|SNS
Google Pub/Sub|Pub/Sub
Apache Pulsar|Pulsar
Stripe|Stripe API
Razorpay
PayPal|PayPal API
Twilio
SendGrid
Payment Gateways|Payment Gateway
Middleware~
CGI
Memcached|Memcache
Elastic APM
Apache Solr|Solr
Lucene
Algolia
Batch Processing
Domain Driven Design|DDD
Event Driven Architecture|EDA
CQRS
Event Sourcing
Service Oriented Architecture|SOA|Service Oriented
Distributed Systems
High Availability
Load Balancing|Load Balancers
Rate Limiting
`,
  data: `
MySQL
Apache Cassandra|Cassandra
Snowflake
BigQuery|Google BigQuery
Amazon Redshift|Redshift
Databricks
DB2|IBM DB2
Unity Catalog
DataHub
Apache Atlas
Tableau
Power BI|PowerBI|Microsoft Power BI
Amazon QuickSight|QuickSight
EViews
Sybase|SAP ASE
Informix
Teradata
Netezza
Vertica
Greenplum
Aster Data|Asteradata
SAP HANA|HANA
DB2 UDB|UDB
MariaDB
SQLite
CockroachDB
YugabyteDB
TiDB
SingleStore|MemSQL
ClickHouse
Apache Druid|Druid!
Apache Pinot
TimescaleDB
InfluxDB
CouchDB
Couchbase
Riak
RethinkDB
RavenDB
HBase
ScyllaDB
DynamoDB
Cosmos DB|Azure Cosmos DB
Neo4j
ArangoDB
Amazon Neptune
Supabase
PlanetScale
Microsoft Access|MS Access|Access!
Oracle
Oracle RAC|RAC|Real Application Clusters
SQL Server Always On|Always On|AlwaysOn|Always On Availability Groups
BTEQ
Attunity|Attunity Replicate
Robo 3T|Robomongo
RMAN|Recovery Manager
Data Guard|Oracle Data Guard|Dataguard
Oracle Data Pump|Data Pump|Datapump
Oracle Enterprise Manager|OEM
Oracle GoldenGate|GoldenGate
Oracle ASM|Automatic Storage Management
Oracle Forms|Oracle Forms and Reports|Oracle Reports|Forms and Reports
Oracle APEX|Application Express
Oracle EBS|Oracle E-Business Suite|Oracle Applications|Oracle Apps|Oracle E-Biz|EBS R12|Oracle R12|R12|Oracle 11i|E-Business Suite|E-Biz|EBiz
SQL Loader|SQL*Loader
SQL*Plus|SQLPlus
SQL Developer|Oracle SQL Developer
TOAD|Toad for Oracle
SSMS|SQL Server Management Studio
SSIS|SQL Server Integration Services
SSRS|SQL Server Reporting Services|MS SSRS|Microsoft SSRS
SSAS|SQL Server Analysis Services|Analysis Services
pgAdmin
phpMyAdmin
MySQL Workbench
DBeaver
Database Administration|DBA|Database Administrator
Database Design|DB Design|Database Architecture
Data Modeling|Data Modelling
Data Warehousing|Data Warehouse|DWH
Stored Procedures|Store Procedures|Stored Procs
Triggers~
Normalization~
Query Optimization|Query Tuning|SQL Tuning
Database Replication
Database Backup and Recovery|Backup and Recovery|Backup & Recovery
OLAP
OLTP
ODBC
DDL
DML
MDX
DAX
T-SQL|TSQL|Transact-SQL
Change Data Capture|CDC
Slowly Changing Dimensions|SCD
Star Schema|Snowflake Schema|Star and Snowflake Schema|Star/Snowflake Schema
Informatica|Informatica PowerCenter|PowerCenter
IBM DataStage|DataStage
Ab Initio
Pentaho
Talend
Alteryx
Matillion
Fivetran
Airbyte
Azure Data Factory|ADF
AWS Glue
Amazon EMR|EMR
Amazon Athena|Athena
Amazon Kinesis|Kinesis
Azure Synapse|Synapse Analytics|Azure Synapse Analytics
Microsoft Fabric
Google Dataflow|Cloud Dataflow
Google Dataproc|Dataproc
dbt|Data Build Tool
Dagster
Prefect!
Luigi!
Oozie
NiFi|Apache NiFi
Sqoop
Flume!
Pig!|Apache Pig
Hive!|Apache Hive|HiveQL
Impala!|Apache Impala
HDFS
MapReduce|Map Reduce
Hadoop YARN|YARN!
Ambari
Cloudera|CDH
Hortonworks|HDP
MapR
ZooKeeper|Apache ZooKeeper
Apache Flink|Flink
Apache Storm
Apache Beam
Spark Streaming|Structured Streaming
Spark SQL
Delta Lake
Apache Iceberg|Iceberg
Apache Hudi
Trino!
Presto!
Parquet!
Avro
ORC
Great Expectations
Data Lake|Data Lakes
Data Lakehouse|Lakehouse
Data Governance
Data Quality
Data Integration
Data Migration
Data Mining
Web Scraping|Web Scrapping
Data Analysis|Data Analytics
Data Visualization|Data Visualisation
Data Cleaning|Data Wrangling|Data Cleansing
Erwin!|ERwin Data Modeler
Master Data Management|MDM
Collibra
Alation
Metadata Management
Business Intelligence|BI
Crystal Reports|Crystal Report|SAP Crystal Reports
Cognos|IBM Cognos
BusinessObjects|SAP BusinessObjects|SAP BO|Business Objects|BO XI|BO XI R3|BOXI
MicroStrategy
QlikView
Qlik Sense
Spotfire|TIBCO Spotfire
Looker
Looker Studio|Google Data Studio|Data Studio
Metabase
Apache Superset|Superset
OBIEE|Oracle BI
Hyperion
Sisense
SAS
SPSS
Stata
Minitab
Power Query
Power Pivot
`,
  ai: `
Pandas
NumPy
RoBERTa
Supervised Learning
Unsupervised Learning
Reinforcement Learning
Neural Networks|Neural Network|ANN
CNN|CNNs|Convolutional Neural Networks
RNN|RNNs|Recurrent Neural Networks
LSTM|LSTMs
GAN|GANs
Transformers!
Attention Mechanism
Diffusion Models
Transfer Learning
Fine-tuning|Fine Tuning|LLM Fine-tuning
LoRA|QLoRA|PEFT
RLHF
RAG|Retrieval Augmented Generation|Retrieval-Augmented Generation
Prompt Engineering
AI Agents|Agentic AI|LLM Agents|Agentic Workflows
Model Context Protocol|MCP
LangChain
LangGraph
LangSmith
LlamaIndex
Haystack!
CrewAI
AutoGen
DSPy
Semantic Kernel
Hugging Face|HuggingFace
Ollama
vLLM
Llama!
Gemini API|Google Gemini
OpenAI API|OpenAI
Azure OpenAI
Amazon Bedrock|AWS Bedrock
Amazon SageMaker|SageMaker
Vertex AI
Azure Machine Learning|Azure ML
Vector Databases|Vector Database|Vector DB|Vector Search
Pinecone
Weaviate
Chroma!|ChromaDB
Qdrant
Milvus
FAISS
pgvector
Embeddings~
XGBoost
LightGBM
CatBoost
Random Forest
Decision Trees|Decision Tree
Linear Regression
Logistic Regression
SVM|Support Vector Machines|Support Vector Machine
KNN|K-Nearest Neighbors
K-Means|KMeans|K-Means Clustering
Naive Bayes
PCA|Principal Component Analysis
Gradient Boosting
Ensemble Learning
Time Series Forecasting|Time Series Analysis|Time Series
Recommendation Systems|Recommender Systems|Recommendation Engine
Anomaly Detection
Feature Engineering
Hyperparameter Tuning
Model Evaluation
Model Deployment
Statistical Modeling|Statistical Modelling
Predictive Modeling|Predictive Modelling|Predictive Analytics
Exploratory Data Analysis
Hypothesis Testing
A/B Testing
Matplotlib
Seaborn
Plotly
Bokeh
SciPy
Statsmodels
NLTK
spaCy
Gensim
BERT
Keras!
JAX
Caffe
Theano
MXNet
ONNX
TensorRT
TensorFlow Lite|TFLite
TensorBoard
OpenCV
YOLO
MediaPipe
Tesseract|OCR
Speech Recognition
Text Mining
Sentiment Analysis
Named Entity Recognition|NER
MLflow
Kubeflow
DVC
Experiment Tracking
Weights & Biases|WandB|Weights and Biases|W&B
Feast!
Ray!
Dask!
Polars
RAPIDS
Streamlit
Gradio
Jupyter|Jupyter Notebook|Jupyter Notebooks|JupyterLab
Google Colab|Colab
Anaconda
RStudio
MATLAB
Mathematica
Octave!
Weka
KNIME
RapidMiner
H2O.ai
DataRobot
Dialogflow
Rasa!
Chatbots|Chatbot Development|Chatbot
`,
  cloud: `
Zipkin
Azure Pipelines
Bitbucket Pipelines
Datadog
Sentry
Rollbar
Bugsnag
Filebeat
Harbor!
GitHub
Trivy
Dependabot
Checkstyle
SpotBugs
OpenStack
OpenShift|Red Hat OpenShift
Rancher
Docker Swarm
Podman
containerd
Istio
Linkerd
Helm|Helm Charts
Kustomize
Argo CD|ArgoCD
Flux CD|FluxCD
Tekton
Spinnaker!
Harness!
CircleCI
Travis CI|TravisCI
TeamCity
Bamboo!
GitLab CI|GitLab CI/CD
GitHub Actions
Azure DevOps|VSTS|Visual Studio Team Services
Octopus Deploy
Team Foundation Server|TFS|MS TFS
Concourse!
Drone CI
Buildkite
Artifactory|JFrog Artifactory
Nexus Repository|Sonatype Nexus|Nexus!
Vagrant!
Packer!
Pulumi
CloudFormation|AWS CloudFormation
Bicep
ARM Templates|Azure Resource Manager
AWS CDK
Crossplane
SaltStack|Salt!
Chef!
Puppet!
Capistrano
Heroku
Vercel
Netlify
Render!
DigitalOcean
Linode
Cloudflare
Fastly
Akamai
OVH
Google App Engine|App Engine
Google Compute Engine|Compute Engine|GCE
Google Kubernetes Engine|GKE
Cloud Run
Cloud Functions|Google Cloud Functions
Firebase Hosting
Amazon EC2|EC2|Amazon Elastic Compute Cloud|Elastic Compute Cloud
Amazon S3|S3|Simple Storage Service
Amazon RDS|RDS
Amazon EKS|EKS
Amazon ECS|ECS
AWS Fargate|Fargate
AWS Lambda|Lambda Functions
API Gateway|AWS API Gateway|Amazon API Gateway
Amazon CloudWatch|CloudWatch
AWS IAM|IAM
Amazon VPC|VPC
Route 53|Route53
CloudFront
Elastic Beanstalk
AWS Step Functions|Step Functions
AWS CodePipeline|CodePipeline
AWS CodeBuild|CodeBuild
AWS CodeDeploy|CodeDeploy
Auto Scaling|Autoscaling
Elastic Load Balancing|ELB
Azure Functions
Azure App Service|App Services
Azure Kubernetes Service|AKS
Azure Virtual Machines|Azure VMs
Azure Blob Storage|Blob Storage
Azure Active Directory|Azure AD|Entra ID|Microsoft Entra ID|Microsoft Entra
Azure Logic Apps|Logic Apps
Azure Monitor
Azure Service Bus|Service Bus
Pivotal Cloud Foundry|Cloud Foundry|PCF
IBM Cloud|Bluemix
Oracle Cloud|OCI|Oracle Cloud Infrastructure
Alibaba Cloud
Cloud Migration
Infrastructure as Code|IaC
Event Streaming
Workflow Orchestration|DAG Orchestration
Reverse Proxy
Graph Database
Time Series Database|TSDB
Columnar Database
In-Memory Cache|In-Memory Data Store
Key-Value Store
Smart Contracts
Distributed Task Queue
Configuration Management
Serverless Framework
New Relic
Dynatrace
AppDynamics|App Dynamics
Nagios
Zabbix
Icinga
PRTG
SolarWinds
Netcool
ELK Stack|Elastic Stack|ELK
Logstash
Kibana
Fluentd
Loki!
Jaeger
OpenTelemetry
PagerDuty
Opsgenie
Consul!
HashiCorp Vault
etcd
Disaster Recovery
Site Reliability Engineering|SRE
GitOps
DevSecOps
Log Management
Release Management
Build Automation
Apache Ant|Ant!
CMake
Makefile|GNU Make
Bazel
Version Control|Version Control Systems|Source Control
SVN|Subversion|Apache Subversion|TortoiseSVN
CVS
Perforce
Mercurial!
ClearCase|Clear Case|Rational ClearCase|IBM ClearCase
SCCS
ChangeMan|Changeman ZMF
ClearQuest|Rational ClearQuest
Visual SourceSafe|VSS
PVCS
Bitbucket
GitLab
Gerrit
SourceTree
`,
  networks: `
Cisco ACI
VXLAN
Cisco|Cisco Systems
Cisco IOS
Cisco ASA|ASA Firewall|ASA Firewalls
Cisco Meraki|Meraki
Cisco Nexus
Cisco Catalyst|Catalyst Switches
Cisco UCS
Cisco ISE
Cisco Call Manager|CUCM|CallManager
Juniper|Juniper Networks|JunOS
Arista
Aruba|HP Aruba|Aruba Networks
Brocade!
Extreme Networks
MikroTik
Ubiquiti|UniFi
Netgear
Fortinet|FortiGate|Fortigate Firewall
Palo Alto|Palo Alto Networks|Palo Alto Firewall|Palo Alto Firewalls
Check Point|Checkpoint|Check Point Firewall
SonicWall
WatchGuard
Sophos
pfSense
Barracuda
F5|F5 BIG-IP|BIG-IP|F5 Load Balancer
Citrix NetScaler|NetScaler|Citrix ADC
Zscaler
Blue Coat
Riverbed
LAN
WAN
LAN/WAN|LAN WAN
WLAN|Wireless LAN
VLAN|VLANs
VPN|VPNs|Virtual Private Network
IPsec|IPSec VPN
SSL VPN
MPLS
SD-WAN|SDWAN
SDN|Software Defined Networking
BGP
OSPF
EIGRP
RIP
IS-IS
HSRP
VRRP
GLBP
STP|Spanning Tree Protocol|Spanning Tree|RSTP
VTP
EtherChannel|LACP
NAT|Network Address Translation
ACL|ACLs|Access Control Lists
QoS|Quality of Service
Routing and Switching|Routing & Switching|Routing/Switching
Routing Protocols
Routing~
Switching~
Ethernet
Frame Relay
ATM Networks
SONET
T1|T1/T3
VoIP|Voice over IP
SIP|SIP Trunking
SS7|SS7 Signaling|SS7 Signalling
ISDN
RTP|RTP/RTCP
H.323
TDM
NGN|Next Generation Network
IMS Core|IP Multimedia Subsystem
LTE|4G LTE
5G
GSM
UMTS
Packet Core|EPC|Evolved Packet Core
MME
SGW
PGW
GGSN|SGSN
NFV|Network Function Virtualization
SBC|Session Border Controller
NMS|Network Management System|Network Management Systems
Unified Communications
PBX|IP PBX
Avaya
Mitel
Asterisk
Polycom
TCP/IP|TCP
DNS
DHCP
WINS
FTP|File Transfer Protocol
SFTP
TFTP
SMTP
IMAP
POP3
HTTP|HTTP/HTTPS|HTTPS
SSH
Telnet
SNMP
NTP
LDAP
RADIUS
TACACS+|TACACS
IPv4
IPv6
Subnetting
IP Addressing
OSI Model
UDP
NetFlow
Nmap
tcpdump
GNS3
Cisco Packet Tracer|Packet Tracer
EVE-NG
Network Administration|Network Management|Network Administrator
Network Design|Network Architecture
Network Monitoring
Network Troubleshooting
Network Configuration
Network Automation
Structured Cabling|Network Cabling
Wireless Networking|Wireless Networks|Wi-Fi|Wifi
`,
  systems: `
Unix
UNIX/Linux|Linux/Unix|Unix or Linux|Linux or Unix
Windows!|Microsoft Windows|MS Windows|Windows OS
Windows Server|Microsoft Server|Windows Servers
Windows 10
Windows 7
Windows 11
Windows XP
macOS|Mac OS|Mac OS X|OS X
Red Hat|Red Hat Enterprise Linux|RHEL|Redhat
CentOS
Ubuntu
Debian
Fedora
SUSE|SUSE Linux|SLES
Oracle Linux
Rocky Linux
FreeBSD
Solaris|Sun Solaris|Oracle Solaris
AIX|IBM AIX
HP-UX
z/OS|ZOS|MVS
REXX
AS/400|AS400|iSeries|IBM i
JCL
CICS
VSAM
IMS DB
Novell NetWare|NetWare|Novell
Active Directory|AD DS|Microsoft Active Directory
Group Policy|GPO|Group Policy Objects
ADFS|Active Directory Federation Services
Microsoft Exchange|Exchange Server|MS Exchange|Microsoft Exchange Server|Exchange!
Exchange Online
Office 365|O365|Office365|Microsoft 365|M365
Google Workspace|G Suite|Google Suite|Google Apps
SharePoint|MS SharePoint|Microsoft SharePoint|Share Point|SharePoint Online
SharePoint Designer
OneDrive
Microsoft Teams|MS Teams
Skype for Business|Lync
Microsoft Intune|Intune
SCCM|System Center Configuration Manager|MECM
SCOM|System Center Operations Manager
WSUS
WMI
Windows Deployment Services|WDS
Jamf|Jamf Pro
VMware
VMware vSphere|vSphere
VMware ESXi|ESXi|ESX
vCenter|VMware vCenter
vMotion
VMware NSX|NSX
VMware Horizon|Horizon View
Hyper-V|Microsoft Hyper-V|HyperV
VirtualBox|Oracle VirtualBox
KVM
Xen|XenServer|Citrix XenServer
Proxmox
Nutanix
Citrix!
XenApp|Citrix XenApp
XenDesktop|Citrix XenDesktop
VDI|Virtual Desktop Infrastructure
Virtualization|Virtualisation
Terminal Services|Terminal Server
RDP|Remote Desktop|Remote Desktop Protocol
TeamViewer
AnyDesk
VNC
PuTTY
SAN|Storage Area Network
NAS|Network Attached Storage
RAID
iSCSI
NFS
Fibre Channel
NetApp
Dell EMC|EMC|EMC VNX|VNX
EqualLogic|Dell EqualLogic
Compellent|Dell Compellent
HP 3PAR|3PAR
Ceph
GlusterFS
Samba
Veeam|Veeam Backup
Veritas|Veritas NetBackup|NetBackup|Net Backup
Backup Exec|Symantec Backup Exec|Veritas Backup Exec
Commvault
Avamar
Acronis
Arcserve
Blade Servers
Dell PowerEdge|PowerEdge
HP ProLiant|ProLiant
Desktop Support|Desktop Administration
Technical Support|Tech Support|IT Support
Help Desk|Helpdesk|Service Desk
Hardware Troubleshooting|Computer Hardware|Hardware and Software Troubleshooting
Computer Repair
Server Administration|Server Management
System Administration|Systems Administration|System Administrator|Systems Administrator
Patch Management
Asset Management|IT Asset Management
Imaging!
Symantec Ghost|Norton Ghost
Remedy!|BMC Remedy|Remedy Ticketing
Zendesk
Freshdesk
Freshservice
Jira Service Management|Jira Service Desk
ConnectWise
ManageEngine
Kaseya
Altiris
LANDesk
Tivoli|IBM Tivoli
Tivoli Storage Manager|TSM|IBM TSM|IBM Spectrum Protect
Control-M
Autosys|AutoSys
Cron Jobs|Cron
systemd
Shell Commands
Embedded Linux
Real-Time Operating Systems|RTOS|FreeRTOS
Kernel Development|Linux Kernel
Device Drivers|Device Driver Development
ITIL
`,
  security: `
Azure Key Vault|Key Vault
AWS Secrets Manager
SonarCloud
Wireshark
Cortex XDR
Sumo Logic
Splunk Enterprise Security|Splunk ES
JumpCloud
Information Security|InfoSec
Cyber Security|Cybersecurity
Network Security
Application Security|AppSec
Cloud Security
Endpoint Security|Endpoint Protection
Web Application Security
Firewalls|Firewall~
IDS/IPS|IDS|IPS|Intrusion Detection|Intrusion Prevention|Intrusion Detection Systems
WAF|Web Application Firewall
DLP|Data Loss Prevention
NAC|Network Access Control
EDR|XDR|Endpoint Detection and Response
SOAR
SIEM|SIEM Tools
QRadar|IBM QRadar
ArcSight|HP ArcSight
LogRhythm
AlienVault
Microsoft Sentinel|Azure Sentinel
Microsoft Defender|Windows Defender|Defender XDR|Defender for Endpoint|Defender for Identity|Defender for Office 365|Microsoft 365 Defender|MDE!
CrowdStrike|CrowdStrike Falcon
SentinelOne
Carbon Black
Cylance
Symantec|Symantec Endpoint Protection
McAfee|McAfee ePO|Trellix
Trend Micro
Kaspersky
Bitdefender
Websense|Forcepoint
Proofpoint
Mimecast
Tripwire!
Snort
Suricata
Zeek|Bro IDS
OSSEC
Wazuh
Security Onion
Nessus|Tenable Nessus
Tenable!
Qualys|QualysGuard
Rapid7
Nexpose
OpenVAS
Acunetix
AppScan|IBM AppScan
Veracode
Checkmarx
Fortify!|HP Fortify
Snyk
SonarQube
OWASP ZAP
Burp Suite|Burpsuite
Metasploit
Nikto
SQLmap
Hydra!
John the Ripper
Hashcat
Aircrack-ng|Aircrack
Kali Linux|Kali|BackTrack
Autopsy!
EnCase
FTK|Forensic Toolkit
Volatility!
Ghidra
IDA Pro
Cobalt Strike
BloodHound
Penetration Testing|Pen Testing|Pentesting|Pentest
Vulnerability Assessment|Vulnerability Management|Vulnerability Scanning|VAPT
Ethical Hacking
Red Teaming|Red Team
Blue Team
Bug Bounty
Threat Hunting
Threat Intelligence
Threat Modeling|Threat Modelling
Incident Response
Digital Forensics|Computer Forensics|Forensics
Malware Analysis
Reverse Engineering
Security Auditing|Security Audits|Security Audit
Security Operations Center|SOC Operations
Risk Assessment
Cryptography
Encryption~
PKI|Public Key Infrastructure
SSL/TLS|SSL|TLS
Identity and Access Management|Identity Management
Privileged Access Management|PAM
CyberArk
Okta
Ping Identity
SailPoint
Auth0
Keycloak
SAML
OAuth|OAuth 2.0|OAuth2
OpenID Connect|OIDC|Open ID Connect|OpenID|Open ID
JWT|JSON Web Tokens
Kerberos
Single Sign-On|SSO|Single Sign On
MFA|Multi-Factor Authentication|Two-Factor Authentication|2FA
Zero Trust
MITRE ATT&CK|MITRE
NIST|NIST Framework|NIST 800-53
ISO 27001|ISO27001|ISO/IEC 27001
PCI DSS|PCI-DSS|PCI|Payment Card Industry
HIPAA|HIPPA
SOX|Sarbanes-Oxley|Sarbanes Oxley
SOC 2
GDPR
FISMA
FedRAMP
RMF
COBIT
GRC
RSA Archer|Archer!|eGRC
OWASP Top 10|OWASP
Secure Coding
Information Assurance
Business Continuity
Security Awareness Training
`,
  testing: `
QTP|UFT|HP UFT|QuickTest Professional|HP QTP|Unified Functional Testing
Quality Center|HP ALM|HP Quality Center|ALM
LoadRunner|HP LoadRunner
JMeter|Apache JMeter
Gatling
Locust!
k6
BlazeMeter
SoapUI|Soap UI|ReadyAPI
Rest Assured|RestAssured
Karate!
Newman
Insomnia!
Fiddler!
Charles Proxy
Bugzilla
MantisBT|Mantis Bug Tracker
TestRail
Zephyr!
Xray
qTest
TestLink
Appium
Espresso!
XCUITest
Detox!
Robot Framework
Cucumber!
SpecFlow
Behave!
Gherkin
Katalon|Katalon Studio
Ranorex
TestComplete
Tosca|Tricentis Tosca
Protractor
Puppeteer!
WebdriverIO
Nightwatch|Nightwatch.js
TestCafe
Karma!
Jasmine
Mocha!
Chai!
Sinon
Enzyme!
QUnit
AVA Test Runner
NUnit
xUnit|xUnit.net
MSTest
Moq
Mockito
PowerMock
EasyMock
Spock!
PyTest
unittest
RSpec
Capybara
PHPUnit
Google Test|GTest
JaCoCo
Istanbul!
BrowserStack
Sauce Labs
LambdaTest
Selenium Grid
Selenium IDE
Page Object Model|POM
Allure!
Extent Reports
Functional Testing
Regression Testing
Integration Testing
System Testing
Smoke Testing
Sanity Testing
Black Box Testing
White Box Testing
User Acceptance Testing|UAT|Acceptance Testing
Load Testing
Stress Testing
Usability Testing
Compatibility Testing
Database Testing
Security Testing
Exploratory Testing
Ad Hoc Testing
Test Cases|Test Case Design|Test Case Writing
Test Plans|Test Planning|Test Plan
Test Automation|Automated Testing|Automated Tests|Automation Testing|Test Automation Frameworks
Defect Tracking|Bug Tracking|Defect Management|Defect Life Cycle
STLC|Software Testing Life Cycle
`,
  mobile: `
DDMS|Dalvik Debug Monitor
Logcat|Log Cat
Android SDK
Android Studio
Android NDK
Jetpack Compose
Android Jetpack
Room Database
Retrofit!
OkHttp
Dagger!|Dagger 2
Hilt!
Koin
RxJava
RxAndroid
Coroutines|Kotlin Coroutines
Kotlin Multiplatform|KMP
LiveData
WorkManager
Glide!
Picasso!
Material Design
Xcode
SwiftUI
UIKit
Cocoa Touch|Cocoa!
Core Data
Core Animation
Combine Framework
CocoaPods
Swift Package Manager
Alamofire
RxSwift
ARKit
ARCore
HealthKit
Interface Builder
Storyboards!
TestFlight
App Store Connect
Google Play Console|Play Store|Google Play Store
Push Notifications|Firebase Cloud Messaging|FCM
Xamarin|Xamarin.Forms
.NET MAUI|MAUI
Ionic
Apache Cordova|Cordova|PhoneGap|Phone Gap
Capacitor!
NativeScript
Titanium!
Expo!
React Navigation
Riverpod
BLoC|Flutter BLoC
GetX
Dart
Objective-C|Objective C
In-App Purchases
Deep Linking
Offline Storage
Realm!
Fastlane
iOS SDK
WatchOS
Wear OS
BlackBerry
Unity!|Unity3D
Unreal Engine
Godot
Cocos2d-x|Cocos2dx|Cocos 2dx|Cocos2D
Box2D|Box 2D
Phaser!
LibGDX
Photon Unity Networking|Photon PUN
Blender!
Autodesk Maya|Maya
3ds Max
AR/VR|Augmented Reality|Virtual Reality
`,
  enterprise: `
FileMaker|FileMaker Pro|File Maker Pro|File Maker
SAP ECC
SAP PP|SAP Production Planning
Salesforce CPQ
SAP
SAP ABAP|ABAP
SAP FICO|FICO|SAP FI/CO|FI/CO
SAP FI|SAP Finance
SAP CO|SAP Controlling
SAP MM|SAP Materials Management|SAP Material Management
SAP SD|SAP Sales and Distribution
SAP PM|SAP Plant Maintenance
SAP QM|SAP Quality Management
SAP PS|SAP Project System|SAP Project Systems
SAP WM|SAP Warehouse Management
SAP EWM|SAP Extended Warehouse Management
SAP LE|SAP Logistics Execution
SAP TM|SAP Transportation Management
SAP GTS
SAP PLM
SAP HR|SAP HCM
SAP BASIS|BASIS
SAP PI|SAP PO|SAP PI/PO|SAP XI|SAP XI/PI|SAP Process Integration|SAP Process Orchestration
SAP CPI|SAP Cloud Platform Integration|SAP Integration Suite
SAP BTP|SAP Business Technology Platform|SAP Cloud Platform
SAP BPC|SAP Business Planning and Consolidation
SAP APO|SAP SNP|SAP APO SNP
SAP IBP
SAP MDG|SAP Master Data Governance
SAP MDM
SAP GRC
SAP SRM
SAP SCM
SAP ISU|SAP IS-U|SAP IS U
SAP IS Retail
SAP FSCM
SAP TRM
SAP Solution Manager|Solution Manager|SolMan
SAP NetWeaver|NetWeaver
SAP Business One
SAP TAO
SAP Concur|Concur!
SAP Hybris|Hybris
SAP Security
SAP DMS
SAP MII
SAP Analytics Cloud
SAP BODS|BODS|SAP Data Services|BusinessObjects Data Services
CDS Views|ABAP CDS
ABAP Objects|OOPs ABAP|OO ABAP|ABAP OOP|ABAP OOPS|OOABAP
BAPI|BAPIs
BADI|BADIs
IDoc|IDocs|ALE/IDoc|ALE IDoc|ALE/IDocs
BDC|Batch Data Communication
LSMW
ALV|ALV Reports|ALV Report|ALV Grid
Smart Forms|SmartForms|Smart Form|SmartForm
SAPscript|SAP Script|SAP Scripts
Adobe Forms
Web Dynpro|WebDynpro|WebDynpro ABAP|Web Dynpro ABAP
Dialog Programming|Module Pool|Module Pool Programming
User Exits|User Exit
BRF+|BRFplus|BRF Plus
SAP RFC|Remote Function Call|Remote Function Calls
SAP FPM|Floor Plan Manager
SAP BW|SAP BI
SAP Fiori|SAP UI5|SAPUI5
SAP S/4HANA|S/4HANA|S4HANA
SAP SuccessFactors|SuccessFactors
SAP Ariba|Ariba
SAP CRM
Oracle ERP|Oracle Fusion|Oracle Fusion Applications|Oracle ERP Cloud
Oracle Financials|Oracle Apps Finance|Oracle Finance
Oracle General Ledger
Oracle Payables|Oracle Accounts Payable
Oracle Receivables|Oracle Accounts Receivable
Oracle Fixed Assets
Oracle Cash Management
Oracle Purchasing
Oracle Order Management
Oracle Inventory
Oracle HRMS
Oracle Bills of Material
Oracle Work in Process
Oracle ASCP
Oracle WMS
Oracle Subledger Accounting
Oracle iProcurement
Oracle SCM|Oracle SCM Cloud
Oracle HCM|Oracle HCM Cloud
OAF|Oracle Application Framework|OA Framework
OFSAA
Oracle AOL|Application Object Library
PeopleSoft
PeopleSoft HCM|PeopleSoft HRMS|PeopleSoft HR
PeopleSoft FSCM|PeopleSoft Financials
PeopleCode|People Code
PeopleSoft Application Engine
PeopleSoft Component Interface
PeopleSoft Integration Broker
SQR
PeopleTools|People Tools
FDMEE|Hyperion FDMEE
Hyperion Planning
Essbase|Hyperion Essbase
HFM|Hyperion Financial Management
JD Edwards|JDE
Siebel|Siebel CRM
Siebel EAI
Siebel Configuration
NetSuite
Workday
Microsoft Dynamics|MS Dynamics|Dynamics 365|Dynamics CRM|Dynamics AX|Dynamics NAV|Microsoft Dynamics AX|MS Dynamics AX|Microsoft Dynamics NAV
X++
DIXF
Great Plains|Microsoft Dynamics GP
Infor!
Epicor
Odoo
Sage!
Salesforce|Salesforce.com|SFDC
Salesforce Administration|Salesforce Admin
Salesforce Lightning|Lightning Experience
Lightning Web Components|Lightning Web Component|LWC|LWCs
Salesforce Flow|Salesforce Flows|Flow Builder|Screen Flows|Record-Triggered Flow|Record-Triggered Flows|Lightning Flow
Salesforce DX|SFDX
Copado
Gearset
Flosum
Apex!
Visualforce|Visual Force|Visualforce Pages|Visual Force Pages
Force.com
SOQL
Salesforce Marketing Cloud|Marketing Cloud|SFMC
Zoho|Zoho CRM
HubSpot
Marketo
Pega|PEGA PRPC
Appian
OutSystems
Mendix
PowerApps|Power Apps
Power Automate|Microsoft Flow
Microsoft Power Platform
UiPath
Automation Anywhere
Blue Prism
RPA|Robotic Process Automation
ServiceNow
Documentum|EMC Documentum
OpenText
FileNet|IBM FileNet
Lotus Notes|Lotus Domino|IBM Notes|Domino!
Kronos
ADP
Epic!|Epic Systems
Cerner
HL7
FHIR
EDI
ERP|Enterprise Resource Planning
CRM|Customer Relationship Management
Microsoft Office|MS Office|Microsoft Office Suite|Office Suite
Microsoft Word|MS Word|Word!
Microsoft Excel|MS Excel|Excel!
Microsoft PowerPoint|PowerPoint|MS PowerPoint|Power Point
Microsoft Outlook|MS Outlook|Outlook!
Microsoft Visio|MS Visio|Visio
Microsoft Project|MS Project
Microsoft Publisher|Publisher!
OneNote
Google Docs
Google Drive
Google Sheets
LibreOffice|OpenOffice
QuickBooks
Tally!
Slack!
Zoom!
Webex|Cisco Webex
Trello
Asana
Monday.com
ClickUp
Notion!
Basecamp!
Confluence!
Rally!|CA Agile Central
VersionOne
Smartsheet
Planview
Clarity PPM|CA Clarity
`,
  design: `
Vuforia
Mixpanel
Amplitude
UI Design|User Interface Design|Interface Design
UX Design|User Experience Design|UX|User Experience
UI/UX|UI/UX Design|UX/UI
User Research|UX Research
Interaction Design
Wireframing|Wireframes|Wireframe
Prototyping|Rapid Prototyping|Prototypes~
Information Architecture
Design Systems|Design System
Design Thinking
Typography~
Adobe XD
Adobe Photoshop|Photoshop
Adobe Illustrator|Illustrator!
Adobe InDesign|InDesign
Adobe After Effects|After Effects
Adobe Premiere Pro|Premiere Pro|Adobe Premiere|Premiere!
Adobe Acrobat|Acrobat
Adobe Flash|Flash!
Adobe Fireworks|Fireworks!
Adobe Lightroom|Lightroom
Adobe Creative Suite|Creative Suite|Adobe Creative Cloud|Creative Cloud|Adobe Suite|Adobe CS|Adobe CC
Sketch!
InVision
Zeplin
Axure|Axure RP
Balsamiq
Framer!
Principle!
Marvel App
Miro
FigJam
CorelDRAW|Corel Draw
GIMP
Inkscape
Canva!
Cinema 4D
Final Cut Pro
DaVinci Resolve
Procreate!
Motion Graphics
Responsive Web Design|Responsive Design
`,
  practices: `
Enterprise Architect|Sparx Enterprise Architect
Visual Studio|Microsoft Visual Studio|MS Visual Studio
Visual Studio Code|VS Code|VSCode
Eclipse!|Eclipse IDE
IntelliJ IDEA|IntelliJ
NetBeans|Netbeans IDE
PyCharm
WebStorm
PhpStorm
Sublime Text|Sublime!
Atom!
Notepad++
Vim|Vi Editor
Emacs
JBuilder
RAD|Rational Application Developer|WSAD
JDeveloper
Spyder!
Postman
SDLC|Software Development Life Cycle|Software Development Lifecycle
Waterfall!|Waterfall Model
Agile|Agile Methodology|Agile Methodologies
Scrum|Scrum Methodology|Scrum Master
Kanban
SAFe|Scaled Agile Framework
Extreme Programming
Pair Programming
Test Driven Development|TDD
Behavior Driven Development|BDD
Code Review|Code Reviews
Unit Testing
Refactoring~
SOLID Principles|SOLID!
UML|Unified Modeling Language
Rational Rose
Rational Unified Process|RUP
Enterprise Architecture
TOGAF
System Design|Systems Design
System Architecture
Low Level Design|LLD
High Level Design|HLD
Object Oriented Design|OOD|Object-Oriented Design
Object Oriented Analysis and Design|OOAD|OOA/OOD
Microservices Architecture
Requirements Gathering|Requirement Gathering
Requirements Analysis|Requirement Analysis
Business Analysis
Systems Analysis|System Analysis
Use Cases
User Stories
JAD Sessions|JAD
Technical Documentation|Technical Writing
API Documentation
Project Management|IT Project Management
PMBOK
Prince2
Six Sigma
CMMI
Change Management
Incident Management
Problem Management
Production Support|Application Support
Performance Tuning|Performance Optimization
Data Structures|Data Structures and Algorithms
Algorithms
Operating Systems
Computer Networks|Computer Networking
Compiler Design
Computer Architecture
Parallel Computing|Parallel Programming
High Performance Computing|HPC
Blockchain
Ethereum
Solidity
Hyperledger|Hyperledger Fabric
Smart Contracts
Web3|Web3.js
Truffle!
Hardhat
NFT
Robotics~
ROS|Robot Operating System
Quantum Computing
Qiskit
GIS|Geographic Information Systems
ArcGIS
QGIS
PostGIS
`,
  certificates: `
CCNA|Cisco Certified Network Associate
CCNP|Cisco Certified Network Professional
CCIE
CompTIA Network+|Network+|Net+
CompTIA A+|CompTIA A Plus
MCSE
MCSA
RHCSA
RHCE
CISSP
CISM
CISA
CEH|Certified Ethical Hacker
OSCP
CompTIA Security+|Security+|Sec+
CCSP
GCIH
GPEN
CRISC
ISTQB
PMP
CSM|Certified Scrum Master
CKA|Certified Kubernetes Administrator
CKAD|Certified Kubernetes Application Developer
CKS|Certified Kubernetes Security Specialist
Salesforce Platform Developer I|Platform Developer I|Platform Developer 1|PD1|PDI
Salesforce Platform Developer II|Platform Developer II|Platform Developer 2|PD2
Salesforce Certified Administrator|Salesforce Administrator Certification|Salesforce Admin Certification|ADM-201
`,
};

export interface WideName {
  /** The name a report shows when the post's own spelling is not used. */
  name: string;
  field: NameField;
  /** Every way of writing it, the name itself first. `word`: also an ordinary word, so its capital letter counts. */
  spellings: ReadonlyArray<{ text: string; word?: true; noun?: true }>;
}

const parse = (field: NameField, block: string): WideName[] =>
  block.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const spellings = l.split('|').map((t) => t.trim()).filter(Boolean).map((t) => (t.endsWith('!') ? { text: t.slice(0, -1), word: true as const } : t.endsWith('~') ? { text: t.slice(0, -1), word: true as const, noun: true as const } : { text: t }));
    return { name: spellings[0].text, field, spellings };
  });

export const WIDE_NAMES: readonly WideName[] = (Object.keys(FIELDS) as NameField[]).flatMap((f) => parse(f, FIELDS[f]));
