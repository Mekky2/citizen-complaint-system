import app.main as main_module
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import app


def test_health_ok_when_database_reachable(monkeypatch):
    monkeypatch.setattr(main_module, "check_database_connection", lambda: True)
    r = TestClient(app).get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_health_degraded_when_database_unreachable(monkeypatch):
    monkeypatch.setattr(main_module, "check_database_connection", lambda: False)
    r = TestClient(app).get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "degraded"


def test_default_tool_limits_match_architecture():
    s = get_settings()
    assert s.tool_call_limit_per_ticket == 8
    assert s.tool_call_limit_per_tool == 3
