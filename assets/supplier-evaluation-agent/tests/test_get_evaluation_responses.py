"""Unit test for get_evaluation_responses tool using mcp-mock.json."""

import pytest
from tools.get_evaluation_responses import get_evaluation_responses


@pytest.mark.asyncio
async def test_get_evaluation_responses_returns_list(add_agent_to_path):
    result = await get_evaluation_responses.arun({"supplier_id": "1000001"})
    assert isinstance(result, list)
    assert len(result) >= 1


@pytest.mark.asyncio
async def test_get_evaluation_responses_items_have_required_fields(add_agent_to_path):
    result = await get_evaluation_responses.arun({"supplier_id": "1000001"})
    for item in result:
        assert "CriterionName" in item
        assert "Score" in item
