"""Deliberate failure to check how CI shows a failed step. Do not merge."""


def test_deliberate_failure_for_ci_summary():
    assert 1 + 1 == 3
