"""User, role, and role-link persistence repository."""

from __future__ import annotations

import uuid

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.identity import Role, User, UserRole
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    def __init__(self, db: Session) -> None:
        super().__init__(db, User)

    def get_active(self, user_id: uuid.UUID) -> User | None:
        user = self.get_by_id(user_id)
        if user is None or user.deactivated_at is not None:
            return None
        return user

    def get_role_name(self, user_id: uuid.UUID) -> str | None:
        row = (
            self.db.query(Role.name)
            .join(UserRole, UserRole.role_id == Role.id)
            .filter(UserRole.user_id == user_id)
            .first()
        )
        return row[0] if row else None

    def get_role_by_name(self, role_name: str) -> Role | None:
        return self.db.query(Role).filter(Role.name == role_name).first()

    def find_by_identifier(self, identifier: str) -> User | None:
        return (
            self.db.query(User)
            .filter(or_(User.phone == identifier, User.email == identifier))
            .first()
        )

    def exists_conflict(
        self,
        *,
        email: str | None = None,
        phone: str | None = None,
        national_id: str | None = None,
    ) -> bool:
        conditions = []
        if email:
            conditions.append(User.email == email)
        if phone:
            conditions.append(User.phone == phone)
        if national_id:
            conditions.append(User.national_id == national_id)
        if not conditions:
            return False
        return self.db.query(User).filter(or_(*conditions)).first() is not None

    def list_with_roles(
        self,
        *,
        role_filter: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[tuple[User, str]], int]:
        query = (
            self.db.query(User, Role.name)
            .join(UserRole, UserRole.user_id == User.id)
            .join(Role, Role.id == UserRole.role_id)
        )
        if role_filter:
            query = query.filter(Role.name == role_filter)
        total = query.count()
        rows = query.order_by(User.created_at.desc()).limit(limit).offset(offset).all()
        return [(user, role_name) for user, role_name in rows], total

    def assign_role(self, user_id: uuid.UUID, role_id: uuid.UUID) -> UserRole:
        link = UserRole(user_id=user_id, role_id=role_id)
        self.db.add(link)
        return link
