"""Local feature-usage events, for choosing what to make faster.

One line per API call in LOGS_DIR/feature_events.jsonl:
  {"ts": <epoch seconds>, "method": "GET", "route": "/tracker/", "status": 200, "ms": 12.3}

Privacy: only the route *template* (no ids, no query string, no bodies) and the
status and timing are stored. Nothing leaves this machine.

Report (last 7 days, most-used first):
  uv run python -m app.services.feature_events --days 7
"""

from __future__ import annotations

import argparse
import json
import statistics
import threading
import time
from collections import defaultdict
from pathlib import Path

from app.core.logging import get_logger
from app.core.settings import DATA_DIR, LOGS_DIR

logger = get_logger(__name__)

EVENTS_FILE = LOGS_DIR / "feature_events.jsonl"
CONSENT_FILE = DATA_DIR / "usage_consent.json"
# Not feature use: health pings, the static frontend and the token/CORS preflight.
EXCLUDED_ROUTES = {"/health", "/", "/{path:path}"}
_lock = threading.Lock()


def get_consent(path: Path | None = None) -> dict:
    """{"answered": bool, "enabled": bool}. Nothing is recorded until the user answers yes."""
    path = path or CONSENT_FILE
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return {"answered": True, "enabled": bool(data.get("enabled"))}
    except (OSError, json.JSONDecodeError, AttributeError):
        return {"answered": False, "enabled": False}


def set_consent(enabled: bool, path: Path | None = None) -> dict:
    path = path or CONSENT_FILE
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"enabled": bool(enabled)}), encoding="utf-8")
    return get_consent(path)


def is_enabled() -> bool:
    return get_consent()["enabled"]


def record(
    method: str, route: str, status: int, ms: float, path: Path | None = None
) -> None:
    """Append one event. Never raises: a logging failure must not fail a request."""
    path = path or EVENTS_FILE
    if route in EXCLUDED_ROUTES or method == "OPTIONS":
        return
    line = json.dumps(
        {
            "ts": round(time.time(), 1),
            "method": method,
            "route": route,
            "status": status,
            "ms": round(ms, 1),
        }
    )
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        with _lock, path.open("a", encoding="utf-8") as f:
            f.write(line + "\n")
    except OSError:
        logger.exception("could not write a feature event")


def summarize(
    days: float = 7, path: Path | None = None, now: float | None = None
) -> list[dict]:
    """Per route: calls, error share and median time, over the last `days`, most-used first."""
    path = path or EVENTS_FILE
    cutoff = (time.time() if now is None else now) - days * 86400
    calls: dict[tuple[str, str], list[dict]] = defaultdict(list)
    if not path.exists():
        return []
    with path.open(encoding="utf-8") as f:
        for raw in f:
            try:
                ev = json.loads(raw)
            except json.JSONDecodeError:
                continue
            if ev.get("ts", 0) >= cutoff:
                calls[(ev["method"], ev["route"])].append(ev)
    rows = []
    for (method, route), evs in calls.items():
        errors = sum(1 for e in evs if e["status"] >= 500)
        rows.append(
            {
                "method": method,
                "route": route,
                "calls": len(evs),
                "errors": errors,
                "median_ms": round(statistics.median(e["ms"] for e in evs), 1),
            }
        )
    return sorted(rows, key=lambda r: r["calls"], reverse=True)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Most-used API routes over the last N days."
    )
    parser.add_argument("--days", type=float, default=7)
    args = parser.parse_args()
    rows = summarize(args.days)
    if not rows:
        print(f"No events in the last {args.days:g} days ({EVENTS_FILE}).")
        return
    print(f"{'calls':>6} {'errors':>6} {'median ms':>10}  route")
    for r in rows:
        print(
            f"{r['calls']:>6} {r['errors']:>6} {r['median_ms']:>10}  {r['method']} {r['route']}"
        )


if __name__ == "__main__":
    main()
