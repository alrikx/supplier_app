namespace sap.suppliereval;

entity SupplierScorecard {
  key SupplierID        : String(10);
  key MaterialID        : String(40);
      SupplierName      : String(80);
      DeliveryScore     : Decimal(5,2);   // 0-100
      QualityScore      : Decimal(5,2);   // 0-100
      PriceScore        : Decimal(5,2);   // 0-100
      OverallScore      : Decimal(5,2);   // computed: (Delivery*0.4)+(Quality*0.35)+(Price*0.25)
      SuitabilityRating : String(20);     // 'Recommended' | 'Caution' | 'Not Recommended'
      SuitabilityReason : String(500);
      LastUpdated       : DateTime;
}

entity ScorecardCriterion {
  key ID            : UUID;
      SupplierID    : String(10);
      MaterialID    : String(40);
      CriterionName : String(80);
      CriterionScore: Decimal(5,2);
      WeightPercent : Decimal(5,2);
}

entity SupplierComment {
  key ID          : UUID;
      SupplierID  : String(10);
      Author      : String(80);
      CommentText : String(1000);
      CreatedAt   : DateTime;
}
