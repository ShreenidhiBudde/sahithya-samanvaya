import csv
import io
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_optional_user, is_student, require_role
from app.models import AuditLog, Event, EventRegistration, Team, TeamMember, User
from app.routers.events import get_event_or_404
from app.years import year_of_study

router = APIRouter(prefix="/api", tags=["registrations"])


def window_state(e: Event, now: datetime) -> str:
    if e.registration_mode == "none" or not (e.registration_open_at and e.registration_close_at):
        return "none"
    if now < e.registration_open_at:
        return "not_open"
    if now <= e.registration_close_at:
        return "open"
    return "closed"


def _find(db: Session, eid: int, uid: int) -> EventRegistration | None:
    return db.scalar(select(EventRegistration).where(
        EventRegistration.event_id == eid, EventRegistration.user_id == uid))


@router.get("/events/{eid}/registration")
def registration_info(eid: int, db: Session = Depends(get_db),
                      user: User | None = Depends(get_optional_user)):
    e = get_event_or_404(db, eid)
    now = datetime.now(timezone.utc)
    count = db.scalar(select(func.count()).select_from(EventRegistration)
                      .where(EventRegistration.event_id == eid))
    return {
        "mode": e.registration_mode,
        "state": window_state(e, now),
        "count": count,
        "registered": bool(user and _find(db, eid, user.id)),
    }


@router.post("/events/{eid}/register", status_code=201)
def register(eid: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    e = get_event_or_404(db, eid)
    if not is_student(user):
        raise HTTPException(403, "Only students can register")
    if e.registration_mode == "none":
        raise HTTPException(400, "This event has no registration")
    if e.registration_mode == "self_teams":
        raise HTTPException(400, "This is a team event. Please use the team form")
    if e.manual_status == "cancelled":
        raise HTTPException(400, "This event is cancelled")
    if window_state(e, datetime.now(timezone.utc)) != "open":
        raise HTTPException(400, "Registration is not open")
    if user.admission_year is None:
        raise HTTPException(409, "Please set your admission year first")
    if e.eligibility == "freshers_only" and year_of_study(user.admission_year) != 1:
        raise HTTPException(403, "This event is for first-year students only")

    reg = EventRegistration(event_id=eid, user_id=user.id)
    db.add(reg)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "You are already registered")
    db.add(AuditLog(user_id=user.id, entity_type="registration", entity_id=reg.id,
                    action="create", new_value=f"{user.email} -> event {eid}"))
    db.commit()
    return {"ok": True}


@router.delete("/events/{eid}/register")
def withdraw(eid: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    e = get_event_or_404(db, eid)
    if e.registration_mode == "self_teams":
        raise HTTPException(400, "Team registrations are managed by the team captain")
    if window_state(e, datetime.now(timezone.utc)) != "open":
        raise HTTPException(403, "Registration has closed. Please contact the core team to be removed.")
    reg = _find(db, eid, user.id)
    if not reg:
        raise HTTPException(404, "You are not registered")
    db.add(AuditLog(user_id=user.id, entity_type="registration", entity_id=reg.id,
                    action="delete", old_value=f"{user.email} withdrew from event {eid}"))
    db.execute(delete(TeamMember).where(TeamMember.event_id == eid, TeamMember.user_id == user.id))
    db.delete(reg)
    db.commit()
    return {"ok": True}


# ---------- admin ----------

def _rows(db: Session, eid: int):
    q = (select(EventRegistration, User).join(User, User.id == EventRegistration.user_id)
         .where(EventRegistration.event_id == eid).order_by(EventRegistration.created_at))
    return db.execute(q).all()


@router.get("/admin/events/{eid}/registrations")
def list_registrations(eid: int, db: Session = Depends(get_db),
                       admin: User = Depends(require_role("admin"))):
    e = get_event_or_404(db, eid)
    rows = _rows(db, eid)
    people = [{
        "user_id": u.id, "name": u.name, "email": u.email, "roll_number": u.roll_number,
        "admission_year": u.admission_year, "year_of_study": year_of_study(u.admission_year),
        "registered_at": r.created_at.isoformat(),
    } for r, u in rows]
    by_year: dict[int, int] = {}
    for p in people:
        by_year[p["year_of_study"]] = by_year.get(p["year_of_study"], 0) + 1
    return {"event": {"id": e.id, "title": e.title, "festival_id": e.festival_id},
            "by_year": by_year, "registrations": people}


def _safe(v) -> str:
    s = "" if v is None else str(v)
    return "'" + s if s[:1] in ("=", "+", "-", "@") else s  # blocks CSV formula injection


@router.get("/admin/events/{eid}/registrations.csv")
def export_registrations(eid: int, db: Session = Depends(get_db),
                         admin: User = Depends(require_role("admin"))):
    e = get_event_or_404(db, eid)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Name", "Email", "Roll number", "Admission year", "Year of study", "Registered at (UTC)"])
    for r, u in _rows(db, eid):
        w.writerow([_safe(u.name), u.email, _safe(u.roll_number), u.admission_year,
                    year_of_study(u.admission_year), r.created_at.isoformat()])
    return Response("\ufeff" + buf.getvalue(), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="event-{e.id}-registrations.csv"'})


@router.delete("/admin/events/{eid}/registrations/{uid}")
def admin_remove(eid: int, uid: int, db: Session = Depends(get_db),
                 admin: User = Depends(require_role("admin"))):
    get_event_or_404(db, eid)
    reg = _find(db, eid, uid)
    if not reg:
        raise HTTPException(404, "Registration not found")
    target = db.get(User, uid)
    db.add(AuditLog(user_id=admin.id, entity_type="registration", entity_id=reg.id,
                    action="delete", old_value=f"{target.email} removed from event {eid} by admin"))
    if db.scalar(select(Team.id).where(Team.event_id == eid, Team.captain_id == uid)):
        raise HTTPException(400, "This person is a team captain. Delete the whole team from the Teams page instead")
    db.execute(delete(TeamMember).where(TeamMember.event_id == eid, TeamMember.user_id == uid))
    db.delete(reg)
    db.commit()
    return {"ok": True}


class YearFix(BaseModel):
    admission_year: int


@router.patch("/admin/users/{uid}/admission-year")
def fix_admission_year(uid: int, body: YearFix, db: Session = Depends(get_db),
                       admin: User = Depends(require_role("admin"))):
    u = db.get(User, uid)
    if not u:
        raise HTTPException(404, "User not found")
    old = u.admission_year
    u.admission_year = body.admission_year
    db.add(AuditLog(user_id=admin.id, entity_type="user", entity_id=u.id, action="update",
                    field="admission_year", old_value=str(old), new_value=str(body.admission_year)))
    db.commit()
    return {"ok": True}