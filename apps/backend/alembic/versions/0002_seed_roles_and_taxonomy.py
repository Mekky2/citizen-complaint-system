"""Seed the 4 roles and locked 4 departments x 4 categories (16 total) taxonomy.

Revision ID: 0002_seed_roles_and_taxonomy
Revises: f479cacdd53c
Create Date: 2026-12-03
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0002_seed_roles_and_taxonomy"
down_revision: str | None = "f479cacdd53c"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

ROLES: tuple[str, ...] = ("citizen", "supervisor", "technician", "admin")

DEPARTMENTS: tuple[tuple[str, str], ...] = (
    ("water", "Water & Sanitation"),
    ("electricity", "Electricity & Street Lighting"),
    ("roads", "Roads & Sidewalks"),
    ("garbage", "Garbage & Cleanliness"),
)

CATEGORIES_BY_DEPARTMENT: dict[str, tuple[str, ...]] = {
    "water": ("pipe_leak", "sewage_overflow", "water_outage", "water_contamination"),
    "electricity": ("dead_streetlight", "exposed_wiring", "power_outage", "damaged_pole"),
    "roads": ("pothole", "road_subsidence", "blocked_drain", "damaged_sidewalk"),
    "garbage": (
        "uncollected_trash",
        "overflowing_bin",
        "construction_debris",
        "illegal_dumping",
    ),
}


def upgrade() -> None:
    for role_name in ROLES:
        op.execute(
            sa.text(
                "INSERT INTO roles (name) VALUES (:name) ON CONFLICT (name) DO NOTHING"
            ).bindparams(name=role_name)
        )

    for dept_key, dept_desc in DEPARTMENTS:
        op.execute(
            sa.text(
                "INSERT INTO departments (name, description) "
                "VALUES (:name, :description) "
                "ON CONFLICT (name) DO NOTHING"
            ).bindparams(name=dept_key, description=dept_desc)
        )

    for dept_key, category_keys in CATEGORIES_BY_DEPARTMENT.items():
        for cat_key in category_keys:
            op.execute(
                sa.text(
                    "INSERT INTO categories (name, default_department_id) "
                    "SELECT :cat_name, d.id FROM departments d WHERE d.name = :dept_name "
                    "ON CONFLICT (name) DO NOTHING"
                ).bindparams(cat_name=cat_key, dept_name=dept_key)
            )


def downgrade() -> None:
    all_categories = [
        cat for cats in CATEGORIES_BY_DEPARTMENT.values() for cat in cats
    ]
    for cat_key in all_categories:
        op.execute(
            sa.text("DELETE FROM categories WHERE name = :name").bindparams(name=cat_key)
        )
    for dept_key, _ in DEPARTMENTS:
        op.execute(
            sa.text("DELETE FROM departments WHERE name = :name").bindparams(name=dept_key)
        )
    for role_name in ROLES:
        op.execute(
            sa.text("DELETE FROM roles WHERE name = :name").bindparams(name=role_name)
        )
