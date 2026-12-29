from app.scoring import ScoreInput, level, score


def worked_example() -> ScoreInput:
    # Spec F6: average severity 2.8, 6% of reviewers, 12 after 8, 90% negative.
    return ScoreInput(avg_severity=2.8, affected_customers=6, product_customers=100,
                      last_30=12, prev_30=8, negative_share=0.9)


def test_worked_example_returns_61() -> None:
    total, parts = score(worked_example())
    assert total == 61
    assert [parts[k]["points"] for k in ("severity", "reach", "growth", "sentiment")] == [24, 18, 10, 9]


def test_same_data_same_score() -> None:
    assert score(worked_example()) == score(worked_example())


def test_parts_are_clipped_to_0_1() -> None:
    total, parts = score(ScoreInput(4, 50, 50, 100, 0, 1.0))
    assert total == 100
    total, parts = score(ScoreInput(1, 0, 0, 0, 10, 0.0))
    assert total == 0 and parts["growth"]["value"] == 0


def test_growth_uses_floor_of_five() -> None:
    _, parts = score(ScoreInput(1, 0, 10, 3, 1, 0))
    assert parts["growth"]["value"] == 0.4  # (3 - 1) / max(1, 5)


def test_levels() -> None:
    assert (level(60), level(59), level(35), level(34)) == ("high", "medium", "medium", "low")
