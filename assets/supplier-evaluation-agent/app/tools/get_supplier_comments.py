"""Tool: get_supplier_comments — retrieve persisted comments for a supplier from the CAP backend."""

import logging
import os

from langchain_core.tools import tool

logger = logging.getLogger(__name__)

_CAP_BASE_URL = os.environ.get("CAP_SERVICE_URL", "").rstrip("/")
_COMMENTS_PATH = "/supplier-evaluation/SupplierComments"


@tool
async def get_supplier_comments(supplier_id: str) -> list:
    """Retrieve all stored comments for a supplier from the CAP backend.

    Use this tool when the user asks to see notes, remarks, or history of
    comments that have been recorded for a specific supplier.

    Args:
        supplier_id: The supplier number whose comments to retrieve, e.g. '1000001'.

    Returns:
        A list of comment objects, each containing ID, SupplierID, Author,
        CommentText, and CreatedAt.
    """
    if not supplier_id or not supplier_id.strip():
        return [{"error": "supplier_id is required"}]

    # ── Production path ──────────────────────────────────────────────────────
    if _CAP_BASE_URL:
        try:
            import httpx

            url = f"{_CAP_BASE_URL}{_COMMENTS_PATH}"
            params = {"$filter": f"SupplierID eq '{supplier_id.strip()}'", "$orderby": "CreatedAt desc"}
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.get(url, params=params)
                resp.raise_for_status()
                data = resp.json()
                # CAP / OData wraps list results under "value"
                return data.get("value", data) if isinstance(data, dict) else data
        except Exception as exc:
            logger.exception("Failed to call CAP SupplierComments entity")
            return [{"error": f"CAP service call failed: {exc}"}]

    # ── Mock / offline path ──────────────────────────────────────────────────
    logger.warning(
        "CAP_SERVICE_URL not set — get_supplier_comments running in mock mode"
    )
    return [
        {
            "ID":          "mock-comment-001",
            "SupplierID":  supplier_id.strip(),
            "Author":      "Demo User",
            "CommentText": "This is a sample comment returned in mock mode.",
            "CreatedAt":   "2025-01-15T10:30:00Z",
            "_mock":       True,
        }
    ]
