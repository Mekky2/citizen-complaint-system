"""Department and category taxonomy repositories."""

from __future__ import annotations

import uuid

from sqlalchemy.orm import Session

from app.models.org import Category, Department
from app.repositories.base import BaseRepository


class DepartmentRepository(BaseRepository[Department]):
    def __init__(self, db: Session) -> None:
        super().__init__(db, Department)

    def get_by_name(self, name: str) -> Department | None:
        return self.db.query(Department).filter(Department.name == name).first()

    def list_ordered(self) -> list[Department]:
        return self.db.query(Department).order_by(Department.name).all()


class CategoryRepository(BaseRepository[Category]):
    def __init__(self, db: Session) -> None:
        super().__init__(db, Category)

    def get_by_name(self, name: str) -> Category | None:
        return self.db.query(Category).filter(Category.name == name).first()

    def list_ordered(self, *, department_id: uuid.UUID | None = None) -> list[Category]:
        query = self.db.query(Category)
        if department_id is not None:
            query = query.filter(Category.default_department_id == department_id)
        return query.order_by(Category.name).all()
