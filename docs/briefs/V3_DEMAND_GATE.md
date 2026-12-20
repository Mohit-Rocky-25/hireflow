# HireFlow Build Briefs — Phase 4 Demand Gate Report

> **Data source:** `src/data/market/live-companies/*.json` (`isLiveVerified: true` only)  
> **Snapshot:** **506** live-verified roles across **46** Greenhouse/Lever companies, synced `2026-12-20T05:06:29.525Z`.  
> **Policy:** Tracks expand only where HireFlow's live-verified roles show real demand using **track-differentiating canonical skills** (generic skills like `Python`, `AWS`, and `Docker` excluded from the strict gate check).

---

## Strict Differentiating Demand by Track

| Track | Phase 2 Count | Strict Live Roles (of 506) | Employers (of 46) | Differentiating Skills Checked | Gate Decision | Added in Phase 4 | Final Count |
|---|---:|---:|---:|---|---|---:|---:|
| `machine-learning` | 6 | **210** | 22 | Machine Learning, PyTorch, Scikit-Learn, Deep Learning | PASS | **+6** | **12** |
| `sre-observability` | 6 | **157** | 24 | Prometheus, Grafana, SRE, Distributed Tracing | PASS | **+8** | **14** |
| `data-engineering` | 15 | **123** | 21 | Airflow, Spark, ETL, Data Warehousing, Real-Time Analytics, Data Modeling | PASS | **+6** | **21** |
| `mlops` | 3 | **102** | 22 | MLOps, Feature Engineering | PASS | **+8** | **11** |
| `fullstack-frontend` | 10 | **52** | 13 | React, Next.js, Vue, Angular, Svelte, Tailwind, State Mgmt | PASS | **+6** | **16** |
| `qa-sdet` | 0 | **20** | 10 | E2E Testing, Integration Testing, Contract Testing, Perf/Load Testing | PASS | **+10** | **10** |
| `mobile-development` | 8 | **11** | 8 | Android, Kotlin, React Native, Flutter, iOS, Swift | PASS | **+4** | **12** |
| `cloud-devops` | 15 | **300*** | 28 | AWS, GCP, Azure, K8s, Terraform, Docker, CI/CD, Helm | PASS | **+5** | **20** |
| `database-internals` | 3 | **3** | 3 | Indexing/Tuning, Sharding/Replication, Transactions, SQLite | LOW (`anchored`) | **+3** (CS core) | **6** |
| `computer-vision` | 1 | **3** | 2 | Computer Vision | LOW (`anchored`) | **+3** (CPU-only) | **4** |
| `backend-distributed` | 22 | **298*** | 25 | Go, Java, Distributed Systems, System Design, Kafka, Redis, gRPC | PASS (already full) | 0 | **22** |
| `genai-llm` | 21 | **280*** | 28 | Generative AI, LangChain, LlamaIndex, Vector Search | PASS (already full) | 0 | **21** |
| `security-cryptography` | 13 | **121*** | 17 | OAuth2/JWT, OWASP, TLS, Zero Trust, DevSecOps, Vuln Scanning | PASS (already full) | 0 | **13** |
| `fintech-payments` | 14 | **224*** | 24 | Transactions, Data Modeling, REST, Java, PostgreSQL, OAuth2 | PASS (already full) | 0 | **14** |
| `cs-fundamentals` | 14 | **123*** | 21 | Algorithms, Data Structures, CS Fundamentals, OS, Networks | PASS (already full) | 0 | **14** |
| `systems-performance` | 8 | **73*** | 17 | C, C++, Rust, Linux Kernel, Concurrency, Memory Profiling | PASS (already full) | 0 | **8** |
| `blockchain-web3` | 2 | **0** | 0 | *(none in taxonomy)* | **FAIL** | **0** | **2** (`anchored`) |

*\*Includes broader track core skills; existing tracks already have full Foundation → Core → Signature ladders.*

## Tracks Held Back by the Demand Gate

| Candidate Track | In `skills-taxonomy.json`? | Live Role Text Mentions (of 506) | Decision |
|---|---|---:|---|
| **Data Analytics & BI** (`Power BI`, `Tableau`, `Excel`, `Looker`, `Metabase`) | MISSING | **0 / 0 / 0 / 0 / 0** (`SQL`: 87, `Data Modeling`: 28) | **Held back** until BI/analyst job feeds are added. SQL/modeling briefs were added inside `data-engineering` instead. |
| **Embedded & IoT** (`Embedded C`, `RTOS`, `STM32`, `IoT`, `MQTT`) | MISSING | **0 / 0 / 0 / 0 / 0** (`Firmware`: 1) | **Held back** until ECE/hardware job feeds are added. |
| **Blockchain & Web3 expansion** (`Solidity`, `Blockchain`, `Web3`) | MISSING | **0 / 0 / 0** | **Held back** at existing 2 briefs (badged `anchored`, honest 0-demand count). |

**Total after Phase 4:** **220 briefs** (161 migrated + 59 newly added). We stop at 220 rather than padding 30 low-demand or repetitive briefs just to hit 250.
