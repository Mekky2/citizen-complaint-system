"""
FastAPI application entrypoint.

GET /health does a real database round trip (app.db.check_database_connection),
not just process liveness — the point is to catch "the app is up but can't
reach Postgres" before a load balancer or the frontend does.

No router here (or anywhere in app/) ever calls Base.metadata.create_all():
the schema is owned entirely by database/init/*.sql, and this file only
mounts routes on top of it.
"""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router as agents_router
from app.config import get_settings
from app.db import check_database_connection
from app.routers import (
    admin,
    ai,
    auth,
    maintenance,
    notifications,
    supervisor,
    tickets,
    users,
    verification,
)

logger = logging.getLogger(__name__)

UNEXPECTED_ERROR = "تعذّر إكمال الطلب الآن. يُرجى المحاولة مرة أخرى بعد قليل."

settings = get_settings()

app = FastAPI(
    title="EG Civic Operations API",
    description="Backend for the EG Civic Operations graduation project — citizen "
    "ticketing, AI-assisted triage with human approval, maintenance workflow, and admin.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(
    request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    """Return field-level errors without echoing the submitted body.

    Pydantic includes the invalid input in ``errors()``; that could reflect a national ID
    or phone number back to the client (and into access logs), so it is stripped here.
    """
    errors = [
        {key: value for key, value in error.items() if key not in {"input", "ctx"}}
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": errors})


@app.exception_handler(Exception)
async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    """Last resort: Arabic 503 instead of a 500 or a stack trace."""
    logger.error("unhandled error path=%s type=%s", request.url.path, type(exc).__name__)
    return JSONResponse(status_code=503, content={"detail": UNEXPECTED_ERROR})


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(tickets.router)
app.include_router(supervisor.router)
app.include_router(maintenance.router)
app.include_router(verification.router)
app.include_router(notifications.router)
app.include_router(ai.router)
app.include_router(admin.router)
app.include_router(agents_router)


@app.get("/health", tags=["health"])
def health() -> dict:
    db_ok = check_database_connection()
    return {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "unreachable",
    }


@app.get("/ready", tags=["system"])
def ready() -> JSONResponse:
    """Readiness: knowledge is loaded and the offline fallback is wired.

    A missing paid provider is *not* fatal by design: the service answers in offline mode
    and reports ``paid_provider_available=false`` so an operator can notice it.
    """
    from app.services.runtime import get_runtime

    report = get_runtime().readiness()
    status_code = 200 if report["status"] == "ready" else 503
    return JSONResponse(status_code=status_code, content=report)
