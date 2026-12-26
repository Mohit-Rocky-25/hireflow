// ============================================================
// More names people write for computer science skills, by skill id. Hyphens, joined words, plurals and versions
// are handled for every name by engine/skillName.ts, so only different words belong here.
// Owner decision, 26 Dec 2026: a skill counts when it is named, in any common way of writing it.
// Short names with another everyday meaning (OS, CN, DL) also need a row in src/config/riskyNames.ts.
// ============================================================

export const CS_SKILL_NAMES: Readonly<Record<string, readonly string[]>> = {
  java: ['J2SE', 'Java SE'],
  angular: ['Angular.js'],
  etl: ['Extract Transform Load', 'Extract, Transform, Load', 'Extract, Transform, and Load'],
  cpp: ['C plus plus'],
  csharp: ['Dot Net', 'DotNet'],
  aspnet_core: ['Dot Net Core', 'DotNet Core', 'ASP Dot Net'],
  javascript: ['Java Script', 'Java Scripting', 'Java Scripts', 'Vanilla JavaScript', 'JavaScript ES6'],
  node_js: ['Node JS'],
  mongodb: ['Mongoose'],
  mysql: ['My SQL'],
  sql_server: ['MS SQL', 'MS SQL Server'],
  kubernetes: ['K8'],
  dsa: ['DS & Algo', 'DS and Algo', 'DS & Algorithms', 'Data Structures & Algorithms', 'Data Structures and Algo'],
  rest_apis: ['Django REST Framework', 'DRF', 'REST Services', 'REST Web Services'],
  big_data: ['Bigdata'],
  oracle_db: ['Oracle', 'Oracle8i', 'Oracle9i', 'Oracle10g', 'Oracle11g', 'Oracle12c', 'Oracle19c'],
  linux: ['Kali Linux', 'Red Hat Linux', 'RHEL'],
  contract_testing: ['Contract Tests'],
  performance_testing: ['J Meter'],
  junit: ['J Unit'],
  sass: ['CSS Preprocessors', 'CSS Preprocessor'],
  web_performance: ['Website Performance', 'Frontend Performance', 'Web App Performance', 'Web Application Performance', 'Page Speed', 'Performance Optimization of Web Apps', 'Performance Optimization of Web Applications'],
  browser_e2e_testing: ['End to End Testing', 'End to End Tests', 'E2E Testing', 'E2E Tests'],
  application_security: ['SQL Injection', 'SQL Injections'],
  // One-word names people write as two; the everyday ones are checked by riskyNames.ts.
  playwright: ['Play Wright'],
  firebase: ['Fire Base', 'Fire Store'],
  airflow: ['Air Flow'],
  apache_airflow: ['Air Flow'],
  snowflake: ['Snow Flake'],
  databricks: ['Data Bricks'],
  bootstrap: ['Boot Strap'],
  storybook: ['Story Book'],
  webpack: ['Web Pack'],
  postman: ['Post Man'],
  redshift: ['Red Shift'],
  retrofit: ['Retro Fit'],
  tailwind_css: ['Tail Wind', 'Tail Wind CSS'],
  elasticsearch: ['Elastic Search'],
  security_tools: ['Wire Shark'],
  oop: ['Object Oriented Concepts', 'Object Oriented Programming Concepts', 'OOP Concepts', 'OOPS', 'Object Oriented', 'Object Oriented Analysis', 'Object Oriented Principles'],
  operating_systems: ['OS'],
  dbms_fundamentals: ['RDBMS Concepts', 'DBMS Concepts'],
  tcp_ip: ['CN', 'Computer Network Concepts'],
  machine_learning: ['ML Algorithms'],
  deep_learning: ['DL'],
  llms: ['LLM', 'Gen AI'],
};

/**
 * Short names that are also ordinary words, written with a version number: "Go 1.22" can only be the language.
 * Capitals are required, and "Swift 5-door" is a car.
 */
export const VERSIONED_NAMES: ReadonlyArray<{ id: string; re: RegExp }> = [
  { id: 'go', re: /\bGo\s?(?:lang\s?)?\(?v?1\.\d{1,2}(?:\.\d+)?\b/g },
  { id: 'c', re: /\bC(?:17|18|23)\b(?=\s*[,;/|)]|\s*$)/g },
  { id: 'rust', re: /\bRust\s?\(?(?:v?1\.\d{1,2}\b|stable\b|20(?:18|21|24)\s+edition\b)/g },
  { id: 'swift', re: /\bSwift\s?\(?[4-6](?:\.\d+)?\b(?!\s*-?\s*(?:door|seater))/g },
  { id: 'r', re: /\bR\s?\(?[34]\.\d(?:\.\d+)?\b/g },
];

/**
 * A longer name read as one skill that plainly names another: "AWS Lambda" is serverless and it is AWS.
 * Only names that cannot mean anything else: "React Native" is not React, "Oracle Cloud" is not the Oracle database.
 */
export const NAMES_INSIDE: ReadonlyArray<readonly [RegExp, string]> = [
  [/\baws\b/i, 'aws'],
  [/\bazure\b/i, 'azure'],
  [/\bfirebase\b/i, 'firebase'],
  [/\blinux\b/i, 'linux'],
  [/\b(?:django|drf)\b/i, 'django'],
  [/\bspark\s+sql\b/i, 'sql'],
  [/\breact[\s-]query\b/i, 'react'],
  [/^apex\b/i, 'apex'],
  [/\babap\b/i, 'abap'],
  [/\bsplunk\b/i, 'splunk'],
  [/^asp\.net\b/i, 'aspnet_core'],
  [/^github\b/i, 'github'],
];
