from authlib.integrations.starlette_client import OAuth
from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse, RedirectResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.deps import get_current_user
from app.models import User

router = APIRouter(prefix="/api/auth", tags=["auth"])

oauth = OAuth()
oauth.register(
    name="google",
    server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",
    client_id=settings.GOOGLE_CLIENT_ID,
    client_secret=settings.GOOGLE_CLIENT_SECRET,
    client_kwargs={"scope": "openid email profile"},
)

REDIRECT_URI = f"{settings.FRONTEND_URL}/api/auth/callback"


@router.get("/login")
async def login(request: Request):
    return await oauth.google.authorize_redirect(
        request, REDIRECT_URI, prompt="select_account"
    )


@router.get("/callback")
async def callback(request: Request, db: Session = Depends(get_db)):
    try:
        token = await oauth.google.authorize_access_token(request)
    except Exception:
        return RedirectResponse(f"{settings.FRONTEND_URL}/?login_error=failed")

    info = token.get("userinfo") or {}
    email = (info.get("email") or "").lower()
    domain = email.split("@")[-1]

    # Server-side check: verified email AND Workspace domain claim must match an allowed domain
    if (
        not info.get("email_verified")
        or domain not in settings.allowed_domains
        or info.get("hd", "").lower() != domain
    ):
        return RedirectResponse(f"{settings.FRONTEND_URL}/?login_error=domain")

    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(email=email, name=info.get("name") or email.split("@")[0])
        db.add(user)
    elif user.name == "Admin" and info.get("name"):
        user.name = info["name"]  # fills in the seeded admin's real name
    if user.is_active is False:
        return RedirectResponse(f"{settings.FRONTEND_URL}/?login_error=disabled")
    db.commit()

    request.session.clear()
    request.session["uid"] = user.id
    return RedirectResponse(settings.FRONTEND_URL)


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return {"id": user.id, "email": user.email, "name": user.name, "role": user.role}


@router.post("/logout")
def logout(request: Request):
    request.session.clear()
    return JSONResponse({"ok": True})