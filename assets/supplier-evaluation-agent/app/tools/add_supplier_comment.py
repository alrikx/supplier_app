"""Tool: add_supplier_comment — persist a free-text comment on a supplier via the CAP backend."""

import logging
import os
import uuid
from datetime import datetime, timezone

from langchain_core.tools import tool

logger = logging.getLogger(__name__)

# The CAP service base URL is injected at runtime via the CAP_SERVICE_URL env var.
# Example: https://supplier-evaluation-cap.cfapps.eu10.hana.ondemand.com
_CAP_BASE_URL = os.environ.get("CAP_SERVICE_URL", "").rstrip("/")
_ADD_COMMENT_PATH = "/supplier-evaluation/addComment"


@tool
async def add_supplier_comment(supplier_id: str, author: str, comment_text: str) -> dict:
    """Add a free-text comment for a supplier and persist it in the CAP backend.

    Use this tool when the user explicitly wants to record a note, remark, or
    observation about a supplier.  The comment is stored permanently and can be
    retrieved later with get_supplier_comments.

    Args:
        supplier_id:   The supplier number to comment on, e.g. '1000001'.
        author:        Name or ID of the person leaving the comment.
        comment_text:  The comment body (max 1000 characters).

    Returns:
        A dict with the created comment's ID, supplierID, author, commentText,
        and createdAt timestamp.
    """
    if not supplier_id or not supplier_id.strip():
        return {"error": "supplier_id is required"}
    if not author or not author.strip():
        return {"error": "author is required"}
    if not comment_text or not comment_text.strip():
        return {"error": "comment_text is required"}

    # ── Production path ──────────────────────────────────────────────────────
    if _CAP_BASE_URL:
        try:
            import httpx

            url = f"{_CAP_BASE_URL}{_ADD_COMMENT_PATH}"
            payload = {
                "supplierID":  supplier_id.strip(),
                "author":      author.strip(),
                "commentText": comment_text.strip(),
            }
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(url, json=payload)
                resp.raise_for_status()
                data = resp.json()
                # CAP wraps the action result under "value" in OData responses
                return data.get("value", data)
        except Exception as exc:
            logger.exception("Failed to call CAP addComment action")
            return {"error": f"CAP service call failed: {exc}"}

    # ── Mock / offline path (CAP_SERVICE_URL not configured) ─────────────────
    logger.warning(
        "CAP_SERVICE_URL not set — add_supplier_comment running in mock mode"
    )
    return {
        "ID":          str(uuid.uuid4()),
        "SupplierID":  supplier_id.strip(),
        "Author":      author.strip(),
        "CommentText": comment_text.strip(),
        "CreatedAt":   datetime.now(timezone.utc).isoformat(),
        "_mock":       True,
    }
