# HireFlow Build Briefs — V3 Migration Changelog

> **Date:** 2026-12-20  
> **Starting briefs:** 164 → **After Phase 2 dedupe & migration:** 161

## Removed / Merged Briefs (3)

| Removed ID | Merged Into | Reason |
|---|---|---|
| `brief-distributed-rate-limiter-redis` | `brief-dist-rate-limiter` | Near-duplicate of brief-dist-rate-limiter (both build a Go + Redis Lua-script distributed rate limiter). Kept brief-dist-rate-limiter because it also covers gRPC, Prometheus metrics, and Redis-unavailable fallback. |
| `brief-k8s-crd-operator` | `brief-kubernetes-operator` | Near-duplicate of brief-kubernetes-operator (both build a Go Kubebuilder CRD operator for a replicated database). Kept brief-kubernetes-operator because it includes failover, backups to MinIO, and rolling updates. |
| `brief-dynamic-feature-gate` | `brief-feature-flag-platform` | Near-duplicate of brief-feature-flag-platform (both build a Go feature-flag service with deterministic hash bucketing and SSE updates). Kept brief-feature-flag-platform because it adds PostgreSQL audit logging and a React admin UI; A/B statistics live in brief-ab-experimentation. |

## Track Re-homings (13)

| Brief ID | New Track |
|---|---|
| `brief-observability-sdk` | `sre-observability` (SRE & Observability) |
| `brief-opentelemetry-observability` | `sre-observability` (SRE & Observability) |
| `brief-otel-apm-collector` | `sre-observability` (SRE & Observability) |
| `brief-high-throughput-logging` | `sre-observability` (SRE & Observability) |
| `brief-canary-deployment` | `sre-observability` (SRE & Observability) |
| `brief-bluegreen-envoy-router` | `sre-observability` (SRE & Observability) |
| `brief-mlops-platform` | `mlops` (MLOps) |
| `brief-gpu-accelerated-inference` | `mlops` (MLOps) |
| `brief-ab-experimentation` | `mlops` (MLOps) |
| `brief-computer-vision-api` | `computer-vision` (Computer Vision) |
| `brief-database-engine` | `database-internals` (Database Internals) |
| `brief-btree-page-storage` | `database-internals` (Database Internals) |
| `brief-kv-store-wal` | `database-internals` (Database Internals) |

## Distribution After Phase 2

| Track | Total | Foundation | Core | Signature |
|---|---:|---:|---:|---:|
| `backend-distributed` | 22 | 1 | 8 | 13 |
| `genai-llm` | 21 | 1 | 12 | 8 |
| `data-engineering` | 15 | 1 | 9 | 5 |
| `cloud-devops` | 15 | 1 | 9 | 5 |
| `cs-fundamentals` | 14 | 8 | 3 | 3 |
| `fintech-payments` | 14 | 1 | 8 | 5 |
| `security-cryptography` | 13 | 1 | 8 | 4 |
| `fullstack-frontend` | 10 | 1 | 6 | 3 |
| `systems-performance` | 8 | 1 | 0 | 7 |
| `mobile-development` | 8 | 1 | 5 | 2 |
| `sre-observability` | 6 | 1 | 2 | 3 |
| `machine-learning` | 6 | 1 | 2 | 3 |
| `mlops` | 3 | 1 | 0 | 2 |
| `database-internals` | 3 | 1 | 0 | 2 |
| `blockchain-web3` | 2 | 1 | 0 | 1 |
| `computer-vision` | 1 | 0 | 1 | 0 |
