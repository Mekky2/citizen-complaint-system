"""Business logic for /api/v1/staff/* endpoints with server-side department/team scoping."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from app.dependencies.auth import CurrentUser
from app.domain.state_machine import (
    InvalidStateTransitionError,
    LifecycleActor,
    validate_db_transition,
    validate_lifecycle_transition,
)
from app.errors.catalog import (
    DepartmentScopeForbiddenError,
    TicketNotFoundError,
    TicketTransitionError,
    ValidationFieldError,
)
from app.models.ai import SupervisorDecision
from app.models.enums import (
    DecisionAction,
    MediaType,
    Severity,
    TaskStatus,
    TicketStatus,
    VerificationResult,
)
from app.models.identity import User
from app.models.maintenance import MaintenanceTask, TaskEvidence, Verification
from app.models.org import Category, Department, MaintenanceTeam, MaintenanceTeamMember
from app.models.ticket import Ticket, TicketMedia, TicketStatusHistory
from app.schemas.staff import (
    AssignTeamIn,
    AttachmentRecordOut,
    AuditLogEntryOut,
    CompleteTaskIn,
    OverrideTriageIn,
    QueueStatsOut,
    RejectProofIn,
    StaffLocationOut,
    StaffMaintenanceTaskOut,
    StaffMaintenanceTeamOut,
    StaffUserProfileOut,
    TicketDetailOut,
    TicketSummaryOut,
)
from app.services.common import write_audit_log
from app.services.mvp_shared import (
    CATEGORY_TO_DEPARTMENT,
    DEPARTMENT_METADATA,
    SEVERITY_SORT_RANK,
    db_severity_to_lifecycle,
    db_status_to_lifecycle,
    lifecycle_severity_to_db,
    resolve_ticket_by_identifier,
    resolve_ticket_code,
)

_FALLBACK_NATIONAL_ID = "29001010100001"


def _is_global_admin(current_user: CurrentUser) -> bool:
    return current_user.staff_role in ("admin", "super_admin")


def _assert_department_scope(current_user: CurrentUser, ticket: Ticket) -> None:
    if _is_global_admin(current_user):
        return
    if current_user.department_id is None or ticket.department_id != current_user.department_id:
        raise DepartmentScopeForbiddenError()


def _user_team_ids(db: Session, current_user: CurrentUser) -> list[uuid.UUID]:
    ids: list[uuid.UUID] = []
    if current_user.team_id is not None:
        ids.append(current_user.team_id)
    member_rows = (
        db.query(MaintenanceTeamMember.team_id)
        .filter(MaintenanceTeamMember.user_id == current_user.id)
        .all()
    )
    for (tid,) in member_rows:
        if tid not in ids:
            ids.append(tid)
    return ids


def _latest_task_for_ticket(db: Session, ticket_id: uuid.UUID) -> MaintenanceTask | None:
    return (
        db.query(MaintenanceTask)
        .filter(MaintenanceTask.ticket_id == ticket_id)
        .order_by(MaintenanceTask.attempt_number.desc(), MaintenanceTask.created_at.desc())
        .first()
    )


def _load_taxonomy_maps(db: Session) -> tuple[dict[uuid.UUID, str], dict[uuid.UUID, str]]:
    dept_map = {d.id: d.name for d in db.query(Department).all()}
    cat_map = {c.id: c.name for c in db.query(Category).all()}
    return dept_map, cat_map


def _normalize_object_key(raw_url: str) -> str:
    cleaned = raw_url.strip().lstrip("/")
    if not cleaned or ".." in cleaned:
        return "complaints/attachment.jpg"
    return cleaned


def _infer_mime_type(object_key: str) -> str:
    return "image/png" if object_key.lower().endswith(".png") else "image/jpeg"


def _project_attachments(db: Session, ticket: Ticket) -> list[AttachmentRecordOut]:
    items: list[AttachmentRecordOut] = []
    seen_keys: set[str] = set()

    tasks = (
        db.query(MaintenanceTask)
        .filter(MaintenanceTask.ticket_id == ticket.id)
        .order_by(MaintenanceTask.attempt_number.asc())
        .all()
    )
    if tasks:
        task_ids = [t.id for t in tasks]
        evidences = (
            db.query(TaskEvidence)
            .filter(TaskEvidence.task_id.in_(task_ids))
            .order_by(TaskEvidence.created_at.asc())
            .all()
        )
        for ev in evidences:
            key = _normalize_object_key(ev.url)
            if key in seen_keys:
                continue
            seen_keys.add(key)
            items.append(
                AttachmentRecordOut(
                    id=str(ev.id),
                    object_key=key,
                    mime_type=_infer_mime_type(key),  # type: ignore[arg-type]
                    bytes=0,
                    kind="proof",
                    uploaded_by=None,
                    created_at=ev.created_at,
                )
            )

    for media in sorted(ticket.media, key=lambda m: m.created_at):
        key = _normalize_object_key(media.url)
        if key in seen_keys:
            continue
        seen_keys.add(key)
        kind = "proof" if key.startswith("proofs/") else "citizen"
        items.append(
            AttachmentRecordOut(
                id=str(media.id),
                object_key=key,
                mime_type=_infer_mime_type(key),  # type: ignore[arg-type]
                bytes=0,
                kind=kind,  # type: ignore[arg-type]
                uploaded_by=None,
                created_at=media.created_at,
            )
        )
    return items


def _project_audit_log(ticket: Ticket, ticket_code: str) -> list[AuditLogEntryOut]:
    ordered = sorted(ticket.status_history, key=lambda h: h.created_at)
    entries: list[AuditLogEntryOut] = []
    for h in ordered:
        from_visible = (
            db_status_to_lifecycle(h.from_status, decline_reason=ticket.decline_reason)
            if h.from_status is not None
            else None
        )
        to_visible = db_status_to_lifecycle(h.to_status, decline_reason=ticket.decline_reason)
        entries.append(
            AuditLogEntryOut(
                id=str(h.id),
                actor_id=str(h.changed_by) if h.changed_by is not None else "system",
                ticket_id=ticket_code,
                from_status=from_visible,
                to_status=to_visible,
                note=h.reason,
                created_at=h.created_at,
            )
        )
    return entries


def _serialize_summary(
    ticket: Ticket,
    dept_map: dict[uuid.UUID, str],
    cat_map: dict[uuid.UUID, str],
) -> TicketSummaryOut:
    raw_dept = dept_map.get(ticket.department_id) if ticket.department_id else None
    dept_key = raw_dept if raw_dept in DEPARTMENT_METADATA else "water"
    raw_cat = cat_map.get(ticket.category_id) if ticket.category_id else None
    cat_key = raw_cat if raw_cat in CATEGORY_TO_DEPARTMENT else None
    return TicketSummaryOut(
        ticket_id=resolve_ticket_code(ticket),
        department=dept_key,
        category=cat_key,
        severity=db_severity_to_lifecycle(ticket.severity),  # type: ignore[arg-type]
        status=db_status_to_lifecycle(ticket.status, decline_reason=ticket.decline_reason),
        needs_manual_review=bool(ticket.needs_manual_review),
        address_text=ticket.address,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
    )


def _serialize_detail(db: Session, ticket: Ticket) -> TicketDetailOut:
    dept_map, cat_map = _load_taxonomy_maps(db)
    summary = _serialize_summary(ticket, dept_map, cat_map)
    citizen = db.get(User, ticket.citizen_id)
    citizen_name = citizen.name if citizen is not None else "Citizen"
    citizen_nid = (
        citizen.national_id
        if citizen is not None and citizen.national_id
        else _FALLBACK_NATIONAL_ID
    )

    latest_task = _latest_task_for_ticket(db, ticket.id)
    assigned_team_id: str | None = None
    assigned_team_name: str | None = None
    if latest_task is not None:
        assigned_team_id = str(latest_task.team_id)
        team = db.get(MaintenanceTeam, latest_task.team_id)
        if team is not None:
            assigned_team_name = team.name

    return TicketDetailOut(
        **summary.model_dump(),
        description=ticket.description,
        location=StaffLocationOut(
            lat=ticket.lat,
            lon=ticket.lng,
            address_text=ticket.address,
        ),
        citizen_name=citizen_name,
        citizen_national_id=citizen_nid,
        recommendations=[str(item) for item in (ticket.recommendations or [])],
        rag_context=None,
        assigned_team_id=assigned_team_id,
        assigned_team_name=assigned_team_name,
        completion_report=ticket.completion_report,
        rejection_note=ticket.rejection_note,
        decline_reason=ticket.decline_reason,
        attachments=_project_attachments(db, ticket),
        audit_log=_project_audit_log(ticket, summary.ticket_id),
    )


def _get_scoped_ticket(
    db: Session,
    current_user: CurrentUser,
    ticket_identifier: str,
) -> Ticket:
    ticket = resolve_ticket_by_identifier(db, ticket_identifier, with_details=True)
    if ticket is None:
        raise TicketNotFoundError()
    _assert_department_scope(current_user, ticket)
    return ticket


def _transition_ticket_atomic(
    db: Session,
    ticket: Ticket,
    *,
    to_db_status: TicketStatus,
    actor_id: uuid.UUID,
    lifecycle_actor: LifecycleActor,
    action: str,
    note: str | None = None,
    decline_reason: str | None = None,
) -> None:
    from_visible = db_status_to_lifecycle(ticket.status, decline_reason=ticket.decline_reason)
    to_visible = db_status_to_lifecycle(to_db_status, decline_reason=decline_reason)
    try:
        validate_lifecycle_transition(from_visible, to_visible, actor=lifecycle_actor)
        validate_db_transition(ticket.status, to_db_status)
    except InvalidStateTransitionError as exc:
        raise TicketTransitionError(str(exc)) from None

    old_db_status = ticket.status
    ticket.status = to_db_status
    db.add(
        TicketStatusHistory(
            ticket_id=ticket.id,
            from_status=old_db_status,
            to_status=to_db_status,
            changed_by=actor_id,
            reason=note,
        )
    )
    write_audit_log(
        db,
        actor_id=actor_id,
        action=action,
        entity_type="ticket",
        entity_id=ticket.id,
        before={"status": from_visible},
        after={"status": to_visible, "note": note},
    )


def get_staff_profile(current_user: CurrentUser) -> StaffUserProfileOut:
    dept_id_str = str(current_user.department_id) if current_user.department_id else "all"
    return StaffUserProfileOut(
        id=str(current_user.id),
        email=current_user.email,
        full_name=current_user.name,
        role=current_user.staff_role,  # type: ignore[arg-type]
        department_id=dept_id_str,
        department_key=current_user.department_key,
        team_id=str(current_user.team_id) if current_user.team_id else None,
        is_active=current_user.is_active,
    )


def _queue_base_query(db: Session, current_user: CurrentUser):
    query = db.query(Ticket).filter(
        Ticket.status.notin_([TicketStatus.submitted, TicketStatus.under_ai_review]),
        or_(Ticket.status != TicketStatus.rejected, Ticket.decline_reason.is_(None)),
    )
    if not _is_global_admin(current_user):
        if current_user.department_id is None:
            return None
        query = query.filter(Ticket.department_id == current_user.department_id)
    return query


def get_queue_stats(db: Session, current_user: CurrentUser) -> QueueStatsOut:
    query = _queue_base_query(db, current_user)
    if query is None:
        return QueueStatsOut(
            total=0, pending=0, in_progress=0, verifying=0, critical=0, needs_manual_review=0
        )
    rows = query.all()
    return QueueStatsOut(
        total=len(rows),
        pending=sum(1 for t in rows if t.status == TicketStatus.awaiting_approval),
        in_progress=sum(1 for t in rows if t.status == TicketStatus.in_progress),
        verifying=sum(1 for t in rows if t.status == TicketStatus.pending_verification),
        critical=sum(1 for t in rows if t.severity == Severity.critical),
        needs_manual_review=sum(1 for t in rows if t.needs_manual_review),
    )


def list_queue_tickets(
    db: Session,
    current_user: CurrentUser,
    *,
    status_filter: str | None = None,
    severity_filter: str | None = None,
) -> list[TicketSummaryOut]:
    query = _queue_base_query(db, current_user)
    if query is None:
        return []

    if status_filter is not None and status_filter.strip():
        cleaned_status = status_filter.strip()
        status_map = {
            "Pending": [TicketStatus.awaiting_approval],
            "Approved": [TicketStatus.assigned],
            "In Progress": [TicketStatus.in_progress],
            "Verifying": [TicketStatus.pending_verification],
            "Done": [TicketStatus.completed],
        }
        if cleaned_status == "Dismissed":
            query = query.filter(
                or_(
                    Ticket.status == TicketStatus.cancelled,
                    and_(Ticket.status == TicketStatus.rejected, Ticket.decline_reason.is_(None)),
                )
            )
        elif cleaned_status in status_map:
            query = query.filter(Ticket.status.in_(status_map[cleaned_status]))
        else:
            return []

    if severity_filter is not None and severity_filter.strip():
        cleaned_sev = severity_filter.strip()
        if cleaned_sev == "Unclassified":
            query = query.filter(Ticket.severity.is_(None))
        elif cleaned_sev in ("Critical", "High", "Medium", "Low"):
            query = query.filter(Ticket.severity == lifecycle_severity_to_db(cleaned_sev))
        else:
            return []

    tickets = query.all()
    dept_map, cat_map = _load_taxonomy_maps(db)
    summaries = [_serialize_summary(t, dept_map, cat_map) for t in tickets]
    summaries.sort(
        key=lambda item: (SEVERITY_SORT_RANK.get(item.severity, 99), -item.created_at.timestamp())
    )
    return summaries


def get_staff_ticket_detail(
    db: Session, current_user: CurrentUser, ticket_id: str
) -> TicketDetailOut:
    ticket = _get_scoped_ticket(db, current_user, ticket_id)
    return _serialize_detail(db, ticket)


def list_department_teams(
    db: Session, current_user: CurrentUser
) -> list[StaffMaintenanceTeamOut]:
    query = db.query(MaintenanceTeam)
    if not _is_global_admin(current_user):
        if current_user.department_id is None:
            return []
        query = query.filter(MaintenanceTeam.department_id == current_user.department_id)
    teams = query.order_by(MaintenanceTeam.name.asc()).all()
    return [
        StaffMaintenanceTeamOut(
            id=str(t.id),
            name=t.name,
            department_id=str(t.department_id),
        )
        for t in teams
    ]


def override_triage(
    db: Session,
    current_user: CurrentUser,
    ticket_id: str,
    payload: OverrideTriageIn,
) -> TicketDetailOut:
    ticket = _get_scoped_ticket(db, current_user, ticket_id)
    dept = db.get(Department, ticket.department_id) if ticket.department_id else None
    dept_key = dept.name if dept is not None else None
    expected_dept = CATEGORY_TO_DEPARTMENT.get(payload.category)
    if expected_dept is None or (dept_key in DEPARTMENT_METADATA and expected_dept != dept_key):
        raise ValidationFieldError(
            f"Category '{payload.category}' does not belong to department '{dept_key}'.",
            field="category",
            violation="category_department_mismatch",
        )

    category_row = db.query(Category).filter(Category.name == payload.category).first()
    if category_row is None:
        raise ValidationFieldError(
            f"Category '{payload.category}' is not seeded.",
            field="category",
            violation="unknown_category",
        )

    before = {
        "category_id": str(ticket.category_id) if ticket.category_id else None,
        "severity": db_severity_to_lifecycle(ticket.severity),
        "needs_manual_review": ticket.needs_manual_review,
    }
    ticket.category_id = category_row.id
    ticket.severity = lifecycle_severity_to_db(payload.severity)
    ticket.needs_manual_review = False

    write_audit_log(
        db,
        actor_id=current_user.id,
        action="override_triage",
        entity_type="ticket",
        entity_id=ticket.id,
        before=before,
        after={
            "category": payload.category,
            "severity": payload.severity,
            "note": payload.note,
        },
    )
    db.commit()
    db.refresh(ticket)
    return _serialize_detail(db, ticket)


def approve_ticket(
    db: Session, current_user: CurrentUser, ticket_id: str
) -> TicketDetailOut:
    ticket = _get_scoped_ticket(db, current_user, ticket_id)
    _transition_ticket_atomic(
        db,
        ticket,
        to_db_status=TicketStatus.assigned,
        actor_id=current_user.id,
        lifecycle_actor=LifecycleActor.REVIEWER,
        action="approve_ticket",
        note="Reviewer approved ticket for team assignment",
    )
    db.add(
        SupervisorDecision(
            ticket_id=ticket.id,
            recommendation_id=None,
            supervisor_id=current_user.id,
            action=DecisionAction.approve,
            changed_fields=None,
            reason=None,
        )
    )
    db.commit()
    db.refresh(ticket)
    return _serialize_detail(db, ticket)


def dismiss_ticket(
    db: Session, current_user: CurrentUser, ticket_id: str
) -> TicketDetailOut:
    ticket = _get_scoped_ticket(db, current_user, ticket_id)
    ticket.decline_reason = None
    _transition_ticket_atomic(
        db,
        ticket,
        to_db_status=TicketStatus.rejected,
        actor_id=current_user.id,
        lifecycle_actor=LifecycleActor.REVIEWER,
        action="dismiss_ticket",
        note="Reviewer dismissed ticket",
        decline_reason=None,
    )
    db.add(
        SupervisorDecision(
            ticket_id=ticket.id,
            recommendation_id=None,
            supervisor_id=current_user.id,
            action=DecisionAction.reject,
            changed_fields=None,
            reason="Dismissed by reviewer",
        )
    )
    db.commit()
    db.refresh(ticket)
    return _serialize_detail(db, ticket)


def assign_team(
    db: Session,
    current_user: CurrentUser,
    ticket_id: str,
    payload: AssignTeamIn,
) -> TicketDetailOut:
    ticket = _get_scoped_ticket(db, current_user, ticket_id)
    team = db.get(MaintenanceTeam, payload.team_id)
    if team is None:
        raise ValidationFieldError(
            "Maintenance team not found.",
            field="team_id",
            violation="unknown_team",
        )
    if ticket.department_id is not None and team.department_id != ticket.department_id:
        raise DepartmentScopeForbiddenError(
            "Selected team belongs to a different department.",
            field="team_id",
            violation="team_department_mismatch",
        )

    _transition_ticket_atomic(
        db,
        ticket,
        to_db_status=TicketStatus.in_progress,
        actor_id=current_user.id,
        lifecycle_actor=LifecycleActor.REVIEWER,
        action="assign_team",
        note=f"Assigned to team {team.name}",
    )
    latest = _latest_task_for_ticket(db, ticket.id)
    next_attempt = (latest.attempt_number + 1) if latest is not None else 1
    db.add(
        MaintenanceTask(
            ticket_id=ticket.id,
            team_id=team.id,
            assigned_by=current_user.id,
            attempt_number=next_attempt,
            status=TaskStatus.in_progress,
            started_at=datetime.now(UTC),
        )
    )
    db.commit()
    db.refresh(ticket)
    return _serialize_detail(db, ticket)


def verify_confirm(
    db: Session, current_user: CurrentUser, ticket_id: str
) -> TicketDetailOut:
    ticket = _get_scoped_ticket(db, current_user, ticket_id)
    _transition_ticket_atomic(
        db,
        ticket,
        to_db_status=TicketStatus.completed,
        actor_id=current_user.id,
        lifecycle_actor=LifecycleActor.REVIEWER,
        action="verify_confirm",
        note="Reviewer confirmed maintenance proof",
    )
    latest_task = _latest_task_for_ticket(db, ticket.id)
    if latest_task is not None:
        latest_task.status = TaskStatus.completed
        db.add(
            Verification(
                task_id=latest_task.id,
                verifier_id=current_user.id,
                result=VerificationResult.pass_,
                note="Confirmed by reviewer",
            )
        )
    db.commit()
    db.refresh(ticket)
    return _serialize_detail(db, ticket)


def verify_reject(
    db: Session,
    current_user: CurrentUser,
    ticket_id: str,
    payload: RejectProofIn,
) -> TicketDetailOut:
    ticket = _get_scoped_ticket(db, current_user, ticket_id)
    _transition_ticket_atomic(
        db,
        ticket,
        to_db_status=TicketStatus.in_progress,
        actor_id=current_user.id,
        lifecycle_actor=LifecycleActor.REVIEWER,
        action="verify_reject",
        note=payload.note,
    )
    ticket.rejection_note = payload.note
    latest_task = _latest_task_for_ticket(db, ticket.id)
    if latest_task is not None:
        latest_task.status = TaskStatus.in_progress
        latest_task.notes = payload.note
        db.add(
            Verification(
                task_id=latest_task.id,
                verifier_id=current_user.id,
                result=VerificationResult.fail,
                note=payload.note,
            )
        )
    db.commit()
    db.refresh(ticket)
    return _serialize_detail(db, ticket)


def _serialize_maintenance_task(
    db: Session,
    ticket: Ticket,
    task: MaintenanceTask,
    cat_map: dict[uuid.UUID, str],
) -> StaffMaintenanceTaskOut:
    raw_cat = cat_map.get(ticket.category_id) if ticket.category_id else None
    cat_key = raw_cat if raw_cat in CATEGORY_TO_DEPARTMENT else None
    return StaffMaintenanceTaskOut(
        ticket_id=resolve_ticket_code(ticket),
        status=db_status_to_lifecycle(ticket.status, decline_reason=ticket.decline_reason),
        category=cat_key,
        severity=db_severity_to_lifecycle(ticket.severity),  # type: ignore[arg-type]
        description=ticket.description,
        location=StaffLocationOut(
            lat=ticket.lat,
            lon=ticket.lng,
            address_text=ticket.address,
        ),
        team_id=str(task.team_id),
        rejection_note=ticket.rejection_note,
        completion_report=ticket.completion_report,
        attachments=_project_attachments(db, ticket),
        assigned_at=task.assigned_at,
        updated_at=ticket.updated_at,
    )


def list_maintenance_tasks(
    db: Session, current_user: CurrentUser
) -> list[StaffMaintenanceTaskOut]:
    is_admin = _is_global_admin(current_user)
    team_ids = _user_team_ids(db, current_user)
    if not is_admin and not team_ids:
        return []

    task_query = db.query(MaintenanceTask)
    if not is_admin:
        task_query = task_query.filter(MaintenanceTask.team_id.in_(team_ids))
    tasks = task_query.order_by(
        MaintenanceTask.attempt_number.desc(), MaintenanceTask.updated_at.desc()
    ).all()
    latest_by_ticket: dict[uuid.UUID, MaintenanceTask] = {}
    for task in tasks:
        if task.ticket_id not in latest_by_ticket:
            latest_by_ticket[task.ticket_id] = task

    active_statuses = [
        TicketStatus.in_progress,
        TicketStatus.pending_verification,
        TicketStatus.completed,
    ]
    matched_tickets: dict[uuid.UUID, Ticket] = {}
    if latest_by_ticket:
        for t in (
            db.query(Ticket)
            .filter(
                Ticket.id.in_(list(latest_by_ticket.keys())),
                Ticket.status.in_(active_statuses),
            )
            .all()
        ):
            matched_tickets[t.id] = t

    # Include seeded demo tickets (all departments for super_admin/admin, else caller's department)
    # that do not yet have a MaintenanceTask row.
    if is_admin or current_user.department_id is not None:
        dept_query = db.query(Ticket).filter(Ticket.status.in_(active_statuses))
        if not is_admin:
            dept_query = dept_query.filter(Ticket.department_id == current_user.department_id)
        for t in dept_query.all():
            if t.id in matched_tickets:
                continue
            existing_any = (
                db.query(MaintenanceTask.id).filter(MaintenanceTask.ticket_id == t.id).first()
            )
            if existing_any is None:
                matched_tickets[t.id] = t

    if not matched_tickets:
        return []

    dept_team_fallback: dict[uuid.UUID, str] = {}
    if is_admin:
        for team_row in db.query(MaintenanceTeam).order_by(MaintenanceTeam.created_at.asc()).all():
            dept_team_fallback.setdefault(team_row.department_id, str(team_row.id))

    _, cat_map = _load_taxonomy_maps(db)
    status_order = {
        TicketStatus.in_progress: 0,
        TicketStatus.pending_verification: 1,
        TicketStatus.completed: 2,
    }
    ordered_tickets = sorted(
        matched_tickets.values(),
        key=lambda t: (status_order.get(t.status, 9), -t.updated_at.timestamp()),
    )

    results: list[StaffMaintenanceTaskOut] = []
    for t in ordered_tickets:
        task = latest_by_ticket.get(t.id)
        if task is not None:
            results.append(_serialize_maintenance_task(db, t, task, cat_map))
        else:
            raw_cat = cat_map.get(t.category_id) if t.category_id else None
            cat_key = raw_cat if raw_cat in CATEGORY_TO_DEPARTMENT else None
            fallback_team_id = (
                str(team_ids[0])
                if team_ids
                else dept_team_fallback.get(
                    t.department_id, "00000000-0000-0000-0000-000000000000"
                )
            )
            results.append(
                StaffMaintenanceTaskOut(
                    ticket_id=resolve_ticket_code(t),
                    status=db_status_to_lifecycle(t.status, decline_reason=t.decline_reason),
                    category=cat_key,
                    severity=db_severity_to_lifecycle(t.severity),  # type: ignore[arg-type]
                    description=t.description,
                    location=StaffLocationOut(
                        lat=t.lat,
                        lon=t.lng,
                        address_text=t.address,
                    ),
                    team_id=fallback_team_id,
                    rejection_note=t.rejection_note,
                    completion_report=t.completion_report,
                    attachments=_project_attachments(db, t),
                    assigned_at=t.created_at,
                    updated_at=t.updated_at,
                )
            )
    return results


def complete_maintenance_task(
    db: Session,
    current_user: CurrentUser,
    ticket_id: str,
    payload: CompleteTaskIn,
) -> StaffMaintenanceTaskOut:
    ticket = resolve_ticket_by_identifier(db, ticket_id, with_details=True)
    if ticket is None:
        raise TicketNotFoundError()

    is_admin = _is_global_admin(current_user)
    team_ids = _user_team_ids(db, current_user)
    if not is_admin and not team_ids:
        raise DepartmentScopeForbiddenError(
            "You are not assigned to a maintenance team.",
            field="team_id",
            violation="team_scope_forbidden",
        )

    latest_task = _latest_task_for_ticket(db, ticket.id)
    if not is_admin:
        if latest_task is None:
            if current_user.department_id is None or ticket.department_id != current_user.department_id:
                raise DepartmentScopeForbiddenError(
                    "You can only complete tasks assigned to your maintenance team.",
                    field="team_id",
                    violation="team_scope_forbidden",
                )
        elif latest_task.team_id not in team_ids:
            raise DepartmentScopeForbiddenError(
                "You can only complete tasks assigned to your maintenance team.",
                field="team_id",
                violation="team_scope_forbidden",
            )

    _transition_ticket_atomic(
        db,
        ticket,
        to_db_status=TicketStatus.pending_verification,
        actor_id=current_user.id,
        lifecycle_actor=LifecycleActor.MAINTENANCE,
        action="complete_maintenance_task",
        note=payload.completion_report or "Maintenance work completed with proof",
    )

    if payload.completion_report:
        ticket.completion_report = payload.completion_report

    if latest_task is None:
        assigned_team_id = team_ids[0] if team_ids else None
        if assigned_team_id is None:
            dept_team = (
                db.query(MaintenanceTeam)
                .filter(MaintenanceTeam.department_id == ticket.department_id)
                .first()
            )
            if dept_team is None:
                raise DepartmentScopeForbiddenError(
                    "No maintenance team exists for this department.",
                    field="team_id",
                    violation="team_scope_forbidden",
                )
            assigned_team_id = dept_team.id
        latest_task = MaintenanceTask(
            ticket_id=ticket.id,
            team_id=assigned_team_id,
            assigned_by=current_user.id,
            attempt_number=1,
            status=TaskStatus.pending_verification,
            started_at=ticket.created_at,
            completed_at=datetime.now(UTC),
        )
        db.add(latest_task)
        db.flush()
    else:
        latest_task.status = TaskStatus.pending_verification
        latest_task.completed_at = datetime.now(UTC)

    for att in payload.attachments:
        db.add(
            TicketMedia(
                ticket_id=ticket.id,
                type=MediaType.image,
                url=att.object_key,
            )
        )
        db.add(
            TaskEvidence(
                task_id=latest_task.id,
                type=MediaType.image,
                stage="after",
                url=att.object_key,
            )
        )

    db.commit()
    db.refresh(ticket)
    db.refresh(latest_task)
    _, cat_map = _load_taxonomy_maps(db)
    return _serialize_maintenance_task(db, ticket, latest_task, cat_map)
