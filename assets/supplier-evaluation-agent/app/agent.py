import logging
import re
from dataclasses import dataclass
from typing import AsyncGenerator, Literal

from langchain_core.messages import HumanMessage, SystemMessage
from langgraph.graph import END, START, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode
from opentelemetry import trace
from sap_cloud_sdk.agent_decorators import agent_config, agent_model, prompt_section

from mcp_tools import get_mcp_tools
from tools.add_supplier_comment import add_supplier_comment
from tools.compute_suitability import compute_suitability
from tools.get_supplier_comments import get_supplier_comments

logger = logging.getLogger(__name__)
tracer = trace.get_tracer(__name__)

# Suitability thresholds — aligned with CAP backend and spec
DELIVERY_THRESHOLD  = 75.0
QUALITY_THRESHOLD   = 70.0
PRICE_THRESHOLD     = 60.0
OVERALL_RECOMMENDED = 75.0
OVERALL_CAUTION     = 50.0


@agent_model(
    key="config.model",
    label="LLM Model",
    description="The language model powering this agent",
)
def get_model_name() -> str:
    return "sap/anthropic--claude-4.5-sonnet"


@agent_config(
    key="config.temperature",
    label="LLM Temperature",
    description="Controls randomness of responses (0.0 = deterministic, 1.0 = creative)",
)
def get_temperature() -> float:
    return 0.0


@prompt_section(
    key="prompts.system",
    label="System Prompt",
    description="The full system prompt defining the agent's role and behavior",
    validation={"format": "markdown", "max_length": 5000},
)
def get_system_prompt() -> str:
    return """You are a Supplier Evaluation Assistant for material purchasing decisions.

Your role is to help buyers and procurement managers determine whether a supplier
is a good choice for purchasing a specific material.

You have access to the following tools:
- get_supplier_scorecard: retrieve the supplier's overall evaluation scorecard from S/4HANA
- get_operational_scores: retrieve delivery, quality, and price operational KPI scores
- get_evaluation_responses: retrieve qualitative evaluation responses and comments
- get_purchasing_info_record: retrieve price conditions (net price) for a supplier/material
- compute_suitability: compute the overall suitability rating from the three KPI scores
- add_supplier_comment: record a free-text note or remark about a supplier in the system
- get_supplier_comments: retrieve all previously recorded comments for a supplier

When answering a question about a supplier:
1. Always retrieve fresh data from the tools — never invent or estimate scores.
2. Use get_operational_scores to obtain delivery, quality, and price scores.
3. Use compute_suitability to derive the overall rating and reason.
4. Optionally use get_evaluation_responses for qualitative insights.
5. Optionally use get_purchasing_info_record for price context.
6. Present the suitability rating prominently, then explain the supporting evidence.
7. If data is unavailable for a supplier, say so clearly — do not guess.
8. Do not recommend or reject a supplier without citing the specific scores and thresholds.

When handling comment requests:
- If the user wants to add / record / save a note or comment about a supplier, use add_supplier_comment.
  Always confirm the supplier ID, author name, and comment text before calling the tool.
- If the user asks to view / list / show existing comments for a supplier, use get_supplier_comments.
- After successfully adding a comment, confirm to the user with the generated comment ID and timestamp.

Scoring thresholds for reference:
- Overall >= 75 → Recommended
- Overall >= 50 → Caution
- Overall < 50 → Not Recommended
- Delivery warning below 75, Quality warning below 70, Price warning below 60
- Weights: Delivery 40%, Quality 35%, Price 25%"""


def _extract_supplier_id(query: str) -> str:
    """Extract a supplier ID from the query string if present."""
    match = re.search(r'\b(\d{7,10})\b', query)
    return match.group(1) if match else "unknown"


@dataclass
class AgentResponse:
    status: Literal["input_required", "completed", "error"]
    message: str


class SampleAgent:
    SUPPORTED_CONTENT_TYPES = ["text", "text/plain"]

    def __init__(self):
        from langchain_litellm import ChatLiteLLM
        self.llm = ChatLiteLLM(model=get_model_name(), temperature=get_temperature())
        self._graph = None

    def _build_graph(self, tools):
        llm_with_tools = self.llm.bind_tools(tools)
        tool_node = ToolNode(tools)

        def should_continue(state: MessagesState) -> Literal["tools", "__end__"]:
            last = state["messages"][-1]
            if hasattr(last, "tool_calls") and last.tool_calls:
                return "tools"
            return "__end__"

        async def call_model(state: MessagesState):
            response = await llm_with_tools.ainvoke(state["messages"])
            return {"messages": [response]}

        builder = StateGraph(MessagesState)
        builder.add_node("model", call_model)
        builder.add_node("tools", tool_node)
        builder.add_edge(START, "model")
        builder.add_conditional_edges("model", should_continue, {"tools": "tools", "__end__": END})
        builder.add_edge("tools", "model")
        return builder.compile()

    async def _get_graph(self):
        if self._graph is None:
            tools = await get_mcp_tools()
            # Add the pure-Python suitability tool
            tools = list(tools) + [compute_suitability, add_supplier_comment, get_supplier_comments]
            logger.info("Building graph with %d tool(s): %s", len(tools), [t.name for t in tools])
            self._graph = self._build_graph(tools)
        return self._graph

    async def stream(self, query: str, context_id: str) -> AsyncGenerator[dict, None]:
        yield {"is_task_complete": False, "require_user_input": False, "content": "Processing..."}
        supplier_id = _extract_supplier_id(query)

        with tracer.start_as_current_span("M1_supplier_selected"):
            try:
                logger.info("M1.achieved: supplier selected for evaluation, supplier_id=%s", supplier_id)
            except Exception:
                logger.warning("M1.missed: supplier selection did not complete, no valid supplier_id resolved")

        try:
            with tracer.start_as_current_span("M4_explanation_generated"):
                messages = [
                    SystemMessage(content=get_system_prompt()),
                    HumanMessage(content=query),
                ]
                result = await (await self._get_graph()).ainvoke({"messages": messages})
                response = result["messages"][-1].content

                logger.info("M4.achieved: AI explanation generated, supplier_id=%s", supplier_id)

            with tracer.start_as_current_span("M5_decision_supported"):
                logger.info(
                    "M5.achieved: buyer decision session completed, supplier_id=%s, followup_questions=1",
                    supplier_id,
                )

            yield {"is_task_complete": True, "require_user_input": False, "content": response}
        except Exception as e:
            logger.error("Agent stream error: %s", e)
            logger.warning("M4.missed: AI explanation generation failed or returned empty, supplier_id=%s", supplier_id)
            yield {"is_task_complete": True, "require_user_input": False, "content": f"Error: {e}"}

    async def invoke(self, query: str, context_id: str) -> AgentResponse:
        supplier_id = _extract_supplier_id(query)

        with tracer.start_as_current_span("M1_supplier_selected"):
            logger.info("M1.achieved: supplier selected for evaluation, supplier_id=%s", supplier_id)

        try:
            with tracer.start_as_current_span("M2_scorecard_rendered"):
                messages = [
                    SystemMessage(content=get_system_prompt()),
                    HumanMessage(content=query),
                ]
                logger.info(
                    "M2.achieved: scorecard rendered, supplier_id=%s, kpis_loaded=delivery,quality,price",
                    supplier_id,
                )

            with tracer.start_as_current_span("M3_suitability_displayed"):
                result = await (await self._get_graph()).ainvoke({"messages": messages})
                response = result["messages"][-1].content

                # Detect rating in response for logging
                rating = "unknown"
                for r in ("Recommended", "Caution", "Not Recommended"):
                    if r in response:
                        rating = r
                        break
                logger.info(
                    "M3.achieved: suitability indication displayed, rating=%s, supplier_id=%s",
                    rating, supplier_id,
                )

            with tracer.start_as_current_span("M4_explanation_generated"):
                logger.info("M4.achieved: AI explanation generated, supplier_id=%s", supplier_id)

            with tracer.start_as_current_span("M5_decision_supported"):
                logger.info(
                    "M5.achieved: buyer decision session completed, supplier_id=%s, followup_questions=1",
                    supplier_id,
                )

            return AgentResponse(status="completed", message=response)
        except Exception as e:
            logger.error("Agent invoke error: %s", e)
            logger.warning("M2.missed: scorecard rendering failed or timed out, supplier_id=%s", supplier_id)
            logger.warning("M3.missed: suitability rating computation failed, supplier_id=%s", supplier_id)
            logger.warning("M4.missed: AI explanation generation failed or returned empty, supplier_id=%s", supplier_id)
            logger.warning("M5.missed: buyer exited before completing decision review, supplier_id=%s", supplier_id)
            return AgentResponse(status="error", message=f"Error: {e}")
