"""Unit test for get_purchasing_info_record tool using mcp-mock.json."""

import pytest
from tools.get_purchasing_info_record import get_purchasing_info_record


@pytest.mark.asyncio
async def test_get_purchasing_info_record_returns_required_fields(add_agent_to_path):
    result = await get_purchasing_info_record.arun(
        {"supplier_id": "1000001", "material_id": "MAT-100"}
    )
    assert isinstance(result, dict)
    assert "SupplierID" in result
    assert "MaterialID" in result
    assert "NetPrice" in result
    assert "Currency" in result


@pytest.mark.asyncio
async def test_get_purchasing_info_record_supplier_id_preserved(add_agent_to_path):
    result = await get_purchasing_info_record.arun(
        {"supplier_id": "1000001", "material_id": "MAT-100"}
    )
    assert result["SupplierID"] == "1000001"
    assert result["MaterialID"] == "MAT-100"
