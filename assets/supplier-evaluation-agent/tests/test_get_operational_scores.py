"""Unit test for get_operational_scores tool using mcp-mock.json."""

import pytest
from tools.get_operational_scores import get_operational_scores


@pytest.mark.asyncio
async def test_get_operational_scores_returns_all_kpis(add_agent_to_path):
    result = await get_operational_scores.arun(
        {"supplier_id": "1000001", "material_id": "MAT-100"}
    )
    assert isinstance(result, dict)
    assert "SupplierID" in result
    assert "DeliveryScore" in result
    assert "QualityScore" in result
    assert "PriceScore" in result
    assert "ScoringPeriod" in result


@pytest.mark.asyncio
async def test_get_operational_scores_supplier_id_preserved(add_agent_to_path):
    result = await get_operational_scores.arun(
        {"supplier_id": "1000002"}
    )
    assert result["SupplierID"] == "1000002"
