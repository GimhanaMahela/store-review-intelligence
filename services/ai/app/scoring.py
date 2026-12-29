"""F6: priority score from 0 to 100. Pure and deterministic: the same data
always gives the same score. Weights are a starting point."""

from __future__ import annotations

from dataclasses import asdict, dataclass

WEIGHTS = {"severity": 40, "reach": 30, "growth": 20, "sentiment": 10}


@dataclass(frozen=True)
class ScoreInput:
    avg_severity: float  # 1..4
    affected_customers: int  # distinct customers in the topic
    product_customers: int  # distinct customers who reviewed the product
    last_30: int  # topic reviews in the last 30 days
    prev_30: int  # topic reviews in the 30 days before that
    negative_share: float  # 0..1


def _clip(x: float) -> float:
    return min(max(x, 0.0), 1.0)


def score(inp: ScoreInput) -> tuple[int, dict]:
    reach_share = inp.affected_customers / inp.product_customers if inp.product_customers else 0.0
    parts01 = {
        "severity": _clip((inp.avg_severity - 1) / 3),
        "reach": _clip(reach_share / 0.10),
        "growth": _clip((inp.last_30 - inp.prev_30) / max(inp.prev_30, 5)),
        "sentiment": _clip(inp.negative_share),
    }
    points = {k: round(WEIGHTS[k] * v, 1) for k, v in parts01.items()}
    total = round(sum(WEIGHTS[k] * v for k, v in parts01.items()))
    detail = {
        k: {"value": round(parts01[k], 3), "points": points[k], "weight": WEIGHTS[k]} for k in WEIGHTS
    }
    detail["inputs"] = asdict(inp)
    return int(total), detail


def level(total: int) -> str:
    return "high" if total >= 60 else "medium" if total >= 35 else "low"
