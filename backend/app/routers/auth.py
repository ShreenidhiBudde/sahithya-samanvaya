from authlib.integrations.starlette_client import OAuth
from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse, RedirectResponse
from sqlalchemy import select
from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.deps import is_student
from app.schemas import ProfileIn
from app.years import academic_start, parse_student_email, year_of_study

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
    if user.is_placeholder:
        user.name = info.get("name") or user.name  # real Google name replaces what the captain typed
        user.is_placeholder = False
    if user.admission_year is None:
        parsed = parse_student_email(email)
        if parsed:
            user.admission_year, user.roll_number = parsed
    if user.is_active is False:
        return RedirectResponse(f"{settings.FRONTEND_URL}/?login_error=disabled")
    db.commit()

    request.session.clear()
    request.session["uid"] = user.id
    return RedirectResponse(settings.FRONTEND_URL)


def user_out(user: User) -> dict:
    return {
        "id": user.id, "email": user.email, "name": user.name, "role": user.role,
        "is_student": is_student(user), "admission_year": user.admission_year,
        "roll_number": user.roll_number, "year_of_study": year_of_study(user.admission_year),
    }


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return user_out(user)


@router.patch("/profile")
def update_profile(body: ProfileIn, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    if not is_student(user):
        raise HTTPException(403, "Only students have this profile")
    if user.admission_year is not None:
        raise HTTPException(403, "Already set. Contact the core team to change it.")
    start = academic_start()
    if not (start - 6 <= body.admission_year <= start):
        raise HTTPException(422, "Please enter a valid admission year")
    user.admission_year = body.admission_year
    user.roll_number = body.roll_number.upper() if body.roll_number else None
    db.commit()
    return user_out(user)


@router.post("/logout")
def logout(request: Request):
    request.session.clear()
    return JSONResponse({"ok": True})