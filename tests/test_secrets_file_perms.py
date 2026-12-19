"""Local fallback key file: owner-only from the first byte (issue #24)."""

import json
import os
import stat
import sys

import pytest

from app.services import secrets

posix_only = pytest.mark.skipif(
    sys.platform == "win32", reason="chmod is not owner-only on Windows"
)


@pytest.fixture
def secrets_file(tmp_path, monkeypatch):
    path = tmp_path / "data" / "secrets.json"
    monkeypatch.setattr(secrets, "SECRETS_FILE", path)

    def boom(*_a, **_k):
        raise RuntimeError("no keyring in test")

    monkeypatch.setattr(secrets.keyring, "set_password", boom)
    monkeypatch.setattr(secrets.keyring, "get_password", boom)
    return path


def _mode(path) -> int:
    return stat.S_IMODE(os.stat(path).st_mode)


@posix_only
def test_new_file_is_0600_right_after_first_write(secrets_file):
    secrets.set_secure_key("gemini", "test-key-123")
    assert _mode(secrets_file) == 0o600


@posix_only
def test_existing_0644_file_becomes_0600(secrets_file):
    secrets_file.parent.mkdir(parents=True)
    secrets_file.write_text(json.dumps({"apify": "test-old-456"}))
    secrets_file.chmod(0o644)
    secrets.set_secure_key("gemini", "test-key-123")
    assert _mode(secrets_file) == 0o600


def test_json_round_trips(secrets_file):
    secrets.set_secure_key("gemini", "test-key-123")
    secrets.set_secure_key("apify", "test-token-789")
    assert json.loads(secrets_file.read_text()) == {
        "gemini": "test-key-123",
        "apify": "test-token-789",
    }
    assert secrets._get_local_secret("gemini") == "test-key-123"


def test_failed_write_leaves_old_file_intact(secrets_file, monkeypatch):
    secrets.set_secure_key("gemini", "test-key-123")
    before = secrets_file.read_text()

    def fail_replace(*_a, **_k):
        raise OSError("disk full")

    monkeypatch.setattr(secrets.os, "replace", fail_replace)
    secrets.set_secure_key("apify", "test-token-789")  # error is logged, not raised

    assert secrets_file.read_text() == before
    assert list(secrets_file.parent.glob("*.tmp")) == []
