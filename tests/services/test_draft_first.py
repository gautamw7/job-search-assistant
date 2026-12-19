"""P5: the draft is saved before the fact check runs, and the check result is written later."""

from unittest.mock import patch

from app.services.generation.service import generate_outreach

URL = "https://www.linkedin.com/in/test"
SERVICE = "app.services.generation.service"


def _resources():
    return {
        "user_resume": "Resume",
        "user_communication_style": "Style",
        "user_communication_style_unused": "",
        "system_prompt": "System",
        "template": "Hello {recipient_enrich_data} {user_notes}",
        "user_preferences": {"tone": "polite"},
        "user_note": "note",
    }


@patch(f"{SERVICE}.update_fact_check")
@patch(f"{SERVICE}.fact_check")
@patch(f"{SERVICE}.generate_with_fallback", return_value="Draft text.")
@patch(f"{SERVICE}.append_generation", return_value=7)
@patch(f"{SERVICE}.shared_background", return_value=[])
@patch(f"{SERVICE}.get_profile", return_value=None)
@patch(f"{SERVICE}.get_enrich_data", return_value="Recipient")
@patch(f"{SERVICE}.build_resources", side_effect=_resources)
def test_draft_is_saved_before_fact_check_starts(
    _res, _enrich, _profile, _bg, mock_append, _gen, mock_check, mock_update
):
    events: list[str] = []
    mock_append.side_effect = lambda *a, **k: (events.append("save"), 7)[1]
    mock_check.side_effect = lambda *a, **k: (
        events.append("check"),
        {"status": "pass", "issues": []},
    )[1]

    generate_outreach(URL)

    assert events == ["save", "check"]
    pending_record = mock_append.call_args.args[1]
    assert pending_record["generated_message"] == "Draft text."
    assert pending_record["fact_check"] == {"status": "pending", "issues": []}


@patch(f"{SERVICE}.update_fact_check")
@patch(f"{SERVICE}.fact_check", return_value={"status": "flagged", "issues": ["x"]})
@patch(f"{SERVICE}.generate_with_fallback", return_value="Draft text.")
@patch(f"{SERVICE}.append_generation", return_value=7)
@patch(f"{SERVICE}.shared_background", return_value=[])
@patch(f"{SERVICE}.get_profile", return_value=None)
@patch(f"{SERVICE}.get_enrich_data", return_value="Recipient")
@patch(f"{SERVICE}.build_resources", side_effect=_resources)
def test_saved_generation_is_updated_with_check_result(
    _res, _enrich, _profile, _bg, _append, _gen, _check, mock_update
):
    generate_outreach(URL)

    mock_update.assert_called_once()
    generation_id, checked = mock_update.call_args.args
    assert generation_id == 7
    assert checked == {"status": "flagged", "issues": ["x"]}


@patch(f"{SERVICE}.update_fact_check")
@patch(f"{SERVICE}.fact_check", side_effect=RuntimeError("LLM down"))
@patch(f"{SERVICE}.generate_with_fallback", return_value="Draft text.")
@patch(f"{SERVICE}.append_generation", return_value=7)
@patch(f"{SERVICE}.shared_background", return_value=[])
@patch(f"{SERVICE}.get_profile", return_value=None)
@patch(f"{SERVICE}.get_enrich_data", return_value="Recipient")
@patch(f"{SERVICE}.build_resources", side_effect=_resources)
def test_fact_check_failure_keeps_the_draft(
    _res, _enrich, _profile, _bg, mock_append, _gen, _check, mock_update
):
    result = generate_outreach(URL)

    assert result["generated_message"] == "Draft text."
    mock_append.assert_called_once()
    assert mock_append.call_args.args[1]["generated_message"] == "Draft text."
    _, checked = mock_update.call_args.args
    assert checked["status"] == "error"


@patch(f"{SERVICE}.update_fact_check")
@patch(f"{SERVICE}.fact_check", return_value={"status": "pass", "issues": []})
@patch(f"{SERVICE}.generate_with_fallback", return_value="Draft text.")
@patch(f"{SERVICE}.append_generation", return_value=7)
@patch(f"{SERVICE}.shared_background", return_value=[])
@patch(f"{SERVICE}.get_profile", return_value=None)
@patch(f"{SERVICE}.get_enrich_data", return_value="Recipient")
@patch(f"{SERVICE}.build_resources", side_effect=_resources)
def test_on_draft_gets_the_pending_draft_before_the_check(
    _res, _enrich, _profile, _bg, _append, _gen, mock_check, _update
):
    seen = []
    mock_check.side_effect = lambda *a, **k: (
        seen.append("check"),
        {"status": "pass", "issues": []},
    )[1]

    generate_outreach(
        URL,
        on_draft=lambda draft: seen.append(
            ("draft", draft["generated_message"], draft["fact_check"]["status"])
        ),
    )

    assert seen == [("draft", "Draft text.", "pending"), "check"]


def test_update_fact_check_changes_only_the_check_result():
    from app.services.generation.store import (
        append_generation,
        get_entry,
        update_fact_check,
    )

    record = {
        "kind": "outreach",
        "generated_message": "Hello.",
        "generated_at": "2026-12-19 10:00:00",
        "fact_check": {"status": "pending", "issues": []},
    }
    generation_id = append_generation(URL, record)
    assert isinstance(generation_id, int)

    update_fact_check(
        generation_id, {"status": "flagged", "issues": [{"claim": "x", "reason": "y"}]}
    )

    saved = get_entry(URL)["generations"][-1]
    assert saved["generated_message"] == "Hello."
    assert saved["fact_check"] == {
        "status": "flagged",
        "issues": [{"claim": "x", "reason": "y"}],
    }


def test_update_fact_check_unknown_id_raises():
    import pytest

    from app.services.generation.store import update_fact_check

    with pytest.raises(LookupError):
        update_fact_check(999999, {"status": "pass", "issues": []})


def test_job_state_shows_the_draft_while_the_check_runs():
    from app.services import jobs

    job = jobs._Job([{"linkedin_url": URL}])
    seen = {}

    def fake_generate(**kwargs):
        kwargs["on_draft"](
            {
                "generated_message": "Draft text.",
                "generated_at": "2026-12-19 10:00:00",
                "fact_check": {"status": "pending", "issues": []},
                "shared_background": [],
            }
        )
        seen["target"] = job.snapshot()["targets"][0]
        return {
            "generated_message": "Draft text.",
            "generated_at": "2026-12-19 10:00:00",
            "fact_check": {"status": "pass", "issues": []},
            "shared_background": [],
        }

    with patch("app.services.jobs.generate_outreach", side_effect=fake_generate):
        jobs._run_target(job, 0, {"linkedin_url": URL})

    assert seen["target"]["generated_message"] == "Draft text."
    assert seen["target"]["fact_check"]["status"] == "pending"
    assert job.snapshot()["targets"][0]["status"] == "success"
