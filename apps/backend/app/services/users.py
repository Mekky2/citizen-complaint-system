"""Business logic for /api/v1/users (self) and admin-only staff management."""

import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.identity import User
from app.repositories.users import UserRepository
from app.schemas.user import StaffCreateIn, UserUpdateIn
from app.security.hashing import hash_password
from app.services.common import write_audit_log


def get_user_with_role(db: Session, user_id: uuid.UUID) -> tuple[User, str] | None:
    repo = UserRepository(db)
    user = repo.get_by_id(user_id)
    if user is None:
        return None
    role = repo.get_role_name(user_id)
    return user, (role or "")


def list_users(
    db: Session, *, role_filter: str | None, limit: int, offset: int
) -> tuple[list[tuple[User, str]], int]:
    return UserRepository(db).list_with_roles(
        role_filter=role_filter, limit=limit, offset=offset
    )


def create_staff_user(
    db: Session, payload: StaffCreateIn, *, created_by: uuid.UUID
) -> tuple[User, str]:
    """Admin-only: create a supervisor/technician/admin account."""
    repo = UserRepository(db)
    if repo.exists_conflict(email=payload.email, phone=payload.phone):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email or phone already exists",
        )

    role = repo.get_role_by_name(payload.role)
    if role is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Role '{payload.role}' is not seeded in the database",
        )

    user = User(
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
    )
    repo.add(user)
    repo.flush()

    repo.assign_role(user.id, role.id)
    write_audit_log(
        db,
        actor_id=created_by,
        action="create_staff_user",
        entity_type="user",
        entity_id=user.id,
        after={"role": payload.role},
    )

    db.commit()
    db.refresh(user)
    return user, payload.role


def update_user(
    db: Session, user_id: uuid.UUID, payload: UserUpdateIn, *, actor_id: uuid.UUID
) -> User:
    repo = UserRepository(db)
    user = repo.get_by_id(user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    before = {
        "name": user.name,
        "email": user.email,
        "phone": user.phone,
        "deactivated": user.deactivated_at is not None,
    }

    if payload.name is not None:
        user.name = payload.name
    if payload.email is not None:
        user.email = payload.email
    if payload.phone is not None:
        user.phone = payload.phone
    if payload.deactivated is True and user.deactivated_at is None:
        user.deactivated_at = datetime.now(UTC)
    elif payload.deactivated is False:
        user.deactivated_at = None

    after = {
        "name": user.name,
        "email": user.email,
        "phone": user.phone,
        "deactivated": user.deactivated_at is not None,
    }
    write_audit_log(
        db,
        actor_id=actor_id,
        action="update_user",
        entity_type="user",
        entity_id=user.id,
        before=before,
        after=after,
    )

    db.commit()
    db.refresh(user)
    return user
