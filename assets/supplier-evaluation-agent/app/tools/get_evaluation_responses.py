"""Tool: get_evaluation_responses — retrieve qualitative evaluation responses from S/4HANA."""

from langchain_core.tools import tool
from mcp_tools import get_mcp_tools


@tool
async def get_evaluation_responses(supplier_id: str) -> list:
    """Retrieve supplier evaluation responses (questionnaire answers) from S/4HANA.

    Useful for understanding qualitative assessments and evaluator comments.

    Args:
        supplier_id: The S/4HANA supplier number, e.g. '1000001'.
    """
    tools = await get_mcp_tools()
    response_tool = next(
        (t for t in tools if "response" in t.name.lower()),
        None,
    )

    if response_tool is None:
        return [
            {
                "ResponseID": "N/A",
                "CriterionName": "N/A",
                "Score": None,
                "EvaluatorComment": "Evaluation response tool not available — no S/4HANA connection configured",
                "ResponseDate": None,
            }
        ]

    raw = await response_tool.arun({"Supplier": supplier_id})
    if isinstance(raw, str):
        import json as _json
        raw = _json.loads(raw)
    items = raw if isinstance(raw, list) else raw.get("results", raw.get("value", []))

    return [
        {
            "ResponseID": item.get("EvalResponseID", item.get("ID", "")),
            "CriterionName": item.get("CriterionName", item.get("EvalCriterionName", "")),
            "Score": item.get("Score", item.get("CriterionScore")),
            "EvaluatorComment": item.get("Comment", item.get("EvaluatorNote", "")),
            "ResponseDate": item.get("ResponseDate", item.get("EvaluationDate")),
        }
        for item in items
    ]
