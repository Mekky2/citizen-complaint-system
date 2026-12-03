"""
Shared helpers used by several services: resolving a user's CURRENT role
and writing audit log rows via the repository layer.

Nothing here commits — every service function that calls write_audit_log is
expected to db.commit() itself once it has made every change for that
request, so the audit row is part of the same transaction as the business
change it describes, never a separate one that could survive a rollback of
the thing it is auditing.
"""

import uuid

from sqlalchemy.orm import Session

from app.models.identity import User
from app.models.system import AuditLog
from app.repositories.audit import AuditRepository
from app.repositories.users import UserRepository


def get_user_role(db: Session, user_id: uuid.UUID) -> str | None:
    """A user's current role, re-read from the database."""
    return UserRepository(db).get_role_name(user_id)


def get_active_user(db: Session, user_id: uuid.UUID) -> User | None:
    return UserRepository(db).get_active(user_id)


def write_audit_log(
    db: Session,
    *,
    actor_id: uuid.UUID | None,
    action: str,
    entity_type: str,
    entity_id: uuid.UUID,
    before: dict | None = None,
    after: dict | None = None,
) -> AuditLog:
    return AuditRepository(db).append(
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        before=before,
        after=after,
    )
