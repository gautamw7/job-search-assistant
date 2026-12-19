"""Warm up the data behind the most-used screens, in priority order.

Runs once in a background thread after the startup migrations, so /health is not
delayed. Each step is read-only and isolated: one failure is logged and the next
step still runs. Keys are not read here: they live in the OS keyring, which can
prompt the user.
"""

import threading
import time

from app.core.logging import get_logger

logger = get_logger(__name__)


def _resume() -> None:
    from app.services.resume import check_resume_markdown, get_resume_markdown

    if check_resume_markdown():
        get_resume_markdown()


def _tracker() -> None:
    from app.services.tracker import list_contacts

    list_contacts()


def _usage_settings() -> None:
    from app.services.usage import get_settings

    get_settings()


def _history_cards() -> None:
    from app.services.enrich.store import load_all_profiles

    load_all_profiles()


# Priority order: resume (onboarding and generator), tracker (follow-ups),
# usage settings (config screen), history (history screen).
STEPS = (
    ("resume", _resume),
    ("tracker", _tracker),
    ("usage_settings", _usage_settings),
    ("history_cards", _history_cards),
)


def warm_priority_data() -> None:
    """Run every warm-up step in order. Logs timing per step; never raises."""
    for name, step in STEPS:
        started = time.perf_counter()
        try:
            step()
            logger.info(
                "warmup %s ok in %.0f ms", name, (time.perf_counter() - started) * 1000
            )
        except Exception:
            logger.exception(
                "warmup %s failed; the screen will load on first use", name
            )


def start_warmup() -> threading.Thread:
    """Start the warm-up in a daemon thread and return it immediately."""
    thread = threading.Thread(target=warm_priority_data, name="warmup", daemon=True)
    thread.start()
    return thread
