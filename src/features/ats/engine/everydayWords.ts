// Skill names that are also ordinary words or parts of company names. Used wherever a line is read as
// evidence, so "React quickly to issues" never shows React and "Apex Auto Parts" never shows Apex.

import { PROFESSIONAL_SKILL_IDS } from '../knowledge/taxonomy/professionalSkills';

const BUILDS_SOFTWARE =
  /\b(?:built|build|building|developed|develop|developing|implement(?:ed|ing)?|architect(?:ed|ing)?|engineered|created|coded|wrote|migrated|designed|design|optimi[sz]ed|automated|scripted|refactored|integrat(?:e|ed|ing)|deployed)\b/i;
const SOFTWARE_THING =
  /\b(?:apis?|web|apps?|application|portal|website|database|micro-?services?|backend|back-end|frontend|front-end|full-?stack|firmware|rtos|freertos|semaphores?|python|java|javascript|typescript|spring|django|flask|fastapi|node(?:\.?js)?|react|angular|vue|sql|postgres(?:ql)?|mysql|mongodb|redis|kafka|graphql|docker|kubernetes|aws|schema|cache|ledger|idempoten\w*|software|figma)\b/i;

/** "Built billing APIs in Python": billing is what the software is about, not the candidate's trade. */
function isSoftwareSubject(skillId: string, clause: string, start: number, end: number): boolean {
  if (!PROFESSIONAL_SKILL_IDS.has(skillId)) return false;
  const before = clause.slice(0, start);
  const after = clause.slice(end);
  // "Recruited Java developers" is recruitment, whatever tools the line names.
  if (skillId !== 'recruitment' && BUILDS_SOFTWARE.test(before) && SOFTWARE_THING.test(clause)) return true;
  if (/^\s*(?:management\s+|tracking\s+|menu\s+|stock\s+)*(?:rest\s+)?(?:apis?|portal|app|application|website|platform|database|microservices?|service\s+in|dashboard\s+in|pipeline|module\s+in)\b/i.test(after)) return true;
  if (skillId === 'onboarding_induction') return /\b(?:customer|user|client|merchant|vendor|seller|partner|driver|developer|kyc)s?\s+$/i.test(before) || /^\s+(?:flows?|screens?|journey|funnel)\b/i.test(after);
  if (skillId === 'logistics') return /\b(?:fast|free|love|we|code|be|by|for|of|and|to)\s+$/i.test(before) && /^\s*(?:,|code|features?|products?|software|quality|great|production|to\s+production|high|updates?|new|at)\b/i.test(after) && /^shipping$/i.test(clause.slice(start, end)) || /\bfast\s+$/i.test(before);
  if (skillId === 'sales') return /\b(?:flash|festive|peak|big|tech)\s+$/i.test(before) || /^\s+(?:data|conversion|figures|records|forecast\s+model|team|teams|engineers?)\b/i.test(after);
  if (skillId === 'business_development') return /^\s+costs?\b/i.test(after);
  if (skillId === 'medical_records') return /^emr$/i.test(clause.slice(start, end)) && /\b(?:aws|s3|spark|hadoop|redshift|glue|hive|athena|kinesis|cluster)\b/i.test(clause);
  if (skillId === 'people_management') return /^team\s+building$/i.test(clause.slice(start, end)) && /^\s+(?!activit|exercise|skill|and\b|event)[a-z]/i.test(after);
  if (skillId === 'shift_scheduling') return /\b(?:task|job|thread|process|cpu|cron|preemptive|workflow)\s+$/i.test(before) || /\b(?:rtos|freertos|semaphore|kernel|thread|cron|airflow)\b/i.test(clause);
  return false;
}

/**
 * "Made an app in React to show weather", "used React to build": the tool, although "to" follows it.
 * "React to incidents" and "able to react quickly" are the verb.
 */
function namesReactTheTool(clause: string, start: number, end: number): boolean {
  const before = clause.slice(0, start);
  if (/\b(?:in|using|with|via|through|from|know(?:s|ing)?|us(?:e|es|ed)|learn(?:ed|t|ing)?|chose|adopted|integrat(?:ed|ing)|appl(?:ied|ying)|leverag(?:ed|ing)|utili[sz](?:ed|ing))\s+$/i.test(before)) return true;
  // The end of a list of tools: "HTML, CSS and React to build pages".
  return clause.slice(start, end) === 'React' && /(?:,|\/|\+|&|\band)\s*$/i.test(before) && /\b(?:html5?|css3?|javascript|typescript|node(?:\.?js)?|next(?:\.?js)?|redux|tailwind|bootstrap|express|mongodb|firebase|vite|java|python)\b/i.test(before);
}

const FIELD_ALGORITHMS =
  /\b(?:machine\s+learning|deep\s+learning|ml|ai|nlp|heuristics?|genetic|clustering|classification|regression|supervised|unsupervised|ranking|recommendation|encryption|cryptograph\w*|security|routing|scheduling|control|vision|image\s+processing|signal\s+processing|optimi[sz]ation|consensus|pseudo[\s-]?code|trading|prediction|predictive|forecasting|matching|compression|hashing|detection|tracking|bidding|pricing)\s+$/i;

/** Everyday English or a company name that happens to spell a skill: "React quickly to issues", "Apex Auto Parts". */
export function isEverydayUse(skillId: string, clause: string, start: number, end: number): boolean {
  const after = clause.slice(end);
  if (isSoftwareSubject(skillId, clause, start, end)) return true;
  // "Machine learning algorithms", "heuristic algorithms", "routing algorithms": the algorithms of a field, not data structures.
  if (skillId === 'dsa' && /^algorithms?$/i.test(clause.slice(start, end))) return FIELD_ALGORITHMS.test(clause.slice(0, start));
  // "Supervised, unsupervised, NLP": a kind of machine learning, not a team.
  if (skillId === 'people_management' && /^supervis/i.test(clause.slice(start, end))) return /\bun-?supervised\b|\bmachine\s+learning\b|\bml\b/i.test(clause) || /^\s+(?:learning|classification|algorithms?|models?|ml)\b/i.test(after);
  // IAM is Amazon's name for its access control, and everyone's short form for identity and access management.
  if (skillId === 'aws' && clause.slice(start, end) === 'IAM') return !/\b(?:aws|amazon|ec2|s3|lambda|vpc|cloudwatch|rds)\b/i.test(clause);
  // "Send your updated CV to ...": a resume, except where the line is about images or models.
  if (skillId === 'computer_vision' && clause.slice(start, end) === 'CV') return !/\b(?:nlp|vision|opencv|images?|video|deep\s+learning|machine\s+learning|ml|ai|yolo|cnns?|pytorch|tensorflow|models?)\b/i.test(clause);
  // SoC is a system on a chip; SOC is a security operations center.
  if (/^(?:siem_soc|incident_response|cybersecurity)$/.test(skillId) && clause.slice(start, end) === 'SoC') return true;
  // Runbooks are also what Microsoft System Center and Azure Automation call their scripts.
  if (skillId === 'incident_management' && /^run\s?books?$/i.test(clause.slice(start, end))) return !/\b(?:incidents?|on-?call|outages?|alerts?|sre|escalat\w*|post-?mortems?)\b/i.test(clause);
  // "Automation of test cases" is the opposite of testing by hand.
  if (skillId === 'manual_testing' && /^test\s+(?:cases?|scripts?|scenarios?)$/i.test(clause.slice(start, end))) return /\bautomat(?:ion|ed|ing|e)\s+(?:of\s+)?(?:the\s+)?(?:manual\s+)?$/i.test(clause.slice(0, start));
  if (skillId === 'supply_chain') return /\bdata\s+$/i.test(clause.slice(0, start));
  // "SAP R/3", "R&D", "CCNP (R)": not the language R. "C/AL" is the language of Dynamics NAV.
  if (skillId === 'r') return /^(?:\/[23]\b|\s?&\s?D\b)/.test(after) || /(?:\bM\/|\bCCN[AP]\s?\(|\bSAP\s)$/.test(clause.slice(0, start));
  if (skillId === 'c' && /^\/(?:AL|SIDE)\b/i.test(after)) return true;
  // Juniper's SSG firewalls, and Oracle's ADF: not web page rendering, not Azure Data Factory.
  if (/^SS[GR]$/.test(clause.slice(start, end))) return /\b(?:juniper|firewalls?|cisco|srx|screenos)\b/i.test(clause);
  if (skillId === 'microsoft_fabric' && clause.slice(start, end) === 'ADF') return !/\b(?:azure|microsoft|synapse|databricks|data\s+factory|fabric|power\s?bi|adls)\b/i.test(clause);
  // "Validated using Java Scripting": JavaScript with a space in it.
  if (skillId === 'java' && /^\s?script(?:s|ing)?\b/i.test(after)) return true;
  if (skillId === 'react') {
    if (namesReactTheTool(clause, start, end)) return false;
    return /^\s+(?:to|quickly|fast|calmly|swiftly|promptly|well|positively|immediately|appropriately|under\s+pressure)\b/i.test(after);
  }
  if (/^(?:salesforce_)?apex(?:_|$)/.test(skillId)) {
    const isName = /^\s+(?!(?:Triggers?|Class(?:es)?|Code|Developer|Programming|Lightning|Salesforce|Test)\b)[A-Z][a-z]+/.test(after);
    return isName && !/\b(?:salesforce|soql|lightning|lwc|visualforce|triggers?)\b/i.test(clause);
  }
  // "the node office", "each node in the cluster": only Node, NodeJS or a line about JavaScript is Node.js.
  if (skillId === 'node_js' && /^nodes?$/.test(clause.slice(start, end))) return !/\b(?:js|javascript|typescript|express|react|npm|angular|mongo\w*|backend|full-?stack|php|python)\b/i.test(after + clause.slice(0, start));
  // "data accessibility" is about reaching data, not about screen readers.
  if (skillId === 'accessibility') return /\bdata\s+$/i.test(clause.slice(0, start));
  // The island, not the language: "annual trip to Java and Bali".
  if (skillId === 'java') {
    return /\b(?:trip|travel(?:led)?|tour|visit(?:ed)?|holiday)\s+(?:to|in|of)\s+$/i.test(clause.slice(0, start)) || /^\s*(?:,|and|&)\s*(?:bali|sumatra|jakarta|indonesia)\b/i.test(after);
  }
  // "Tally" the accounting tool is always written with a capital; "keep a tally" is not it.
  if (skillId === 'tally_accounting') return /^tally$/.test(clause.slice(start, end));
  // "SIEM monitoring", "security monitoring": watching for attacks, not observability of systems.
  if (skillId === 'monitoring_observability') return /\b(?:siem|soc|security|threat|fraud|patient)\s+$/i.test(clause.slice(0, start));
  // "Express Avenue", "American Express", "express delivery" are not the Node.js framework.
  if (skillId === 'express' && /^express$/i.test(clause.slice(start, end))) {
    return /\b(?:american|indian|federal|orient|blue\s*dart)\s+$/i.test(clause.slice(0, start)) ||
      /^\s+(?:avenue|mall|delivery|shipping|highway|train|interest|lane|entry|mart|logistics|cargo|courier|checkout|newspaper|news|store)s?\b/i.test(after);
  }
  // "We are hiring a developer", "during the hiring process": the post talking about itself.
  if (skillId === 'recruitment') {
    return /\b(?:we['’]?re|we\s+are|is|are|now|currently|actively|urgently)\s+$/i.test(clause.slice(0, start)) ||
      /^\s+(?:process|manager|team|event|drive|partner|decision|practices|range|requirement)s?\b/i.test(after) ||
      /^(?:hiring|recruiting|recruitment|staffing)$/i.test(clause.slice(start, end)) && /^\s+(?:an?|for)\s+/i.test(after) && !/\b(?:responsible|experience|managed?|led|handled)\b/i.test(clause.slice(0, start));
  }
  // A reconciliation pipeline and a Lighthouse performance audit are software work, not accounting.
  if (skillId === 'bank_reconciliation') {
    return /^reconcil\w*$/i.test(clause.slice(start, end)) && /\b(?:pipeline|script|service|api|data|automated|job|batch|kafka|sql|python|java)\b/i.test(clause);
  }
  if (skillId === 'auditing') {
    return /\b(?:performance|security|code|accessibility|seo|site|website|lighthouse|a11y|dependency|bundle|content|smart\s+contract|technical)\s+$/i.test(clause.slice(0, start)) || /\b(?:lighthouse|web\s+vitals|npm)\b/i.test(clause);
  }
  if (skillId === 'warehouse_operations') return /\b(?:data|cloud|sql|snowflake|enterprise\s+data)\s+$/i.test(clause.slice(0, start));
  if (skillId === 'servicenow') return /\b(?:the|a|an|our|this)\s+$/i.test(clause.slice(0, start)) && /^service now$/.test(clause.slice(start, end));
  // "eagle eye for detail" is not the EAGLE circuit-board tool.
  if (skillId === 'pcb_design' && /^eagle$/i.test(clause.slice(start, end))) return clause.slice(start, end) !== 'EAGLE' && !/\b(?:pcb|kicad|altium|orcad|autodesk|schematic|gerber)\b/i.test(clause);
  if (skillId === 'counselling') return /\bdisciplin/i.test(clause);
  if (skillId === 'food_service') return /\b(?:travel|retail|categor|licens|clients?\s+in)\w*\b/i.test(clause.slice(0, start));
  return false;
}

const NAME: Record<string, RegExp> = { react: /\breact\b/gi, java: /\bjava\b(?!script)/gi, express: /\bexpress\b(?!\.?js)/gi, apex: /\bapex\b/gi, node_js: /\bnodes?\b(?!\.?js)/gi };

/** True when the line contains the skill's name, but only ever in an everyday sense. */
export function isOnlyEverydayUse(skillId: string, line: string): boolean {
  const re = NAME[skillId];
  if (!re) return false;
  const uses = [...line.matchAll(re)];
  return uses.length > 0 && uses.every((m) => isEverydayUse(skillId, line, m.index!, m.index! + m[0].length));
}
