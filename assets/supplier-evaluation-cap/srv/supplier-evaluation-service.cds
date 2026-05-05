using sap.suppliereval from '../db/schema';

service SupplierEvaluationService @(path:'/supplier-evaluation') {

  @readonly entity SupplierScorecards as projection on suppliereval.SupplierScorecard;
  @readonly entity ScorecardCriteria  as projection on suppliereval.ScorecardCriterion;

  @readonly entity SupplierComments   as projection on suppliereval.SupplierComment;

  action refreshScorecard(supplierID: String, materialID: String) returns SupplierScorecards;

  /**
   * Add a comment for a supplier.
   * @param supplierID  - the supplier to comment on (required)
   * @param author      - name / ID of the person leaving the comment (required)
   * @param commentText - the comment body (required)
   * @returns the newly created SupplierComment record
   */
  action addComment(supplierID: String, author: String, commentText: String) returns SupplierComments;
}