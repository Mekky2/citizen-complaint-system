"""Generic SQLAlchemy repository base class."""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session


class BaseRepository[ModelT]:
    """Typed CRUD helper wrapping a SQLAlchemy ``Session`` for one ORM model."""

    def __init__(self, db: Session, model: type[ModelT]) -> None:
        self.db = db
        self.model = model

    def get_by_id(self, entity_id: Any) -> ModelT | None:
        return self.db.get(self.model, entity_id)

    def list(self, *, limit: int = 50, offset: int = 0) -> list[ModelT]:
        return self.db.query(self.model).limit(limit).offset(offset).all()

    def add(self, entity: ModelT) -> ModelT:
        self.db.add(entity)
        return entity

    def flush(self) -> None:
        self.db.flush()
