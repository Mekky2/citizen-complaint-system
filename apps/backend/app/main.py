"""
FastAPI application entrypoint and factory.

``create_app()`` mounts system/health routes, citizen portal routes,
department-scoped staff/maintenance routes, Error-as-Truth exception handlers,
CORS middleware, and existing legacy/agent routers.
"""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router as agents_router
from app.config import get_settings
from app.db import check_database_connection
from app.errors.handlers import register_error_handlers
from app.routers import (
    admin,
    ai,
    auth,
    maintenance,
    notifications,
    portal,
    staff,
    supervisor,
    system,
    tickets,
    users,
    verification,
)


def create_app() -> FastAPI:
    """Build and configure the FastAPI application instance."""
    settings = get_settings()

    application = FastAPI(
        title=settings.ccs_app_name,
        description=(
            f"Backend for {settings.ccs_org_name} — citizen complaint intake, "
            "AI-assisted triage with human approval, maintenance execution, and verification."
        ),
        version="1.0.0",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_error_handlers(
        application,
        is_dev_fn=lambda: get_settings().ccs_env == "dev",
    )

    application.include_router(system.router)
    application.include_router(portal.router)
    application.include_router(staff.router)
    application.include_router(auth.router)
    application.include_router(users.router)
    application.include_router(tickets.router)
    application.include_router(supervisor.router)
    application.include_router(maintenance.router)
    application.include_router(verification.router)
    application.include_router(notifications.router)
    application.include_router(ai.router)
    application.include_router(admin.router)
    application.include_router(agents_router)

    return application


app = create_app()

__all__ = ["app", "check_database_connection", "create_app"]
