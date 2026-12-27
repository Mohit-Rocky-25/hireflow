/**
 * SAP, Oracle Applications, PeopleSoft and their like: IT jobs whose posts speak the language of the business the
 * package runs ("SAP SD: pricing, billing, shipping"). Two things follow (Indian posts, 26 Dec 2026):
 *   - a title that names the package makes the post an IT post, however many business words it uses;
 *   - the modules are written as bare codes ("SD, MM & FI") that mean nothing anywhere else.
 */

/** The job is about the package. "Accountant (SAP)" and "SAP Buyer" are not: their work is accounts and buying. */
export const PACKAGE_TITLE =
  /\b(?:sap|abap|oracle\s+(?:apps?|applications?|financials?|finance|fusion|erp|e-?business|ebs|hrms|scm|crm|epm|hcm|manufacturing|techno|functional|technical)|people\s?soft|siebel|jd\s?edwards|hyperion|salesforce|sfdc|service\s?now|(?:ms|microsoft)\s+dynamics|dynamics\s+(?:ax|nav|crm|365)|netsuite|workday|pega)\b/i;
export const NOT_A_PACKAGE_JOB = /\b(?:accountant|accounts|buyer|planner|purchase|store|warehouse|sales|marketing|recruit\w*|hr\s+(?:executive|manager)|teacher|trainer|instructor|bdm|business\s+development|operator|data\s+entry)\b/i;

/** "SAP HR", "Sales Cloud": parts of a package named after a business department. */
export const PACKAGE_PART = /\b(?:(?:sap|people\s?soft|oracle)[\s-]*(?:hr(?:ms)?|hcm)|(?:sales|marketing)\s+cloud|sales\s*(?:and|&)\s*distribution)\b/gi;

export interface ModuleCodes {
  /** The package must be named somewhere in the post, or on the same resume line. */
  package: RegExp;
  /** The code is plain enough by itself on such a post, unless the line is about this. */
  sure?: RegExp;
  /** Code as written, and the name of the wide list it stands for. */
  codes: Readonly<Record<string, string>>;
}

export const MODULE_CODES: readonly ModuleCodes[] = [
  {
    package: /\b(?:SAP|ABAP)\b/i,
    codes: {
      FI: 'SAP FI', CO: 'SAP CO', FICO: 'SAP FICO', 'FI/CO': 'SAP FICO', SD: 'SAP SD', MM: 'SAP MM', PP: 'SAP PP', PM: 'SAP PM', QM: 'SAP QM', PS: 'SAP PS', WM: 'SAP WM',
      EWM: 'SAP EWM', HCM: 'SAP HR', HR: 'SAP HR', BW: 'SAP BW', BI: 'SAP BW', BPC: 'SAP BPC', APO: 'SAP APO', SRM: 'SAP SRM', CRM: 'SAP CRM', SCM: 'SAP SCM', PI: 'SAP PI', XI: 'SAP PI', PO: 'SAP PI',
      'PI/PO': 'SAP PI', 'XI/PI': 'SAP PI', MDG: 'SAP MDG', GRC: 'SAP GRC', FSCM: 'SAP FSCM', TM: 'SAP TM', GTS: 'SAP GTS', PLM: 'SAP PLM', LE: 'SAP LE', RFC: 'SAP RFC', RFCs: 'SAP RFC', FPM: 'SAP FPM', ISU: 'SAP ISU', 'IS-U': 'SAP ISU',
    },
  },
  {
    package: /\b(?:Oracle\s+(?:Apps?|Applications?|Financials?|Finance|Fusion|ERP|E-?Business)|E-?Biz|R12|11i)\b/i,
    codes: {
      GL: 'Oracle General Ledger', AP: 'Oracle Payables', AR: 'Oracle Receivables', FA: 'Oracle Fixed Assets', CM: 'Oracle Cash Management', PO: 'Oracle Purchasing', OM: 'Oracle Order Management',
      INV: 'Oracle Inventory', HRMS: 'Oracle HRMS', BOM: 'Oracle Bills of Material', WIP: 'Oracle Work in Process', ASCP: 'Oracle ASCP', WMS: 'Oracle WMS', SLA: 'Oracle Subledger Accounting', iProcurement: 'Oracle iProcurement', AOL: 'Oracle AOL',
    },
  },
  // "Flows and other automation tools" on a Salesforce post; a cash flow or a user flow is something else.
  { package: /\b(?:Salesforce|SFDC)\b/i, sure: /\b(?:cash|data|work|user|payment|process|control|information|traffic|sales)\s+flows?\b|\bflow\s*(?:charts?|diagrams?)\b/i, codes: { Flow: 'Salesforce Flow', Flows: 'Salesforce Flow' } },
  { package: /\bOracle\b/i, sure: /\b(?:aws|amazon|azure|ec2|elastic)\b/i, codes: { EBS: 'Oracle EBS', ADF: 'Oracle ADF' } },
  {
    package: /\bPeople\s?Soft\b/i,
    codes: { 'App Engine': 'PeopleSoft Application Engine', 'Application Engine': 'PeopleSoft Application Engine', 'Component Interface': 'PeopleSoft Component Interface', 'Integration Broker': 'PeopleSoft Integration Broker', HCM: 'PeopleSoft HCM', HRMS: 'PeopleSoft HCM', FSCM: 'PeopleSoft FSCM' },
  },
];

/** This many modules on one line are examples of what the package runs: working with any of them answers the line. */
export const MODULE_LIST_MIN = 3;
