import logging

from fastapi import FastAPI
from starlette.middleware.sessions import SessionMiddleware

from app.config import settings
from app.routers import (auth, committee, community, complaints, events, festivals,
                         registrations, results, teams, volunteers)


class _HideAnonymous(logging.Filter):
    """Keep IP and time of anonymous complaints out of the server log."""
    def filter(self, record: logging.LogRecord) -> bool:
        return "/api/complaints/anonymous" not in record.getMessage()


logging.getLogger("uvicorn.access").addFilter(_HideAnonymous())

app = FastAPI(title="Sahithya Samanvaya API")

app.add_middleware(
    SessionMiddleware,
    secret_key=settings.SECRET_KEY,
    max_age=60 * 60 * 24 * 7,
    same_site="lax",
    https_only=False,  # set True in production (HTTPS)
)

app.include_router(auth.router)
app.include_router(festivals.router)
app.include_router(events.router)
app.include_router(registrations.router)
app.include_router(teams.router)
app.include_router(results.router)
app.include_router(volunteers.router)
app.include_router(community.router)
app.include_router(complaints.router)
app.include_router(committee.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}