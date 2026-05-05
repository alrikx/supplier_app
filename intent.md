# Supplier Evaluation App for Material Purchasing

An application that helps buyers and procurement managers determine whether a supplier is a good choice for material purchasing, based on delivery, quality, and price performance data from SAP S/4HANA.

## Business challenge

Buyers and procurement managers lack a consolidated, easy-to-use application that gives them a clear indication of whether a supplier is a reliable and cost-effective choice when selecting sources for material purchasing. Supplier performance data (on-time delivery, quality scores, price competitiveness) exists in S/4HANA but is not surfaced in an actionable, intuitive way. The result is time-consuming manual lookups, inconsistent decisions, and risk of awarding orders to underperforming suppliers.

## Key Milestones

- **Supplier Selected for Evaluation**: User searches for and selects a supplier or material-supplier combination in the app.
- **Scorecard Rendered**: Delivery, quality, and price KPIs are loaded and displayed from S/4HANA evaluation APIs.
- **Suitability Indication Displayed**: An overall suitability rating (e.g., Recommended / Caution / Not Recommended) is computed and shown to the user.
- **AI Explanation Generated**: The AI assistant provides a natural language explanation of the supplier's strengths and weaknesses based on the scorecard data.
- **Buyer Decision Supported**: The buyer can ask follow-up questions to the AI assistant and finalize their sourcing decision.

## Business Architecture (RBA)

### End-to-End Process

Source to Pay (E2E-216)

### Process Hierarchy

```
Source to Pay (E2E-216)
└── Manage Suppliers and Collaboration (generic) (MBP534)
    └── Manage suppliers and networked collaboration (generic) (BPS332)
        └── Evaluate supplier performance (BA-2925)
        └── Manage supplier information (BA-2924)
```

### Summary

The challenge maps to the "Manage Suppliers and Collaboration" phase of the Source to Pay E2E process, specifically the "Evaluate supplier performance" and "Manage supplier information" business activities, covering direct physical product procurement variants.

## Fit Gap Analysis

| Requirement (business) | Standard asset(s) found | API ORD ID | MCP Server ORD ID | Gap? | Notes / assumptions |
| ---------------------- | ----------------------- | ---------- | ----------------- | ---- | ------------------- |
| Read supplier evaluation scorecards | SAP S/4HANA Cloud Public Ed. — Supplier Performance Management (SC351) | `sap.s4:apiResource:API_SUPLR_EVAL_SCORECARD_SRV:v1` | — | No | Standard S/4HANA OData API; no MCP server available |
| Read operational scores (delivery, quality) | SAP S/4HANA Cloud Public Ed. — Supplier Performance Management (SC351) | `sap.s4:apiResource:A_SUPPLIEROPLSCORESAV_CDS:v1` | — | No | CDS-based read API for operational scores |
| Read supplier evaluation responses | SAP S/4HANA Cloud Public Ed. — Supplier Performance Management | `sap.s4:apiResource:API_SUPLR_EVAL_RESPONSE_SRV:v1` | — | No | Standard S/4HANA OData API |
| Read purchasing info records (price data) | SAP S/4HANA — Purchasing Info Record | `sap.s4:apiResource:API_INFORECORD_PROCESS_SRV:v1` | — | No | Price and conditions per supplier/material |
| AI-driven supplier recommendation with explanation | No standard SAP product | — | — | Yes | Custom AI agent required; S/4HANA provides the data foundation |
| Consolidated evaluation dashboard (delivery, quality, price) | No standard out-of-box BTP UI | — | — | Yes | Custom BTP Extension required to surface and combine the KPIs |
| Suitability rating / traffic-light indicator | No standard SAP product | — | — | Yes | Custom scoring logic needed based on KPI thresholds |

### Key findings

- SAP S/4HANA Cloud (Sourcing & Procurement) is the active ERP in the landscape; dedicated Supplier Evaluation Scorecard and Operational Score APIs are available.
- SAP ERP MM and SAP Ariba are both in phaseOut; the solution should target S/4HANA Cloud APIs exclusively.
- No MCP servers exist for the relevant evaluation APIs — a custom CAP backend will proxy the S/4HANA OData calls.
- The core evaluation data (delivery, quality, price) is standard S/4HANA data; the gap is in presentation and AI-driven interpretation.
- An AI agent is the right vehicle for natural language querying and supplier recommendation reasoning.
- The combined BTP Extension + AI Agent pattern is required to fulfil both the dashboard and AI assistant requirements.

## Recommendations

### Supplier Evaluation App with AI Assistant on SAP BTP

#### Executive Summary

Build a BTP-hosted supplier evaluation app with a React dashboard that visualizes S/4HANA supplier KPIs (delivery, quality, price), combined with a Python AI agent that interprets the data and answers buyer questions in natural language.

#### Recommended Solution

A two-component solution deployed on SAP BTP:

1. **BTP Extension (CAP + SAPUI5)**: A CAP backend retrieves supplier evaluation scorecards, operational scores, and purchasing info records from SAP S/4HANA Cloud via OData APIs. The plain SAPUI5 (Fiori-style, no Fiori Elements) frontend displays a consolidated dashboard with traffic-light indicators and trend charts per supplier/material combination.

2. **AI Agent (Python, A2A)**: A pro-code Python agent with tools to query the S/4HANA evaluation APIs, compute an overall suitability rating, and provide natural language explanations and recommendations. The agent is embedded in the SAPUI5 dashboard as an AI assistant chat panel.

#### Problem Statement

Buyers and procurement managers cannot quickly and confidently determine whether a supplier is a good sourcing choice without manually cross-referencing performance data across multiple S/4HANA transactions. There is no single view combining delivery, quality, and price signals with an actionable recommendation.

#### Affected User Roles

- Buyer / Purchasing agent — selects suppliers for specific purchase orders
- Procurement manager — reviews supplier portfolio and approves sourcing decisions

#### Important factors

##### Consolidation of multiple KPI dimensions
Delivery reliability, quality scores, and price competitiveness must all be visible in one view to support informed decisions without context-switching.

##### Actionable AI explanation
A traffic-light score alone is not sufficient; buyers need to understand *why* a supplier is rated as recommended or not, and be able to ask follow-up questions.

##### S/4HANA as single source of truth
All evaluation data must come from the existing S/4HANA Cloud system; no separate data store is required for the MVP.

#### Potential risks

##### S/4HANA API connectivity from BTP
The CAP backend requires a configured S/4HANA destination in BTP; initial setup and authentication (OAuth / Basic) must be validated early.

##### Scorecard data completeness
If suppliers do not have completed evaluations in S/4HANA, the AI agent will have limited data to reason over; the solution should handle missing-data scenarios gracefully.

#### Recommended solution category

BTP Extension, AI Agent

#### Intent fit
88%
