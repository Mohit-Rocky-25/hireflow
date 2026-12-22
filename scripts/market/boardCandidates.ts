// Job boards to test with probe-boards.ts. A candidate is only a guess until a run confirms it:
// nothing here reaches the site unless it is added to the registry.
import type { AtsKind } from './sync-live-jobs';
import type { EnterpriseAts } from './enterpriseBoards';

export const CANDIDATES: Array<{ id: string; name: string; ats: AtsKind | EnterpriseAts; slug: string }> = [
  {"id": "adobe", "name": "Adobe", "ats": "workday", "slug": "adobe/wd5/external_experienced"},
  {"id": "adobe", "name": "Adobe", "ats": "workday", "slug": "adobe/wd5/external_university"},
  {"id": "nvidia_india", "name": "NVIDIA (India)", "ats": "workday", "slug": "nvidia/wd5/NVIDIAExternalCareerSite"},
  {"id": "salesforce_india", "name": "Salesforce (India)", "ats": "workday", "slug": "salesforce/wd12/External_Career_Site"},
  {"id": "salesforce_india", "name": "Salesforce (India)", "ats": "workday", "slug": "salesforce/wd12/Futureforce_InternRoles"},
  {"id": "salesforce_india", "name": "Salesforce (India)", "ats": "workday", "slug": "salesforce/wd12/Futureforce_NewGradRoles"},
  {"id": "paypal_india", "name": "PayPal (India)", "ats": "workday", "slug": "paypal/wd1/jobs"},
  {"id": "mastercard", "name": "Mastercard India", "ats": "workday", "slug": "mastercard/wd1/CorporateCareers"},
  {"id": "walmart_global_tech", "name": "Walmart Global Tech", "ats": "workday", "slug": "walmart/wd5/WalmartExternal"},
  {"id": "walmart_global_tech", "name": "Walmart Global Tech", "ats": "workday", "slug": "walmart/wd504/WalmartExternal"},
  {"id": "target", "name": "Target India", "ats": "workday", "slug": "target/wd5/targetcareers"},
  {"id": "cisco", "name": "Cisco", "ats": "workday", "slug": "cisco/wd5/Cisco_Careers"},
  {"id": "intel", "name": "Intel India", "ats": "workday", "slug": "intel/wd1/External"},
  {"id": "micron_india", "name": "Micron Technology Operations India LLP", "ats": "workday", "slug": "micron/wd1/External"},
  {"id": "crowdstrike_india", "name": "CrowdStrike (India)", "ats": "workday", "slug": "crowdstrike/wd5/crowdstrikecareers"},
  {"id": "morgan", "name": "Morgan Stanley", "ats": "workday", "slug": "ms/wd5/External"},
  {"id": "fidelity_international", "name": "FIL India Business and Research Services Private Limited", "ats": "workday", "slug": "fil/wd3/001"},
  {"id": "state_street_india", "name": "State Street Corporate Services Mumbai Private Limited", "ats": "workday", "slug": "statestreet/wd1/Global"},
  {"id": "barclays", "name": "Barclays", "ats": "workday", "slug": "barclays/wd3/External_Career_Site_Barclays"},
  {"id": "dxc_technology", "name": "DXC Technology", "ats": "workday", "slug": "dxctechnology/wd1/DXCJobs"},
  {"id": "accenture", "name": "Accenture", "ats": "workday", "slug": "accenture/wd103/AccentureCareers"},
  {"id": "accenture", "name": "Accenture", "ats": "workday", "slug": "accenture/wd3/AccentureCareers"},
  {"id": "pwc", "name": "PwC", "ats": "workday", "slug": "pwc/wd3/Global_Experienced_Careers"},
  {"id": "pwc", "name": "PwC", "ats": "workday", "slug": "pwc/wd3/Global_Campus_Careers"},
  {"id": "samsung", "name": "Samsung R&D", "ats": "workday", "slug": "sec/wd3/Samsung_Careers"},
  {"id": "northern_trust", "name": "Northern Trust India Operating Services Private Limited", "ats": "workday", "slug": "ntrs/wd1/northerntrust"},
  {"id": "applied_materials_india", "name": "Applied Materials India Private Limited", "ats": "workday", "slug": "amat/wd1/External"},
  {"id": "analog_devices_india", "name": "Analog Devices India Product Development Private Limited", "ats": "workday", "slug": "analogdevices/wd1/External"},
  {"id": "nxp_india", "name": "NXP India Private Limited", "ats": "workday", "slug": "nxp/wd3/careers"},
  {"id": "aptiv_india", "name": "Aptiv Components India Private Limited", "ats": "workday", "slug": "aptiv/wd5/APTIV_CAREERS"},
  {"id": "harman_india", "name": "Harman Connected Services Corporation India Private Limited", "ats": "workday", "slug": "harman/wd3/HARMAN"},
  {"id": "rockwell_automation", "name": "Rockwell Automation India Private Limited", "ats": "workday", "slug": "rockwellautomation/wd1/External_Rockwell_Automation"},
  {"id": "natwest_group", "name": "NatWest Group India Private Limited", "ats": "workday", "slug": "rbs/wd3/RBS"},
  {"id": "bny_mellon_tech", "name": "BNY Mellon Technology Global Services India Private Limited", "ats": "workday", "slug": "bnymellon/wd1/BNYMellon"},
  {"id": "deshaw_india", "name": "D. E. Shaw India Private Limited", "ats": "workday", "slug": "deshaw/wd1/External"},
  {"id": "standard_chartered_gbs", "name": "Standard Chartered Global Business Services Private Limited", "ats": "workday", "slug": "standardchartered/wd3/careers"},
  {"id": "macquarie_india", "name": "Macquarie Global Services Private Limited", "ats": "workday", "slug": "mq/wd3/CareersatMQ"},
  {"id": "garmin_india", "name": "Garmin Corporation (India Operations)", "ats": "workday", "slug": "garmin/wd1/External"},
  {"id": "danfoss_india", "name": "Danfoss Industries Private Limited", "ats": "workday", "slug": "danfoss/wd3/Danfoss"},
  {"id": "alstom_india", "name": "Alstom Transport India Limited", "ats": "workday", "slug": "alstom/wd3/External"},
  {"id": "abb_india", "name": "ABB India Limited", "ats": "workday", "slug": "abb/wd3/External_Career_Page"},
  {"id": "siemens_healthineers", "name": "Siemens Healthcare Private Limited", "ats": "workday", "slug": "onehealthineers/wd3/SHSJB"},
  {"id": "seagate_india", "name": "Seagate Technology Technology India Private Limited", "ats": "workday", "slug": "seagate/wd1/External"},
  {"id": "visteon", "name": "Visteon Automotive Systems India Private Limited", "ats": "workday", "slug": "visteon/wd1/VisteonCareers"},
  {"id": "stmicro_india", "name": "STMicroelectronics Private Limited", "ats": "workday", "slug": "stmicroelectronics/wd3/External"},
  {"id": "qualcomm", "name": "Qualcomm", "ats": "workday", "slug": "qualcomm/wd5/External"},
  {"id": "zf_india", "name": "ZF India Private Limited", "ats": "workday", "slug": "zf/wd3/External"},
  {"id": "valeo_india", "name": "Valeo India Private Limited", "ats": "workday", "slug": "valeo/wd3/valeo_jobs"},
  {"id": "emerson_india", "name": "Emerson Process Management (India) Private Limited", "ats": "workday", "slug": "emerson/wd5/Emerson_Careers"},
  {"id": "fractal", "name": "Fractal Analytics Private Limited", "ats": "workday", "slug": "fractal/wd1/Careers"},
  {"id": "genpact", "name": "Genpact", "ats": "workday", "slug": "genpact/wd1/External"},
  {"id": "cognizant", "name": "Cognizant", "ats": "workday", "slug": "collaborative/wd1/AllOpenings"},
  {"id": "paloalto_india", "name": "Palo Alto Networks (India)", "ats": "workday", "slug": "paloaltonetworks/wd5/External"},
  {"id": "snap", "name": "Snap", "ats": "workday", "slug": "snapchat/wd1/snap"},
  {"id": "slack", "name": "Slack", "ats": "workday", "slug": "salesforce/wd12/Slack"},
  {"id": "hexaware", "name": "Hexaware", "ats": "workday", "slug": "hexaware/wd1/External"},
  {"id": "dell", "name": "Dell Technologies", "ats": "workday", "slug": "dell/wd1/External"},
  {"id": "hp", "name": "HP", "ats": "workday", "slug": "hp/wd5/ExternalCareerSite"},
  {"id": "hpe", "name": "Hewlett Packard Enterprise", "ats": "workday", "slug": "hpe/wd5/Jobsathpe"},
  {"id": "broadcom", "name": "Broadcom", "ats": "workday", "slug": "broadcom/wd1/External_Career"},
  {"id": "autodesk", "name": "Autodesk", "ats": "workday", "slug": "autodesk/wd1/Ext"},
  {"id": "workday", "name": "Workday", "ats": "workday", "slug": "workday/wd5/Workday"},
  {"id": "redhat", "name": "Red Hat", "ats": "workday", "slug": "redhat/wd5/Jobs"},
  {"id": "wellsfargo", "name": "Wells Fargo", "ats": "workday", "slug": "wf/wd1/WellsFargoJobs"},
  {"id": "citi", "name": "Citi", "ats": "workday", "slug": "citi/wd5/2"},
  {"id": "blackrock", "name": "BlackRock", "ats": "workday", "slug": "blackrock/wd1/BlackRock_Professional"},
  {"id": "expedia", "name": "Expedia Group", "ats": "workday", "slug": "expedia/wd108/search"},
  {"id": "zoom", "name": "Zoom", "ats": "workday", "slug": "zoom/wd5/Zoom"},
  {"id": "philips", "name": "Philips", "ats": "workday", "slug": "philips/wd3/jobs-and-careers"},
  {"id": "boeing", "name": "Boeing", "ats": "workday", "slug": "boeing/wd1/EXTERNAL_CAREERS"},
  {"id": "cadence", "name": "Cadence", "ats": "workday", "slug": "cadence/wd1/External_Careers"},
  {"id": "marvell", "name": "Marvell", "ats": "workday", "slug": "marvell/wd1/MarvellCareers"},
  {"id": "gehealthcare", "name": "GE HealthCare", "ats": "workday", "slug": "gehc/wd5/GEHC_ExternalSite"},
  {"id": "geaerospace", "name": "GE Aerospace", "ats": "workday", "slug": "geaerospace/wd5/GE_ExternalSite"},
  {"id": "gevernova", "name": "GE Vernova", "ats": "workday", "slug": "gevernova/wd5/Vernova_ExternalSite"},
  {"id": "thomsonreuters", "name": "Thomson Reuters", "ats": "workday", "slug": "thomsonreuters/wd5/External_Career_Site"},
  {"id": "novartis", "name": "Novartis", "ats": "workday", "slug": "novartis/wd3/Novartis_Careers"},
  {"id": "astrazeneca", "name": "AstraZeneca", "ats": "workday", "slug": "astrazeneca/wd3/Careers"},
  {"id": "pfizer", "name": "Pfizer", "ats": "workday", "slug": "pfizer/wd1/PfizerCareers"},
  {"id": "shell", "name": "Shell", "ats": "workday", "slug": "shell/wd3/ShellCareers"},
  {"id": "maersk", "name": "Maersk", "ats": "workday", "slug": "maersk/wd3/Maersk_Careers"},
  {"id": "lseg", "name": "London Stock Exchange Group", "ats": "workday", "slug": "lseg/wd3/Careers"},
  {"id": "deutschebank", "name": "Deutsche Bank", "ats": "workday", "slug": "db/wd3/DBWebsite"},
  {"id": "nasdaq", "name": "Nasdaq", "ats": "workday", "slug": "nasdaq/wd1/Global_External_Site"},
  {"id": "trimble", "name": "Trimble", "ats": "workday", "slug": "trimble/wd1/TrimbleCareers"},
  {"id": "equinix", "name": "Equinix", "ats": "workday", "slug": "equinix/wd1/External"},
  {"id": "kyndryl", "name": "Kyndryl", "ats": "workday", "slug": "kyndryl/wd5/KyndrylProfessionalCareers"},
  {"id": "hitachi", "name": "Hitachi", "ats": "workday", "slug": "hitachi/wd1/hitachi"},
  {"id": "comcast", "name": "Comcast", "ats": "workday", "slug": "comcast/wd5/Comcast_Careers"},
  {"id": "warnerbros", "name": "Warner Bros. Discovery", "ats": "workday", "slug": "warnerbros/wd5/global"},
  {"id": "disney", "name": "The Walt Disney Company", "ats": "workday", "slug": "disney/wd5/disneycareer"},
  {"id": "unisys", "name": "Unisys", "ats": "workday", "slug": "unisys/wd5/External"},
  {"id": "fis", "name": "FIS", "ats": "workday", "slug": "fis/wd5/SearchJobs"},
  {"id": "fiserv", "name": "Fiserv", "ats": "workday", "slug": "fiserv/wd5/EXT"},
  {"id": "broadridge", "name": "Broadridge", "ats": "workday", "slug": "broadridge/wd5/Careers"},
  {"id": "verizon", "name": "Verizon", "ats": "workday", "slug": "verizon/wd12/verizon-careers"},
  {"id": "athenahealth", "name": "athenahealth", "ats": "workday", "slug": "athenahealth/wd1/External"},
  {"id": "medtronic", "name": "Medtronic", "ats": "workday", "slug": "medtronic/wd1/MedtronicCareers"},
  {"id": "lilly", "name": "Eli Lilly", "ats": "workday", "slug": "lilly/wd5/LLY"},
  {"id": "gartner", "name": "Gartner", "ats": "workday", "slug": "gartner/wd5/EXT"},
  {"id": "ptc", "name": "PTC", "ats": "workday", "slug": "ptc/wd1/PTC"},
  {"id": "sprinklr", "name": "Sprinklr", "ats": "workday", "slug": "sprinklr/wd1/careers"},
  {"id": "avalara", "name": "Avalara", "ats": "workday", "slug": "avalara/wd1/Avalara"},
  {"id": "blackbaud", "name": "Blackbaud", "ats": "workday", "slug": "blackbaud/wd1/ExternalCareers"},
  {"id": "nokia", "name": "Nokia", "ats": "workday", "slug": "nokia/wd3/careers"},
  {"id": "ericsson", "name": "Ericsson", "ats": "workday", "slug": "ericsson/wd3/External"},
  {"id": "caterpillar", "name": "Caterpillar", "ats": "workday", "slug": "cat/wd5/CaterpillarCareers"},
  {"id": "cummins", "name": "Cummins", "ats": "workday", "slug": "cummins/wd1/External"},
  {"id": "netapp", "name": "NetApp", "ats": "workday", "slug": "netapp/wd1/careers"},
  {"id": "logitech", "name": "Logitech", "ats": "workday", "slug": "logitech/wd5/Logitech"},
  {"id": "fico", "name": "FICO", "ats": "workday", "slug": "fico/wd1/External"},
  {"id": "ciena", "name": "Ciena", "ats": "workday", "slug": "ciena/wd5/Careers"},
  {"id": "keysight", "name": "Keysight", "ats": "workday", "slug": "keysight/wd1/External"},
  {"id": "synchrony", "name": "Synchrony", "ats": "workday", "slug": "synchronyfinancial/wd5/careers"},
  {"id": "ameriprise", "name": "Ameriprise", "ats": "workday", "slug": "ameriprise/wd5/Ameriprise"},
  {"id": "allstate", "name": "Allstate", "ats": "workday", "slug": "allstate/wd5/allstate_careers"},
  {"id": "metlife", "name": "MetLife", "ats": "workday", "slug": "metlife/wd5/External"},
  {"id": "lowes", "name": "Lowe's", "ats": "workday", "slug": "lowes/wd5/LWS_External_CS"},
  {"id": "carrier", "name": "Carrier", "ats": "workday", "slug": "carrier/wd5/jobs"},
  {"id": "otis", "name": "Otis", "ats": "workday", "slug": "otis/wd5/REC_Ext_Gateway"},
  {"id": "baxter", "name": "Baxter", "ats": "workday", "slug": "baxter/wd1/baxter"},
  {"id": "bms", "name": "Bristol Myers Squibb", "ats": "workday", "slug": "bristolmyerssquibb/wd5/BMS"},
  {"id": "gsk", "name": "GSK", "ats": "workday", "slug": "gsk/wd5/GSKCareers"},
  {"id": "sanofi", "name": "Sanofi", "ats": "workday", "slug": "sanofi/wd3/SanofiCareers"},
  {"id": "iqvia", "name": "IQVIA", "ats": "workday", "slug": "iqvia/wd1/IQVIA"},
  {"id": "rakuten", "name": "Rakuten", "ats": "workday", "slug": "rakuten/wd1/RakutenInc"},
  {"id": "motorola", "name": "Motorola Solutions", "ats": "workday", "slug": "motorolasolutions/wd5/Careers"},
  {"id": "visa", "name": "Visa India", "ats": "smartrecruiters", "slug": "Visa"},
  {"id": "bosch_india", "name": "Bosch Global Software Technologies", "ats": "smartrecruiters", "slug": "BoschGroup"},
  {"id": "western_digital_india", "name": "SanDisk India Device Design Centre Private Limited", "ats": "smartrecruiters", "slug": "WesternDigital"},
  {"id": "western_digital_india", "name": "SanDisk India Device Design Centre Private Limited", "ats": "smartrecruiters", "slug": "Sandisk"},
  {"id": "delhivery", "name": "Delhivery Limited", "ats": "smartrecruiters", "slug": "Delhivery"},
  {"id": "servicenow", "name": "ServiceNow", "ats": "smartrecruiters", "slug": "ServiceNow"},
  {"id": "experian", "name": "Experian", "ats": "smartrecruiters", "slug": "Experian"},
  {"id": "ubisoft", "name": "Ubisoft", "ats": "smartrecruiters", "slug": "Ubisoft2"},
  {"id": "publicissapient", "name": "Publicis Sapient", "ats": "smartrecruiters", "slug": "PublicisSapient"},
  {"id": "wise", "name": "Wise", "ats": "smartrecruiters", "slug": "Wise"},
  {"id": "deliveryhero", "name": "Delivery Hero", "ats": "smartrecruiters", "slug": "DeliveryHero"},
  {"id": "arista", "name": "Arista Networks", "ats": "smartrecruiters", "slug": "AristaNetworks"},
  {"id": "nagarro", "name": "Nagarro", "ats": "smartrecruiters", "slug": "Nagarro1"},
  {"id": "devrev", "name": "DevRev", "ats": "greenhouse", "slug": "devrev"},
  {"id": "thoughtworks", "name": "ThoughtWorks", "ats": "greenhouse", "slug": "thoughtworks"},
  {"id": "tekion", "name": "Tekion", "ats": "greenhouse", "slug": "tekion"},
  {"id": "thoughtspot", "name": "ThoughtSpot", "ats": "greenhouse", "slug": "thoughtspot"},
  {"id": "nutanix", "name": "Nutanix", "ats": "greenhouse", "slug": "nutanix"},
  {"id": "cloudflare", "name": "Cloudflare", "ats": "greenhouse", "slug": "cloudflare"},
  {"id": "rippling", "name": "Rippling", "ats": "greenhouse", "slug": "rippling"},
  {"id": "figma", "name": "Figma", "ats": "greenhouse", "slug": "figma"},
  {"id": "toast", "name": "Toast", "ats": "greenhouse", "slug": "toast"},
  {"id": "harness", "name": "Harness", "ats": "greenhouse", "slug": "harnessinc"},
  {"id": "hackerrank", "name": "HackerRank", "ats": "greenhouse", "slug": "hackerrank"},
  {"id": "confluent", "name": "Confluent", "ats": "ashby", "slug": "confluent"},
  {"id": "snowflake", "name": "Snowflake", "ats": "ashby", "slug": "snowflake"},
  {"id": "openai", "name": "OpenAI", "ats": "ashby", "slug": "openai"},
  {"id": "notion", "name": "Notion", "ats": "ashby", "slug": "notion"},
  {"id": "cohesity", "name": "Cohesity", "ats": "greenhouse", "slug": "cohesity"},
  {"id": "sumologic", "name": "Sumo Logic", "ats": "greenhouse", "slug": "sumologic"},
  {"id": "newrelic", "name": "New Relic", "ats": "greenhouse", "slug": "newrelic"},
  {"id": "purestorage", "name": "Pure Storage", "ats": "greenhouse", "slug": "purestorage"},
  {"id": "towerresearch", "name": "Tower Research Capital", "ats": "greenhouse", "slug": "towerresearchcapital"},
  {"id": "optiver", "name": "Optiver", "ats": "greenhouse", "slug": "optiverus"},
  {"id": "imc", "name": "IMC Trading", "ats": "greenhouse", "slug": "imc"},
  {"id": "samsara", "name": "Samsara", "ats": "greenhouse", "slug": "samsara"},
  {"id": "celonis", "name": "Celonis", "ats": "greenhouse", "slug": "celonis"},
  {"id": "egnyte", "name": "Egnyte", "ats": "greenhouse", "slug": "egnyte"},
  {"id": "outreach", "name": "Outreach", "ats": "greenhouse", "slug": "outreach"},
  {"id": "highradius", "name": "HighRadius", "ats": "greenhouse", "slug": "highradius"},
  {"id": "highlevel", "name": "HighLevel", "ats": "lever", "slug": "gohighlevel"},
  {"id": "mindtickle", "name": "Mindtickle", "ats": "lever", "slug": "mindtickle"},
  {"id": "hevodata", "name": "Hevo Data", "ats": "lever", "slug": "hevodata"},
  {"id": "acceldata", "name": "Acceldata", "ats": "lever", "slug": "acceldata"},
  {"id": "whatfix", "name": "Whatfix", "ats": "lever", "slug": "whatfix"},
  {"id": "icertis", "name": "Icertis", "ats": "greenhouse", "slug": "icertis"},
  {"id": "uniphore", "name": "Uniphore", "ats": "greenhouse", "slug": "uniphore"},
  {"id": "commvault", "name": "Commvault", "ats": "greenhouse", "slug": "commvault"},
  {"id": "gojek", "name": "Gojek", "ats": "lever", "slug": "GoToGroup"},
  {"id": "coupa", "name": "Coupa", "ats": "lever", "slug": "coupa"},
  {"id": "fampay", "name": "FamPay", "ats": "lever", "slug": "fampay"},
  {"id": "jumpcloud", "name": "JumpCloud", "ats": "lever", "slug": "jumpcloud"},
  {"id": "sprinto", "name": "Sprinto", "ats": "ashby", "slug": "sprinto"},
  {"id": "lambdatest", "name": "LambdaTest", "ats": "ashby", "slug": "lambdatest"},
  {"id": "atlan", "name": "Atlan", "ats": "ashby", "slug": "atlan"},
  {"id": "zluri", "name": "Zluri", "ats": "ashby", "slug": "zluri"},
  {"id": "sarvam", "name": "Sarvam AI", "ats": "ashby", "slug": "sarvam"},
  {"id": "composio", "name": "Composio", "ats": "ashby", "slug": "composio"},
  {"id": "supabase", "name": "Supabase", "ats": "ashby", "slug": "supabase"},
  {"id": "eightfold", "name": "Eightfold AI", "ats": "greenhouse", "slug": "eightfoldai"},
  {"id": "moveworks", "name": "Moveworks", "ats": "greenhouse", "slug": "moveworks"},
  {"id": "observeai", "name": "Observe.AI", "ats": "greenhouse", "slug": "observeai"},
  {"id": "postman2", "name": "Postman", "ats": "greenhouse", "slug": "postman"},
  {"id": "arcesium", "name": "Arcesium", "ats": "greenhouse", "slug": "arcesiumllc"},
  {"id": "tripadvisor", "name": "Tripadvisor", "ats": "greenhouse", "slug": "tripadvisor"},
  {"id": "agoda", "name": "Agoda", "ats": "greenhouse", "slug": "agoda"},
  {"id": "wayfair", "name": "Wayfair", "ats": "greenhouse", "slug": "wayfair"},
  {"id": "fivetran", "name": "Fivetran", "ats": "greenhouse", "slug": "fivetran"},
  {"id": "cockroach", "name": "Cockroach Labs", "ats": "greenhouse", "slug": "cockroachlabs"},
  {"id": "yugabyte", "name": "YugabyteDB", "ats": "greenhouse", "slug": "yugabyte"},
  {"id": "singlestore", "name": "SingleStore", "ats": "greenhouse", "slug": "singlestore"},
  {"id": "couchbase", "name": "Couchbase", "ats": "greenhouse", "slug": "couchbaseinc"},
  {"id": "netskope", "name": "Netskope", "ats": "greenhouse", "slug": "netskope"},
  {"id": "sentinelone", "name": "SentinelOne", "ats": "greenhouse", "slug": "sentinellabs"},
  {"id": "tanium", "name": "Tanium", "ats": "greenhouse", "slug": "tanium"},
  {"id": "bitgo", "name": "BitGo", "ats": "greenhouse", "slug": "bitgo"},
  {"id": "coindcx", "name": "CoinDCX", "ats": "lever", "slug": "coindcx"},
  {"id": "coinswitch", "name": "CoinSwitch", "ats": "lever", "slug": "coinswitch"},
  {"id": "khatabook", "name": "Khatabook", "ats": "lever", "slug": "khatabook"},
  {"id": "cars24", "name": "CARS24", "ats": "lever", "slug": "cars24"},
  {"id": "acko", "name": "ACKO", "ats": "lever", "slug": "acko"},
  {"id": "digit", "name": "Go Digit", "ats": "lever", "slug": "godigit"},
  {"id": "razorpay", "name": "Razorpay", "ats": "greenhouse", "slug": "razorpaysoftwareprivatelimited"},
  {"id": "razorpay", "name": "Razorpay", "ats": "greenhouse", "slug": "razorpay"},
  {"id": "phonepe", "name": "PhonePe", "ats": "greenhouse", "slug": "phonepe"},
  {"id": "postman", "name": "Postman", "ats": "greenhouse", "slug": "postman"},
  {"id": "groww", "name": "Groww", "ats": "greenhouse", "slug": "groww"},
  {"id": "moengage", "name": "MoEngage India Private Limited", "ats": "lever", "slug": "moengage"},
  {"id": "clevertap", "name": "WizRocket Technologies Private Limited", "ats": "lever", "slug": "clevertap"},
  {"id": "clevertap", "name": "WizRocket Technologies Private Limited", "ats": "greenhouse", "slug": "clevertap"},
  {"id": "chargebee", "name": "Chargebee", "ats": "lever", "slug": "chargebee"},
  {"id": "chargebee", "name": "Chargebee", "ats": "greenhouse", "slug": "chargebee"},
  {"id": "browserstack", "name": "BrowserStack", "ats": "greenhouse", "slug": "browserstack"},
  {"id": "browserstack", "name": "BrowserStack", "ats": "lever", "slug": "browserstack"},
  {"id": "zepto", "name": "Zepto", "ats": "greenhouse", "slug": "zepto"},
  {"id": "zepto", "name": "Zepto", "ats": "ashby", "slug": "zepto"},
  {"id": "zepto", "name": "Zepto", "ats": "lever", "slug": "zepto"},
  {"id": "upstox", "name": "Upstox", "ats": "lever", "slug": "upstox"},
  {"id": "rapido", "name": "Roppen Transportation Services Private Limited", "ats": "lever", "slug": "rapido"},
  {"id": "porter", "name": "Smartshift Logistics Solutions Private Limited", "ats": "lever", "slug": "porter"},
  {"id": "urban_company", "name": "Urban Company Limited (UrbanClap Technologies)", "ats": "lever", "slug": "urbancompany"},
  {"id": "sharechat", "name": "ShareChat (Mohalla Tech)", "ats": "lever", "slug": "sharechat"},
  {"id": "sharechat", "name": "ShareChat (Mohalla Tech)", "ats": "greenhouse", "slug": "sharechat"},
  {"id": "navi", "name": "Navi Technologies", "ats": "greenhouse", "slug": "navi"},
  {"id": "navi", "name": "Navi Technologies", "ats": "lever", "slug": "navi"},
  {"id": "mpl", "name": "Mobile Premier League (MPL)", "ats": "lever", "slug": "mpl"},
  {"id": "dreamgames", "name": "Dream Sports (Dream11)", "ats": "lever", "slug": "dreamsports"},
  {"id": "dreamgames", "name": "Dream Sports (Dream11)", "ats": "greenhouse", "slug": "dreamsports"},
  {"id": "dreamgames", "name": "Dream Sports (Dream11)", "ats": "lever", "slug": "dreamhorizon"},
  {"id": "jupiter", "name": "Jupiter Money", "ats": "lever", "slug": "jupiter"},
  {"id": "darwinbox", "name": "Darwinbox", "ats": "lever", "slug": "darwinbox"},
  {"id": "leadsquared", "name": "LeadSquared", "ats": "lever", "slug": "leadsquared"},
  {"id": "shiprocket", "name": "BigFoot Retail Solutions Private Limited", "ats": "lever", "slug": "shiprocket"},
  {"id": "nykaa", "name": "Nykaa", "ats": "lever", "slug": "nykaa"},
  {"id": "pinelabs", "name": "Pine Labs", "ats": "lever", "slug": "pinelabs"},
  {"id": "graviton", "name": "Graviton Research Capital LLP", "ats": "greenhouse", "slug": "gravitonresearchcapital"},
  {"id": "quadeye", "name": "Quadeye Securities LLP", "ats": "greenhouse", "slug": "quadeye"},
  {"id": "atlassian", "name": "Atlassian", "ats": "atlassian", "slug": "all"},
  {"id": "atlassian", "name": "Atlassian", "ats": "lever", "slug": "atlassian"},
  {"id": "amazon", "name": "Amazon", "ats": "amazon", "slug": "IND"},
  {"id": "human_security", "name": "Human Security India Private Limited", "ats": "greenhouse", "slug": "humansecurity"},
  {"id": "lyft", "name": "Lyft", "ats": "greenhouse", "slug": "lyft"},
  {"id": "twitch", "name": "Twitch", "ats": "greenhouse", "slug": "twitch"},
  {"id": "shopify", "name": "Shopify", "ats": "smartrecruiters", "slug": "Shopify"},
  {"id": "persistent", "name": "Persistent", "ats": "smartrecruiters", "slug": "PersistentSystems"},
  {"id": "quantiphi", "name": "Quantiphi Analytics Solutions Private Limited", "ats": "lever", "slug": "quantiphi"},
  {"id": "concertai", "name": "ConcertAI India Private Limited", "ats": "greenhouse", "slug": "concertai"},
  {"id": "uber", "name": "Uber", "ats": "greenhouse", "slug": "uber"},
  {"id": "netflix", "name": "Netflix India", "ats": "eightfold", "slug": "explore.jobs.netflix.net/netflix.com"},
  {"id": "microsoft", "name": "Microsoft", "ats": "eightfold", "slug": "apply.careers.microsoft.com/microsoft.com"},
  {"id": "american-express", "name": "American Express India", "ats": "eightfold", "slug": "aexp.eightfold.ai/aexp.com"},
  {"id": "morgan", "name": "Morgan Stanley", "ats": "eightfold", "slug": "morganstanley.eightfold.ai/morganstanley.com"},
  {"id": "paypal_india", "name": "PayPal (India)", "ats": "eightfold", "slug": "paypal.eightfold.ai/paypal.com"},
  {"id": "qualcomm", "name": "Qualcomm", "ats": "eightfold", "slug": "careers.qualcomm.com/qualcomm.com"},
  {"id": "lam_research_india", "name": "Lam Research (India) Private Limited", "ats": "eightfold", "slug": "careers.lamresearch.com/lamresearch.com"},
  {"id": "micron_india", "name": "Micron Technology Operations India LLP", "ats": "eightfold", "slug": "micron.eightfold.ai/micron.com"},
  {"id": "eaton_india", "name": "Eaton India Innovation Center LLP", "ats": "eightfold", "slug": "eaton.eightfold.ai/eaton.com"},
  {"id": "bny_mellon_tech", "name": "BNY Mellon Technology Global Services India Private Limited", "ats": "eightfold", "slug": "bnymellon.eightfold.ai/bnymellon.com"},
  {"id": "standard_chartered_gbs", "name": "Standard Chartered Global Business Services Private Limited", "ats": "eightfold", "slug": "standardchartered.eightfold.ai/standardchartered.com"},
  {"id": "tata_elxsi", "name": "Tata Elxsi Limited", "ats": "eightfold", "slug": "tataelxsi.eightfold.ai/tataelxsi.com"},
  {"id": "vodafone", "name": "Vodafone", "ats": "eightfold", "slug": "vodafone.eightfold.ai/vodafone.com"},
  {"id": "hsbc", "name": "HSBC", "ats": "eightfold", "slug": "hsbc.eightfold.ai/hsbc.com"},
  {"id": "infineon", "name": "Infineon", "ats": "eightfold", "slug": "jobs.infineon.com/infineon.com"},
  {"id": "amdocs", "name": "Amdocs", "ats": "eightfold", "slug": "jobs.amdocs.com/amdocs.com"},
  {"id": "jpmorgan", "name": "J.P. Morgan", "ats": "oracle", "slug": "jpmc.fa.oraclecloud.com/CX_1001"},
  {"id": "jpmorgan", "name": "J.P. Morgan", "ats": "oracle", "slug": "jpmc.fa.oraclecloud.com/CX_1002"},
  {"id": "texas_instruments_india", "name": "Texas Instruments (India) Private Limited", "ats": "oracle", "slug": "edbz.fa.us2.oraclecloud.com/CX"},
  {"id": "honeywell_hts", "name": "Honeywell Technology Solutions Lab Private Limited", "ats": "oracle", "slug": "ibqbjb.fa.ocs.oraclecloud.com/Honeywell"},
  {"id": "honeywell_hts", "name": "Honeywell Technology Solutions Lab Private Limited", "ats": "oracle", "slug": "ibqbjb.fa.ocs.oraclecloud.com/CX_1"},
  {"id": "american-express", "name": "American Express India", "ats": "oracle", "slug": "egug.fa.us2.oraclecloud.com/CX_1"},
  {"id": "oracle", "name": "Oracle", "ats": "oracle", "slug": "eeho.fa.us2.oraclecloud.com/CX_45001"},
  {"id": "oracle", "name": "Oracle", "ats": "oracle", "slug": "eeho.fa.us2.oraclecloud.com/jobsearch"},
  {"id": "bny_mellon_tech", "name": "BNY Mellon Technology Global Services India Private Limited", "ats": "oracle", "slug": "eofe.fa.us2.oraclecloud.com/CX_1001"},
  {"id": "goldman", "name": "Goldman Sachs", "ats": "oracle", "slug": "hdpc.fa.us2.oraclecloud.com/LateralHiring"},
  {"id": "goldman", "name": "Goldman Sachs", "ats": "oracle", "slug": "hdpc.fa.us2.oraclecloud.com/CampusHiring"},
  {"id": "fortinet_india", "name": "Fortinet (India)", "ats": "oracle", "slug": "edel.fa.us2.oraclecloud.com/CX_2001"},
  {"id": "emerson_india", "name": "Emerson Process Management (India) Private Limited", "ats": "oracle", "slug": "hdjq.fa.us2.oraclecloud.com/CX_1"},
  {"id": "kotak", "name": "Kotak Mahindra Bank", "ats": "oracle", "slug": "hcbt.fa.em2.oraclecloud.com/CX_1"},
  {"id": "akamai", "name": "Akamai", "ats": "oracle", "slug": "fa-extu-saasfaprod1.fa.ocs.oraclecloud.com/CX_1"},
  {"id": "nokia", "name": "Nokia", "ats": "oracle", "slug": "fa-evmr-saasfaprod1.fa.ocs.oraclecloud.com/CX_1"},
  {"id": "cummins", "name": "Cummins", "ats": "oracle", "slug": "fa-espx-saasfaprod1.fa.ocs.oraclecloud.com/CX_1"},
];

export const CAREERS_PAGES: Record<string, string[]> = {
  "fractal": [
    "https://fractal.ai/careers"
  ],
  "tredence": [
    "https://www.tredence.com/careers"
  ],
  "tiger_analytics": [
    "https://www.tigeranalytics.com/careers/"
  ],
  "latentview": [
    "https://www.latentview.com/careers/"
  ],
  "kpit_tech": [
    "https://www.kpit.com/careers/"
  ],
  "cyient": [
    "https://www.cyient.com/careers"
  ],
  "happiest_minds": [
    "https://www.happiestminds.com/careers/"
  ],
  "coforge": [
    "https://www.coforge.com/careers"
  ],
  "persistent": [
    "https://www.persistent.com/careers/"
  ],
  "mphasis": [
    "https://careers.mphasis.com/"
  ],
  "zensar": [
    "https://www.zensar.com/careers"
  ],
  "birlasoft": [
    "https://www.birlasoft.com/careers"
  ],
  "hexaware": [
    "https://hexaware.com/careers/",
    "https://jobs.hexaware.com/"
  ],
  "l_t_tech": [
    "https://www.ltts.com/careers"
  ],
  "zoho": [
    "https://www.zoho.com/careers/"
  ],
  "deloitte": [
    "https://southasiacareers.deloitte.com/"
  ],
  "ey": [
    "https://careers.ey.com/"
  ],
  "kpmg": [
    "https://kpmg.com/in/en/home/careers.html"
  ],
  "mu_sigma": [
    "https://www.mu-sigma.com/careers/"
  ],
  "genpact": [
    "https://www.genpact.com/careers"
  ],
  "ibm": [
    "https://www.ibm.com/careers/search"
  ],
  "postman": [
    "https://www.postman.com/company/careers/"
  ],
  "browserstack": [
    "https://www.browserstack.com/careers"
  ],
  "chargebee": [
    "https://www.chargebee.com/careers/"
  ],
  "upstox": [
    "https://upstox.com/careers/"
  ],
  "groww": [
    "https://groww.in/careers"
  ],
  "navi": [
    "https://navi.com/careers"
  ],
  "jupiter": [
    "https://jupiter.money/careers/"
  ],
  "leadsquared": [
    "https://www.leadsquared.com/careers/"
  ],
  "dreamgames": [
    "https://www.dreamsports.group/careers/"
  ],
  "spinny": [
    "https://www.spinny.com/careers/"
  ],
  "licious": [
    "https://www.licious.in/careers"
  ],
  "pinelabs": [
    "https://www.pinelabs.com/careers"
  ],
  "policybazaar": [
    "https://www.policybazaar.com/careers/"
  ],
  "quickheal": [
    "https://www.quickheal.co.in/careers"
  ],
  "moengage": [
    "https://www.moengage.com/careers/"
  ],
  "clevertap": [
    "https://clevertap.com/careers/"
  ],
  "rapido": [
    "https://www.rapido.bike/Careers"
  ],
  "porter": [
    "https://porter.in/careers"
  ],
  "shadowfax": [
    "https://www.shadowfax.in/careers"
  ],
  "delhivery": [
    "https://www.delhivery.com/careers"
  ],
  "urban_company": [
    "https://careers.urbancompany.com/"
  ],
  "physicswallah_tech": [
    "https://www.pw.live/careers"
  ],
  "nxtwave": [
    "https://www.ccbp.in/careers",
    "https://nxtwave.keka.com/careers"
  ],
  "shiprocket": [
    "https://www.shiprocket.in/careers/"
  ],
  "wakefit": [
    "https://www.wakefit.co/careers"
  ],
  "blackbuck": [
    "https://www.blackbuck.com/careers"
  ],
  "ninjacart": [
    "https://www.ninjacart.com/careers/"
  ],
  "graviton": [
    "https://www.gravitontrading.com/careers.html"
  ],
  "quadeye": [
    "https://www.quadeye.com/careers/"
  ],
  "tata_elxsi": [
    "https://www.tataelxsi.com/careers"
  ],
  "sasken": [
    "https://www.sasken.com/careers"
  ],
  "sonata_software": [
    "https://www.sonata-software.com/careers"
  ],
  "mastek": [
    "https://www.mastek.com/careers/"
  ],
  "newgen_software": [
    "https://newgensoft.com/careers/"
  ],
  "intellect_design": [
    "https://www.intellectdesign.com/careers/"
  ],
  "tanla_platforms": [
    "https://www.tanla.com/careers"
  ],
  "nucleus_software": [
    "https://www.nucleussoftware.com/careers/"
  ],
  "incedo": [
    "https://www.incedoinc.com/careers/"
  ],
  "quantiphi": [
    "https://quantiphi.com/careers/"
  ],
  "razorpay": [
    "https://razorpay.com/jobs/jobs-all/"
  ],
  "deshaw_india": [
    "https://www.deshawindia.com/careers"
  ],
  "socgen_gsc": [
    "https://careers.societegenerale.com/en/search"
  ],
  "schneider_electric": [
    "https://careers.se.com/jobs"
  ],
  "eaton_india": [
    "https://jobs.eaton.com/"
  ],
  "honeywell_hts": [
    "https://careers.honeywell.com/"
  ],
  "goldman": [
    "https://higher.gs.com/results"
  ],
  "siemens_india": [
    "https://jobs.siemens.com/careers"
  ],
  "checkpoint_india": [
    "https://careers.checkpoint.com/"
  ],
  "cams": [
    "https://www.camsonline.com/careers"
  ],
  "concertai": [
    "https://www.concertai.com/careers/"
  ],
  "human_security": [
    "https://www.humansecurity.com/company/careers"
  ],
  "american-express": [
    "https://www.americanexpress.com/en-us/careers/"
  ],
  "visa": [
    "https://corporate.visa.com/en/jobs/"
  ],
  "zepto": [
    "https://www.zepto.com/s/careers"
  ],
  "fortinet_india": [
    "https://www.fortinet.com/corporate/careers"
  ],
  "bajajfinserv": [
    "https://www.aboutbajajfinserv.com/careers"
  ],
  "kotak": [
    "https://www.kotak.com/en/about-us/careers.html"
  ],
  "hdfcbank": [
    "https://www.hdfcbank.com/personal/about-us/careers"
  ],
  "capgemini": [
    "https://www.capgemini.com/in-en/careers/"
  ]
};
