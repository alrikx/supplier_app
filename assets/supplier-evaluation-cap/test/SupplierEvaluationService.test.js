'use strict';

const cds = require('@sap/cds');
const test = cds.test(__dirname + '/..');

let srv, SupplierScorecards;

beforeAll(async () => {
  srv = await cds.connect.to('SupplierEvaluationService');
  ({ SupplierScorecards } = srv.entities);
});

// ---------------------------------------------------------------------------
// Unit: computeSuitability logic (via after-READ handler)
// ---------------------------------------------------------------------------
describe('Suitability Rating Computation', () => {

  it('scores (80, 85, 90) → Recommended with overall ≈ 83.75', async () => {
    const id = { SupplierID: 'T001', MaterialID: 'T-MAT-01' };
    await INSERT.into(SupplierScorecards).entries({
      ...id, SupplierName: 'Test Supplier A',
      DeliveryScore: 80, QualityScore: 85, PriceScore: 90,
      LastUpdated: new Date().toISOString()
    });
    const record = await srv.run(SELECT.one.from(SupplierScorecards).where(id));
    expect(record.SuitabilityRating).toBe('Recommended');
    // (80*0.4)+(85*0.35)+(90*0.25) = 32 + 29.75 + 22.5 = 84.25
    expect(record.OverallScore).toBeCloseTo(84.25, 1);
  });

  it('scores (70, 60, 55) → Caution', async () => {
    const id = { SupplierID: 'T002', MaterialID: 'T-MAT-01' };
    await INSERT.into(SupplierScorecards).entries({
      ...id, SupplierName: 'Test Supplier B',
      DeliveryScore: 70, QualityScore: 60, PriceScore: 55,
      LastUpdated: new Date().toISOString()
    });
    const record = await srv.run(SELECT.one.from(SupplierScorecards).where(id));
    expect(record.SuitabilityRating).toBe('Caution');
  });

  it('scores (40, 45, 30) → Not Recommended', async () => {
    const id = { SupplierID: 'T003', MaterialID: 'T-MAT-01' };
    await INSERT.into(SupplierScorecards).entries({
      ...id, SupplierName: 'Test Supplier C',
      DeliveryScore: 40, QualityScore: 45, PriceScore: 30,
      LastUpdated: new Date().toISOString()
    });
    const record = await srv.run(SELECT.one.from(SupplierScorecards).where(id));
    expect(record.SuitabilityRating).toBe('Not Recommended');
  });

  it('SuitabilityReason lists the failing KPI when delivery is below threshold', async () => {
    const id = { SupplierID: 'T004', MaterialID: 'T-MAT-01' };
    await INSERT.into(SupplierScorecards).entries({
      ...id, SupplierName: 'Test Supplier D',
      DeliveryScore: 60, QualityScore: 80, PriceScore: 80,
      LastUpdated: new Date().toISOString()
    });
    const record = await srv.run(SELECT.one.from(SupplierScorecards).where(id));
    expect(record.SuitabilityReason).toMatch(/Delivery/i);
  });
});

// ---------------------------------------------------------------------------
// Integration: GET /supplier-evaluation/SupplierScorecards
// ---------------------------------------------------------------------------
describe('GET SupplierScorecards', () => {

  it('returns records with non-null SuitabilityRating', async () => {
    const records = await srv.run(SELECT.from(SupplierScorecards));
    expect(records.length).toBeGreaterThan(0);
    for (const r of records) {
      expect(r.SuitabilityRating).toBeTruthy();
    }
  });
});

// ---------------------------------------------------------------------------
// Integration: refreshScorecard action
// ---------------------------------------------------------------------------
describe('refreshScorecard action', () => {

  it('returns a scorecard entity for valid supplierID / materialID', async () => {
    const result = await srv.send('refreshScorecard', {
      supplierID: '1000001',
      materialID: 'MAT-100'
    });
    expect(result).toBeDefined();
    expect(result.SuitabilityRating).toBeTruthy();
    expect(result.OverallScore).toBeGreaterThan(0);
  });

  it('rejects with 404 for an unknown supplier', async () => {
    await expect(
      srv.send('refreshScorecard', { supplierID: 'UNKNOWN', materialID: 'MAT-999' })
    ).rejects.toThrow(/No scorecard found|not found/i);
  });
});
