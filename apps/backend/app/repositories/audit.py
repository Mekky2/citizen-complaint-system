"""Append-only audit log repository (transactional — never commits on its own)."""

from __future__ import annotations

import uuid

from sqlalchemy.orm import Session

from app.models.system import AuditLog
from app.repositories.base import BaseRepository


class AuditRepository(BaseRepository[AuditLog]):
    def __init__(self, db: Session) -> None:
        super().__init__(db, AuditLog)

    def append(
        self,
        *,
        actor_id: uuid.UUID | None,
        action: str,
        entity_type: str,
        entity_id: uuid.UUID,
        before: dict | None = None,
        after: dict | None = None,
        ip_address: str | None = None,
    ) -> AuditLog:
        """Stage an ``AuditLog`` row in the active transaction without committing."""
        entry = AuditLog(
            actor_id=actor_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            before=before,
            after=after,
            ip_address=ip_address,
        )
        return self.add(entry)

    def list_logs(
        self,
        *,
        entity_type: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[AuditLog], int]:
        query = self.db.query(AuditLog)
        if entity_type:
            query = query.filter(AuditLog.entity_type == entity_type)
        total = query.count()
        rows = query.order_by(AuditLog.created_at.desc()).limit(limit).offset(offset).all()
        return rows, total
