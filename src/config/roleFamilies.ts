/**
 * Extended role families for the Indian early-career and experienced job market.
 *
 * Each family is detected from the job title (first match wins, so specific families come before
 * generic ones). `group` clusters families for reporting; `scoringFamily` maps onto the five V5
 * signal libraries (Backend, Frontend, Full-stack, Data/ML, Mobile, DevOps, General) so the frozen
 * V5 spec keeps working unchanged.
 */
export type RoleFamilyGroup = 'software' | 'data' | 'infrastructure' | 'hardware_core' | 'product_design' | 'business';

export interface RoleFamilyDef {
  id: string;
  label: string;
  group: RoleFamilyGroup;
  scoringFamily: 'Backend' | 'Frontend' | 'Full-stack' | 'Data/ML' | 'Mobile' | 'DevOps' | 'General';
  titlePattern: RegExp;
}

export const ROLE_FAMILIES: readonly RoleFamilyDef[] = [
  // Hardware and core engineering (before generic "engineer" families)
  { id: 'embedded_firmware', label: 'Embedded & Firmware', group: 'hardware_core', scoringFamily: 'General', titlePattern: /\b(?:embedded|firmware|bsp|device\s+driver|rtos|iot\s+engineer)\b/i },
  { id: 'vlsi_hardware', label: 'VLSI & Hardware Design', group: 'hardware_core', scoringFamily: 'General', titlePattern: /\b(?:vlsi|asic|fpga|rtl|verification\s+engineer|physical\s+design|analog\s+design|hardware\s+(?:engineer|design))\b/i },
  { id: 'electrical_electronics', label: 'Electrical & Electronics', group: 'hardware_core', scoringFamily: 'General', titlePattern: /\b(?:electrical|electronics|power\s+electronics|pcb|battery|bms)\b/i },
  { id: 'mechanical_manufacturing', label: 'Mechanical & Manufacturing', group: 'hardware_core', scoringFamily: 'General', titlePattern: /\b(?:mechanical|manufacturing|production\s+engineer|quality\s+engineer|cad|design\s+engineer\s*-\s*mech|automotive)\b/i },
  { id: 'civil_construction', label: 'Civil & Construction', group: 'hardware_core', scoringFamily: 'General', titlePattern: /\b(?:civil|structural|site\s+engineer|construction)\b/i },

  // Infrastructure and security
  { id: 'security', label: 'Security', group: 'infrastructure', scoringFamily: 'DevOps', titlePattern: /\b(?:security|appsec|infosec|soc\s+analyst|penetration|pentest|cyber|grc)\b/i },
  { id: 'devops_sre', label: 'DevOps & SRE', group: 'infrastructure', scoringFamily: 'DevOps', titlePattern: /\b(?:devops|devsecops|site\s+reliability|sre|platform\s+engineer|release\s+engineer|build\s+engineer)\b/i },
  { id: 'cloud_infra', label: 'Cloud & Infrastructure', group: 'infrastructure', scoringFamily: 'DevOps', titlePattern: /\b(?:cloud|infrastructure|systems?\s+engineer|linux\s+admin|database\s+administrator|dba)\b/i },
  { id: 'network', label: 'Networking', group: 'infrastructure', scoringFamily: 'DevOps', titlePattern: /\b(?:network|noc\s+engineer|ccna)\b/i },
  { id: 'it_support', label: 'IT Support & Operations', group: 'infrastructure', scoringFamily: 'General', titlePattern: /\b(?:it\s+support|helpdesk|help\s+desk|desktop\s+support|technical\s+support|it\s+(?:operations|administrator|executive))\b/i },

  // Data
  { id: 'ml_ai', label: 'ML & AI Engineering', group: 'data', scoringFamily: 'Data/ML', titlePattern: /\b(?:machine\s+learning|ml\s+engineer|mlops|ai\s+engineer|applied\s+(?:ai|scientist)|deep\s+learning|nlp|computer\s+vision|llm|genai|generative\s+ai|research\s+scientist)\b/i },
  { id: 'data_science', label: 'Data Science', group: 'data', scoringFamily: 'Data/ML', titlePattern: /\b(?:data\s+scien\w*|decision\s+scien\w*|quantitative|quant\b|statistician)\b/i },
  { id: 'data_engineering', label: 'Data Engineering', group: 'data', scoringFamily: 'Data/ML', titlePattern: /\b(?:data\s+engineer|big\s+data|etl|data\s+platform|analytics\s+engineer|data\s+warehouse)\b/i },
  { id: 'data_analyst', label: 'Data & BI Analyst', group: 'data', scoringFamily: 'Data/ML', titlePattern: /\b(?:data\s+analyst|bi\s+(?:analyst|developer|engineer)|business\s+intelligence|analytics\s+(?:analyst|associate|specialist)|reporting\s+analyst|insights\s+analyst|product\s+analyst)\b/i },

  // Software
  { id: 'mobile_android', label: 'Android', group: 'software', scoringFamily: 'Mobile', titlePattern: /\bandroid\b/i },
  { id: 'mobile_ios', label: 'iOS', group: 'software', scoringFamily: 'Mobile', titlePattern: /\b(?:ios|swift)\b/i },
  { id: 'mobile_crossplatform', label: 'Mobile (Cross-platform)', group: 'software', scoringFamily: 'Mobile', titlePattern: /\b(?:react\s+native|flutter|mobile)\b/i },
  { id: 'qa_sdet', label: 'QA & Test Automation', group: 'software', scoringFamily: 'Backend', titlePattern: /\b(?:qa|sdet|quality\s+assurance|test(?:ing)?\s+(?:engineer|automation|analyst)|automation\s+test|software\s+tester)\b/i },
  { id: 'game_dev', label: 'Game Development', group: 'software', scoringFamily: 'General', titlePattern: /\b(?:game|unity|unreal|gameplay)\b/i },
  { id: 'blockchain', label: 'Blockchain & Web3', group: 'software', scoringFamily: 'Backend', titlePattern: /\b(?:blockchain|web3|solidity|smart\s+contract)\b/i },
  { id: 'fullstack', label: 'Full-stack', group: 'software', scoringFamily: 'Full-stack', titlePattern: /\b(?:full[\s-]?stack|mern|mean\s+stack)\b/i },
  { id: 'frontend', label: 'Frontend', group: 'software', scoringFamily: 'Frontend', titlePattern: /\b(?:front[\s-]?end|ui\s+(?:engineer|developer)|web\s+developer|react(?:\.js|js)?\s+developer|angular|javascript\s+developer)\b/i },
  { id: 'backend', label: 'Backend', group: 'software', scoringFamily: 'Backend', titlePattern: /\b(?:back[\s-]?end|server[\s-]?side|api\s+engineer|java\s+developer|python\s+developer|golang|node(?:\.js|js)?\s+developer|\.net\s+developer|php\s+developer|distributed\s+systems)\b/i },
  { id: 'engineering_manager', label: 'Engineering Management', group: 'software', scoringFamily: 'Backend', titlePattern: /\b(?:engineering\s+manager|em\b|head\s+of\s+engineering|director\s+of\s+engineering|vp\s+engineering|tech(?:nical)?\s+lead|team\s+lead\s*-\s*engineering)\b/i },
  { id: 'solutions_engineering', label: 'Solutions & Sales Engineering', group: 'software', scoringFamily: 'General', titlePattern: /\b(?:solutions?\s+(?:engineer|architect|consultant)|sales\s+engineer|pre[\s-]?sales|implementation\s+(?:engineer|consultant)|integration\s+engineer|forward\s+deployed)\b/i },
  { id: 'sde_generalist', label: 'Software Engineer (Generalist)', group: 'software', scoringFamily: 'Backend', titlePattern: /\b(?:software|sde|swe|developer|programmer|(?:staff|principal|senior|lead)\s+engineer|engineer(?:ing)?\s+(?:intern|trainee)|graduate\s+engineer|member\s+of\s+technical\s+staff|mts)\b/i },

  // Product and design
  { id: 'product_manager', label: 'Product Management', group: 'product_design', scoringFamily: 'General', titlePattern: /\b(?:product\s+(?:manager|owner|lead|management)|apm\b|associate\s+product)\b/i },
  { id: 'program_project_manager', label: 'Program & Project Management', group: 'product_design', scoringFamily: 'General', titlePattern: /\b(?:program\s+manager|project\s+manager|scrum\s+master|delivery\s+manager|pmo)\b/i },
  { id: 'design_ux', label: 'Design (UX/UI/Product)', group: 'product_design', scoringFamily: 'Frontend', titlePattern: /\b(?:designer|ux|ui\/ux|user\s+experience|user\s+research|visual\s+design|interaction\s+design|design\s+lead)\b/i },
  { id: 'technical_writer', label: 'Technical Writing & Content', group: 'product_design', scoringFamily: 'General', titlePattern: /\b(?:technical\s+writer|documentation|content\s+(?:writer|strategist|designer))\b/i },

  // Business
  { id: 'business_analyst', label: 'Business & Strategy Analyst', group: 'business', scoringFamily: 'General', titlePattern: /\b(?:business\s+analyst|strategy|business\s+operations|bizops|consultant|associate\s*-\s*business)\b/i },
  { id: 'sales_bd', label: 'Sales & Business Development', group: 'business', scoringFamily: 'General', titlePattern: /\b(?:sales|business\s+development|bdr|sdr|account\s+(?:executive|manager)|partnerships?|inside\s+sales)\b/i },
  { id: 'marketing_growth', label: 'Marketing & Growth', group: 'business', scoringFamily: 'General', titlePattern: /\b(?:marketing|growth|seo|sem|performance\s+marketing|brand|social\s+media|community|copywriter|pr\s+manager)\b/i },
  { id: 'customer_success', label: 'Customer Success & Support', group: 'business', scoringFamily: 'General', titlePattern: /\b(?:customer\s+(?:success|support|experience|service)|support\s+(?:engineer|specialist|associate)|cx\b|onboarding\s+specialist)\b/i },
  { id: 'finance_accounting', label: 'Finance & Accounting', group: 'business', scoringFamily: 'General', titlePattern: /\b(?:finance|financial|accountant|accounting|fp&a|tax|audit|treasury|controller|payroll|credit\s+analyst|risk\s+analyst)\b/i },
  { id: 'hr_recruiting', label: 'HR & Recruiting', group: 'business', scoringFamily: 'General', titlePattern: /\b(?:hr\b|human\s+resources|recruit\w*|talent\s+(?:acquisition|partner)|people\s+(?:partner|operations)|hrbp)\b/i },
  { id: 'operations_supply_chain', label: 'Operations & Supply Chain', group: 'business', scoringFamily: 'General', titlePattern: /\b(?:operations|supply\s+chain|logistics|procurement|warehouse|fulfil\w*|category\s+manager|vendor\s+management)\b/i },
  { id: 'legal_compliance', label: 'Legal & Compliance', group: 'business', scoringFamily: 'General', titlePattern: /\b(?:legal|counsel|compliance|company\s+secretary|regulatory)\b/i },
];

/** First matching family for a job title, or null when the title fits none. */
export function classifyRoleFamily(title: string): RoleFamilyDef | null {
  const t = (title || '').trim();
  if (!t) return null;
  return ROLE_FAMILIES.find((f) => f.titlePattern.test(t)) ?? null;
}
