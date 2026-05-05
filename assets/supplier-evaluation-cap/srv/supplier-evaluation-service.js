'use strict';

const cds = require('@sap/cds');

// Suitability thresholds — aligned with agent compute_suitability tool
const THRESHOLDS = {
  delivery: 75,
  quality: 70,
  price: 60,
  overall: {
    recommended: 75,
    caution: 50,
  },
};

/**
 * Compute suitability rating and reason from three KPI scores.
 * Weights: Delivery 40%, Quality 35%, Price 25%
 * @returns {{ overallScore: number, rating: string, reason: string }}
 */
function computeSuitability(delivery, quality, price) {
  const overallScore =
    (Number(delivery) * 0.4) +
    (Number(quality)  * 0.35) +
    (Number(price)    * 0.25);

  const failing = [];
  if (Number(delivery) < THRESHOLDS.delivery) failing.push('Delivery score below 75');
  if (Number(quality)  < THRESHOLDS.quality)  failing.push('Quality score below 70');
  if (Number(price)    < THRESHOLDS.price)     failing.push('Price score below 60');

  let rating;
  if (overallScore >= THRESHOLDS.overall.recommended) {
    rating = 'Recommended';
  } else if (overallScore >= THRESHOLDS.overall.caution) {
    rating = 'Caution';
  } else {
    rating = 'Not Recommended';
  }

  const reason = failing.length > 0
    ? failing.join('; ')
    : 'All KPIs exceed thresholds';

  return { overallScore: Math.round(overallScore * 100) / 100, rating, reason };
}

// Export for unit testing
module.exports = Object.assign(
  class SupplierEvaluationService extends cds.ApplicationService {

    async init() {
      const { SupplierScorecards, SupplierComments } = this.entities;

      // Recompute suitability on every READ so values are always fresh
      this.after('READ', SupplierScorecards, (records) => {
        const rows = Array.isArray(records) ? records : [records];
        for (const row of rows) {
          if (row.DeliveryScore != null && row.QualityScore != null && row.PriceScore != null) {
            const { overallScore, rating, reason } = computeSuitability(
              row.DeliveryScore, row.QualityScore, row.PriceScore
            );
            row.OverallScore       = overallScore;
            row.SuitabilityRating  = rating;
            row.SuitabilityReason  = reason;
          }
        }
      });

      // refreshScorecard action — recalculates from stored scores (mock mode)
      // TODO (production): replace CSV lookup with S/4HANA OData calls:
      //   Scorecard API  → ORD ID: sap.s4:apiResource:API_SUPLR_EVAL_SCORECARD_SRV:v1
      //   Oper. Scores   → ORD ID: sap.s4:apiResource:A_SUPPLIEROPLSCORESAV_CDS:v1
      //   Info Record    → ORD ID: sap.s4:apiResource:API_INFORECORD_PROCESS_SRV:v1
      this.on('refreshScorecard', async (req) => {
        const { supplierID, materialID } = req.data;

        const record = await SELECT.one.from(SupplierScorecards)
          .where({ SupplierID: supplierID, MaterialID: materialID });

        if (!record) return req.reject(404, `No scorecard found for supplier ${supplierID} / material ${materialID}`);

        const { overallScore, rating, reason } = computeSuitability(
          record.DeliveryScore, record.QualityScore, record.PriceScore
        );
        record.OverallScore      = overallScore;
        record.SuitabilityRating = rating;
        record.SuitabilityReason = reason;

        return record;
      });

      // addComment action — persists a free-text comment for a given supplier
      this.on('addComment', async (req) => {
        const { supplierID, author, commentText } = req.data;

        if (!supplierID || !supplierID.trim())
          return req.reject(400, 'supplierID is required');
        if (!author || !author.trim())
          return req.reject(400, 'author is required');
        if (!commentText || !commentText.trim())
          return req.reject(400, 'commentText is required');

        const { randomUUID } = require('crypto');
        const newComment = {
          ID:          randomUUID(),
          SupplierID:  supplierID.trim(),
          Author:      author.trim(),
          CommentText: commentText.trim(),
          CreatedAt:   new Date().toISOString(),
        };

        await INSERT.into(SupplierComments).entries(newComment);
        return newComment;
      });

      return super.init();
    }
  },
  { computeSuitability, THRESHOLDS }
);
