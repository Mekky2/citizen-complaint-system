"""
Authentication + RBAC dependencies.

Supports both:
1. Local HS256 JWTs issued by ``app.security.jwt`` (used by legacy routes and tests).
2. Supabase Auth Bearer JWTs (HS256 via ``SUPABASE_JWT_SECRET`` or ES256/RS256 via
   ``{SUPABASE_URL}/auth/v1/.well-known/jwks.json`` with TTL caching).

Every authenticated request resolves the user's current active profile, role,
``department_id``, ``department_key``, and ``team_id`` directly from Postgres so
client-supplied scope parameters are never trusted.
"""

from __future__ import annotations

import logging
import threading
import time
import uuid
from dataclasses import dataclass
from typing import Any

import httpx
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db import get_db
from app.errors.catalog import AuthError, DepartmentScopeForbiddenError
from app.models.identity import Role, User, UserRole
from app.models.org import Department, MaintenanceTeam, MaintenanceTeamMember
from app.security.jwt import InvalidTokenError, decode_token

logger = logging.getLogger(__name__)

bearer_scheme = HTTPBearer(
    scheme_name="BearerAuth",
    description="Bearer access token from Supabase Auth or POST /api/v1/auth/login.",
    auto_error=False,
)

DB_TO_STAFF_ROLE: dict[str, str] = {
    "supervisor": "reviewer",
    "technician": "maintenance",
    "admin": "admin",
    "super_admin": "super_admin",
}

_ROLE_EQUIVALENTS: dict[str, frozenset[str]] = {
    "supervisor": frozenset({"supervisor", "reviewer"}),
    "reviewer": frozenset({"supervisor", "reviewer"}),
    "technician": frozenset({"technician", "maintenance"}),
    "maintenance": frozenset({"technician", "maintenance"}),
    "admin": frozenset({"admin", "super_admin"}),
    "super_admin": frozenset({"admin", "super_admin"}),
    "citizen": frozenset({"citizen"}),
}

_JWKS_TTL_SECONDS = 300.0
_jwks_lock = threading.Lock()
_jwks_cache: dict[str, tuple[float, list[dict[str, Any]]]] = {}


def clear_jwks_cache() -> None:
    """Clear the cached Supabase JWKS keys (intended for tests)."""
    with _jwks_lock:
        _jwks_cache.clear()


def to_staff_role(db_role: str) -> str:
    """Map persisted DB role names to canonical @ccs/core StaffRole literals."""
    return DB_TO_STAFF_ROLE.get(db_role, db_role)


def _expand_allowed_roles(allowed_roles: tuple[str, ...]) -> frozenset[str]:
    expanded: set[str] = set()
    for role in allowed_roles:
        expanded.update(_ROLE_EQUIVALENTS.get(role, frozenset({role})))
    return frozenset(expanded)


@dataclass
class CurrentUser:
    id: uuid.UUID
    name: str
    role: str
    email: str | None = None
    department_id: uuid.UUID | None = None
    department_key: str | None = None
    team_id: uuid.UUID | None = None
    is_active: bool = True

    @property
    def staff_role(self) -> str:
        return to_staff_role(self.role)


def _fetch_jwks(jwks_url: str, *, force_refresh: bool = False) -> list[dict[str, Any]]:
    now = time.monotonic()
    with _jwks_lock:
        cached = _jwks_cache.get(jwks_url)
        if not force_refresh and cached is not None and now < cached[0]:
            return cached[1]

    try:
        resp = httpx.get(jwks_url, timeout=2.5)
        resp.raise_for_status()
        payload = resp.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise InvalidTokenError(f"Failed to fetch Supabase JWKS: {exc}") from exc

    keys = payload.get("keys")
    if not isinstance(keys, list):
        raise InvalidTokenError("Supabase JWKS response missing 'keys' array")
    parsed_keys = [dict(k) for k in keys if isinstance(k, dict)]

    with _jwks_lock:
        _jwks_cache[jwks_url] = (now + _JWKS_TTL_SECONDS, parsed_keys)
    return parsed_keys


def _select_jwk(keys: list[dict[str, Any]], kid: str | None) -> dict[str, Any] | None:
    if kid:
        for key in keys:
            if key.get("kid") == kid:
                return key
        return None
    return keys[0] if len(keys) == 1 else None


def _is_supabase_token(
    header: dict[str, Any],
    claims: dict[str, Any],
    settings: Settings,
) -> bool:
    if claims.get("type") == "access" and "jti" in claims and "iss" not in claims:
        return False
    iss = str(claims.get("iss") or "").lower()
    supabase_base = settings.supabase_url.strip().rstrip("/").lower()
    alg = str(header.get("alg") or "")
    return (
        "supabase" in iss
        or (bool(supabase_base) and supabase_base in iss)
        or claims.get("aud") == "authenticated"
        or alg not in ("", "HS256")
    )


def _verify_supabase_jwt(token: str, header: dict[str, Any], settings: Settings) -> dict[str, Any]:
    alg = str(header.get("alg") or "HS256")
    if alg.startswith("HS"):
        secret = settings.supabase_jwt_secret.strip()
        if not secret:
            raise InvalidTokenError("SUPABASE_JWT_SECRET is not configured for HS256 tokens")
        try:
            return jwt.decode(token, secret, algorithms=[alg], options={"verify_aud": False})
        except JWTError as exc:
            raise InvalidTokenError(str(exc)) from exc

    jwks_url = f"{settings.supabase_url.strip().rstrip('/')}/auth/v1/.well-known/jwks.json"
    kid = header.get("kid")
    kid_str = str(kid) if kid is not None else None
    keys = _fetch_jwks(jwks_url)
    jwk_key = _select_jwk(keys, kid_str)
    if jwk_key is None:
        keys = _fetch_jwks(jwks_url, force_refresh=True)
        jwk_key = _select_jwk(keys, kid_str)
    if jwk_key is None:
        raise InvalidTokenError("No matching JWKS key found for token")

    try:
        return jwt.decode(token, jwk_key, algorithms=[alg], options={"verify_aud": False})
    except JWTError as exc:
        raise InvalidTokenError(str(exc)) from exc


def _resolve_user_row(
    db: Session,
    *,
    user_id: uuid.UUID,
    email: str | None,
    allow_email_fallback: bool,
) -> tuple[User, str, str | None] | None:
    base_query = (
        db.query(User, Role.name, Department.name)
        .join(UserRole, UserRole.user_id == User.id)
        .join(Role, Role.id == UserRole.role_id)
        .outerjoin(Department, Department.id == User.department_id)
    )
    row = base_query.filter(User.id == user_id).first()
    if row is None and allow_email_fallback and email:
        row = base_query.filter(func.lower(User.email) == email.strip().lower()).first()
    if row is None:
        return None
    user, role_name, dept_key = row
    return user, str(role_name), (str(dept_key) if dept_key else None)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> CurrentUser:
    if credentials is None:
        raise AuthError()

    token = credentials.credentials
    settings = get_settings()

    try:
        header = jwt.get_unverified_header(token)
        unverified_claims = jwt.get_unverified_claims(token)
    except JWTError:
        raise AuthError() from None

    is_supabase = _is_supabase_token(header, unverified_claims, settings)

    try:
        if is_supabase:
            verified = _verify_supabase_jwt(token, header, settings)
            sub_raw = verified.get("sub")
            email_raw = verified.get("email")
            email_str = str(email_raw) if isinstance(email_raw, str) and email_raw.strip() else None
        else:
            payload = decode_token(token, expected_type="access")
            sub_raw = payload.sub
            email_str = None
    except InvalidTokenError:
        raise AuthError() from None

    try:
        user_id = uuid.UUID(str(sub_raw))
    except (TypeError, ValueError):
        raise AuthError() from None

    resolved = _resolve_user_row(
        db,
        user_id=user_id,
        email=email_str,
        allow_email_fallback=is_supabase,
    )
    if resolved is None:
        raise AuthError()

    user, role_name, department_key = resolved
    if user.deactivated_at is not None:
        raise DepartmentScopeForbiddenError(
            "Account is deactivated",
            field="is_active",
            violation="account_deactivated",
        )

    department_id = user.department_id
    team_id = user.team_id
    if team_id is None and role_name in ("technician", "maintenance"):
        member_row = (
            db.query(MaintenanceTeamMember.team_id)
            .filter(MaintenanceTeamMember.user_id == user.id)
            .first()
        )
        if member_row is not None:
            team_id = member_row[0]

    if department_id is None and team_id is not None:
        team_dept = (
            db.query(MaintenanceTeam.department_id, Department.name)
            .join(Department, Department.id == MaintenanceTeam.department_id)
            .filter(MaintenanceTeam.id == team_id)
            .first()
        )
        if team_dept is not None:
            department_id = team_dept[0]
            department_key = str(team_dept[1])

    return CurrentUser(
        id=user.id,
        name=user.name,
        role=role_name,
        email=user.email or email_str,
        department_id=department_id,
        department_key=department_key,
        team_id=team_id,
        is_active=True,
    )


def require_role(*allowed_roles: str):
    """Enforce that the caller's DB-verified role matches ``allowed_roles`` (with role aliases)."""
    expanded = _expand_allowed_roles(allowed_roles)

    def _check(current_user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if current_user.role not in expanded and current_user.staff_role not in expanded:
            raise DepartmentScopeForbiddenError(
                f"This action requires one of roles: {', '.join(allowed_roles)}",
                field="role",
                violation="insufficient_role",
            )
        return current_user

    return _check
