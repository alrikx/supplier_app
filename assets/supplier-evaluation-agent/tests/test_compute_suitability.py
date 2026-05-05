"""Unit tests for compute_suitability tool (pure Python — no MCP calls)."""

import pytest
from tools.compute_suitability import compute_suitability


def test_recommended_all_high():
    result = compute_suitability.invoke(
        {"delivery_score": 82.0, "quality_score": 78.0, "price_score": 65.0}
    )
    # (82*0.4)+(78*0.35)+(65*0.25) = 32.8+27.3+16.25 = 76.35
    assert result["SuitabilityRating"] == "Recommended"
    assert abs(result["OverallScore"] - 76.35) < 0.1


def test_caution_mid_range():
    result = compute_suitability.invoke(
        {"delivery_score": 65.0, "quality_score": 60.0, "price_score": 55.0}
    )
    # (65*0.4)+(60*0.35)+(55*0.25) = 26+21+13.75 = 60.75
    assert result["SuitabilityRating"] == "Caution"
    assert abs(result["OverallScore"] - 60.75) < 0.1


def test_not_recommended_all_low():
    result = compute_suitability.invoke(
        {"delivery_score": 40.0, "quality_score": 35.0, "price_score": 30.0}
    )
    # (40*0.4)+(35*0.35)+(30*0.25) = 16+12.25+7.5 = 35.75
    assert result["SuitabilityRating"] == "Not Recommended"
    assert abs(result["OverallScore"] - 35.75) < 0.1


def test_reason_mentions_all_three_failing_criteria():
    result = compute_suitability.invoke(
        {"delivery_score": 40.0, "quality_score": 35.0, "price_score": 30.0}
    )
    reason = result["SuitabilityReason"]
    assert "Delivery" in reason
    assert "Quality" in reason
    assert "Price" in reason


def test_reason_all_kpis_pass():
    result = compute_suitability.invoke(
        {"delivery_score": 90.0, "quality_score": 85.0, "price_score": 80.0}
    )
    assert result["SuitabilityRating"] == "Recommended"
    assert "All KPIs" in result["SuitabilityReason"]


def test_overall_score_boundary_recommended():
    """Exactly at the recommended boundary (≥75)."""
    result = compute_suitability.invoke(
        {"delivery_score": 75.0, "quality_score": 75.0, "price_score": 75.0}
    )
    assert result["SuitabilityRating"] == "Recommended"
    assert abs(result["OverallScore"] - 75.0) < 0.01
