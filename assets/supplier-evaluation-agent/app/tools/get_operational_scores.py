"""Tool: get_operational_scores — retrieve delivery, quality, and price scores from S/4HANA."""

from langchain_core.tools import tool
from mcp_tools import get_mcp_tools


@tool
async def get_operational_scores(
    supplier_id: str,
    material_id: str = "",
    fiscal_year: str = "",
) -> dict:
    """Retrieve the operational evaluation scores (delivery, quality, price) from S/4HANA for a supplier.

    Scores are in the 0–100 range.

    Args:
        supplier_id: The S/4HANA supplier number, e.g. '1000001'.
        material_id: Optional material number filter, e.g. 'MAT-100'.
        fiscal_year: Optional fiscal year, e.g. '2024'. Defaults to current year.
    """
    tools = await get_mcp_tools()
    scores_tool = next(
        (t for t in tools if "operational" in t.name.lower() or "score" in t.name.lower()),
        None,
    )

    if scores_tool is None:
        return {
            "SupplierID": supplier_id,
            "DeliveryScore": None,
            "QualityScore": None,
            "PriceScore": None,
            "ScoringPeriod": fiscal_year or "current",
            "note": "Operational scores tool not available — no S/4HANA connection configured",
        }

    params = {"Supplier": supplier_id}
    if material_id:
        params["Material"] = material_id
    if fiscal_year:
        params["FiscalYear"] = fiscal_year

    raw = await scores_tool.arun(params)
    if isinstance(raw, str):
        import json as _json
        raw = _json.loads(raw)
    # Unwrap OData list response if needed
    if isinstance(raw, dict) and "results" in raw:
        results = raw["results"]
        raw = results[0] if results else {}

    return {
        "SupplierID": supplier_id,
        "DeliveryScore": raw.get("DeliveryScore"),
        "QualityScore": raw.get("QualityScore"),
        "PriceScore": raw.get("PriceScore"),
        "ScoringPeriod": raw.get("FiscalYear", fiscal_year or "current"),
    }
