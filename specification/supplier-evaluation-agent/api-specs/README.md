# API Specs — supplier-evaluation-agent

These API specs must be downloaded at implementation time using `ekx_api_discovery` or the URLs below.
The `mcp-translation-file` skill uses these files to generate MCP translation files.

## APIs Required

### 1. Supplier Evaluation Scorecard — Read
- **ORD ID**: `sap.s4:apiResource:API_SUPLR_EVAL_SCORECARD_SRV:v1`
- **Type**: OData V2
- **Key entities**: `SupplierEvaluationScorecard`, `SupplierEvalScorecardCriterion`
- **Key operations**: GET scorecards by supplier, GET criteria scores per scorecard

### 2. Supplier Evaluation Operational Score — Read
- **ORD ID**: `sap.s4:apiResource:A_SUPPLIEROPLSCORESAV_CDS:v1`
- **Type**: OData V4 (CDS-based)
- **Key entities**: `A_SupplierOplScoreSAV`
- **Key operations**: GET operational scores (delivery, quality, price) per supplier/material

### 3. Supplier Evaluation Response — Read
- **ORD ID**: `sap.s4:apiResource:API_SUPLR_EVAL_RESPONSE_SRV:v1`
- **Type**: OData V2
- **Key entities**: `SupplierEvaluationResponse`, `SupplierEvalResponseCriterion`
- **Key operations**: GET evaluation responses per supplier

### 4. Purchasing Info Record
- **ORD ID**: `sap.s4:apiResource:API_INFORECORD_PROCESS_SRV:v1`
- **Type**: OData V2
- **Key entities**: `PurchasingInfoRecord`, `PurchasingInfoRecordValidity`
- **Key operations**: GET info records by supplier and material (net price, conditions)

## Download Instructions

At implementation time, call `ekx_api_discovery` with query "Supplier Evaluation Scorecard operational score purchasing info record" to get fresh pre-signed S3 download URLs, then save the OpenAPI JSON files to this directory as:
- `supplier-evaluation-scorecard.json`
- `supplier-evaluation-operational-score.json`
- `supplier-evaluation-response.json`
- `purchasing-info-record.json`
