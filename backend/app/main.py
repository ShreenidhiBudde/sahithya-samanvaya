from fastapi import FastAPI
from starlette.middleware.sessions import SessionMiddleware

from app.config import settings
from app.routers import auth

app = FastAPI(title="Sahithya Samanvaya API")

app.add_middleware(
    SessionMiddleware,
    secret_key=settings.SECRET_KEY,
    max_age=60 * 60 * 24 * 7,
    same_site="lax",
    https_only=False,  # set True in production (HTTPS)
)

app.include_router(auth.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}