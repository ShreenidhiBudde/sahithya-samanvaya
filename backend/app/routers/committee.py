from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import STUDENT_SUFFIX, require_role
from app.models import AuditLog, User

router = APIRouter(prefix="/api", tags=["committee"])


class RoleIn(BaseModel):
    email: str
    role: Literal["student", "admin", "advisor"]


@router.get("/committee")
def public_committee(db: Session = Depends(get_db)):
    rows = db.scalars(select(User).where(User.role.in_(["admin", "advisor"]), User.is_active.is_(True))
                      .order_by(User.role, User.name)).all()
    return {"members": [{"name": u.name, "role": u.role} for u in rows]}


@router.get("/admin/committee")
def admin_committee(db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    rows = db.scalars(select(User).where(User.role.in_(["admin", "advisor"])).order_by(User.role, User.name)).all()
    return {"members": [{"id": u.id, "name": u.name, "email": u.email, "role": u.role} for u in rows]}


@router.post("/admin/committee/role")
def set_role(body: RoleIn, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    email = body.email.strip().lower()
    u = db.scalar(select(User).where(User.email == email))
    if u is None:
        if body.role == "student":
            raise HTTPException(404, "User not found")
        if not email.endswith(("@students.iitmandi.ac.in","@iitmandi.ac.in")):
            raise HTTPException(422, "Use an IIT Mandi institute email")
        u = User(email=email, name=email.split("@")[0], is_placeholder=True)  # real name fills in at first login
        db.add(u)
        db.flush()
    if u.role == body.role:
        return {"ok": True}
    if u.role == "admin":
        admins = db.scalar(select(func.count()).select_from(User)
                           .where(User.role == "admin", User.is_active.is_(True)))
        if admins <= 2:
            raise HTTPException(400, "At least 2 admins must remain. Promote someone else first")
    db.add(AuditLog(user_id=admin.id, entity_type="user", entity_id=u.id, action="update",
                    field="role", old_value=u.role, new_value=body.role))
    u.role = body.role
    db.commit()
    return {"ok": True}