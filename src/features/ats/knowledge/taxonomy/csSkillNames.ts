// ============================================================
// More names people write for computer science skills, by skill id. Hyphens, joined words, plurals and versions
// are handled for every name by engine/skillName.ts, so only different words belong here.
// Owner decision, 26 Dec 2026: a skill counts when it is named, in any common way of writing it.
// Short names with another everyday meaning (OS, CN, DL) also need a row in src/config/riskyNames.ts.
// ============================================================

export const CS_SKILL_NAMES: Readonly<Record<string, readonly string[]>> = {
  java: ['J2SE', 'Java SE'],
  cpp: ['C plus plus'],
  csharp: ['Dot Net', 'DotNet'],
  aspnet_core: ['Dot Net Core', 'DotNet Core', 'ASP Dot Net'],
  javascript: ['Java Script', 'Vanilla JavaScript', 'JavaScript ES6'],
  node_js: ['Node JS'],
  mongodb: ['Mongoose', 'Mongo DB'],
  mysql: ['My SQL'],
  sql_server: ['MS SQL', 'MS SQL Server'],
  postgresql: ['Postgre SQL'],
  kubernetes: ['K8'],
  dsa: ['DS & Algo', 'DS and Algo', 'DS & Algorithms', 'Data Structures & Algorithms', 'Data Structures and Algo'],
  oop: ['Object Oriented Concepts', 'Object Oriented Programming Concepts', 'OOP Concepts', 'OOPS'],
  operating_systems: ['OS'],
  dbms_fundamentals: ['RDBMS Concepts', 'Database Concepts'],
  tcp_ip: ['CN', 'Computer Network Concepts'],
  machine_learning: ['ML Algorithms'],
  deep_learning: ['DL'],
  llms: ['LLM', 'Gen AI'],
};
