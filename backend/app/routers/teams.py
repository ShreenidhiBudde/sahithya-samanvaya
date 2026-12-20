import random
import re
import secrets
import string
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import STUDENT_SUFFIX, get_current_user, is_student, require_role
from app.models import AuditLog, Event, EventRegistration, Result, Team, TeamMember, User
from app.routers.events import get_event_or_404
from app.routers.registrations import window_state
from app.years import parse_student_email, year_of_study

router = APIRouter(prefix="/api", tags=["teams"])
EMAIL_RE = re.compile(r"[a-z0-9._-]+" + re.escape(STUDENT_SUFFIX))


# ---------- helpers ----------

def deal(users: list[User], n: int, seed: int) -> list[list[User]]:
    """Year-balanced snake deal. Same seed + same people = same teams."""
    rng = random.Random(seed)
    order = list(range(n))
    rng.shuffle(order)
    by_year: dict[int, list[User]] = {}
    for u in sorted(users, key=lambda u: u.id):
        by_year.setdefault(year_of_study(u.admission_year) or 0, []).append(u)
    teams: list[list[User]] = [[] for _ in range(n)]
    i = 0
    for y in sorted(by_year):
        group = by_year[y]
        rng.shuffle(group)
        for u in group:
            rnd, pos = divmod(i, n)
            slot = pos if rnd % 2 == 0 else n - 1 - pos
            teams[order[slot]].append(u)
            i += 1
    return teams


def _audit(db: Session, admin: User, entity_id: int, field: str, old, new, entity="teams", action="update"):
    db.add(AuditLog(user_id=admin.id, entity_type=entity, entity_id=entity_id, action=action,
                    field=field, old_value=old, new_value=new))


def _team_payload(db: Session, eid: int, admin: bool) -> list[dict]:
    teams = db.scalars(select(Team).where(Team.event_id == eid).order_by(Team.id)).all()
    caps = {t.id: t.captain_id for t in teams}
    by_team: dict[int, list[dict]] = {t.id: [] for t in teams}
    rows = db.execute(select(TeamMember, User).join(User, User.id == TeamMember.user_id)
                      .where(TeamMember.event_id == eid).order_by(User.name)).all()
    for m, u in rows:
        p = {"name": u.name}  # public: names only
        if admin:
            p |= {"user_id": u.id, "email": u.email, "roll_number": u.roll_number,
                  "year_of_study": year_of_study(u.admission_year), "is_captain": caps[m.team_id] == u.id}
        by_team[m.team_id].append(p)
    return [{"id": t.id, "name": t.name, "members": by_team[t.id]} for t in teams]


def _admin_payload(db: Session, e: Event) -> dict:
    teams = _team_payload(db, e.id, admin=True)
    assigned = {m["user_id"] for t in teams for m in t["members"]}
    unassigned = []
    if e.registration_mode == "core_teams":
        regs = db.scalars(select(User).join(EventRegistration, EventRegistration.user_id == User.id)
                          .where(EventRegistration.event_id == e.id).order_by(User.name)).all()
        unassigned = [{"user_id": u.id, "name": u.name, "email": u.email, "roll_number": u.roll_number,
                       "year_of_study": year_of_study(u.admission_year)} for u in regs if u.id not in assigned]
    return {"event_id": e.id, "title": e.title, "mode": e.registration_mode,
            "state": window_state(e, datetime.now(timezone.utc)),
            "published": e.teams_published, "seed": e.teams_seed,
            "teams": teams, "unassigned": unassigned}


def _core_event(db: Session, eid: int) -> Event:
    e = get_event_or_404(db, eid)
    if e.registration_mode != "core_teams":
        raise HTTPException(400, "This event's teams are not formed by the core team")
    return e


def _remove_team(db: Session, actor: User, team: Team, how: str):
    if db.scalar(select(Result.id).where(Result.team_id == team.id).limit(1)):
        raise HTTPException(409, "This team has results. Clear the results first")
    ids = list(db.scalars(select(TeamMember.user_id).where(TeamMember.team_id == team.id)))
    emails = ", ".join(db.scalars(select(User.email).where(User.id.in_(ids))))
    _audit(db, actor, team.id, "team_registration", f"{team.name}: {emails}", how,
           entity="team", action="delete")
    db.execute(delete(TeamMember).where(TeamMember.team_id == team.id))
    db.execute(delete(EventRegistration).where(
        EventRegistration.event_id == team.event_id, EventRegistration.user_id.in_(ids)))
    db.delete(team)


class GenerateIn(BaseModel):
    num_teams: int = Field(ge=2, le=26)
    seed: int | None = Field(default=None, ge=0, lt=2**31)


class MoveIn(BaseModel):
    user_id: int
    team_id: int


class MemberIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: str = Field(max_length=255)


class TeamIn(BaseModel):
    team_name: str = Field(min_length=1, max_length=60)
    members: list[MemberIn] = Field(max_length=30)


# ---------- public ----------

@router.get("/events/{eid}/teams")
def public_teams(eid: int, db: Session = Depends(get_db)):
    e = get_event_or_404(db, eid)
    if e.registration_mode == "core_teams":
        visible = e.teams_published
    elif e.registration_mode == "self_teams":
        visible = window_state(e, datetime.now(timezone.utc)) == "closed"
    else:
        visible = False
    return {"visible": visible, "teams": _team_payload(db, eid, admin=False) if visible else []}


# ---------- captain (self_teams) ----------

@router.get("/events/{eid}/my-team")
def my_team(eid: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    e = get_event_or_404(db, eid)
    if e.registration_mode != "self_teams":
        return {"team": None}
    m = db.scalar(select(TeamMember).where(TeamMember.event_id == eid, TeamMember.user_id == user.id))
    if not m:
        return {"team": None}
    t = db.get(Team, m.team_id)
    cap = t.captain_id == user.id
    people = db.scalars(select(User).join(TeamMember, TeamMember.user_id == User.id)
                        .where(TeamMember.team_id == t.id).order_by(User.name)).all()
    return {"team": {"id": t.id, "name": t.name, "is_captain": cap, "members": [
        {"name": u.name, "email": u.email if cap else None, "is_captain": u.id == t.captain_id}
        for u in people]}}


@router.put("/events/{eid}/my-team")
def save_team(eid: int, body: TeamIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    e = get_event_or_404(db, eid)
    if e.registration_mode != "self_teams":
        raise HTTPException(400, "This event does not use self-formed teams")
    if not is_student(user):
        raise HTTPException(403, "Only students can register")
    if e.manual_status == "cancelled":
        raise HTTPException(400, "This event is cancelled")
    if window_state(e, datetime.now(timezone.utc)) != "open":
        raise HTTPException(400, "Registration is not open")
    if user.admission_year is None:
        raise HTTPException(409, "Please set your admission year first")

    existing = db.scalar(select(TeamMember).where(TeamMember.event_id == eid, TeamMember.user_id == user.id))
    team = db.get(Team, existing.team_id) if existing else None
    if team and team.captain_id != user.id:
        raise HTTPException(403, "Only the team captain can change the team")

    size = 1 + len(body.members)
    if not (e.team_size_min <= size <= e.team_size_max):
        raise HTTPException(422, f"Team size must be {e.team_size_min} to {e.team_size_max} including you")

    name = body.team_name.strip()
    if not name:
        raise HTTPException(422, "Team name is required")
    if db.scalar(select(Team.id).where(Team.event_id == eid, func.lower(Team.name) == name.lower(),
                                       Team.id != (team.id if team else 0))):
        raise HTTPException(409, "That team name is already taken for this event")

    people, seen = [user], {user.email.lower()}
    for m in body.members:
        email = m.email.strip().lower()
        if not EMAIL_RE.fullmatch(email):
            raise HTTPException(422, f"{m.email}: use an institute email ending in {STUDENT_SUFFIX}")
        if email in seen:
            raise HTTPException(422, f"{email} is listed twice")
        seen.add(email)
        u = db.scalar(select(User).where(User.email == email))
        if u is None:
            u = User(email=email, name=m.name.strip(), is_placeholder=True)
            parsed = parse_student_email(email)
            if parsed:
                u.admission_year, u.roll_number = parsed
            db.add(u)
            db.flush()
        elif not u.is_active:
            raise HTTPException(422, f"{email} cannot be added")
        people.append(u)

    if e.eligibility == "freshers_only":
        for p in people:
            if year_of_study(p.admission_year) != 1:
                raise HTTPException(403, f"{p.name}: this event is for first-year students only")

    own_ids = set(db.scalars(select(TeamMember.user_id).where(TeamMember.team_id == team.id))) if team else set()
    taken = db.scalars(select(User.name).join(EventRegistration, EventRegistration.user_id == User.id)
                       .where(EventRegistration.event_id == eid,
                              EventRegistration.user_id.in_([p.id for p in people]),
                              EventRegistration.user_id.notin_(own_ids or {0}))).all()
    if taken:
        raise HTTPException(409, f"Already registered for this event: {', '.join(taken)}")

    old_summary = None
    if team:
        old_emails = ", ".join(db.scalars(select(User.email).where(User.id.in_(own_ids))))
        old_summary = f"{team.name}: {old_emails}"
        db.execute(delete(TeamMember).where(TeamMember.team_id == team.id))
        db.execute(delete(EventRegistration).where(
            EventRegistration.event_id == eid, EventRegistration.user_id.in_(own_ids)))
        team.name = name
    else:
        team = Team(event_id=eid, name=name, captain_id=user.id)
        db.add(team)
    db.flush()
    for p in people:
        db.add(TeamMember(event_id=eid, team_id=team.id, user_id=p.id))
        db.add(EventRegistration(event_id=eid, user_id=p.id))
    _audit(db, user, team.id, "team_registration", old_summary,
           f"{name}: {', '.join(p.email for p in people)}", entity="team",
           action="update" if old_summary else "create")
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Someone in this team was just registered elsewhere. Please try again")
    return {"ok": True}


@router.delete("/events/{eid}/my-team")
def withdraw_team(eid: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    e = get_event_or_404(db, eid)
    if e.registration_mode != "self_teams":
        raise HTTPException(400, "This event does not use self-formed teams")
    if window_state(e, datetime.now(timezone.utc)) != "open":
        raise HTTPException(403, "Registration has closed. Please contact the core team to change your team.")
    m = db.scalar(select(TeamMember).where(TeamMember.event_id == eid, TeamMember.user_id == user.id))
    team = db.get(Team, m.team_id) if m else None
    if not team:
        raise HTTPException(404, "You are not in a team")
    if team.captain_id != user.id:
        raise HTTPException(403, "Only the team captain can withdraw the team")
    _remove_team(db, user, team, "withdrawn by captain")
    db.commit()
    return {"ok": True}


# ---------- admin ----------

@router.get("/admin/events/{eid}/teams")
def admin_teams(eid: int, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    e = get_event_or_404(db, eid)
    if e.registration_mode not in ("core_teams", "self_teams"):
        raise HTTPException(400, "This event has no teams")
    return _admin_payload(db, e)


@router.delete("/admin/events/{eid}/teams/{tid}")
def admin_delete_team(eid: int, tid: int, db: Session = Depends(get_db),
                      admin: User = Depends(require_role("admin"))):
    e = get_event_or_404(db, eid)
    if e.registration_mode != "self_teams":
        raise HTTPException(400, "Only self-formed teams can be deleted here")
    team = db.get(Team, tid)
    if not team or team.event_id != eid:
        raise HTTPException(404, "Team not found")
    _remove_team(db, admin, team, "deleted by admin")
    db.commit()
    return {"ok": True}


@router.post("/admin/events/{eid}/teams/generate")
def generate(eid: int, body: GenerateIn, db: Session = Depends(get_db),
             admin: User = Depends(require_role("admin"))):
    e = _core_event(db, eid)
    if window_state(e, datetime.now(timezone.utc)) != "closed":
        raise HTTPException(400, "Teams can be generated only after registration has closed")
    if e.teams_published:
        raise HTTPException(409, "Teams are published. Unpublish them before generating again")
    if db.scalar(select(Result.id).where(Result.event_id == eid).limit(1)):
        raise HTTPException(409, "Clear the results before generating teams again")
    users = db.scalars(select(User).join(EventRegistration, EventRegistration.user_id == User.id)
                       .where(EventRegistration.event_id == eid)).all()
    if len(users) < body.num_teams:
        raise HTTPException(400, f"Only {len(users)} registered, fewer than {body.num_teams} teams")

    seed = body.seed if body.seed is not None else secrets.randbelow(2**31)
    db.execute(delete(TeamMember).where(TeamMember.event_id == eid))
    db.execute(delete(Team).where(Team.event_id == eid))
    for i, members in enumerate(deal(users, body.num_teams, seed)):
        t = Team(event_id=eid, name=f"Team {string.ascii_uppercase[i]}")
        db.add(t)
        db.flush()
        db.add_all(TeamMember(event_id=eid, team_id=t.id, user_id=u.id) for u in members)
    e.teams_seed = seed
    e.updated_by_id = admin.id
    _audit(db, admin, eid, "teams_generated", None, f"{body.num_teams} teams, seed {seed}")
    db.commit()
    return _admin_payload(db, e)


@router.post("/admin/events/{eid}/teams/move")
def move(eid: int, body: MoveIn, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    e = _core_event(db, eid)
    team = db.get(Team, body.team_id)
    if not team or team.event_id != eid:
        raise HTTPException(404, "Team not found")
    user = db.get(User, body.user_id)
    registered = db.scalar(select(EventRegistration.id).where(
        EventRegistration.event_id == eid, EventRegistration.user_id == body.user_id))
    if not user or not registered:
        raise HTTPException(400, "That person is not registered for this event")
    m = db.scalar(select(TeamMember).where(TeamMember.event_id == eid, TeamMember.user_id == body.user_id))
    if m and m.team_id == team.id:
        return _admin_payload(db, e)
    old = db.get(Team, m.team_id).name if m else "unassigned"
    if m:
        m.team_id = team.id
    else:
        db.add(TeamMember(event_id=eid, team_id=team.id, user_id=body.user_id))
    e.updated_by_id = admin.id
    _audit(db, admin, eid, "team_member", f"{user.email}: {old}", f"{user.email}: {team.name}")
    db.commit()
    return _admin_payload(db, e)


@router.post("/admin/events/{eid}/teams/publish")
def publish(eid: int, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    e = _core_event(db, eid)
    p = _admin_payload(db, e)
    if not p["teams"]:
        raise HTTPException(400, "Generate teams first")
    if p["unassigned"]:
        raise HTTPException(400, f"{len(p['unassigned'])} registered people are not in any team yet")
    e.teams_published = True
    e.updated_by_id = admin.id
    _audit(db, admin, eid, "teams_published", "false", "true")
    db.commit()
    return _admin_payload(db, e)


@router.post("/admin/events/{eid}/teams/unpublish")
def unpublish(eid: int, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    e = _core_event(db, eid)
    e.teams_published = False
    e.updated_by_id = admin.id
    _audit(db, admin, eid, "teams_published", "true", "false")
    db.commit()
    return _admin_payload(db, e)