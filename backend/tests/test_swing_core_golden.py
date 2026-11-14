"""The Python port must give exactly the numbers the TypeScript swing-core gives (packages/swing-core/fixtures/golden.json)."""

import json
from pathlib import Path

import pytest

from app.swing_core.metrics import MeasurementError, compute_metrics
from app.swing_core.sampling import base_times, downswing_times
from app.swing_core.score import calculate_score

GOLDEN = json.loads(
    (Path(__file__).parents[2] / "packages" / "swing-core" / "fixtures" / "golden.json").read_text(encoding="utf-8")
)


@pytest.mark.parametrize("case", GOLDEN["metrics"], ids=lambda c: c["name"])
def test_metrics_and_score_match_typescript(case: dict) -> None:
    expected = case["expected"]
    if "error" in expected:
        with pytest.raises(MeasurementError) as err:
            compute_metrics(case["frames"], case["handedness"])
        assert str(err.value) == expected["error"]
        return
    metrics = compute_metrics(case["frames"], case["handedness"])
    assert metrics == expected["metrics"]
    assert calculate_score(metrics) == expected["score"]


@pytest.mark.parametrize("case", GOLDEN["sampling"], ids=lambda c: f"{c['duration']}s")
def test_sampling_matches_typescript(case: dict) -> None:
    times = base_times(case["duration"])
    assert times == case["baseTimes"]
    top, impact = int(len(times) * 0.4), int(len(times) * 0.6)
    assert downswing_times(times, top, impact) == case["downswingTimes"]
