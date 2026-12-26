/**
 * Product names that are companies too. Many Indian resumes print the employer alone under the job title ("Oracle -
 * Hyderabad"), and a job at Oracle is not work with an Oracle database. Used only to tell an employer line from a tool.
 */
export const PRODUCT_COMPANIES: readonly string[] = (
  'oracle|sap|salesforce|servicenow|adobe|vmware|cisco|ibm|splunk|databricks|snowflake|mongodb|atlassian|elastic|hashicorp|docker|confluent|github|gitlab|' +
  'workday|twilio|red hat|microsoft|google|amazon|aws|citrix|informatica|teradata|tableau|qualys|palo alto networks|palo alto|fortinet|zscaler|juniper networks|juniper|' +
  'autodesk|unity|nvidia|intel|pegasystems|pega|sas|mulesoft|okta|crowdstrike|freshworks|zoho|tally|postman|figma|browserstack|siemens|progress|qlik|puppet|' +
  'mathworks|synopsys|cadence|ansys'
).split('|');
