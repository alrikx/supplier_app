"""Business step instrumentation — milestone logging and OpenTelemetry spans.

All milestones defined in product-requirements-document.md are implemented here.
Log pattern: [MILESTONE_ID].[achieved|missed]: [description]
"""

import logging
from contextlib import contextmanager
from opentelemetry import trace

logger = logging.getLogger(__name__)
tracer = trace.get_tracer(__name__)


@contextmanager
def m1_supplier_selected(supplier_id: str):
    """M1 — Supplier Selected for Evaluation."""
    with tracer.start_as_current_span("M1_supplier_selected"):
        try:
            yield
            if supplier_id:
                logger.info("M1.achieved: supplier selected for evaluation, supplier_id=%s", supplier_id)
            else:
                logger.warning("M1.missed: supplier selection did not complete, no valid supplier_id resolved")
        except Exception:
            logger.warning("M1.missed: supplier selection did not complete, no valid supplier_id resolved")
            raise


@contextmanager
def m2_scorecard_rendered(supplier_id: str, kpis_available: bool = True):
    """M2 — Scorecard Rendered."""
    with tracer.start_as_current_span("M2_scorecard_rendered"):
        try:
            yield
            if kpis_available:
                logger.info("M2.achieved: scorecard rendered, supplier_id=%s, kpis_loaded=delivery,quality,price", supplier_id)
            else:
                logger.warning("M2.missed: scorecard rendering failed or timed out, supplier_id=%s", supplier_id)
        except Exception:
            logger.warning("M2.missed: scorecard rendering failed or timed out, supplier_id=%s", supplier_id)
            raise


@contextmanager
def m3_suitability_displayed(supplier_id: str, rating: str = None):
    """M3 — Suitability Indication Displayed."""
    with tracer.start_as_current_span("M3_suitability_displayed"):
        try:
            yield
            if rating:
                logger.info("M3.achieved: suitability indication displayed, rating=%s, supplier_id=%s", rating, supplier_id)
            else:
                logger.warning("M3.missed: suitability rating computation failed, supplier_id=%s", supplier_id)
        except Exception:
            logger.warning("M3.missed: suitability rating computation failed, supplier_id=%s", supplier_id)
            raise


@contextmanager
def m4_explanation_generated(supplier_id: str):
    """M4 — AI Explanation Generated."""
    with tracer.start_as_current_span("M4_explanation_generated"):
        try:
            yield
            logger.info("M4.achieved: AI explanation generated, supplier_id=%s", supplier_id)
        except Exception:
            logger.warning("M4.missed: AI explanation generation failed or returned empty, supplier_id=%s", supplier_id)
            raise


@contextmanager
def m5_decision_supported(supplier_id: str, followup_count: int = 0):
    """M5 — Buyer Decision Supported."""
    with tracer.start_as_current_span("M5_decision_supported"):
        try:
            yield
            logger.info("M5.achieved: buyer decision session completed, supplier_id=%s, followup_questions=%d",
                        supplier_id, followup_count)
        except Exception:
            logger.warning("M5.missed: buyer exited before completing decision review, supplier_id=%s", supplier_id)
            raise
