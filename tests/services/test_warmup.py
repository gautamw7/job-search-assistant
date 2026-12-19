from app.services import warmup


def test_steps_run_in_priority_order(monkeypatch):
    calls: list[str] = []
    steps = tuple((name, (lambda n=name: calls.append(n))) for name in ("a", "b", "c"))
    monkeypatch.setattr(warmup, "STEPS", steps)
    warmup.warm_priority_data()
    assert calls == ["a", "b", "c"]


def test_a_failing_step_does_not_stop_the_rest(monkeypatch):
    calls: list[str] = []

    def boom():
        raise RuntimeError("disk gone")

    steps = (("a", boom), ("b", lambda: calls.append("b")))
    monkeypatch.setattr(warmup, "STEPS", steps)
    warmup.warm_priority_data()  # must not raise
    assert calls == ["b"]


def test_start_warmup_returns_a_daemon_thread(monkeypatch):
    monkeypatch.setattr(warmup, "STEPS", ())
    thread = warmup.start_warmup()
    thread.join(timeout=5)
    assert not thread.is_alive()
    assert thread.daemon is True
