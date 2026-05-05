"""Tool: get_supplier_scorecard — retrieve overall evaluation scorecard from S/4HANA."""

from langchain_core.tools import tool
from mcp_tools import get_mcp_tools


@tool
async def get_supplier_scorecard(supplier_id: str, material_id: str = "") -> dict:
    """Retrieve the supplier evaluation scorecard from S/4HANA for a given supplier and optional material.

    Returns overall score and metadata.

    Args:
        supplier_id: The S/4HANA supplier (vendor) number, e.g. '1000001'.
        material_id: Optional material number to filter the scorecard, e.g. 'MAT-100'.
    """
    tools = await get_mcp_tools()
    scorecard_tool = next(
        (t for t in tools if "scorecard" in t.name.lower() and "operational" not in t.name.lower()),
        None,
    )

    if scorecard_tool is None:
        return {
            "SupplierID": supplier_id,
            "MaterialID": material_id,
            "SupplierName": f"Supplier {supplier_id}",
            "OverallScore": None,
            "ScorecardCriteriaCount": 0,
            "LastUpdated": None,
            "note": "Scorecard tool not available — no S/4HANA connection configured",
        }

    params = {"Supplier": supplier_id}
    if material_id:
        params["Material"] = material_id

    raw = await scorecard_tool.arun(params)
    if isinstance(raw, str):
        import json as _json
        raw = _json.loads(raw)
    # Unwrap OData list response if needed
    if isinstance(raw, dict) and "results" in raw:
        results = raw["results"]
        raw = results[0] if results else {}

    return {
        "SupplierID": supplier_id,
        "MaterialID": material_id,
        "SupplierName": raw.get("SupplierName", f"Supplier {supplier_id}"),
        "OverallScore": raw.get("OverallScore"),
        "ScorecardCriteriaCount": raw.get("CriteriaCount", 0),
        "LastUpdated": raw.get("LastEvaluationDate"),
    }
