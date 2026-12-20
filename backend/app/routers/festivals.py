from datetime import datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import apply_update, log_create, log_delete
from app.database import get_db
from app.deps import require_role
from app.models import Event, Festival, User
from app.schemas import FestivalIn, FestivalPatch
from app.serializers import IST, event_out, festival_out

router = APIRouter(prefix="/api/festivals", tags=["festivals"])

NULLABLE = {"volunteer_open_at", "volunteer_close_at"}


def validate_festival(v: dict):
    if v["end_date"] < v["start_date"]:
        raise HTTPException(422, "end_date cannot be before start_date")
    o, c = v["volunteer_open_at"], v["volunteer_close_at"]
    if o and c and c <= o:
        raise HTTPException(422, "volunteer_close_at must be after volunteer_open_at")


def default_window(start_date):
    opens = datetime.combine(start_date - timedelta(days=10), time(0, 0), tzinfo=IST)
    closes = datetime.combine(start_date - timedelta(days=2), time(23, 59), tzinfo=IST)
    return opens, closes


def get_festival_or_404(db: Session, fid: int) -> Festival:
    f = db.get(Festival, fid)
    if not f or f.is_deleted:
        raise HTTPException(404, "Festival not found")
    return f


@router.get("")
def list_festivals(db: Session = Depends(get_db)):
    today = datetime.now(IST).date()
    rows = db.scalars(select(Festival).where(Festival.is_deleted.is_(False))).all()
    current = sorted((f for f in rows if f.end_date >= today), key=lambda f: f.start_date)
    archive = sorted((f for f in rows if f.end_date < today), key=lambda f: f.start_date, reverse=True)
    return {
        "current": [festival_out(f) for f in current],
        "archive": [festival_out(f) for f in archive],
    }


@router.get("/{fid}")
def festival_detail(fid: int, db: Session = Depends(get_db)):
    f = get_festival_or_404(db, fid)
    now = datetime.now(timezone.utc)
    events = db.scalars(
        select(Event).where(Event.festival_id == fid, Event.is_deleted.is_(False))
        .order_by(Event.start_time)
    ).all()
    return {
        "server_now": now.isoformat(),
        "festival": festival_out(f),
        "events": [event_out(e, now) for e in events],
    }


@router.post("", status_code=201)
def create_festival(body: FestivalIn, db: Session = Depends(get_db),
                    user: User = Depends(require_role("admin"))):
    data = body.model_dump()
    if data["volunteer_open_at"] is None and data["volunteer_close_at"] is None:
        data["volunteer_open_at"], data["volunteer_close_at"] = default_window(data["start_date"])
    validate_festival(data)
    f = Festival(**data, updated_by_id=user.id)
    db.add(f)
    log_create(db, user, "festival", f, f"{f.name} {f.academic_year}")
    db.commit()
    db.refresh(f)
    return festival_out(f)


@router.patch("/{fid}")
def update_festival(fid: int, body: FestivalPatch, db: Session = Depends(get_db),
                    user: User = Depends(require_role("admin"))):
    f = get_festival_or_404(db, fid)
    changes = body.model_dump(exclude_unset=True)
    for k, v in changes.items():
        if v is None and k not in NULLABLE:
            raise HTTPException(422, f"{k} cannot be null")
    merged = {k: getattr(f, k) for k in FestivalIn.model_fields} | changes
    validate_festival(merged)
    apply_update(db, user, "festival", f, changes)
    db.commit()
    db.refresh(f)
    return festival_out(f)


@router.delete("/{fid}")
def delete_festival(fid: int, db: Session = Depends(get_db),
                    user: User = Depends(require_role("admin"))):
    f = get_festival_or_404(db, fid)
    f.is_deleted = True
    f.updated_by_id = user.id
    log_delete(db, user, "festival", f, f"{f.name} {f.academic_year}")
    db.commit()
    return {"ok": True}