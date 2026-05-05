# Specification: supplier-evaluation-agent

> **Guidelines**: Read [guidelines.md](../guidelines.md) and [guidelines-agent.md](../guidelines-agent.md) before executing ANY tasks below. Follow all constraints described there throughout execution.

## Basic Setup

- [ ] Read `product-requirements-document.md` and `intent.md` for full feature context
- [ ] Bootstrap agent code in `assets/supplier-evaluation-agent/` using skill `sap-agent-bootstrap` (invoke from inside `assets/supplier-evaluation-agent/`, use copy commands — do NOT create files manually)
- [ ] Install dependencies, validate the agent starts and responds at `/.well-known/agent.json`

## API Spec Download

- [ ] Call `ekx_api_discovery` with query "Supplier Evaluation Scorecard operational score purchasing info record S/4HANA" to get fresh pre-signed download URLs
- [ ] Download and save the following OpenAPI JSON files to `specification/supplier-evaluation-agent/api-specs/`:
  - `supplier-evaluation-scorecard.json` — ORD ID: `sap.s4:apiResource:API_SUPLR_EVAL_SCORECARD_SRV:v1`
  - `supplier-evaluation-operational-score.json` — ORD ID: `sap.s4:apiResource:A_SUPPLIEROPLSCORESAV_CDS:v1`
  - `supplier-evaluation-response.json` — ORD ID: `sap.s4:apiResource:API_SUPLR_EVAL_RESPONSE_SRV:v1`
  - `purchasing-info-record.json` — ORD ID: `sap.s4:apiResource:API_INFORECORD_PROCESS_SRV:v1`
- [ ] Do a targeted read of each downloaded spec: scan `paths` keys for relevant endpoints and note the key request/response schemas

## MCP Translation & Server Setup (Path A — OData APIs, no existing MCP server)

- [ ] Invoke the `mcp-translation-file` skill with the downloaded API spec files in `specification/supplier-evaluation-agent/api-specs/` — it will generate MCP translation files into `specification/supplier-evaluation-agent/mcps/`
- [ ] For each translation file generated, create a corresponding MCP server asset:
  - `assets/s4-supplier-eval-mcp-server/` — covers Scorecard, Operational Score, and Response APIs
  - `assets/s4-inforecord-mcp-server/` — covers Purchasing Info Record API
  - Each asset folder must contain: `asset.yaml` and the corresponding translation file
- [ ] Register both MCP server assets in `solution.yaml` under `assets`
- [ ] Add MCP server dependencies to `assets/supplier-evaluation-agent/asset.yaml` under `requires`:
  ```yaml
  requires:
    - name: s4-supplier-eval-mcp-server
      kind: mcp-server
      ordId: <ord-id-from-translation-file>
    - name: s4-inforecord-mcp-server
      kind: mcp-server
      ordId: <ord-id-from-translation-file>
  ```

## Agent Tools

> All S/4HANA API calls MUST go through MCP tools loaded via `get_mcp_tools()` from `mcp_tools.py`. NEVER use `requests`, `httpx`, or any direct HTTP client.

- [ ] Create `app/tools/get_supplier_scorecard.py` — tool that:
  - **Input**: `supplier_id: str`, `material_id: str` (optional)
  - **Behaviour**: calls the MCP tool wrapping `API_SUPLR_EVAL_SCORECARD_SRV` to retrieve the scorecard entity for the given supplier (filtered by material if provided)
  - **Output**: dict with fields: `SupplierID`, `SupplierName`, `OverallScore`, `ScorecardCriteriaCount`, `LastUpdated`
  - **Docstring**: "Retrieve the supplier evaluation scorecard from S/4HANA for a given supplier and optional material. Returns overall score and metadata."

- [ ] Create `app/tools/get_operational_scores.py` — tool that:
  - **Input**: `supplier_id: str`, `material_id: str` (optional), `fiscal_year: str` (optional, defaults to current year)
  - **Behaviour**: calls the MCP tool wrapping `A_SUPPLIEROPLSCORESAV_CDS` to retrieve operational KPI scores
  - **Output**: dict with fields: `SupplierID`, `DeliveryScore`, `QualityScore`, `PriceScore`, `ScoringPeriod`
  - **Docstring**: "Retrieve the operational evaluation scores (delivery, quality, price) from S/4HANA for a supplier. Scores are in the 0–100 range."

- [ ] Create `app/tools/get_evaluation_responses.py` — tool that:
  - **Input**: `supplier_id: str`
  - **Behaviour**: calls the MCP tool wrapping `API_SUPLR_EVAL_RESPONSE_SRV` to list evaluation responses
  - **Output**: list of dicts with fields: `ResponseID`, `CriterionName`, `Score`, `EvaluatorComment`, `ResponseDate`
  - **Docstring**: "Retrieve supplier evaluation responses (questionnaire answers) from S/4HANA. Useful for understanding qualitative assessments and evaluator comments."

- [ ] Create `app/tools/get_purchasing_info_record.py` — tool that:
  - **Input**: `supplier_id: str`, `material_id: str`
  - **Behaviour**: calls the MCP tool wrapping `API_INFORECORD_PROCESS_SRV` to get the purchasing info record (price conditions)
  - **Output**: dict with fields: `SupplierID`, `MaterialID`, `NetPrice`, `PricingUnit`, `Currency`, `ValidFrom`, `ValidTo`
  - **Docstring**: "Retrieve the purchasing info record (price conditions) from S/4HANA for a supplier and material. Returns net price, currency, and validity."

- [ ] Create `app/tools/compute_suitability.py` — **pure Python tool** (no MCP call, no external API):
  - **Input**: `delivery_score: float`, `quality_score: float`, `price_score: float`
  - **Behaviour**: applies weighted formula `(delivery * 0.4) + (quality * 0.35) + (price * 0.25)` and returns rating and reason
  - **Output**: dict with fields: `OverallScore`, `SuitabilityRating` (`Recommended` / `Caution` / `Not Recommended`), `SuitabilityReason` (lists failing criteria below thresholds: delivery < 75, quality < 70, price < 60)
  - **Docstring**: "Compute the overall suitability rating for a supplier given delivery, quality, and price scores (0–100). Returns rating and human-readable explanation."

## Agent System Prompt

- [ ] In `app/agent.py`, update the `@prompt_section` decorated function to return the following system instructions:

  ```
  You are a Supplier Evaluation Assistant for material purchasing decisions.

  Your role is to help buyers and procurement managers determine whether a supplier
  is a good choice for purchasing a specific material.

  You have access to the following tools:
  - get_supplier_scorecard: retrieve the supplier's overall evaluation scorecard from S/4HANA
  - get_operational_scores: retrieve delivery, quality, and price operational KPI scores
  - get_evaluation_responses: retrieve qualitative evaluation responses and comments
  - get_purchasing_info_record: retrieve price conditions (net price) for a supplier/material
  - compute_suitability: compute the overall suitability rating from the three KPI scores

  When answering a question about a supplier:
  1. Always retrieve fresh data from the tools — never invent or estimate scores.
  2. Use get_operational_scores to obtain delivery, quality, and price scores.
  3. Use compute_suitability to derive the overall rating and reason.
  4. Optionally use get_evaluation_responses for qualitative insights.
  5. Optionally use get_purchasing_info_record for price context.
  6. Present the suitability rating prominently, then explain the supporting evidence.
  7. If data is unavailable for a supplier, say so clearly — do not guess.
  8. Do not recommend or reject a supplier without citing the specific scores and thresholds.
  ```

## Business Step Instrumentation (Milestones)

- [ ] Instrument `app/agent.py` or the relevant tool/flow files with the following milestone logging and OpenTelemetry spans:

  - **M1 — Supplier Selected for Evaluation**
    - Wrap in `@tracer.start_as_current_span("M1_supplier_selected")`
    - On achievement: `logger.info("M1.achieved: supplier selected for evaluation, supplier_id=%s", supplier_id)`
    - On miss: `logger.warning("M1.missed: supplier selection did not complete, no valid supplier_id resolved")`

  - **M2 — Scorecard Rendered**
    - Wrap in `@tracer.start_as_current_span("M2_scorecard_rendered")`
    - On achievement: `logger.info("M2.achieved: scorecard rendered, supplier_id=%s, kpis_loaded=delivery,quality,price", supplier_id)`
    - On miss: `logger.warning("M2.missed: scorecard rendering failed or timed out, supplier_id=%s", supplier_id)`

  - **M3 — Suitability Indication Displayed**
    - Wrap in `@tracer.start_as_current_span("M3_suitability_displayed")`
    - On achievement: `logger.info("M3.achieved: suitability indication displayed, rating=%s, supplier_id=%s", rating, supplier_id)`
    - On miss: `logger.warning("M3.missed: suitability rating computation failed, supplier_id=%s", supplier_id)`

  - **M4 — AI Explanation Generated**
    - Wrap in `@tracer.start_as_current_span("M4_explanation_generated")`
    - On achievement: `logger.info("M4.achieved: AI explanation generated, supplier_id=%s", supplier_id)`
    - On miss: `logger.warning("M4.missed: AI explanation generation failed or returned empty, supplier_id=%s", supplier_id)`

  - **M5 — Buyer Decision Supported**
    - Wrap in `@tracer.start_as_current_span("M5_decision_supported")`
    - On achievement: `logger.info("M5.achieved: buyer decision session completed, supplier_id=%s, followup_questions=%d", supplier_id, count)`
    - On miss: `logger.warning("M5.missed: buyer exited before completing decision review, supplier_id=%s", supplier_id)`

- [ ] Verify `auto_instrument()` is called at top of `main.py` before any AI framework imports

## MCP Mock Config

- [ ] Invoke the `mcp-mock-config` skill to generate `mcp-mock.json` from the translation files in `specification/supplier-evaluation-agent/mcps/` — this is required before tests can run

## Testing

- [ ] `conftest.py` sets only `IBD_TESTING=true` — confirm it patches `mcp_tools.get_mcp_tools` and does NOT branch in application code
- [ ] Write unit tests in `assets/supplier-evaluation-agent/tests/` — one test per tool:
  - `test_get_supplier_scorecard.py`: mock MCP tool returns sample scorecard; verify output dict has required fields
  - `test_get_operational_scores.py`: mock returns delivery=82, quality=78, price=65; verify all three score fields present
  - `test_get_evaluation_responses.py`: mock returns list; verify list items have `CriterionName` and `Score`
  - `test_get_purchasing_info_record.py`: mock returns net price record; verify `NetPrice` and `Currency` present
  - `test_compute_suitability.py`: pure Python (no mock needed):
    - (82, 78, 65) → Recommended, overall ≈ 76.25
    - (65, 60, 55) → Caution
    - (40, 35, 30) → Not Recommended, reason mentions all three failing criteria
- [ ] Write one integration test `tests/test_agent_integration.py`:
  - Sends "Is supplier 1000001 a good choice for material MAT-100?" to the agent's `invoke` function
  - Asserts the response contains a suitability rating keyword (`Recommended`, `Caution`, or `Not Recommended`)
  - Uses real LLM (AI Core env vars available); mocks only S/4HANA MCP tools
- [ ] Run `pytest` from `assets/supplier-evaluation-agent/` (no args) — confirm ≥70% coverage
- [ ] Verify `assets/supplier-evaluation-agent/app/agent.py` has exactly 3 decorated functions:
  `grep -c "^@agent_model\|^@agent_config\|^@prompt_section" assets/supplier-evaluation-agent/app/agent.py` → must return 3
- [ ] Run `pytest` again (no args) to produce final `test_report.json`
- [ ] Verify `test_report.json` exists in `assets/supplier-evaluation-agent/`

## Post-Implementation Checks

- [ ] Run instrumentation check: `grep -r "M[0-9]\.achieved" assets/supplier-evaluation-agent/app/` — must return 5 results
- [ ] Run decorator check: `grep -r "sap_cloud_sdk.agent_decorators" assets/supplier-evaluation-agent/app/` — must return results
- [ ] Invoke `sap-aeval-generate-tool-schema` skill from `assets/supplier-evaluation-agent/` to generate `tools.json`
- [ ] Invoke `sap-aeval-generate-testcase` skill with `specification/supplier-evaluation-agent/specification.md` and `tools.json` to generate eval test cases in `aeval/`
