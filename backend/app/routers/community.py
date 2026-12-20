import csv
import io

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_optional_user, is_student, require_role
from app.models import AuditLog, CommunityMember, User
from app.routers.registrations import _safe
from app.years import year_of_study

router = APIRouter(prefix="/api", tags=["community"])


def _find(db: Session, uid: int) -> CommunityMember | None:
    return db.scalar(select(CommunityMember).where(CommunityMember.user_id == uid))


# ---------- students ----------

@router.get("/community")
def status(db: Session = Depends(get_db), user: User | None = Depends(get_optional_user)):
    return {"joined": bool(user and _find(db, user.id))}


@router.post("/community/join", status_code=201)
def join(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not is_student(user):
        raise HTTPException(403, "Only students can join")
    m = CommunityMember(user_id=user.id)
    db.add(m)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "You have already joined")
    db.add(AuditLog(user_id=user.id, entity_type="community", entity_id=m.id, action="create",
                    new_value=f"{user.email} joined"))
    db.commit()
    return {"ok": True}


@router.delete("/community/join")
def leave(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = _find(db, user.id)
    if not m:
        raise HTTPException(404, "You are not in the community list")
    db.add(AuditLog(user_id=user.id, entity_type="community", entity_id=m.id, action="delete",
                    old_value=f"{user.email} left"))
    db.delete(m)
    db.commit()
    return {"ok": True}


# ---------- admin ----------

def _rows(db: Session):
    return db.execute(select(CommunityMember, User).join(User, User.id == CommunityMember.user_id)
                      .order_by(CommunityMember.joined_at)).all()


@router.get("/admin/community")
def admin_list(db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    return {"members": [{
        "user_id": u.id, "name": u.name, "email": u.email, "roll_number": u.roll_number,
        "year_of_study": year_of_study(u.admission_year), "joined_at": m.joined_at.isoformat(),
    } for m, u in _rows(db)]}


@router.get("/admin/community.csv")
def admin_csv(db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Name", "Email", "Roll number", "Year of study", "Joined at (UTC)"])
    for m, u in _rows(db):
        w.writerow([_safe(u.name), u.email, _safe(u.roll_number),
                    year_of_study(u.admission_year), m.joined_at.isoformat()])
    return Response("\ufeff" + buf.getvalue(), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": 'attachment; filename="community-members.csv"'})


@router.delete("/admin/community/{uid}")
def admin_remove(uid: int, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    m = _find(db, uid)
    if not m:
        raise HTTPException(404, "Member not found")
    target = db.get(User, uid)
    db.add(AuditLog(user_id=admin.id, entity_type="community", entity_id=m.id, action="delete",
                    old_value=f"{target.email} removed by admin"))
    db.delete(m)
    db.commit()
    return {"ok": True}