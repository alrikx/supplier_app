# Product Requirements Document (PRD)

**Title:** Supplier Evaluation App for Material Purchasing  
**Date:** 2026-05-05  
**Owner:** Procurement Product Owner  
**Solution Category:** BTP Extension, AI Agent

---

## Product Purpose & Value Proposition

**Elevator Pitch:**  
Buyers and procurement managers need to quickly determine whether a supplier is a reliable choice before placing a purchase order. Today, that requires navigating multiple S/4HANA transactions. This app consolidates supplier performance data (delivery, quality, price) into a single BTP-hosted dashboard with a built-in AI assistant that interprets the data and answers questions in natural language.

**Business Need:**  
There is no consolidated view of supplier suitability in the current landscape. SAP ERP MM and SAP Ariba are both being phased out. SAP S/4HANA Cloud is the active system and provides dedicated Supplier Evaluation Scorecard and Operational Score APIs, but no out-of-box unified UI surfaces these for point-of-decision use by buyers.

**Expected Value:**  
- Faster supplier selection decisions (fewer manual lookups)
- Reduced risk of awarding orders to underperforming suppliers
- Consistent, data-driven sourcing decisions aligned with procurement policy

**Product Objectives (Prioritized):**

1. Provide buyers with a single-screen view of a supplier's delivery, quality, and price performance for a given material.
2. Surface an AI-generated suitability indication (Recommended / Caution / Not Recommended) with a plain-language explanation.
3. Enable buyers to ask follow-up questions to the AI assistant to explore supplier data without navigating S/4HANA transactions.

---

## User Profiles & Personas

### Primary Persona: Buyer / Purchasing Agent

Maria is a 34-year-old purchasing agent responsible for raising purchase orders for raw materials. She handles 15-20 sourcing decisions per week and must select from an approved supplier list. She is comfortable with SAP transactions but finds it time-consuming to cross-check delivery history, inspection results, and price conditions in separate screens. She needs a fast, trustworthy signal: "Is this supplier reliable enough for this order?"

### Secondary Persona: Procurement Manager

Jens is a 48-year-old procurement manager overseeing a team of buyers. He reviews supplier performance on a periodic basis and approves exceptions when a buyer wants to use a supplier with a low score. He needs a clear, audit-ready view of why a supplier was rated as suitable or unsuitable.

---

## User Goals & Tasks

### For Maria (Buyer):

**Goals:**
- Determine at a glance whether a supplier is suitable for a given material before placing an order.
- Understand the reason behind a supplier's rating without having to search multiple S/4HANA transactions.

**Key Tasks:**
- Search for a supplier or a material-supplier combination in the app.
- View the supplier's scorecard (delivery, quality, price KPIs).
- Read the AI-generated suitability summary.
- Ask follow-up questions to the AI assistant (e.g., "Has delivery reliability improved over the last 3 months?").

### For Jens (Procurement Manager):

**Goals:**
- Monitor supplier performance across the supplier portfolio.
- Review the rationale behind suitability ratings to support approval decisions.

**Key Tasks:**
- Access the supplier dashboard to view overall KPIs.
- Review the AI-generated explanation for a specific supplier.

---

## Goals and Non-Goals

### Goals (In Scope)

- Retrieve and display supplier evaluation scorecards and operational scores from SAP S/4HANA Cloud.
- Display price competitiveness data from purchasing info records.
- Compute and display a consolidated suitability indicator (traffic-light / rating).
- Provide an AI assistant that answers natural language questions about a supplier's performance.

### Non-Goals (Out of Scope)

- Creating or updating supplier evaluation scores in S/4HANA (read-only in MVP).
- Supplier onboarding or qualification workflows.
- Integration with SAP Ariba Supplier Lifecycle and Performance (SLP).
- Risk scoring beyond what is available in S/4HANA evaluation APIs.
- Mobile-native app (responsive web is sufficient for MVP).

---

## Requirements

### Must-Have Requirements

**R1: Supplier / Material Search**

- **Problem to Solve**: Buyers cannot locate a specific supplier or material-supplier pair quickly.
- **User Story**: As a buyer, I need to search for a supplier by name or number and optionally filter by material so that I can pull up the relevant evaluation data.
- **Acceptance Criteria**:
  - Given I am on the app home screen, when I enter a supplier name or number, then a list of matching suppliers is returned.
  - Given I have selected a supplier, when I optionally enter a material number, then the scorecard is filtered to that supplier-material combination.
- **Maps to Objective**: 1
- **Priority Rank**: 1

**R2: Supplier Scorecard Dashboard**

- **Problem to Solve**: Delivery, quality, and price data are spread across multiple S/4HANA transactions and not visible in one place.
- **User Story**: As a buyer, I need a consolidated dashboard showing a supplier's delivery rate, quality score, and price index so that I can assess suitability without switching screens.
- **Acceptance Criteria**:
  - Given a supplier is selected, when the scorecard loads, then on-time delivery rate, quality/defect score, and price comparison to market are displayed.
  - Given data is unavailable for a dimension, when the scorecard renders, then a "No data" indicator is shown rather than an error.
- **Maps to Objective**: 1
- **Priority Rank**: 2

**R3: Suitability Indication**

- **Problem to Solve**: Buyers lack an instant, actionable signal about whether a supplier meets procurement thresholds.
- **User Story**: As a buyer, I need a clear suitability rating (Recommended / Caution / Not Recommended) so that I can make a sourcing decision quickly and with confidence.
- **Acceptance Criteria**:
  - Given a scorecard is loaded, when the rating is computed, then a colour-coded indicator (green / amber / red) and label are shown prominently.
  - Given the rating is Caution or Not Recommended, when the indicator is displayed, then a short explanation of which KPIs triggered the rating is visible.
- **Maps to Objective**: 2
- **Priority Rank**: 3

**R4: AI Assistant for Supplier Queries**

- **Problem to Solve**: Buyers need to ask contextual questions about supplier performance that go beyond the static scorecard.
- **User Story**: As a buyer, I need to ask the AI assistant questions about a supplier's performance in natural language so that I can get tailored insights without navigating S/4HANA.
- **Acceptance Criteria**:
  - Given a supplier is loaded, when I type a question (e.g., "Has on-time delivery improved this quarter?"), then the AI assistant returns a relevant, data-grounded answer.
  - Given insufficient data is available, when the agent cannot answer confidently, then it communicates this clearly rather than generating unsupported claims.
- **Maps to Objective**: 3
- **Priority Rank**: 4

---

## Solution Architecture

**Architecture Overview:**  
A two-component BTP-hosted solution: a CAP-based backend service that proxies S/4HANA OData evaluation APIs, and a plain SAPUI5 (Fiori) frontend that renders the dashboard and embeds the AI assistant chat panel. The AI agent is a pro-code Python agent (A2A protocol) deployed on SAP App Foundation that uses S/4HANA evaluation API tools to retrieve data and reason over supplier performance.

**Key Components:**

- **CAP Backend**: Proxies S/4HANA OData APIs for supplier evaluation scorecards, operational scores, responses, and purchasing info records. Implements threshold-based suitability rating logic.
- **SAPUI5 Frontend (plain UI5, no Fiori Elements)**: Displays the supplier search, scorecard dashboard (KPI cards and trend charts), suitability indicator, and AI assistant chat panel. Built with standard SAPUI5 controls following SAP Fiori design guidelines.
- **Python AI Agent (A2A)**: Tools for querying the S/4HANA evaluation APIs; reasons over performance data to produce natural language explanations and recommendations. Embedded in the SAPUI5 frontend via the A2A protocol.

**Integration Points:**

- **SAP S/4HANA Cloud — Supplier Evaluation Scorecard API** (`API_SUPLR_EVAL_SCORECARD_SRV`): Read supplier evaluation scorecards.
- **SAP S/4HANA Cloud — Supplier Evaluation Operational Score API** (`A_SUPPLIEROPLSCORESAV_CDS`): Read operational delivery and quality scores.
- **SAP S/4HANA Cloud — Supplier Evaluation Response API** (`API_SUPLR_EVAL_RESPONSE_SRV`): Read supplier evaluation responses.
- **SAP S/4HANA Cloud — Purchasing Info Record API** (`API_INFORECORD_PROCESS_SRV`): Read price conditions per supplier/material.

---

### Automation & Agent Behaviour

**Automation Level:** ML-assisted (AI agent reasons over data; human makes final sourcing decision)

**Actions the system performs without human approval:**
- Retrieving and aggregating supplier KPI data from S/4HANA.
- Computing a suitability rating based on configurable thresholds.
- Generating natural language explanations and answering follow-up questions.

**Actions that require human review or approval:**
- All sourcing decisions (the agent advises; the buyer decides).
- Overriding a "Not Recommended" rating (procurement manager approval).

**Model or engine used:** LLM via SAP Generative AI Hub (model selection at deployment time).

**Knowledge & data sources accessed:**
- SAP S/4HANA Cloud: Supplier evaluation scores, operational scores, evaluation responses, purchasing info records.

**Tools or connectors invoked:**
- `get_supplier_scorecard`: Retrieves scorecard data for a supplier/material from S/4HANA (read-only).
- `get_operational_scores`: Retrieves delivery and quality operational scores (read-only).
- `get_purchasing_info_record`: Retrieves price conditions for a supplier/material (read-only).

**Guardrails & fail-safes:**
- Agent is read-only; it cannot create, update, or delete any S/4HANA record.
- If S/4HANA data is unavailable, the agent explicitly states it cannot assess the supplier rather than providing an unsupported answer.
- Suitability thresholds are configurable and documented; the agent always cites which thresholds triggered a rating.

---

### Agent Extensibility & Instrumentation

**Agent Extensibility:**
- The agent supports extension points for additional tools (e.g., supplier risk data, sustainability ratings via EcoVadis) without modifying the core agent.
- Extension instructions can be loaded at runtime to customise reasoning behaviour per deployment.

**Business Step Instrumentation:**
- All key business steps (milestones) are instrumented with structured log statements for observability.
- Log pattern: `[MILESTONE_ID].[achieved|missed]: [description]`

---

## Milestones

### M1: Supplier Selected for Evaluation

- **Description**: The buyer has identified and selected a specific supplier (and optionally a material) in the app.
- **Achieved when**: A valid supplier ID is resolved and passed to the scorecard loading step.
- **Log on achievement**: `M1.achieved: supplier selected for evaluation, supplier_id={supplier_id}`
- **Log on miss**: `M1.missed: supplier selection did not complete, no valid supplier_id resolved`

### M2: Scorecard Rendered

- **Description**: Delivery, quality, and price KPIs have been retrieved from S/4HANA and rendered on the dashboard.
- **Achieved when**: All three KPI dimensions are loaded (or explicitly marked as unavailable) and displayed.
- **Log on achievement**: `M2.achieved: scorecard rendered, supplier_id={supplier_id}, kpis_loaded={delivery,quality,price}`
- **Log on miss**: `M2.missed: scorecard rendering failed or timed out, supplier_id={supplier_id}`

### M3: Suitability Indication Displayed

- **Description**: An overall suitability rating has been computed and is visible to the buyer.
- **Achieved when**: The rating (Recommended / Caution / Not Recommended) and its triggering KPIs are shown.
- **Log on achievement**: `M3.achieved: suitability indication displayed, rating={rating}, supplier_id={supplier_id}`
- **Log on miss**: `M3.missed: suitability rating computation failed, supplier_id={supplier_id}`

### M4: AI Explanation Generated

- **Description**: The AI agent has produced a natural language explanation of the supplier's performance.
- **Achieved when**: The AI assistant panel displays a data-grounded summary without errors.
- **Log on achievement**: `M4.achieved: AI explanation generated, supplier_id={supplier_id}`
- **Log on miss**: `M4.missed: AI explanation generation failed or returned empty, supplier_id={supplier_id}`

### M5: Buyer Decision Supported

- **Description**: The buyer has interacted with the AI assistant (follow-up question answered) or completed their review session.
- **Achieved when**: The buyer submits at least one follow-up question and receives an answer, or closes the session after viewing the scorecard.
- **Log on achievement**: `M5.achieved: buyer decision session completed, supplier_id={supplier_id}, followup_questions={count}`
- **Log on miss**: `M5.missed: buyer exited before completing decision review, supplier_id={supplier_id}`

---

## Risks, Assumptions, and Dependencies

### Risks

- **S/4HANA API connectivity**: The CAP backend requires a configured destination in BTP with appropriate credentials; delays in destination setup will block development.
- **Incomplete evaluation data**: Suppliers without completed evaluations in S/4HANA will produce partial scorecards; the app must degrade gracefully.
- **LLM answer quality on sparse data**: When evaluation history is short, the AI agent may produce low-confidence answers; guardrails must handle this case explicitly.

### Assumptions

- SAP S/4HANA Cloud (Sourcing & Procurement) is the active ERP and supplier evaluation scorecards are populated for at least a representative set of suppliers.
- A BTP subaccount with SAP AI Core access (Generative AI Hub) is available for the AI agent.
- Suitability thresholds (e.g., "on-time delivery > 85% = Recommended") will be provided by the procurement team before development.

### Dependencies

- SAP S/4HANA Cloud OData API access (Supplier Evaluation Scorecard, Operational Score, Info Record).
- SAP BTP subaccount (Cloud Foundry or Kyma runtime).
- SAP AI Core / Generative AI Hub for the AI agent LLM.
- Procurement team input for suitability threshold configuration.
