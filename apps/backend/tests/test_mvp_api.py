"""Comprehensive end-to-end tests for system health, Supabase JWT scoping, portal, and staff APIs."""

from __future__ import annotations

import base64
import json
import uuid
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import httpx
from cryptography.hazmat.primitives.asymmetric import ec
from jose import jwt

from app.ai.providers.base import ProviderResponse
from app.config import get_settings
from app.dependencies.auth import clear_jwks_cache
from app.errors.catalog import AllProviderKeysExhaustedError
from app.models.enums import Severity, TicketStatus
from app.models.identity import Role, User, UserRole
from app.models.org import Category, Department, MaintenanceTeam, MaintenanceTeamMember
from app.models.ticket import Ticket
from app.security.hashing import hash_password
from app.security.jwt import create_access_token
from app.services.runtime import get_runtime
from tests.conftest import auth_headers, unique, unique_digits


def _make_scoped_staff(
    db,
    *,
    role_name: str,
    department_key: str,
    team_id: uuid.UUID | None = None,
    deactivated: bool = False,
) -> tuple[User, str]:
    dept = db.query(Department).filter(Department.name == department_key).one()
    role = db.query(Role).filter(Role.name == role_name).one()
    suffix = unique()
    user = User(
        name=f"Staff {suffix}",
        email=f"staff.{suffix}@example.com",
        phone=f"010{unique_digits(8)}",
        password_hash=hash_password("StaffPass123"),
        department_id=dept.id,
        team_id=team_id,
        deactivated_at=datetime.now(UTC) if deactivated else None,
    )
    db.add(user)
    db.flush()
    db.add(UserRole(user_id=user.id, role_id=role.id))
    if team_id is not None:
        db.add(MaintenanceTeamMember(team_id=team_id, user_id=user.id))
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, role_name)
    return user, token


def _make_dept_team(db, department_key: str) -> MaintenanceTeam:
    dept = db.query(Department).filter(Department.name == department_key).one()
    team = MaintenanceTeam(department_id=dept.id, name=f"Crew {unique()}")
    db.add(team)
    db.commit()
    db.refresh(team)
    return team


def _b64u(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


# --------------------------------------------------------------------------- System & Health
def test_system_root_health_details_and_llm_usage(client, db, admin_token, citizen_token):
    root = client.get("/")
    assert root.status_code == 200
    root_body = root.json()
    assert root_body["app_name"] == "Citizen Complaint System"
    assert root_body["org_name"] == "EG Civic Operations"
    assert root_body["status"] == "ok"
    assert root_body["database"] == "connected"
    assert root_body["support_email"] == "support@civic.local"

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok", "database": "connected"}

    details = client.get("/healths/details")
    assert details.status_code == 200
    d_body = details.json()
    assert d_body["postgres"]["status"] == "ok"
    assert isinstance(d_body["postgres"]["latency_ms"], float)
    assert "usage_matrix" in d_body["llm"]
    assert "documents" in d_body["knowledge_base"]
    assert "sessions" in d_body["runtime"]

    # Staff-protected LLM usage route
    assert client.get("/api/v1/admin/llm-usage").status_code == 401
    assert (
        client.get("/api/v1/admin/llm-usage", headers=auth_headers(citizen_token)).status_code
        == 403
    )
    usage = client.get("/api/v1/admin/llm-usage", headers=auth_headers(admin_token))
    assert usage.status_code == 200
    u_body = usage.json()
    assert "total_keys" in u_body
    assert "keys" in u_body


# --------------------------------------------------------------------------- Supabase Auth JWT
def test_supabase_hs256_and_es256_jwks_jwt_verification(client, db, monkeypatch):
    user, _ = _make_scoped_staff(db, role_name="supervisor", department_key="water")

    # 1. HS256 Supabase JWT resolved via email fallback when sub differs
    settings = get_settings()
    monkeypatch.setattr(settings, "supabase_jwt_secret", "super-supabase-jwt-secret-test")
    hs_token = jwt.encode(
        {
            "sub": str(uuid.uuid4()),
            "email": user.email,
            "iss": "http://127.0.0.1:54321/auth/v1",
            "aud": "authenticated",
            "exp": datetime.now(UTC) + timedelta(minutes=10),
        },
        "super-supabase-jwt-secret-test",
        algorithm="HS256",
    )
    resp = client.get("/api/v1/staff/me", headers=auth_headers(hs_token))
    assert resp.status_code == 200, resp.text
    profile = resp.json()
    assert profile["id"] == str(user.id)
    assert profile["role"] == "reviewer"
    assert profile["department_key"] == "water"

    # 2. ES256 Supabase JWT verified via cached JWKS endpoint
    clear_jwks_cache()
    private_key = ec.generate_private_key(ec.SECP256R1())
    pub_numbers = private_key.public_key().public_numbers()
    jwk_dict = {
        "kty": "EC",
        "crv": "P-256",
        "use": "sig",
        "alg": "ES256",
        "kid": "test-es256-kid",
        "x": _b64u(pub_numbers.x.to_bytes(32, "big")),
        "y": _b64u(pub_numbers.y.to_bytes(32, "big")),
    }
    monkeypatch.setattr(
        httpx,
        "get",
        lambda url, timeout=2.5: SimpleNamespace(
            status_code=200,
            raise_for_status=lambda: None,
            json=lambda: {"keys": [jwk_dict]},
        ),
    )
    es_token = jwt.encode(
        {
            "sub": str(user.id),
            "email": user.email,
            "iss": "http://127.0.0.1:54321/auth/v1",
            "aud": "authenticated",
            "exp": datetime.now(UTC) + timedelta(minutes=10),
        },
        private_key,
        algorithm="ES256",
        headers={"kid": "test-es256-kid"},
    )
    resp_es = client.get("/api/v1/staff/me", headers=auth_headers(es_token))
    assert resp_es.status_code == 200, resp_es.text
    assert resp_es.json()["id"] == str(user.id)
    clear_jwks_cache()

    # 3. Deactivated account is rejected with 403
    _, inactive_token = _make_scoped_staff(
        db, role_name="supervisor", department_key="water", deactivated=True
    )
    resp_inactive = client.get("/api/v1/staff/me", headers=auth_headers(inactive_token))
    assert resp_inactive.status_code == 403
    assert resp_inactive.json()["error"]["code"] == "AUTH-002"


# --------------------------------------------------------------------------- Portal Endpoints
def test_portal_departments_complaints_and_tracking(client, db, monkeypatch):
    depts_resp = client.get("/api/v1/departments")
    assert depts_resp.status_code == 200
    depts = depts_resp.json()
    assert [d["key"] for d in depts] == ["water", "electricity", "roads", "garbage"]
    assert all(len(d["categories"]) == 4 for d in depts)
    # Taxonomy labels stay localized (Arabic-first portal); keys must not leak into `*_ar`.
    water = depts[0]
    assert water["categories"][0]["key"] == "pipe_leak"
    assert any("\u0600" <= ch <= "\u06ff" for ch in water["categories"][0]["label_ar"])

    # Bad National ID -> 422 ErrorEnvelope without echoing raw ID
    bad_nid = "19812345678901"  # invalid century '1'
    bad_resp = client.post(
        "/api/v1/complaints",
        json={
            "authority": "water",
            "description": "Pipe leak on main street near school",
            "location": {"lat": 30.0444, "lon": 31.2357, "address_text": "Maadi"},
            "citizen": {"name": "Ahmed Ali", "national_id": bad_nid},
            "attachments": [],
        },
    )
    assert bad_resp.status_code == 422
    assert bad_nid not in bad_resp.text
    assert bad_resp.json()["error"]["code"] == "VAL-422"

    # Offline consistency mismatch -> 409 ConsistencyDeclinedError
    rt = get_runtime()
    monkeypatch.setattr(rt.gateway, "router", SimpleNamespace(has_keys=False))
    declined_resp = client.post(
        "/api/v1/complaints",
        json={
            "authority": "water",
            "description": "Dead streetlight and exposed electric cable near the school",
            "location": {"lat": 30.0444, "lon": 31.2357},
            "citizen": {"name": "Ahmed Ali", "national_id": "29504110102345"},
            "attachments": [],
        },
    )
    assert declined_resp.status_code == 409
    assert declined_resp.json()["error"]["code"] == "AI-001"

    # Live LLM path: verify PII is masked before outbound call, and fail-closed on 503
    captured_prompts: list[str] = []

    class FakeRouter:
        has_keys = True

        def generate(self, *, messages, system_prompt=None, response_schema=None, **kwargs):
            captured_prompts.append(str(messages[0]["content"]))
            props = (response_schema or {}).get("properties", {})
            if "category" in props:
                payload = {
                    "category": "pipe_leak",
                    "severity": "Critical",
                    "recommendations": [
                        "Shut off main water distribution valve immediately",
                        "Dispatch emergency water repair team to Nile St",
                    ],
                }
            else:
                payload = {"consistent": True, "reason": "Matches water"}
            return ProviderResponse(
                text=json.dumps(payload),
                provider="groq",
                model="llama-3.1-8b-instant",
            )

    monkeypatch.setattr(rt.gateway, "router", FakeRouter())
    nid = "29504110102345"
    phone = "01012345678"
    ok_resp = client.post(
        "/api/v1/complaints",
        json={
            "authority": "water",
            "description": f"Water pipe burst called by Ahmed Ali id {nid} phone {phone}",
            "location": {"lat": 30.0444, "lon": 31.2357, "address_text": "Nile St"},
            "citizen": {"name": "Ahmed Ali", "national_id": nid},
            "attachments": [
                {
                    "object_key": "complaints/c94e0c1a-7b1b-4c5c-9c10-2e3f8f4b2a11.jpg",
                    "mime_type": "image/jpeg",
                    "bytes": 12345,
                }
            ],
        },
    )
    assert ok_resp.status_code == 201, ok_resp.text
    ticket_code = ok_resp.json()["ticket_id"]
    assert len(ticket_code) == 8
    assert nid not in captured_prompts[0]
    assert phone not in captured_prompts[0]
    assert "Ahmed Ali" not in captured_prompts[0]

    # Fail-closed 503 when all provider keys are exhausted
    class ExhaustedRouter:
        has_keys = True

        def generate(self, **kwargs):
            raise AllProviderKeysExhaustedError()

    monkeypatch.setattr(rt.gateway, "router", ExhaustedRouter())
    fail_resp = client.post(
        "/api/v1/complaints",
        json={
            "authority": "water",
            "description": "Pipe leak near the school building",
            "location": {"lat": 30.0444, "lon": 31.2357},
            "citizen": {"name": "Mona Adel", "national_id": "29504110102345"},
            "attachments": [],
        },
    )
    assert fail_resp.status_code == 503
    assert fail_resp.json()["error"]["retryable"] is True

    # Tracking lookup by ticket_code (background triage moved Received -> Pending) and neutral 404
    track_ok = client.get(f"/api/v1/tracking/{ticket_code}")
    assert track_ok.status_code == 200
    t_body = track_ok.json()
    assert t_body["ticket_id"] == ticket_code
    assert t_body["status"] == "Pending"
    assert t_body["category"] == "pipe_leak"
    assert t_body["department"] == "water"

    miss_1 = client.get("/api/v1/tracking/ZZZZZZZZ")
    miss_2 = client.get("/api/v1/tracking/not-valid!")
    assert miss_1.status_code == 404
    assert miss_2.status_code == 404
    assert miss_1.json()["error"]["message"] == miss_2.json()["error"]["message"]


# --------------------------------------------------------------------------- Staff & Maintenance
def test_staff_scoping_lifecycle_and_maintainer_only_guards(client, db):
    water_team = _make_dept_team(db, "water")
    elec_team = _make_dept_team(db, "electricity")

    _, water_rev_token = _make_scoped_staff(db, role_name="supervisor", department_key="water")
    _, elec_rev_token = _make_scoped_staff(
        db, role_name="supervisor", department_key="electricity"
    )
    _, water_tech_token = _make_scoped_staff(
        db, role_name="technician", department_key="water", team_id=water_team.id
    )
    _, elec_tech_token = _make_scoped_staff(
        db, role_name="technician", department_key="electricity", team_id=elec_team.id
    )

    # Seed two tickets in water (Pending) and electricity (Pending)
    water_dept = db.query(Department).filter(Department.name == "water").one()
    elec_dept = db.query(Department).filter(Department.name == "electricity").one()
    pipe_cat = db.query(Category).filter(Category.name == "pipe_leak").one()
    citizen = User(
        name="Scoped Citizen",
        national_id="29203210105678",
        password_hash="anonymous-citizen-submission",
    )
    citizen_existing = db.query(User).filter(User.national_id == "29203210105678").first()
    if citizen_existing is None:
        db.add(citizen)
        db.flush()
    else:
        citizen = citizen_existing

    water_code = f"W{unique()[:7].upper()}".replace("0", "2").replace("O", "3").replace("1", "4").replace("I", "5").replace("L", "6")
    elec_code = f"E{unique()[:7].upper()}".replace("0", "2").replace("O", "3").replace("1", "4").replace("I", "5").replace("L", "6")

    water_ticket = Ticket(
        citizen_id=citizen.id,
        department_id=water_dept.id,
        category_id=pipe_cat.id,
        severity=Severity.high,
        status=TicketStatus.awaiting_approval,
        ticket_code=water_code,
        needs_manual_review=True,
        description="Water main leak on Nile street",
        lat=30.04,
        lng=31.23,
        address="Nile Street",
        recommendations=["Dispatch water crew"],
    )
    elec_ticket = Ticket(
        citizen_id=citizen.id,
        department_id=elec_dept.id,
        category_id=None,
        severity=Severity.critical,
        status=TicketStatus.awaiting_approval,
        ticket_code=elec_code,
        needs_manual_review=False,
        description="Exposed electric cable",
        lat=30.05,
        lng=31.24,
        recommendations=[],
    )
    db.add_all([water_ticket, elec_ticket])
    db.commit()

    # /staff/me maps roles cleanly
    me_rev = client.get("/api/v1/staff/me", headers=auth_headers(water_rev_token))
    assert me_rev.status_code == 200
    assert me_rev.json()["role"] == "reviewer"
    assert me_rev.json()["department_key"] == "water"

    me_tech = client.get("/api/v1/staff/me", headers=auth_headers(water_tech_token))
    assert me_tech.status_code == 200
    assert me_tech.json()["role"] == "maintenance"
    assert me_tech.json()["team_id"] == str(water_team.id)

    # Department scoping on list, stats, and detail
    w_list = client.get("/api/v1/staff/tickets", headers=auth_headers(water_rev_token)).json()
    w_codes = {t["ticket_id"] for t in w_list}
    assert water_code in w_codes
    assert elec_code not in w_codes

    stats_resp = client.get("/api/v1/staff/tickets/stats", headers=auth_headers(water_rev_token))
    assert stats_resp.status_code == 200
    assert stats_resp.json()["total"] >= 1

    # Cross-department detail is 403
    cross = client.get(
        f"/api/v1/staff/tickets/{elec_code}", headers=auth_headers(water_rev_token)
    )
    assert cross.status_code == 403

    # Reviewer cannot call maintenance endpoints (403!)
    assert (
        client.get(
            "/api/v1/staff/maintenance/tasks", headers=auth_headers(water_rev_token)
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/staff/maintenance/tasks/{water_code}/complete",
            headers=auth_headers(water_rev_token),
            json={"completion_report": "Should fail"},
        ).status_code
        == 403
    )

    # Triage override rejects wrong-department category with 422, accepts water category
    bad_triage = client.patch(
        f"/api/v1/staff/tickets/{water_code}/triage",
        headers=auth_headers(water_rev_token),
        json={"category": "pothole", "severity": "Critical"},
    )
    assert bad_triage.status_code == 422

    ok_triage = client.patch(
        f"/api/v1/staff/tickets/{water_code}/triage",
        headers=auth_headers(water_rev_token),
        json={"category": "sewage_overflow", "severity": "Critical", "note": "Escalated"},
    )
    assert ok_triage.status_code == 200
    assert ok_triage.json()["category"] == "sewage_overflow"
    assert ok_triage.json()["severity"] == "Critical"
    assert ok_triage.json()["needs_manual_review"] is False

    # Teams endpoint is department-scoped
    teams = client.get("/api/v1/staff/teams", headers=auth_headers(water_rev_token)).json()
    team_ids = {t["id"] for t in teams}
    assert str(water_team.id) in team_ids
    assert str(elec_team.id) not in team_ids

    # Approve -> Assign (rejects wrong-dept team with 403) -> Complete (rejects empty proof 422 & wrong team 403)
    approved = client.post(
        f"/api/v1/staff/tickets/{water_code}/approve", headers=auth_headers(water_rev_token)
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "Approved"

    wrong_assign = client.post(
        f"/api/v1/staff/tickets/{water_code}/assign",
        headers=auth_headers(water_rev_token),
        json={"team_id": str(elec_team.id)},
    )
    assert wrong_assign.status_code == 403

    assigned = client.post(
        f"/api/v1/staff/tickets/{water_code}/assign",
        headers=auth_headers(water_rev_token),
        json={"team_id": str(water_team.id)},
    )
    assert assigned.status_code == 200
    assert assigned.json()["status"] == "In Progress"

    # Water technician sees the task; electricity technician does not and cannot complete it
    w_tasks = client.get(
        "/api/v1/staff/maintenance/tasks", headers=auth_headers(water_tech_token)
    )
    assert w_tasks.status_code == 200
    assert any(t["ticket_id"] == water_code for t in w_tasks.json())

    e_tasks = client.get(
        "/api/v1/staff/maintenance/tasks", headers=auth_headers(elec_tech_token)
    )
    assert not any(t["ticket_id"] == water_code for t in e_tasks.json())

    assert (
        client.post(
            f"/api/v1/staff/maintenance/tasks/{water_code}/complete",
            headers=auth_headers(elec_tech_token),
            json={"completion_report": "Unauthorized crew"},
        ).status_code
        == 403
    )

    assert (
        client.post(
            f"/api/v1/staff/maintenance/tasks/{water_code}/complete",
            headers=auth_headers(water_tech_token),
            json={"attachments": []},
        ).status_code
        == 422
    )

    completed = client.post(
        f"/api/v1/staff/maintenance/tasks/{water_code}/complete",
        headers=auth_headers(water_tech_token),
        json={
            "completion_report": "Replaced burst pipe joint",
            "attachments": [
                {
                    "object_key": "proofs/11111111-2222-3333-4444-555555555555.jpg",
                    "mime_type": "image/jpeg",
                    "bytes": 2048,
                }
            ],
        },
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["status"] == "Verifying"

    # Reviewer rejects proof -> In Progress -> technician completes again -> Reviewer confirms -> Done
    rejected = client.post(
        f"/api/v1/staff/tickets/{water_code}/verify/reject",
        headers=auth_headers(water_rev_token),
        json={"note": "Need clearer daylight photo of the valve"},
    )
    assert rejected.status_code == 200
    assert rejected.json()["status"] == "In Progress"
    assert rejected.json()["rejection_note"] == "Need clearer daylight photo of the valve"

    completed_2 = client.post(
        f"/api/v1/staff/maintenance/tasks/{water_code}/complete",
        headers=auth_headers(water_tech_token),
        json={"completion_report": "Daylight inspection passed and sealed"},
    )
    assert completed_2.status_code == 200
    assert completed_2.json()["status"] == "Verifying"

    confirmed = client.post(
        f"/api/v1/staff/tickets/{water_code}/verify/confirm",
        headers=auth_headers(water_rev_token),
    )
    assert confirmed.status_code == 200
    c_body = confirmed.json()
    assert c_body["status"] == "Done"
    assert len(c_body["audit_log"]) >= 5

    # Dismiss flow on electricity ticket
    dismissed = client.post(
        f"/api/v1/staff/tickets/{elec_code}/dismiss", headers=auth_headers(elec_rev_token)
    )
    assert dismissed.status_code == 200
    assert dismissed.json()["status"] == "Dismissed"
    assert client.get(f"/api/v1/tracking/{elec_code}").json()["status"] == "Dismissed"
