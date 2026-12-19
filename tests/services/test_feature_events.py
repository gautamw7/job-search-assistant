import json

from app.services import feature_events as fe


def test_record_writes_route_template_only(tmp_path):
    path = tmp_path / "events.jsonl"
    fe.record("GET", "/tracker/", 200, 12.34, path=path)
    event = json.loads(path.read_text().strip())
    assert set(event) == {"ts", "method", "route", "status", "ms"}
    assert event["route"] == "/tracker/"
    assert event["status"] == 200


def test_excluded_routes_and_options_are_not_recorded(tmp_path):
    path = tmp_path / "events.jsonl"
    fe.record("GET", "/health", 200, 1, path=path)
    fe.record("GET", "/", 200, 1, path=path)
    fe.record("GET", "/{path:path}", 200, 1, path=path)
    fe.record("OPTIONS", "/tracker/", 200, 1, path=path)
    assert not path.exists()


def test_summarize_counts_only_the_last_days_and_ranks_most_used_first(tmp_path):
    path = tmp_path / "events.jsonl"
    now = 1_000_000.0
    old = now - 8 * 86400
    rows = [
        {"ts": now, "method": "GET", "route": "/tracker/", "status": 200, "ms": 10},
        {"ts": now, "method": "GET", "route": "/tracker/", "status": 500, "ms": 30},
        {"ts": now, "method": "GET", "route": "/resume/", "status": 200, "ms": 5},
        {"ts": old, "method": "GET", "route": "/resume/", "status": 200, "ms": 5},
    ]
    path.write_text("\n".join(json.dumps(r) for r in rows) + "\n")
    out = fe.summarize(days=7, path=path, now=now)
    assert [r["route"] for r in out] == ["/tracker/", "/resume/"]
    assert out[0]["calls"] == 2
    assert out[0]["errors"] == 1
    assert out[0]["median_ms"] == 20.0
    assert out[1]["calls"] == 1  # the 8-day-old event is out of the window


def test_summarize_skips_a_corrupt_line(tmp_path):
    path = tmp_path / "events.jsonl"
    path.write_text(
        'not json\n{"ts": 1e12, "method": "GET", "route": "/x/", "status": 200, "ms": 1}\n'
    )
    assert fe.summarize(days=7, path=path, now=1e12)[0]["route"] == "/x/"


def test_record_failure_does_not_raise(tmp_path):
    blocker = tmp_path / "file"
    blocker.write_text("x")
    # The parent is a file, so the write fails; the request must still succeed.
    fe.record("GET", "/tracker/", 200, 1, path=blocker / "events.jsonl")


def test_consent_is_unanswered_until_the_user_chooses(tmp_path):
    path = tmp_path / "consent.json"
    assert fe.get_consent(path) == {"answered": False, "enabled": False}
    assert fe.set_consent(False, path) == {"answered": True, "enabled": False}
    assert fe.get_consent(path) == {"answered": True, "enabled": False}
    assert fe.set_consent(True, path) == {"answered": True, "enabled": True}


def test_is_enabled_follows_the_saved_answer(monkeypatch, tmp_path):
    monkeypatch.setattr(fe, "CONSENT_FILE", tmp_path / "consent.json")
    assert fe.is_enabled() is False
    fe.set_consent(True)
    assert fe.is_enabled() is True
