"""Tool: compute_suitability — pure Python suitability rating computation (no external calls)."""

from langchain_core.tools import tool

# Thresholds — aligned with CAP backend THRESHOLDS constant
DELIVERY_THRESHOLD = 75.0
QUALITY_THRESHOLD  = 70.0
PRICE_THRESHOLD    = 60.0
RECOMMENDED_CUTOFF = 75.0
CAUTION_CUTOFF     = 50.0


@tool
def compute_suitability(
    delivery_score: float,
    quality_score: float,
    price_score: float,
) -> dict:
    """Compute the overall suitability rating for a supplier given delivery, quality, and price scores (0–100).

    Returns rating and human-readable explanation.

    Weights: Delivery 40%, Quality 35%, Price 25%.
    Thresholds: delivery < 75, quality < 70, price < 60 trigger failing criteria.
    Overall ≥ 75 → Recommended; ≥ 50 → Caution; < 50 → Not Recommended.

    Args:
        delivery_score: On-time delivery score 0–100.
        quality_score:  Quality / defect score 0–100.
        price_score:    Price competitiveness score 0–100.
    """
    overall = (
        delivery_score * 0.4
        + quality_score * 0.35
        + price_score   * 0.25
    )
    overall = round(overall, 2)

    failing = []
    if delivery_score < DELIVERY_THRESHOLD:
        failing.append(f"Delivery score {delivery_score:.1f} is below threshold {DELIVERY_THRESHOLD:.0f}")
    if quality_score < QUALITY_THRESHOLD:
        failing.append(f"Quality score {quality_score:.1f} is below threshold {QUALITY_THRESHOLD:.0f}")
    if price_score < PRICE_THRESHOLD:
        failing.append(f"Price score {price_score:.1f} is below threshold {PRICE_THRESHOLD:.0f}")

    if overall >= RECOMMENDED_CUTOFF:
        rating = "Recommended"
    elif overall >= CAUTION_CUTOFF:
        rating = "Caution"
    else:
        rating = "Not Recommended"

    if failing:
        reason = "; ".join(failing)
    else:
        reason = "All KPIs exceed thresholds — supplier is performing well across delivery, quality, and price."

    return {
        "OverallScore": overall,
        "SuitabilityRating": rating,
        "SuitabilityReason": reason,
    }
