"""Tool: get_purchasing_info_record — retrieve price conditions from S/4HANA Purchasing Info Record API."""

from langchain_core.tools import tool
from mcp_tools import get_mcp_tools


@tool
async def get_purchasing_info_record(supplier_id: str, material_id: str) -> dict:
    """Retrieve the purchasing info record (price conditions) from S/4HANA for a supplier and material.

    Returns net price, currency, and validity.

    Args:
        supplier_id: The S/4HANA supplier number, e.g. '1000001'.
        material_id: The material number, e.g. 'MAT-100'.
    """
    tools = await get_mcp_tools()
    inforec_tool = next(
        (t for t in tools if "inforecord" in t.name.lower() or "info_record" in t.name.lower() or "purchas" in t.name.lower()),
        None,
    )

    if inforec_tool is None:
        return {
            "SupplierID": supplier_id,
            "MaterialID": material_id,
            "NetPrice": None,
            "PricingUnit": None,
            "Currency": None,
            "ValidFrom": None,
            "ValidTo": None,
            "note": "Purchasing info record tool not available — no S/4HANA connection configured",
        }

    raw = await inforec_tool.arun({"Supplier": supplier_id, "Material": material_id})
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
        "NetPrice": raw.get("NetPriceAmount", raw.get("NetPrice")),
        "PricingUnit": raw.get("PricingUnit", raw.get("OrderPriceUnit")),
        "Currency": raw.get("DocumentCurrency", raw.get("Currency")),
        "ValidFrom": raw.get("ValidityStartDate", raw.get("ValidFrom")),
        "ValidTo": raw.get("ValidityEndDate", raw.get("ValidTo")),
    }
