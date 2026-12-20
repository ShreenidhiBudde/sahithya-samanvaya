import csv
import io
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_optional_user, is_student, require_role
from app.models import AuditLog, Festival, User, VolunteerSignup
from app.routers.festivals import get_festival_or_404
from app.routers.registrations import _safe
from app.years import year_of_study

router = APIRouter(prefix="/api", tags=["volunteers"])


def window_state(f: Festival, now: datetime) -> str:
    if f.volunteer_override == "closed":
        return "closed"
    if f.volunteer_override == "open":
        return "open"
    if not (f.volunteer_open_at and f.volunteer_close_at):
        return "none"
    if now < f.volunteer_open_at:
        return "not_open"
    if now <= f.volunteer_close_at:
        return "open"
    return "closed"


def _find(db: Session, fid: int, uid: int) -> VolunteerSignup | None:
    return db.scalar(select(VolunteerSignup).where(
        VolunteerSignup.festival_id == fid, VolunteerSignup.user_id == uid))


# ---------- students ----------

@router.get("/festivals/{fid}/volunteer")
def info(fid: int, db: Session = Depends(get_db), user: User | None = Depends(get_optional_user)):
    f = get_festival_or_404(db, fid)
    count = db.scalar(select(func.count()).select_from(VolunteerSignup)
                      .where(VolunteerSignup.festival_id == fid))
    return {"state": window_state(f, datetime.now(timezone.utc)), "count": count,
            "signed_up": bool(user and _find(db, fid, user.id))}


@router.post("/festivals/{fid}/volunteer", status_code=201)
def signup(fid: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    f = get_festival_or_404(db, fid)
    if not is_student(user):
        raise HTTPException(403, "Only students can volunteer")
    if window_state(f, datetime.now(timezone.utc)) != "open":
        raise HTTPException(400, "Volunteer registration is not open")
    s = VolunteerSignup(festival_id=fid, user_id=user.id)
    db.add(s)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "You have already signed up")
    db.add(AuditLog(user_id=user.id, entity_type="volunteer", entity_id=s.id, action="create",
                    new_value=f"{user.email} -> festival {fid}"))
    db.commit()
    return {"ok": True}


@router.delete("/festivals/{fid}/volunteer")
def withdraw(fid: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    f = get_festival_or_404(db, fid)
    if window_state(f, datetime.now(timezone.utc)) != "open":
        raise HTTPException(403, "Volunteer registration has closed. Please contact the core team to be removed.")
    s = _find(db, fid, user.id)
    if not s:
        raise HTTPException(404, "You have not signed up")
    db.add(AuditLog(user_id=user.id, entity_type="volunteer", entity_id=s.id, action="delete",
                    old_value=f"{user.email} withdrew from festival {fid}"))
    db.delete(s)
    db.commit()
    return {"ok": True}


# ---------- admin ----------

def _rows(db: Session, fid: int):
    return db.execute(
        select(VolunteerSignup, User).join(User, User.id == VolunteerSignup.user_id)
        .where(VolunteerSignup.festival_id == fid).order_by(VolunteerSignup.created_at)).all()


@router.get("/admin/festivals/{fid}/volunteers")
def admin_list(fid: int, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    f = get_festival_or_404(db, fid)
    people = [{"user_id": u.id, "name": u.name, "email": u.email, "roll_number": u.roll_number,
               "year_of_study": year_of_study(u.admission_year),
               "signed_up_at": s.created_at.isoformat()} for s, u in _rows(db, fid)]
    return {"festival": {"id": f.id, "name": f.name, "academic_year": f.academic_year,
                         "override": f.volunteer_override,
                         "state": window_state(f, datetime.now(timezone.utc)),
                         "open_at": f.volunteer_open_at.isoformat() if f.volunteer_open_at else None,
                         "close_at": f.volunteer_close_at.isoformat() if f.volunteer_close_at else None},
            "volunteers": people}


@router.get("/admin/festivals/{fid}/volunteers.csv")
def admin_csv(fid: int, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    f = get_festival_or_404(db, fid)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Name", "Email", "Roll number", "Year of study", "Signed up at (UTC)"])
    for s, u in _rows(db, fid):
        w.writerow([_safe(u.name), u.email, _safe(u.roll_number), year_of_study(u.admission_year),
                    s.created_at.isoformat()])
    return Response("\ufeff" + buf.getvalue(), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="festival-{f.id}-volunteers.csv"'})


@router.delete("/admin/festivals/{fid}/volunteers/{uid}")
def admin_remove(fid: int, uid: int, db: Session = Depends(get_db),
                 admin: User = Depends(require_role("admin"))):
    get_festival_or_404(db, fid)
    s = _find(db, fid, uid)
    if not s:
        raise HTTPException(404, "Signup not found")
    target = db.get(User, uid)
    db.add(AuditLog(user_id=admin.id, entity_type="volunteer", entity_id=s.id, action="delete",
                    old_value=f"{target.email} removed from festival {fid} by admin"))
    db.delete(s)
    db.commit()
    return {"ok": True}