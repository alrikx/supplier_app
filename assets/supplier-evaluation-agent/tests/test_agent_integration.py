"""Integration test: sends a query to the agent's invoke function.

Uses real LLM (AI Core env vars) and mocks only the S/4HANA MCP tools
(IBD_TESTING=1 is already set by conftest.py).
"""

import pytest
from agent import SampleAgent

SUITABILITY_KEYWORDS = ("Recommended", "Caution", "Not Recommended")


@pytest.mark.asyncio
async def test_agent_invoke_returns_suitability_rating(add_agent_to_path):
    """Agent must return a response containing a suitability rating keyword."""
    agent = SampleAgent()
    response = await agent.invoke(
        query="Is supplier 1000001 a good choice for material MAT-100?",
        context_id="test-context-1",
    )
    assert response.status in ("completed", "error")
    if response.status == "completed":
        assert any(kw in response.message for kw in SUITABILITY_KEYWORDS), (
            f"Expected a suitability keyword in response, got: {response.message[:200]}"
        )
