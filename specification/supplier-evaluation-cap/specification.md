# Specification: supplier-evaluation-cap

> **Guidelines**: Read [guidelines.md](../guidelines.md) and [guidelines-cap.md](../guidelines-cap.md) before executing ANY tasks below. Follow all constraints described there throughout execution.

## Basic Setup

- [ ] Read `product-requirements-document.md` and `intent.md` for full feature context
- [ ] Invoke the `cap-development` skill from `assets/supplier-evaluation-cap/` to set up the CAP project structure
- [ ] Install dependencies (`npm install`), validate the project starts (`cds watch`) and responds

## Data Model

- [ ] Define `db/schema.cds` with the following entities:

  ```cds
  namespace sap.suppliereval;

  entity SupplierScorecard {
    key SupplierID         : String(10);
    key MaterialID         : String(40);
        SupplierName       : String(80);
        DeliveryScore      : Decimal(5,2);   // 0-100
        QualityScore       : Decimal(5,2);   // 0-100
        PriceScore         : Decimal(5,2);   // 0-100
        OverallScore       : Decimal(5,2);   // computed, 0-100
        SuitabilityRating  : String(20);     // 'Recommended' | 'Caution' | 'Not Recommended'
        SuitabilityReason  : String(500);
        LastUpdated        : DateTime;
  }

  entity ScorecardCriterion {
    key ID                 : UUID;
        SupplierID         : String(10);
        MaterialID         : String(40);
        CriterionName      : String(80);
        CriterionScore     : Decimal(5,2);
        WeightPercent      : Decimal(5,2);
  }
  ```

- [ ] Define `srv/supplier-evaluation-service.cds` exposing:

  ```cds
  using sap.suppliereval from '../db/schema';

  service SupplierEvaluationService @(path:'/supplier-evaluation') {
    // Read-only scorecards (sourced from S/4HANA mock)
    @readonly entity SupplierScorecards as projection on suppliereval.SupplierScorecard;
    @readonly entity ScorecardCriteria  as projection on suppliereval.ScorecardCriterion;

    // Action to refresh a supplier's scorecard from S/4HANA
    action refreshScorecard(supplierID: String, materialID: String) returns SupplierScorecard;
  }
  ```

- [ ] Run `cds compile srv/` to confirm models compile without errors

## Mock Data

- [ ] Create `db/data/sap.suppliereval-SupplierScorecard.csv` with 5–8 representative mock records covering all three suitability ratings (Recommended, Caution, Not Recommended) — use realistic supplier IDs (e.g. `1000001`) and material IDs (e.g. `MAT-100`)
- [ ] Create `db/data/sap.suppliereval-ScorecardCriterion.csv` with 3 criteria per supplier (Delivery, Quality, Price) linking to the scorecard records
- [ ] Verify mock data loads correctly on `cds watch` (check `/supplier-evaluation/SupplierScorecards`)

## Backend Service Logic

- [ ] Create `srv/supplier-evaluation-handler.js` implementing:
  - **Suitability Rating Computation**: Given delivery, quality, and price scores, compute:
    - `OverallScore = (DeliveryScore * 0.4) + (QualityScore * 0.35) + (PriceScore * 0.25)`
    - `SuitabilityRating`:
      - OverallScore ≥ 75 → `Recommended`
      - OverallScore ≥ 50 → `Caution`
      - OverallScore < 50 → `Not Recommended`
    - `SuitabilityReason`: human-readable string listing which criteria are below threshold (delivery < 75, quality < 70, price < 60) as triggering factors
  - **`refreshScorecard` action handler**: In mock mode, recalculate suitability from existing CSV data. In production, this would call S/4HANA OData APIs (`API_SUPLR_EVAL_SCORECARD_SRV`, `A_SUPPLIEROPLSCORESAV_CDS`, `API_INFORECORD_PROCESS_SRV`) via destinations — leave a clear TODO comment with the ORD IDs for production wiring.
  - **`READ` handler on `SupplierScorecards`**: Ensure `SuitabilityRating` and `SuitabilityReason` are always computed and populated before returning results (do not rely on CSV values alone).

- [ ] Run `cds watch` and `curl http://localhost:4004/supplier-evaluation/SupplierScorecards` to confirm service returns data with suitability fields populated

## Tests

- [ ] Write `test/supplier-evaluation.test.js` covering:
  - Suitability rating computation logic (unit): given scores (80, 85, 90) → `Recommended`; (70, 60, 55) → `Caution`; (40, 45, 30) → `Not Recommended`
  - Suitability reason generation: verify reason mentions the failing KPI name when a score is below threshold
  - `GET /supplier-evaluation/SupplierScorecards` returns records with non-null `SuitabilityRating`
  - `POST /supplier-evaluation/SupplierEvaluationService/refreshScorecard` with valid supplierID/materialID returns a scorecard entity
- [ ] Run tests and confirm all pass

## SAPUI5 Frontend

> Use plain SAPUI5 (no Fiori Elements, no SAP Fiori tools generator). Build UI manually with SAPUI5 controls following SAP Fiori design guidelines.

- [ ] Invoke the `cap-development` skill's frontend scaffolding from `assets/supplier-evaluation-cap/ui/` to create the SAPUI5 app skeleton (`manifest.json`, `Component.js`, `index.html`)

- [ ] Create `ui/webapp/manifest.json` with:
  - `sap.app.id`: `sap.suppliereval.ui`
  - `sap.ui5.rootView`: `sap.suppliereval.ui.view.Main`
  - OData V4 model bound to `/supplier-evaluation/`

- [ ] **View: Supplier Search (`view/Main.view.xml`)**
  - `sap.m.SearchField` for supplier name/ID input (id: `supplierSearch`)
  - `sap.m.Input` for optional material number filter (id: `materialInput`)
  - `sap.m.Button` "Search" triggering `onSearch` in controller
  - `sap.m.List` or `sap.m.Table` listing matching suppliers with columns: Supplier ID, Supplier Name, Overall Score, Suitability Rating (with `sap.m.ObjectStatus` colored by rating: Success=green, Warning=amber, Error=red)
  - Pressing a row navigates to the Scorecard Detail view

- [ ] **View: Scorecard Detail (`view/Detail.view.xml`)**
  - `sap.m.Page` with back navigation
  - Header: Supplier name, ID, material number, last updated date
  - Suitability Indicator panel:
    - Large `sap.m.ObjectStatus` with rating label and colour
    - `sap.m.Text` showing `SuitabilityReason`
  - KPI section using `sap.suite.ui.commons.NumericContent` or `sap.m.GenericTile` (one tile each for Delivery, Quality, Price scores with colour-coded states)
  - Criteria table: `sap.m.Table` listing all `ScorecardCriteria` for the supplier (criterion name, score, weight%)
  - AI Assistant panel (see below)

- [ ] **View: AI Assistant Panel (embedded in Detail view)**
  - `sap.m.Panel` titled "AI Assistant" collapsed by default, expandable
  - `sap.m.TextArea` for user question input (placeholder: "Ask about this supplier…")
  - `sap.m.Button` "Ask" triggering `onAskAgent` in controller
  - `sap.m.VBox` displaying the AI response as formatted text (`sap.m.FormattedText`)
  - Loading indicator (`sap.m.BusyIndicator`) shown while agent call is in progress

- [ ] **Controller: Main (`controller/Main.controller.js`)**
  - `onSearch(oEvent)`: filters `SupplierScorecards` by supplier ID or name using OData `$filter`; handles empty results gracefully with `sap.m.MessageStrip`
  - `onSupplierPress(oEvent)`: navigates to Detail view passing supplier context

- [ ] **Controller: Detail (`controller/Detail.controller.js`)**
  - `onInit()`: binds the selected supplier scorecard from OData model; loads `ScorecardCriteria` filtered by SupplierID + MaterialID
  - `onAskAgent(oEvent)`: calls the AI agent A2A endpoint (relative URL `/agent/`) with the user's question and current supplier context as payload; displays streaming or complete response in the AI response box; shows loading state during call
  - `onNavBack()`: navigates back to Main view

- [ ] **Routing**: configure `sap.ui5.routing` in `manifest.json` with routes for `Main` and `Detail` views using `sap.m.routing.Router`

- [ ] Serve UI via `cds watch` and verify it opens in browser, search returns results, detail view shows scorecard and suitability indicator

## Final Validation

- [ ] Run `cds compile srv/` — must exit with no errors
- [ ] Run `cds watch` and verify:
  - `GET /supplier-evaluation/SupplierScorecards` → returns data with SuitabilityRating populated
  - UI search returns matching suppliers
  - Detail view renders KPI tiles and suitability indicator with correct colours
  - AI assistant panel is present and calls the agent endpoint
- [ ] All tests pass
