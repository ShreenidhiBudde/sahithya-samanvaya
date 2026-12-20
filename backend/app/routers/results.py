from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_role
from app.models import AuditLog, EventRegistration, Result, Team, User
from app.routers.events import get_event_or_404
from app.routers.registrations import window_state

router = APIRouter(prefix="/api", tags=["results"])


class ResultItem(BaseModel):
    rank: int = Field(ge=1, le=20)
    team_id: int | None = None
    user_id: int | None = None
    score_text: str | None = Field(default=None, max_length=100)


class ResultsIn(BaseModel):
    results: list[ResultItem] = Field(max_length=20)


def _label(db: Session, r: Result) -> str:
    return db.get(Team, r.team_id).name if r.team_id else db.get(User, r.user_id).name


def _summary(db: Session, rows: list[Result]) -> str:
    return "; ".join(f"{r.rank}. {_label(db, r)}" + (f" ({r.score_text})" if r.score_text else "") for r in rows)


def _rows(db: Session, eid: int) -> list[Result]:
    return list(db.scalars(select(Result).where(Result.event_id == eid).order_by(Result.rank, Result.id)))


@router.get("/events/{eid}/results")
def public_results(eid: int, db: Session = Depends(get_db)):
    get_event_or_404(db, eid)
    return {"results": [{"rank": r.rank, "name": _label(db, r), "score_text": r.score_text}
                        for r in _rows(db, eid)]}


@router.get("/admin/events/{eid}/results")
def admin_results(eid: int, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    get_event_or_404(db, eid)
    return [{"rank": r.rank, "team_id": r.team_id, "user_id": r.user_id, "score_text": r.score_text}
            for r in _rows(db, eid)]


@router.put("/admin/events/{eid}/results")
def set_results(eid: int, body: ResultsIn, db: Session = Depends(get_db),
                admin: User = Depends(require_role("admin"))):
    e = get_event_or_404(db, eid)
    if e.registration_mode == "none":
        raise HTTPException(400, "Results are for events with registration")
    team_mode = e.registration_mode in ("core_teams", "self_teams")
    if e.registration_mode == "core_teams" and not e.teams_published:
        raise HTTPException(400, "Publish the teams first")
    if e.registration_mode == "self_teams" and window_state(e, datetime.now(timezone.utc)) != "closed":
        raise HTTPException(400, "Registration must be closed first")

    seen, new_rows = set(), []
    for r in body.results:
        if team_mode:
            t = db.get(Team, r.team_id) if r.team_id else None
            if r.user_id is not None or not t or t.event_id != eid:
                raise HTTPException(422, "Each result needs a team of this event")
            key = ("t", t.id)
        else:
            reg = db.scalar(select(EventRegistration.id).where(
                EventRegistration.event_id == eid, EventRegistration.user_id == (r.user_id or 0)))
            if r.team_id is not None or not reg:
                raise HTTPException(422, "Each result needs a person registered for this event")
            key = ("u", r.user_id)
        if key in seen:
            raise HTTPException(422, "The same team or person appears twice")
        seen.add(key)
        new_rows.append(Result(event_id=eid, rank=r.rank, team_id=r.team_id, user_id=r.user_id,
                               score_text=(r.score_text or "").strip() or None))

    old = _rows(db, eid)
    old_summary = _summary(db, old)
    for r in old:
        db.delete(r)
    db.flush()
    db.add_all(new_rows)
    db.flush()
    db.add(AuditLog(user_id=admin.id, entity_type="results", entity_id=eid, action="update",
                    field="results", old_value=old_summary or None,
                    new_value=_summary(db, new_rows) or None))
    e.updated_by_id = admin.id
    db.commit()
    return {"ok": True}