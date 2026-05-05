'use strict';

const cds = require('@sap/cds');
// Import helpers exported from the handler for unit tests
const { computeSuitability, THRESHOLDS } = require('../srv/supplier-evaluation-service');

// ============================================================================
// Unit tests — suitability logic (no DB, no server needed)
// ============================================================================
describe('computeSuitability', () => {

  it('returns Recommended when all scores are high', () => {
    const result = computeSuitability(80, 85, 90);
    expect(result.rating).toBe('Recommended');
    expect(result.overallScore).toBeGreaterThanOrEqual(THRESHOLDS.overall.recommended);
  });

  it('returns Caution for mid-range scores', () => {
    const result = computeSuitability(70, 60, 55);
    expect(result.rating).toBe('Caution');
    expect(result.overallScore).toBeGreaterThanOrEqual(THRESHOLDS.overall.caution);
    expect(result.overallScore).toBeLessThan(THRESHOLDS.overall.recommended);
  });

  it('returns Not Recommended for low scores', () => {
    const result = computeSuitability(40, 45, 30);
    expect(result.rating).toBe('Not Recommended');
    expect(result.overallScore).toBeLessThan(THRESHOLDS.overall.caution);
  });

  it('mentions failing delivery KPI in reason when below threshold', () => {
    const result = computeSuitability(50, 80, 80);
    expect(result.reason).toMatch(/[Dd]elivery/);
  });

  it('mentions failing quality KPI in reason when below threshold', () => {
    const result = computeSuitability(80, 60, 80);
    expect(result.reason).toMatch(/[Qq]uality/);
  });

  it('mentions failing price KPI in reason when below threshold', () => {
    const result = computeSuitability(80, 80, 40);
    expect(result.reason).toMatch(/[Pp]rice/);
  });

  it('returns positive reason when all KPIs pass', () => {
    const result = computeSuitability(90, 88, 85);
    expect(result.reason).toMatch(/threshold/i);
  });

  it('computes correct weighted overall score', () => {
    // 80*0.4 + 80*0.35 + 80*0.25 = 80
    const result = computeSuitability(80, 80, 80);
    expect(result.overallScore).toBe(80);
  });
});

// ============================================================================
// Integration tests — service endpoints
// ============================================================================
const test = cds.test(__dirname + '/..');

describe('SupplierEvaluationService', () => {

  it('GET /supplier-evaluation/SupplierScorecards returns records', async () => {
    const { data } = await test.GET('/supplier-evaluation/SupplierScorecards');
    expect(data.value).toBeDefined();
    expect(Array.isArray(data.value)).toBe(true);
    expect(data.value.length).toBeGreaterThan(0);
  });

  it('every scorecard has SuitabilityRating populated', async () => {
    const { data } = await test.GET('/supplier-evaluation/SupplierScorecards');
    for (const sc of data.value) {
      expect(sc.SuitabilityRating).toBeDefined();
      expect(['Recommended', 'Caution', 'Not Recommended']).toContain(sc.SuitabilityRating);
    }
  });

  it('ScorecardCriteria returns rows', async () => {
    const { data } = await test.GET('/supplier-evaluation/ScorecardCriteria');
    expect(data.value.length).toBeGreaterThan(0);
  });

  it('refreshScorecard action returns a scorecard entity', async () => {
    const { data } = await test.POST('/supplier-evaluation/refreshScorecard', {
      supplierID: '1000001',
      materialID: 'MAT-100'
    });
    expect(data).toHaveProperty('SupplierID', '1000001');
    expect(data).toHaveProperty('SuitabilityRating');
  });

  it('refreshScorecard returns 404 for unknown supplier', async () => {
    try {
      await test.POST('/supplier-evaluation/refreshScorecard', {
        supplierID: 'UNKNOWN99',
        materialID: 'MAT-XXX'
      });
      fail('Expected 404');
    } catch (err) {
      expect(err.response?.status || err.status).toBe(404);
    }
  });
});
