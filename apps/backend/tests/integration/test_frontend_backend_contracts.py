"""Strict frontend/backend contract & Error-as-Truth integration tests against real Postgres."""

from __future__ import annotations

import json
import uuid
from datetime import UTC, datetime

import pytest
import sqlalchemy as sa
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError

from app.ai.providers.base import ProviderResponse
from app.ai.router import KeyUsageMatrix
from app.errors.handlers import register_error_handlers
from app.errors.types import ErrorEnvelope
from app.models.enums import Severity, TicketStatus
from app.models.identity import Role, User, UserRole
from app.models.org import Category, Department, MaintenanceTeam, MaintenanceTeamMember
from app.models.ticket import Ticket
from app.schemas.portal import CreateComplaintOut, DepartmentOptionOut, TrackingResponseOut
from app.schemas.staff import (
    QueueStatsOut,
    StaffMaintenanceTaskOut,
    StaffMaintenanceTeamOut,
    StaffUserProfileOut,
    TicketDetailOut,
    TicketSummaryOut,
)
from app.schemas.system import DetailedHealthOut, HealthOut, SystemInfoOut
from app.security.hashing import hash_password
from app.security.jwt import create_access_token
from app.services.runtime import get_runtime
from tests.conftest import auth_headers, unique, unique_digits


def _ticket_code(prefix: str) -> str:
    raw = f"{prefix}{unique()[:7].upper()}"
    return raw.replace("0", "2").replace("O", "3").replace("1", "4").replace("I", "5").replace("L", "6")


def _create_staff(
    db,
    *,
    role_name: str,
    department_key: str,
    team_id: uuid.UUID | None = None,
) -> tuple[User, str]:
    dept = db.query(Department).filter(Department.name == department_key).one()
    role = db.query(Role).filter(Role.name == role_name).one()
    suffix = unique()
    user = User(
        name=f"Contract Staff {suffix}",
        email=f"contract.{suffix}@civic.local",
        phone=f"010{unique_digits(8)}",
        password_hash=hash_password("ContractPass123!"),
        department_id=dept.id,
        team_id=team_id,
    )
    db.add(user)
    db.flush()
    db.add(UserRole(user_id=user.id, role_id=role.id))
    if team_id is not None:
        db.add(MaintenanceTeamMember(team_id=team_id, user_id=user.id))
    db.commit()
    db.refresh(user)
    return user, create_access_token(user.id, role_name)


def _create_team(db, department_key: str) -> MaintenanceTeam:
    dept = db.query(Department).filter(Department.name == department_key).one()
    team = MaintenanceTeam(department_id=dept.id, name=f"Contract Crew {unique()}")
    db.add(team)
    db.commit()
    db.refresh(team)
    return team


def test_error_as_truth_envelopes_and_dev_traceback_gate(client: TestClient, citizen_token: str) -> None:
    # 1. Validation failure produces ErrorEnvelope with FieldViolation details and no raw PII
    bad_complaint = client.post(
        "/api/v1/complaints",
        json={
            "authority": "water",
            "description": "short",
            "location": {"lat": 30.0444, "lon": 31.2357},
            "citizen": {"name": "N", "national_id": "123"},
            "attachments": [],
        },
    )
    assert bad_complaint.status_code == 422
    val_env = ErrorEnvelope.model_validate(bad_complaint.json())
    assert val_env.error.code == "VAL-422"
    assert val_env.error.fix is not None
    assert val_env.error.debug_traceback is None
    assert len(val_env.error.details["violations"]) >= 2

    # 2. Missing ticket returns neutral TKT-404 ErrorEnvelope
    missing = client.get("/api/v1/tracking/ZZZZZZZZ")
    assert missing.status_code == 404
    not_found_env = ErrorEnvelope.model_validate(missing.json())
    assert not_found_env.error.code == "TKT-001"
    assert not_found_env.error.retryable is False

    # 3. Unauthenticated & unauthorized staff routes return ErrorEnvelope
    unauth = client.get("/api/v1/staff/me")
    assert unauth.status_code in (401, 403)
    ErrorEnvelope.model_validate(unauth.json())

    forbid = client.get("/api/v1/staff/me", headers=auth_headers(citizen_token))
    assert forbid.status_code == 403
    forbid_env = ErrorEnvelope.model_validate(forbid.json())
    assert forbid_env.error.code == "AUTH-002"

    # 4. Dev-only debug_traceback toggle on unexpected SYS-500 errors
    def _build_probe_app(*, is_dev: bool) -> TestClient:
        probe = FastAPI()
        register_error_handlers(probe, is_dev_fn=lambda: is_dev)

        @probe.get("/boom")
        def _boom() -> None:
            raise RuntimeError("synthetic boom")

        return TestClient(probe, raise_server_exceptions=False)

    dev_resp = _build_probe_app(is_dev=True).get("/boom")
    assert dev_resp.status_code == 500
    dev_env = ErrorEnvelope.model_validate(dev_resp.json())
    assert dev_env.error.code == "SYS-500"
    assert dev_env.error.debug_traceback is not None
    assert "RuntimeError: synthetic boom" in dev_env.error.debug_traceback

    prod_resp = _build_probe_app(is_dev=False).get("/boom")
    assert prod_resp.status_code == 500
    prod_env = ErrorEnvelope.model_validate(prod_resp.json())
    assert prod_env.error.code == "SYS-500"
    assert prod_env.error.debug_traceback is None


def test_system_and_health_endpoints_strict_schemas(
    client: TestClient, admin_token: str, citizen_token: str
) -> None:
    root_resp = client.get("/")
    assert root_resp.status_code == 200
    sys_info = SystemInfoOut.model_validate(root_resp.json())
    assert sys_info.status in ("ok", "degraded")

    health_resp = client.get("/health")
    assert health_resp.status_code == 200
    HealthOut.model_validate(health_resp.json())

    details_resp = client.get("/healths/details")
    assert details_resp.status_code == 200
    details = DetailedHealthOut.model_validate(details_resp.json())
    assert details.postgres.status == "ok"
    assert details.knowledge_base.documents >= 0

    assert client.get("/api/v1/admin/llm-usage", headers=auth_headers(citizen_token)).status_code == 403
    usage_resp = client.get("/api/v1/admin/llm-usage", headers=auth_headers(admin_token))
    assert usage_resp.status_code == 200
    KeyUsageMatrix.model_validate(usage_resp.json())


def test_portal_and_all_staff_endpoint_contracts(
    client: TestClient, db, monkeypatch, admin_token: str
) -> None:
    # Stub synchronous LLM consistency check to avoid burning live quota during integration tests
    rt = get_runtime()

    class _ContractStubRouter:
        has_keys = True

        def generate(self, *, response_schema=None, **kwargs):
            props = (response_schema or {}).get("properties", {})
            if "category" in props:
                payload = {
                    "category": "pothole",
                    "severity": "High",
                    "recommendations": [
                        "Place warning cones around the intersection hazard",
                        "Dispatch asphalt patching team for surface repair",
                    ],
                }
            else:
                payload = {"consistent": True, "reason": "ok"}
            return ProviderResponse(
                text=json.dumps(payload),
                provider="gemini",
                model="gemini-3.5-flash-lite",
                tokens_in=15,
                tokens_out=8,
            )

    monkeypatch.setattr(rt.gateway, "router", _ContractStubRouter())

    # 1. GET /api/v1/departments
    dept_resp = client.get("/api/v1/departments")
    assert dept_resp.status_code == 200
    depts = [DepartmentOptionOut.model_validate(item) for item in dept_resp.json()]
    assert {d.key for d in depts} == {"water", "electricity", "roads", "garbage"}

    # 2. POST /api/v1/complaints + GET /api/v1/tracking/{id}
    create_resp = client.post(
        "/api/v1/complaints",
        json={
            "authority": "roads",
            "description": "Deep pothole blocking the main intersection near Nile bridge.",
            "location": {"lat": 30.0444, "lon": 31.2357, "address_text": "Nile Bridge St"},
            "citizen": {"name": "Tarek Hassan", "national_id": "29406150103456"},
            "attachments": [],
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    created = CreateComplaintOut.model_validate(create_resp.json())

    track_resp = client.get(f"/api/v1/tracking/{created.ticket_id}")
    assert track_resp.status_code == 200
    tracked = TrackingResponseOut.model_validate(track_resp.json())
    assert tracked.ticket_id == created.ticket_id
    assert tracked.department == "roads"
    assert tracked.status == "Pending"
    assert tracked.category == "pothole"

    # 3. Prepare scoped staff accounts & a pending Roads ticket
    roads_team = _create_team(db, "roads")
    _, roads_rev_token = _create_staff(db, role_name="supervisor", department_key="roads")
    _, roads_crew_token = _create_staff(
        db, role_name="technician", department_key="roads", team_id=roads_team.id
    )
    _, water_rev_token = _create_staff(db, role_name="supervisor", department_key="water")

    roads_dept = db.query(Department).filter(Department.name == "roads").one()
    pothole_cat = db.query(Category).filter(Category.name == "pothole").one()
    citizen = (
        db.query(User).filter(User.national_id == "29406150103456").first()
        or User(
            name="Tarek Hassan",
            national_id="29406150103456",
            password_hash="anonymous-citizen-submission",
        )
    )
    db.add(citizen)
    db.flush()

    roads_code = _ticket_code("R")
    ticket = Ticket(
        citizen_id=citizen.id,
        department_id=roads_dept.id,
        category_id=pothole_cat.id,
        severity=Severity.high,
        status=TicketStatus.awaiting_approval,
        ticket_code=roads_code,
        needs_manual_review=True,
        description="Deep pothole blocking intersection",
        lat=30.0444,
        lng=31.2357,
        address="Nile Bridge St",
        recommendations=["Seal asphalt surface"],
        created_at=datetime.now(UTC),
    )
    db.add(ticket)
    db.commit()

    # 4. /staff/me + /staff/tickets/stats + filtered /staff/tickets + /staff/teams
    me_resp = client.get("/api/v1/staff/me", headers=auth_headers(roads_rev_token))
    assert me_resp.status_code == 200
    me_profile = StaffUserProfileOut.model_validate(me_resp.json())
    assert me_profile.role == "reviewer"
    assert me_profile.department_key == "roads"

    stats_resp = client.get("/api/v1/staff/tickets/stats", headers=auth_headers(roads_rev_token))
    assert stats_resp.status_code == 200
    QueueStatsOut.model_validate(stats_resp.json())

    filtered_resp = client.get(
        "/api/v1/staff/tickets?status=Pending&severity=High",
        headers=auth_headers(roads_rev_token),
    )
    assert filtered_resp.status_code == 200
    summaries = [TicketSummaryOut.model_validate(row) for row in filtered_resp.json()]
    assert any(s.ticket_id == roads_code for s in summaries)

    teams_resp = client.get("/api/v1/staff/teams", headers=auth_headers(roads_rev_token))
    assert teams_resp.status_code == 200
    teams = [StaffMaintenanceTeamOut.model_validate(t) for t in teams_resp.json()]
    assert any(t.id == str(roads_team.id) for t in teams)

    # 5. Cross-department reviewer receives 403 ErrorEnvelope; reviewer denied maintenance; admin allowed
    cross_resp = client.get(
        f"/api/v1/staff/tickets/{roads_code}",
        headers=auth_headers(water_rev_token),
    )
    assert cross_resp.status_code == 403
    ErrorEnvelope.model_validate(cross_resp.json())

    rev_maint_resp = client.get(
        "/api/v1/staff/maintenance/tasks",
        headers=auth_headers(roads_rev_token),
    )
    assert rev_maint_resp.status_code == 403

    admin_maint_resp = client.get(
        "/api/v1/staff/maintenance/tasks",
        headers=auth_headers(admin_token),
    )
    assert admin_maint_resp.status_code == 200
    [StaffMaintenanceTaskOut.model_validate(item) for item in admin_maint_resp.json()]

    # 6. Full staff -> maintenance -> reviewer verification lifecycle
    detail_resp = client.get(
        f"/api/v1/staff/tickets/{roads_code}",
        headers=auth_headers(roads_rev_token),
    )
    assert detail_resp.status_code == 200
    TicketDetailOut.model_validate(detail_resp.json())

    # Invalid transition guard (verify/confirm on Pending returns ErrorEnvelope, not 500)
    bad_transition = client.post(
        f"/api/v1/staff/tickets/{roads_code}/verify/confirm",
        headers=auth_headers(roads_rev_token),
    )
    assert bad_transition.status_code in (409, 422)
    ErrorEnvelope.model_validate(bad_transition.json())

    triage_resp = client.patch(
        f"/api/v1/staff/tickets/{roads_code}/triage",
        headers=auth_headers(roads_rev_token),
        json={"category": "pothole", "severity": "Critical", "note": "Verified severe"},
    )
    assert triage_resp.status_code == 200
    TicketDetailOut.model_validate(triage_resp.json())

    approve_resp = client.post(
        f"/api/v1/staff/tickets/{roads_code}/approve",
        headers=auth_headers(roads_rev_token),
    )
    assert approve_resp.status_code == 200
    assert TicketDetailOut.model_validate(approve_resp.json()).status == "Approved"

    assign_resp = client.post(
        f"/api/v1/staff/tickets/{roads_code}/assign",
        headers=auth_headers(roads_rev_token),
        json={"team_id": str(roads_team.id)},
    )
    assert assign_resp.status_code == 200
    assert TicketDetailOut.model_validate(assign_resp.json()).status == "In Progress"

    tasks_resp = client.get(
        "/api/v1/staff/maintenance/tasks",
        headers=auth_headers(roads_crew_token),
    )
    assert tasks_resp.status_code == 200
    tasks = [StaffMaintenanceTaskOut.model_validate(item) for item in tasks_resp.json()]
    assert any(t.ticket_id == roads_code for t in tasks)

    complete_resp = client.post(
        f"/api/v1/staff/maintenance/tasks/{roads_code}/complete",
        headers=auth_headers(roads_crew_token),
        json={"completion_report": "Asphalt patched and compacted"},
    )
    assert complete_resp.status_code == 200
    assert StaffMaintenanceTaskOut.model_validate(complete_resp.json()).status == "Verifying"

    reject_resp = client.post(
        f"/api/v1/staff/tickets/{roads_code}/verify/reject",
        headers=auth_headers(roads_rev_token),
        json={"note": "Please attach photo proof"},
    )
    assert reject_resp.status_code == 200
    assert TicketDetailOut.model_validate(reject_resp.json()).status == "In Progress"

    complete_again = client.post(
        f"/api/v1/staff/maintenance/tasks/{roads_code}/complete",
        headers=auth_headers(roads_crew_token),
        json={
            "completion_report": "Photo uploaded",
            "attachments": [
                {
                    "object_key": "proofs/11111111-2222-3333-4444-555555555555.jpg",
                    "mime_type": "image/jpeg",
                    "bytes": 4096,
                }
            ],
        },
    )
    assert complete_again.status_code == 200
    StaffMaintenanceTaskOut.model_validate(complete_again.json())

    confirm_resp = client.post(
        f"/api/v1/staff/tickets/{roads_code}/verify/confirm",
        headers=auth_headers(roads_rev_token),
    )
    assert confirm_resp.status_code == 200
    final_detail = TicketDetailOut.model_validate(confirm_resp.json())
    assert final_detail.status == "Done"

    # Ticket model auto-generates a valid 8-char ticket_code when omitted, and Postgres enforces NOT NULL + format
    auto_ticket = Ticket(
        citizen_id=citizen.id,
        department_id=roads_dept.id,
        category_id=pothole_cat.id,
        severity=Severity.medium,
        status=TicketStatus.awaiting_approval,
        description="Ticket created without explicit ticket_code",
        lat=30.05,
        lng=31.24,
        recommendations=[],
        created_at=datetime.now(UTC),
    )
    db.add(auto_ticket)
    db.commit()
    db.refresh(auto_ticket)
    try:
        assert auto_ticket.ticket_code is not None
        assert len(auto_ticket.ticket_code) == 8
        auto_detail = client.get(
            f"/api/v1/staff/tickets/{auto_ticket.ticket_code}",
            headers=auth_headers(roads_rev_token),
        )
        assert auto_detail.status_code == 200
        TicketDetailOut.model_validate(auto_detail.json())
        assert client.get(f"/api/v1/tracking/{auto_ticket.ticket_code}").status_code == 200

        # Submitted portal ticket is visible in staff queue after background triage
        all_roads = client.get("/api/v1/staff/tickets", headers=auth_headers(roads_rev_token)).json()
        assert any(row["ticket_id"] == created.ticket_id and row["status"] == "Pending" for row in all_roads)
    finally:
        db.delete(auto_ticket)
        db.commit()

    # Postgres rejects raw INSERT with NULL ticket_code (NOT NULL + CHECK enforced)
    with pytest.raises(IntegrityError):
        db.execute(
            sa.text(
                "INSERT INTO tickets (id, citizen_id, department_id, description, lat, lng, ticket_code) "
                "VALUES (:id, :cid, :did, 'raw null check', 30.0, 31.0, NULL)"
            ),
            {"id": uuid.uuid4(), "cid": citizen.id, "did": roads_dept.id},
        )
        db.flush()
    db.rollback()

    # Background triage failure falls back cleanly to Pending + needs_manual_review=True
    class _TriageFailureRouter:
        has_keys = True

        def generate(self, *, response_schema=None, **kwargs):
            props = (response_schema or {}).get("properties", {})
            if "category" in props:
                raise RuntimeError("synthetic triage outage")
            return ProviderResponse(
                text=json.dumps({"consistent": True, "reason": "ok"}),
                provider="gemini",
                model="gemini-3.5-flash-lite",
            )

    monkeypatch.setattr(rt.gateway, "router", _TriageFailureRouter())
    fallback_resp = client.post(
        "/api/v1/complaints",
        json={
            "authority": "roads",
            "description": "Collapsed curb stones near the pedestrian crossing.",
            "location": {"lat": 30.0444, "lon": 31.2357},
            "citizen": {"name": "Tarek Hassan", "national_id": "29406150103456"},
            "attachments": [],
        },
    )
    assert fallback_resp.status_code == 201
    fallback_code = fallback_resp.json()["ticket_id"]
    fallback_detail = client.get(
        f"/api/v1/staff/tickets/{fallback_code}",
        headers=auth_headers(roads_rev_token),
    )
    assert fallback_detail.status_code == 200
    fb_body = TicketDetailOut.model_validate(fallback_detail.json())
    assert fb_body.status == "Pending"
    assert fb_body.needs_manual_review is True
    assert fb_body.severity == "Unclassified"
