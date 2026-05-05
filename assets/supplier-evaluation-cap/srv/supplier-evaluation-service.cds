using sap.suppliereval from '../db/schema';

service SupplierEvaluationService @(path:'/supplier-evaluation') {

  @readonly entity SupplierScorecards as projection on suppliereval.SupplierScorecard;
  @readonly entity ScorecardCriteria  as projection on suppliereval.ScorecardCriterion;

  action refreshScorecard(supplierID: String, materialID: String) returns SupplierScorecards;
}
