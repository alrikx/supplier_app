"""Unit test for get_supplier_scorecard tool using mcp-mock.json."""

import pytest
from tools.get_supplier_scorecard import get_supplier_scorecard


@pytest.mark.asyncio
async def test_get_supplier_scorecard_returns_required_fields(add_agent_to_path):
    result = await get_supplier_scorecard.arun(
        {"supplier_id": "1000001", "material_id": "MAT-100"}
    )
    assert isinstance(result, dict)
    assert "SupplierID" in result
    assert "MaterialID" in result
    assert "SupplierName" in result
    assert "OverallScore" in result
    assert "ScorecardCriteriaCount" in result
    assert "LastUpdated" in result


@pytest.mark.asyncio
async def test_get_supplier_scorecard_supplier_id_in_result(add_agent_to_path):
    result = await get_supplier_scorecard.arun(
        {"supplier_id": "1000001", "material_id": "MAT-100"}
    )
    assert result["SupplierID"] == "1000001"
