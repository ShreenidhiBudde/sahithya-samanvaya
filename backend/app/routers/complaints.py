import time
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, is_student, require_role
from app.models import AuditLog, Complaint, User
from app.serializers import IST

router = APIRouter(prefix="/api", tags=["complaints"])

Target = Literal["event", "volunteering", "general", "core_member", "other"]
Status = Literal["new", "reviewing", "resolved", "dismissed"]


class ComplaintIn(BaseModel):
    text: str = Field(min_length=20, max_length=3000)
    target: Target


class ComplaintPatch(BaseModel):
    status: Status | None = None
    is_read: bool | None = None


# In-memory only: IPs are never written to the database or any log by this code.
_hits: dict[str, list[float]] = {}


def _rate_ok(ip: str, limit: int = 3, window: int = 3600) -> bool:
    now = time.time()
    hits = [t for t in _hits.get(ip, []) if now - t < window]
    if len(hits) >= limit:
        _hits[ip] = hits
        return False
    hits.append(now)
    _hits[ip] = hits
    if len(_hits) > 5000:  # keep memory bounded
        for k in [k for k, v in _hits.items() if not any(now - t < window for t in v)]:
            _hits.pop(k, None)
    return True


# ---------- submit ----------

@router.post("/complaints", status_code=201)
def submit_confidential(body: ComplaintIn, db: Session = Depends(get_db),
                        user: User = Depends(get_current_user)):
    if not is_student(user):
        raise HTTPException(403, "Only students can use the complaint box")
    today = datetime.now(IST).date()
    n = db.scalar(select(func.count()).select_from(Complaint)
                  .where(Complaint.user_id == user.id, Complaint.created_on == today))
    if n >= 5:
        raise HTTPException(429, "You have sent several complaints today. Please try again tomorrow")
    db.add(Complaint(user_id=user.id, target=body.target, text=body.text.strip(), created_on=today))
    db.commit()
    return {"ok": True}


@router.post("/complaints/anonymous", status_code=201)
def submit_anonymous(body: ComplaintIn, request: Request, db: Session = Depends(get_db)):
    # Deliberately never reads request.session or any user information.
    ip = request.client.host if request.client else "unknown"
    if not _rate_ok(ip):
        raise HTTPException(429, "Too many complaints from this connection. Please try again later")
    db.add(Complaint(user_id=None, target=body.target, text=body.text.strip(),
                     created_on=datetime.now(IST).date()))
    db.commit()
    return {"ok": True}


# ---------- admin ----------

@router.get("/admin/complaints/unread-count")
def unread_count(db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    n = db.scalar(select(func.count()).select_from(Complaint).where(Complaint.is_read.is_(False)))
    return {"unread": n}


@router.get("/admin/complaints")
def list_complaints(db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    rows = db.execute(select(Complaint, User).outerjoin(User, User.id == Complaint.user_id)
                      .order_by(Complaint.id.desc())).all()
    return {"complaints": [{
        "id": c.id, "target": c.target, "text": c.text, "created_on": c.created_on.isoformat(),
        "status": c.status, "is_read": c.is_read,
        "anonymous": c.user_id is None,
        "name": u.name if u else None, "email": u.email if u else None,
    } for c, u in rows]}


@router.patch("/admin/complaints/{cid}")
def update_complaint(cid: int, body: ComplaintPatch, db: Session = Depends(get_db),
                     admin: User = Depends(require_role("admin"))):
    c = db.get(Complaint, cid)
    if not c:
        raise HTTPException(404, "Complaint not found")
    if body.status is not None and body.status != c.status:
        db.add(AuditLog(user_id=admin.id, entity_type="complaint", entity_id=c.id, action="update",
                        field="status", old_value=c.status, new_value=body.status))
        c.status = body.status
        c.is_read = True
    if body.is_read is not None:
        c.is_read = body.is_read
    db.commit()
    return {"ok": True}