"""Maintenance teams, team members, tasks, and task evidence repositories."""

from __future__ import annotations

import uuid

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.identity import User
from app.models.maintenance import MaintenanceTask, TaskEvidence
from app.models.org import MaintenanceTeam, MaintenanceTeamMember
from app.repositories.base import BaseRepository


class MaintenanceTeamRepository(BaseRepository[MaintenanceTeam]):
    def __init__(self, db: Session) -> None:
        super().__init__(db, MaintenanceTeam)

    def list_teams(self, *, department_id: uuid.UUID | None = None) -> list[MaintenanceTeam]:
        query = self.db.query(MaintenanceTeam)
        if department_id is not None:
            query = query.filter(MaintenanceTeam.department_id == department_id)
        return query.order_by(MaintenanceTeam.name).all()

    def is_team_member(self, team_id: uuid.UUID, user_id: uuid.UUID) -> bool:
        return self.db.get(MaintenanceTeamMember, (team_id, user_id)) is not None

    def list_team_members(self, team_id: uuid.UUID) -> list[User]:
        return (
            self.db.query(User)
            .join(MaintenanceTeamMember, MaintenanceTeamMember.user_id == User.id)
            .filter(MaintenanceTeamMember.team_id == team_id)
            .order_by(User.name.asc())
            .all()
        )

    def add_member(self, team_id: uuid.UUID, user_id: uuid.UUID) -> MaintenanceTeamMember:
        member = MaintenanceTeamMember(team_id=team_id, user_id=user_id)
        self.db.add(member)
        return member


class MaintenanceTaskRepository(BaseRepository[MaintenanceTask]):
    def __init__(self, db: Session) -> None:
        super().__init__(db, MaintenanceTask)

    def next_attempt_number(self, ticket_id: uuid.UUID) -> int:
        current_max = (
            self.db.query(func.coalesce(func.max(MaintenanceTask.attempt_number), 0))
            .filter(MaintenanceTask.ticket_id == ticket_id)
            .scalar()
        )
        return int(current_max) + 1

    def list_for_ticket(self, ticket_id: uuid.UUID) -> list[MaintenanceTask]:
        return (
            self.db.query(MaintenanceTask)
            .filter(MaintenanceTask.ticket_id == ticket_id)
            .order_by(MaintenanceTask.attempt_number.desc())
            .all()
        )

    def list_for_team(self, team_id: uuid.UUID) -> list[MaintenanceTask]:
        """Team-scoped task listing helper for maintenance staff."""
        return (
            self.db.query(MaintenanceTask)
            .filter(MaintenanceTask.team_id == team_id)
            .order_by(MaintenanceTask.assigned_at.desc())
            .all()
        )

    def list_for_user_teams(self, user_id: uuid.UUID) -> list[MaintenanceTask]:
        team_ids = [
            row[0]
            for row in self.db.query(MaintenanceTeamMember.team_id)
            .filter(MaintenanceTeamMember.user_id == user_id)
            .all()
        ]
        if not team_ids:
            return []
        return (
            self.db.query(MaintenanceTask)
            .filter(MaintenanceTask.team_id.in_(team_ids))
            .order_by(MaintenanceTask.assigned_at.desc())
            .all()
        )

    def add_evidence(self, evidence: TaskEvidence) -> TaskEvidence:
        self.db.add(evidence)
        return evidence

    def list_evidence(self, task_id: uuid.UUID) -> list[TaskEvidence]:
        return (
            self.db.query(TaskEvidence)
            .filter(TaskEvidence.task_id == task_id)
            .order_by(TaskEvidence.created_at.asc())
            .all()
        )
