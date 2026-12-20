from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import apply_update, log_create, log_delete
from app.database import get_db
from app.deps import require_role
from app.models import AuditLog, Event, Festival, User
from app.schemas import EventIn, EventPatch
from app.serializers import IST, event_out

router = APIRouter(prefix="/api", tags=["events"])

NULLABLE = {"registration_open_at", "registration_close_at", "status_note", "team_size_min", "team_size_max"}


def validate_event(v: dict, festival: Festival):
    if v["end_time"] <= v["start_time"]:
        raise HTTPException(422, "end_time must be after start_time")
    day = v["start_time"].astimezone(IST).date()
    if not (festival.start_date <= day <= festival.end_date):
        raise HTTPException(422, "Event must start within the festival's dates (IST)")
    ro, rc = v["registration_open_at"], v["registration_close_at"]
    if v["registration_mode"] != "none" and not (ro and rc):
        raise HTTPException(422, "Registration needs both open and close times")
    if ro and rc and rc <= ro:
        raise HTTPException(422, "registration_close_at must be after registration_open_at")
    if v["registration_mode"] == "self_teams":
        lo, hi = v["team_size_min"], v["team_size_max"]
        if not lo or not hi or lo > hi:
            raise HTTPException(422, "Self-formed team events need a valid minimum and maximum team size")


def get_event_or_404(db: Session, eid: int) -> Event:
    e = db.get(Event, eid)
    if not e or e.is_deleted:
        raise HTTPException(404, "Event not found")
    f = db.get(Festival, e.festival_id)
    if not f or f.is_deleted:
        raise HTTPException(404, "Event not found")
    return e


@router.get("/events/{eid}")
def event_detail(eid: int, db: Session = Depends(get_db)):
    e = get_event_or_404(db, eid)
    now = datetime.now(timezone.utc)
    return {"server_now": now.isoformat(), "event": event_out(e, now)}


@router.post("/festivals/{fid}/events", status_code=201)
def create_event(fid: int, body: EventIn, db: Session = Depends(get_db),
                 user: User = Depends(require_role("admin"))):
    f = db.get(Festival, fid)
    if not f or f.is_deleted:
        raise HTTPException(404, "Festival not found")
    validate_event(body.model_dump(), f)
    e = Event(**body.model_dump(), festival_id=fid, updated_by_id=user.id)
    db.add(e)
    log_create(db, user, "event", e, f"{e.title} ({e.category})")
    db.commit()
    db.refresh(e)
    return event_out(e, datetime.now(timezone.utc))


@router.patch("/events/{eid}")
def update_event(eid: int, body: EventPatch, db: Session = Depends(get_db),
                 user: User = Depends(require_role("admin"))):
    e = get_event_or_404(db, eid)
    changes = body.model_dump(exclude_unset=True)
    for k, v in changes.items():
        if v is None and k not in NULLABLE:
            raise HTTPException(422, f"{k} cannot be null")
    merged = {k: getattr(e, k) for k in EventIn.model_fields} | changes
    validate_event(merged, db.get(Festival, e.festival_id))
    apply_update(db, user, "event", e, changes)
    db.commit()
    db.refresh(e)
    return event_out(e, datetime.now(timezone.utc))


@router.delete("/events/{eid}")
def delete_event(eid: int, db: Session = Depends(get_db),
                 user: User = Depends(require_role("admin"))):
    e = get_event_or_404(db, eid)
    e.is_deleted = True
    e.updated_by_id = user.id
    log_delete(db, user, "event", e, f"{e.title} ({e.category})")
    db.commit()
    return {"ok": True}


@router.get("/admin/audit")
def audit_list(entity_type: str | None = None, entity_id: int | None = None,
               limit: int = 100, db: Session = Depends(get_db),
               user: User = Depends(require_role("admin"))):
    q = select(AuditLog).order_by(AuditLog.id.desc()).limit(min(limit, 500))
    if entity_type:
        q = q.where(AuditLog.entity_type == entity_type)
    if entity_id:
        q = q.where(AuditLog.entity_id == entity_id)
    return [
        {"id": a.id, "user_id": a.user_id, "entity_type": a.entity_type, "entity_id": a.entity_id,
         "action": a.action, "field": a.field, "old_value": a.old_value,
         "new_value": a.new_value, "timestamp": a.timestamp.isoformat()}
        for a in db.scalars(q)
    ]