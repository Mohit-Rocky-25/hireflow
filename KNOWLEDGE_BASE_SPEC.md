# KNOWLEDGE BASE SPECIFICATION — HIREFLOW AI RESUME TAILORING SAAS

## 1. Scope & Taxonomy Foundations
The HireFlow Knowledge Engine models skills, occupations, and credential requirements using international standards:
- **ESCO** (European Skills, Competences, Qualifications and Occupations): Hierarchical skill pillars, transversal skills, and multi-lingual synonyms.
- **O*NET** (Occupational Information Network - US Department of Labor): Standard Occupational Classification (SOC), task lists, tools and technology (T2) matrices.

---

## 2. Canonical Skill Schema
Every skill in the knowledge repository conforms to this schema:

```typescript
export interface CanonicalSkill {
  id: string;                         // Unique slug, e.g., 'typescript'
  displayName: string;                // Primary display name, e.g., 'TypeScript'
  category: SkillCategory;            // 'frontend' | 'backend' | 'devops' | 'database' | 'cloud' | 'security' | 'data_ai' | 'management' | 'methodology' | 'soft_skill'
  domain: string;                     // e.g., 'software_engineering', 'cybersecurity'
  aliases: string[];                  // Synonyms & abbreviations, e.g. ['ts', 'type script']
  relatedSkills: {
    skillId: string;
    relationshipType: 'broader' | 'narrower' | 'sibling' | 'ecosystem' | 'transferable_to';
    transferabilityWeight: number;    // 0.0 to 1.0
    rationale: string;
  }[];
  source: 'ESCO' | 'O*NET' | 'HIREFLOW_VERIFIED';
  version: string;
}
```

---

## 3. Occupational Role Hierarchies
Roles are grouped into job families with established career ladders:
- **Software Engineering**: Junior -> Mid-Level -> Senior -> Staff -> Principal -> Architect.
- **Cybersecurity**: SOC Analyst L1/L2 -> Security Engineer -> Penetration Tester -> Security Architect -> CISO.
- **Data & AI**: Data Analyst -> Data Engineer -> Machine Learning Engineer -> AI Research Scientist.
- **Product & Business**: Business Analyst -> Associate Product Manager -> Product Manager -> Group PM -> VP Product.

Each occupation defines:
- Standard Core Skills (Mandatory for the family).
- Adjacent Secondary Skills.
- Standard Certifications (e.g. AWS Certified Solutions Architect, CISSP, CEH, PMP).

---

## 4. Transferability Matrix
Transferable skills allow matching even when an exact lexical keyword is not used:
- `Docker` <--> `Podman` (Weight: 0.90, Rationale: OCI Container standard runtime parity).
- `React` <--> `Vue.js` (Weight: 0.75, Rationale: Reactive component-based virtual DOM frontend frameworks).
- `PostgreSQL` <--> `MySQL` (Weight: 0.85, Rationale: Standard SQL relational database engines).
- `AWS` <--> `GCP` (Weight: 0.80, Rationale: Core cloud infrastructure: compute, storage, networking, IAM).
- `Jest` <--> `Vitest` (Weight: 0.95, Rationale: Modern JavaScript test runner API compatibility).

---

## 5. Composite Competency Inference Rules (`src/features/ats/knowledge/compositeInferenceRules.json`)
Table-driven, domain-general inference rules evaluated conservatively by `competencyMatcher.ts` only when direct keyword/ontology matching yields `NOT_DEMONSTRATED`:
- **Schema per rule**: `targetCompetencyId`, `targetCanonical`, optional `targetAliases`, `minIndependentAtoms` (>= 2), `allowedAdjacentWindow` (`0` = same statement required unless explicitly widened), `validSections` (`["experience", "projects"]`, never `SKILLS_SECTION` alone), `confidence`, `requireProductionWhenJdDemands`, and `atoms` (`id`, `label`, `competencyIds`, `textPatterns`, optional `excludeInMonitoringOrTestingContext`).
- **Safety guards**: Negated, learning/tutorial/coursework, and evaluation-only (`evaluated`/`considered`) statements are excluded; monitoring/testing bullets mentioning `"rollout"` or `"deploy"` cannot supply `deployment_action`.
- **Domains covered**: Distributed Systems (`distributed_systems`), Asynchronous Processing (`async_processing`), Application Deployment (`application_deployment`), Web Performance Optimization (`web_performance`), Data Pipelines & ETL (`data_pipelines`), and Model Deployment & Serving (`model_deployment`).

---

## 6. Seniority Field Semantics
- **`jobAnalysis.detectedLevel`** (`'entry' | 'mid' | 'senior' | 'lead'`): **JD target level** parsed from the job description using precedence: explicit `Level:` / `Job Level:` line -> role title seniority token -> `detectedYearsRange` heuristic.
- **`seniorityMode.detectedLevel`**: **Candidate level** inferred strictly from the candidate's resume experience, role signals, and scope.
- **`seniorityFit.level`**: **Target evaluation level** surfaced in UI header (`ResumeChecker`), dossier exports (`dossierModel`), and snapshots (`selectedLevel !== 'auto' ? selectedLevel : (jobAnalysis.detectedLevel || seniorityMode.detectedLevel)`).
- **`experience_depth` (Canonical Pillar, replacing legacy `seniorityFit`)**: Compares the candidate's qualifying tenure months (`seniorityMatchResult.demonstratedMonths`) against the JD's required tenure months (`seniorityMatchResult.requiredMonths`); it never compares `jobAnalysis.detectedLevel` against itself, and redistributes its 15% nominal weight proportionally when `requiredMonths === 0`.
- **Hard-negative guards**: Excludes negated, learning, familiarity-only, evaluation-only, coursework, and skills-list-only mentions, as well as learning-exercise projects when the JD requires production experience. Resulting status is `INFERRED` (never `VERIFIED`) with explicit source citations.
