"""Tickets: citizen creation, access control (IDOR check), supervisor access, status transitions."""

import uuid

from app.models.enums import TicketStatus
from app.models.ticket import Ticket
from tests.conftest import auth_headers


def _create_ticket(client, token):
    resp = client.post(
        "/api/v1/tickets",
        headers=auth_headers(token),
        json={"description": "Pytest pothole report on a test street", "lat": 30.0, "lng": 31.0},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_citizen_creates_ticket(client, citizen_token):
    ticket = _create_ticket(client, citizen_token)
    assert ticket["status"] == "submitted"
    assert ticket["citizen_id"] is not None


def test_citizen_can_only_access_own_ticket(client, citizen_token, citizen_token_factory):
    ticket = _create_ticket(client, citizen_token)
    other_token, _ = citizen_token_factory()

    # Owner can read it.
    resp = client.get(f"/api/v1/tickets/{ticket['id']}", headers=auth_headers(citizen_token))
    assert resp.status_code == 200

    # A different citizen (IDOR check) cannot, even with a syntactically valid ticket_id.
    resp = client.get(f"/api/v1/tickets/{ticket['id']}", headers=auth_headers(other_token))
    assert resp.status_code == 403


def test_citizen_list_only_shows_own_tickets(client, citizen_token_factory):
    token_a, _ = citizen_token_factory()
    token_b, _ = citizen_token_factory()
    _create_ticket(client, token_a)

    resp_a = client.get("/api/v1/tickets", headers=auth_headers(token_a))
    assert resp_a.status_code == 200
    codes_a = {t["ticket_id"] for t in resp_a.json()}
    assert len(codes_a) >= 1  # canonical shape exposes the 8-char ticket_id

    resp_b = client.get("/api/v1/tickets", headers=auth_headers(token_b))
    assert resp_b.status_code == 200
    assert all(t["ticket_id"] not in codes_a for t in resp_b.json())


def test_supervisor_can_access_any_ticket(client, citizen_token, supervisor_token):
    ticket = _create_ticket(client, citizen_token)
    resp = client.get(f"/api/v1/tickets/{ticket['id']}", headers=auth_headers(supervisor_token))
    assert resp.status_code == 200


def test_status_transition_trigger_ai_run_moves_ticket_to_under_ai_review(
    client, db, citizen_token, supervisor_token
):
    ticket = _create_ticket(client, citizen_token)
    resp = client.post(
        f"/api/v1/ai/tickets/{ticket['id']}/trigger", headers=auth_headers(supervisor_token)
    )
    assert resp.status_code == 201, resp.text
    # No AI service is listening in this test environment, so the trigger call
    # itself fails and the run is recorded 'failed' -- but the important,
    # testable fact is the STATUS TRANSITION already happened before that
    # network call, and is not rolled back by the AI service being down.
    assert resp.json()["status"] in ("failed", "succeeded")

    # The canonical citizen read contract exposes the visible lifecycle state
    # (under_ai_review maps to "Received"); the internal DB status is asserted
    # directly so the state-machine fact stays covered.
    resp = client.get(f"/api/v1/tickets/{ticket['id']}", headers=auth_headers(supervisor_token))
    assert resp.json()["status"] == "Received"
    row = db.get(Ticket, uuid.UUID(ticket["id"]))
    assert row is not None and row.status == TicketStatus.under_ai_review


# ---------------------------------------------------------------------------
# Canonical citizen ticket contract (TicketSummary / TicketDetail in @ccs/core)
# ---------------------------------------------------------------------------

SUMMARY_KEYS = {
    "ticket_id",
    "department",
    "category",
    "severity",
    "status",
    "needs_manual_review",
    "created_at",
    "updated_at",
}


def test_citizen_list_returns_canonical_summary_shape(client, citizen_token):
    _create_ticket(client, citizen_token)
    resp = client.get("/api/v1/tickets", headers=auth_headers(citizen_token))
    assert resp.status_code == 200
    rows = resp.json()
    assert rows, "expected the citizen's own ticket"
    for row in rows:
        assert SUMMARY_KEYS <= set(row)
        assert isinstance(row["needs_manual_review"], bool)
        assert row["status"] in {
            "Received",
            "Declined",
            "Pending",
            "Approved",
            "Dismissed",
            "In Progress",
            "Verifying",
            "Done",
        }
        assert row["severity"] in {"Critical", "High", "Medium", "Low", "Unclassified"}
        assert row["department"] in {None, "water", "electricity", "roads", "garbage"}


def test_citizen_empty_list_renders_valid_empty_array(client, citizen_token_factory):
    token, _ = citizen_token_factory()
    resp = client.get("/api/v1/tickets", headers=auth_headers(token))
    assert resp.status_code == 200
    assert resp.json() == []


def test_citizen_detail_returns_canonical_shape_by_code(client, citizen_token):
    created = _create_ticket(client, citizen_token)
    listing = client.get("/api/v1/tickets", headers=auth_headers(citizen_token)).json()
    code = next(row["ticket_id"] for row in listing)
    resp = client.get(f"/api/v1/tickets/{code}", headers=auth_headers(citizen_token))
    assert resp.status_code == 200
    detail = resp.json()
    assert SUMMARY_KEYS <= set(detail)
    for key in ("description", "location", "citizen_name", "attachments", "audit_log"):
        assert key in detail
    assert detail["location"]["lat"] == 30.0
    assert detail["location"]["lon"] == 31.0
    assert detail["ticket_id"] == code
    # UUID form still resolves to the same canonical record.
    by_id = client.get(f"/api/v1/tickets/{created['id']}", headers=auth_headers(citizen_token))
    assert by_id.status_code == 200
    assert by_id.json()["ticket_id"] == code


def test_citizen_cannot_create_ticket_on_behalf_of_admin_role_only_self(client, admin_token):
    # 'citizen' role is required to create a ticket; an admin is not a citizen.
    resp = client.post(
        "/api/v1/tickets",
        headers=auth_headers(admin_token),
        json={
            "description": "Admin should not be able to do this directly",
            "lat": 30.0,
            "lng": 31.0,
        },
    )
    assert resp.status_code == 403
