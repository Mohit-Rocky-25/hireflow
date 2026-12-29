// Skills the list did not have, with the ways people write them (29 Dec 2026). A bare everyday word
// (routing, documentation, sketch, arm) is left out on purpose; only forms that can mean one thing are names.
import type { TaxonomyCategory, TaxonomySkill } from './types';

const s = (id: string, category: TaxonomyCategory, canonical: string, ...aliases: string[]): TaxonomySkill => ({ id, canonical, category, aliases: [canonical, ...aliases], weight: 3 });

export const GAP_SKILLS: TaxonomySkill[] = [
  // Data
  s('data_cleaning', 'data_ml', 'Data Cleaning', 'Data Cleansing', 'Data Wrangling', 'Data Preprocessing', 'Data Pre-processing', 'Cleaning Data', 'Cleaned Data'),
  // Security
  s('secure_coding', 'security', 'Secure Coding', 'Secure Code', 'Secure Coding Practices', 'Secure Programming'),
  s('web_security', 'security', 'Web Security', 'AppSec Fundamentals', 'Web Vulnerabilities'),
  s('security_code_review', 'security', 'Security Code Review', 'Secure Code Review'),
  s('security_audit', 'security', 'Security Audit', 'Security Audits', 'Security Auditing', 'Security Assessment', 'Security Assessments'),
  s('secure_sdlc', 'security', 'Secure SDLC', 'SSDLC', 'Security Development Lifecycle', 'Secure Development Lifecycle', 'Secure Software Development Lifecycle'),
  s('system_internals', 'security', 'System Internals', 'OS Internals', 'Windows Internals'),
  s('common_vulnerabilities', 'security', 'Common Vulnerabilities', 'Common Web Vulnerabilities', 'Common Security Vulnerabilities'),
  // Networking and support
  s('routing_switching', 'cloud_devops', 'Routing Protocols', 'Network Switching', 'Switching Protocols', 'Inter-VLAN Routing'),
  s('network_troubleshooting', 'cloud_devops', 'Network Troubleshooting', 'Troubleshooting Networks', 'Network Diagnostics'),
  s('technical_troubleshooting', 'business_ops', 'Technical Troubleshooting', 'Troubleshooting Skills', 'Software Troubleshooting'),
  // Databases
  s('database_replication', 'databases', 'Database Replication', 'Data Replication', 'Replication and Failover', 'Master-Slave Replication'),
  s('stored_procedures', 'databases', 'Stored Procedures', 'Stored Procedure'),
  // Enterprise
  s('oracle_erp', 'business_ops', 'Oracle ERP', 'Oracle ERP Cloud', 'Oracle Fusion', 'Oracle E-Business Suite', 'Oracle EBS'),
  s('guidewire', 'business_ops', 'Guidewire', 'Guidewire PolicyCenter', 'Guidewire ClaimCenter', 'Guidewire BillingCenter'),
  // Games and graphics
  s('blender_3d', 'design_ux', 'Blender', 'Blender 3D'),
  s('opengl', 'core_engineering', 'OpenGL', 'OpenGL ES'),
  s('directx', 'core_engineering', 'DirectX', 'Direct3D'),
  s('game_design', 'design_ux', 'Game Design', 'Game Mechanics', 'Level Design'),
  s('shader_programming', 'core_engineering', 'Shader Programming', 'Shaders', 'GLSL', 'HLSL'),
  s('game_physics', 'core_engineering', 'Game Physics', 'Physics Simulation in Games'),
  // Blockchain
  s('blockchain', 'backend', 'Blockchain', 'Block Chain', 'Distributed Ledger', 'Web3'),
  s('ethereum', 'backend', 'Ethereum', 'EVM', 'Ethereum Virtual Machine'),
  s('smart_contracts', 'backend', 'Smart Contracts', 'Smart Contract', 'Smart Contract Development'),
  s('web3js', 'backend', 'Web3.js', 'Web3js'),
  s('ethersjs', 'backend', 'Ethers.js', 'Ethersjs'),
  s('hardhat', 'backend', 'Hardhat'),
  s('truffle_suite', 'backend', 'Truffle Suite', 'Truffle Framework'),
  s('hyperledger', 'backend', 'Hyperledger', 'Hyperledger Fabric'),
  s('defi', 'backend', 'DeFi', 'Decentralized Finance', 'Decentralised Finance'),
  s('nft', 'backend', 'NFTs', 'NFT', 'Non-Fungible Tokens'),
  s('ipfs', 'backend', 'IPFS', 'InterPlanetary File System'),
  // Design
  s('sketch_app', 'design_ux', 'Sketch App', 'Sketch (design tool)'),
  s('interaction_design', 'design_ux', 'Interaction Design', 'IxD', 'Microinteractions'),
  s('user_personas', 'design_ux', 'User Personas', 'User Persona', 'Persona Development'),
  s('journey_mapping', 'design_ux', 'Journey Mapping', 'User Journey Mapping', 'Customer Journey Mapping', 'User Journey Maps', 'Customer Journey Maps', 'Journey Maps'),
  // Automation and practice
  s('zapier', 'business_ops', 'Zapier'),
  s('n8n', 'business_ops', 'n8n'),
  s('workflow_automation', 'business_ops', 'Workflow Automation', 'Automating Workflows', 'Business Process Automation'),
  s('sdlc', 'core_engineering', 'SDLC', 'Software Development Life Cycle', 'Software Development Lifecycle'),
  s('vlsi_design', 'embedded', 'VLSI Design', 'VLSI'),
];
