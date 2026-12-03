"""
Business logic for /api/v1/admin: departments, categories, and audit log reads.
"""

import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.org import Category, Department
from app.models.system import AuditLog
from app.repositories.audit import AuditRepository
from app.repositories.taxonomy import CategoryRepository, DepartmentRepository
from app.schemas.admin import CategoryCreateIn, DepartmentCreateIn
from app.services.common import write_audit_log


def create_department(
    db: Session, payload: DepartmentCreateIn, *, actor_id: uuid.UUID
) -> Department:
    dept_repo = DepartmentRepository(db)
    if dept_repo.get_by_name(payload.name) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Department already exists"
        )

    department = Department(name=payload.name, description=payload.description)
    dept_repo.add(department)
    dept_repo.flush()
    write_audit_log(
        db,
        actor_id=actor_id,
        action="create_department",
        entity_type="department",
        entity_id=department.id,
    )
    db.commit()
    db.refresh(department)
    return department


def list_departments(db: Session) -> list[Department]:
    return DepartmentRepository(db).list_ordered()


def create_category(db: Session, payload: CategoryCreateIn, *, actor_id: uuid.UUID) -> Category:
    cat_repo = CategoryRepository(db)
    if cat_repo.get_by_name(payload.name) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Category already exists")

    if payload.default_department_id is not None:
        if DepartmentRepository(db).get_by_id(payload.default_department_id) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="default_department_id not found"
            )

    category = Category(name=payload.name, default_department_id=payload.default_department_id)
    cat_repo.add(category)
    cat_repo.flush()
    write_audit_log(
        db,
        actor_id=actor_id,
        action="create_category",
        entity_type="category",
        entity_id=category.id,
    )
    db.commit()
    db.refresh(category)
    return category


def list_categories(db: Session) -> list[Category]:
    return CategoryRepository(db).list_ordered()


def list_audit_logs(
    db: Session, *, entity_type: str | None, limit: int, offset: int
) -> tuple[list[AuditLog], int]:
    return AuditRepository(db).list_logs(entity_type=entity_type, limit=limit, offset=offset)
