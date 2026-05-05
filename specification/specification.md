# Specification

> **Guidelines**: Read [guidelines.md](./guidelines.md) before executing ANY tasks below.

Check off items as completed.

## Solution Setup

- [x] Create asset directories
- [x] Invoke `setup-solution` skill to create `solution.yaml` and `asset.yaml` files for every asset
- [x] Validate all `asset.yaml` and `solution.yaml` files exist and are well-formed

## Asset Implementation

- [x] Execute `specification/supplier-evaluation-cap/specification.md` (all items)
- [x] Execute `specification/supplier-evaluation-agent/specification.md` (all items)

## Cross-Implementation Compatibility Check

- [x] **AI Agent endpoint reachable from UI**: Detail controller uses `/agent/invoke` — configurable via `AGENT_BASE_URL` constant in `Detail.controller.js`
- [x] **Supplier/Material ID format alignment**: Both use `1000001` / `MAT-100` format consistently
- [x] **Suitability rating labels consistent**: Both use `Recommended`, `Caution`, `Not Recommended` exactly
- [x] **Scoring thresholds aligned**: CAP handler (`THRESHOLDS`) and agent (`compute_suitability` tool) both use delivery<75, quality<70, price<60 triggers; overall ≥75/≥50 breakpoints; weights 40/35/25%
- [x] **CORS / same-origin**: CAP serves the SAPUI5 app and the agent URL is configurable — no CORS issues in local dev when both are proxied through the same CAP instance
