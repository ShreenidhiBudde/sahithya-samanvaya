from fastapi import FastAPI
from starlette.middleware.sessions import SessionMiddleware

from app.config import settings
from app.routers import auth, events, festivals
from app.routers import auth, events, festivals, registrations
from app.routers import auth, events, festivals, registrations, results, teams

app = FastAPI(title="Sahithya Samanvaya API")

app.add_middleware(
    SessionMiddleware,
    secret_key=settings.SECRET_KEY,
    max_age=60 * 60 * 24 * 7,
    same_site="lax",
    https_only=False,  # set True in production (HTTPS)
)


app.include_router(teams.router)
app.include_router(results.router)
app.include_router(auth.router)
app.include_router(festivals.router)
app.include_router(events.router)
app.include_router(registrations.router)

@app.get("/api/health")
def health():
    return {"status": "ok"}